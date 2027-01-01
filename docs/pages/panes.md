# The unfolded Duo: full-screen pages and two pages

## Full-screen pages (3.141.0, DJ Nov 25, 2026: "B plus the bar button")
DJ: "I liked the idea of two pages at once, but now I'm wanting a full screen news page and other pages. So I want
options and intuitive controls." Concepts: https://claude.ai/artifact/Jq1JSgBNZfibgcuANLqftv (mock files in the project
files under `duo-layout/`). DJ picked B (pages open full, a tap opens things beside them) with A's layout button.
- Still two frames (`?pane=a/b`). **Full** (`PN.full`): the right side's frame spans both halves (`pnPlace`, grid column
  `1 / 4`), the other frame waits under it, hidden, in the right half. The pane gets `html.pn-full`.
- **Opens beside** (`PN.beside`): on a full page, `openMatchup` / `openFeed` / `openTeam` call the host's
  `slatePaneBeside`, which sends the route to the hidden frame's `paneGo`. Every `paneGo` first tells the host
  (`slatePaneWake`): a hidden frame opening a game, feed, team or News story flips the layout, so the page frame becomes
  the left side (same frame, so its scroll and state stay) and the hidden one shows on the right. That also covers the
  News Front Page, which calls the other frame's `paneGo` / `newsStory` itself. The right pane gets `html.pn-beside`.
- **Back closes it**: the pane wraps `goBack`; leaving the last game/feed/team view while `pn-beside` calls
  `slatePaneClose`, and the page on the left goes full again. A story's Close does the same through `slatePaneWake`.
  Swapping with the grip, or the layout button, turns "beside" into plain two pages.
- **Layout button** (`#n3-lay` at the end of the bar, `#n3-lay2` beside Back on pages with no bar; 283-three-pages.js)
  calls `slatePaneLayout(id)`: full <-> two. It shows the layout you are in. Going to two pages, the left side shows its
  last page, never the same page as the right.
- **Each page remembers** (`localStorage["slate-duo-lay"]`, only `"two"` is stored; full is the default): when the bar's
  side moves to another menu page, that page's layout is applied (`slatePaneSync`; not in the first 4 s after unfolding,
  not while something is open beside).
- Unfolding now puts the front screen's page on the RIGHT (the bar's side), full unless that page remembers two pages.
  This replaces 3.90.6's "front page on the left". Folding shows the full page, or the left page when two are up.
- A pane no longer splits or goes "roomy" by its own width (`290-layout.js`: `!PANE &&`), so a full page keeps the
  folded phone's text sizes. Wide layouts live in `097-panes.css` under `html.in-pane.pn-full`: the slate's times in two
  columns, All games "2 columns" three across. The bar sits on the right half (`101-three-pages.css`), never on the fold.
- `scripts/shots.py --sizes open` now shows the full page; `--two` for two pages; `window.slatePaneInfo()` on the host
  says which frame is where.
- 3.144.3 (DJ: "the menu changes size when switching between view modes"): a full page caps its text zoom by HALF its width (`020-look.js`, `pn-full`), and `paneMark` re-runs `applyLook`, so `--z` is the same in both layouts; the day arrows are a fixed 80px in panes. Measured: bar 250x56 and arrows 80 in both. If DJ still sees a size jump, ask for a screenshot of each mode.
### Open
- 3.147.0 (DJ: "review each page full screen and use the space", first batch, all CSS in `097-panes.css` under `html.in-pane.pn-full`): Settings main list two across (`.set-acts`); the slate's Worth a look two across (`.wal-list`); All games single-league tab cards two across, an open quick look takes the full row; All games ALL tab with every league shut = league rows in two columns (`columns: 2`, goes back to one column the moment a league is opened). Still to do, page by page: Teams, Box Office, matchup, team page, Live feed (top-level pieces stable per its thread: `.fd-filt .fd-strip .fd-bug`, top card, `.fd-list`, box, `.fd-at`), On TV / My TVs (list beside the wall; leave `#tvs-ed-root` and Rules), News (grid on `.nl.nf`), Settings sub-pages. Owners agreed: wide rules only in `097-panes.css`, never in their files.
- 3.149.0 (second batch, same file and scope): Teams list two across (`.rows.tb-res` grid), standings groups side by side (`#teams-body:has(> .sdg-grp ~ .sdg-grp)` grid, everything but `.sdg-grp` spans); matchup made full screen (layout button; a tapped game still opens beside): `#game-body` two columns when it has `.gv-oddsbar` or `.gv-cl` (head left spanning two rows, line and Claude button right), open `.gv-sec-in` cards in CSS columns. Box Office needed nothing. To shoot a full-screen matchup: `shots.py game:Heat --league NBA --sizes open --eval "slatePaneLayout(slatePaneInfo().right,'full'); new Promise(r=>setTimeout(r,1500))"`. Left: team pages, Live feed, On TV / My TVs, News, Settings sub-pages.
- 3.150.0 (third batch): Live feed made full screen = `#feed-body:has(> .fd-box)` grid, dense flow: `.fd-field` and `.fd-list` in column 1, `.fd-box` in column 2 spanning both rows, everything else spans (no box score = unchanged); team page = `#team-body` CSS columns, `.tm-head` spans. To shoot a full-screen team page see the eval in git history of this line's commit (Teams > Standings > first row > `slatePaneLayout(right,'full')`). Left: On TV / My TVs, News, Settings sub-pages.
- 3.151.0 (fourth batch): On TV > My TVs = `.tvs-wall` floated left at 57% with the "Turn each TV to" rows flowing beside it (the wall draws from its own width, so it just gets smaller; `#tvs-ed-root` and Rules untouched, per the On TV thread); other On TV tabs = `#tv-body .glist` two across. Left: News, Settings sub-pages.
- 3.152.0 (fifth batch): News Front Page = `.nl.nf` six-part grid: everything spans by default; `.nl-lead.bleed` span 3 (no right bleed) with `.nf-ld` span 3 beside it; `.nf-s` and `.nf-g` span 3; `.nf-lg` span 2; `.nl-nums.nl-2c` four across; an odd last `.nf-s` / `.nf-preview` / `.nf-recap` spans the row (`:nth-child(odd of ...)`). If the News thread changes the Front Page's top-level classes these rules need the same change. Not done: the pages inside a News section and an opened story, Settings sub-pages, Notifications, Slate rules (forms; they read fine but stay one column).
- 3.157.2 (DJ, Nov 26: disliked the stacked times in two columns; picked "A: times down the left side" from three screenshots in /mnt/project-files/duo-layout/slate-options/, then asked for something creative with a leftover game's space): full-screen slate = one `.tgroup` per row, 46px time strip, `.tg-games` two across; an odd last `.g` with one-liners becomes a feature card (three columns: game, side, `.hl` on the right half behind a divider); with a quick look open it is a plain full-width card. Rejected: B (time line across), C (no time headers).
- 3.160.0 (DJ, Nov 26, four notes from the phone): (1) feature cards on the full-screen slate get `zoom: 1.2` on `.g-main`, `.g-side`, `.hl` (1.3 made live cards fall back to short names); (2) `n3SwipeOk` allows page swipes in a pane with `pn-full` (two pages: still no page swipes, the bar picks); (3) the layout button shows the layout a tap GIVES (was: the one you are in); (4) the layout is ONE app-wide choice (`slate-duo-lay` = `{all:"two"}` or `{}`), no longer per page: two pages stays two pages on every page and across fold/unfold with the pre-3.141.0 controls (menu works the right, grip swaps, hold locks); full screen still opens taps beside. A layout change made on a game, feed or team page is not remembered.
- 3.162.1: page owners changed markup after the wide layouts shipped. Live feed (3.162.0): the box score is now `.fd-box` INSIDE `.fd-list`, opened by a button; the wide rule floats it right at half width and caps the plays at half width while it is open (closed = plays full width). News (3.161.0): Home sections are sideways wheels (`.nf-wh` > `.nf-wc`), so the span rules for `.nf-s/.nf-g/.nf-lg/.nl-nums` in `097-panes.css` no longer match on Home and are harmless; only the lead beside `.nf-ld` still applies. Card width when full screen can be set on `html.in-pane.pn-full .nf-wh > .nf-wc` if DJ asks.
- 3.168.0 (DJ, Nov 26: unfolded and UPRIGHT with Picture in Picture on the top half; the app gets a window about 538 x 454): compact Live feed. `289-feed-compact.js` sets `html.fd-cmp` (auto when the window is at most 540 tall, at least 430 wide and wider than tall; never inside a pane) and adds the round `#fdc-btn` beside Back on the feed (choice kept in `slate-feed-compact` as `{short, tall}`: `on`/`off`). `108-feed-compact.css` hides `header.top` and `#feed-body > .fd-strip`, makes `.fd-bug` one 42px line (records and channel hidden, `.fd-sit` at the right) and pins `.fd-field` under it without the win probability. It depends on those Live feed class names. Check it with `shots.py feed:<team> --sizes upright`. This is the only upright work so far; the rest of the app upright is still one stretched page.
- 3.162.4 (DJ): page swipes also work on the RIGHT side in two pages (`n3SwipeOk` checks `pn-right`, which a full-screen page has too). The left side never page-swipes. A swipe can put the same page on both sides, the same as a bar tap can.
- 3.169.1 (DJ, screenshot from the unfolded Duo held upright): (1) The Athletic Newsletters card showed an empty gray bar over the headline and ~150px of empty space under it. Cause: its headline span used class `nl-t`, which the News redesign (`103-news-front.css`) also uses for its tiles (min-height 150, top border). The newsletter headline is now `.nlr-t` (130-teams.js, 040-components.css). Before naming a class on the slate, grep the News CSS: it uses short `nl-*` names. (2) The times' first digit hid under iOS's side-bar tab on the top left edge of the upright unfolded Duo (system UI, ~20pt, no safe-area inset reported). `097-panes.css`: in portrait, `html.corner` without `.iphone/.side-col/.duo/.in-pane` gives `#main-wrap` a 30px left padding. `scripts/shots.py --sizes tall` = upright full screen (538x765); `--newsletters pulse,bounce` shows the newsletter card on the test account.
- Upright (portrait) unfolded is still one stretched page: full page works, "opens below the fold" is not built.
- No slide animation when a page opens beside or closes.
- The hold-for-three-choices on the button was dropped: there are only two layouts.

# Two panes (the "two pages" layout)

Shipped 3.80.0 (DJ, Nov 17, 2026): "split the screen in two, drag the right side to the left, pick a new page for the
right, so I can have two live feeds at once."

## How it works
- `src/app/288-panes.js`, `src/styles/097-panes.css`. Open and sideways (the old split's test in `290-layout.js`
  `applyLayout`), the page becomes a **host**: it hides itself and shows two iframes of the same page, `?pane=a` and
  `?pane=b`, side by side at the fold (same `--fold-shift` and `--hinge` as before). Each pane is a full copy of the app,
  laid out like the folded phone (`isDuo` is false inside), so every page, Back, the menu, scroll and live updates are
  independent per side, and other pages' code needed no change.
- `window.SLATE_PANE` ("a"/"b", set in `shell.html`) and `PANE` (280) mark a pane. `panesOn()` marks the host.
- The host stops drawing (`render` wrapper) and stops polling ESPN (`livePoll`) while the panes are up.
- Pages per side are kept in sessionStorage `slate-panes` ({left, active, routes}) and in each pane's `#go=` hash
  (`lineup`, `games`, `moments`, `tv`, `news`, `teams`, `settings`, `best`, `feed:<id>`, `game:<id>`). Unfolding again
  restores the right one. Since 3.90.6 (DJ): unfolding puts the front screen's page on the left (`pnRouteOf` in
  the host), the right keeps its last page unless that matches the left (then games, or lineup when the left is games),
  and folding opens the left pane's page on the front screen (`exitPanes` → `pnGoTo`). This replaces "folding always
  lands on the slate".
- The grip on the fold (`.pn-grip`, 44x88): tap = the two sides swap (3.81.4, DJ: no picker). No dragging (3.81.6, DJ:
  dragging broke the layout on the phone); a finger that moves 24pt off just cancels. Holding never selects text.
  Frames swap by grid column (no reload). The "Pick a page" screen from 3.80.0 was removed at DJ's request.
- One menu (3.81.2, DJ after trying 3.80.0 on the Duo): the app's menu and Back (and the strip's buttons) always go to
  the right side. The right pane gets `data-float` when the app draws its own menu, so it hides its menu button and
  Back (like the folded phone with the app's floating menu); in a browser it keeps its own. The left pane
  (`html.pn-left`) has no menu or Back. A game, Live feed or team opened from a list on the left opens on the right
  (`slatePaneOpen`); inside a matchup or Live feed that was slid over to the left, switching games stays left.
- Lock (3.81.5, DJ): hold the grip 550 ms to toggle `PN.lock` (kept in `slate-panes`). Locked, the left pane loses
  `pn-fwd`, so it opens games, feeds and teams on its own side; a small accent lock shows on the grip (no tip text,
  DJ). The left pane never shows its own menu or Back (`pn-left`, 3.81.8, DJ); while locked, the app's Back works the
  side touched last (`slatePaneTouch`), and the app is told that side's Back state. Tapping still swaps. The app's menu and Back still go to the right.
- Inside a matchup, Live feed or team page on the left, switching games always stays on the left, locked or not.
- iPhone app: panes talk to it through the host (`slateHostPost`; "state"/"ready" are dropped). The strip's buttons
  (`go`, `back`, `today`, `day`, `toggleMenu`, `openGame`, `watch`) go to the right side, and the app is told the
  right side's state (its Back and lit menu button). No iOS change.
- Settings: when one side saves settings or notifications, the other side and the host take the same values
  (`slatePaneSaved`, `PN_SET_KEYS`), so neither side later saves an old copy over the change.
- New versions: a pane reloads itself on its own page; the host never auto-reloads while the panes are up.
- `?panes=off` in the URL gives the old fixed layout (slate left, pages right), which still runs before sign-in.
- `scripts/shots.py --sizes open` now goes into the right pane (`--pane left` for the left one).

- Headers (3.81.9-3.81.12, DJ): fixed numbers didn't match on the phone, so `pnAlign` (host, every 1.5 s and on page
  changes) asks each pane for its header's natural height and the page name's offset (`SlateApp.paneHead`, divided by
  the header's text-size zoom), then sets the same `--pn-head` (min-height) on both and `--pn-tpad` (extra top padding)
  on the one whose name sits higher (`paneHeadSet`). The dividers and page names then match. A name-only header (3.81.13, DJ) gets no top padding: its name is bigger
  (clamp 22-34px, 8.2vw; fitTitle still shrinks long names) with the full 42px mark, centered in the shared height.
  Panes only; the folded phone keeps its short one-line header (DJ has rejected extra top space there).

- Centering (3.93.3, DJ): no gap column at the fold any more (`.pn` grid hinge column 0); each pane's own 16pt page
  margin is the gap, the same as at the outer edge, so each page is centered in its half. The grip is 32pt wide so it
  covers only those margins.

## Open
- A pane is about 365 points wide, a little narrower than the folded cover screen (about 382). The Live feed's score
  bar crowds at that width for NBA (a record sits under the score); that page belongs to the Live feed thread.
- Not tried on the real iPhone Duo yet: scrolling inside the frames and the grip on the crease need DJ's thumb.
- Ideas if DJ wants them: a Settings switch back to the old layout; swap both sides in one move.
- 3.170.0: compact Live feed (289-feed-compact.js) never auto-applies on the two-page host (`html.panes`), and its button is hidden there. Two-column slate on a full-screen page is four across (109-slate-two.css overrides the 097 slate rules when `#lineup-body.sl2`).
- 3.171.0 Focus view of the Live feed (was "compact", 3.168.0). DJ: "I want to incorporate that for all sports and all orientations... like focusing in on just one game", then "games could actually show in a carousel where the current score is... choose other live games or swipe there". Files: `src/app/289-feed-compact.js` (sets `html.fd-cmp`, builds `#fdc-btn`; now also runs inside each pane, never on the `html.panes` host) and `src/styles/108-feed-compact.css`. Nothing in the Live feed's own files changed, so these rules depend on its class names: `#feed-body > .fd-strip.fd-filt` (pills, hidden), `.fd-strip:not(.fd-filt)` with `.fd-chip`/`.fd-chip.on` (the live games row), `.fd-bug` (+ `.fd-sit`), `.fd-field` (football, pinned) and `.fd-field.hp-top` (other sports' top card, hidden in focus). When the strip has a chip that is not `.on`, `#feed-body` becomes a wrapping flex row so the bug (order -2, accent outline) and the strip (order -1, the chosen chip hidden) share the first line; every other child takes a full line. `.fd-sit` is absolutely placed on top of the field in that mode and under 500px wide.
- Auto-on (Picture in Picture on the top half, unfolded upright): `shortWide()` uses `room()` = window height (or visualViewport if smaller) minus the safe-area insets when they are over 120px, and is re-checked every 2s on the feed. DJ reported 3.168.0 did not auto-switch; the real PiP geometry could not be reproduced in shots.py (`--sizes upright` is a guess at 538x454), so if it still fails ask DJ what the feed looks like there, or add a one-line readout of innerWidth/innerHeight/safe areas.
- 3.171.2: DJ took the 3.171.0 live-games row back ("Never mind on the other live game selection from collapsed view. I like the current version"): the flex-row rules are gone, the focus view is the single score line again (do not re-add a switcher there). Under 500px wide `.fd-sit` still sits on top of the field. `#fdc-btn` now has Back's exact glass (46px, `--glass-clear`, `--glass-edge`) and `place()` in 289 lines it up with `#dock-back` through `--fdc-r`/`--fdc-b`. New `styles/110-header-buttons.css`: `#btn-find` gets the same glass circle and `--head` icon color as `#btn-settings` on every page (an old slate-header rule had left Search unfilled, and the gear was green).
- 3.172.1 (DJ, folded Duo: "This view for collapsed live feed doesn't look good and gets covered by Dynamic Island"): with the header hidden the feed's top sits beside the clock and Wi-Fi (right side, about 50 to 160 points down). Folded only (`html[data-native].side-col:not(.duo).fd-cmp`): `.fd-field` gets `margin-right: --strip-w`, `.fd-list > .fd-bar` gets `padding-right: --strip-w`, no wrap, tighter buttons and a two-line "Last play" label; the score line is above the cluster so `.fd-sit` is inline again (the on-the-field placement is now only under 430px wide). The right pane's island was not changed (its own `fd-isl` rules still pad the score line).
- 3.172.2 (DJ: "Top two graphics overlapping slightly"): on the folded Duo in focus the score line and the field are two separate cards (6px gap, field sticky at --fd-top + 48px) because the field is narrower there; `.fd-sit` is on top of the field again under 500px (inline did not fit beside two-digit scores). The clock bubble also covers the score line's right end from about x=390, so `.fd-bug` keeps 46px of right padding there.
- 3.195.6 (DJ, Nov 28, unfolded sideways full screen: "Buttons in top corner are covered in this view"): the clock and Wi-Fi sit over the top right of the right-hand page. `pnMark()` (288-panes.js) copies the host's `--strip-w` (set by the app through `SlateApp.setInset`, which now also re-marks the panes) to the right page as `--pn-isl` (0 on the left page), and 097-panes.css pads `html.in-pane.pn-right .toprow` by it. Not verified on the phone: that the app really sends an inset while unfolded (the Live feed's `fdIsland()` has relied on the same value since 3.93.4). Page content just under the header is not moved.
- Same release (DJ, Nov 28: "I'm stuck here can't go back or select menu", a team page full screen): `pnMark()` sets `data-float` on the right page when the app reports a strip or float menu, and `html[data-float] #dock-back` (050-ux-review.css) hides Back. With Three pages the app draws no capsule, so pages where `n3BarOn()` is false had neither. 097-panes.css forces `#dock-back` visible when `html.in-pane.pn-right[data-nav3]:not([data-n3bar])` (right side only). Reproduce in shots.py at `--sizes open` with `--eval "SlateApp.setStrip(true); SlateApp.setInset(84)"` on `game:<team>`; without those calls a browser run never shows either bug.

## Quick look stays in its column (Web 3.270.0, Dec 19)
DJ: opening a quick look on the unfolded Duo slate must not move or widen the card, and the page must never jump. 097-panes.css no longer spans an open card across the row (`:has(> .tray)` removed); the row aligns to the top while a quick look is open, and the lone "feature" card keeps its layout open or closed. Two columns mode (sl2) still widens the open card on purpose: its small card has no room for the quick look.
- 3.270.3 (DJ, Dec 19, screenshot unfolded and UPRIGHT, Press Box): the top bar's Settings/Search and the slate's Friends/Suggestions/View row stopped ~84pt short of the right edge. Cause: `open-duo` (286-duo-clock.js) keeps a fixed 84pt clearance for iOS's clock both sideways and upright, but upright the clock is in the status bar above the page. `123-header-clock.css` now drops that clearance in `@media (orientation: portrait)` (top bar 16px, All games `.ag-top` 0, Glass/Press Box sort row 0). Sideways keeps it. Check with `shots.py lineup games --sizes tall,open`.
- 3.270.4 (DJ, Dec 19, upright): "the times should be above the games so that the game cards stretch the width of the page". Upright (~538pt) is past the slate's 460pt container point for the left time column; `097-panes.css` `@media (orientation: portrait)` + `html.open-duo:not(.in-pane)` stacks times above games (same as under 460pt). Sideways full screen keeps the left column. The Sort row then rides on the first time line by itself.
- 3.270.5 (DJ, Dec 19, upright): scores floated mid-card on the full-width cards (the shared --tmw score column sits just past the longest name). Upright open-duo (not in a pane) drops that cap on `.tm` so scores sit at the right, beside `.g-side`. Classic only; the other designs already put scores at the right.

## Two pages, each with its own controls (3.321.4, DJ Dec 28, 2026)
DJ: "Fix the duo two page unfolded experience. It gets stuck constantly and I can't control the two pages or navigate easily." Reproduced: the left page had no Back or bar (`pn-left` hid them), so a game swapped to the left was a dead end; and with the layout choice on full screen, changing page on the right after a swap flipped two pages to full screen. DJ picked "Each page has its own bar and Back" (decision card) over "one bar for the page touched last" and "keep one bar".
- This REPLACES the Nov 17 "one menu" rules for plain two pages: no `pn-left` hiding in 097-panes.css; `n3BarOn`, `n3SwipeOk` and the layout button (283) no longer ask for `pn-right`. The layout button on either page gives THAT page the whole screen.
- `pn-fwd` (left taps open on the right) is now set only while something is open beside a page (`PN.beside`). In plain two pages every tap opens on its own page. In the pane, `nlOther` (203) is wrapped so Explore/News send a story or game to the other page only from a full-screen page or a `pn-fwd` page.
- The hold-to-lock on the grip is gone (`PN.lock` is always false; `pnLock` is unused). Tap still swaps.
- `slatePaneSync` never turns two pages into full screen by itself any more.
- `pnAct()` = the page touched last (the right page when one page is full screen). The app's own buttons (`SlateApp.go/back/...`) and `paneSyncMsg` use it.
- Check with scripts in git history of this note: drive both frames from `--eval` at `--sizes open --two` (add `SlateApp.setStrip(true); SlateApp.setInset(84)`), `--pane left --tap "#n3-bar [data-p=lineup]"` for a real tap on the left bar.

## Upright bars on the outer edges (3.323.0, DJ Dec 28, 2026)
DJ: "For duo full screen unfolded horizontal, I like the idea of two navigation bars on the outside of the pages." Built as Claude's reading (a card asking upright edges / bottom outer corners / as shipped was still open at ship time; if DJ picks another, only the block at the end of 097-panes.css changes).
- `pnMark()` sets `html.pn-rail` on both pages whenever two are in view (`!PN.full`: plain two pages or opens-beside). All styling is the last block of `097-panes.css`: `.n3-bar` becomes a 56px column (4 rows of 54px) at `bottom: 64px` on the outer edge, `.n3-dr` under it, `.n3-bd` above it (`bottom: 298px`), Today beside the day arrows, `.n3-row` a 78px column beside the bar, News' `.n3-fb` in the outer corner.
- `body` gets a 68px gutter on that edge only while the bar shows (`[data-n3bar]`), and `n3-away` is cancelled there (the bar stays while reading down). The day arrows are 80px wide, so they overlap the page's bottom corner by 18px.
- Pages with Back have no gutter; on the left page `nav.dock` and `.n3-lay2` move to the bottom left, and `place()` in 289-feed-compact.js puts the Focus button to their right.
- Three pages only (`data-nav3`).
- Check at the real size: `shots.py lineup --sizes open --two --resize 951x669`. The plain `open` size (765 wide) leaves each page only 291px beside the bar, narrower than the real phone (about 400), and the Glass header crowds there.

## Slate on one half beside another app (3.325.1, DJ Dec 28, 2026)
DJ's screenshot: open Duo sideways, Slate on the right half beside another app; iOS's clock, location and Wi-Fi covered the right edge of Search ("Fix just the WiFi covering buttons"; the row under the Wi-Fi is NOT part of it). That window is about 468 x 669, so the page lays out as folded (`duoFolded()`), where Search stops at 394 for the camera; iOS's cluster starts about 391 there. `286-duo-clock.js` `check()` sets `html.duo-split` (short side under 520, upright, and either 640 to 673 tall or `screen` is the open one; the folded cover is 678 tall), and `123-header-clock.css` gives the top bar 92px of right padding (Search ends at 376). Check: `shots.py standings --sizes folded --resize 468x669`. Not confirmed on the phone: the window's real height there; if Search is still covered, the height test missed.

**The class `pn` is taken (4.20.5):** it's the two-pane frame's full-screen box. Make Picks' "Perfect night" row (`.dv-pg.pn`, 204-discover.js) used it too, so By week went blank for anyone with a perfect night. 103-news-front.css now undoes it there; the row should get its own class name next time 204 is edited. Check By week with a perfect night in the data.

## Folding and unfolding without a reload (4.44.7, DJ Dec 31, 2026)
DJ: "Using slate folded and then unfolding oftentimes keeps old buttons and navigation and splitting to two pages doesn't work well in that case." Screenshots that open already unfolded never showed it. What was wrong:
- **The split was in the wrong place.** The app tells the page where the fold is (`SlateApp.setFold`), also while folded (233, the cover screen's middle). That number was used on the open screen until the next one came, at least 0.4s later and maybe measured on the old screen: one page 233 points wide, the other 718. `foldShift()` (290) now only takes a number within 8% of the middle; else the last good one for this width (`slate-fold-<width>`), else the middle.
- **A page that loaded while narrow kept its tiny text and cut names.** Each pane now re-fits when its own width changes.
- **Every fold and unfold swapped the two sides.** With two pages, the front page now goes back to the side it was folded from and the other side keeps its page, games and feeds too (`from`, `days`, `two` in `slate-panes`).
- Two pages picked on a game or feed survive a fold (`two`; the app-wide choice still isn't changed there). Standings, Stats and the day you're on carry over too. A quick fold and unfold, or folding while a game loads, keeps the page (`PN.pend`, `pnReady`).
- The layout button covered the Live feed's Focus button; Focus now stands to its left (`place()` in 289-feed-compact.js).
- While Slate is in the background the page no longer folds or unfolds itself (iOS resizes it there for its own pictures). A precaution, not something reproduced.
- Check: `--steps` takes pieces that start with `size 951x669 4000` (resize, then wait). Start with `SlateApp.setFold(233)` at `--sizes folded --app 4.41.1 --page-clock`, then `size 951x669`, `slatePaneLayout("","two")`, `size 466x678`, `size 951x669`.
- Not confirmed on a real Duo. Not carried over: scroll position, an open league, a search. Unfolded and upright is still one page.

## Turning the phone for a video (4.67.1, DJ Jan 1, 2027)
DJ: "I was watching fullscreen embedded video in explore feed, closing full screen took me to top of explore page".
- Cause, reproduced with shots.py: turning the unfolded Duo (upright one page, sideways the two frames) runs `enterPanes`/`exitPanes`, which build the page again at the top. With the video inside a frame, the turn also threw the video away. On other phones the turn only reflowed the page, and the same scroll number was a different story.
- `291-video-place.js`: while a player sheet is up (`.lp-pl`, `#bp` on body), `applyLayout` doesn't swap the screens for a turn of the same screen (`vpHold`; a fold always goes through). When the sheet closes, the swap happens. The place is kept as a few lines of text and how far down they sat (`vpSpot`), because scroll numbers mean nothing at another width. It is put back after every re-fit, in whichever page or frame comes up (`vpCarry`, `vpLand`), and for two minutes after, for the turn back. Explore's league page is carried over as well.
- YouTube's fullscreen happens inside its own frame and can't be seen from Slate, so everything goes by the sheet being open.
- Check: `shots.py news --sizes tall --steps f.js` with pieces that scroll, click `.lp-vr`, `size 765x538 3000`, `size 538x765 3000`; compare the first line of text on screen. Also `--sizes open` the other way round, and closing the sheet while turned.
- Not carried over: an opened story when the video is closed while still turned. Turning with no video involved still starts at the top, as before.
- Not confirmed: real fullscreen on an iPhone (only the turn can be reproduced here).
- The grip's old hold-to-lock and drag leftovers were removed to stay under the size limit.
