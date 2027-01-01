# Sign-up, log-in and the welcome walkthrough

Files: `src/boot/db-shim.js` (the log-in and sign-up page, "gate"), `src/app/232-welcome.js` (walkthrough, rules from
answers, a favorite's event, Settings > Account), `src/styles/085-welcome.css`, `worker/signup.js`
(invites and sign-up; one hook line and one import in `worker/index.js`).

## 4.44.4: no Invite someone in Settings (DJ, Dec 31, 2026)
- DJ: "Remove invite someone link in settings". The row, its sheet, the list of invites and the "iPhone app link" box are
  gone from the app. People and Remove stay; they use `/api/invite` (`list`, `remove`).
- Links already sent still work until they run out (7 days). The server side is unchanged (`worker/signup.js`), so the
  sheet can come back from git history. The saved TestFlight link (`config/app`) is still used; nothing in the app changes it.
- New people join in the iPhone app (`app-signup.md`). Nobody can join from the website without an invite link.
- Parts below that describe the invite sheet are history.

## What's done (3.59.0)
- **Invite only** (DJ's choice, Nov 16, 2026: the site is public and every account can spend Claude summaries).
  Settings > Account > Invite someone (DJ's passcode only) makes a link `/#invite=CODE`. It works once, lasts 7 days,
  and the sheet lists invites (waiting, used and by whom, ran out) with Cancel. No open sign-up, ever, unless DJ asks.
- **Sign-up**: the link (or the code typed in from "I have an invite") opens "Set up your Slate": first name and a
  passcode of 8 or more characters. The worker adds the person to `users/registry` with cap 10, the same as the
  "Add a person" GitHub action, and picks their id from their name (letters only, never an id that already has data
  under `u/<id>/`). That action still works for adding, renaming and removing people.
- **Log-in page** replaces the old pop-up prompts: Log in, I have an invite, Just look around (view only).
  Settings > Account shows who's logged in, with Log out.
- **Welcome walkthrough** (`wlStart`): intro, teams, leagues, how big a slate, a few preferences, notifications, done.
  Shown by itself only to someone new: right after sign-up (`slate-welcome` flag on the phone), or on a first log-in
  when nothing of theirs is saved yet (no settings and no `welcome` document). DJ never gets it by itself. Anyone can
  run it from Settings > Account; then nothing changes until "Replace my rules" on the last step (teams are the
  exception: they save as you pick, like in Settings).
- **Rules from answers** (`wlRules`): the three sizes are the `WL_SIZE` table (each league's starting rules and the
  most games a night). The preferences step overrides ranked college games, national TV, events and earliest start.
  The result is ordinary rules (v2), so Settings > Slate rules edits all of it. "All" events only switches on event
  groups for sports the person follows.
- **A favorite team's event** (`wlFavEvents`, DJ Nov 16): if one of your teams plays in an event your rules weren't
  showing, the event's name is added to `rules.eventsOn`, so its other games go on the slate. Switching it off in
  Slate rules puts it in `eventsOff`, which is respected. Runs for everyone, each time the day's games arrive (it
  wraps `maybeAutoAdd`).
- Notifications step: my teams, slate games, morning brief, morning email (asks for the address, 7 AM), and the
  same "turn on for this phone" as Settings > Notifications. No new native code: no TestFlight build.

## Added in 3.61.0
- Account rows now live on Settings > Account and people (`#acct-slot`; see `docs/pages/settings.md`).
- **Try the new user setup** (DJ only): `window.slatePreviewSignup` shows the sign-up page as a preview (nothing is
  sent), then `wlStart(true, true, name)` runs the walkthrough blank. While `wl.preview` is on, `saveSettings`,
  `saveNotify`, `saveLineup` and `maybeAutoAdd` do nothing (wrapped in `232-welcome.js`), and DJ's teams are put back
  when it closes. It differs from "Welcome walkthrough", which starts from your own setup and replaces your rules.
- **People** (DJ only): `/api/invite` answers now carry `people` (everyone in `users/registry`, with today's Claude
  summaries); `action: "remove"` with an id takes their passcode away. Their data under `u/<id>/` stays, and the
  sign-up code never reuses an id that has data.
- Styles moved out of `db-shim.js` into `src/styles/085-welcome.css`.

## Admin (3.62.2)
- `whoIs` (worker/index.js) returns `admin: true` for the owner's passcode, and for a `users/registry` entry with
  `admin: true` (nobody has it; nothing in the app sets it, so adding an admin means editing that entry by hand).
  `/api/whoami` passes it on and the phone keeps it as `slate-admin`; `isAdmin()` in `232-welcome.js` decides which rows show.
- Admin only, on the server and in the app: `/api/invite` (new, list, cancel, people, remove), reading `/api/feedback`,
  `/api/newsletter` and `/api/bc-probe`; in the app also Try the new user setup, the Claude summaries cost line, and
  The Athletic FC newsletter (its link comes from DJ's Gmail). An admin can't be removed from People.
- The many other `id === "dj"` checks are not permissions: the owner's data lives at the top level and everyone
  else's under `u/<id>/`.

## Why things are the way they are
- **Passcodes chosen at sign-up are stored as an HMAC, not a plain SHA-256.** The `docs` table can be read by anyone
  with the page's public key, so a plain hash of a passcode someone picked could be guessed offline. The key comes from
  the worker's `SUPABASE_SECRET`. If that secret is ever replaced, people who signed up by invite need a new invite
  (people added with the GitHub action are not affected). Invite codes are stored the same way.
- Sign-up refuses a passcode that already belongs to someone without saying so, and an invite locks after 8 such
  misses, so an invite can't be used to guess other people's passcodes.
- The walkthrough and the log-in page are laid over the app from JS (no `body.html` markup): other threads held
  `body.html`, `shell.html` and Settings when this was built. Account rows are inserted above the Claude summaries row.
- `scripts/shots.py` gained `--gate [invite]`, `--readonly`, `--eval` and `--name` to screenshot these.
  **The "test passcode" in the project instructions is Drew's real profile**: always use `--readonly` when a
  screenshot run taps anything that saves.

## Open
- "Skip late games" doesn't exist as a rule (the engine only has "starts after"), so the walkthrough asks for an
  earliest start instead. A latest-start rule would be a change to `050-slate-engine.js` and the Slate rules page.
- The thumbs up/down learning could feed the walkthrough's starting rules later.
- (3.156.0, needs iPhone build 59+) no passcode typed in the app after a Safari setup: see "Open Slate" below.

## One-link invites (3.155.0, DJ Nov 26)
DJ texts one link; on an iPhone it goes: sign-up page (shows the 3 steps) > walkthrough > "Last step: get the iPhone
app" > TestFlight public link > log in to the app with the new passcode (their slate is already saved). Web only.
- The TestFlight **public link** lives in the `config/app` doc (`testflight`), set by an admin on the invite sheet
  ("iPhone app link", `/api/invite` action `applink`; only `https://testflight.apple.com/join/…` is accepted). The
  server sends it as `app` with `/api/invite-check`, `/api/signup` and every `/api/invite` answer; the phone keeps it
  as `slate-app-link`. `window.slateWantsApp()` (db-shim.js) returns it only on an iPhone/iPad in a browser, never in
  the app. No link set = the old flow (Slate in Safari).
- Done step: "Get the app" saves (`wlFinish`) and opens TestFlight in a new tab so the saves aren't cut off;
  "Use it here" just finishes. The notifications step says the app will ask, and the `welcome` doc gets
  `askPush: true`; the app's first open (startup check in 232-welcome.js) then calls `pushTurnOn()` once
  (`slate-push-asked` flag), which existing builds support.
- Fixed: a save at page start called `askPassNow`, which replaced the sign-up page with "Log in". It now never
  covers an open gate or a pending invite.
- `scripts/shots.py --safari` shoots the website as Safari on an iPhone (no app shell, pretend TestFlight link),
  e.g. `shots.py lineup --gate invite --safari`.
- DJ's side (App Store Connect): TestFlight > the external group (Friends) > Public Link > Enable; the newest build
  must be in that group and through Apple's beta review. External testers wait for review on new versions.

## Open Slate from Safari (3.156.0, iPhone build needed; DJ chose it Nov 26)
- "Get the app" (end of the walkthrough) now leads to an "Open Slate when it's installed" screen in Safari (`appWait`,
  232-welcome.js; comes back on reload while `slate-app-wait` is set). Open Slate asks `/api/handoff` {action:"new",
  pass} for a one-time ticket (20 minutes, HMAC in `users/handoff`) and goes to `slatedj://open#h=<ticket>`.
- The app: `slatedj` URL scheme in `ios/Slate-Info.plist`; `WebModel.openLink` turns `#h=` into
  `slateHandoff(ticket)` (db-shim.js), which redeems it for a new device key (`g1-…` in `users/devices`, like Google
  sign-in, so `whoIs` is unchanged and People > Remove clears it) and logs in.
- A custom scheme, not universal links: universal links need the Associated Domains capability turned on for the App
  ID at developer.apple.com first (or Xcode Cloud's export fails), and this needs nothing from DJ.
- If the app is too old to know `slatedj://`, Safari can't open it; after 2.5 seconds the page says to install or
  update from TestFlight, or log in with the passcode.

## "Getting around" step (3.182.0, DJ Nov 27, 2026)
- DJ: the pages behind the hammer "are not intuitive enough to know they are there", and picked "Welcome step only" over a peek of the row on the slate or an always-on "More" label (so don't add those without asking).
- `WL_STEPS` has `around` between `notify` and `done`: a still picture of the bar with Box Office, On TV and Teams above the hammer (`.wl-nav`, the real menu icons cloned), then three lines: the hammer, the day arrows, Settings and search. Its top label is "Getting around", and the "Step n of 5" count leaves it out.
- Only with Three pages on (`wlAroundOn`); `wlGo` steps over it on the Classic menu.
- If the bar or the hammer row changes (283-three-pages.js), update this step's picture and words.

## Tour hand-off (3.208.4, DJ Dec 2, 2026)
- DJ: "I want the new user setup to finish saying that it's going to take the user through a tour of the app." The last
  page shows "Next: a quick tour of the app" and the button reads Start the tour, whenever the tour will run (`tourFor()`,
  so DJ only until the tour goes live, and always in Try the new user setup). With the iPhone app hand-off the line says
  the tour starts on the app's first open: `wlMarkDone` saves `tour: true` in the welcome doc, and the startup check runs
  `tourAfterWelcome` once in the app (`slate-tour-asked`). The tour never starts over Safari's "Open Slate" screen.
- Getting around says Explore, not News.
- Page-by-page report for DJ (Dec 2, Claude artifact "New user setup, page by page"); screenshots via
  `shots.py lineup --readonly --name welcome-N --init "localStorage.setItem('slate-welcome','1')" --eval ...` (the name
  must contain "welcome" or shots.py closes it). The open Duo in this mode has no "Getting around" page.
- 3.210.1: People says "Joined in the app" + date for registry entries with `via: "app"` (in-app sign-up, docs/pages/app-signup.md).

## The redesign in the Explore look (3.213.0, DJ Dec 3, 2026)
- Three steps across the top of every page (`.st3`; `steps3` in db-shim.js, `wlSteps3` in 232-welcome.js):
  1 Make an account, 2 Create your Slate rules, 3 Tour the app. Headings, cards and rows reuse Explore's `dv-sec` and `dv-card`.
- **Usernames.** Sign-up asks first name, username (3 to 20 of a-z 0-9 . _, saved lower case as `user` on the
  `users/registry` entry) and one passcode (shown while typing). Log in = username + passcode: `/api/whoami {user, pass}`
  checks `userMatches` (worker/index.js). The passcode alone still identifies the account for every other call, so
  phones already logged in stay logged in. DJ's username lives in `users/owner` (he has no registry entry).
- **People from before usernames** (DJ picked "They pick one"): `/api/whoami` returns `picked: false`, and the app asks
  once (`unameAsk`, Not now = again next open) and saves it with `/api/username {pass, user}`. Until then their id or
  first name works as the username. A username can't be anyone's username, id or first name, or admin/slate/tester.
- **Walkthrough steps** (`WL_STEPS`): why (three cards, the last starts the rules), teams (league buttons; pro leagues
  show every team as logo tiles; college football/men's/women's hoops show Top 25, power conferences, a list of the
  rest and search, with polls and conferences fetched straight from ESPN once a visit: football uses the playoff
  ranking when it's out), q (the questions, `wlQs` decides which apply), rules (every answer as one line; a tap jumps to
  that question and Next comes straight back, `wl.ret`), notify (unchanged, DJ will revisit), tour (Start the tour /
  Skip the tour; in Safari heading to the app, Get the app and the tour runs on the app's first open).
- Questions: sports, leagues, college football, college hoops, NFL, NBA/WNBA/NHL, MLB, European soccer, MLS and
  international, big events (all / my teams' / let me pick groups from `EV_CAT` / none), golf and F1 (`EV_RULES`),
  busy-night limit (4/6/8/10/none), earliest start (any/5/6/7/8 PM), Worth a look (close, upset, big; none = off).
  A league starts with `WL_START` picked (about "a good mix"). Answers map 1:1 onto rules v2 (`wlRules`) and `walRules`.
- The tour after the setup now runs for every new person (`tourAfterWelcome(preview, force)`); the card on the slate
  and the Settings row are still DJ's draft (`TOUR_ALL`).
- Dropped: the slate size page and Getting around (the tour covers it).
- Open: DJ will review the questions and redo Notifications next.

## Story questions (3.239.0, DJ Dec 12, 2026)
- DJ: "work like an Instagram story ... which leagues do you follow, then for each league what kind of games they care about".
  Concepts: https://claude.ai/artifact/D8ReSpoiqPKNMvPACWMta8 (DJ picked A, plain stories: no live count until the last page).
- `WL_STEPS` = why, q, rules, notify, tour. The "q" step is the story run (`wlQs`): `leagues` (every league plus Golf and
  F1 as chips; replaces the old sports + leagues pair), `teams` (`wlTeamsStep`, its league chips limited to the leagues
  picked, `wlTeamLgs`), one `lg:<league>` page each in `ORDER`, `golf`, `max`, `after`, `wal`. The old events question and
  `WL_START` are gone. Bars across the top (`.wl-bars`), a slide-in per page (`.wl-in`, off under reduced motion), a tap on the
  left quarter of the page away from buttons goes back, and `max` / `after` moved on by themselves (`wlBig`, removed in 3.327.0).
- A league's answers live in `a.ans[k]` (mine, big, rr, tv, riv, tour, all). `wlAnsList(k)` gives the rows and wording,
  `wlLgRules(k, ans)` turns them into that league's rules (`by`) plus big-event groups; `wlRules` sets `eventMode: "pick"`
  with only those groups, and events your teams play in still come along (`wlFavEvents`). Running it again reads answers
  back from the rules (`wlAnsFrom`, approximate). College "Big games" (a top-10 team) and "Ranked vs ranked" share the one
  ranked rule, so picking one unpicks the other.
- Admin preview: the rules page shows tonight's count from these rules beside the admin's own (`wlCountWith`, with his own
  teams) and Use these as my rules / Keep my rules (`wlUseCard`). Using them sets `state.rules` and the Worth a look picks
  and keeps them in `wl.keep`; `wlClose` puts his teams back first and only then saves. Undo restores the old ones. It is
  his own settings document, so there is nothing for the server to guard beyond the admin-only row.
- `window.slateWelcomePreview(name)` (admin only) opens the preview without the sign-up page; shots.py runs can drive it
  with `--eval` (override `window.slateIsAdmin` for the test account).
- Welcome cards (DJ Dec 15, 3.253.11): he picked 1, 5 and 12 from a list of 12: Tonight's games picked for you, The story on tap, Yours top to bottom. Others offered: Worth a look, the Board, one-liners, Suggestions, On TV, morning brief, Box Office, Make Picks, team events.

## Teams first, then every league (3.320.0, DJ Dec 28, 2026)
- DJ: "have the user add their favorite teams, and then go through every league asking users how they want to set up their
  slate rules for that league. So choices from all games to no games to only ranked matchups, to only playoffs, etc."
  He wanted it right before sharing with new TestFlight people.
- `wlQs`: teams, then `lg:<k>` for every league in `ORDER` that has `LG_OPTS` (leagues with one of their teams first,
  `wlMyIn`), then golf (every tour in `EV_ORDER` and F1, always shown), max, after, wal. The leagues page is gone, and
  `a.leagues` is now worked out from the answers (`wlSyncLgs`).
- Each league page (`wlAnsList`): Every game first, the league's kinds, then Only my teams (with a team there) or
  No <league> games (without). Only my teams / No games moves on by itself; Every game stays on the page (DJ, Dec 28, 3.320.1) (unless they came from the
  rules page to change one answer). "Skip the rest of the leagues" jumps to the golf page; skipped leagues stay off.
- Titles shortened to "<League>: which games?" so the folded Duo shows the choices without the heading taking three lines.
- DJ tries it from Settings > Account > Try the new user setup: it starts blank and saves nothing unless he taps Use these
  as my rules on the rules page (then it saves when the preview closes, with his own teams).
- Open: 18 leagues plus golf is a long run; if new people find it long, the next step is grouping the smaller soccer leagues.

## League pages, no automatic moves (3.321.3, DJ Dec 28, 2026)
- DJ trying it: "It should never automatically move to the next league. Every game fades out the other choices. Allow
  selection of as many choices if make sense. Automatically checking or unchecking choices is confusing. Make it easy for
  the user and obvious which league is being asked about and what the question is."
- League page: "League n of N" eyebrow, the league name as the heading, "Which <league> games do you want on your slate?"
  (`.wl-ask`), then the choices. Taps only toggle their own row. Every game on fades and disables the rest (ticks kept);
  No games / Only my teams on does the same. `wlLgRules`: all wins, then mine, then the kinds. Read as: Every game fading
  the rest is what DJ wants (it could also have been a description of something he disliked; check if he says so).
- College Big games + Ranked vs ranked together = ranked "big" (a top-10 team or two ranked teams): `normLg` accepts it
  outside `CHOICES` so All games and Worth a look filters don't grow a chip; MATCH.ranked in 050 and tick.py; Slate rules
  page shows it as a fourth ranked choice.
- 3.321.5: favorite teams page, tapping a league chip keeps the scroll where it is (DJ: "shouldn't auto scroll down the page").

## Leagues first, fewer pages (3.322.0, DJ Dec 28, 2026)
- DJ: "Remove max number of games on slate. Remove earliest start time. Too many soccer leagues, need a way for users to
  select the leagues they care about first." and "Remove morning email from notifications for new user setup".
- Order: teams, "leagues" (chips by sport; `wlPicked`: leagues with a team come ticked once via `a.pickAuto`, then only
  taps change them; unticking deletes that league's answers), one page per picked league, golf+F1, Worth a look.
- New people: max 0, after 0 (no limit). Running it again keeps the saved max/after. Morning email row gone; the save
  only runs if it changed (it can't now). Settings keeps all three.
- 3.323.1 (DJ: college hoops tournaments add too many games; "For new users, don't let them select that"): no Tournaments choice on ncaam/ncaaw pages. March Madness is off for new people too unless their team plays or Settings turns it on.
- 3.323.2: DJ picked "Yes, March Madness only": ncaam/ncaaw pages have "March Madness" (event group <lg>:ncaa only).
- 3.324.1 (DJ: "Don't add those other ones"): event group `<lg>:post` (NIT, Crown, CBI, WBIT, WNIT) split from `<lg>:ncaa`; unset, it follows `:ncaa` (engine, tick.py, slate-kit) so existing rules don't change. Setup sets `:post` false.
