# Events: golf and F1 (sports without two teams)
Last updated: Dec 31, 2026, 4.29.0
Code: `src/app/165-events.js` (data + card + All games sections + slate block), hooks in `160-all-games.js` (tabs in
`filterOpts`, a GOLF/F1 tab in `renderGames`, sections under the leagues on ALL) and `170-slate-page.js` (`evSlateBlock`
under the games, above Finished). Styles `src/styles/098-events.css`.

## Done
- Data straight from ESPN's free scoreboards in the browser (`evNeed(day)`): `golf/pga`, `golf/lpga`, `racing/f1`.
  Cached per day; refetched every minute while something is live (today only), else every 15 minutes. A change calls `liveRender()`.
- Golf: shown on days from the event's start to its end (ET dates; ESPN's dated scoreboard also returns it the Monday after).
  Position = ESPN's `order`, ties when totals match. Total = sum of the rounds' to-par (`linescores[].displayValue`),
  because the LPGA feed's `score` field disagreed with its rounds on Nov 19. "Thru N" = holes listed for the current round (PGA only has them).
- F1: shown on any day with a session (home time). Card lists all sessions; the leaderboard is the live session's running
  order or the latest finished session's order. No teams or gaps (ESPN's scoreboard doesn't give them). On the slate only
  on qualifying, sprint and race days.
- All games: GOLF and F1 tabs appear only on days with an event (a quiet tab would hit `LEAGUES[k].name` in 240-chrome.js).
  On ALL they fold like leagues (`COLLAPSED` by section title). Events don't count toward the 16/10 card caps.

## 3.119.1: Slate rules (DJ: "golf leaderboards should not show on slate page unless that tournament falls within slate rules")
- `state.rules.sports = { golf: {majors,pga,lpga}, f1: {race,qual} }`, kept by `normRules` (050-slate-engine.js) from `EV_RULES`.
  All off by default; the slate shows an event only when `evRuleOn(x)` says yes. All games always shows everything.
- Slate rules page: "Golf and racing" section after By league (`evRulesBlock`, cards in the league-card style).
- Majors = `GOLF_BIG` name regex (four majors, Players, Tour Championship, Ryder/Presidents/Solheim Cups, LPGA majors, CME).
- Server side (tick.py, alerts) doesn't know about events; they aren't in the stored slate or alerts.

## 3.121.2: men's and women's golf apart (DJ)
- Two sports: `golf` (Men's golf, PGA tab, `golf/pga`) and `wgolf` (Women's golf, LPGA tab, `golf/lpga`); both have `golf: true`
  in EV_SPORTS and events carry `x.golf`. Separate sections, Slate rules cards (majors / every event each) and slate sections.
- normRules moves an old `sports.golf.lpga` / `.majors` to `sports.wgolf` once.

## 3.178.0: made-for-TV golf (DJ: "4 pro golfers playing a match on prime video right now. Would've been cool for slate to know that")
- Why it was missed: ESPN's golf scoreboards (`golf/pga`, `lpga`, `liv`, `eur`) only list tour events. The Skins Game (Prime Video, Nov 27, 2026)
  wasn't in any; neither were last December's Showdown, Grant Thornton Invitational or PNC Championship. TheSportsDB isn't reachable from cloud sessions.
- So `GOLF_TV` in 165-events.js is a hand-kept list: each day's broadcast start (with time zone) and about how many hours it runs, channel(s), a
  one-line "what", and who's playing (pairs for team events). `evTv(day)` turns them into event cards (`x.tv`), added in `evList` (not cached, so
  Live/Final follows the clock). Card: "TV" tag, Live / Day N / start time, a "Playing" list (no positions or scores: no free source has them), Watch buttons.
- Slate rules: Men's golf → "Made-for-TV matches" (`sports.golf.tv`). DJ: on for everyone who had saved rules before 3.178.0 (normRules turns it on
  once and marks `tvg: 1`, so turning it off sticks), off for new people like every rule (welcome and RULE_DEFAULTS carry `tvg: 1`).
- In the list: Skins Game (Nov 27), Grant Thornton Invitational (Dec 11 to 13, Golf Channel then NBC). Left out until times are announced: Golf
  Channel Games (Dec 16, prime time, Golf Channel + USA, McIlroy's team vs Scheffler's) and the PNC Championship (Dec 19 to 20, NBC/Golf Channel).
  Where to look: golf.com / Golf Digest "TV schedule" posts, pgatour.com tournament pages. TGL is in ESPN's `golf/tgl` feed (team matches; not wired up yet).

## 3.178.2: Skins Game leaderboard (DJ: "Can you find a leaderboard for the skins game? And keep it updated in my slate?")
- No usable feed. ESPN: not in any golf league. theScore's public API (`api.thescore.com/golf/events/4030`) gives only status;
  its event pages (`pga/events/<id>`) stop at 2019 events. FOX Sports has a live to-par board (eventId 2957), but its data API needs a site key,
  which Slate isn't allowed to use. Neither shows skins or money. A probe route `/api/golf-tv` was added, then removed again in this release.
- So the card says "Started 9:00 AM" / "Starts …" (your time) and, once it's on, a "Live leaderboard" link (`board` in GOLF_TV) to FOX's page.

## 3.186.1: remove an event from the slate (DJ: "No way to remove the golf match today from my slate")
- Every event card on the slate (golf, F1, made-for-TV golf) has the games' x in its top row. Tap = the event's id goes in the day's
  `lineup.removed` (same list as games, saved per day on every device), toast with Undo. `evSlateBlock` skips removed ids.
- The Slate rules switch (Men's golf → Made-for-TV matches) hides them every day; checked that it does.

## 3.214.0: golf from ESPN's leaderboard, full leaderboard, your golfers (DJ: "ensure that Slate is accurately pulling PGA Tour golf tournaments, and all data available ... Need ability to select favorite players to show on slate, as well as see full leaderboard")
- Audit (Hero World Challenge, Dec 3; RSM Classic, Nov 22): the scoreboard has no cut status, so Slate's own ranking put cut players (2 rounds) among
  those who played 4 (RSM: Tyler Duncan -1, missed cut, ranked above Higgo +1). It also has no tee times, cut line, purse, course or money.
- `site.api.espn.com/apis/site/v2/sports/golf/leaderboard?league=pga|lpga&event=<id>` works from the browser and cloud (the `site.web.api` host
  is the one the proxy blocks). `evGolfLb` reads it per golf event in `evNeed` (scoreboard still finds the events; `evGolf` is the fallback).
  Per player: ESPN position, CUT/WD/DQ from `status.todayDetail`/`detail`, today's round + thru (`*` = started on 10), tee time (`status.teeTime`,
  shown your time), earnings when final, amateur. Event: purse, host course par/yards, defending champion, cut (only once made: `cutRound`,
  `cutScore`, `cutCount`), stat leaders (units added), full channel names.
- Card: course/par/purse line; closed = top 5 + "Your golfers" rows; "Full leaderboard (N)" = whole field, cut divider, star per row (44pt),
  then defending champion and stat leaders. Upcoming events show "The field and tee times" when ESPN has the field.
- Your golfers: `rules.golfers` [{id, name, sp}] (kept by normRules, max 40). An event with one of them comes onto the slate even with the tour's
  rules off (`evSlateBlock`). Slate rules > Men's/Women's golf lists them as chips (`evGolfersRow`, used in 190-rules.js); the golf rule counts as
  on while you have golfers; "Remove this rule" also clears that tour's golfers. `evRulesBlock` (old rules card) was removed in 3.293.1.
- Not used: movement arrows (ESPN gives them, left out for room), hole-by-hole scorecards, headshots, weather. Projected cut: ESPN doesn't give one, so none.
- Not done: alerts for your golfers (server doesn't know about events), golfers in the new user setup.
- scripts/shots.py now skips the once-only "Pick a username" page so test-account shots work again.

## 3.215.0: golf as a card among the games (DJ: "add men's golf as another matchup card, matching the other ones ... Add it for first tee time in the round, but include tv coverage time on the matchup")
- `evSlateItems(day)` (golf and wgolf tour events with a leaderboard tee time that day, on the slate by rules or your golfers) go into the slate's
  time list via `tgMix` in 170-slate-page.js, at `x.teeFirst` (earliest `linescores[].teeTime` that day). `timeGroups` draws them with `evGameCard`;
  `tgKind` uses `evDayKind` (upcoming before the first tee, live, "over" once ESPN's competition status is post for today's round). Done today =
  Finished group. `evSlateBlock(skip)` leaves them out of the bottom sections. League sort keeps the old sections. Live button counts them.
- Card: `.g.panel.ev-g` with the game card's parts (g-lg, .tm rows with the position in the chip box, `.nm` has `data-short` for the narrow-name fit,
  g-side status + channels, `p.hl` line). Tap = tray with the leaderboard (evCard's board, open) and remove.
- TV coverage: `GOLF_COVER` in 165-events.js, by ESPN event id, windows [start, end, channel] with time zones. ESPN has no times (checked scoreboard,
  leaderboard, core broadcasts). Fill in each week from golf.com "<event> TV schedule" / Golf Digest viewer's guide. Next: Q-School (Dec 10-13) if on TV.

## 3.216.0: card layout, one-liner, Finished (DJ: "top 5 on leaderboard on the left side, and up to 5 favorited golfers on the right side. Keeping the matchup card the same size ... Add a one-liner ... When the golf round is over for the day, add to finished games")
- `evGameCard`: `.ev-cols` = two `.ev-col` lists of `.ev-mr` rows (pos, `evLast` last name, thru/tee, total); g-side is absolute in the top line
  (static in the two-column slate). Open Duo lone card: line on the right (098-events.css). About 215px tall on the folded Duo vs ~190 for a game.
- `evLine(x, dk)`: lead (sole leader by N / share the lead / N tied), the day's low round under par; final = ESPN's lone "1" wins at total, by N or
  "in a playoff over" those level, plus earnings. Shown on the slate card and the All games card (not in the tray).
- `x.allDone`: every competitor still in it is post or not due out today → `evDayKind` "over" → Finished. ESPN's competition status alone lagged.
- Totals use the `scoreToPar` stat: `score.displayValue` lagged a round for players on the course (Dec 4, Schauffele).

## 3.217.2: round score on the golf card (DJ: "also show round score as well as total score")
- `evDayRound(x, r)`: the day's round to par (live `todayDetail` while on the course, else `rounds[todayRound - 1]` from the row's linescores)
  and its holes / F / tee time. After a round ESPN's status jumps to the next day's tee times, so the card reads the round's own line.
  Used by the card rows and the one-liner's low round.

## Open (DJ's order: golf, F1, then UFC, tennis, NASCAR)
- UFC: on hold (DJ, Nov 20). When it's a go: fight cards are head-to-head (`mma/ufc`, competitions = bouts with 2 competitors) and run every weekend.
- Tennis (`tennis/atp`, `tennis/wta`): off until Davis Cup / the Australian Open in January. NASCAR (`racing/nascar-premier`) back in February; reuses the F1 card.
- All games can't hide golf or F1 tabs yet (Settings' league list is built from `LEAGUES`). The Live button's count doesn't include events.
- `site.web.api.espn.com/.../golf/leaderboard` has richer golf data (cut line, tee times) but cloud sessions can't reach it to test.

## 3.307.0: golf leagues, TGL, and tournament cards the size of a game (DJ, Dec 26: "Golf leagues need to be added, and tournaments are no bigger than a regular matchup card on slate page. Include TGL as well. These should appear as their own leagues and show standings and such. And be included in slate rules as well.")
- `EV_SPORTS` ids: `golf` PGA Tour, `wgolf` LPGA, `tgl` TGL, `dpwt` DP World Tour (ESPN `golf/eur`), `champ` PGA Tour Champions, `liv` LIV Golf, `f1`.
  Each is a league in All games, in the league order page, in Standings and in Slate rules (all off by default). Not added: Korn Ferry (`ntw`).
- A golfer starred on any men's tour counts on all of them (`evFavSp`, saved as "golf"); the LPGA has its own list.
- Slate card (`evGameCard`) is the only event card on the slate now: one title line, top 3 on the left, up to 3 of your golfers on the right
  ("+N more" past 3), one line. This replaces 3.216.0's five rows, which stood 34 points taller than a game. The event's name wins over the tour's
  name when both don't fit. In two columns (`.sl2`) a tournament is one small card: name, top 2, round.
- TGL (`166-golf-leagues.js`): a match is drawn as a game card (`tglCard`), quick look has points by hole and the singles pairings. ESPN gives a hole
  a value only once it's played, so "Thru N" counts those. Built from the 2025-26 finished matches; the first live match is Dec 27, 2026,
  12 PM Central, so check live scoring then.
- Standings page (`glfRender`): PGA FedExCup and money, LPGA and Champions money lists (ESPN has no points for them), TGL table, and every tour's
  schedule. ESPN has no season table for the DP World Tour or LIV, and lists no 2027 LIV events (checked Dec 26, 2026).
- Not covered: alerts, the Board, the morning email and Simple mode don't know events, TGL included.
- To test off season: `scripts/shots.py lineup --readonly --golf-demo live|over|pre` moves a past golf Sunday and a TGL match to the day shown.

## 3.307.5 (Dec 27): add one by hand (DJ: "Can't add TGL matches to my slate")
All games' TGL, golf and F1 cards had no +, so only a Slate rule could put them on the slate. `evAddBtn` / `evToggle` add the event's id to the
day's `lineup.added` with the games; `computeSlate` skips `ev-` ids (they aren't games, so the day's game count and the Board leave them out).

## 3.311.1 (Dec 27): the live TGL card (DJ: "Show the team members during live TGL games as well. Unless there is something better")
- Card lines (`tglLine`), same shape as every game's: in italics the last hole's result and, in singles, the next pairing (finished: who won the triples and singles), then each team's players in its color.
- Checked during the first live match (Boston vs Motor City): score and holes match ESPN. ESPN's own status text said "Hole 15" after three
  holes, so it's never shown; "Thru N" counts the holes with a value.

## 4.29.0 (Dec 31): the PDC World Darts Championship (DJ: "I want to add it to slate", "favorite players and see their matches on my slate")
- `worker/darts.js` (GET /api/darts): order of play kept by hand from Dec 28 to the Jan 3 final, results read from Wikipedia's page
  (public API, one read a minute at most while a session is on). ESPN has no darts in any feed; other live score services need a paid key.
  4.29.2: the page writes each score as {{dart score|4|1}}, one table row a match. The answer's `live` = the page was read, `read` = how many
  matches have a score on it, `why` = what went wrong. Winners fill the next round. A row counts only if both full names and a possible score are in it, and set scores only when they add up.
- `src/app/167-darts.js`: read only on the tournament's days (`DARTS_DAYS`), every minute while a match is on. `evDarts` makes TGL-shaped
  matches (`x.m` = the darts match) that `tglCard` draws. Live goes by the clock and by the match before it being over; no score shows until the page has one.
- Rules `sports.darts` {post, every}, off by default like every sport. Starred players live in `rules.golfers` with sp "darts" (id = full name).
- Times: only a session's first start is official. Which semi-final goes first wasn't announced; the order on Wikipedia's page is used once it's there.
- Not covered: alerts, Board, morning email, Simple mode, rounds before Dec 28, live leg-by-leg scores.
- Next year: new PAGE, PLAYERS, MATCHES and DARTS_DAYS. Check with `scripts/shots.py --readonly --darts-demo pre|live|over`.
- 4.34.0 (DJ: "add more players to favorite for PDC"): `dartsStars` in Slate rules has More players: the world's top 32 (`?v=rank`) and everyone who played this year (`field` in /api/darts,
  read from the page's {{PDCFlag}} names by `fieldList`). Stars also on Standings > Darts > Rankings. A starred player with no match left shows nothing until the next
  World Championship, the only darts in Slate; the toast and the page say so. The shared stars list holds 160 (was 40). `renderRules` skips a background redraw while Find a player has the keyboard.
- 4.35.0: live scores from Bzzoiro's free account (Cloudflare secret DARTS_KEY; DJ picked it Dec 31, no paying). Tested Dec 31: 100 darts requests a day (header `"darts";q=100`, reset midnight UTC), live endpoints
  included. `liveRead` in worker/darts.js keeps one shared answer in Supabase `darts/live` (by pair of players, match ids, reads left, next read), reads only when someone has Slate open during play, one match at
  a time (`matches/<id>/` has sets and this set's legs), and spreads the reads left over the play left that day (`liveGap`). 429 waits for retry-after. The score that's further along wins, Bzzoiro's or Wikipedia's.
  Next year: the dates in `liveRead` and the Jan 1 gate in `dartsRoute`.
- 4.29.3: Wikipedia answers the worker with 429 at times (shared server addresses), so the last good answer is kept a day at the edge and by the page. `at` = when it was read.
- 4.36.0: a darts player's page (`dartsPlayer` in 167-darts.js, in the shared player sheet of 134-player.js), opened by `dartsTap` on names and flags. `/api/darts?v=all` = every match this year
  (the match number gives the round), `?v=player&n=<name>` = the facts box from their Wikipedia page, tried as "<name>" then "<name> (darts player)". Not on it: 180s and checkout rates (no free source).
  The name chips in Slate rules still star a player; they don't open the page.
- 4.37.0: one-liners (`dartsLine`, `dartsPast`, `dartsWon` in 167-darts.js). Facts are counted from the page's results by `addFacts` in worker/darts.js: p.f (this year's run before the match; only when every earlier
  match is on the page) and p.t (earlier World Championships, hand-kept in `BEFORE` from each player's Wikipedia page for the eight quarter-finalists). Next year: a new `BEFORE` and `YEAR`.
- 4.53.7 (DJ: the live line must not "contradict the score shown"; "maybe showing the time of last update somewhere"): Bzzoiro keeps a finished set's legs (three to someone) for minutes, sometimes beside a set score that has already counted it,
  so `legsOn` in worker/darts.js drops legs once a set is won (never adds a set from them). `m.at` = when a live score was read, from its own source; `dartsUp` shows it on the card, matchup, bracket and player page. Live scores are read about every 3 minutes.
- 4.56.0 (DJ: "Add betting lines for darts"): `?v=odds&id=q3` = one named book's match winner prices (`oddsOf`: Betway, Unibet, 888Sport, Bwin; no US book such as DraftKings in this feed), from Bzzoiro `matches/<id>/odds/`, kept in Supabase `darts/odds1`,
  read only when someone opens a match that hasn't started, every 30 minutes at most. Shown by `dartsCmp` as the last row (decimal prices written the American way). Bzzoiro's docs list darts under a $7-a-month add-on, but our free key
  answers (Jan 1): never buy it; if it starts answering 402 the row just goes away, and live scores fall back to Wikipedia. Tested alternative: none; OddsPapi's free plan (250 reads a month, DraftKings listed) would need DJ to sign up.
- 4.63.0 (DJ: "Add headshots for darts players"): `dartsPic` (167-darts.js) puts a TheSportsDB photo over the flag on cards (`tglBadge`), the matchup poster and the player page; the flag moves to the corner, or stays when there's no photo.
  Same path as soccer: `/api/photos?team=PDC darts` (worker/photos.js, exact name, one darts player only), `socPhotoGet`, framed by `socFace`. About 10 lookups every 3 minutes, so the rankings list and the bracket don't ask.
- 4.65.8 (DJ: "The darts player headshots are glitching"): faces are cut once (`dpCut`) and painted onto a canvas on every redraw (`dartsPicPut`), never a new `<img>`; 96px copies stay in localStorage `slate-darts-pics` (10 at most).
  Not seen in the cloud browser, only reasoned from how iPhones load images; ask DJ for a recording if it comes back.
- 4.48.0 (DJ: "Include world rankings by players"): the small number by a darts name is the WORLD RANKING everywhere (`p.r`, `m.r`; Bzzoiro's list, read once a day, kept in `darts/ranks3`),
  never the seed; a seed is only written out (one-liners, the tape's Seed row). Rankings in Standings = Bzzoiro's live order with money and moves from the PDC's Nov 29 list on Wikipedia.
  Holding a darts card opens Full matchup (`lpArm` in 150-game-row.js, shared with game cards). Fixed: the "game that's gone goes back a page" check in 070-navigation.js sent Full matchup
  straight back to the slate, since a darts match isn't in `games()`; it skips `ev-darts-` ids. DJ: the short preview's layout must not move.
- 4.42.5 (DJ): a darts card has no player taps, so a tap anywhere opens the quick look; the player pages open from the two names inside it (`.dt-hd`). Don't put `dartsTap` back on tglCard.
- 4.42.0 (DJ: the old quick look "isn't a good short matchup preview"): `dartsBody` = this match only: `dartsCmp` (same rows, same order, for both players), then Full matchup; over = legs by set only,
  the averages are in the one-liners. Nothing about other matches goes back in it. Full matchup = `dartsGame`, drawn inside renderGame when state.gameId starts "ev-darts-" (so Back and the panes work).
  Averages and sets come from `?v=all`, before this match only (`dartsRun`). Recent meetings: `?v=meet&id=q1`, Bzzoiro's archive, read once per match before it ends, kept in Supabase `darts/h2h`; the archive
  looks to start around 2025, so it says "recent" and never claims a first meeting. Undecided matches (`dartsOpenLine`, `dartsMaybe`, `DARTS_FEED`): both possible flags, when it's decided, who it could be.
