# Live feed
Last updated: Nov 16, 2026, 3.52.4 (checked by the basketball feed thread)
Code: `src/app/145-live-feed.js` (shared page, football) and `src/app/146-live-feed-hoops.js` (basketball: `hpFeed` draws everything under the switcher; `feedBox` draws the box score for both sports), styles under "Live feed" in `src/styles/040-components.css`. Football and basketball.

## 4.78.7: basketball scores in the team's color (DJ, Jan 1, 2027)
- Basketball cards set `--fd-team` beside `--hp-team`, so `.fd-k-score` gets the same team tint, outline and headline as the other sports. They were the accent for both teams (DJ's accent is green, so a Jazz three looked like a Celtics one).
- `.hot` and `.good` tags on a card with `--fd-team` use it (134-feed-extras.css). Cards with no team keep the accent.

## 4.67.1: cards on defensive and return scores (DJ, Jan 1, 2027)
- `--fd-team` follows the banner's team when there is one (`sty.ban.sd`), so the title, tint and edge can't differ from it.
- `fdBack` reads who ran it back and how far from the play text. Checked on 200 finals: 301 interceptions, all named on the right team. The college text has "#33 " before the name, which the old rule missed.
- The swing tag carries `sd` and is drawn in that team's tint (football).

## 4.67.0: complete play sentences, a delay with corrections in (DJ, Jan 1, 2027)
- `144-play-words.js` replaced `fdWords`/`fdWordsNfl`: it reads ESPN's text left to right, one rule per piece. A piece no rule knows means no sentence, and the card shows `fdTidy` (ESPN's own text, tidied). Never make a rule that skips text quietly.
- Run `node scripts/plays_check.js <folder of ESPN summaries>` after any change there (`--show`, `--samples`). It compares names, yards, spots and results both ways without knowing the rules. 201 finals: 31,437 of 31,518 plays get a sentence, 0 mismatches; 81 odd ones show `fdTidy` (rules for the rarest wordings were left out for size).
- Only the newest release note is built in now (`RECENT` in build.py); Settings loads the rest.
- Left out on purpose: jersey numbers and the clock.
- The sentence is made on the phone at once, so the 3-second swap from ESPN's line is gone (DJ was fine with a swap for speed; there is nothing to wait for).
- `fdFresh` (145): with a delay on, a released football play takes the newest text, yards and end spot already collected. Not taken early: anything with a review, extra point or changed points.
- `fdSix` (called by `fdTrue`): a touchdown worth 1 or 2 points in ESPN's play scores gets its 6, until ESPN's own score makes it up. Everything that reads play scores (banners, tags, story lines, win chance, scoring lists) gets the right ones. No change on 200 finals; `r6` keeps ESPN's number so a second pass never adds twice.
- Other sports show ESPN's own sentence as it comes, so nothing is reworded there.

## 4.66.1: one button order in every sport (DJ, Jan 1, 2027)
- DJ: "Make scoring button more accessible. Swap with box score. Make consistent across sports." Order: Box score (Lineup), Drives or Stats, Scoring (Big plays in basketball), Delay. `ffOrder` in `157-feed-filter.js` sorts the finished row, so a sport's own file just adds its buttons.
- `fdScoringBtn` (146) is every sport's filter button. Soccer's and hockey's Key events is now Scoring: "Goals", or "Goals + key events" / "Goals + penalties" (`FD.scGoals`). Finished games there still open on all key events.
- Basketball keeps Big plays: nearly every play is a score. Baseball has no switch.
- 4.68.3: the × beside the pill is gone; the controls under it start with "× Off" (`fdDelayRow`). DJ didn't want it showing until the pill is tapped.

## 4.65.7: same-size field, missed field goals (DJ, Jan 1, 2027)
- `.fd-tr` has `clear: both` (tags float right and used to squeeze it, its `overflow: hidden` box shrank) and the big field's scale: end zones 8%, 0.84% a yard. Keep the two in step.
- `fdTags`: Red zone and Two-minute drill drop out when any other tag is there. Measured on 200 finals: most double tags were one of those two.
- Missed and blocked field goals get `st.ban` (`lv: "big"`) in `fdStory`, so Scores + big plays (157) picks them up. A block is named for the defense. ESPN's `statYardage` is 0 on NFL blocks: the distance comes from the text.
- `fdWords` reads passes with no direction or no "caught at", spikes, kneel-downs, and "J.Overton, Jr.".

## 4.65.6: plays stuck behind the game (DJ, Jan 1, 2027)
- Cause 1: `fastMerge` (041) only added fast-feed plays to the drive in progress, so a kickoff waited for the site feed (core 11 to 37 s behind the play, site 20 to 51 s, measured on Iowa at Notre Dame). It now starts the new drive itself when the summary knows the play's team; else it waits as before. `FAST_KEEP` covers one missed answer.
- Cause 2: `fdCatchUp` placed missed plays at their time + 45 s. `fdLag` now uses this game's own arrivals (`slate-feed-lag`, slow end of the last 12, 12 to 45 s, 45 with fewer than 4).
- Cause 3: new versions only took over on Today's Slate. `swap(leaving)` in shell.html also does it when the app is left from a live feed; `158-feed-return.js` notes the game and scroll spot and opens it again. Never while the page is on screen, a clip plays, or in two panes.
- Spoiler: on opening, ESPN's whole answer was stamped with its last play's time, so its newer clock showed early. The clock now comes from that last play; ESPN's own waits the delay.
- The timer is never under the delay (`fdAgo`).
- Checked by replaying real plays (fast feed 13 s, slow 32 s): staying, leaving 15/40/90 s, and opening mid-drive. Not seen on a real iPhone.

## 4.61.5: what moved the win chance (DJ, Jan 1, 2027)
- DJ: the win chance graphic "is not valuable in its current form". He picked "Chart with the plays that moved it" over a plays-only list and removing it. Replaces the 3.273.0 line.
- `154-win-chance.js` (`fxWinLine`, called by `fxDecorate`), styles in `134-feed-extras.css`. Home team up, away down, 50% in the middle; up to three plays of 2.5 points or more (`FX_SWING`), named with the feed's own titles (`fdRead`, `hpRead`).
- Left out: points the next play takes back (`fxWpPoints`), and kneel-downs, timeouts and period ends (`fxWpSwings`). ESPN sent 100% then 50% around a kneel-down in Texas Tech at Miami.
- It reads only the summary the feed was drawn from, so the delay holds. Never fetch here or use `scReal` / `bx.live[id].sum`.
- Live games only, because the bar is. Focus view hides the bar, so the card goes too.

## 4.61.1: the delay holds when you leave and come back (DJ, Jan 1, 2027)
- Two bugs, both replayed from Iowa at Notre Dame. In memory: nothing was collected while away, so the page sat on old plays until the first answer was itself as old as the delay. After a reload: the first look showed ESPN's newest at once, which gave away a touchdown.
- `fdCatchUp` (called by `fdTake` on a first look, or after 12 s without an answer) cuts ESPN's answer by each play's `wallclock` + `FD_LAG` (45 s; measured Jan 1: 31 to 35 s site feed, 9 to 19 s fast feed) and puts the cuts in the buffer at the time each play would have come in. `fdRelease` stays the only way onto the page. Keep FD_LAG on the slow side: early is a spoiler.
- A cut has `held`: team totals, leaders, clips and the box score stay as they were (`boxWas`), and `fdFzLine` shows no box score line.
- What can't be placed (no play time, a soccer score that can't be read) waits the whole delay. With a delay on, never fall back to the newest answer.
- `FD.run`/`FD.busyAt`: a look older than 15 s, or from before the app was left, is replaced. Request limits cover the whole answer, not just its start.
- Checked with a replay in Chromium (leaving the page, hiding the app, reloading) and real ESPN answers for soccer, hockey and the NBA. Not on a real iPhone.

## 4.44.6: the score header never moves (DJ, Dec 31, third report)
DJ: "Swiping on live feeds is still not smooth and glitching the score header". Found by logging the bar on every frame while scrolled, with slanted swipes:
- Every live update emptied `#feed-body`, so the browser scrolled to 0 and back (both views). `renderFeed` now holds the height with `min-height`, and `fdSettle` restores the place in the same step.
- Folded Duo: the pull-down peek took a sideways swipe's small downward drift as a pull and moved the bar. It now needs 12 px, mostly downward.
- Pinned parts (`fdPinned`: computed position sticky) are left out of `fdKids`, so they never slide; `.fd-swap` fades in only their contents. Don't put a transform on a pinned bar again.
- `fdHoldBar` keeps the bar at the same height on screen across a game change (it used to go to the top of the page).
Checked in Chromium only, never on a real iPhone.

## 4.44.2: the swipe gets round every live slate game (DJ, Dec 31)
DJ: "Swiping between live feeds in focus mode sometimes gets stuck and doesn't let me swipe between all games on my slate". Four causes, all older than 4.43.1:
- The list had ends, so the first and last game sprang back. `fdNext` wraps round; `fdAlone` = nothing to swipe to. Still never goes Back (3.81.3).
- Focus view hides the league tabs, so a league left on kept the swipe there. `fdScopes`: in Focus, two or more live slate games = the slate only; fewer = slate plus that league. It must not depend on the game on screen, or swiping right flips between two games. My games still wins.
- A swipe over 1.2 s, or slanted, was thrown away after the page had followed the finger. In the feed a sideways-locked drag of 60 px always counts (280).
- A touch whose element is redrawn sends its later events only to that element. `follow()` in 280 listens there too.
Not reachable by swipe: games not live, and sports with no Live feed (golf, darts, F1, custom games). Touches starting on the box score still don't swipe.

## Done
- Game switcher of live games of the same sport (shows even with one game), swipe sideways to change games (3.34.0, 3.35.1).
- Score bar pinned under the top bar while scrolling; score moves with the play that scored, not before (3.34.0, 3.35.3).
- Football: field graphic (ball, line of scrimmage, line to gain), plays by drive. Basketball: each team's top scorer and
  win probability under the score bar, then one plain list: baskets, blocks, steals, turnovers as cards; misses, rebounds,
  fouls as one gray line each; subs hidden; a trip to the line is one card (3.37.0, 3.38.1).
- Basketball headlines in plain words for every ESPN play type: "Steal by A. Sengun", "Turnover: traveling", "Shot at the rim",
  "Technical foul: flopping", "Coach's challenge: call overturned". ESPN sometimes posts a turnover before labeling it (type "No Turnover"):
  a second player from the other team is the steal (3.40.2).
- Each play tag starts with one emoji (3.52.4, DJ asked; list in docs/DESIGN.md "Emojis"; `fdTagText`).
- Play tags beside the headline: lead change, ties, big play, 3rd/4th down, win-probability swings, runs (3.35.0, 3.35.2).
- Short, plain play text in sentence case; players as "F. Mendoza" with position (3.34.3, 3.36.8).
- Latest plays only (8 football, 12 basketball lines); "Show earlier plays" adds one batch per tap; resets on leaving (3.43.1).
- Box score under the plays (3.40.3). Checks ESPN every 4 seconds while open and on screen, waits until the finger is up (3.36.0, 3.36.5).

## Open
- Hockey and soccer versions (DJ: perfect the format first, then other sports).
- Corners and big numbers don't match the rest of the app yet (see Known drift in docs/DESIGN.md).

## Decisions (tried and undone; don't repeat)
- Basketball: no bonus or timeouts-left indicator. ESPN doesn't give them, and counting fouls ourselves would be a guess.
- Basketball: no folded "minor plays" rows or quarter headers (3.38.1): DJ found them confusing. ESPN's "End of the Nth Quarter" lines mark quarters.
- A fixed-height scroll box for the plays (3.41.1) was removed in 3.42.1: no inner scroll box on this page.
- A basketball shot chart (3.37.0) was removed in 3.38.1: simpler is better.
- Folded Duo spacing changes in 3.36.1–3.36.3 were undone in 3.36.4; only the pull-down at the top was kept.

## Top-rated players card (3.66.7)
- DJ: "show two top rated players in the game so far, not just the top scorers". The basketball card shows each team's top-rated player from ESPN's own `rating` leader on the live scoreboard (`scoreRaw(g.id).ld`, matched to the box score by full name and team abbreviation). It's the same rating the live notifications use (worker/alerts.js), so the feed and the Lock Screen agree. No rating of our own: DJ's rule is source stats only.
- A team ESPN hasn't rated yet shows its leading scorer; the title then reads "Top players so far" (mixed) or "Top scorers so far" (none rated). Lines add steals and blocks at 2+.

## 3.66.8: timer, headline emojis, folded Duo score bar
- "Xs ago" under the game clock (both sports) = time since the newest play's ESPN `wallclock`; ticks every second (one setInterval in 146), hidden when not live or over an hour old.
- Big-play headlines get one emoji (`fdTitleText` in 146; tags keep `fdTagText`). Minor plain lines get none.
- "Top rated so far" without "(ESPN)" (DJ).
- Folded Duo: the clock/Wi-Fi cluster covered the score bar's right team. Fixed with padding inside `.fd-bug` and `.fd-strip` only (var(--strip-w)), not a page gutter (DJ rejected that in 3.36.1/3.36.3).

## 3.66.9: switcher = your teams + where you came from; box score keeps your place
- `fdList` (strip and swipe): live football/basketball games with one of your teams (`isFav`), plus the game the page was opened from (`FD.from`, set in openFeed when coming from another page), which sorts first. Sports mix now. DJ: "swipe between my teams games + whatever game I went to the live feed from".
- Box score team switch redraws the page; it now restores the scroll (pane-r on the unfolded Duo, window elsewhere). DJ reported the jump to the top on the unfolded Duo.

## 3.66.10: jersey icons, timer above the newest play
- Basketball players show a tank-top jersey in the team color with their number (`hpJersey` in 146, inline SVG and styles); football keeps the circle (`fdJersey`). DJ asked for this for basketball only.
- The timer left the score bar (DJ): it's a small left-aligned "Last play 12s ago" line as the first child of `.fd-list`, restarting when a newer play's wallclock arrives.

## 3.67.3: basketball, every play is a box (DJ: "let's get creative")
- No more plain one-line rows. `hpRead` gives every play a kind: `score` (green), `turn` (red edge), `miss` (gray: misses, rebounds, jump balls, violations), `foul` (gray), `to` (red timeout, 🚨), `end` (centered, 🔔). Subs still left out.
- A rebound right after a miss, block or missed last free throw rides on that play's box (`rebOf`/`rebSkip`); ESPN's dead-ball team rebound between free throws is dropped.
- Player lines lead with what the play is about (`hpLine` k: `fg`/`fg3` "2-7 FG", `ft`, `reb`, `ast`, `foul`). They are the box score's game-so-far numbers, not the count at that moment, so the foul-trouble/fouled-out tag goes only on a player's latest foul (limit 6 NBA/WNBA, 5 college).
- Made shots add the assister's row; blocks add the shooter's.
- `hpFT`: college types free throws "MadeFreeThrow", so every free throw test goes through it (they were headlined "Two-pointer").
- Top card condensed (DJ): `.hp-two` two columns, win probability on one row.

## 3.68.1: the stat line matches the play (DJ)
- `hpLine` k per play: turnover `to` ("3 TO"), offensive foul `tofoul` ("3 TO, 2 fouls": it's both), steal `stl` plus the player who lost it (`to`), block `blk`, made shot `pts`/`3` ("13 pts, 5-8 FG"), technical `none` (not a personal foul in the NBA). Foul-trouble tags also go on an offensive-foul turnover when it's the player's latest foul.

## 3.68.4: the switcher is the slate's live games
- DJ changed 3.66.9's rule: `fdList` (strip and swipe) is now the live football/basketball games on the slate (`inLineup`), plus the game the page was opened from (`FD.from`), which sorts first; the rest by start time. Not favorite teams any more.

## 3.68.9: the timer counts from when a play appears
- ESPN's feed is 30 to 40 seconds behind the `wallclock` it stamps on plays, so the timer "reset" to ~40s. `fdAgo` now keeps `FD_AGO[gameId] = {key, t}`: when the newest play changes (play count + last id), `t` = the device's clock. Only the first look at a game uses ESPN's time. DJ expects 0 on every new play.

## 3.68.10: football, no player without a stat line
- `fdLine`: receiving counts with targets alone ("0 rec, 2 tgt", ESPN's TGTS); on a pass play the receiver's line adds targets. If the box score has nothing for the play's stat yet, a zero ("0 rec", "0 car"), never blank (DJ).
- Open: the floating Back/menu buttons (bottom right, 070-navigation, shared) cover the right-aligned tags of whichever card scrolls under them. Not changed here; it needs DJ's call since it's the app-wide dock.

## 3.69.0: the delay (DJ: "It's faster than the game on TV")
- Per game, on this phone: `localStorage["slate-feed-delay"] = {gameId: seconds}` (0 to 90 in fives, today's games only). DJ: remember it for the specific game; a game nobody set starts with none.
- How: `feedPoll` hands each summary to `fdTake`, which keeps arrivals in `FD.bufs[gameId]` (only when `fdSig` changed) and `fdRelease` puts the newest one old enough into `FD.sum` (what the page draws), with a timeout for the next one due. It never steps back: turning the delay up holds the page until the game catches up. `FD.last[gameId]` is what a delayed game returns to when you swipe back.
- Control: `fdDelayCtl` on the "Last play" line (`.fd-bar`), minus / value / plus, 44-point buttons.
- Delayed: everything from the summary (plays, score bar, timer, win probability, box score) and that game's chip in the strip. Not delayed: other chips, the top-rated pick (live scoreboard leader; its numbers are from the delayed box), other pages, notifications (worker/ios: would need DJ's OK and a design).
- Football headlines got more emojis (`fdTitleText`): 🎯 completion, ❌ incompletion, 🏃 run, 🦵 punt, 🦶 kickoff, ✅ extra point. None where nothing fits.

## 3.69.2: fold back up, Scoring filter (DJ, Nov 17)
- `fdMoreRow` (146) draws "Show earlier plays" and, once `FD.more > 0`, "Show fewer plays" (sets `FD.more = 0`, scrolls to `.fd-bar`). Both sports.
- Football only: `fdScoringBtn` in `.fd-bar` toggles `FD.scOnly` (reset when leaving the feed). On = only plays `fdRead` calls `score`, no 8-play cap, drives with none are skipped. Shown on finished games too. DJ: not for basketball; soccer and hockey have no live feed yet, give them the same button when they do.
- Delay control redone (DJ: + and − too fiddly, Off must be quick): `fdDelayCtl` is now a "Delay" button in `.fd-bar`; `fdDelayRow` draws the choices (`FD_DELAYS` = Off 15 30 45 60 90) under the bar when the button was tapped (`FD.dlOpen`) or a delay is on. Don't bring the stepper back.
- 3.69.3 (DJ: no way to hide the chips, and wants 5-second steps): the Delay pill now toggles `fdDelayRow` open and closed (`FD.dlOpen`), and the row is an Off button + a range slider (0 to 90, step 5) + the value. Closed with a delay on, an × beside the pill turns it off. The row stops touchstart/touchmove from bubbling so sliding doesn't swipe games. The 3.69.2 chips are gone.

## 3.69.4: the feed on finished games (DJ, Nov 17)
- `feedOk` is now live or over (it decides the button on the quick look and matchup page); `feedLive` is the old live-only test and still picks the strip's other games. `feedBtn` reads "Game feed" (`.feed-done`, not red) once the game is over.
- Nothing is saved: ESPN's summary keeps `plays`/`drives` after the game, and the page reads it back. Football opens with `FD.scOnly` on; basketball opens as usual (newest 12 = the final minutes).
- Open idea told to DJ: a "key plays" filter for basketball (lead changes, last two minutes). Not built.
- Made field goals show Slate's own goalposts drawing (`fdGoalposts`, inline SVG, `.fd-gp`), because no goalpost emoji exists and DJ didn't want the hockey net or the touchdown football. `fdTitleText` returns the private-use marker `\uE0F0` for it and `fdTitle` swaps in the drawing; always draw headlines with `fdTitle`.

## 3.70.0: filters, any live game (DJ, Nov 17)
- `FD.scope` = "slate", "all" or a league key. `openFeed` sets it when you enter the page: All games on a league tab = that league; All games on All/Live/My teams = "all"; anywhere else = "slate" if the game is on the slate, else its league.
- `fdFilters` draws the row above the switcher (`.fd-strip.fd-filt`, `cf-tab` buttons like All games' secondary filters): My slate, All live, each league with a live feed game. Picking one clears `FD.from` and opens that set's first game when the game on screen isn't in it.
- `fdList` = live games in the scope (`fdIn`) + the game on screen + `FD.from`. The swipe uses the same list.
- Football leaders card: `fdLeaders` reads `sum.leaders` (each team's passingYards / rushingYards / receivingYards leader and ESPN's `displayValue`). ESPN has no football rating, so nothing is ranked or picked by Slate. Sacks and tackles leaders exist in the same data but aren't shown.
- `fdJersey` is now a football jersey SVG (basketball keeps `hpJersey`).
- Halftime: `fdIsHT` + `fdHT` draw a red dot and "HT" in the score bar and the switcher chip, including "End of 2nd Quarter" and men's college "End of 1st Half".

## 3.70.1: Watch button, football team colors (DJ, Nov 17)
- `fdWatch` (145) draws the row under the score bar on live games: "On <channels>" and up to two `watchLink` buttons (same links as the cards and On TV).
- Football cards get `--fd-team` (left edge). `fdRead` returns `offTid`, plus `def` (sack, interception, fumble recovered by the defense, safety), `teamP` (the scorer on a return touchdown) or `noTeam` (penalty, kickoff).

## 3.72.1: colors readable on every theme (Nov 17)
- `fdTint` now ends with `hlInk` (150-game-row.js): the team color is pushed to 4.5:1 against the card on the current theme. Every edge and the win probability bar use it. Don't use `badgeColor` raw for anything that must be seen against the card.
- Jersey numbers use `fdNumInk` (black or white by contrast, not a brightness cutoff). The jersey fill stays the true team color.
- Watch moved (DJ, with a screenshot): `fdWatch` now returns a small "▶ ESPN" link that goes inside `.fd-mid` under the quarter (`.fd-mw`), and the 3.70.1 row under the score bar is gone. Don't bring the row back.
- Football scoring cards (`.fd-k-score` with `--fd-team`) take the team's color for headline, outline and tint in place of the accent. Same boxes in the quick look's Scoring (`fdPlayCard`).

## 3.73.1: stuck score banner (DJ, Nov 17)
- Cause: a touch whose target is removed from the page mid-touch (any non-poll `renderFeed`, e.g. from the app's `render()`) ends on the removed element only, so the document never saw `touchend`. `FD.touch` stayed true (poll redraws wait for it: stale clock) and the folded Duo pull-down (`pk`) kept its transform (gap above the banner, banner over the field).
- Fix: `touchend`/`touchcancel` are also listened for on the touched element (`fdLetGo`), each new touch runs `fdPeekEnd` first, and `FD.touch` older than 10 seconds (`FD.touchAt`, refreshed by touchmove) no longer blocks redraws. Keep all three.
- Down and distance now lives in the possession team's block (`.fd-poss` inside `.fd-tm.fd-has`), not in `.fd-mid`.
- `fdAb` maps the NFL's codes in ESPN play text (BLT, HST, CLV, ARZ) to the scoreboard's; `fdClean` runs it.
- Compact top (DJ, folded Duo: no plays visible without scrolling): the football Leaders card is closed by default behind a `Leaders` button in `.fd-bar` (`localStorage["slate-feed-leaders"]`), opens inside the list under the bar. The field card's heading shows only when there's no down (kickoff). Win probability is one row (`hp-wp1`). Don't add new always-open cards above the plays.
- 3.74.1 (DJ didn't like it beside the record): down and distance is a pill under the possession team's score (`.fd-scw` wraps the score and a `.fd-poss` slot on both sides so the scores stay level). Don't move it back under the clock or beside the record.
- 3.75.2 (DJ): clock and quarter share one line in `.fd-mid` (`.fd-ck`). The pill is now `.fd-sit`: its own centered line at the bottom of `.fd-bug` (grid-column 1 / -1), tinted in the possession team's color, reading "LAC 4th & 1 at BAL 17" (DJ: it must be obvious, with the down and the yard line). `.fd-scw` is gone.
- Scores in the score bar: `.trail` (dimmed) only when the game is over (DJ: a dimmed trailing score made a live game look finished).

## 3.77.2: headshots (DJ, Nov 17)
- `fdFace` wraps the jersey (`fdJerseyOnly` / `hpJerseyOnly`) and lays ESPN's headshot over it once it loads (`BX_HEAD` dirs, same URL as the box score). `FD_FACE[id]` remembers 1 = has a picture, 0 = none, so redraws don't flicker. `fdJersey` and `hpJersey` return the face, so the matchup page's Top performers get it too.

Also in 3.77.2 (DJ, Nov 17): the quarter comes before the clock in `.fd-ck` ("4th 9:51"), both feeds. The score bar grid is now 9 columns (spacer, team, score, spacer, clock, spacer, score, team, spacer) so each team's badge, record and score read as one group and the groups spread evenly. DJ found the old layout (badges at the edges, scores huddled in the middle) too compact on the open Duo. The situation pill stays on row 2.

3.77.4 (DJ, Nov 17): the game chips in `fdStrip` flip ESPN's "8:39 - 4th" to "4th 8:39" to match the score bar.

## 3.81.3: new plays stay in view (DJ, Nov 17)
`fdSettle` (145) runs after every redraw, both feeds. If the first play in `.fd-list` is the one under the score bar, the anchor is the list's top, so a new play appears where the last one was. If the reader is deeper (another play is the anchor), that play holds still and `.fd-newpill` ("↑ N new plays", counted in `FD.unseen`) hangs under the sticky score bar; tapping it scrolls the list top under the bar, and it clears when the reader gets back up. DJ's complaint was having to scroll up for each new play.
Also 3.81.3: no swipe-back from the feed (`fdSwipe` returns true at either end, so the shared swipe code in 280 never calls Back; done here because 280 was claimed by another thread). The "All live" tab reads "All".
Also 3.81.3: football timeouts (team and TV) are `.fd-play.fd-k-to` boxes built in the play loop, matching basketball. Two-minute warning and end-of-quarter lines stay as `.fd-note`.
Also 3.81.3: `fdList` no longer pins the on-screen game first once a filter was picked (`FD.from` null); that reshuffle was why swipe right kept hitting the front of the list. Score bar: `.fd-tm` wraps (record under the badge) when three-digit scores make the bar tight, checked down to 330pt.

## 3.87.0: soccer feed (DJ, Nov 17)
`147-live-feed-soccer.js`: `scFeed` draws the soccer page (dispatched from `renderFeed`), `scRead` turns one ESPN commentary entry into a box (kind, emoji, title, `key` for the Key events filter), `scIndex` is the roster by player name (commentary gives names only, no ids, so no headshots; jerseys with numbers instead).
- Data: `sum.commentary` (falls back to `sum.keyEvents` when a match has none; then there is no Key events button and no sentence under the title), `header.competitions[0].details` for the scorers card, `boxscore.teams[].statistics` for possession and the Stats card (open/closed in `localStorage["slate-feed-stats"]`).
- The running score in each box comes from ESPN's "Goal! A 1, B 0." text, counted by team when that isn't there.
- ESPN sends no xG and no big-chance mark, so neither is shown (DJ's rule: only stats a source provides).
- `feedHas` now includes soccer; a finished match opens on Key events (`fdQuietStart`); soccer polls every 8s.
- Open: the shootout kick-by-kick (`sum.shootout`) isn't drawn, only "Pens 4–5" in the score bar.

## 3.88.0: hockey feed (DJ, Nov 17)
`148-live-feed-hockey.js`: `hkFeed` (dispatched from `renderFeed`), `hkRead` (one ESPN play → a box), `hkIndex` (box score players by id, for headshots and the game line), `hkLeft` (ESPN's play clock counts up; shown as time left so it matches the score bar: 20-minute periods, 5-minute regular-season overtime).
- Data: `sum.plays` (goals with scorer and assisters and season totals, penalties with `type.penaltyMinutes`, shots, hits, giveaways, takeaways; `strength` marks power-play and shorthanded goals), `boxscore.teams[].statistics` for the shots bar and the Stats card. Reuses soccer's `sc-who`, `sc-stats` and `sc-play` styles and the `slate-feed-stats` setting.
- Faceoffs and stoppages are skipped. "Goals & penalties" is the filter (`FD.scOnly`); finished games open on it.
- ESPN files a blocked shot under the blocker's team, so that box is titled with the blocker.
- Open: no live "on the power play now" indicator (ESPN's summary has no clear field for it), no shootout attempt list beyond the plays ESPN sends.

3.91.4 (DJ, Nov 17): on the folded Duo, `#feed-body > .fd-field` gets the same right padding as the score bar (`--strip-w`), so the possession bar and the other top cards end left of the clock/Wi-Fi island. Only those cards move; the page itself keeps its width (DJ rejected a page gutter in 3.36.1).

3.91.5 (DJ, Nov 17): a fresh soccer event arrives as a bare sentence (no `play`: no type, team or participants) and ESPN fills it in a minute later. `scFill` reads the type, team and names out of the sentence so it gets its box at once; ids are by `sequence` so the box does not count as new again when the details arrive. The scorers card is redrawn from the events when they hold more goals than `details` does (details lag too).

3.93.4 (DJ, Nov 17): unfolded Duo, feed in the right pane. A pane never gets `side-col` or `--strip-w` (only the host page does), so `fdIsland()` in 145 reads the host's `--strip-w` when this pane's iframe reaches the right edge of the screen, and sets class `fd-isl` and `--fd-isl` on `#view-feed`. The same three things as folded get the padding (score bar, row of games, cards right under the bar). Kept in the feed's own files so the shared pane files are untouched.

3.94.1 (DJ, Nov 17): the 3.93.4 spacing stuck when the feed was moved to the left side, because the side was only checked when the feed was drawn. Now `fdIsland()` only copies the island width, and the CSS applies it under `html.pn-right` (the class the host puts on the right pane's page), so it follows a swap at once with no redraw.

3.95.2 (DJ, Nov 17): swipe between games from anywhere. The swipe code (280-ios-bridge.js, touchstart) refused any touch that started in a box score (`.bx`, `.bxp`, `.bx-pl`), which on a basketball feed is most of the lower page. In feed mode that refusal is skipped; a table that scrolls sideways is still the `scroller`, so it scrolls first and the swipe only counts when it did not move. Still not swipe zones: the outer 24 points at each screen edge (iOS's own edge gestures) and the delay slider.

3.97.1 (DJ, Nov 17): the "Last play" timer counts the delay. `fdTake` notes when each newest-play key first reached the page (`FD.keyAt[gameId][key]`), and `fdAgo` starts the timer from that moment when the play is finally shown, so a play released after a 30s delay reads "30s ago". DJ's words were "when I have the delay on, it should be reflected in the last play timer"; I read that as the timer including the delay (before, it restarted from 0 when the delayed play appeared).

3.98.0 (DJ, Nov 17): the loose gray lines between plays (`p.fd-note`) are now boxes. `fdNoteRead(text)` in 145 turns ESPN's sentence into an emoji, a short title, a sub line and a tone (go / stop / clock / end); `fdNoteCard` draws it as `.fd-play.fd-k-note` with the minute and score on top where the sport has them. Used by football (145), soccer (147) and hockey (148); basketball already boxed its period ends (`fd-k-end`) and timeouts. Only wording changes: nothing is added that ESPN's sentence doesn't say. An unknown sentence falls through to a 📣 box. To add a new kind, add one regex line to `fdNoteRead`.

3.98.1 (DJ, Nov 17): the row of games (`fdStrip`). The chosen chip used to snap flush to the left edge (scroll-snap ignored the row's padding, so its border was cut off) and the game before it scrolled out of sight. Snapping is off. When the chosen game changes (`FD.stripOn`), the row scrolls so the game before it sits whole at the left padding with the chosen game after it; when the two don't fit, the chosen game sits at the right (with a 44px peek of the next game where no island covers that corner) so most of the previous one shows. Between updates the row keeps its place.

3.100.2 (DJ, Nov 17): "Remove the all filter option". The All tab is gone from the feed's filter row (`fdFilters`): My slate plus one tab per league with a live game. The tab choice is not saved (`FD.scope`, in memory); a feed opened from All games' ALL tab uses My slate if the game is on the slate, else its league. `fdIn` still understands "all" but nothing sets it.

3.100.10 (DJ, Nov 17): a basketball steal box takes the stealer's team (color and the label on the top line). ESPN's `pl.team` on a steal is the team that turned it over; `hpFeed` now uses `rd.P.tid` when `rd.k === "stl"`. Blocks follow the same rule since 3.101.1 (DJ said yes): the blocker's team, when ESPN names the blocker.

3.111.0 (DJ, Nov 18, competitor review recommendation 12): baseball, in `149-live-feed-baseball.js` (`bbFeed`, dispatched from `renderFeed`; `feedHas` and `fdQuietStart` now include baseball).
- ESPN's MLB summary: `plays[]` is one flat list. Per at-bat: "Start Batter/Pitcher", one play per pitch (`atBatPitchNumber`, `pitchType.text`, `pitchVelocity`, `pitchCount` before the pitch and `resultCount` after), then a "Play Result" whose `alternativeType` is the outcome and whose `text` is the sentence, then "End Batter/Pitcher". A "Play Result" not followed by "End Batter/Pitcher" is an event (stolen base, "X relieved Y", "X hit for Y"). Every play carries `outs`, `onFirst/onSecond/onThird`, `period.type` (Top/Bottom/Mid/End) and the score. Participants are ids only; names and lines come from `boxscore.players` (batting and pitching groups, by `keys`). The line score is `header.competitions[0].competitors[].linescores` plus `hits` and `errors`; pitchers of record are `status.featuredAthletes`.
- The "now batting" card reads only the newest play (count, outs, runners, batter, pitcher). No `situation` object is assumed, because a finished game has none to check against.
- Built and checked against MIL at TB, Oct 28, 2026 (event 401908046), plus a copy cut off mid-inning with its status set to in progress to see the live card. NOT yet seen on a real live game: check on the first spring training game (late Feb 2027). Things to look at then: the count right after strike three or ball four, the "at bat" box while pitches come in, extra innings (the line score shows the last nine innings), a home run's wording, and the delay.
- The box score under the plays is the app's normal baseball box score (`feedBox`); it could not be exercised in the test because Slate has no MLB games saved for 2026.

## 3.141.3: games after midnight Eastern (DJ: "Clemson live feed not loading")
- Clemson vs Colorado State (Maui, 11:30 PM CT = 12:30 AM ET) stayed on "Loading the play-by-play". ESPN files late games under the evening
  before (it was on the Nov 25 scoreboard), but `bxFindEvent` (110-box-score.js) only looked at the Eastern date of the start (Nov 26).
- Fix: `bxDayEvents` fetches one league-day list; `bxFindEvent` tries the start's Eastern date, then the day before (or the day after for a
  start after noon ET). `sbOdds` reads both lists; the live score poller (040-live.js) also asks the day before for games before 6 AM ET (`etHour`).

## 3.146.0: Leaders and Big plays for every sport (DJ: "add equivalents for all sports" of football's Scoring and Leaders)
- Leaders button on every sport (`fdLdHook` + `fdLeaders` in 145, spec `FD_LD`): ESPN's own `sum.leaders` for football (pass/rush/rec),
  basketball (pts/reb/ast; points add ESPN's FG line), hockey (goals/assists/points), soccer (shots, accurate passes, defensive actions, saves; home team first).
  Baseball has no ESPN leaders: each team's pitcher in the game (its starter once final) and best batter by the box score (hits, then RBIs, then HRs).
  One open/closed setting on this phone for every sport (`slate-feed-leaders`). The button sits just before Delay; the card opens under the line (after Stats).
- Basketball Big plays (146, uses `FD.scOnly`): only plays with a tag (lead change, tie, run, and-one, buzzer-beater, clutch, win-prob swing) plus made threes and dunks.
  Hockey (Goals & penalties), soccer (Key events) and baseball (Scoring) already had their filter.
- `.fd-bar` wraps (040-components.css) so up to four buttons plus "Last play" fit the folded Duo.
- Open: golf and F1 have no Live feed, so nothing to add there. Baseball checked against a September game's data only (no MLB games in November).

## 3.147.1: basketball Big plays tightened, Leaders show full lines (DJ: "big plays has too many plays"; "leaders should show all stats")
- Big plays = `hpTags(...).big` only: a lead change, tie, or go-ahead basket in the last 5 minutes of regulation or in OT; the basket that first makes a run 10-0;
  buzzer-beaters; ESPN win-probability swings of 15%+. Routine threes, dunks, and-ones and early lead changes are out (a close game had 8, a blowout 1).
- Basketball Leaders rows show pts, reb, ast from the box score for every leader (`hix` in `fdLeaders`).

## 3.159.0: play cards with more flair (DJ: "more creativity and flair to live plays ... more than the basic sentence"; he picked basketball first)
- Basketball (`hpStory` in 146, all counted from ESPN's plays): a banner (`fdBanner` in 145, `.fd-ban`) in the team's color on the Big plays moments
  (late go-ahead or tie, 10-0 run, buzzer-beater, 15%+ swing) and when a player reaches 30/40/50 points; the shooter's last five shots as dots
  (`hpDots`, at the end of the shooter's row); one story line (`.fd-story`): scoring drought ended (3+ minutes), a player scoring the team's last 8+,
  20 points, 3rd+ three, 4+ makes or misses in a row, 3rd+ block or steal, every 5th team turnover from 10, first double-digit lead, lead hits 20,
  back within single digits, one-possession game (last 5 minutes only). Tags the banner already says are dropped from that card.
- Football is built and switched off: `FD_FLAIR_FOOT = false` in 145 (`fdStory`, `fdTracer`: banner on scores, turnovers and 20+ yard gains; the play
  traced on a thin field; drive, score and player lines). Turn it on once DJ likes basketball's; it was checked on data only, never on screen.
- Not seen on the unfolded Duo: shots.py couldn't reach a finished game there (16-game cap). The feed pane there is phone width, same cards.
- Motion: the banner wipes in and the newest dot pops, only on `.fd-new`, off with Reduce Motion.
- 3.161.1 (DJ: the score was repeated): a banner whose number is the score leaves the score off the card's top line.
- 3.161.1 (DJ): basketball's "Top rated so far" card removed (Leaders button covers it); win probability sits alone in a slim card (`.hp-wponly`). Football, hockey, soccer and baseball never had a top-players card.
- 3.161.1 (DJ: "the dots are confusing"): shot dots removed. Instead: `.hp-plus` points stamp on made baskets (+1/+2/+3, a trip to the line adds up), streak tags from hpStory (`st.tag`: Heating up at 3 straight makes, On fire at 4+, Ice cold at 4+ straight misses), and context lines: Second-chance points (basket within 12s of the team's offensive rebound), Points off the turnover (within 8s), Answers right back (within 10s of the other team's basket).
- 3.161.2 (DJ: "I don't like the +2 and +3"): the `.hp-plus` points stamp removed. Don't bring it back. What stays: banners, streak tags, story lines.

## 3.162.0: Box score button replaces Leaders; highlights in the box score (DJ, Nov 26)
- DJ: "I want box score to be a button, rather than show beneath the live feed", "Box score should replace leaders". `fdLdHook(list, g, sum)` in 145 now draws
  a "Box score" button (`.fd-bxb`, open state in `slate-feed-box`, default closed) and puts `feedBox` inside `.fd-list` under the bar. Nothing is appended under the plays.
  `fdLeaders`/`FD_LD` were removed in 3.293.1 (unused).
- DJ: "highlighting specific players or stats to catch the users eye". `fdBoxShine` (145) decorates the feed's box score only (the quick look and matchup box
  scores are untouched): `.bx-hi` on the team's best number per column (ties of 3+ and "more isn't better" columns in `FD_BX_SKIP` are skipped), `.bx-star` row +
  `.bx-chip` for a basketball double/triple-double, else the player with the most team highs ("Team high: 24 PTS").
- Seen on screen for basketball only (folded Duo); football, hockey, soccer and baseball had no games on at the time.
- The unfolded Duo's wide feed layout in 097-panes.css keys on `#feed-body > .fd-box`, which no longer exists: told the panes thread.

## 3.162.2: filter pill clear of the Dynamic Island, box score scrolls sideways
- DJ: "Make the gray pill filter bar fit without going behind the Dynamic Island". The filter bar became a glass pill in 100-glass.css, which sets its padding
  and margin with `!important`, so the older `padding-right` island rules (040-components.css, `.fd-strip`) stopped working for it. Fix: `margin-right` with
  `!important` on `.fd-strip.fd-filt`, `--strip-w` on the folded Duo and `--fd-isl` in the unfolded right pane (end of 040-components.css). Buttons wrap inside.
- DJ: "I can't scroll on box score, it wants to swipe between games". The Nov 17 rule (a swipe anywhere on the feed changes games, a wide table scrolls first)
  didn't hold on the phone: the swipe locked before the table had moved. Now a touch that starts inside `.fd-box` never starts a game swipe
  (280-ios-bridge.js, touchstart). Swipes on the plays, score bug and bar are unchanged. Checked with synthetic touches, not on a real phone.

## 3.162.3: streak tags name the player
- DJ: "Ice cold 5 straight misses, idk if that's team or player". Streaks are always the shooter's own shots (free throws not counted), so the tag is now
  "<Last name>: N straight makes" (3+, flame) or "<Last name>: N straight misses" (4+, ice). The words "Heating up", "On fire" and "Ice cold" are gone.

## 3.165.0: box score highlights app-wide, football play cards on
- DJ: "Implement the new box score design and such app wide. Everything we've edited today should be app wide". `fdBoxShine` now runs at the end of
  `bxPlayers` (110) for every game box score (quick look, matchup, finished games, feed), not season stats. Styles are scoped to `.bx-pl`, not `.fd-box`.
- DJ picked "Every sport" for the play cards: `FD_FLAIR_FOOT = true` (banner, field tracer, drive and player lines). Seen on screen on CHI@DET, folded
  Duo and iPhone: banner and tracer showed, no story line had come up yet. OPEN: hockey, soccer and baseball play cards are not built yet (next release).

## 3.167.0: play cards for hockey, soccer and baseball
- DJ picked "Every sport". Each sport has a story pass over its plays in order (`hkStory` 148, `scStory` 147, `bbStory` 149) returning
  `{ ban, lines }` per play id, and `fdFlair(card, g, st)` (145) adds the banner and the first line to the sport's own card. The header score is
  dropped when the banner shows it. Banner score order follows each sport's header (soccer home first, the others away first).
- Kept out on purpose (DJ's earlier rejections): no dots, no points stamps, no repeated score, streak or count lines always name whose it is.
  No "down to 10 men" line: a red card can go to someone not on the pitch, so it would be a guess.
- Checked: soccer on screen on a live Europa League match (folded Duo). Hockey and baseball on data only (node run of the story pass on
  finished NHL games and a World Series game): no games were on. OPEN: look at both on screen at the next live game.

## 3.169.0: football Drives button
- DJ: "Football should have a 'drive result' during live game so I can see the result of all past team drives quickly". `fdDrvHook` (145) adds a
  Drives button to the bar (Scoring, Drives, Box score, Delay) and, when open (`slate-feed-drives`), a card listing every drive from ESPN's `drives`,
  newest first: team, start quarter/clock/spot, `description`, `displayResult`. Drives and Box score close each other. Styled inline with existing
  classes because 040-components.css was claimed by another thread. Seen on screen on CHI@DET (folded Duo, iPhone).

## 3.170.1: football play wording fixes (wrong names)
- DJ: "intended for Goff" and "Gibbs left tackle" "don't seem right". Causes and fixes in 145: `fdPre` strips the NFL's pre-play notes ("X reported in
  as eligible.", "X in at QB.") and `fdRev` keeps only the final play after a replay reversal; passer/target are read from "X pass ... to Y" itself;
  an interception's second player is the one after "INTERCEPTED by" (it used to be the intended receiver: wrong name on every pick);
  run directions are worded as runs; "1 yd" singular; kneel, spike and onside kick get their own titles; "St. Brown" survives the sentence split.
- Checked by running `fdRead`/`fdLines` over every play of four real games (515 plays) and reading the odd ones.

## 3.170.2: tighter box score rows
- DJ: "Too much unused space here" (football box score, upright unfolded Duo). `bxRows` (110) marks a group whose columns total 215px or less as
  `.bxp-few`; `.bx-pl` is a size container and the CSS at the end of 040-components.css lays those groups out by the box score's own width:
  one line per player under 440px, two players per row from 440px, two per row on one line from 640px (640px+ not seen on screen).
  The standout chip is hidden in few-column groups under 640px (the tinted row and lit numbers stay). Basketball-width groups unchanged.
- Not done: both teams side by side. The team tabs stay.

## 3.171.1: end-zone logos
- DJ: "use team logos in end zones". `fdEzLogo` (145) puts the ESPN logo in the end zones of the top field (`.fd-ez`) and each play's thin field
  (`.fd-tr-ez`), on a darkened end zone with a team-color edge. Falls back to the old color and letters if the logo is unknown or fails to load.

## 3.172.0: football fun lines ("sayings")
- DJ: "spruce them up with fun sayings and some flare ... a few seconds after the current play comes through"; chose built-in sayings on a card,
  then "do a lot and make them fun but accurate". `FD_SAY` (145) holds 192 lines in 20 categories; the category is worked out in `fdStory` from the
  play's type, down, distance and yards (`st.say`), `fdSayPick` fills in names/numbers and walks each list from a per-game start so lines don't repeat.
  `fdSayEl` shows the line 3 seconds after a play first appears as new (space reserved, fades in). No Claude, no cost.
- Accuracy rules to keep when adding lines: a line may only claim what its category guarantees (no "untouched", "wide open", "held the ball").
  No running counts in the line (4th-down and three-and-out counts were dropped because the classifier doesn't see every attempt).
- Football only so far. DJ: "Start with football, then we'll move to other sports". Wait for his word before adding other sports.
- Checked on screen on CHI@DET and by running a full finished game (39 of 187 plays got a line) through the pass and reading every line.

## 3.177.0 (Nov 26): frozen stat lines, shorter football cards, yard lines
- DJ: "I don't think I want player stats to continue to update on past live feed plays". He chose freeze. `FZ` / `fdFzStart` / `fdFzMark` /
  `fdFzLine` / `fdFzEnd` in `145-live-feed.js`, used by all five sports. Each render marks every play newest first (before any Scoring / Big
  plays filter), so the first play seen for a player is his newest: that card shows the live line and saves it; older cards show what was saved
  (`localStorage` `slate-fd-fz-<game id>`, last 4 games kept). No saved line = no line. Nothing is computed: it is ESPN's box line as read then.
  A basketball rebound shown on the miss's card is keyed by the rebound's own play id. Baseball keys batter and pitcher lines apart.
- Known limit: plays from before the feed was first opened on that phone (and all but each player's last play of a finished game) show no line.
  ESPN's box can lag a play by a few seconds; the line keeps refreshing until the player's next play, so it settles on the right numbers.
- Football cards shorter (DJ: flair "creates too many lines of text"): story and saying share one line (`span.fd-say`), player rows wrap side
  by side in `.fd-pls`, "Caps a N-play drive" is off (the drive header says it), tighter banner and margins (end of `040-components.css`).
- Top field yard lines are now real marks placed with the same sum as the ball and the numbers (the striped background had a 7% period where
  the numbers use 8.4%).
- The scoring list on the matchup page (`fdScoringList`) is not frozen; it still shows current lines.

## 3.177.1 (Nov 26): fun sayings off
- DJ: "Remove the flare lines completely". Read as the fun sayings (`FD_SAY`). `FD_SAY_ON = false` in `145-live-feed.js` drops them at render;
  the lines, the picker and `fdSayEl` stay so they can come back. Banners, tags and the facts line (`fd-story`) are unchanged.
  Do not add sayings to other sports. If DJ meant the facts line too, that is `sty.lines` in the same render line.

## 3.182.2 (Nov 27): rankings on the feed
- DJ: "Don't have team rankings/seeds on live feeds". `fdRk` / `fdRkAdd` in `145-live-feed.js`: `g.awayRank` / `g.homeRank` (ESPN's top 25, set by
  the score jobs) as `em.fd-rk` inside the record label on every sport's score bar and before the letters on the switcher chips.
- Open: seeds. The game data has no seed field yet (no tournaments in November). When brackets start, the score jobs need to carry ESPN's seed
  and `fdRk` can read it. The focus view hides the record label (`.fd-tm > b`), so the ranking is hidden there too; that view's thread owns it.

## 3.182.3 (Nov 27): ranking tag on the logo
- DJ on 3.182.2: "It doesn't look good here for Texas. Need it to be smaller and bottom corner of the logo", then "or just on the outside of the
  logo away from the team record". Both: `fdRkAdd` wraps the score bar badge in `span.fd-lg` and hangs `em.fd-rk` on its outside bottom corner
  (left for the left team, right for the right team). Because it rides on the logo, the focus view shows it too. Do not put it back beside the record.

## 3.196.0 (built Nov 28 as 3.183.0, shipped Nov 30 once GitHub pushes worked again): Slate's own play wording (college), touchdown type fix
- DJ: "Touchdown shouldn't get stopped on 3rd tag", the play text "is confusing to follow", and "okay to show exactly what espn says so that the
  updates come as quickly as possible, but then they should be edited and made slate specific being creative informative and fun".
- `fdNorm` (called at the top of `fdTags`): a play with `scoringType.name === "touchdown"` whose type lacks "Touchdown" gets its type corrected
  in place (Pass Reception to Passing Touchdown, Rush to Rushing Touchdown). ESPN files it late; that caused the wrong tag and headline.
- `fdWords(pl, FD_SPOTS)`: one sentence built from the college text format ("#13 A.Simmons pass complete short left to #0 N.Montgomery caught at
  OKLA09, for 13 yards to the OKLA00 TOUCHDOWN ..."). Returns "" for anything it can't read fully (PENALTY, fumble, muffed, blocked, kneel, the
  finalized "Cam Coleman 3 Yd pass from ..." form) and the card keeps `fdLines`. Verb variety is picked by play id, so it never changes on redraw.
  Only verbs that claim nothing extra ("finds", "hits", "breaks loose" at 15+ yards). `fdSpotMap` learns ESPN's field tokens (OKLA, MIZZOU) to the
  score abbreviations by matching "to the TOKNN" with `end.possessionText`; an unknown token just drops the spot.
- In `fdPlayCard` a new play shows ESPN's line, then swaps to the sentence after 3 seconds (`FD_WD_AT`). Older plays show the sentence at once.
- Checked on 797 plays from 8 games (683 got a sentence; the rest are flags, fumbles and kneels). Open: the NFL text format is not covered yet,
  and the fun sayings stay off (3.177.1).
- Button row (DJ, Nov 28: "These buttons don't fit here with delay moving to the next line", hockey, 4 buttons): `.fd-bar .fd-ago` is now
  `flex: 1 1 52px` and may wrap to two lines, so it yields before a button wraps; gap 5px, button padding 9px (end of `040-components.css`).
  Hockey's filter label is "Key events" (aria-label keeps "Goals and penalties only"). One row measured at 358px (iPhone) and 434px (folded).

## 3.197.0 (Nov 30): NFL plays in Slate's words
- DJ: "YEs nfl plays should get same treatement". `fdWordsNfl(pl)` in `145-live-feed.js`; `fdWords` hands it any text without the college "#13 "
  numbers. It reads `fdClean(pl.text)` (so BLT/HST/ARZ are already BAL/HOU/ARI; WAS becomes WSH here), strips Center-/Holder-, and returns ""
  on PENALTY, FUMBLES, MUFFS, BLOCKED, TWO-POINT, REVERSED, Aborted, onside, kneels, spiked, safety. "First down" comes from ESPN's own
  start/end down and team, since the NFL sentence doesn't say it. "(X)" after an incompletion is the defender, "[X]" is the pass rusher.
- The 3-second wait before the swap now applies only to plays whose `wallclock` is under two minutes old (plays uncovered by a filter or
  Show more used to all flip together 3 seconds later).
- Checked on 8 games from Nov 29 (1,089 of 1,235 plays got a sentence; the rest are flags, fumbles, kneels) and on screen on BAL at HOU.
  Not yet seen during a live NFL game.

## 3.207.2 (Dec 2): soccer's button says Lineup
- DJ: "in soccer live feed, I don't think box score makes sense, it should say lineup instead". The button in `fdLdHook` and the heading in
  `feedBox` read "Lineup" when `BX_SPORT[g.league] === "soccer"`. Same box, same `slate-feed-box` setting; other sports keep "Box score".

## 3.221.0 (Dec 9): unfolded Duo sideways, plays left and box score right
- DJ: "Create a new layout for the live feed for horizontal unfolded duo". Three concepts were shown (A score rail on the left, B plays left and
  box score right, C two columns of plays; mockups in project files `live-feed-landscape/`). DJ picked **B**.
- `fdWide()` (in-pane, `pn-full`, not `fd-cmp`, at least 640 wide and wider than tall) and `fdSplit(body)` in `145-live-feed.js`, called first in
  `fdSettle`, so every sport gets it and the reader's place is restored after the split. It moves `.fd-bug` + the game chips into a sticky
  `div.fd-top`, lifts `.fd-bar`/`.fd-dlrow` out of `.fd-list` to run across, and wraps `.fd-list` and a `div.fd-side` (`.fd-box`, `.fd-drv`,
  `.sc-stats`, `.fd-ld`) in `div.fd-split`. `fdBoxOpen()` is always true there and the Box score button (`.fd-bxb`) is hidden. Turning the phone,
  the layout button or Focus view redraws when the layout no longer fits (resize + class observer).
- Styles: `097-panes.css` under `html.in-pane.pn-full` (the agreed home for wide rules). The side is sticky below the top row (`--fd-toph`) and
  scrolls by itself when taller than the screen.
- To shoot it: `shots.py feed:<team> --sizes open --eval` with `/mnt/project-files/live-feed-landscape/openB.js` (flips to full screen, then opens
  the feed in that page; with `--yesterday` it opens yesterday's game). `--yesterday` now also moves All games back a day for `feed:`/`game:`.
- Open: not yet seen on a live football game (the field runs across the page) or on DJ's phone.
- 3.221.5 (Dec 10, live check on MIN at NE): win probability, the field (ball, line to gain, red zone) and the sticky score row were right on a live
  NFL game. Fix: Drives landed under the box score in the side; `fdSplit` now puts `.fd-drv` / `.sc-stats` above `.fd-box`. For a today game in
  shots.py use `openB.js` without its `day-prev` click.
- 3.221.6 (same check, 3rd quarter): the `.fd-chip.on` in `.fd-top` repeated the score bar with the scoreboard's lagging clock; hidden in
  `097-panes.css`, and the strip goes away (bar spans the row) when no other chip is left. Field, win probability and Scoring filter were right.

## 3.232.5 (Dec 12): Box score open = box score first
- DJ (folded Duo): "When I hit box score from this view, I want to see basically the whole box score without having to scroll very far."
- `fdBxMode` in `145-live-feed.js` puts `fd-bxon` on `#view-feed` while the box score is open in the one-column feed (not the unfolded sideways
  split; `fdLdHook` clears it first on every draw). Styles in `src/styles/121-feed-box-compact.css`: score bar slim (22px scores, no records),
  win probability / top players / football field cards hidden, thinner box card, 44-point team switch, totals without the repeated logo and
  name, 32px faces and 5px row padding. Folded Duo: first player row moved from ~525 to ~415 px; about 5 starters show instead of 2.
- Kept on purpose: the league tabs and game chips (switching games still works with the box open) and the pinned score bar.
- 3.232.6 (DJ: "I don't want box score button to change anything on page above it when pressed"): the score bar, records and win
  probability are no longer touched in box score mode; `fd-bxon` only tightens the box itself. Don't slim the top for the box score again.
- 3.232.6 focus view (DJ: "too pushed to the left"): the slim score bar is centered (`108-feed-compact.css`); on the folded Duo with the new
  app clock (`own-clk`) the Last play row spreads out with "Last play" on one line and stops 56px short of the clock (`118-duo-clock.css`).

## 3.238.0 (Dec 13): box score column headers (every box score)
- DJ: "Box scores should have column headers for the stats rather than showing pts or ast under every players stats".
- `bxRows` in `110-box-score.js` adds a `.bxp-hd` row (hidden face placeholder + label cells at the same widths) at the top of each group and of
  Starters/Bench; few-column groups get a second one (`.bxp-hd2`) shown only in their two-players-per-row layout. Player cells keep their `<i>`
  label (fdBoxShine reads it; header rows have no numbers, so they never get a highlight), hidden by `src/styles/122-box-headers.css`.
- The team totals card (`bxt`) keeps its labels under each number: it is one row, not a table.
- 3.243.1: DJ disliked the 3.238.0 look ("Player names within the columns really mess it up") and sent ESPN's box score as the model. Now a
  table (`122-box-headers.css`): pinned 138px name column "D. Bane #3" (`num` = ESPN jersey, added in `090-box-data.js`) with a divider,
  one line per player, stripes, no faces (the name is the player-page tap), STARTERS/BENCH in the header row's name cell (`hdRow(two, label)`).
  No "Team high" chip, row tint or follow star in the table; lit numbers stay. Mockups A/B/C in project files `box-layout/`.

3.270.2 (DJ, Dec 19: "This Boise State touchdown play doesn't say what happened with the extra point"): the try after a touchdown. College text writes a two-point try as "#14 M.Cutforth pass attempt failed", which the play sentence (`fdWords` `pat()`) didn't read, so the card stopped at the touchdown. `pat()` now reads kicks (good, missed, blocked) and college two-point passes and runs; when the wording is new it falls back to ESPN's `pointAfterAttempt` on the play (`fdPatEspn`: text "Extra Point Good" / "Two Point Pass", value = points scored, 0 = failed). NFL two-point plays still show ESPN's lines ("2-pt good: Herbert to Njoku" from `fdLines`), since `fdWordsNfl` skips TWO-POINT plays. Also "An 18-yard touchdown" (was "A 18").

## 3.271.0 to 3.279.0 (Dec 19–20, 2026): nine extras (DJ: "implement everything, including the extras")
DJ picked all nine ideas from the Live feed ideas page (https://claude.ai/artifact/C3Z1K78uo9wp7qc9FXWNYM, source in project files
`live-feed-ideas/`). All live in `src/app/153-feed-extras.js` (`fxDecorate(body, g)`, called first in `fdSettle`, like Explain this call) and
`src/styles/134-feed-extras.css`. They decorate the DOM each sport already draws, so the sport files are untouched except two hooks in 145.
- 3.271.0 Since you left (`fxSince`): `slate-feed-left` = {gameId: {pid of the newest card, score, time}}, saved on every redraw (not while a
  filter, player mode or step-through hides plays). A redraw more than 30 s after the last one for that game is a new visit: the saved mark
  becomes `FX.snap`, a pill counts the cards above it and the points since, and a "You left here" line goes before that card.
- 3.272.0 Quarter recaps (`fxRecaps`): any card whose ESPN play is End Period / End of Half / End of Regulation gets who won that period and
  three counts from that period's plays (basketball top scorer by scoreValue, FG from shootingPlay minus free throws, lead changes; football
  isTurnover, scoring plays; hockey Shot+Goal types, Penalty types). Soccer and baseball have none. `fdNoteRead` now reads the NFL's "END QUARTER 3".
- 3.273.0 Win chance line (`fxWinLine`): the `.fd-wp` bar is a toggle (`slate-feed-wpline`); the line is the away team's chance from
  `sum.winprobability` (live games only, since the bar only shows live). Football scores are dots (`sum.scoringPlays`); biggest swing named.
- 3.274.0 Big-moment takeover (`fxTakeover`): only the list's first card, only when it is `.fd-new.fd-moment`, only on a warm visit while live,
  once per play, not after leaving step-through (`FX.noTake`), never with Reduce Motion. Pointer-events none.
- 3.275.0 Player mode (`fxPlayer`): every `.fd-pl` row is a button; `FX.pl` hides other cards (`.fx-hide`) and raises `FD.more` to 30
  batches (put back on close or a new visit). Bar shows the newest row's face and frozen line.
- 3.276.0 Step-through (`fxCut`, `fxStepUi`): renderFeed draws from ESPN's summary cut to the first n plays (drives or plays, win probability,
  header score and status; hockey/baseball team stats emptied). `.fx-stepping` hides chips, box score, stat lines, timer, watch link,
  Explain. `slate-feed-step` keeps n per game. Entry: "Step through" in the bar (finished games only; "From the start" in the live Delay row was removed in 4.44.0).
  Not soccer (commentary isn't a clean play list). Controls are fixed on document.body; `fxLeave` (called when leaving the page) removes them.
  4.0.9: `renderTop` calls `fxLeave` on every other page. It used to rely on renderFeed noticing you had left, but `render()` skips hidden pages
  (3.95.1), so the buttons stayed on the slate. Anything new the feed puts on document.body goes in `fxLeave`.
- 3.277.0 Your bet, live (`fxBet`): `mybFor(g)` rows under the score bar; spread/ml/total from the feed's own (possibly delayed) score.
- 3.278.0 Close-game nudge (`fxNudge`): slate games' `LIVE` period/clock/score on each redraw; thresholds in `fxTight`; one pill, 8 s, 10 min
  per game; `slate-feed-nudge=off` ("Stop these"). Not in Focus view (`html.fd-cmp`) or step-through.
- **4.0.10 (DJ, Dec 29, on a card): reactions go to accepted friends (`friendsOf`, worker/friends.js), no family list; on when `CW.friends` (172-cowatch.js). `family` in the server's answer now means has any friends.**
- 3.279.0 Family reactions (history, see the line above; `fxReacts`; tap the emojis on a top line to see names, `FX.rxOpen`, `worker/reacts.js`, POST /api/react): hold a play 0.5 s for 🔥 😱 😂 👏. Stored in
  `reacts/<date>/<game>` {r: {"pid|uid": emoji}} (worker-only, not public). Family = cowatch's `circle` (tester and self-signups get
  `family:false` and nothing shows). Read on open, then at most every 30 s on redraws. Checked with a faked /api/react answer, since
  the test account isn't family: look at it with DJ's or Drew's account at the next live game.
- 3.279.1 (DJ): Since you left pill fades after 7 s (`S.shown`); flag tags and penalty headlines use `fdPenShort` (short plain penalty names, "Flag: " dropped in `fdTagText`); Focus view bar on the folded Duo no longer stops 56px short (118-duo-clock.css).
- 3.279.2 (DJ: "sort of glitching"): the Since you left pill was rebuilt inside the list on every redraw, so its pop re-ran and the plays jumped when it left. It now lives in the sticky `.fd-bug` (absolute, under the score bar), pops once (`S.popped` / `fx-still`), and one `S.timer` fades it at 7 s.
- 3.279.3 (DJ, folded Duo): Focus view score bar is 50 tall with a 30px score and 19px clock (108-feed-compact.css; the pinned row under it moved down to match), and that row (goal scorers, the field) stops 68 points short of the right edge so the camera punch-out never covers the goal time (118-duo-clock.css).
- 3.279.5 (DJ: "difficult to scroll on the row of live games"): a touch that starts on the live games row or the league row above it (`.fd-strip`, both rows) never swipes to another game (280-ios-bridge.js, like the box score since 3.162.2). Swipes anywhere else still change games.
- 3.279.6 (DJ: "include the players involved in the play ... plus other info ... show the full screen for slightly longer"): the big-moment takeover also shows the card's clock and down line, its play sentence (up to 4 lines) and up to 3 players with jersey/photo and their line as the card has them (`.fx-take-i`, smaller headline via `.fx-take-rich`). Time on screen: 1.7 s plus 0.5 s for the sentence and 0.5 s per player row (1 s for 2+), max 3.2 s.
- 3.279.7 (DJ: "Rework the quarter recap. Doesn't include valuable information or formatting"): the recap under each period-end card is a two-team table (logos, better side lit) counted from that period's ESPN plays. Football: total, rushing, passing yards, 3rd down, turnovers + scoring drives (ESPN drive result and description). Basketball: FG, 3PT, FT, rebounds, turnovers + each team's top scorer and a best run of 8+. Hockey: shots on goal, hits, faceoffs won, penalty minutes + goals with time left (hkLeft). Lead changes only when there were any. Hockey's "Period End" card got no recap before (regex fixed).
- 3.280.0 Team-color mood (DJ picked it from round 2 ideas, Dec 19): `fxMood` tints the score bar (`.fd-bug` inline background-image, over its own background) from the leading team's side, alpha 0.08 to 0.32 by lead size (scale per sport: hoops 20, football 21, hockey 3, soccer 3, baseball 6) and game progress; at least 0.2 in a close late game (`fxTight`); tied or not live = none. `fxMoodHex` uses the alternate color when the main one nearly matches the card (Bears navy on Midnight).
- 3.280.1 (DJ: "Show the big play popup for slightly longer"): takeover time is now 2.4 s plus 0.6 s per extra (sentence, players), max 4.2 s.
- 3.280.2 (DJ: "Turnovers not shown in box score"): basketball's short box score (BX_COMPACT, also the quick look) never had TO; it now follows BLK (BX_LEAD too). The sideways table fades at its right edge while more columns sit off screen (`.bxp-more`, 110-box-score.js + 040-components.css). Recap table labels are left-aligned inside centered note cards.
- 3.280.3 (DJ, Dec 19: "Remove since you left entirely" and "Instead of quarter summaries, just show total stats"): Since you left is deleted (pill, "You left here" line, its CSS; the stored slate-feed-left is cleared once; FX.seen is still set for the takeover's warm check). The recap is now `fxTotals`: only the newest end-of-period card, "Game totals" from ESPN's team box score (football yards, rushing, passing, 1st downs, 3rd down, turnovers, possession; basketball FG, 3PT, FT, rebounds, assists, turnovers + leading scorers from the player box + ESPN lead changes; hockey shots, hits, faceoffs won, blocked shots, power play, penalty minutes).
- 3.280.4 (DJ: "When I go to scoring plays in live feed, it pops up full screen like it just happened"): a filter put an old moment first with fd-new. The takeover now needs the card to be one of the game's last 4 plays and, when ESPN gives a wallclock, under 3 minutes old.
- 3.282.0 Play clips (DJ picked "Clip button on the matching play", then "focus on accuracy and speed"): `fxClips` asks ESPN's videos?event=<summary header id> once a minute while live (15 min after), `fxClipMatch` needs the headline's player full name (or football's "F.Last") in the play text with assists stripped, the play kind from the headline (dunk, three, block, save, goal, TD, FG, interception, sack, make), wallclock up to 15 min before the clip, and exactly one such play; else no tag. Tag "▶ Clip" goes in the card's top line before the score; plays in 207's `scPlay` sheet. Offline check on 5 games (NBA, NHL, NFL): 23 matched, 0 wrong; clips land 4-9 min after NBA/NHL plays, 11-14 min NFL; college had none. ESPN CDN is blocked in cloud sessions, so playback wasn't tested here.
- 3.282.1 (DJ: "My bet is covered here" and "I don't see clips on scoring plays"): in Focus view the bet rows go under the field (the down and distance hangs off the score bar onto where they were); the camera padding is for scorer rows (`.sc-top`) only, so football's field is full width again. Clips: a goal/TD/field goal clip only goes on a scoring play (a catch before the TD also said TOUCHDOWN-free name matches), and ESPN's doubled college plays count once. TTU@MIA: 4 of 4 play clips now match. CHI@BUF had no ESPN clips at all (CBS game).
- 3.283.0 (DJ: "Scoring plays should have clips at least", picked "Both: YouTube and NHL"): `worker/clips.js` /api/clips: `src=nhl` reads api-web.nhle.com/v1/score/<ET day> for the game (ESPN to NHL abbrevs: TB TBL, LA LAK, NJ NJD, SJ SJS) and returns each goal's scorer, period, time and Brightcove clip id; `src=yt` reads the league's official channels' Shorts (UUSH) and long (UULF) RSS. Both cached 60 s at the edge. Page: `fxNhlMatch` (exact period + time + scorer; 55 of 55 goals on Dec 19), YouTube via `fxClipMatch` or `fxYtLoose` (scoring plays only; a surname with its first name must be "F.Last"/"First Last" in the play; a lone surname must fit exactly one of this game's scoring plays in the prior 25 min). NHL plays in the NHL's Brightcove player (account 6415718365001, player D3UCGynRWU; `frame-src` in _headers), YouTube in youtube-nocookie, both in `fxFramePlay` (same sheet). Bears-Bills (no ESPN clips) got 2 TD clips from the NFL channel, 12-14 min after the play.
- 3.284.0 Team YouTube channels (worker &t=) + roster matcher fxYtRoster: a lone first/last name counts only if one player in the box score has it (team clips: that team only); clip goes on a scoring or big play (fxBigPlay: 20+ yds, not kicks/punts/penalties; picks, fumbles) when exactly one in the 25 min before has every named player. Tested on Bears-Bills: 8 clips, 0 wrong (6 of 8 scoring plays; the Bass FG and the last two TDs had no official clip). _headers frame-src gets players.brightcove.net (was never shipped with 3.283.0).
- 3.284.1 hpBump (146): plays fastMerge adds are flagged fast; hpIndex adds their facts (shooter/assister/blocker/offense/defender/rebounder/fouler from the core feed participant types) to the box line. Checked live LAL-DEN: bumped lines equaled ESPN box 40 s later.
- 3.284.2 Some YouTube clips are embed-blocked (NFL claim, "Video unavailable", DJ: show the tag only if it plays inside Slate). fxYtProbe loads each matched YouTube clip once in a hidden silent embed (enablejsapi); onReady with no onError for 2.5 s = ok, onError = never tagged; saved per video in localStorage slate-yt-ok. A tap that still errors closes the sheet and drops the tag. Not testable from the cloud (YouTube blocked here).
- 3.285.0 Overtime rules (DJ, "Yes, every sport"): fxOtKey (period past regulation or OT/SO/AET/pens in the status) picks FX_OT text; .fx-otrow button above .fd-list opens #sheet-fxot. NFL postseason = header.season.type 3. Built-in text checked Dec 20, 2026 (NFL 2025 rule: both teams possess in the regular season too).
- 3.290.4 Basketball Big plays = highlight reel (DJ picked on a card, ~25-35/game): hpTags bigM adds any lead change/tie, made dunks/alley-oops, blocks, and-ones, 20/30/40/50-point marks (PP running points), steals only in the last 5 min/OT. Counted 34 (CHI-DAL) and 21 (ORL-ATL).
- 3.290.5 DJ: "Too many big plays": dropped blocks, and-ones, 20-pt marks; steals only late and within 5. Counted 18 (CHI-DAL) and 12 (ORL-ATL).
- 3.291.0 TV-graphics stinger (DJ picked it from the animation concepts page, round 2; then "do something similar for basketball and other sports too"): fxTv (football, fxTvKind from ESPN's play type, side from the score change or the defense for turnovers) and fxTvBan (other sports, the newest .fd-ban card) call fxTvPlay over the card; waits for the takeover. Football box score in the feed: no two-column flow (bxp-few) at 440px+, name column 210px (121-feed-box-compact.css), DJ's unfolded-upright screenshot.
- 3.291.1 Full-screen takeover off in every sport (DJ: "I no longer want the full screen popup with the tv graphics live"); fxTakeover removed in 3.293.1 (last in git at 3.293.0).
- 3.291.3 Football box score adds Kicking (DJ: "Kicker not included in football box score"): BX_COMPACT.football.kicking FG/LONG/XP/PTS, top 2 by PTS, and FB_MAIN includes kicking so the full box shows it before the More button.
- Open: none of the nine were seen on a phone yet; the nudge and takeover were checked by forcing them on in a local build.

- 3.314.1 (DJ, Dec 27: "Move end of quarter summary outside of the current drive"): football end-of-period cards (`qEnd`, ESPN type End Period / End of ...) are drawn with no drive heading over them (`.fd-qend`). `head()` in renderFeed adds the heading just before a drive's first real play, and again ("Earlier in this drive") under a quarter break that split the drive.

## Slate's analysis (3.316.0; "Slate's read" in 3.315.0; DJ, Dec 27, 2026)
- **No predictions since 4.16.0** (DJ, Dec 30, 2026: "let's remove predictions altogether and change the analysis to just add to the experience for the user. Calling out things to watch for, fun facts, stats, and other similar callouts. Be creative with this", then "the analysis should mostly be about the game being played. Focus on smart analysis as well"). Don't bring back predictions, marks or the tally. Anything below about predictions is history. Reads saved before this show their text only.
- Kinds (`KINDS`, `worker/read-fun.js`; labels `RD_KIND` in 154): watch, stat, flow are the main ones; fun, near (within reach), vs (earlier meeting), form (coming in) are extras. `kindOf` decides from the facts used, so a label can't be wrong. Background extras are offered only when none of the last three lines was one (`freshFacts`), and each only once a game (`ONCE`).
- Facts about this game: football yards a play by run and pass and by half, drives after a takeaway; basketball shots by kind, shooting change by period, bench points, points off turnovers and fast breaks (live box only), what the other team did during a run, plus/minus (NBA); hockey shots since the last goal and on the power play. On top of what was there.
- Background (`worker/read-past.js`, read once a game, up to three requests a player): height, hometown, class or season, draft, college, birthday, top-15 season ranks, season highs, the last game against today's opponent, career totals (pros; only when ESPN's season row holds exactly the games before today, so nothing is counted twice), team streaks, home and road, close games. Season-long team claims need ESPN's schedule to have every game in the record.
- `readCheck` turns away anything that says who will win or score. It counts a decimal as one number (it counted "5.8" as two at first and threw out the best football lines).
- Scores are cleaned before anything is counted (`evenScores`, `worker/read-past.js`; DJ, Dec 30: "Analysis in Utah game says Utah scored the last 14 points, is that true?"; it was 7). ESPN's college football plays sometimes carry a later or an older score (17 of 64 finished games), so one touchdown counted twice. Checked at 7,597 spots in 242 finished games: football offered 957 runs and 130 were wrong before, 900 and none after; basketball (458) and hockey (494) had none wrong. A run also waits while a score's points haven't reached the page, and a jump on the newest plays with no scoring play beside it waits until three plays agree. None of 82 basketball or 96 hockey games had it. `FIXED` in read.js corrects a saved line that was wrong.
- Cost in full replays Dec 30: about 25 cents a basketball or hockey game, 55 cents football (was 35 to 50).
DJ's asks: "some sort of prediction text ... generated by AI", "only do it as a user has the live feed open", "Slates analysis instead of slates read", "update every minute or so if it makes sense", "Keep the analysis in the feed as if it's its own card", "Add the analysis for all users".
Football is open to everyone, and so is basketball (NBA, WNBA, college) since DJ's yes on Dec 29 (`RD_OPEN` in both `worker/read.js` and `154-slates-read.js`; flip both).
- Page (`154-slates-read.js`): `rdAsk` posts /api/read when ESPN's summary has a new play (only from `feedPoll`, so never in the background; basketball at most every 10 s). `rdDraw` (from `fdSettle`) puts each line's card above the card of the play it was written on, and it stays there. A line written on a drive's last play goes under the next drive. Play not on a card of its own (a sub, a free throw in a trip): the nearest play before it. Cards show only once their play is on the page, and a mark once the play that settled it (`gpid`) is, so a delay gives nothing away. Hidden in step-through and under Scoring / Big plays.
- DJ, Dec 27, after watching a full game (3.317.0): "it was appearing too often. Should only appear maybe a couple times per drive and should focus more on value than quantity", "Ensure basketball is following a similar rule", "the predictions can't be obvious. And they should be smart based on the flow of the game thus far as well as past data too ... make following a live game more informational and FUN".
- Pace: football tries once as a drive starts and once more after a play that changes it (sack, 20+ yard gain, long flag, red zone, a long drive), 3 snaps apart at least, 2 lines a drive at most. Basketball: 3 lines a quarter, 6 a men's college half, 2 an overtime (new period, 8-0 run, late lead change, timeout, or a long stretch). Most tries end quiet on purpose: the writer and the second read both have to say it's worth it (`worth`), and a topic can't come back in the same half (`topicOf`, `freshFacts`).
- Stoppages (3.321.0; DJ, Dec 29: "In addition to current slate analysis rules, try to write analysis of some sort during longer stoppages of play"): one line at halftime, a quarter's end, the two-minute warning, a timeout, or when ESPN has had nothing new for 100 s (`STILL`; the page asks once more then). On top of the drive and quarter limits, but 3.5 min after the last line shown (45 s at a break between periods), and not when the game is settled. These lines look at both teams, and the pacing test on 146 finished games gives about 25 lines a football game and 12 a basketball game in all.
- Basketball retries (Dec 29, no app change): a try that ends quiet used to restart the 3:30 wait, which left Virginia at Clemson with no line until 11:37 of the 1st half. Now it asks again 75 s of game time later, up to 9 tries a quarter or 18 a college half; the limits on lines shown are the same.
- Hockey (4.7.0, NHL, everyone; DJ, Dec 29: "Add new hockey live feed and analysis for everyone"): `worker/read-hockey.js`. At most 3 lines a period, 1 in overtime, none in a shootout: after a goal, as a power play starts, a new period, a long stretch (4:30 of play), plus the stoppage lines (TV timeout, timeout, review, intermission). ESPN's clock counts up and is turned into time left. Predictions checked on 96 finished games: next goal 49%, two more goals this period 44%, total goals 37%, a player's goal 32%, a player's point 46%, pulls even 41%, comes back to win 35%, wins by 2 40%, by 3 from two up 61%, team shots 43%, goalie saves 34%. Shots by one player were dropped (17% where the math said 44%). Pacing test: 13 lines a game; three full replays gave 7 to 10 lines and about 25 cents each.
- Stepping away (3.321.0; DJ, Dec 29: "The analysis should only write for live feeds being followed, but I find myself leaving the Slate app for short periods of time and then coming back, and I still want analysis to be working then"): an open feed puts its game on `live/read-on` (event, path, time; no person), at most every 3 min. The twice-a-minute alert pass reads that list with its own documents and asks `/api/read/run` for each game (4 at most) until 30 min after anyone last had it open (`KEEP`). It never holds up the alerts.
- The season (`worker/read-past.js`): team stats and each player's games before this one, from ESPN's team statistics and gamelog, read once a game and kept in the doc's `past`. Never this game's own numbers.
- Server: `worker/read.js` (football and everything shared: pace, prompt, `readCheck`, second read, saving) and `worker/read-hoops.js` (basketball's plays, moments, facts, calls). Claude (Sonnet, low effort) picks one or two facts and writes one line; every number and name must be in what it was given, and a second read must pass; one rewrite, else quiet.
- Full replays Dec 27 (every 3rd play): 11 to 13 lines in a football game, about 6 in a basketball game, half or more with a prediction; 25 to 40 cents a football game, about 10 cents basketball. Limits: 90 tries a game, 400 a day for all games (`RD_GAME`, `RD_DAY`), and the daily Claude budget.
- Saved in `live/read-<ESPN event>`; one phone writes (lock), everyone gets the same line. Marks are worked out fresh from ESPN's plays each time. A call settled by a play from before the line was written counts for nothing.
- Tuning: as the test account, POST /api/read with `at: <play count>` (and `prev`, the lines so far) on a finished game returns the facts, tries and tokens and saves nothing; `dry: true` skips Claude.

## Fast feed (3.281.0, Dec 19, 2026)
The feed's clock, score and newest plays (football, basketball, hockey) also come from ESPN's faster core feed, 8 to 18 seconds before the summary. How it works and what was measured: docs/pages/data-use.md "Fast feed" (041-espn-fast.js).
- 3.289.0 Premier League goal clips (DJ: "What about clips for premier league goals?"). ESPN has none (NBC holds the US rights; `videos?event=` gave 0-2 studio clips a match) and the Premier League's own YouTube channel posts no goals in the US. NBC Sports' YouTube channel posts every goal on its own, titled "<scorer> <verb> <team> ... | Premier League", 23-86 min after the goal (Dec 20: 13 goals, a brace sometimes gets one video). Worker: `YT_LG.epl = ["nbc"]`; `KEEP` merges each look into a 36-hour list at the edge (`clips/keep/epl`), because a Saturday's goals push each other out of NBC's 15-video RSS. Page: `fxSocClips` (soccer only, no club channels): NBC's channel, "| Premier League" at the end, one of this match's teams named, the scorer's full name (accents ignored, `fxN`) or a last name only one of the match's scorers has, goal wallclock before the upload and within 3 h. Two goals by one player both before the upload: the title's words must pick one ("2-0", hat trick, brace, level, pulls one back, doubles, ahead/in front), else neither. Oldest upload first, one goal per video. Then the same `fxYtProbe` check as other YouTube clips. Offline on Dec 20's 4 matches: 12 of 13 goals matched, 0 wrong (Osorio's first had no video). Other soccer leagues not added yet (DJ's one-sport-first rule).
- 3.290.0 (DJ: "I want goal clips quicker than 25 to 85 mins"): NBC's website posts each EPL goal ~9 min after it (Tzolis 7': goal 16:36:45Z, nbcsports.com 16:45:26Z, YouTube 17:06:56Z) and has goals YouTube skips. `worker/clips.js` `src=nbc`: one read of https://www.nbcsports.com/watch/premier-league.rss (title, pubDate, link, `data-mp4` = link.theplatform.com/s/BxmELC/media/<id>?formats=MPEG4, duration ms, brightspot poster), kept 36 h at the edge (`clips/keep/nbc-epl`); each new MP4 checked once from the worker (`nbcOk`: a 3xx to a .mp4, cached a day, max 12 a run) and sent as `ok`. Page: NBC site items go into `fxSocClips` with the YouTube ones (oldest first, so the site wins); only `ok === true` site items; no "| Premier League" suffix needed. Plays in 207's `scPlay` (native video, `v.by` label, no "Open on" link). How the page was read: a temporary /api/clips?src=nbcprobe (DJ OK'd on a card, Dec 20), removed in this release. nbcsports.com is not reachable from cloud sessions; read it through the worker.
- 3.290.2: the feed's pubDate is often the page's first date (Hincapié 32' showed 16:45, before the goal); worker uses the item JSON's `availableDate`, and the page accepts site items within 6 h either side of the goal (YouTube still needs goal-before-upload).
- 3.290.3: brace cue "penalty" picks the penalty goal (Bruno's pen got none before); the worker stamps `seen` (first time Slate saw a video) because NBC reuses one date for a whole match's videos, so lag can be measured later. Arsenal-United: 5 of 5 goals got the right NBC site clip. Playback of link.theplatform.com MP4s untested in cloud (host blocked); the worker saw 302s to prodamdhdliveextra.akamaized.net .mp4.
- 3.299.2 (DJ: "the score bug at the top moves slightly when I start scrolling", Focus view): the sticky `top` was 2 points less than where the bar rests (page padding 6, `--fd-top` 4), so it slid before pinning. In `108-feed-compact.css` the two must stay equal, and the field's resting place must equal its sticky `top` (that is the `margin-top: -1px`). To check: compare the bar's `getBoundingClientRect().top` at scroll 0, 1, 2 and 60.
- 3.315.3 (DJ: "No clips on the scoring plays in the raiders game"): `fxScoreClip` runs before `fxClipMatch` for football scores (ESPN OnePlay clips only). `fxClipMatch` needed the scorer's full name first in the title and the clip within 15 min; NFL clips take 9 to 70 min ("Mendoza all smiles after Jeanty scores", Pollard at 23 min). Now: players from the box score anywhere in the title, all of them in the play (or all after "after"/"as"), distance within 1 yard, the only fitting score of the game or the only one in the last 45 min; "Ravens survive with FG" goes by team. Checked by reading the matches: NFL week 16 went 11 to 39 of 111 scores (37 of 56 TDs), 82 other games 190 to 234 of 736, no earlier match lost. NFL field goals: ESPN posted 2 clips for 55 of them. `teamChannel` in worker/clips.js also tries the nickname handle (@Raiders).

## 3.326.0: basketball Big plays = only the plays that mattered (DJ picked it on a card, Dec 28)
- Replaces the 3.290.5 rules. Reasons live in `hpTags` `bigM` ({k: lead, clutch, stop, miss, run, back, buzz, pts}); `hpStory` turns each into the banner, so every big play has one (and the card's TV-graphics stinger).
- lead = tie/go-ahead in the last 5:00 or OT; clutch = basket in the last 2:00 with the smaller margin (before/after) within 3 and at most 6 after; stop = block/steal in the last 2:00 within 4; miss = a shot that would tie or win in the last :10; run = first reaches 10-0; back = tie or lead after being 10+ down; buzz; pts = 30/40/50.
- Dunks and early lead changes don't count alone. Win-probability swings don't either: ESPN's number put "Big swing" banners on fouls and missed free throws.
- Counted on 39 finals (Dec 26-28): NBA 26 → 7 a game (0-22), men's college 13 → 2-3 (mostly blowouts that week).

## 3.327.1: big plays earlier in a game (DJ: "No big plays for nuggets game right now??", yes on a card)
- MIN-DEN was live in Q3 with none: most 3.326.0 rules start in the last 5:00. Added to `bigM`: run (now 10-0, or 12+ to 4 or fewer, within 5 minutes; each basket belongs to one run), up (first 20-point lead, not in the last 5:00), cut (12+ down, now within 3), hot (12 in a quarter, 16 in a men's college half).
- Same 39 finals: NBA about 10 a game (3-25), men's college about 5 (1-7).
- To fit the page budget, the switched-off fun sayings moved to `docs/retired/feed-sayings.js` (how to restore is in the file) and the unused full-screen takeover's styles were deleted.

## 4.0.4: big second-half shots (DJ: "this three ball could've been a big play candidate", Mallory's three, UVA-CLEM 56-56)
- `hpTags`: a second-half field goal (NBA Q3 on) that ties or takes the lead before the last 5:00 counts with two of four signals: three-pointer, 3rd straight make, team's last 8 points by the shooter, 10%+ ESPN win-chance swing his way. Banner: "Ties it" / "Takes the lead".
- Replayed on 106 games: under one extra a game on average. Any tie or lead change in the second half would have added about 3 (college) to 5 (NBA) in close games.
- Page budget: the code behind the switched-off football sayings followed the lists into `docs/retired/feed-sayings.js`. Football's cards are the same (96 of 96 play stories matched on NYG-DET).

## 4.0.11: hockey misses say how they missed
- ESPN's play type "Missed" covers posts, crossbars, high, short and bank shots; `hkMiss` (148) reads which from the sentence. Counted on 95 games (Dec 14-28): 2,669 misses, none left as "Shot missed", about 2 posts or crossbars a game.

## 4.4.0: hockey shot type, distance, power play line, rink on goals (DJ, Dec 29, picked on a card)
- Data: ESPN's `coordinate` equals the NHL feed's on all 7,947 shots compared (95 games, Dec 14-28). Feet from center ice, net at x = 89; teams swap ends every period. `hkEnds` works out the direction by majority of the shots so far (2+ ahead; else the nearer net): right in 95 of 95 games by the 4th shot.
- `hkShot` rewrites ESPN's sentence. No kind of shot named: ESPN's sentence stays. Tips and deflections from over 60 feet, wraparounds and shootout attempts give no distance. Blocked shots keep ESPN's sentence: it names no shot type, and the spot is where the block was.
- `hkRink`: goals only (DJ rejected a rink on every shot: too tall). It floats beside the players, so the card keeps its height. Net at the top; outside that zone it draws the whole rink. Left and right checked by which side right- and left-handed defensemen shoot from.
- Power play: `/api/ice` (`worker/ice.js`) reads `situation.situationCode` for the day's live games from api-web.nhle.com/v1/score/<day>, kept 5 s at the edge. The page asks every 8 s at most. A goalie pulled for an extra skater isn't a power play (`hkPP`). Drawn in football's `.fd-sit` line; held by the delay. No answer: no line.
- shots.py: `--ice 1451` fakes the NHL's answer (the page still needs a live game to ask).
- Seen live Dec 29 (DET-NYR, NSH-TB, CAR-PIT): `situation` is null at even strength; the line came and went within seconds of the NHL's own. 4.9.1: for about 10 s as one starts, the NHL's copies disagree, so a blank answer within 20 s doesn't take the line down. Fast-feed plays (`fast`) carry player ids only; names come from the box score (`hkIndex`).
- Not picked by DJ: who's on the ice, faceoffs, who drew a penalty, three stars.

## 4.11.0 More clips on big plays (Dec 29, 2026)
DJ: "Can you attempt to add clips to live feed plays for big plays, game winners, and such?" The Clip button already existed (3.282.0 on); this matches more of ESPN's clips to plays. All in `153-feed-extras.js`.
- Basketball uses only `fxHoopClip` now (not `fxClipMatch`, which put clips of makes on misses and blocked shots). `fxHoopActs` reads each made shot, block and steal from the plays: who, who assisted, dunk/lob/three/putback, and-one (a 1-of-1 free throw at the same clock), took the lead. Names come from the box score's `displayName` (basketball has no first and last name fields); nicknames in `FX_NICK`.
- Timing: ESPN's machine-written titles ("X rocks the rim with slam dunk") go up 3.5 to 10 minutes after the play, so those look 3.3 to 12 minutes back; hand-written ones 45. Exactly one play must fit. Two dunks by one man in the window: no tag.
- "Wins it", "game-winner", "completes the comeback" must be a shot that took the lead ("wins it": last period, final minute).
- Football: `fxFootKind` + the `bg` part of `fxScoreClip`: interceptions, fumbles, blocked and missed kicks, safeties, "N-yard" gains. A title with no player must open with a team's name and be the only such play in 25 minutes. "His second TD" counts that player's touchdowns.
- Measured on 177 finished games from Dec 18 to 29 (ESPN single-play clips tagged, before to after): NBA 224 to 356 of 490, men's college 61 to 110 of 151, women's college 5 to 29 of 44, college football 221 to 246 of 294, NFL 3 to 6 of 12, NHL 111 of 150 unchanged (goals also come from NHL.com). A sample of the basketball matches and every new football one were read against the play. Live on HOU-ORE: all four scores had theirs.
- Limits: ESPN clips dunks and blocks more than runs, so few of basketball's Big plays banners have one. Only 8 of 29 NFL games had any ESPN clips. On Dec 29 YouTube's feeds answered Slate's server with nothing (NBA) or 503 (NFL).
- Not checked: playback in cloud sessions (ESPN's video host is blocked there).
- `.fd-play` no longer lets its text be selected (holding to react highlighted it).

## 4.15.5: lead lines only on a settled score (DJ: "saying cut it to 1 after making a free throw to go up by one")
- Cause: ESPN's college feed listed Sy's 2nd free throw (84-84) before his 1st (83-84), so the running score sat at 83-84 and Perry's go-ahead free throw (84-85) looked like both teams scored; the away team got the line. It cleared once ESPN added the timeout between them.
- `hpOrder` (146): plays at the same clock go in score order, the basket first. `hpSettled`: a tie, lead, margin or run counts only when the play moved its own team's score by its own points. Hockey and baseball skip a lead word when the other team's score moved too; football already did.
- Replayed 121 games plus the last 2:30 with a recent scoring play missing: wrong tie/lead/margin banners 707 of 9,928 before, 1 of 9,133 after. Final big play counts are about the same.

## 4.53.3: baseball player lines as of the play
- `bbThen` (149) counts batter lines (hits, at-bats, homers, RBI, runs, walks) and pitcher lines (outs, strikeouts, earned runs, pitches) from ESPN's plays. 90 games from September 2026: outs, strikeouts, homers and walks all match (792 pitchers, 2,016 batters); hits miss 1, at-bats 2, runs 11, RBI 14, pitches 38, earned runs 75 (unearned runs aren't marked in the plays). 15 of 14,575 lines are left off.
- Between at-bats ESPN's `outs` is already the number after the next batter, so a steal or pickoff counts only the out its sentence names. A run is charged to the pitcher who put the runner on.
- Seen on screen with two September games shown in place of NHL games in a throwaway build; not yet on a live game. This was the last sport.

## 4.28.1: soccer player lines as of the play
- `scThen` (147) counts goals, assists, shots, shots on target and yellow cards from ESPN's commentary. 157 finals (EPL, La Liga, Serie A, MLS, Champions League), 6,818 player lines: goals all match, assists miss 1, shots 2, yellows 14, on target 48. 5,346 of 5,386 lines on plays show; most of the rest are sent-off players with nothing else to show. Woodwork counts as a shot, not on target; own goals and shootout kicks count for nobody.
- Keepers' saves aren't counted.

## 4.15.12: football player lines as of the play
- `fdThen` (144-live-feed-football-lines.js) reads the play descriptions (ESPN gives football no player ids on plays). Checked on 90 NFL and 110 college finals (38,158 player lines): 99% of NFL and 96% of college lines show; the rest don't match the box score and are left off. Yards alone are left off when only they miss.
- College counts a sack and intentional grounding as a carry; kneel-downs and spikes belong to the team. NFL: neither, and a flag on the offense cuts the gain to the enforcement spot. ESPN's short college lines ("K. Henderson pass intercepted, ...") are read too, but its short "pass incomplete" and "run for 0 yds" lines repeat a play and aren't counted.
- Tackles aren't counted. The quick look's Scoring list still shows current totals.

## 4.15.11: hockey player lines as of the play, and the streak tag (DJ: "Hockey, then the rest")
- `hkThen` (148) counts goals, assists, shots and penalty minutes from ESPN's plays. 151 finals, 5,436 skater lines: goals and assists all match, shots miss 6, penalty minutes 1. A stat that doesn't match the box score is left off (live: the box may trail 20 plays). Goalies use the saved line (`fdFzLine`).
- Football, soccer and baseball have since shipped, held to the same box score check.
- Basketball tags: `.fd-tags` was capped at 46% wide, so a long tag hung out of its box over the headline. It's 75% now, and on a card whose banner has the score the tags sit beside the clock.

## 4.15.9: basketball player lines as of the play (DJ: "The big plays on basketball games don't show the players stats at time of play")
- Cause: since 3.177.0 a past play only kept a line saved on that phone while the feed was open.
- `hpThen` (146) counts every player's line from ESPN's plays, in `hpOrder` order, and gives the line right after each play. Each stat is used only if its count matches the box score (live: the box may trail by up to 10 plays); shooting that doesn't add up falls back to points alone, then to the saved line, then nothing.
- Checked on 116 finals: 99% of lines shown, points matched for all 2,478 player games. Mostly missing: college assists where ESPN's plays and box disagree. ESPN's NBA box leaves out missed heaves, so the count does too.
- Step through passes every play as `allPlays` (`fxCut`) so its lines can be checked too. Other sports still use the saved lines.

## 4.20.5: Game feed on past games
- A game opened from Make Picks, a schedule or Recent results (`g.rg`, 137-past-game.js) isn't in the day's games, so `feedGame` found nothing and drew one line. It now falls back to `rgGame`, `fdList` adds the game to the switcher, and on two pages it opens on the same side (288-panes.js). No friends' reactions there: they're saved under today's date. Checked on 31 finals from Dec 21 to 29.

## 4.25.0: My games, the live games you pick (DJ, Dec 30, 2026)
- DJ: "When following live games, I basically only want to see 3 games currently live on my slate and be able to swipe between just those three
  live feeds", then "I just want a mode where I can pick the live games in my swipe list". He first tapped "I pick, Slate fills the gaps" on a card,
  then said the wording wasn't clear, so Slate never adds a game by itself.
- Code: `154-feed-three.js` + `styles/148-feed-three.css`. "My games" is the first tab of `fdFilters` (shown with two or more live slate games).
  Tap it: turns the mode on, or opens the sheet (`#sheet-fd3`) when nothing is picked yet or it's already on. "Edit" at the end of the row opens it too.
- While on (`fd3On()`): `fdList` (row and swipe) is only the picked games that are still live, three at most, by start time; a game opened from
  somewhere else is in the row only while it's on screen. The close-game nudge (153) keeps to the picked games. Any other tab turns it off.
- Saved on the phone: `localStorage["slate-feed-mine"]` = `{on, ids}`. A game that ends drops out; with none left the feed is back to My slate.
- The picked games show side by side (`.fd3-row`); the row scrolls only when they can't fit. Checked with 7 live games on iPhone, folded, open
  (two pages and full screen) and upright, all three designs at the smallest and largest text. Not yet seen on DJ's phone.
- 4.25.2 (DJ, same night: "Allow picking as many live games from the users slate as they want", "These shouldn't look different"): no limit; the
  row is the plain `.fd-strip` like every other tab (the side-by-side boxes and the Edit button are gone). The lit tab carries a sliders icon and
  opens the sheet. `fdStrip` now measures from the row's own left edge (`w.offsetLeft`): on the upright unfolded Duo the first chip sat 14px left.

## 4.25.3: right scores on plays, shootouts, hurried throws (DJ, Dec 30)
- `fdTrue(sum)` (145) fixes `awayScore`/`homeScore` on ESPN's plays in place, once per update, right after `fastMerge` and again from `fdSumScore`. Same rules as `evenScores` in `worker/read-past.js`: a score never goes down. Football also: a non-scoring play that jumps by 3 or more waits for the scoring play next to it. Change one, change the other.
- Checked on 64 finished football games against ESPN's scoring list: 40 plays were off, now 0; last play equals the final in all of them, and in 82 basketball and 90 hockey games.
- NHL shootout (period 5, not the playoffs): ESPN's plays carry the shootout count. They now keep the game's score, and `pl.so` ({ a, h }, counted from the goals) shows on the play as "Shootout: BUF 1  FLA 0".
- `fdRead`: "broken up by", "QB hurried by" and the like come out of a pass before names are read, and a pass is never meant for the other team. 67 of 3,871 passes named a defender before, 0 now. A target ESPN names without a stat line this game shows by name, with no line.

## 4.42.4: Focus view, plays showing above the score banner (DJ, Dec 31, upright open Duo)
- Cause: in Focus view `.fd-bug` pins at the safe area + 6 (88 points down on the upright open Duo) with nothing over the gap above it, so cards came out again above the banner, behind iOS's clock. All in `108-feed-compact.css`.
- Fix: `.fd-bug::before` covers the gap in `--bg` and moves with the bar (60 points taller than the gap, for the folded pull-down). The bar is now `overflow: visible` at every width; before, over 500 wide it clipped `.fd-newpill` and the Since you left pill. The pinned field's -34px shadow fills the rounded corners where it meets the bar.
- The bar stays below the clock (not moved up beside it): moving it is a layout change and DJ hasn't asked for it.
- Check: `shots.py feed:<team> --league <LG> --sizes tall --safe-top 82` (`--safe-top` is new: the status bar height the page is told).

## 4.43.0: analysis about the latest plays, team in the words (DJ, Dec 31)
- Why lines wandered: in any stoppage (most of them come right after a score) the instructions said to step back and look at either team. So a Baylor touchdown got a line on a Missouri receiver.
- `worker/read-now.js`: `nowFacts` works out the last plays' players and teams, adds "Just now, ..." facts (the drive, the scorer's share, what the score did to the lead, the last 2:30 of basketball, the shots before a goal) and removes facts on anyone else. `F.wide` allows a wider look: breaks between periods, or a stoppage or long lull when none of the last three lines was wide, never after a score or takeaway. The second read also answers `recent`; a line that isn't is turned away unless wide (saved as `w`).
- `outOfDate`: ESPN is read again once the line is written; a score, a turnover, 3 snaps, 6 points, a goal or the end of a period since then drops it.
- Team: `teamsIn` and `wrongTeam` turn away a line that names no team, or puts a player with the other team. Positions in basketball and hockey are turned away (not in the facts). Saved as `t` (away, home, both).
- Card (154): Slate's hammer. DJ: no team logos or colors, only a light drive color inside a football drive; a line about the other team gets none. A line on a drive's last play stays there when it's about that team, else waits for the next drive and sits under it.
- Halftime lines stay right above the Halftime card (4.41.3).
- Full replays: about 60 cents a football game, 27 basketball, 32 hockey (were 51 to 54, 25, 25). College football 13 shown in 23 tries over 110 plays, NBA 10 of 15 and NHL 11 of 20.

## 4.43.1: the score banner while swiping between games (DJ, Dec 31: "glitches when swiping between live feeds in collapsed mode")
- Causes: (1) the swipe faded everything, banner included, so the plays behind it showed through (older than 4.42.4); (2) with the page at the top, the first ESPN update redrew the page mid-slide and the banner jumped; (3) in the folded Duo's Focus view the bar's right padding changed when pinned (`fd-pin`), so the score stepped sideways; (4) a game still loading had no banner; (5) 4.42.4's cover moved with the bar, a dark block in Glass.
- Fixes: `solid()` in `280-ios-bridge.js` and the `*Ls`/`*Rs` keyframes in `040-components.css` (slide, no fade, for `.fd-bug`, `.fd-top`, `.fd-field`); `fdSlideIn` sets `FD.scrollAt` so updates wait 0.7s; `fdWaitBug` draws the banner from the scoreboard while plays load (no score when delayed or hidden); the cover is `#view-feed::before`, fixed to the screen.
- Check: `shots.py feed:<team> --sizes tall --safe-top 82 --steps scripts/steps/feed-swipe.js`, seven shots through one swipe. Needs two live games in the row (My slate or the league), or the page just springs back.

## 4.44.0: − and + in the Delay row (DJ, Dec 31)
- DJ: "Remove from the start for live feed delay, and add in its place a plus minus button for adding or removing 5 seconds from the delay".
- `fdDelayRow`: Off, the slider, then `.fd-dlpm` (−, the delay, +). Each tap goes through `fdDelayPick`, so the row stays open and the feed never steps backwards: more delay holds the page until the game catches up, less shows what is now old enough. − is off at 0, + at 90. Every sport, soccer too.
- Step-through has no way in on a live game now, only on finished ones.

## 4.45.1: scores ESPN corrects later (DJ, Dec 31)
- Baylor at Missouri, Q4 1:01: ESPN had "(R. Armstrong KICK)" and 29, then added "(R. Armstrong PAT MISSED)" and went to 28 about two minutes later. The line was written in between.
- Each saved line keeps `s`, the score of its play when it was written. `scoreMoved` (`worker/read-now.js`) leaves out a line about the score when that play's score is different now; the moment is then open again, so a fresh line can be written. The page (154) does the same check with its own plays, and asks again when the score changes without a new play. Lines that don't mention the score stay.
- `tryPending`: no line on a touchdown until its text says how the extra point went, 90 seconds at most. `outOfDate` also drops a line whose play's score changed during the writing.
- `fdTrue` (145): in ESPN's quick touchdown text ("..., for a TD (X KICK) (X PAT MISSED)") only the result that fits the points stays, and "N. Bennett" becomes "N.Bennett" so the card reads the names.
- Lines from before this release have no `s`. Hand fixes go in `FIXED` (read.js).

## 4.65.0: big plays inside the Scoring button (DJ, Jan 1, 2027)
- DJ wanted scores and big plays together but wanted to keep Scoring. He picked "Switch inside Scoring" on a card. Football only: `FD.scBig` (false = Scores), drawn by `ffNote` in `157-feed-filter.js`, styles in `154-feed-filter.css`.
- A big play = any play `fdStory` gives a banner (`st.ban`): a 20+ yard gain or a turnover. Change the banner rule and the filter follows.
- `scBig` goes back to Scores when the filter turns off or the game changes. Baseball has no switch because every play it gives a banner is a score.
- The line must stay one row on a regular iPhone at the largest text size (Glass is the tightest).

## 4.61.8: a game on a delay shows as it stood the delay ago, on every page (DJ, Jan 1, 2027; replaces 4.61.3, which hid it)
- All in `043-delay.js`. `scHeld(id)`: is the real score still ahead of what may show. `scoreRaw` then answers `dhScore`: the scoreboard as first seen at least the delay ago, or the held summary when that's further along; `SC_HOLD` (live, no score) until something is old enough.
- `rkFetch` passes every ESPN answer through `dhIn`: a summary becomes `dhSum` (the same catch-up by play time as the feed, `fdCatchUp`, then `dhClean`), a scoreboard's events become `dhEv`. So `bx.live[id].sum/data/hl` are already held. **A page that fetches ESPN any other way must pass its events through `dhEv(lg, e)`.**
- The feed keeps its own queue (`fdTake`); `feedPoll` also hands each answer to `dhSum`. `dhSet` keeps what's on screen when a delay is turned on.
- Alerts, Board, Lock Screen, widget: live on purpose (DJ picked "Hide it inside Slate only"); `laState0` reads `scReal`. Headlines and clips aren't held.
- Right after opening, box score numbers wait one delay (ESPN only has today's newest numbers); the score, clock and plays show at once.
- Checked with a replay of Iowa at Notre Dame (33 s or more behind at every change with a 30 s delay, also leaving and coming back) and a simulated final. Not on a real iPhone. A delay counts for the day it was set.

## 4.61.4: the filter never hides new plays quietly (DJ, Jan 1, 2027)
- DJ's "latest plays aren't showing" was Scoring left on. `157-feed-filter.js`: `FD.scOnly` turns off when the app comes back, and `.ff-note` above the plays turns it off while on (Scoring, Big plays, Key events).
- No "Delayed" label anywhere: DJ read it as the game being delayed. He wants the normal score, as it stood the delay ago.

## 4.61.7: ESPN's play text names the wrong player (DJ, Jan 1, 2027)
- Iowa at Notre Dame (401874320), Q2 11:17, fake punt: the text and ESPN's core feed said "#9 H.Brown pass"; the box score first gave Brown 3/5, 40, then moved it to punter B.Everitt (1/1, 32) and Brown went to 2/4, 8. The text stayed wrong.
- `fdCredit` (144, called from `fdTrue`): counts passes, runs and catches per play (`fdThen`'s `at`/`now`) and changes the name in `p.text` only when one player's box score is over by exactly one play, a teammate is under by the same one, and only one play fits. `p.textWas` keeps ESPN's words. 200 finals: 3 changes, all real mismatches (two catches, one run by the other #10). Skipped on a cut summary (delay catch-up).
- `fdMark` in `fdSig`: play text and player stats count as a change, so corrections redraw every sport's feed.
- No "Fake punt" label: ESPN doesn't say so, and DJ hasn't asked. Slate's analysis (worker) still reads ESPN's own text.

## 4.62.0: small lines for stoppages (DJ, Jan 1, 2027: "a small line for commercials and other stoppages of play")
- `159-feed-stops.js` + `styles/153-feed-stops.css`. `fsDraw` runs in `fxDecorate` (153) after the plays are drawn: it swaps a stoppage card for a `.fs-line`, or adds one above its play. Not shown with a filter on or in player mode.
- What ESPN marks (checked Dec 2026): NFL "Official Timeout" (118 of 128 ran 110 s or more, so it reads TV timeout; right after an injury note it reads Official timeout), men's and women's college basketball "OfficialTVTimeOut", NHL stoppage "TV Timeout". **College football and the NBA mark only team timeouts, no commercials.** Not guessed from gaps.
- Reviews and college injuries come from the play's own text (`fsReview`: all reviews in 32 games read). ESPN edits that text later, so behind a delay the newest play's line waits for the next play.
- Hockey: whistles at the same clock share one line, the most important first. About 48 stoppages a game.
- Team timeouts stay red boxes (DJ's 3.81.3 choice), and the two-minute warning and period ends stay boxes. Baseball has none of its own: inning breaks were already there.
- Checked on NHL, NFL and a live college football game, three designs, xs and xl; basketball and soccer on ESPN's data in a test page, not on a full screen.

- Slate's analysis (worker) still reads ESPN's own text.

## 4.62.1: "Fake punt" tag (DJ, Jan 1, 2027: "Yes, on punter throws only"; widened in 4.68.2, below)
- `fdTags` (145): 4th down, a pass, and the passer's ESPN position is P (`fdPos`, so it shows once the roster is in). NFL also needs "(Punt formation)" in the text; college needs 45+ yards to the end zone (closer could be a fake or botched field goal, where the punter holds). No tag on runs, sacks or no-plays.
- 200 finals: 4 tags, all real fake punts (3 NFL, 1 college), plus Iowa at Notre Dame.

## 4.63.1: touchdowns ESPN's box score leaves out (DJ, Jan 1, 2027: "Fix the count and label TDs")
- `fdBoxTd` (144) runs on every summary as it arrives (`rkFetch0` in 120, `fdGet` in 145), so the table, top performers, Box Office ratings and highlights agree, and a delayed game holds the corrected numbers like any others. It raises a player's TD (and the team total) to what the plays add up to, never lowers it. The box score must already have the play (attempts, carries or catches match) and ESPN must have scored every counted TD as a touchdown.
- 200 finals: nothing changed; with every TD wiped, 1,130 of 1,203 came back and none went over. Iowa at Notre Dame: Carr 1 to 2, Flanagan 0 to 1.
- One-line stats say "rush TD" / "rec TD" (`fdLine`, `rkFootball`, `liveLeadLine`, highlights, quick look). Small All games cards don't (no room).
- Open: lines from ESPN's scoreboard leaders (a live card before its box score is read) and Slate's analysis still use ESPN's count.

## 4.65.1 Clips of the play that set up a score (Jan 1, 2027)
- DJ: "No clip for this touchdown?" (Walton, Iowa at Notre Dame). ESPN's only clip was "Micah Gilbert's 50-yard reception sets up a Jonaz Walton TD" (58 s). `FX_SETUP` in `153-feed-extras.js`: football titles with "sets up" or "leads to" are read only up to those words, and go on that catch, run or takeaway, never on the score. `fxClipMatch` skips them (it had put a 67-yard catch on a later 5-yard touchdown).
- Checked on 726 games, 4,618 single-play clips: 4 gained a tag, 1 wrong tag moved to the right play, none lost.
- Open: whether the long ones (58 s and up) also show the touchdown. ESPN's video host is blocked in cloud sessions, so DJ has to look.
- 4.42.2 (Dec 31): the missed-kick word "miss" also matched Missouri, Mississippi State and Ole Miss, which dropped their clips. Whole words only now, with "Ole Miss" and "Southern Miss" set aside.

## 4.65.3: college's two-minute timeout
- ESPN files college's two-minute timeout as "Timeout <team>, clock 02:00". `fsDraw` (159) shows any college timeout at exactly 2:00 of Q2 or Q4 as the small line (32 of them in 24 games).
- ESPN credits teams with more timeouts than the three they get: 21 times in 24 games a team had more than three in a half, up to eight. So some of its college "team" timeouts are probably TV breaks, and nothing in the data says which. That's why the red box names no team in college.

## 4.65.4: a play's yards, and two-word last names (DJ, Jan 1, 2027: "This play says no gain even though it was for 5 yards")
- `fdYards` (144, from `fdTrue`): on a run, catch or sack, the yards in ESPN's text replace `statYardage` when they differ. 200 finals: 78 plays differ (77 college, nearly all sacks with 0 or a split half); the ball's start and end spots side with the text every time. Flags (unless declined), fumbles, laterals and reversed plays keep ESPN's number. If the play's end spot is off by the same mistake, the next down and spot follow (4th & 8 at ND 28 became 4th & 6 at ND 30, what ESPN settled on).
- `fdMark` also counts yards, spot and down, so a correction redraws the page.
- `fdJoin` (145): the box score's multi-word last names are joined in the text before names are read ("R.Vander Zee" to "R.VanderZee"). Exact names only. 201 games: 31 cards fixed, no others changed.

## 4.65.5 Clips on every kind of play (Jan 1, 2027)
DJ: "Add the Gilbert clip to its play in the feed, so not just clips for scoring plays." His answer on clips like Gilbert's: on the catch, not the touchdown it led to. All in `153-feed-extras.js`.
- `fxFootKind` new kinds: `sack`, `muff`, `side` (onside), `fake` (the only fourth down in 45 minutes that wasn't kicked), `downs` (ESPN's "TURNOVER ON DOWNS"), `catch` (one-handed). `one` = the only such play by that player in the game so far. A named player's interception or block may be any age when it's his only one: ESPN's own clips of them took up to 100 minutes.
- Scores: more title wordings; "0-yard" in a title means ESPN didn't know; when nothing fits by time, the right player and distance can match a play ESPN stamped later than its own clip.
- A title that opens with the team and names no player ("Iowa cuts into Notre Dame's lead with a TD") goes on that team's only touchdown in 45 minutes. Trick-play wording needs the distance too: a hook and lateral title had landed on a 1-yard run.
- ESPN swaps clips during a game: Phillips' 9-yard touchdown clip came down and came back under that title.
- Basketball and-1s: the free throw can be missed, and up to 4 seconds off the basket's clock.
- Measured on ESPN's single-play clips: college football 4,052 to 4,136 of 4,618, men's college 62 to 64 of 90, NBA 171 of 231, women's college 72 to 71 of 117 (one that had been a guess between two and-1s), NHL 211 of 272 (goals also come from NHL.com). Every new match was read against its play.
- Left without a tag on purpose: two plays fit (two dunks by one player minutes apart, hockey saves, "nice shot"), no player named ("QB gets smothered"), interviews, crowds and ejections. NFL: 1 single-play ESPN clip in 32 games.

## 4.68.2: "Fake punt" covers defenders and special teams players (DJ, Jan 1, 2027: "Yes, if it tests well")
- `fdFake` (145), called from `fdTags`. NFL: "(Punt formation)", and a defender or long snapper runs, or the punter or kicker throws. College: 43+ yards from the end zone, and a punter or kicker throws (any distance), or with 4+ to go and no "Shotgun" in the text a defender or long snapper runs, throws, or catches from someone who isn't the quarterback.
- Checked on 1,142 games (241 NFL, 901 college, about 19,300 fourth downs): 32 tags, 20 punter throws and 12 new. Each of the 11 new college ones was a player who almost never runs, throws or catches: for the runners and throwers, usually their only such play in the sample. ESPN itself never says it was a fake.
- Why each guard: quarterbacks in shotgun threw to players ESPN's roster lists as DB late in games (two false tags without it); a short-yardage back can be listed as S (shotgun, 4th & 1); closer than 43 is fake field goals (2 of about 390 fourth downs at the 43 and 44 were field goal tries).
- Missed on purpose: 4th & 1 to 3 runs by a defender in college (3 likely fakes), a quarterback's throw, a regular back or receiver, any punter run (broken plays).

## 4.68.4: quarter breaks in the Drives list (DJ, Jan 1, 2027: "Add line breaks for time of game like quarter")
- `fdDrvHook` (145): `.fd-dq` lines (134-feed-extras.css) by the quarter a drive started in, "Halftime" between the 3rd and 2nd. A quarter no drive started in gets no line. College overtime has no clock, so none is shown.
- `fdRes`: the result pill for the list and the feed's drive headings. Green only for ESPN's plain "Touchdown" and "Field Goal": in 200 finals, every other result ESPN marks `isScore` (58: pick sixes, returned kicks and fumbles, safeties) was the other team's points.
- ESPN's drive in progress has no start clock (its first play's is used), and about 1 drive in 70 starts at a made-up "XX 0" (left out; the first play's own spot was missing or doubtful too often to use instead).

## 4.69.0: quarter recaps fold, drives stay whole (DJ, Jan 1, 2027)
- `fxRecaps` (153): an end-of-period card folds to `.fx-fold` once any real play of a later period is in the data (timeouts, kickoffs, jump balls, faceoffs, substitutions and reviews don't count unless they scored). `RC` keeps, per card, the totals drawn while it was newest and whether DJ opened it; it lives until the page reloads.
- `fxTotals` is ESPN's box score now, never as of then, so a newest card first seen later says "Game totals now" and older ones have no arrow.
- Scrolled into an open recap, it is the anchor (`renderFeed`, `FD.anc`) and doesn't fold until you scroll on. Nearly past it, the play under it holds still.
- Football: one heading per drive. The recap stands above the heading only when nothing in that drive is newer.
- Tested by replaying the end of a quarter on Iowa at Notre Dame, Florida at Nashville, Iowa at Michigan State (women) and a men's game at halftime.

## 4.69.1: the turnover banner names the kind (DJ, Jan 1, 2027: "Turnover should say interception")
- `fdStory` (145): Interception, Fumble, Muffed punt or kickoff, Blocked punt or kick, from ESPN's play type, then its text. "Turnover" is only the fallback; none of about 475 takeaways in 200 finals need it. Other sports' banners already name the event.
- ESPN's first text can end in "()" before the tackler is known. `fdSay` and `fdTidy` (144) drop it. Finished games never have it, so `plays_check.js` can't catch that kind of thing.

## 4.77.1: more soccer plays (DJ, Jan 1, 2027: "I expected more plays to come through now")
- DJ's phone was on the newest version and nothing ESPN sent was dropped; about 14 lines a match was simply too few. One real fault: `fdSig` didn't know about the full feed, so new lines waited for a new card or minute. `scqStamp` now puts `sum.scUp` on each live summary (the full feed's last event, the newest line), and `fdSig` and `fdLastAt` read it.
- `152-soccer-quiet.js`: `scqFind` writes the sentences, `scqPick` keeps the best per 20 seconds of ESPN's clock (`SCQ.every`; raise it for fewer). Fixed stretches, so a line that's up stays. 27 matches: 131 lines and 93 cards a match; before, 14 lines. Count: `node scripts/soccer_check.js --lines <full feed>.json [--show]`.
- Checked against ESPN's player totals on one match: a Take On counts as beating a defender only when no tackle sits beside it and its side keeps the ball (12 of 13 players match "won"); "Aerial" events are the ones won (19 of 20).
- Delay: `scUpto` (152-soccer-quiet.js) is the one place that says how far into SCC a page may look. With a delay it stops at `sum.scUp`; a cut summary (fdCatchUp) has none and stops at its last card. Seen live: a 20 second delay showed the same entry 21 seconds later.
- ESPN sends the full feed in bursts, sometimes a minute apart, so several lines can land at once.

## 4.76.0: fuller player lines (idea 5 of 5)
- `152-soccer-player.js`, `scpFor`, called in fxDecorate right after player mode (153). Reads ESPN's core player statistics, `.../competitors/<team>/roster/<player>/statistics/0` (about 110 numbers a player, live, readable by phones), only for the tapped player. It has ESPN's own expected goals, so showing it breaks no rule. League One's has passes only, which is why zeros are left out.
- With a delay on, `scpHeld` counts from SCC up to the newest play shown.
- Checked live with a 30 second delay set: the cards, Who's on top, quiet lines and player numbers all held. Open: DJ's reaction on his phone.

## 4.74.0: shot map (idea 4 of 5)
- `152-soccer-shots.js`: `scmEl` draws from the cards' own events (rows in 147), so it needs no full feed and a delay holds. Home's shots are at the left goal, under home's column of numbers, not where the team attacked. `scmGo` opens earlier plays until the card is there, then scrolls.

## 4.73.0: quiet lines between plays (idea 3 of 5)
- `152-soccer-quiet.js`: `scqFind` lists what's worth a line, `scqLines` puts the strongest one above the older of two cards. Limits are in `SCQ`: 12 passes in a row, then a player's 3rd, 5th... tackle or interception, 5th, 8th... clearance. 12 to 19 lines a match on 12 matches.
- ESPN's "Tackle" event is every tackle made (it matches the box score's total, not tackles won), so the line says "tackle", never "tackle won". A pass counts in a run only when the same team has the ball next. Dribbles get no line: ESPN's "Take On" doesn't say whether it came off.

## 4.72.0: Who's on top (idea 2 of 5)
- `152-soccer-top.js`, `sctEl`, added to the scorers card in 147. Counts SCC events past 66.7 of 100 by kind (`SCT_TY`), by match clock in fives; added time goes into the half's last bar ("41–45+'"). Extra time adds bars.
- "Last 10 min" goes by ESPN's wallclock inside the same half; before ten minutes, at the break and after it says the match so far.
- SCC is never held back, so with a delay on `sctCount` stops at the newest play the card list shows. Anything new that reads SCC needs the same.

## 4.71.0: See the goal (DJ, Jan 1, 2027: "All five, in my order", idea 1 of 5)
- `152-soccer-goal.js`, called from 147 after the cards are on the page. Button, box and fact styles are See the play's (`.stp-*`, 149); the scorer's photo is `.scg-me` (155).
- `scgMove` walks back from the goal in `SCC[ev]` to where the team last got the ball or its last restart. The other team's pass, run, shot or restart ends it; its tackles, blocks and saves don't, nor a clearance or interception won back within 6 seconds. A 20 second gap ends it. Time is ESPN's `wallclock`, because `clock` stands still in added time.
- Own goals are filed under the team that got the goal, with spots toward that goal, so they draw the same way; the scorer's photo uses the other team.
- Throw-ins are drawn but not counted as passes. Past nine numbered touches, the earliest ones are small dots and fainter lines.
- Checked on 36 matches, 159 goals: 17 penalties or direct free kicks, 135 of the other 142 draw. The 7 without a button had no pass, shot or restart by the scoring side in the move. Rerun: `node scripts/soccer_check.js --goals <full feed>.json`.
- It reads nothing after the goal, so a delay holds.
- Next: Who's on top, quiet lines between plays, shot map, fuller player lines.

## 4.70.0: soccer detail from ESPN's full feed (DJ, Jan 1, 2027: "Yes use that for soccer live feed")
- `151-soccer-detail.js`. ESPN's core feed has about 1,300 events a match (passes, tackles, saves, spots) where the commentary has about 110. Premier League, Championship, La Liga, Serie A, Bundesliga, Ligue 1, Champions League, Europa League, League Cup and MLS have it; League One doesn't. No xG in either.
- `SCC[event id]` holds it: the whole match once (about 76 KB sent), then the newest 100 to 200 events each look (8 KB a page). `scCorePull` is called from `fastPull` (041); `scCoreMerge` puts events newer than the commentary's last one into `sum.commentary`, in the commentary's own wording, so the delay and the score read them as usual. Their `sequence` is "f" + id, which `fdCatchUp` never finds again, so a missed one waits the whole delay.
- ESPN first sends an event with no sentence (kind, players, spot), then fills it in. "Goal Kick" starts with "Goal": match kinds with `SC_TY`, never `/^goal/`.
- Cards are keyed by `scPid`: "p" + ESPN's event id, so a card keeps its clips and reactions when the commentary replaces it. Clips (153) and Explain the call use it too.
- Distance (`scSpot`): ESPN's spots follow the painted lines, so yards are worked out between lines (a penalty is 12). Of 2,980 shots, 4 disagree with ESPN's own "inside/outside the box".
- `scSay` rewrites ESPN's shot sentence; all 2,980 parse. One it can't read shows as ESPN wrote it.
- Fouls: `scOneFoul` joins ESPN's two sentences (11,825 events became 9,550 cards). A few are filed under the pass or tackle they came from.
- Saves: count matches the box score for 179 of 196 keepers; otherwise it's left off. Blocks: ESPN files a "Save" by a defender right after the shot.
- Check: `node scripts/soccer_check.js <summary.json>...`. Lag seen live on 4 plays of Leeds v Everton: full feed 0, 26, 26 and 154 seconds ahead of the commentary; both can trail the match by a minute or two.
- Other sources looked at: Bzzoiro's free plan lists xG shot maps (not tested), TheSportsDB live is paid, API-Football is 100 requests a day free, Sportmonks EUR 29 a month plus 29 for xG. DJ chose ESPN.
- Next, in DJ's order ("All five, in my order"): See the goal, Who's on top, quiet lines between plays, shot map, fuller player lines. Passes never get cards.

## 4.76.1: called-back touchdowns (DJ, Jan 1, 2027: "needs to be quicker about removing the touchdown banner", "the score is still incorrect")
- ESPN writes the flag into the play's words a minute or more before it changes the type and the points (Carr to James, event 401874320, play 401874320742). `fdGone` (145) reads the words, `fdUndo` makes the play a Penalty (or what the replay left), `fdUnscore` takes the points off it, later plays and ESPN's header until ESPN does, `fdUndrive` clears the drive's result. All run inside `fdTrue`, so every page that reads a summary gets it.
- Kept on purpose when unsure: dead-ball fouls, declined, offsetting, and any text that already has the try in it. ESPN's own "nullified" still takes those down.
- Checked on 1,141 finals: none of 269 touchdowns with a flag or review that stood was removed. Of 410 that didn't stand, put back to +6, 409 come down from ESPN's "nullified" or replay words (2 with a score still off, where ESPN's own points were jumbled). With "nullified" cut out, 267 of 285 come down from the flag's words alone.
- Delay: `fdFresh` takes points off at once when ESPN's newest copy has fewer, on that play and those after it. `dhScore` (043) never shows more football points than the game has now.
- `fdSumScore`: when ESPN's header was at the plays' score and falls, the header wins at once. The 90-second hold is only for a header that hasn't caught up yet.
- "Nth TD pass today" takes its count from `fdThen`, like the player's line.
- `fdBoxTd` (144) runs after `fdTrue` now, and takes the touchdown off the box score of the players in a called-back play when ESPN still has it there.
- Alerts (`worker/alerts.js`) not changed: football has no touchdown alert. The Lock Screen scores and the close-finish and overtime alerts use ESPN's score, so they can be wrong until ESPN corrects it.

## 4.78.0: Slate's analysis for soccer (DJ, Jan 1, 2027: "Add slate analysis to soccer")
- `worker/read-soccer.js`, same shared parts as the other sports. Every soccer league Slate has; the app asks with `soccer/all`, and the match's own league is used for season numbers.
- Pace: 3 lines a half, 1 in each part of extra time, 12 minutes apart; sooner (3 min) after a goal or red card, 7 min in a spell of pressure; plus halftime and a long delay. Nothing once it's settled (3 up from 80'). 105 finals: 7.2 moments a match. 8 full replays: 5 to 7 lines, 12 to 19 cents, about 16.
- A goal waits 80 s for a video review, and nothing is written while the commentary and the score bar disagree. A line that mentions goals or the score is dropped if that play's score changes.
- **ESPN answers Slate's server with 403 for the full feed**, so the phone sends what it already has: server says `core: 1` when a line is due, `rdCore` (154) posts rows of numbers only (about 80 KB), `coreOf` checks them (known players, shots within 3 of the commentary) and cuts at the commentary's newest play. No rows: the line uses the commentary alone. `RD_TY` and `CORE_TY` must stay the same list.
- With the app closed, the alert pass writes commentary-only lines, and only once no phone has asked for about 4 minutes.
- Limit: ESPN's commentary trails by 1 to 4 minutes, so a line lands that far back in the feed.
- Turned away in tuning: "had the ball near goal 32 times" (they're plays, not spells), "pressure paid off", "had a hand in". Territory lines never run twice in a row.
- Tuning: POST /api/read with `at`, `prev` and `core` (rows) on a finished match.

## 4.79.0: basketball gets football's additions (DJ, Jan 1, 2027: "let's do the same but for what fits with basketball")
- `144-hoops-words.js`: `hwFix` writes the sentence from ESPN's type, text and shot spot; `hwFold` puts college's separate Steal and Block Shot plays on the turnover or miss (in the NBA's wording, so `hpThen`, `hpTags` and `hpStory` read both the same). College types every turnover "Lost Ball Turnover": only its text says the kind.
- Run `node scripts/hoops_check.js <folder of summaries> [--samples] [--runs]` after any change. 88 games (40 NBA, 24 men's, 24 women's): 17,415 shots, trips and turnovers, 0 mismatches, 1,113 steals and blocks folded, none left over.
- ESPN's shot spot: x 0 to 50 across, basket at 25, y feet out from it; every shot in those games has one, and it agrees with the distance in the text. x under 25 is the shooter's left, facing the basket: checked against game stories naming a corner or wing (6 NBA shots, 1 college, all agree).
- `156-see-the-shot.js`: made threes and baskets with a banner. ESPN gives no pass spot, so no pass is drawn. Facts count only plays up to that one, from the feed's own summary, so a delay and Step through hold.
- `157-feed-runs.js`: 8 straight points, or 10 more than the other team inside 5 minutes while it scores 4 or fewer. 1 to 7 a game. Shares Drives' open/closed memory.
- Banner steps (`st.ban.lv` in `hpStory`, the looks are football's from 4.42.1, `fd-lv-*` in 134): td = ties or takes the lead in the last 2:00 or overtime; big = run, up 20, comeback to 3, hot quarter; sc = the rest.
- Not brought over: the Scoring switch (nearly every play scores), a field on every card. Already there: clips, stoppage lines, win chance chart, folding recaps, Slate's analysis. A shot chart was removed in 3.38.1, so this draws one basket at a time.
- Checked in Chromium on live NBA games and finals (folded, unfolded, iPhone; three designs; xl text). The WNBA is out of season, so it is untested there. The td look was seen by forcing it on a card. Not on a real iPhone.

## 4.79.1 (Jan 1, 2027): Box score button from the start
- DJ: "Missing box score on basketball live feed", back seconds later. Cause: first time in a game with a delay, `fdCatchUp` makes cuts with `boxWas: { boxscore: {} }`, so `feedBox` was null and `fdLdHook` drew no button until ESPN's answer was as old as the delay. Now a `held` game whose real box exists gets the button, and the open box says "The box score shows within N seconds, to match your delay." No number from the newer box is shown.
- 4.79.2 (DJ said yes on a card): the Stats button in soccer, hockey and baseball too. `fdCatchUp` sets `stWait` when ESPN has team stats but none are old enough; `fdStWait` draws the button and the waiting line.
- 4.79.2: `fxCut` (catching up, Step through) put hockey's play clock, which counts up, in the score bar; it now goes through `hkLeft`.
