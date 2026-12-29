# Loading: nothing pops in (4.0.7, Dec 29, 2026)
DJ: "Opening a quick preview of a game has a small glitch with the data not already showing/loaded within the preview... including when opening the app after it was closed. Fix all of those small visual errors during loading times."

## How it works now
- Opening the app: settings are drawn at once from this phone's saved copy (`peek()` in `src/boot/db-shim.js`, `useSettings` in 300-startup.js, `state.settingsOld`). While only that copy is in, nothing saves (`settingsEdited`); when the server's copy arrives, a change made meanwhile goes on top of it and is saved. Anything new that writes settings on its own must check `settingsOld`.
- The page stays hidden until its first real draw sets `data-view` (020-base.css, 5 s safety). `slate-bg` holds the last background color so Sunday Paper opens cream. No transitions until `html[data-up]` (700 ms).
- Quick look: `slate-ql` (143-quick-final.js, 2 days) keeps the stadium and players to watch from summaries Slate already read. A game never read gets empty rows of the right height (`.ql-hold`, `.ql-hbox`, `.ql-hodds`). `trayFresh` (110) swaps only the open quick look and `glide` (160) moves it to its new height.
- Slate cards that change height by 3 to 79 px glide (`slHold`, 240-chrome.js).
- Empty cards (`.sk`) stand in for "Loading your slate" and for Explore until the day's page is read.
- Requests are shared or reused (`rkFetch`, `pdLoad`); nothing is fetched "in case" (docs/STANDARDS.md).

## Checked
Filmed on a slow connection, before and after: reopening, quick look (upcoming, live, never seen), Explore, All games, matchup, coming back to the app. All three designs at XS and XL.

## Open
- A real phone hasn't been filmed; the gap before iOS shows the web page belongs to the app (`ios/`), not the page.
- Matchup header breaks long names mid-word on a regular iPhone ("OKLAHOM / A STATE"). Older than this change.
