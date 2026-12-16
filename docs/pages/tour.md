# Slate in a minute: the video (3.261.0, DJ Dec 16, 2026), which replaced the app tour

DJ (after three rounds on the guided tour): "What if instead of a guided tour, you create a short marketing video that
shows all of this. Embedded with that same top of Slate popup message that opens the video to watch." He picked
"Video only, retire the tour" on the card. The guided tour code is gone; its history is below.

## Files
- `media/slate-video.mp4`: the video (about 60 s, 780x1688 H.264, ~2.7 MB, no sound). Served as a plain file by
  Cloudflare, which sends it whole (no byte ranges, checked 3.261.0), so `vidOpen` fetches it and plays a blob copy
  (3.262.1); it loads only when someone taps to watch.
- `src/app/234-tour.js`: `vidOpen`/`vidClose` (full-screen player: a bar with Close, the video, an end panel with Watch
  again / Done), the slate card (`tourCard`), Settings > Help and about > Watch Slate in a minute (`#set-tour`),
  `tourAfterWelcome` (end of the new user setup) and `tourWords` (the setup's last page wording). Styles: `115-tour.css`.
- `scripts/video-story.js`: the storyboard (captions, tap circles, the title and end cards) that films the video.

## Rules
- Card, Settings row and the end of the new user setup: DJ only until he approves (`TOUR_ALL`, DJ: "Let me test and approve before pushing for all users"). Until then a new person's setup ends on their slate (`tourWords`).
- Watching to the end or past 90% removes the card (`slate-tour` = `done:3`); `TOUR_REV` 3 brought the card back for
  everyone who finished or skipped the old tour. Closing early keeps the card; its ✕ asks "Skip the video?".
- Close stays clear of the folded Duo's camera and the open Duo's clock (115-tour.css).

## Re-making the video (do it when a page it shows moves or is renamed; CLAUDE.md step 9)
3.263.0 (DJ: "fill the width of the screen", "less screen share of the app itself and more of a marketing video", "the
help text is covering the page"): `scripts/video/stage.html` draws 11 scenes (headline on top, the app in a phone frame
below, four designs fanned out) as a pure function `render(t)`; `scripts/video/make.py <screens folder>` films it frame
by frame at 30 fps, 1080x1350 (4:5, fills an upright phone's width), into media/slate-video.mp4. Then bump `TOUR_REV` in
234-tour.js: it is also the video's `?v=`, so the card comes back once for everyone with the new video (3.264.1). The screens (12 PNGs, names in make.py) are iPhone shots.py captures; the set used is in the project files
(app-tour/video-src/). Recipe: `shots.py lineup --readonly --cw-demo --cw-names "Sam,Jordan" --frd-demo --sizes iphone`
with `--init "localStorage.setItem('slate-view-hint','done-2')"`, `--init` a style hiding `.frd-card,#tour-card,.vh`,
plus `--click` the tray / ✦ / friends / `#n3-bd` / View, `--init slate-design` for each design, `game:<team>`, `games`,
and `news` with the Make Picks tab clicked. (`shots.py --video` still films a live app run, for clips.)

## History: the guided tour (3.205.0 to 3.258.2)

DJ: "create the new user tour of the app, and make it available for existing users as a card on top of slate page". A
draft for DJ only first; it goes to everyone once DJ says it's good.

## Files
- `src/app/234-tour.js`: everything (`tour*`). `src/styles/115-tour.css`: the overlay, ring, panel and the card's second ask.
- Hooks elsewhere (two lines each): `170-slate-page.js` (`tourCard()` appended at the top of `renderLineup`),
  `232-welcome.js` (`tourAfterWelcome` at the end of `wlFinish`, and in its preview branch).
- Settings row: added from 234-tour.js into `#help-acts` (Settings > Help and about > Take the app tour), like Send feedback.

## How it works
- A fixed overlay (`#tour`, z-index 55) blocks taps and scrolls on the page. Each step can move to a page (`go`), then
  lights the first visible element from its `at` list with `.tour-ring` (a 9999px box-shadow dims the rest). No match =
  the panel sits in the middle with the page dimmed. The panel goes on the roomier side of the ring.
- Steps (`tourSteps`): intro, a slate game, the sort row, Board (app wording vs website wording), the day arrows, the
  bar, the hammer row (`N3.row`), Explore Home / My Teams / Make Picks (sets `dv.tab`), the lock (`.dv-lock`), All games,
  Search and Settings, done. Bar, day arrows and hammer steps only with Three pages on (`n3On`).
- It reads other pages' elements and state; it never edits their files. If a page renames a lit element, update `at`.
- State: `localStorage["slate-tour"]` = `done` (finished) or `skip` (closed the card and confirmed), also saved to
  `data/users/<uid>/tour` so other phones agree (read once at start).
- Card (reuses `.app-upd`): shows when `tourFor()`, logged in, not done/skipped, not in Simple mode. X turns it into
  "Skip the tour?" with Keep it / Skip tour. End tour part way keeps the card; only Finish removes it.
- New people: after the welcome walkthrough (`wl.fresh`) the tour starts by itself. "Try the new user setup" ends with
  the tour in preview (nothing saved).

## Turning it on for everyone
`TOUR_ALL = false` at the top of 234-tour.js. Until it's true, only `isAdmin()` gets the card, the Settings row and the
tour after the welcome. Flip it once DJ says yes.

## Checking
`scripts/shots.py lineup --readonly --eval "..."`: set `localStorage slate-admin=1` in the eval, go to another page and
back so the slate redraws, tap `#tour-card .au-go`, then `.tour-next` n times (about 1 s apart).

## Open
- The welcome's "Getting around" step (3.182.0) overlaps the tour's bar steps. Kept for now; could go once the tour is live.

## Keeping it current (DJ, Dec 2, 2026)
DJ: "With updates we make, ensure the new user tour is updated as well." CLAUDE.md shipping step 9: any release that adds,
renames, moves or removes something the tour shows updates `tourSteps` in the same push.
- 3.206.0 (Board thread): Board is the round `#n3-bd` button at the bottom left of today's slate where the bar shows;
  the Board stop lights `#n3-bd` (else `.lo-board`) and says games can be starred to go first.
- 3.211.1: Make Picks and lock stops reworded for the percent-right leaderboard (3.211.0).

## 3.258.0 (DJ, Dec 16, 2026): a walkthrough of today's features for existing users
DJ: "build a guided app walkthrough of Slate's current-day features. Helping existing users understand slate and get the
most out of it." Then: "Let me test and approve before pushing for all users", so TOUR_ALL stays false until DJ says yes.
- Card and intro renamed "Get the most out of Slate"; about two minutes, 20 stops.
- New stops: Watching too (lights `.g-cw`, only when a card has one), The matchup page, Make the slate yours (Slate
  rules), Alerts (incl. Something special). Your slate mentions the weather icon. No ring on the three new middle stops.
- `TOUR_REV = 2`: saved state is now `done:2` / `skip:2`; anything older doesn't count, so everyone who finished the
  first tour gets the card once more. Bump TOUR_REV only for a real round of new stops.
- The one-time "New designs" hint (`.vh`) is hidden while the tour is open (it sat over the panel).
- Checking as admin from shots.py: `--init "Object.defineProperty(window,'slateIsAdmin',{value:function(){return true}})"`
  (slate-admin in localStorage no longer makes you admin), `--cw-demo` for the Watching too stop.
- 3.258.1, DJ's notes on 3.258.0: less info, a quick tour of the core features; Your slate = "built from your slate
  rules, unique to you, never miss a game you care about"; never say "family" (say other Slate users, "can be turned
  off in Settings"); expand View and point at the designs. Every stop is now one or two short sentences, the card says
  "A quick tour of Slate", "Make the slate yours" was folded into Your slate, and a new "Four designs" stop opens the
  View menu (`tourMenu`, lowered under the shade while the tour is on) and lights its Design buttons (`find: tourDesigns`).
  Every step's go closes the menu first (`tourMenuOff`).
- 3.258.2, DJ's second round ("showing off the buttons on slate page, should immediately open them and point to what
  it's talking about. Don't spend more than one step on each"): View, Suggestions, Friends and Board (app only) each open
  the real menu/sheet (`tourOpen`), lowered under the shade (115-tour.css), and light it; Four designs merged back into
  View (short screens light `.tour-ds`, the Design buttons). `at` may be a function (`tourAt`). A 300 ms re-place while
  the tour is open (`tour.iv`) and a re-find when the lit element is redrawn keep the ring on target ("didn't outline
  my matchup correctly"). Intro says "Tap Start".
- QA recipe (Claire, 3.258.2): a shots.py --eval that taps through every stop and prints each ring and any panel off
  screen or over the ring, at iphone, folded and open; open Duo pages live in an iframe (find the document holding
  `#tour-card`). Use `--cw-demo --frd-demo` so the Watching too and Friends stops have something to show.
- Open: flip TOUR_ALL once DJ approves.
