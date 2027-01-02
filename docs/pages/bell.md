# Notifications bell (Web 4.50.0, Jan 1, 2027)

DJ: "I wonder if we need to incorporate a notifications icon and menu in the app so we can avoid banners and users losing
messages or announcements." He saw mockups and picked "In place of the gear".

**Where:** `src/app/231-bell.js`; buttons `#btn-bell` / `#l-btn-bell` in `src/body.html`, shown by `n3Gear` (`283-three-pages.js`);
styles at the end of `styles/110-header-buttons.css`. Beside Search on every page that had the gear.

**Settings** moved to the row over the hammer (`N3_MORE`) and a link at the bottom of the list. The tour has a stop for each.

**In the list, newest first**
- Friend requests (Accept / No thanks) and new friends. Requests keep their banner too.
- Make today's picks: same rules as the old banner (`dvNudge`), except that closing the banner doesn't hide it here (4.52.3). It appears once the day's list is out, about 6 AM Central (made the first time a phone asks; a phone left open overnight asks too since 4.79.4). Only picks made that day count as picked, so a game that moved from another day with its pick doesn't hide it (4.79.4, DJ: "I don't have a make picks alert this morning"); leaves once a pick is made or every game has started.
- Yesterday's best plays: from when the set is out until the next one (`bpBell`, 294-best-plays.js). Everyone since Jan 1, 2027. DJ first gets "Approve yesterday's best plays" and the rest get the set once he has. Tapping opens the plays, or the ranking once you've ranked, which also marks it read.
- Game of the Day Picks (DJ's name for it, the same in every state, in the picker and in Settings; 4.77.0, DJ: "Make choose game of that day something for me in my alerts"): admin only (`gpBell`, 239-gotd-pick.js). One row while any day open in the
  picker has no pick, naming the days; a tap opens the picker on the first. It took the place of the slate banner and has no end date. It lights again only for a newly open day, or when a chosen
  game moves or is postponed (`gotdOpen` in `worker/gotd.js`, from `slates/moved`). Today counts until its Game of the day starts.
  With every open day picked the row stays, read, and shows tomorrow's pick in one line with short names (since 4.78.4, DJ: "Just show tomorrow previews") (4.78.1, DJ: "Game of the day selection not in my alerts": all three days were already picked, so the empty list looked broken). It is always in the list, and the only way in besides Settings (4.78.2, DJ: "make permanent in my alerts"). `bellPaint` asks for the picks.
- New iPhone version: stays until updated, even if its banner was closed (`#app-upd` `data-up`). Keeps its banner.
- App tour: until taken.
- Release notes (called "What's new in Slate" until 4.57.2): one row, always there (DJ: "Make what's new just one alert and selecting opens the release notes"). It opens the sheet's second
  page, Release notes: the `BELL_NEWS` lines by day, in plain words, with a link to the full history in Settings. It never alerts: no light, count or ring for anyone (4.60.1, DJ: "Release notes is alerting me. Don't do that for me or any users"). Its second line names the latest entry.
- Notes from DJ: a row each.
- Settings is a gear at the top of the list (DJ), Send feedback a link at the bottom.
Score alerts are left out on purpose, so games don't bury messages.

**Adding to What's new:** one line in `BELL_NEWS`, newest first, for a new feature everyone can use. Not fixes: on Dec 31 there
were dozens of releases. An entry doesn't light the bell. A note from DJ: same list with `dj: 1`; he asks for it in chat.

**When something is unread** (4.57.1, DJ: "make it more obvious with a ring animation, lighting up"): the bell fills with the accent, glows and
shows the number (9+ at most). It rings once (`bellRing`) when Slate opens, when a new message comes in, and on coming back after 15 minutes; never on a
loop, and with Reduce Motion it only lights up. Both pages of the open Duo ring.

**How it works:** tapping a message reads it, Mark all read reads the rest, and the bell goes dark when nothing is unread (DJ: "Ensure users can
read their alerts and remove the red dot icon"). Opening the list alone reads nothing. The Friends button's dot goes with its ask. What was read is kept on the phone (`slate-bell`), so a second phone shows
its own dot. Messages leave after 30 days. Only the best plays are fetched for it (at most every 10 minutes).
No bell (Classic menu, old app builds, Simple mode, not logged in): the gear and the old banners, as before.

**Check it:** `shots.py lineup --readonly --frd-demo --app 4.41.1 --page-clock --eval "document.querySelector('#btn-bell').click()"`.
Picks need `--doc newsdeep/play-day-<day>=file.json` and a pretend answer from /api/play.

**Open:** times are days ("Today"), since the server doesn't say when a friend asked. Writing notes inside the app isn't built.
