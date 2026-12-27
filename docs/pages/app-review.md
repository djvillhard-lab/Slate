# App review (Dec 15, 2026)
Last updated: Dec 22, 2026

DJ asked for an overall review of Slate (research only), then to build only what he approves, one release at a time.
Review doc: https://claude.ai/artifact/4u9aVTFVJ1SyhjTKWZE3LB. Screenshots in DJ's project files, `app-review-dec15/`.

## DJ's answers (Dec 15, 2026, about 9 PM CT)
| # | Change | Answer |
|---|---|---|
| 1 | Look changes ship once a week, fixes any time; a page's home stays put 30 days after a move | Yes |
| 2 | No wrong or records-only one-liners; no pregame line once a game is live | Yes |
| 3 | First run: no hints over the welcome, tour or a game card; drop the "Event" tag; sentence case on log-in and welcome | Yes |
| 4 | Matchup page half as long: standings tables become one line per team; fold what's below team stats | Yes for standings; folding No (DJ, Dec 15: keep everything open, his Dec 11 rule stands) |
| 5 | Nothing cut off: matchup header names, box score names, open Duo day capsule over Feed | Yes |
| 6 | Fewer slate buttons: label the Suggestions sparkle, gear out of page headers | No (DJ, Dec 15: skip; both are his own picks, 3.236.1 and 3.129.3) |
| 7 | All games opens on Live while games are live | No |
| — | Cut the four designs to Classic plus one by mid-January | Yes; DJ picks which one in early January |
| — | Try Apple's side bar on the folded Duo, on a branch | Yes (DJ, Dec 15: "ok let's try it"); Dec 15 test build "Not now"; Dec 17: "I'm ready to try the duo build", shipped 3.268.0; Dec 17 DJ: "Remove the sidebar build. Not good." Removed in 3.268.1 |

## Done
- 3.253.5 (change 2): one test, `pvShowText` in `100-highlights.js`, decides if a pre-game line may show; the slate's live cards (`150-game-row.js`) and All games (`160-all-games.js`) used to show PV text without it. A line that is only names and records is treated as the plain records line. A real pre-game storyline still shows on a live game until it has a live line (DJ's one-liner-on-every-game rule, 3.121.1), so this is narrower than "live line or nothing".
- 3.253.6 (change 3): the "New designs" bubble (`238-designs.js`) steps aside while the welcome, tour or Simple mode is open (it only checked when first shown) and skips people who haven't finished the welcome or finished it under 3 days ago (`slate-joined`, set in `232-welcome.js`). The "Event" corner tag is dropped where the league line names the event (`150-game-row.js`). Left alone: the welcome's all-caps headings (DJ chose that Explore look on Dec 3), and its step tabs (step 2 lit is correct once the account exists). The bubble still sits under View over the first card until View is tapped: DJ placed it there on Dec 15.
- 3.253.7 (change 5): `fitNames` (end of `110-box-score.js`), run 60 ms after `renderGame` (wrapper at the end of `140-game.js`), shortens only names that overflow: `.bxp-n` players to "F. Last", `.nmw .nm` and `.bx-tn` teams to the abbreviation, full name kept in `title`/`aria-label`. Not done: the Live feed's box score (`145-live-feed.js`, not claimed) and the open Duo items. On a second look the day capsule over Feed is the normal floating-bar overlap while scrolling (the card scrolls clear), and the line column is the panes' own 1fr layout (`097-panes.css`), so neither is cut off.
- 3.253.9 (change 4, first half): `standFill` in `140-game.js` shows one `.st-row` per team (place, team, group name without "Conference"/"Division", record, extra) plus the Standings page button; `standTable` and the Top 25 card are gone. A live CFB matchup on iPhone measured about 4,630 points tall, down from about 5,440 earlier the same night. Folding what's below Team stats was NOT done: DJ asked on Dec 11 (3.231.0) for every matchup section open with no dropdowns, so that waits for his answer. Lesson: never `git stash pop` over a pull that changed index.html; commit first, and on a conflict run build.py --force before pushing (the 3.253.8 push carried conflict marks for about two minutes).
- Change 6 not built: both halves undo DJ's own picks that the review missed. The Suggestions button is icon-only because DJ said "just the icon, not the word" (3.236.1), and Settings beside Search on every page is DJ's (3.129.3, and the Nov 27 simplicity review left it alone). Asked DJ on a card (Dec 15).
- Side bar test: web half on main in 3.253.10 (`SlateApp.setSideBar` in `280-ios-bridge.js`, `283-three-pages.js` hides `#n3-bar` while it's on; old builds never call it). App half only on branch `claude/project-thread-hank9t` (`RootView.swift` bottom toolbar on the folded Duo = Explore, Slate, All games + More menu; `WebModel.swift` `sideBar`, sent on ready and when the fold changes). Written without a compiler. Dec 17 DJ said go: shipped to main as 3.268.0 (new TestFlight build). Changes on the way in: the toolbar shows only while the page draws the three-page bar (`showSideBar` = `sideBar && webNav`), so Classic menu keeps the app's own menu button; `tourNav3` in `234-tour.js` skips the bar stops while `NATIVE.sideBar`. DJ tried it the same day and said "Not good": 3.268.1 put RootView/WebModel back as they were before 3.268.0 and removed the web half (`setSideBar`, the `#n3-bar` line in 283, the tour check). Don't offer Apple's side bar on the folded Duo again.

## Open
- Change 1 is a working rule, written in CLAUDE.md under "Shipping a change".

## DJ's answers to the Dec 21 review (Dec 22, 2026)
Review: https://claude.ai/artifact/HXxiHc2mgSSPtcPnuZoPyP. The fixes shipped in 3.294.1 and 3.294.2 (`slate.md`, `discover.md`, `designs.md`).
- Explore, Top headlines repeating stories that have their own card below: leave it as it is (5 of 8 repeated each day, Dec 17 to 22).
- Retiring designs: DJ had Press Box deleted on Dec 27 (3.312.5). Glass: decide in early January.
- The main font in its own file: leave it in the page. It saved about 0.1 s on good 4G and 0.5 s on slow 4G on the first open after an update, but added a fourth startup file and a short text flash on slow first visits.
