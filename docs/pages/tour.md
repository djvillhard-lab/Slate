# App tour: back to a guided tour, 8 stops (3.265.0, DJ Dec 16, 2026)


## 4.50.0 (Jan 1, 2027)
- The gear became the notifications bell. New Notifications stop (tap the bell), and the Settings stop now taps Settings in the hammer's row. 14 stops. TOUR_REV unchanged, so nobody gets the tour again for it.
- With the bell, the tour is a row in its list instead of a banner on the slate.

## 3.324.0 (DJ, Dec 29): "Add the app tour for all users"
- TOUR_ALL is true: everyone gets the "A quick tour of Slate" banner on the slate, the Settings row and the tour at the end of setup.
- Starting the tour marks it taken ("taken:8"), so the banner goes. ✕ hides it for good ("skip:8", no second question) with a toast pointing to Settings > Help and about > Take the app tour.
- Anyone who goes through the new user setup (finished or skipped) never gets the banner ("setup:8") or the "New designs" bubble on View (wlClose in 232-welcome.js).
- Open Duo: a storage listener redraws the other pane so the banner leaves both.
- 3.324.2 (DJ: "Show the banner for me"): an admin phone clears its tour mark once (flag slate-tour-dj1), so DJ sees the banner again; then it behaves as for everyone. Each of DJ's phones/browsers gets it once.
- 3.325.3 (DJ: "make sure it's obvious showing the second touch of the hammer icon"): More pages stop goes to the slate first, asks for the hammer again, finger carries a "Tap again" tag (step.again), then explains the row (at #n3-row). No TOUR_REV bump: people who took or hid the tour don't get the banner again.
- 3.324.3: 3.324.2 only cleared the phone copy; the saved copy in data/users/<id>/tour ("done:8") loaded right after and hid it again. Now the admin reset (flag slate-tour-dj2, a time) also writes "show:0" there, and the loader ignores the saved copy for a minute after the reset (other Duo pane).
- 3.321.7: dropped the stadium lights sentence from stop 1.

## 3.298.0 (DJ, Dec 22): "Not enough steps", "finicky" View, "less highlighting ... a banner at the bottom"
- No dimming or outlines any more. One small banner at the bottom (just above the bar) says the stop's name and one line; the pulsing finger sits on what to tap.
- If what to tap is in the bar, the banner moves to the top of the screen so it never covers it.
- 13 stops: game, Full matchup, View, Suggestions, Friends, Board, change the day, Explore, Make Picks, All games, more pages (hammer), Search, Settings. Bar stops skip on the classic menu.
- View fix: picking a design, light/dark or text size redraws the menu; taps are now checked against the menu as it is now, so a pick no longer asks "Leave the tour?".
- View on the open Duo closes a beside page first so the menu has room. Ending the tour closes Search too.
- QA: /tmp scripts walked all 13 stops at iPhone, folded and open Duo: finger on target, banner never covers it, View picks Glass/Light/Classic/Dark without a Leave prompt, nothing left open.
- Still DJ only (TOUR_ALL false), TOUR_REV 8.

## 3.297.0 (DJ, Dec 22): "Rework the new user guided tour"
- Written for someone who just finished the setup. 7 stops (5 without the three-page bar): Your slate (tap a game) > Full matchup (tap it in the quick look) > View > ✦ Suggestions > Explore > All games >
  the gear, which lights My slate (slate rules). Friends and the hammer's pages dropped (a new person has no friends).
- Open Duo: Full matchup opens beside the slate, so the tap itself counts (`paneDone`), and the View stop gives the
  slate the whole screen back (`tourSolo`, parent `slatePaneClose`). Stop 1 only: a lit card's Feed and links count as
  straying (`cardOnly`).
- TOUR_REV 7 brings the card back once. Still DJ only (TOUR_ALL). DJ tests: the card on the slate, Settings > Help and
  about > Take the app tour, or Settings > Account > Try the new user setup (ends in the tour).
- QA: all 7 stops at iphone/folded/open by script, plus a real finger tap on Full matchup. Filming with
  `shots.py --video` slows the page enough that scripted Full matchup clicks can miss; not seen with real taps.

## 3.267.1 (DJ, Dec 17): "show an icon of sorts of where the user should tap"
- `.tour-tap`: a white finger with a pulsing ripple at the middle of the button to tap, only while a stop waits for its
  tap (hidden once it opens, and while "Leave the tour?" shows). A stop whose button isn't there (✦ on a past day, no
  games tonight) shows no finger and offers Next.

## 3.266.1 (DJ, Dec 17): "a little clunky" / "use less space for the help text and focus on gently pointing out specific pieces"
- The panel is now a small bubble (max 290px, one line: bold title + a few words, then n/8, End, Next) with an arrow
  at what is lit: under it or over it, beside it on a wide short screen (open Duo), at the bottom with no arrow when
  the lit thing is too tall. Back is gone. Dim 0.3 with a soft accent glow. The bubble fades in where it belongs
  (opacity 0 until tourPlace places it) instead of jumping from the middle; after an allowed tap the tour checks for
  the result at 120, 320 and 700 ms.

## 3.266.0 (DJ, Dec 17): interactive
DJ: "Make it interactive with the user, so they have to press the buttons that open different pages and popups to keep
the tour going. Straying away from the instructions of the guided tour should ask to end the tour or continue it."
- Each stop has two parts: `ask` + `tap` (the panel says what to tap and lights it, no Next) and, once `done()` is
  true (polled every 300 ms and 450 ms after an allowed tap), `text` + `at`/`plus` with Next (Finish on the last).
- The overlay takes no taps (pointer-events none). `tourGuard` (capture on touchstart/pointerdown/mousedown/click) lets
  through only the panel and the lit thing (the tap button, or what it opened); anything else is stopped and the panel
  asks "Leave the tour?" (End tour / Keep going). Inside a lit game card, its Feed button and links count as straying.
- If a stop's button isn't on the page, Next shows so no one gets stuck.
- QA (Claire): every stop at iphone/folded/open by script, plus real finger taps (`shots.py --click "#tour-card .au-go"
  --tap <selector>`): a game opens its quick look and moves on; View or Feed at stop 1 asks to leave.


DJ: "I want to get away from the video idea and go to a guided tour again. Simple, no more than 8 total tour stops."
The video (3.261.0 to 3.264.2) is gone: media/slate-video.mp4, its player and scripts/video/ were removed. Its notes stay
below for history. `shots.py --video` still films a run of the app.

- Stops (`tourSteps` in 234-tour.js): Your slate, View (opens its menu), Suggestions (opens the sheet), Friends (opens
  the sheet), Getting around (the bar + day arrows, three-page navigation only), Explore and Make Picks, More pages (the
  hammer row, three-page only), Settings (the last stop, Finish). Never more than 8: add one only by cutting one.
- `plus`: a second thing lit in the same ring (View's button with its menu). On a short screen the View stop shows only
  the menu's Design and Light or dark rows (put back when the stop closes) and places the menu again. On a wide short
  screen (open Duo) the panel goes beside what is lit when it can't fit above or below.
- Card, Settings row and the end of new user setup: DJ only until he approves (`TOUR_ALL`). `TOUR_REV` 6.
- QA (Claire, 3.265.0): every stop at iphone, folded and open: ring found, panel on screen and clear of the ring,
  Finish closes every menu and sheet and removes the card; a non-admin sees no card.

## Slate in a minute: the video (3.261.0, DJ Dec 16, 2026), which replaced the app tour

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
- `scripts/video/story.js` (films the app), `scripts/video/stage.html` + `make.py` (headlines, phone, camera).

## Rules
- Card, Settings row and the end of the new user setup: DJ only until he approves (`TOUR_ALL`, DJ: "Let me test and approve before pushing for all users"). Until then a new person's setup ends on their slate (`tourWords`).
- Watching to the end or past 90% removes the card (`slate-tour` = `done:3`); `TOUR_REV` 3 brought the card back for
  everyone who finished or skipped the old tour. Closing early keeps the card; its ✕ asks "Skip the video?".
- Close stays clear of the folded Duo's camera and the open Duo's clock (115-tour.css).

## Re-making the video (do it when a page it shows moves or is renamed; CLAUDE.md step 9)
3.264.2 (DJ: "too marketing focused. It should still be focused on navigating the app while also showing main
features"): the video films the real app being used. 3.263.0's marketing scenes (screens fanned out) are gone.
1. Film: `SLATE_PASS=... python3 scripts/shots.py lineup --readonly --cw-demo --cw-names "Sam,Jordan" --frd-demo --video
   --sizes iphone --name nav --init "localStorage.setItem('slate-view-hint','done-2');localStorage.setItem('slate-tour','done:5')"
   --eval "$(cat scripts/video/story.js)" > nav.txt`. story.js taps through 13 steps (slate, quick look, Full matchup,
   Back, day arrows, View + 4 designs, Suggestions, Friends, Board, Explore + Make Picks, All games, the lit hammer's
   row, Settings), draws only a tap circle, hides toasts, and returns JSON: `marks` (each step's headline and start)
   and `taps` (where the camera looks). Its `miss` list must be empty. Line 1 of nav.txt is the clip, then the JSON.
2. Cut: save the JSON line to nav.json, then `python3 scripts/video/make.py <clip.mp4> nav.json` draws stage.html
   frame by frame at 30 fps, 1080x1350 (4:5, fills an upright phone's width): the step's headline on top, the phone
   below as a window on the clip that follows each tap, a title card and an end card.
3. Bump `TOUR_REV` in 234-tour.js: it is also the video's `?v=`, so the card comes back once for everyone with the
   new video (3.264.1). Copies of each version are in the project files (app-tour/).
Test account days with no games (tomorrow was empty on Dec 16) make the day-arrow step dull: go back a day first.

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
