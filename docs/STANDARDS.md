# Slate standards: speed, efficiency and security

DJ, Dec 12, 2026: "Every new feature, enhancement or change is checked against the standards before it's pushed.
If a change would break one, stop and tell me."

This is the long version. CLAUDE.md has the short checklist that points here. Read the section your change touches.
A standard is broken only with DJ's yes, asked in plain words with the reason. Never work around one quietly.

How these were set: the Dec 12, 2026 audit of Web 3.243.4 (Claude Doc "Slate speed and security audit (Dec 12, 2026)",
notes in docs/pages/security.md and docs/pages/data-use.md). Budgets sit a little above what was measured that night.

## 1. Secrets

- No key, token, passcode or passcode hash in client code, in the repo, in a commit message, in an issue or pull
  request, or in a GitHub Actions input or log. The repo is public and every push to main ships in a minute.
- Secrets live only in Cloudflare (worker secrets), Supabase (its own settings and functions) and GitHub Actions
  secrets. The list of every secret and what it can do is in the audit doc; add to it when you add one.
- Public on purpose, and the only keys allowed in code: the Supabase publishable key (`sb_publishable_...`), the
  web-push public key, and SHA-256 fingerprints of long random keys (`KEY_PRINT`, `READER_HASH`).
- Never print a secret, or anything derived from a person's passcode, to a log. GitHub Actions prints every step's
  `env:` values, so a workflow input must never carry a passcode or its hash (this happened: person.yml, Nov 16).
- Test with the test account (`tester`). Its passcode is in DJ's Claude project files, never in the repo.
- Checked for you: `scripts/budget.py` (every build) and gitleaks (every push, `.github/workflows/checks.yml`).
- If you find a secret in the repo or its history: stop and tell DJ at once. The key must be replaced; deleting
  the commit is not enough.

## 2. Who can call what (the server, `worker/`)

- Anything beyond public sports data needs a passcode, checked on the server with `whoIs` (the `guardWho` wrapper,
  so wrong tries count toward the login limit). Never trust an id, name or "admin" flag sent by the page.
- A person reads and writes only their own space: `u/<id>/...` (DJ: `mine/`, `prefs/`). Build the path from
  `me.id` on the server. Never accept a path or an id for someone else from the page.
- Admin actions check `me.admin === true`.
- Anything that calls Claude: only on a tap (DJ's rule), behind a passcode, counted with `logUsage`, and stopped by
  both caps before the call: the person's 10 a day (`me.cap`) and everyone's daily budget (`CLAUDE_DAY_USD`).
  One exception (DJ, Dec 27, 2026): Slate's analysis writes without a tap, only for a football, basketball, hockey or soccer (DJ, Jan 1, 2027) game whose Live feed someone has
  open or had open in the last 30 minutes (DJ, Dec 29), once for everyone, two lines a drive, three a quarter or three a soccer half at most plus one in a long stoppage, 90 tries a game and 400 a day, inside the daily budget (`worker/read.js`).
  A second one (DJ, Dec 31, 2026: "Explore page at end of day should write a day recap"): one recap a day, after the last game, three tries at
  most, no web searches, inside the daily budget (`worker/dayrecap.js`).
  A third one (DJ, Dec 31, 2026, "Build both parts" on a card): the college starting quarterback check, on game days, 12 games a day and two
  looks a game at most (one more try if a look fails), 4 searches a look, inside the daily budget (`worker/qbcheck.js`).
  A fourth one (DJ, Jan 1, 2027, "Use it, with game stories" on a card): Claude picks the ten best plays of the day, once a day, two tries at
  most, no web searches, inside the daily budget (`worker/plays-pick.js`). The fixed rules' list goes out when it can't.
  A fifth one (DJ, Jan 2, 2027, "Build the headline check" on a card): each morning Claude reads the night's headlines for big plays missing from that list, for DJ
  only. Once a day, two tries at most, no web searches, inside the daily budget (`worker/plays-missed.js`).
  One write-up is shared by everyone who asks within its window (`SHARE_MIN`). No uncounted Claude calls.
- Job triggers (`/api/alerts/run`, `/api/morning-email/run`) accept only the worker's own secret header.
- A new address that needs no login must be read only, check every input against a pattern, cache its answer at
  Cloudflare, never fetch an address the caller supplies (build it from checked parts), and be added to `PUB_PATH`
  in worker/index.js so the daily per-address limit covers it.
- Validate every input: type, length, pattern. Cap body sizes. Answer with `json()` (it sets no-store and nosniff).
- Passcodes: stored only as an HMAC keyed with the server's key (`passKey` in worker/signup.js), never plain, never a
  bare SHA-256. Checked only on the server. Wrong tries are limited (20 per address per 15 minutes).
- Never remove or reset Drew's or Dad's access, and never change how anyone logs in, without DJ's yes.

## 3. The database (Supabase)

- Row level security stays on for every table. A new table ships with its policy in the same change, as a script in
  `docs/security/` that DJ runs, and with a note in docs/pages/security.md.
- The public key may read only shared game data (the path list in `docs/security/lockdown.sql`, mirrored by
  `SHARED` in src/boot/db-shim.js; the two lists must match). It writes nothing directly.
- A new database function is `security definer` only when it must be, checks who is calling, and has `execute`
  revoked from `anon` and `authenticated` unless the page really calls it.
- Lists several people change at once are changed in one step in the database (`patchDoc`, `addDoc`), never
  read, change, write back.
- Reads take only what they need: `select=path,updated_at` to see if something changed, one field with
  `data->field` (`sb_fields` in tick.py), several documents in one request (`path=in.(...)`). Never read a whole
  document for one field, never one request per item in a loop, never a big document on a timer without checking
  `updated_at` first (docs/pages/data-use.md has the history: this took Slate over the free plan on Dec 1).

## 4. What the page shows

- All outside text (ESPN, The Athletic, Claude, names people type) goes into the page as text: `el(tag, cls, text)`
  or `textContent`. `innerHTML` is only for fixed icons written in the code, never for anything built from data.
- Links from data: https only, and for links saved by the server, only the allowed hosts (`okLink`, worker/index.js).
- The script rule (CSP) stays: no `on...=` attributes, no `javascript:` links, no script from another site. A new
  outside address the page fetches is added to `connect-src` in `_headers`, and only if it is really needed.
- Security headers in `_headers` stay: nosniff, frame rules, referrer policy, permissions policy, HSTS, the CSP.

## 5. The iPhone app and its bridge (`ios/`, `280-ios-bridge.js`)

- The app loads only Slate's own address. Other sites open outside the app.
- The message handler accepts messages only from Slate's own address over https (the frame check in
  SlateWebView.swift). A new message type validates everything it is given and never runs text from the page as code.
- The passcode lives in the Keychain. The page cannot be inspected in TestFlight or App Store builds.
- Anything that needs a new build waits for DJ's yes (CLAUDE.md).

## 6. Dependencies
- Build tool: `scripts/terser.min.js`, a copy of terser 5 (BSD), run with node by `build.py` through `scripts/shorten.js` (DJ's yes, Jan 1, 2027). It never goes to the phone.

- Slate has almost none, on purpose: the Supabase library (a copy in `supabase.js`), `pywebpush` for the score job,
  two small minifiers copied into `scripts/`, and GitHub's own actions. Adding one needs DJ's yes and a reason a few
  lines of Slate's own code can't do the job.
- No script, style or font loaded from another site at run time. Copy it into the repo.
- Tools downloaded in a workflow are pinned to a version and checked against a checksum.
- The Supabase library stays at 2.49.1 for now (DJ, Dec 15, 2026): the current one (2.120.1) is twice the size (57 KB as sent against 28) and the only known issue in the old one is rated low, in a sign-in helper Slate doesn't call with outside input. Recheck monthly with npm's advisory list; update when a real issue appears, and bump sw.js's `SHELL` name with it.

## 7. Speed budgets

Measured Dec 12, 2026 on the live site (Web 3.243.4, a Saturday night with games live, test account, phone-sized
browser, nothing cached). Re-measure with `node scripts/netcount.js`. The first two rows are checked automatically.

| What | Measured | Budget |
|---|---|---|
| index.html as sent (gzip) | 710 KB at 3.284.0 | 835 KB (DJ raised it from 811, later on Jan 1, 2027, with the app at about 810 and a cleanup to follow; from 787, Jan 1, 2027, with the app at 786.6; from 757, Dec 30, 2026, with the app under 1 KB from the limit; from 728, the evening of Dec 29, 2026, after that day's features filled it; from 720, Dec 20, 2026, for the Slate Labs navigation experiment; from 710 earlier that day for Live feed clip matching) |
| index.html as stored | 2,156 KB (2,304 KB at 3.269.0) | 2,680 KB (DJ raised it from 2,603 with the row above, later on Jan 1, 2027; from 2,527, Jan 1, 2027; from 2,430 with the row above, Dec 29, 2026; from 2,400, Dec 20, 2026, for Slate Labs; from 2,300 Dec 19 for team stats on team pages) |
| Files needed to start the app | 3 | 3 |
| Today's Slate, first load: requests in 8 seconds | 94 (about 78 since 3.243.7) | 85 |
| ... of those, to Slate's server | 12 | 12 |
| ... of those, to the database | 20 (4 since 3.243.7) | 6 |
| All games: requests in 6 seconds | 21 | 25 |
| Explore: requests in 6 seconds | 79 | 85 |
| Box Office: requests in 6 seconds | 41 | 45 |
| Teams, Settings: requests in 6 seconds | 7, 6 | 10 each |
| Slate open with live games: requests a minute | 35 | 36 |
| App in the background: requests a minute | 0 | 0 |
| First thing drawn (fast connection) | 0.8 s | 1.0 s |

Over the size budget: don't raise the number. Tell DJ what the change adds and what could come out or load later.

## 8. Speed and efficiency rules

- A page fetches only what it shows. Nothing for a page that isn't on screen (render() already redraws only on-screen
  pages), nothing for a section that is collapsed, no fetching ahead "in case".
- Never fetch the same thing twice. Before adding a fetch, look for the cache or the in-flight request that already
  has it (scoreboards in 040-live.js, shared documents in db-shim.js). ESPN refreshes about every 10 seconds; asking
  more often, or with a cache-busting address, gets nothing newer.
- Live updates poll only leagues with a live or about-to-start game, at the current speeds (slate and favorites 10 s,
  other live games 20 s, Live feed 4 s), batch what they can, and stop when the app is in the background
  (`visibilitychange`). A new timer must stop in the background too.
- No DOM work while a finger is down or within 0.4 s after it lifts. No retry loop that redraws. All games caps at
  16 games and 10 live per page.
- Static files are cached; the page is refreshed only when version.json's build changes (sw.js). API answers that
  are the same for everyone are cached at Cloudflare (`caches.default` or `cf: { cacheTtl }`) with a time that fits
  how often the source changes.
- Pictures: ESPN's resized logos (the `combiner` address with a size), never a full-size image for a small spot.

## 9. The server's limits and background jobs

- One run of the worker (a request, a timer tick, a workflow) may make 50 outside requests on Cloudflare's free
  plan. Past that, calls fail silently, even the one that would save the error. Keep a run under 35; split bigger
  work into another run (`env.SELF.fetch` or a new workflow instance), as the alerts and the news wire do.
- 100,000 worker requests a day. The timers use about 6,000; each phone with Slate open about 300 an hour. A new
  timer or a faster poll of Slate's own server needs this sum redone.
- Timers: every run should find out cheaply that there is nothing to do (one `updated_at` read, a time check) before
  doing real work. No second timer for something an existing one can carry. No duplicate runs of the same job.
- The number job (`scripts/tick.py`) runs every 10 minutes, started by the worker. Its `concurrency` group stays.
- Nothing that costs money without DJ's yes: no paid plan, no paid API, no Claude call on a timer except the news
  wire he approved (at most 8 a day, inside the daily budget), the day recap (one a day), the college starting QB check and the best plays of the day (one a day; section 2). Slate's analysis (section 2) isn't on a timer: an open Live feed asks.

## 10. Plan limits (all free plans), as of Dec 12, 2026

| Service | Limit | Slate's use |
|---|---|---|
| Cloudflare Workers requests | 100,000 a day | about 6 to 10% |
| Cloudflare outside requests per run | 50 | heaviest runs about 35 |
| Cloudflare timers | 5 | 2 |
| Supabase data transfer | 5.5 GB a month | est. 1 to 2 GB since 3.208.2; DJ confirms on the Usage page |
| Supabase database size | 500 MB | not measured; nothing is deleted yet |
| Supabase live connections | 200 | one per open phone |
| GitHub Actions | free for a public repo | about 144 short runs a day |
| Claude API | DJ's budget: $15 a day for everyone but DJ, 10 a day per person | see stats/usage |

## 11. Before you push: the check

1. Does the change add a key, an address that needs no login, a Claude call, a table, a database function, a timer,
   a poll, a dependency, or an outside address? Read that section above.
2. `python3 build.py` printed no "STANDARDS CHECK FAILED".
3. A change to what a page fetches: run `node scripts/netcount.js` and compare with section 7.
4. If anything here would be broken: stop, tell DJ which standard and why, and wait.
