# Loading: nothing pops in (4.0.7, Dec 29, 2026)
DJ: "Opening a quick preview of a game has a small glitch with the data not already showing/loaded within the preview... including when opening the app after it was closed. Fix all of those small visual errors during loading times."

## How it works now
- Opening the app: settings are drawn at once from this phone's saved copy (`peek()` in `src/boot/db-shim.js`, `useSettings` in 300-startup.js, `state.settingsOld`). While only that copy is in, nothing saves (`settingsEdited`); when the server's copy arrives, a change made meanwhile goes on top of it and is saved. Anything new that writes settings on its own must check `settingsOld`.
- The page stays hidden until its first real draw sets `data-view` (020-base.css, 5 s safety). `slate-bg` holds the last background color so Sunday Paper opens cream. No transitions until `html[data-up]` (700 ms).
- Quick look: `slate-ql` (143-quick-final.js, 2 days) keeps the stadium and players to watch from summaries Slate already read. A game never read gets empty rows of the right height (`.ql-hold`, `.ql-hbox`, `.ql-hodds`). `trayFresh` (110) swaps only the open quick look and `glide` (160) moves it to its new height.
- Slate cards that change height by 3 to 79 px glide (`slHold`, 240-chrome.js).
- Empty cards (`.sk`) stand in for "Loading your slate" and for Explore until the day's page is read.
- Requests are shared or reused (`rkFetch`, `pdLoad`); nothing is fetched "in case" (docs/STANDARDS.md).

## Lines and players before the tap (4.3.1, Dec 29, 2026)
DJ: "Still taking a second to load the betting lines and top player info in a short game preview". Holding the space wasn't enough.
- ESPN's scoreboards already carry the stadium, the DraftKings line and each team's leaders. `qlLearn` (143-quick-final.js) keeps them from every scoreboard read (`recLearn` in 040-live.js, `bxDayEvents` in 110), in memory and in `slate-qs` on the phone; `qlSb(g)` looks a game up. No extra data requests. The slate's leagues are read first (`recSweep`).
- The game's own summary still loads after the tap and wins. Not on the scoreboard: hockey and soccer last five (space held), soccer games played, football's expected starting QB. ESPN's soccer `form` letters aren't used: they differed from the summary's last five (Fulham, Dec 30).
- Photos: `PD_FACE_OK` shows a photo already seen at once; up to 8 upcoming slate games' photos load 3 seconds after opening.
- Measured on a slow connection (NBA game off the slate): line at 4.0 s and players at 4.7 s before, both in the first frame after.

## The page holds still on opening (4.9.2, Dec 30, 2026)
DJ's screen recording (opening Slate from the Lock Screen scoreboard): the whole page, header and back button included, hopped 1px for one frame at about 0.1, 0.4 and 1 second. That was `fitWidth` (290-layout.js): it scrolls down 1px and back to make iPhone re-fit the page after a turn or fold, and it also ran on every open, return and focus.
- `fitScreen()` is what the screen measures now (window, screen, angle, zoom). `refit("same")` (open, return, focus) skips the scroll when it matches the last good fit. A turn, a fold or a zoomed page still gets the full re-fit.
- If the page ever comes back too wide or zoomed after opening, look here first.
- `posterFit` (140-game.js): the matchup header's names shrink together until the longest word fits its column, before the page is painted.

## Explore opens right away, and the loading sign (4.10.1, Dec 30, 2026)
Nate: "Tapping the explore tab takes a bit to load. It feels like it's refetching from espn on every render." It wasn't: a return visit fetched nothing. Every open rebuilt and laid out the whole page (about 12,000 px) before showing any of it. The first open also waited for the headlines.
- Coming back: `nw.back` (set in renderTop) makes `renderNews` keep the page it has when `nwSig()` is unchanged and it's under 30 minutes old, then redraw 0.4 s later. Anything new that changes what Explore shows from another page goes in `nwSig`.
- `.dv-lite` (`nwLite`): opened at the top, cards far below aren't laid out until scrolled near (`content-visibility`). Off when a draw happens scrolled down or Back returns to a spot (`nw.y`, 070-navigation.js), so nothing moves.
- Headlines: `slate-nwf` on the phone (2 days, 30 a league), read again when older than 10 minutes; `nwFeedIn` redraws once for all leagues. The day's page: `peek()` in the first draw, and one read 4 s after opening Slate when the phone has no copy of today's.
- Team lookups are remembered (`TEAM_BY`, `TEAM_HIT`, `nwFt`); `nw.w` holds the width for a draw (asking mid-draw forces a layout).
- Not done, on purpose: ESPN answers kept on our server. ESPN already answers fast and it would spend Cloudflare requests.
- Measured (4x slower processor, 0.6 s network): coming back 2.7-3.2 s to 0.35 s, first open 2.0 s to 1.2 s.
- Loading sign: `ldSign(node, key)` (030-helpers.js) clones `#boot-load` (first thing in body.html); `.ld` waits 0.8 s. DJ said "slate hammer emoji": it's Slate's own hammer mark. The time before the page itself arrives belongs to the app (`ios/`).

## A box score opens in place (4.10.2, Dec 30, 2026)
DJ: "Opening the box score from the mavericks game does a little glitchy flick before showing the page." In since 3.299.0, not from 4.10.1. `topAgain` (250-actions.js, a new page starts at the top) scrolled the page back up between two `boxLand` jumps, and the page showed its top until the box score had loaded.
- `topAgain` leaves the page alone while a box score is being opened (`boxJump()`).
- `boxWatch` (140-game.js): a ResizeObserver puts the page on the box score before each frame is painted while cards above it grow; ends at the first touch or after 8 seconds.
- Before the data is in, the "Loading the box score" card takes the box score's id, a screen tall, so there is a place to land.
- Checked on MIA at DAL plus NHL, Premier League and a bowl game.

## The first seconds after opening (4.53.10, Jan 1, 2027)
DJ: "When slate opens, it still feels like the app isn't ready immediately. It's loading, glitching, logos/flags aren't ready". Filmed on a slow connection with pictures delayed too:
28 jumps in the first 3 seconds before, 0 after (Classic and Glass, folded, open, iPhone); logos 0.3 s after the cards before, in the same frame after.
- **sw.js never runs inside the iPhone app** (WKWebView needs `WKAppBoundDomains` in Info.plist; Slate has none). So nothing sw.js keeps, logos or the page, is kept in the app. Don't count on it there.
- Pictures: `PICS` / `slate-pics` (045-team-logos.js) keeps the slate's logos and flags as data (48, 30 days), ready before the first draw. `picHarvest` hands loaded pictures to the redrawn cards. New slate pictures: `picTake(u)`, else `picNew(u)` with `picSrc(u)`.
- The wobble: the slate redraws about ten times in two seconds, and `slHold` measured cards before `--lgh` was set, so each card glided 3px and back. `sideNow` sets it during the draw.
- One-liners: the clean-up of old saved lines also matched today's "Both on a roll" lines.
- `keptGet` / `keptPut` (045): golf, F1 and darts cards and "watching too" from the last visit; asked again right away. A darts score over 5 minutes old is not shown from the copy.
- The page: `/` is sent with `stale-while-revalidate` (one day, `_headers`), which WebKit honors for the page itself (read in its source, not seen on a phone). shell.html downloads a new version quietly (`have`) and moves to it in `swap`: on leaving the app from today's slate, or after 20 untouched seconds. So an open can be one version behind until then; Update now still goes straight to the new one.
- Left: Marquee's buttons settle 17px sideways once at about 0.5 s when its font arrives (seen on a slow connection).

## Explore's top photo (4.58.1, Jan 1, 2027)
DJ: "The explore header picture glitches when I swipe to that page". Filmed on a slow connection: after every reopening the page slid in with an empty box and the photo popped in about 0.6 s later; the pick could also change while headlines were still coming in.
- `HERO` / `slate-hero` (204-discover.js): the last two top photos as JPEG data, loaded 0.6 s after Slate opens. `decoding = "sync"` so the phone doesn't blank it when the page is shown or redrawn (our reading of how iPhones treat large pictures, not seen on a phone).
- `nlFeaturePic` keeps the photo on screen while any headlines are loading, and until the new pick's own photo has loaded (`dvHeroReady`).
- A photo this phone has never shown fades in (`.hero-in`; don't call it `.ld`, that's the loading hammer's class).
- Left: the first look at a new write-up's photo still waits for the headlines and the download. Getting it early would mean reading about 15 headline feeds on every new write-up without Explore being open; not done, it's against the "fetch only what the page shows" standard.

## The hammer on the iPhone app's own opening screen
DJ said yes on Dec 30, "with the next build". It is one commit on branch `claude/project-thread-4cp5im` ("DJ: iPhone app: the hammer shows while Slate is opening", only `ios/` files). Whoever makes the next iPhone build DJ approves: cherry-pick it. Never merge it to main before that.

## A smaller page (4.68.1, Jan 1, 2027)
- `build.py` runs the app's code through terser (`scripts/shorten.js`): short names for variables, unused ones dropped, function names kept. 44 KB less as sent. Building takes about 10 seconds and needs node. `--plain` still builds the code as written.
- `SLATE_VERSION` must keep its name (the iPhone build reads it from index.html); it is on the reserved list in `shorten.js`.
- Code that looks itself up by a variable's name as text (`eval`, `new Function`) would break. There is none; don't add any.
- Hand-removable unused code was about 1 KB. DJ chose to keep every feature (card, Jan 1, 2027).

## Checked
Filmed on a slow connection, before and after: reopening, quick look (upcoming, live, never seen), Explore, All games, matchup, coming back to the app. All three designs at XS and XL.

## Open
- A real phone hasn't been filmed; the gap before iOS shows the web page belongs to the app (`ios/`), not the page.
