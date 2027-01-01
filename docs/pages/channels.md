# Channel links and the Watch sheet
Last updated: Dec 31, 2026, 4.41.0
Code: `watchLink`, `openWatch`, `watchOptions` in `src/app/010-core.js`, `013-channels.js` (extra channels), `216-espn-game.js` (the exact game in ESPN), `oneTv` in `060-cards.js` (one channel a card).

## On TV is gone (4.41.0, DJ Dec 31: "Remove On TV from app and all code associated with it")
- Removed: the page (My TVs and Channels tabs), the TV setups, its Rules, My channels, the menu entries, `210-tv.js`, `215-tv-setups.js`, their styles. The channel and its link on game cards, the matchup and the Live feed stay. To look at the old code: `git show 76d736d:src/app/215-tv-setups.js`.
- People's saved setups (`data/users/<uid>/tv-setups`) and the `slate-tv-*` keys on phones were left alone; nothing reads them.
- `SlateApp.go("tv")` opens the slate: iPhone builds up to 4.28.2 still draw an On TV button in the app's own (Classic) menu (`Destination.all` in `ios/Slate/RootView.swift`). Take that one line out with the next iPhone build DJ approves, and the mentions in `ios/WEEKEND.md`.
- Ask Slate answers "what's on ESPN" with the games; its closest page is All games. A saved Labs bar with On TV on it gets the next page instead.
- The dashboard (`status.html`) keeps the page's name so older usage still reads "On TV".

## Done
- 3.130.10 (DJ, Nov 25): Prime Video links open the Prime Video app. Its web home page isn't claimed by the app (it stayed in Safari), so `APPS.prime` carries a third entry, the app address `aiv://aiv/home`. Inside the iPhone app (`inApp()` in `010-core.js`) a tap tries that first; if the page is still showing 1.5 s later (app not installed) the web address opens. Safari on the web keeps the web link. Works with every build out (no `ios/` change: the app already hands any non-web address to iOS). Any other app whose home page stays in Safari can get the same third entry.
- 3.134.4 (DJ, Nov 26): every channel button (`watchLink`: game cards, matchup, Live feed score bar) opens the Watch sheet, even with one app (one solid "Open X" button). The Lock Screen Watch button (`SlateApp.watch` in `280-ios-bridge.js`) still opens a single app directly, since it's tapped from outside the app.
- 3.134.7 (DJ, Nov 26): channel button tap areas. Measured with elementFromPoint: slate/All games card channel (`.g-side .net`) was 53x45 drawn but only ~25 px tall to a finger on live cards, because the Feed button's 44-point `::after` covered its lower half. Fix in `050-ux-review.css`: on `.has-feed` cards the channel button sits above Feed (z-index 2) and its box stops where Feed starts. The Live feed's `.fd-mw` (44-point `::after`) was already fine. DJ: don't make them bigger, he hits them by accident (that's why the popup exists).
- 4.1.0 (DJ, Dec 29): **exact game in ESPN's app**, a trial for the admin account (and `tester`) in the Watch sheet: `src/app/216-espn-game.js`, called from `openWatch(n, opts, g)`. Works from game cards. Both addresses are ones ESPN's public game feed lists per game (`header` / summary `links`): `sportscenter://x-callback-url/showGame?sportName=&leagueAbbrev=&gameId=` (game page; falls back to the espn.com game page, which ESPN's app claims) and `watchespn://showEvent?gameId=` (stream, live games in the iPhone app only; from the retired WatchESPN app, unproven). `egFind` needs both full team names and exactly one unfinished game that day. Not used: `showWatchStream?playID=`, whose id comes only from ESPN's private schedule.
- 4.2.0 (DJ, Dec 29, after trying both on his phone): the game page link worked, the stream link didn't and is removed. For everyone now: `egOffer` turns the sheet's own ESPN button into "Open this game in ESPN" once the game is matched; no match keeps "Open ESPN". The link is the plain espn.com game page (`egUrl`), which ESPN's app claims in its apple-app-site-association file; the `sportscenter://` address gave DJ an extra popup (most likely iOS asking to open ESPN), so it isn't used. Also in Simple mode and the Lock Screen Watch button's sheet.

## Open
- This game in ESPN: the Lock Screen Watch button opens ESPN's app directly for ESPN+ only games (one app, no sheet).

## Channels on game cards (3.262.2, Dec 16)
- Cards show only channels with a watch link (3.253.1), so channels missing from the 010-core.js lists vanished. Added in
  `src/app/013-channels.js` (fold into 010-core.js when that shared file is free): ION and BET as national (YouTube TV),
  SECN+ and ACCNX open the ESPN app, B1G+ opens bigtenplus.com. `scripts/slates.py` renames ESPN's "Tele" to Telemundo.
- Still hidden on cards: MW+ (Mountain West Network), no confirmed watch address yet. To find more: scan a week of ESPN
  scoreboards for national broadcast names that `watchOptions` doesn't know.
