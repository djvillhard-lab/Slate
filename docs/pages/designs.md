# Designs (Settings > Look and text size > Design)

DJ, Dec 12, 2026: asked for a full visual redesign, saw three directions, then chose to ship all three next to today's look and let each person pick. Names are his: **Classic** (today's look, the default), **Rundown**, **Marquee**, **Press Box**. Dec 13: he had Rundown replaced by **Glass** (below).

## What's done (Web 3.244.0, web only)
- Picker: `src/app/238-designs.js` (`DESIGNS`, `applyDesign`, `drawDesigns`), markup in `body.html` (`#design-list`), drawn from `230-settings.js`. Saved per phone in `localStorage["slate-design"]`; Classic = no attribute, the others set `data-design` on `<html>`.
- One stylesheet per design, every rule scoped under `html[data-design="..."]`: `131-design-glass.css`, `132-design-marquee.css`, `133-design-pressbox.css`. Shared font faces and the picker's own styles: `130-designs.css`. Fonts in `fonts/` (README there).
- Release 1 covers Today's Slate (`#lineup-body`), its title, and the bottom bar (`#n3`). No markup or JS on the slate changed, so features are identical in all four.
- Marquee and Press Box override the theme color variables, so their colors reach every page; layout elsewhere is still Classic.
- Marquee team bars: `155-team-stripe.js` sets `--ts-ab/--ts-at` (away bar, text) and `--ts-hb/--ts-ht` with `tsBar()`, which keeps the lettering at 4.5:1 or better.
- The rules use `:not(#_):not(#_):not(#_)` to beat the older layered styles. They were first written with a small generator, but the three CSS files are the source now: edit them directly.

## Glass replaced Rundown (Web 3.246.0, DJ Dec 13, 2026)
- DJ: "I think rundown is too similar to classic. Replace rundown with a new design." He turned down a first round (Scorebug: teams side by side; Flipboard: amber arrivals board; Blackout: black and white thin type) and picked Glass over Faceoff and Neon in the second. Don't offer the five rejected ones again. Mockup CSS for all six is in /mnt/project-files/redesign/concepts/.
- `131-design-glass.css` (the Rundown file is gone). Key `glass`; a saved `rundown` choice is moved to `glass` at load (238-designs.js).
- Covers Today's Slate and All games; colors app-wide. The bar keeps Classic's glass capsule, which already fits.
- No `backdrop-filter` on cards, on purpose: dozens of blurred layers cost scrolling speed. The frosted look is gradients over a solid fill.
- Each card's glow uses `--ts-a` (top left, away) and `--ts-h` (bottom right, home), so both teams' colors show.
- Shipping lesson: 3.246.0's first push went out with merge-conflict marks in index.html (a `git stash pop` after a pull conflicted there). Commit or discard index.html/version.json before pulling, and grep for conflict marks before every push.

## All games (Web 3.245.0)
- Marquee and Press Box only. The card rules are shared: every slate card rule is scoped `:is(#lineup-body, #games-body)`, so a card fix lands on both pages. All games' own parts (league headings `.sec.ag-sec`, tabs `.cf-tab`, the small two-column cards `#games-body.ag2`) are at the end of 132 and 133.
- Glass has its own All games rules in 131 (see above).
- Marquee's losing bar is #17171B with #B4B4BC lettering (no filter): the old dimming failed contrast.
- The page title rule is app-wide in Marquee and Press Box (`.toprow .title > .t`).

## Every other page (Web 3.247.0, DJ Dec 13: "Do everything for all designs")
- One app-wide layer per design, at the end of 131, 132 and 133 under the comment `3.247.0 EVERY OTHER PAGE`, instead of page-by-page rules. It covers matchup, quick look, Live feed, Explore, Box Office, On TV, Teams, Settings and its pages, and the sheets.
- How it works: one list of the app's card classes (`.gv-card, .gv-head, .dv-card, .dv-run, .ev-card, .bet, .sa-row, .tvs-wall, .tvs-tv, .tp.mm-card, .navrow, .panel, .setcard, .optrow, .rpanel, .rsum, .lgcard, .ntm, .ntc, ...`) gets each design's card look. Glass: 22px glass panes. Marquee: every corner in `#app` square (the exceptions that stay round are in the first rule), flat black blocks, h2/h3 in Big Shoulders capitals, the pressed choice in yellow-green. Press Box: cards lose their boxes and sit under a thin rule, h2/h3 in Fraunces, the pressed choice filled cream.
- A new page or card: add its card class to that list in all three files (the rule is long; search for `.gv-card`). Rules use four `:not(#_)` because `070-ux-review-3.css` has a three-id rule for corners.
- Traps found: `.tp` is also the standing text on game cards (use `.tp.mm-card`); the on/off switches are `.seg2[data-pref]` and `#score-seg` and must be left out of "pressed" and "square" rules; Live feed play cards (`.fd-play`) keep their team-color left edge.
- Not design-specific yet (uses the layer only): Explore's game tiles keep their own team-color wash; the matchup poster keeps its diagonal; box score tables keep Archivo numbers in every design, on purpose (numbers must line up).

## Rule for every release (DJ, Dec 12, 2026)
"For all of these designs, need to ensure that all text sizes are tested and are compatible. Including classic." Before shipping anything that changes how a page looks, run it in all four designs at the smallest and largest text size, on iPhone and folded Duo:
`for d in classic glass marquee pressbox; do for t in xs xl; do python3 scripts/shots.py <page> --readonly --text $t --sizes folded,iphone --name $d-$t --init "localStorage.setItem('slate-design','$d')"; done; done`

## Decisions and why
- 2 columns view (3.247.6, DJ: "2 columns view isn't set up for the other designs"): every design rule for All games' small cards (`#games-body.ag2 .g.panel:not(:has(> .tray))`) also names the slate's (`#lineup-body.sl2 .tg-games > .g.panel:not(:has(> .tray))`), and each design ends with a block that hides the time headings and runs the groups as one grid. A new small-card rule must name both. Test with `--init "localStorage.setItem('slate-sl-two','1')"`.
- Open Duo (3.247.6): a design that resets the Sort row's padding must restore the clock clearance (`html.open-duo:not(.pn-left) #lineup-body .sl-sort-row`); Press Box needs its own column gap for side-by-side games (`.in-pane.pn-full`). Test open with `--teams` so one start time has two games.
- Glass (3.247.5, DJ: "align scores on matchup cards between all"): the right column uses the app's shared `--side-w` (measured in 240-chrome.js) like Classic, not `width: auto`, so scores share one column. Don't set `.g-side` to auto width in a design that shows scores left of it.
- SAME TEXT SIZE IN EVERY DESIGN (3.247.4, DJ Dec 13: "it doesn't seem like the font text size is the same and consistent between them"). 131, 132 and 133 contain NO `font-size` and no `font:` shorthand with a size: a design sets font-family, weight, style and line-height only, and Classic's sizes apply. Don't add a size to a design file; if a design seems to need one, ask DJ. To verify, measure computed font-size on the same elements in all four designs (they must be equal). Text size is page zoom (`--z`), so equal at M means equal at every setting.
- Glass (3.247.2, DJ's screenshot Dec 13): the tag pill is absolutely placed top right, so a tagged card's `.g-side` gets 30px top padding. With two channels and weather it used to run under the tag. Any new absolutely placed corner item needs the same.
- Press Box (3.245.1, DJ Dec 13): start times are left-aligned, not centered.
- 3.244.4 (DJ): the slate's Suggestions/Sort row never rides on the Worth a look heading (slSortPlace returns early when the next block is `.wal`), in every design. In the designs, a card with a + (`.g.gpick`) keeps the + absolutely placed top right; a card with no league line gets a 30px strip for the clock and channel; `.wal-item .ctag` is hidden (the reason is already in the row above).
- 3.248.0 (DJ, Dec 13: one button beside Suggestions for sort, design and text size, for all users): DJ's admin test switch (`dsQuickBtn`) is REMOVED. Everyone switches designs from the slate's View menu (`slMenu` in 170-slate-page.js, which uses `designList()` and `designSet()` from 238-designs.js) or in Settings. A `storage` listener in 238 makes the open Duo's other page follow. Each design styles `.sl-menu` at the end of its file (no sizes).
- (history) DJ's test switch (3.244.4): left of Suggestions, design name written out.
- (history, removed in 3.248.0) DJ's test switch (3.244.3): admin-only letter button between Suggestions and Sort on the slate (`dsQuickBtn` in 238-designs.js, wraps `renderLineup`); cycles the designs. Remove it when DJ is done testing.
- Press Box (3.244.2, DJ Dec 12): no "On your slate:" lead-in on the reason tag; DJ didn't like it on every matchup. The tag alone stays.
- Rundown (3.244.1, DJ Dec 12): no time column. DJ: the time "is causing unused space on left side"; matchups run the full width, the time is a row above each group, the rail sits at the left edge (`--rd-sp: 5px`).
- Classic stays the default and is untouched: with no `data-design` attribute none of the new rules match.
- Restore point: branch `pre-designs` (main just before this work). Turning the feature off = remove the four lines in `src/shell.html` and the picker.
- Don't override `.nm` flex/width in a design: `slateFitNames` (170-slate-page.js) measures it to shorten names.
- Differences from the mockups (`mockups/redesign/` on branch `claude/project-thread-2i0k0j`): the page header keeps Classic's structure; Marquee finals are two bars with the loser dimmed, not one diagonal split bar; Press Box has no separate ledger header.

## Open
- Every page now follows the design (3.247.0). Left: page-specific polish as DJ reacts to each page on his phone.
- The iPhone app's own edges (background behind the page, widgets, Live Activity) stay Classic. Matching them needs an `ios/` build, which waits for DJ's yes.
- Not checked yet: the designs with the Sunday Paper theme and other fonts; Simple mode; a live football Live feed (none was on at ship time, checked on a finished basketball game).
- The choice is per phone, not per account (like the theme). Syncing it would be a small change if DJ wants it.
- 3.251.0 (DJ, Dec 15: "a quick hint pointing to the view button saying there are new designs... only show this popup once"): `vhMaybe` in 238-designs.js runs after each slate draw; bubble `.vh` (styles and sizes in 130-designs.css, colors per design there too) sits under `.sl-sort`, follows it on scroll, closes on any tap or after 30 s. Shown once per phone (localStorage `slate-view-hint`), only when the page is visible, never with wl-on, tour-on or sm-on. To announce something else later, reuse it with a new key. Test: shots.py with --init removing the key (fresh test browsers show it anyway).
- 3.251.1 (DJ, Dec 15, three messages: "stick until the view button is clicked", "reset it for everyone", "once clicked, another message pointed to the design choices, always showing until that view menu is closed"): the bubble has no timer and no tap-anywhere close; only a tap on View stores `slate-view-hint` = "done" (the old value "1" no longer counts, which is the reset). Off the slate it steps aside and returns with the slate. The first tap sets `vhTip`; `slMenu` (170) calls `vhMenu(m)`, which puts `.vh-in` in place of the Design heading (in its place, not added, so the menu still fits the open Duo at XL: 384 tall of 538) on every redraw of the menu until it is really closed.
- 3.251.3 (DJ: "Okay if cutoff but show a ... at the end"): in Marquee and Press Box the league line is one line with an ellipsis, but its `.nt` (event name) had white-space normal from the base styles, so it wrapped to a hidden second line and no ellipsis showed. `.nt` is nowrap in both now. Glass clamps to two lines and already shows one.
- 3.251.4 (DJ, Dec 15): (1) "make that appear to the left of the dropdown menu and point at the 4 new designs": the second note is `.vh-side`, a bubble on <body> left of the menu, centred on the Design buttons, arrow pointing right (`vhMenu` in 238; placed from the menu's offsetLeft/offsetTop because the menu is still scaling in). Under 72 pt of room beside the menu it falls back to `.vh-in` inside the menu. A MutationObserver on <body> removes it when the menu is really gone. (2) "Feels like the word series could fit here": `dsFitLeague` (238) runs after slate and All games draws in Marquee and Press Box and sets each league line's inline max-width to reach 12 pt short of `.g-side` (which those designs place absolutely on the same row); the stylesheet's 48/50 percent cap is only the fallback (small cards, before the measure). It clears the inline width in Classic and Glass.
- 3.251.5 (DJ: "reset it for all users"): the stored value that means "tapped View" is `VH_DONE` in 238-designs.js, now "done-2". Change it to reset both notes for everyone again.
