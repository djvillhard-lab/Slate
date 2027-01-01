# Navigation: Three pages (3.128.0, DJ Nov 22 2026)

Code: `src/app/283-three-pages.js`, `src/styles/101-three-pages.css`, the `"page"` swipe mode in `280-ios-bridge.js`. The Classic menu (`070-navigation.js`, `240-chrome.js`, docs/pages/menu.md) is untouched and still the fallback.

## What it is
- News | Slate | All games, the slate in the middle. A swipe on the page body on those three only changes page (`n3SwipeOk`, `n3Page`). Day, league and News tab swipes are off there; days use the header arrows (`#title-d`, shown on every dated page, with Today), tabs are tap-only.
- Glass capsule `#n3-bar` (196x56, 46pt round buttons), centered on the screen (folded Duo: the whole screen including the side column). Tapping the lit hammer opens `#n3-row`: Box Office, Teams, Standings, Stats (On TV was removed in 4.41.0; where notes below name it, that is history).
- The bar shows on the three pages plus Teams, Box Office/Moments and Settings' main page. Anything you open (game, team, Settings sub-page, article) shows Back alone, bottom right. Bar and Back are never on screen together.
- All games on the iPhone Duo (`deviceMode() === "duo"`): `#strip` is hidden, `#n3-fb` (bottom right) opens `#n3-rail` over the page: every league from `filterOpts`, ALL at the bottom, leagues with no games gray and disabled (DJ), plus the day control `#n3-day`. The button wears the picked league's name. Regular iPhone keeps the top league row.
- The slate (3.129.1): `#n3-dr`, a glass pair of day arrows bottom right, always showing, plus `#n3-dt` (Today, with the date) above them when off today. DJ rejected a date button that opened the day control (3.128.3): "Don't want to have two clicks before switching days." 3.129.2 (DJ): the arrows are on All games too (every phone); there the filter button sits above them (`html[data-n3f]` rules at the end of the CSS) and the filter no longer has a day control (DJ didn't like it beside the rail). Off today: Today (`#n3-dt`) is a button of its own and the shown date a separate plain label (`#n3-dd`); the header Today button is hidden on these two pages (News, On TV and Box Office keep it). The rail is capped at 100dvh - 310px so it stays under the folded Duo's clock and Wi-Fi.
- Unfolded Duo (two panes): bar only in the right pane, controls only that pane. No bar on the left. Swipes in panes are unchanged.
- html attributes: `data-nav3` (layout on), `data-n3bar` (bar showing), `data-n3f` (filter button mode).

- 3.129.3 (DJ): Settings is a permanent round button beside Search in every page header (`n3Gear` un-hides the existing `#btn-settings` / `#l-btn-settings`); the hammer row is Box Office, On TV, Teams. The day arrows, Today button and date label are on every dated page (slate, All games, News, On TV, Box Office) through `n3SetDay` / `n3DayOf`; no Today button in any header.

## Hint at the hammer row (3.130.8)
- DJ (Nov 23): people couldn't tell Box Office, On TV and Teams live above the hammer. Cue must be subtle and take no page space.
- Built: a small up chevron at the top of the lit hammer disc (CSS only, `::before` on `.n3-b[data-p=lineup][aria-current=page][aria-expanded=false]` in 101-three-pages.css), the hammer drops 2px to make room; it nudges up twice each time the slate lights (none with Reduce Motion). Hidden while the row is open (the X shows).
- Not built (options if DJ wants more): a one-time peek of the row on first launch; a tiny label "More" under the hammer.

## Classic menu
- Settings > Look and text size > Navigation: Three pages / Classic menu. Stored in `localStorage["slate-nav"]` ("classic", anything else = three).
- The iPhone app draws its own menu button natively, so Three pages only runs in the app when the build says it can (`SLATE_NATIVE.webNav`). Builds up to 3.121.9 (54) don't, so they stay on Classic by themselves and the switch explains why.

## Open
- iPhone app half shipped in 3.128.1 (DJ said yes Nov 22): boot flag `webNav: true`, message `{t:"nav", web:true|false}`, RootView hides its FloatMenu while the page draws the bar. It is TestFlight 3.128.1 (56), on DJ's phone Nov 22.
- `scripts/shots.py` pretends to be a new build by default; `--old-app` shows what today's build gets.
- Not decided: whether swipes in the unfolded panes should also become page-only.

## Short messages (toast), 3.130.9 (Nov 24, 2026)
- With Three pages on, the toast sits 142px from the bottom, above the glass bar (`101-three-pages.css`). It must also set `top: auto !important`: `050-ux-review.css` pins toasts to the top with `!important`, and with both set the toast stretched into a tall capsule covering the page (3.128.0 to 3.130.8). Checked folded, open (both panes) and iPhone.

## No live dot on the bar (3.140.4, DJ Nov 25, 2026)
- DJ: "Remove red dot on all games menu." The All games button in the bar no longer gets a red dot when a game is live. The league rail's dots (`.n3-lg .n3-live`) stay.

## Layout button on the unfolded Duo (3.141.0)
- In a pane on the bar's side, the bar gets a fourth button (`#n3-lay`, `.n3-bar.has-lay`, 250px wide) and pages with Back get `#n3-lay2` beside Back. It switches one full-screen page <-> two pages. All the logic is in 288-panes.js; see docs/pages/panes.md.
- With the button the hammer is no longer the bar's middle, so `.n3-haslay .n3-row` moves the row of other pages over it. On a full-screen page the bar is centered at 75% minus 54px so it stays on the right half and clear of the day arrows.

## Buttons hide while scrolling (3.144.0, DJ Nov 26, 2026)
- DJ: "everywhere in app, scrolling up should hide all buttons. Scrolling down at all makes them appear again." Read as: the finger pushing up (reading further down) hides them; any scroll back toward the top shows them.
- `n3Away` in 283-three-pages.js: one passive scroll listener; hides after 16px of travel down, shows on any move up over 1px (not the bounce at the page's bottom), at the top (under 24px), on a page change, and never hides while the hammer row or the league filter is open. It only toggles `.n3-away` on `#n3` and `nav.dock`; the CSS uses `translate` + opacity (so it stacks with each button's own `transform`). Nothing is rebuilt during a scroll (performance rule).
- Covers the bar, day arrows, Today, the All games filter, the layout button and Back (Classic menu's button too, since it is in `nav.dock`). Not covered: the iPhone app's own native buttons on old builds, and Simple mode's bar (its own file).
- News no longer gets the bottom-right filter button (`n3FiltOn` is All games only): the Front Page has its own pills.

## Navigation tidy (3.180.0, DJ Nov 27, 2026: simplicity review, release 1 of 3)
Review: https://claude.ai/artifact/LajCd8TxtmjXzmUDZzjTPh. DJ picked "Build all three, one at a time" (navigation tidy, one button kit, All games in two rows).
- One set of day arrows: `n3Top` sets `html[data-n3day]` whenever the bottom pair (`#n3-dr`) is on, and the CSS hides the header's `#day-prev` / `#day-next`. The date label and the hidden date input stay. Classic menu and the unfolded Duo's left side (no bar) keep the header arrows.
- The hammer stays lit on the pages under it (`N3_UNDER`: Box Office, Teams, Standings, Stats, Settings' main page). It gets `data-sub` there: no "more pages" chevron, and a tap goes to the slate as before (the row still only opens from the slate).
- No gear on Alerts and email or Slate rules (`n3Gear`).
- `099-duo-corner.css`: Show scores and Email me my slate left the clock list; since 3.175.0 they sit far below the clock. The first Settings row's arrow and the Notifications switch are still held left on the folded Duo on purpose (they are under the clock).
- Not done, on purpose: the Live feed's focus button stays beside Back. DJ placed it there Nov 26, and in focus view the feed's own row is hidden, so it could not be turned off from there.

## The day arrows show the date (3.181.3, DJ Nov 27, 2026)
- DJ: "The day arrows need to be more obvious that they are for the date picker." The capsule is now a date stepper: `#n3-dn` (weekday over the day number, `pointer-events: none`) sits between the arrows; the arrows moved to the capsule's ends and the line between them is gone. Each half is still the whole tap area, and the capsule keeps its 88-point width (no room for more beside the bar on a regular iPhone).
- The separate date label `#n3-dd` is always hidden now (the stepper shows the date), so Today (`#n3-dt`) sits right above the arrows (bottom 62px; 126px with the All games filter button).
- 3.189.1 (DJ, Nov 27: date button and menu "too small on unfolded vertical"): at 500pt wide or more in portrait, `.n3` gets `zoom: 1.25` (end of `101-three-pages.css`, marked UPRIGHT-BIG), so the bar, hammer row, day arrows, Today and filter button all grow together. Not in landscape: the bar and day arrows share the right half there and would touch. Back (`nav.dock`) is not part of `.n3` and stays its normal size.

## Slate Labs: one bar (Web 3.285.0, DJ Dec 20, 2026, admin only)
DJ: "a new navigation experience ... as a private experiment available exclusively to my account. All other users should retain the existing experience." Code `src/app/289-nav-labs.js`, styles `src/styles/135-nav-labs.css`.
- Switch: Settings > Look and text size > **Slate Labs** > New navigation (only drawn when `isAdmin()`). Stored on the phone: `localStorage["slate-labs-nav"] = "1"`; turning it on also sets `slate-nav` to Three pages. `l5On()` = `isAdmin() && slate-labs-nav && n3On()`, so a non-admin with the key set still gets Three pages (checked with the test account). Purely the page's look: nothing on the server changes.
- Bar `#l5-bar` (inside `#n3`, so it pins, hides on scroll and zooms upright like the old bar): Slate (hammer) | three pages | More, icon over a small word, the page you're on in the lit (cream) disc. Default middle: Explore, All games, Standings. A tap on the page you're on scrolls to its top. The old `#n3-bar`, hammer row, Board button and bottom day arrows are hidden (`html[data-l5]`).
- More `#l5-sheet`: tiles for every page not on the bar (Stats, Teams, Box Office by default), Settings, and on the open Duo's right side the one/two pages switch (the old bar's layout button). **Edit bar** = one list with up/down arrows; the top three are the bar, moving a page across the line swaps it, so the bar always has three. Kept in `slate-labs-tabs` / `slate-labs-more`; Reset link back to the default.
- Swipes follow the bar: Slate, then the bar's pages left to right (`n3SwipeOk` / `n3Next` overridden). Teams never swipes (sideways tables).
- Day picker (`html[data-l5day]`): a capsule (yesterday | Sat over 19 | tomorrow; the middle opens the phone's date picker; Today beside it off today) at the right end of the first row under the title. Slate: the Friends / Suggestions / View row, with Board to their left of it (Board wears its four-games picture; on a row under 400pt Board and, under 340pt, View drop their words). That row no longer rides on the first time heading. All games: a row of its own above All / Live / Completed with the two-columns button (they need the full width). Box Office: the right end of the day line. Header arrows and Today hidden there.
- Scrolled away (IntersectionObserver), the same picker `#l5-pin` drops in just under the sticky top bar whenever the bottom bar shows (any scroll up), and leaves with it.
- Known limits: the app tour still points at the hammer row (it only matters for DJ while Labs is on). Simple mode, Classic menu and the open Duo's left side are unchanged.

## Slate Labs: Duo sidebar (Web 3.294.0, DJ Dec 22, 2026, admin only)
DJ asked for mock-ups of Slate following Apple's Duo guidelines instead of running under the side column, picked option B ("pages and day arrows"), and asked that going back to the current Duo version stays easy. Mock-ups: https://claude.ai/artifact/H7WYmrh1e1K9pfsdqz1hmS. Code `src/app/291-duo-sidebar.js`, `src/styles/136-duo-sidebar.css`; app half `ios/Slate/SideShell.swift`.
- Switch: Settings > Look and text > Slate Labs > **Duo sidebar** (`localStorage["slate-labs-side"]`), and "Back to the current buttons" in the sidebar's own ... menu. Works both ways without a new build. The app remembers the last menu so a launch starts in the right shape.
- ONE MENU: `SD_TABS` and `SD_MORE` are the only page list for the sidebar. The page posts `{t:"side", on, tabs, more, sel, cur, back, day, tools, menu}` whenever it changes; icons are Apple symbol names, so a new page or button needs no iPhone build. A tap comes back as `SlateApp.side("tab:games" | "more:tv" | "day:prev|next|today|2026-12-25" | "tool:search|focus|layout" | "menu:board|suggest|friends|view|settings|off" | "back")`. Regular iPhones and the Duo open upright keep the page's own bar.
- Handshake: the page asks (`sdWant`), the app answers `SlateApp.setSidebar(true|false)`, because only the app knows whether iOS has a side column. Only then does `html[data-side]` go on and the page put its bar, day arrows, Board, Back, Search, Settings and the slate's button row away. An app build without `SLATE_NATIVE.sidebar` never answers, so nothing changes there.
- With it on, `side-col`, `own-clk`, `page-clk` and `open-duo` are all off: nothing lies over the page, iOS shows its own clock.
- The slate's Friends / Suggestions / View row stays in the page, fixed and invisible at the top right, because its buttons still open their own sheets and the View menu places itself by that button.
- Two pages: the sidebar works the right page; the left page keeps its own header buttons.
- Check with `scripts/shots.py <page> --sizes sbfold,sbopen` (`SIDE` holds what the page told the app).
- Folded = a regular iPhone's page (3.296.1, DJ, Dec 22: "on the duo I want to see exactly what a regular iphone user would be seeing, in terms of size and what is shown"). `phoneLook()` in `020-look.js` puts `html.iphone` on while the sidebar is up and the phone is folded; `deviceMode()` stays "duo", because the app drops the sidebar if the page reports an iPhone. The header's Settings and Search and the slate's Friends, Suggestions and View are on the page there, so the last three leave the ... menu. The page is 382 x 678: 8 points narrower than a 390-point iPhone and much shorter. Checked by measuring every element: `shots.py --sizes sbfold,iph382` (iph382 = a regular iPhone cut to the same size). Open keeps those buttons in the sidebar.
- App half (iPhone 3.296.0, Dec 22): `SideShell.swift` = `TabView` + `NavigationStack` toolbar with iOS 27.1's vertical bar settings; `SideSpec` checks what the page sent. One shared web view (`SlateWebView.shared`) moves between the plain screen and the tabs, so nothing reloads. `RootView` shows it only while `model.sideOn` (page asked, iOS 27.1, `DeviceShape.hasSideColumn`). If a page never mentions the sidebar within 10 seconds of loading, the app goes back to the plain screen.
- Checked in the folded Duo simulator (`ios/tools/sidecheck`, run by ios.yml on GitHub's Mac): tabs, day arrows, Back, More pages, ... menu, Search, Settings, Live feed, second launch. Page is 382 of 466 points wide.
- On pages with a day, folded: iOS has no room for Search as its own button, so it puts it first in the ... menu. It is its own button on pages without a day, and should be when open.
- NOT checked: the phone open. Apple's test tools refuse to open the simulated Duo ("Setting hinge angle is unsupported on this device"); ios.yml tries the Simulator app's Device menu. The page side was checked at 867x669 with shots.py.
- Before this: a different side bar shipped in 3.268.0 (Dec 17, pages only, page still under the column) and DJ had it removed the same day ("Not good"), docs/pages/app-review.md. That one had no switch.

## One Back for the whole app (DJ, Dec 31, 2026)
DJ: looking at the slate a couple of days ahead, opening a game, then Back landed on today's slate. "Ensure back button works the same at all times going back to the last page."
- Cause: with the slate under it, `goBack` always went "home", which meant today at the top. Pages in the hammer row (Standings, Stats, Settings) ignored where they were opened from, and a game or team opened from another one lost the first.
- Now (`070-navigation.js`): `openSub` saves the place you left in `state.backTo` (`bkPlace`: page, day, game or team, league, open quick look, scroll), with `.parent` for the place before it. `bkPop` puts it back and `bkLand` keeps trying for 5 seconds to reach the spot while a page loads, until the screen is touched. The button, the swipe, Escape and the iPhone app's own Back all end in `goBack`.
- Anything that changes the day or the game before it opens a page must note the place first: `bkFrom(bkPlace(), opener, null, args)` (a tapped alert, Box Office's Full matchup, Search's Ask Slate through `bkHold`, a pane's `pnGo`).
- A place that was "today" comes back as today, also if the day turned over meanwhile.
- The bar's own pages are fresh starts: a tap on the bar clears the trail. Back on the home page itself, on another day, still means Today.
- A matchup whose day is still loading says so (`renderGame` wrapper); it used to drop to the slate.
- Two pages on the open Duo: a game tapped in the list replaces the one beside it, so Back closes it in one tap. The list's day goes along (`slatePaneBeside(id, route, day)`); before, a game from another day never opened there.
- Coming back to the app within 10 minutes no longer reloads onto a new version unless today's slate is showing (`shell.html`, `data-offday`); the 2-minute check moves it later.
