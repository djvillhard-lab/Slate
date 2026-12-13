# Designs (Settings > Look and text size > Design)

DJ, Dec 12, 2026: asked for a full visual redesign, saw three directions, then chose to ship all three next to today's look and let each person pick. Names are his: **Classic** (today's look, the default), **Rundown**, **Marquee**, **Press Box**.

## What's done (Web 3.244.0, web only)
- Picker: `src/app/238-designs.js` (`DESIGNS`, `applyDesign`, `drawDesigns`), markup in `body.html` (`#design-list`), drawn from `230-settings.js`. Saved per phone in `localStorage["slate-design"]`; Classic = no attribute, the others set `data-design` on `<html>`.
- One stylesheet per design, every rule scoped under `html[data-design="..."]`: `131-design-rundown.css`, `132-design-marquee.css`, `133-design-pressbox.css`. Shared font faces and the picker's own styles: `130-designs.css`. Fonts in `fonts/` (README there).
- Release 1 covers Today's Slate (`#lineup-body`), its title, and the bottom bar (`#n3`). No markup or JS on the slate changed, so features are identical in all four.
- Marquee and Press Box override the theme color variables, so their colors reach every page; layout elsewhere is still Classic.
- Marquee team bars: `155-team-stripe.js` sets `--ts-ab/--ts-at` (away bar, text) and `--ts-hb/--ts-ht` with `tsBar()`, which keeps the lettering at 4.5:1 or better.
- The rules use `:not(#_):not(#_):not(#_)` to beat the older layered styles. They were first written with a small generator, but the three CSS files are the source now: edit them directly.

## Decisions and why
- DJ's test switch (3.244.3): admin-only letter button between Suggestions and Sort on the slate (`dsQuickBtn` in 238-designs.js, wraps `renderLineup`); cycles the designs. Remove it when DJ is done testing.
- Press Box (3.244.2, DJ Dec 12): no "On your slate:" lead-in on the reason tag; DJ didn't like it on every matchup. The tag alone stays.
- Rundown (3.244.1, DJ Dec 12): no time column. DJ: the time "is causing unused space on left side"; matchups run the full width, the time is a row above each group, the rail sits at the left edge (`--rd-sp: 5px`).
- Classic stays the default and is untouched: with no `data-design` attribute none of the new rules match.
- Restore point: branch `pre-designs` (main just before this work). Turning the feature off = remove the four lines in `src/shell.html` and the picker.
- Don't override `.nm` flex/width in a design: `slateFitNames` (170-slate-page.js) measures it to shorten names.
- Differences from the mockups (`mockups/redesign/` on branch `claude/project-thread-2i0k0j`): the page header keeps Classic's structure; Marquee finals are two bars with the loser dimmed, not one diagonal split bar; Press Box has no separate ledger header.

## Open
- Next pages, one release each, in this order: All games, matchup and quick look, Live feed, Explore, Box Office, On TV, Teams, Settings.
- The iPhone app's own edges (background behind the page, widgets, Live Activity) stay Classic. Matching them needs an `ios/` build, which waits for DJ's yes.
- Not checked yet: the designs with the Sunday Paper theme, other fonts, and XL text.
- The choice is per phone, not per account (like the theme). Syncing it would be a small change if DJ wants it.
