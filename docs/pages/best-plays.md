# Best plays of the day (opens from the bell)

DJ, Dec 31, 2026: "Slate builds a series of the best plays from the previous day, users watch them all and rank their favorites. Get this working for me and then I'll approve before we release it tomorrow for users". This came after Catch Up stories ("isn't that great").

## State
Open to everyone logged in since Web 4.59.0 (DJ, Jan 1, 2027: "Make top 10 clips available to all users"). Built in 4.49.0, reworked in 4.52.1, picked by Claude since 4.54.0.

**Who can't reach it:** the bell is the only way in, so anyone without the bell: Simple mode, the Classic menu, iPhone builds from before the glass bar.

## How it works
- **Claude picks the ten** (4.54.0, `worker/plays-pick.js`; DJ, Jan 1: "I'm not confident that slate is able to pick the 10 best", then "Use it, with game stories" on a card): `bestplays.py` saves every clip worth a look with the play-by-play and ESPN's game stories (`plays/in-<day>`, `plays/auto`), and within 10 minutes Claude picks from them. Once a day, two tries, inside the daily budget, no web searches or pictures (DJ passed on those, about $10 a month). About $3 to $5 a month. When a story tells what ESPN's title hides ("one-handed grab"), the play gets a line that says so (`say`), kept only when its words are in ESPN's story. What makes a play great is in `pickPrompt`. Test behind it: https://claude.ai/artifact/LiJB6eZWM98BrQ2GUrp2ez.
- **Lines are checked** (`checkPicks`, `offPlay`): the quote must be in the story, every name must be in the clip's own title or teams, yards must agree with the title, and the quoted sentence must name the title's player. Otherwise the line is left out and the play stays.
- **Dec 31 was picked again by Claude** (4.56.1, `REMAKE` 3), DJ's progress started over, so he can judge the real picker. 4.55.0 had a screen for DJ to choose the ten himself: a misread ask, removed the same hour. He wants to see the picker's ten and vote like a user, not choose them.
- **DJ approves each set** (4.80.0, reworked 4.82.0; DJ, Jan 2: "Remind me each day to view the clips and after I approve in app, it will release for all users", "easier for me to swipe through each and make a decision for each one. Include 15 total clips and I'll cut 5 and/or ask for swaps"): from `FROM` on, a set is `waiting` until `plays/<day>.ok`; `get` gives it only to an admin (`review`), others get the day before's. He sees `shown`: Slate's ten, the next five, and one more spare per swap. `mark` saves keep 1, cut 2 or swap 3 in `cuts`, one entry at a time; `approve` saves the ids that go out in `final` (5 to 10). `setOf` is the list everyone gets. `AUTO` = 12: at noon Central the best ten he hasn't cut go out, kept ones first (DJ: "release them at noon actually. Even if I haven't approved"). On the page: `bpJudge` (the three buttons), `bpRev` (the list). Nothing can change after approval (use `SWAP`). `cuts` also shows what the picker gets wrong. `playsRemind` pushes once to his phones at 8:07 AM Central or the first hour after that it's ready (`told`), until noon.
- **Jan 1's set** was held back after it was out (4.80.2, `HELD` in the worker, `SPARES` in `bestplays.py`): whoever had ranked it kept it. Both can go after Jan 3.
- **No failed plays** (4.79.5; DJ, Jan 2, on "Wemby fails a self-lob attempt"): `NEVER` only had "missed" and "misses", and the prompt didn't say so. Now both do.
- **Swapping one clip** in a list that's out, when DJ asks: `SWAP` in `bestplays.py`, `{day: {out: in}}`, the new one from that day's `plays/in-<day>`. The next tick does it once.
- **The backup:** the fixed rules below still pick ten, and theirs go out if Claude fails or takes over 45 minutes. `TRY` in `bestplays.py` has past days picked once to compare; the answers are in the tick job's log.
- **The rules' picking** (`scripts/bestplays.py`, run by `tick.py`): once all of yesterday's games (Central) are over and the last one began 3 hours ago (or from 5 AM), it reads every game's ESPN clips and keeps up to 10. Free, fixed rules, no Claude. Saved once to `plays/<day>` and never changed, so everyone ranks the same list. Under 5 good plays: retried until noon, then no series that day.
- **What scores well:** buzzer beaters, winners, overtime, go-ahead and late scores, returns, one-handed and trick plays, 40+ yard scores, close games. ESPN's stock lines ("big-time swat", "gets the and-1") score low. At most 4 from a league unless nothing else is left. No limit per game or player (DJ, Jan 1). Two clips of one play count once (`same`). `REMAKE` makes a saved list again on purpose (Dec 31's, at DJ's request); ranked plays no longer on it drop out of the rankings. Fights, injuries, interviews and recaps are never used.
- **Try a day:** `python3 scripts/bestplays.py 2026-12-31` prints the list with scores and saves nothing.
- **The line under a play** ("Put the Mammoth ahead 2-1", the clock): only when the headline can mean exactly one play in ESPN's play-by-play. Never guessed.
- **Server** (`worker/best-plays.js`, POST `/api/best-plays`): `get` and `rank`. Rankings are in `users/plays-<day>` (the test account's in `users/plays-test-<day>`). First place 5 points, then 4, 3, 2, 1. Names go out for friends only, and nothing about today's rankings until you've saved yours.
- **On the phone** (`294-best-plays.js`, `152-best-plays.css`): opened from its row in the bell's list (`bpBell`), full screen: watch each play in the order it happened and like any number, then pick up to five in order, then the results (DJ, Jan 1: "watch each one, be able to like them, then at the end select my top ones. Showing the thumbnail or highlight and brief description to jog memory"). In the list, liked plays come first, and each has its picture (tap to watch it again and come back), the moment and the score. Seen plays, likes and an unsaved ranking are kept on the phone (`slate-bp`). The `cu-` names are left from Catch Up stories, which DJ had removed on Jan 1 (4.52.2).

- **The video** is the phone's normal player with its own controls (DJ, Jan 1: "control the embedded video like usual but it should auto play"). It starts by itself with sound; the player's sound button is remembered (`slate-bp-sound`). Before 4.52.1 clips started muted. Swipes work beside the video only.
- **Buttons:** Like bottom left, Previous and Next bottom right, Close top right (DJ, Jan 1), kept clear of the folded camera and iOS's clock by `--cut`.
- **Where it opens:** only the bell (DJ, Jan 1: "Remove best plays from explore"). The row stays all day: it opens the plays, then the picking, and the ranking once you've ranked. It was a card on top of Explore before. The card's "No. 1 from the day before" line went with it.
- **The rules:** DJ edits them by asking in chat. He chose that over a settings page.

- **Starting over:** `FRESH` in the worker clears one person's ranking, likes and watched plays for one day (DJ's for Dec 31, at his request).

## Known limits
- Soccer never makes the list: ESPN has no soccer play clips, only talk and recaps.
- NBA clips often have no score line, because ESPN doesn't say which dunk or three a clip shows.
- Clips play from espnmedia-cdn.akamaized.net, which cloud sessions can't reach: checked with a stand-in video, real clips need DJ's phone.

## Waits
DJ's highlights feed idea (plays from every game with the live score, any time of day) comes after this one.
