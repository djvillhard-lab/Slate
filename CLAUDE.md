# Slate: brief for every Claude chat

Slate is DJ's phone sports app: it builds tonight's watch slate automatically, then follows the games live.
Live at https://slate.djvillhard.workers.dev (Cloudflare Workers, deploys every push to `main` in about a minute). Data lives in Supabase. The iPhone app (`ios/`) is a native shell that loads the live site; Xcode Cloud builds it for TestFlight. README.md has the architecture.

## Where the code is
`index.html` is **generated** (1 MB): never read or edit it. Edit `src/`, then run `python3 build.py`.

| Page or area | Files in `src/app/` |
|---|---|
| The slate (Today's Slate) | `170-slate-page.js` (page), `178-daily-games.js` (Daily games links), `050-slate-engine.js` (which games), `180-worth-a-look.js` (Worth a look, learning, rule wording), `190-rules.js` (Slate rules page) |
| A game: quick look and matchup | `140-game.js` (matchup), `145-live-feed.js` (football Live feed), `150-game-row.js` (card and quick look; its box is `trayBlock` in `110-box-score.js`), `100-highlights.js` (live highlight, preview line), `090-box-data.js` + `110-box-score.js` (box scores, soccer lineups) |
| All games (and the ticker) | `160-all-games.js` |
| Teams and team pages | `130-teams.js` |
| Box Office and Moments | `120-box-office.js` |
| News | `200-news.js` |
| Best plays of the day (opens from the bell) | `294-best-plays.js` (`worker/best-plays.js`, `worker/plays-pick.js`, `worker/plays-missed.js`, `scripts/bestplays.py`, `docs/pages/best-plays.md`) |
| Channel links on cards and the Watch sheet | `watchLink` / `openWatch` in `010-core.js`, `013-channels.js`, `216-espn-game.js` (`docs/pages/channels.md`) |
| Notifications | `220-notifications.js` |
| The bell and its list (messages, what's new) | `231-bell.js` (`docs/pages/bell.md`) |
| Settings (and team search) | `230-settings.js` |
| Live scores, Lock Screen scoreboard | `040-live.js` |
| Weather icon on cards | `046-weather.js` (`worker/weather.js`, `docs/pages/weather.md`) |
| Claude on demand (summaries) | `080-claude.js` |
| The app tour | `234-tour.js` (`docs/pages/tour.md`) |
| Simple mode | `287-simple.js` (`docs/pages/simple.md`) |

**Shared files** (every page uses them; check with DJ before big changes): `010-core.js` (config, leagues, `state`, `SLATE_VERSION`), `020-look.js`, `030-helpers.js`, `060-cards.js`, `070-navigation.js`, `240-chrome.js` (top bar, menu, `render()`), `250-actions.js`, `260-persistence.js`, `270-wiring.js`, `280-ios-bridge.js` (window.SlateApp ↔ `ios/Slate/WebModel.swift`), `290-layout.js`, `300-startup.js`, `styles/040-components.css`, and `ios/`.

Also in `src/`: `body.html` (markup, `#view-*`), `styles/` (`020-base.css` shell, `030-duo.css`, `040-components.css` everything else, `050-ux-review.css`), `shell.html` (skeleton and file order). Never open `styles/010-fonts.css` or `data/teams.js` (one huge line each).
All `src/app/*.js` files share one function scope and run in name order: a new file goes in by number, after whatever it uses at load.
Elsewhere: `worker/` (API, cron, alerts), `scripts/` (tick.py, score/odds jobs, `shots.py`), `sw.js`, `ios/` (`ios/WEEKEND.md`), `docs/` (`DESIGN.md`, `STANDARDS.md`, `pages/` handoff notes).

## Before you start
**Who you work for:** the person named in your session context. In a Claude Code session someone runs on their own, it's whoever runs it (Drew starts with "I'm Drew"). If you can't tell, ask before you claim or commit. "Ask DJ" below means ask that person.

**Claim the page on `docs/WORKING-ON.md`** (DJ's and Drew's Claudes can't see each other):
1. `git pull --rebase origin main` and read the sheet.
2. If your page or any file you'll change is on it: **stop** and tell the person who has it and since when.
3. Otherwise add one row (who asked, page, files, start UTC), commit `<Name>: started <page>`, and push to main **before writing code**. Rejected push: pull --rebase and go back to step 2.
4. Shared files get their own row with "shared" in the page column (e.g. `shared: 240-chrome.js`); one person holds each.
5. Remove your row in the push that ships the work. A row older than 24 hours is abandoned: remove it and say so in the commit.

- Read `docs/pages/<page>.md` if it exists. Changing anything people see? Read `docs/DESIGN.md` first.
- **Every page must follow the Slate Design System** (https://claude.ai/artifact/QCey7VsEnsRkKvZ1udkvzT: colors, type, spacing, corners, cards, the dark look, and controls in reach of the right thumb on the iPhone Duo).
- One request = one release: bundle the fixes from one message into one version.
- If a request could reasonably go two ways and a wrong guess means redoing it, ask DJ first. Otherwise build.
- **Pace (DJ, Dec 15, 2026):** wrong data, crashes and things cut off or covered ship the same day. Anything that moves, restyles or renames a page waits for the weekly release, with a three-line "What's new" in its changelog entry. A page that just moved keeps its new home for at least 30 days (`docs/pages/app-review.md`). Live feed changes go out in one release a day at most, except wrong data, crashes, and things cut off or covered. Big new ideas start in Slate Labs.

## Shipping a change (every time)
**Anything that needs a new iPhone build waits for DJ's yes (Nov 16, 2026).** A push to `main` touching `ios/` starts an Xcode Cloud build by itself. So never push or merge `ios/` changes to main, or start a build any other way, until DJ has said yes to that change in so many words. Do the work on your branch, check it, tell DJ what it is and why it needs a build, and keep your sheet row while it waits. A change with a web half ships the web half now only if it works with the build people already have.

1. `git pull --rebase origin main`.
2. Change `src/` (or `worker/`, `scripts/`, `ios/`).
3. Version from the newest CHANGELOG.md entry **on main now**: fixes and tweaks bump the last number, new features the middle one. Set `SLATE_VERSION` in `src/app/010-core.js` to match.
4. Add the CHANGELOG.md entry on top, in DJ's plain style, with its TestFlight line: `TestFlight: <last build>, no new build (web only)`, or the new build when `ios/` changed (see the top of CHANGELOG.md).
5. `python3 build.py` (embeds the changelog, stamps index.html and version.json, refuses if version and changelog don't match; runs `scripts/budget.py`). If it says index.html was edited by hand, move those edits into `src/` first. To read a page error by line number, build with `--plain`, look, then rebuild; never commit a `--plain` build.
6. Check it: `python3 scripts/shots.py <pages> [--sizes folded,open,iphone]` and look at every screenshot; it prints page errors, too-wide pages and script-rule blocks. Sign in only as the **test account** (`tester`; passcode in `/mnt/project-files/test-account/passcode`, which shots.py reads itself). Never use anyone else's passcode, never put one in the repo. Show DJ screenshots only when asked or when a request could go two ways.
7. Check the **Standards** below, commit per **Commit messages**, push with `scripts/push.sh` (it refuses a page with merge-conflict marks or one that doesn't match `src/`). Rejected: pull --rebase, renumber, rebuild, push. On a conflict in `index.html` or `version.json`, resolve `src/` and CHANGELOG.md, then `python3 build.py --force`.
8. If it fixes in-app feedback: after it ships, `python3 scripts/feedback.py --open`, then `--done <id> --note "<few words>" --version <v>` (needs the reader key; skip without it).
9. **Keep the app tour current (DJ, Dec 2, 2026):** a new feature, or a renamed, moved or removed page, tab, button, bar, Board, Explore, picks or Settings row the tour shows, updates `tourSteps` in `src/app/234-tour.js` in the same push, noted in the changelog. A new feature everyone can use also gets one line in `BELL_NEWS` (`231-bell.js`), never a fix.
10. Start the reply with the new version number and what changed.

**The page's script rule (CSP):** never write `on...=` attributes or `javascript:` links into HTML (use `addEventListener`). No script files from other sites (copy them into the repo). Fetching from a new outside address needs it added to `connect-src` in `_headers`, or it fails silently.

## Standards (every change, before you push; details in `docs/STANDARDS.md`)
If a change would break one, stop and tell DJ.
- **Secrets:** no key, token, passcode or hash in code, commits, workflow inputs or logs.
- **Server:** anything beyond public sports data checks the passcode (`whoIs`); people touch only their own `u/<id>/`; admin actions check `me.admin`.
- **Claude costs money:** it runs only on a tap (exceptions: the News write-up, the day recap, the best plays of the day and its headline check, the college starting QB check and Slate's analysis in the Live feed, `docs/STANDARDS.md`), is counted (`logUsage`), and is stopped by the 10-a-day cap (for everyone but DJ) and the daily budget before the call. Nothing else that costs money. Free ESPN data needs no limits.
- **Database:** row level security on every table; the public key reads only shared game data; read only needed fields, batched, never in a loop or blind on a timer.
- **Page:** outside text goes in as text (`el`, `textContent`), never `innerHTML`; data links are https.
- **iPhone bridge:** accept messages only from Slate's own address; validate every message.
- **No new dependency** or outside file without DJ's yes.
- **Speed:** fetch only what the page shows, never twice; live polls cover live games only and stop in the background; no idle timers. Changed what a page fetches? `node scripts/netcount.js`.
- **Server limits:** under 35 outside requests per worker run (the hard limit of 50 fails silently).
- **Budgets:** "STANDARDS CHECK FAILED" or a red X on GitHub means stop; never raise a budget yourself.

## Commit messages (DJ and Drew read the feed)
- Author = the person who asked: `--author` with their GitHub noreply address from **People**. Never a real email or token.
- First line: `<Name>: <Page>: <what changed for the person using the app>`, plain English, no file or function names, under ~70 characters (e.g. `DJ: All games: the filters are back on the left side`). Non-app work uses the same shape.
- Then a blank line, the version (`Web 3.53.2` or `no app change`), technical detail, and the required trailers. Squash merges follow the same rule.

## People
| Name | GitHub login | Commit author | Prefix |
|---|---|---|---|
| DJ | `djvillhard-lab` | `DJ <269000479+djvillhard-lab@users.noreply.github.com>` | `DJ:` |
| Drew | not added yet | `Drew <id+login@users.noreply.github.com>` (fill in when Drew joins; setup in `docs/SETUP-DREW.md`) | `Drew:` |

## DJ's rules for Slate
- One design style: `docs/DESIGN.md`. Keep the current colors and theme unless DJ asks.
- Built for one hand, right-handed. Main phone: iPhone Duo (folded cover screen, unfolded two panes, the native app's side strip).
- Any change to the Duo strip menu goes into the regular iPhone menu too, and the other way round. When views or native-facing features change, keep `280-ios-bridge.js` and `ios/` (strip buttons, WebModel) in step.
- Show only stats a source actually provides. Never estimate or recreate one (no made-up xG).
- People pick Classic, Glass or Marquee in Settings: any look change is checked in all three at the smallest and largest text size (`docs/pages/designs.md`).
- The Cloudflare site and the iPhone app are the only versions: nothing that only works in a Claude-hosted copy.
- Plain, specific wording in the app and the changelog.

## Keeping chats light
- Read only the files for your page: grep with line numbers, then read just those lines.
- End every thread by updating `docs/pages/<page>.md` (done, open, decisions and why) in the same push.
- Use `scripts/shots.py` for checks; improve it rather than building your own.
- Changed the one-liners (`100-highlights.js`, `105-pv-notes.js`)? Run `node scripts/lines_check.js` before shipping. Changed what Claude is told (`worker/index.js` RULES, `080-claude.js`)? Dates go to Claude in US Eastern time, never UTC.
