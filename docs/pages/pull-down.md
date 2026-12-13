# Pull-down (iPhone Duo app)
Last updated: Nov 22, 2026, 3.122.1

## Done
- In the iPhone app on the folded Duo, every page can be pulled down at the top to see what's under iOS's clock and Wi-Fi (right column). It springs back on release.
- Every page but the Live feed: iOS's own bounce (`overscroll-behavior-y: auto` on html and body, `040-components.css`). Same as the slate since 3.36.4, so the distance and stiffness match exactly.
- Pages too short to scroll: iOS doesn't bounce them, so `src/app/285-pull-down.js` slides the top bar and `#main-wrap` with UIScrollView's rubber-band curve (no cap), only when the pull is more down than sideways (page swipes still work). The dock stays put.
- Live feed: its own pull in `145-live-feed.js` (also slides the pinned score bar when scrolled down, 3.36.6).
- Duo unfolded, two panes (3.65.5): each pane's pull is done in `285-pull-down.js` (header + body of the pane under the finger, when the pane is at its top, rubber band sized to the pane). iOS's bounce is off on the panes so it never doubles.
- Duo unfolded, one page: iOS's bounce, same as folded (the CSS rule covers any non-split Duo layout, `:not(.iphone)`).
- Not on a regular iPhone or the web; the JS pull respects reduced motion.

## Corner kept clear (3.122.1)
- DJ (Nov 22) asked that nothing sit under the clock and Wi-Fi on the folded Duo (not unfolded, not iPhone; ignore the longer island with live activities). Measured from DJ's screenshot: x 385-438 of 466, top 152 points.
- `src/styles/099-duo-corner.css` moves only the top-right items of each page's first block left of it (`--duo-cut` = strip width - 12): matchup's right column, team page star, Teams' My teams/Standings, News' leagues line, Settings' first row, the first switch or button on every Settings page, Notifications' On/Off, Slate rules summary. The slate, All games, On TV, Box Office and Live feed were already clear (padded rows, faded tab rows, 3.91.4).
- A new page whose first block has something at the top right needs a line in that file. To check: shots.py folded with an --eval that lists elements inside that rectangle.

## Slate's own clock (3.226.0, iPhone build)
- Folded Duo, upright only: `RootView.swift` hides iOS's status bar (`statusBarHidden(model.ownClock)`) and draws `ColumnClock`, centered in the column, 92 pt down (176 pt while a Slate game or Board Live Activity is on, under the taller island). Positions measured from DJ's folded screenshots.
- If iOS stops reporting the column once the status bar is hidden, `WebModel.column` keeps the last width it saw (84 before any), so the strip menu and the page's inset don't move.
- Other apps' Live Activities can't be detected and may cover the clock. Battery is hidden too (DJ picked this knowing).
- If it looks off on the phone: adjust the two y values in `ColumnClock`.

## Rows use the room (3.226.1, web)
- With app 3.226.0+ on the folded Duo the page gets `own-clk` (`src/app/286-duo-clock.js`, from SLATE_NATIVE.app). Rows below about 106 pt run full width (`118-duo-clock.css`: slate rows, .rlink, .wal-x, Live feed score bar and field; `099-duo-corner.css` and `120-matchup-poster.css`: matchup scores, Explore's rundown). Rows level with the clock (top bar, slate sort button, Explore tabs, All games filters, feed league row, Box Office league tabs, Settings' first row) keep their cut.
- 3.232.4 (DJ, Dec 12: "Don't need to push content for the iPhone Duo anymore"): the isl-on class is gone. iOS hides Slate's own Live Activity in the island while Slate is open (DJ's screenshot), so it never needs room. The feed's score bar keeps its cut only while pinned at the top (`fd-pin`, set on scroll in 286-duo-clock.js).
- Measured clock zone from DJ's Dec 11 screenshots: x 400-440, y 82-104 (camera island above it). Check with shots.py folded and an --eval that adds own-clk plus a red box 66 x 106 at the top right.

## Clock under the hammer (3.233.0 web, app 3.234.1)
- DJ (Dec 11): clock "permanently in the header", "directly beneath" a slightly smaller logo, "in one spot no matter where I am"; pages without the hammer show no clock. Rejected: time beside Settings, on the date line, in a pill (mockups /mnt/project-files/duo-clock/).
- Web: `286-duo-clock.js` adds `#hdr-clk` after `#brand-r` when `SLATE_NATIVE.pageClock`; `123-header-clock.css` (html.page-clk.side-col:not(.duo)) puts the 34 pt mark in row 1 and the time in row 2 of the title grid. shots.py `--page-clock` shows it.
- App (shipped 3.234.1, DJ said yes Dec 11): RootView dropped ColumnClock (status bar stays hidden on the folded Duo) and SlateWebView's boot says `pageClock: true` on the folded Duo.
- Explore's header got the same second line as the Slate (`#title-sub.dv-day`, plain today's date).

## No room for the clock at all (3.234.3)
- DJ (Dec 11): "On duo, we no longer need to account for the clock on the right hand side at all. Not on any page." With app 3.234.1+ (page-clk) 286-duo-clock.js wraps SlateApp.setInset so --strip-w is always 0 (side-col stays, so the folded Duo is still known), and every 099 rule carries :not(.page-clk). Everything that read --strip-w (top bar, rows, feed, panes' --pn-isl, Explore's --nf-isl, bottom controls) uses the normal margin. DJ (3.234.4): the camera hole at the top of the old column still needs clearing; only the top bar does it (123-header-clock.css, padding-right 72 pt so Search ends about 394 of 466; camera about 400-437).

## Open Duo keeps its room (3.241.2)
- The --strip-w=0 override in 286-duo-clock.js only runs on the folded Duo (screen's short side under 520 pt). Open, iOS still draws its clock, Wi-Fi and location in the column (DJ's Dec 12 screenshot), so the top bar and the panes' --pn-isl step around them again; the slate's Sort row in the right pane has its own rule in 123-header-clock.css. shots.py open + --eval "SlateApp.setInset(84)" simulates the column.

## Open
- The Live feed's own pull is still capped at 56 points; DJ may want it to match too.

## Decisions
- 3.65.2 used a JS pull capped at 56 points on every page; DJ said it didn't go as far as the slate, so 3.65.4 switched to iOS's bounce.
- No gutters, top gaps or sticky offsets for the status cluster (DJ rejected them in 3.36.1 to 3.36.3). Since 3.122.1 only the corner items move (DJ's Nov 22 ask).

**3.242.1 (Dec 13):** open Duo: the app doesn't always report its column's width when open, so `--strip-w`/`--pn-isl` can be 0 and iOS's clock, Wi-Fi and location covered Settings/Search. 286-duo-clock.js adds `open-duo` (in the app, screen short side ≥ 520 and long/short < 1.8; pane pages read the host's SLATE_NATIVE) and 123-header-clock.css keeps every `.toprow` (not the left page) at 16 + max(84 pt, reported width) on the right. The slate's Sort row follows via --sl-pr. Folded Duo: the slate's ✦/Sort row has 0 right padding (reaches the card edge); only the top bar keeps the camera clearance. Check with `shots.py lineup --sizes folded,open,tall --app 3.234.1 --page-clock`.

**3.243.2 (Dec 13):** 3.242.1 didn't reach DJ's open Duo: `screen.width` kept the folded shape after opening, and the class was set once at load (the app keeps running across the fold). Now `duoDims()`/`duoFolded()` in 286-duo-clock.js read the top window's innerWidth/innerHeight and re-check on every resize; the folded strip-w zeroing restores the app's last inset when opened. DJ's open landscape screen is about 951x669 pt; iOS's cluster starts about 75 pt from the right edge, down to about 100 pt. Test folding/opening with `shots.py lineup --sizes folded --resize 951x669`.

**3.243.3 (Dec 13):** open Duo, two pages: the left page hides the header day arrows (#day-prev/#day-next) and the slate skips its Board pill (170-slate-page.js, pnL), so ✦/Sort center under Settings/Search again; the bottom day arrows and Board button are the controls, as folded. All games' first row (.ag-top) gets the same 84 pt right clearance as the top bar on the open Duo. Test: `shots.py lineup --sizes folded --resize 951x669 --two --pane left`.
