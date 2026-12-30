# Teams, team pages and Standings

## 3.174.0 (Nov 26): Standings moved to All games
- DJ: "Standings shouldn't be in teams page. Need a new spot for that." He picked "A Standings view inside All games" on a
  decision card (over its own hammer-row page, or only links from matchups and team pages).
- The Teams page lost its My teams / Standings choice (`sdgSeg` and `state.teamsTab` are gone); it is just your teams.
- All games: a "Standings" button in the Live row (after 2 columns, before Live; accent outline when on, never live red) sets
  `state.agStand` (not saved). `renderGames` calls `sdgGames(body)` first when `sdgShowing()`: the lit button, then
  `sdgRender` unchanged (league row, Playoff picture / Divisions, MLS bracket). The league follows the All games tab each time
  that tab changes (`SDG.agLg`), and the standings' own league row still reaches leagues with no games that day. Golf and F1
  tabs have no standings, so they show their events. The button also shows on a day with no games.
- `openStandings(lg)` (team page link, matchup "Full standings") turns standings on and opens All games with Back.
- The decisions below that say Standings lives inside Teams are replaced by this.
Last updated: Nov 18, 2026, 3.102.0
Code: `src/app/130-teams.js` (Teams page, team pages), `src/app/132-standings.js` (Standings tab; its styles are injected from the file as `#sdg-css`).

## Done
- 3.102.0 (DJ, from the Nov 18 competitor review): Standings tab on the Teams page. `sdgSeg` draws the My teams / Standings choice (`state.teamsTab`, not saved); `sdgRender` draws the league tabs (`SDG_LGS`), the Playoff picture / Divisions choice (`SDG_DIV` leagues; Divisions asks ESPN for `?level=3`), and one table per conference, division or league.
- Data: ESPN `apis/v2/sports/<path>/standings`, fetched by the phone, kept 10 minutes (`sdgLoad`). `sdgParse` keeps the first stat of each name (college repeats names for home, away and conference splits) and sorts by ESPN's `rank` (soccer) or `playoffSeed`.
- Playoff lines (`SDG_LINES`) are league rules, not stats: NFL 7, NBA 6 plus play-in at 10, WNBA 8, NHL 8, MLB 6. Soccer zone labels are ESPN's own note text (`sdgZone` shortens MLS's).
- Ways in: `openStandings(lg)` from the team page ("Standings" under the name) and the matchup's standings box ("Full standings", 140-game.js).

## Open
- A new person's My teams tab is still nearly empty (review item 10: offer popular teams).
- Brackets for other leagues wait for DJ to like the MLS one (his rule). Next candidates: NFL (seeds already in the standings; real bracket in January), College Football Playoff (12 teams, set Dec 6), NBA Cup knockouts (December), Champions League knockouts (February), March Madness.
- UCL, UEL and FA Cup are left out: group and cup formats need their own layout.
- MLB's clinch letters (ESPN `clincher`) and magic numbers aren't shown.

## Decisions
- Standings lives inside Teams, not as a new menu page: a new menu entry would need the Duo strip changed too, which is an iPhone build.
- No games-played column for soccer: it cut club names short on a regular iPhone, and W-D-L adds up to it.

## 3.108.1 (Nov 18): teams playing today for new people
- In `renderTeams` → `list()`: with nothing typed, no league picked and fewer than three teams followed, the result area lists up
  to 12 teams from the day's games (slate games first, teams already followed left out), using the normal `row(t)` with its star.
  Not "popular teams": Slate has no source for popularity, so it uses who is playing. The welcome walkthrough (232-welcome.js) already
  covers first-run team and league picking; Sign in with Apple needs an iPhone build and belongs to the Security thread.

## 3.113.15 (Nov 19): Claude's take expires after 24 hours
- DJ: Man United's take was still last Friday's. `TM_TAKE_TTL` (24 h) in 130-teams.js: a take older than that (or with no `at`)
  is hidden on the team page, with "Claude's take from <day> is more than a day old" and a "Write a fresh take" button.
- Decision: no automatic rewrite. Each take costs money and DJ's rule is that paid Claude runs only when tapped. The worker's
  12-hour share window (`SHARE_MIN.team`) is shorter than 24 h, so a tap on an expired take always writes a new one.
- Team takes now go through the ESPN fact check too (`teamFacts` in worker/factcheck.js turns the page's record and recent
  results into the preview checker's shape; dates in US Eastern).

## 3.118.0 (Nov 19): MLS Cup playoffs bracket
- `src/app/133-brackets.js` (styles injected as `#brk-css`). `sdgRender` calls `brkSeg(body, lg)` right after the league tabs: for a league in `BRK_LGS` with playoff games on ESPN it draws Table / Bracket (bracket first, `BRK.view[lg]` = "table" when picked) and the bracket.
- Data: ESPN scoreboard `?dates=YYYYMM` for last, this and next month (soccer won't take a date range), kept 10 minutes (1 minute while a game is live). Playoff games are picked by the season slug (`wild-card`, `round-one`, `semifinals`, `eastern/western-conference-playoffs---final`, `mls-cup`); canceled game 3s are dropped. Seeds = ESPN standings rank.
- Series: games grouped by ESPN's season type (each round-one series has its own) plus shared teams; wins counted from ESPN's `winner` flag (shootouts included). Tree slots follow MLS's fixed bracket (`slot1`: 1/8, 4/5, 2/7, 3/6; no reseeding). Later rounds before they're scheduled show the teams that already won the series feeding them, otherwise TBD.
- Tested on 2025's finished playoffs: `scripts/shots.py teams --espn-swap "dates=202610=>dates=202510,dates=202611=>dates=202511,dates=202612=>dates=202512,usa.1/standings=>usa.1/standings?season=2025"` (new shots.py option) plus an `--eval` that taps Standings, then MLS. It matched the real results (Miami beat Vancouver in MLS Cup).
- Decisions: the bracket sits in Standings, not a new menu page (that would need an iPhone build for the Duo strip). DJ picked MLS first (Nov 19) because it's the bracket being played right now.
- Open: a "Bracket" link from a playoff game's matchup page; other leagues (see Open above).

## 3.119.2 (Nov 19): DJ's bracket feedback
- DJ: "looks great". No matchup is open by default (`BRK.sel[lg]` starts empty; a tap opens, a second tap closes).
- MLS Cup moves above both conference trees once both finalists are set (ESPN's MLS Cup game has two teams, or both conference finals are won); at the bottom before that (`cupSet` / `cupBlock` in `brkRender`).

## 3.122.0 (Nov 22, 2026): "Generated by Claude <when>" on every Claude write-up
- DJ: "Everything in the app generated by Claude via buttons should show when it was last generated."
- One helper in `080-claude.js`: `clWhen(at)` ("today at 7:04 PM", "yesterday at…", weekday within a week, else "Nov 12 at…") and `clStamp(at, cls)` (a dim `.pv-at.cl-at` line, "Generated by Claude …"). Use it for any new Claude output.
- Team page: Claude's take shows the stamp (was "Written Sat 7:04 PM").

## 3.229.0 (Dec 11): open any game from a team's schedule
- DJ: "I need to easily be able to look at a teams recent games, and click directly into those matchups to see team and player
  stats", then on the team page: "I can't see more past games or click into any of these".
- Every Schedule row (Next and Recent) opens that game's matchup page (chevron at the right, 44-point rows). Recent shows five;
  "Show all <n>" lists the season's results newest first (`tm.allPast[key]`, not saved), "Show fewer" folds it back.
- The matchup page's Recent results tiles (141-preview-deep.js) open their games too; Back from a game opened that way goes to
  the game you came from (`RG.stack`, the goBack wrapper in 137-past-game.js).
- How: `src/app/137-past-game.js`. A game that's in the day's games opens normally. Any other game is built from ESPN's event
  (`rgFromEvent` for schedule rows, `rgFromTile` for tiles), id `rg-<league>-<eventId>`, flagged `g.rg`, kept in `RG.games`;
  renderGame falls back to `rgGame(id)`. Wrappers (same pattern as 288-panes.js): `bxFindEvent` returns the known event id,
  `scoreRaw` returns the event's final, and `gameClaudeCtl`, `shareBtn`, `mybChip`, `mybCard` return nothing for these games.
  No Add to slate either. Soccer picks the game's own competition from the event's league slug (or the tile's competition name).
- On an unfolded Duo a built game opens in the same pane (the other pane is a separate copy of the app and doesn't have it).
- Open: a built game doesn't survive a reload (the page falls back to the slate). Claude can't write a recap for one; a
  finished game's write-up only exists if it was on that day's games.

## 3.251.6 (Dec 15): rankings at the time of each game
- DJ: "schedule and recent games, show team rankings at the time of the game". `tmSchedRow` reads ESPN's `curatedRank.current`
  on each schedule event (the poll rank on that game; 99 = unranked, only 1-25 shown): the opponent's rank in small type before
  its name (`.tm-rk`, the `.tm .rk` style). 3.251.7: DJ had the team's own rank under the date removed. Styles are in
  137-past-game.js's `#rg-css`. Pro teams have no rank, so nothing shows. Upcoming games show the current rank.

## 3.269.0 (Dec 19): Team stats card
- DJ: "Show team stats on team pages as well". A Team stats card between Schedule and Player stats: the season's numbers
  as tiles (the player page's `.plr-tiles` look, condensed numbers), grouped per sport (`TS_SPEC` in `src/app/131-team-stats.js`).
- Data: ESPN site API `teams/<id>/statistics?seasontype=2` (regular season; out of season ESPN's default is playoffs or
  nothing; college football ignores the type). Soccer's site answer is empty, so soccer reads the core API
  `soccer/leagues/<slug>/seasons/<year>/types/1/teams/<id>/statistics`, the year from the site answer. Both CORS-open.
  Fetched in `tmLoad` with the rest of the page (`cur.d.tstats`), one extra request (two for soccer).
- Every tile is ESPN's own value. Nothing is divided or added here; a stat ESPN doesn't send is left out; 0 games = no card.
  Soccer xG tiles are ESPN's `avgExpectedGoals` (real, not estimated).
- Stat keys: "category.name" where ESPN repeats a name across categories (football `sacks`, `interceptions`; baseball).
- DJ raised the stored size cap to 2,400 KB for this (it was 0.2 KB from full); the gzip cap is unchanged.
- Open: ESPN sends no league ranks for these, so no "5th in the NFL" lines.

## 3.269.2 (Dec 19): college football results in the playoffs
- DJ: "Team page for college football doesn't let me quickly see their season game results". In the postseason ESPN's
  `teams/<id>/schedule` lists only postseason games (zero for a team not in a bowl or the CFP). `tmSched(lg, id)` asks
  for `?seasontype=2` too whenever the default answer's `season.type` isn't 2, and joins the lists by event id. Used by
  the team page (`tmLoad`) and the Teams list cards (`tmLite`). Soccer keeps its own fixture/result merge. NFL in January
  and NBA/NHL in the playoffs get the same fix.
- 3.286.1: Standings card under Schedule (the team's own table), see standings.md.

## 3.287.0 (Dec 20): league ranks on Team stats
- DJ: "Include league ranking for these stats shown". Each tile has a third line, "5th of 20" / "T-3rd of 30" (`<i>`, the player
  page's rank line). 1st = best; fewer-is-better stats are listed in `LOW` / `LOW_Q` in `worker/tranks.js`.
- ESPN's own team ranks (core API `rankDisplayValue`) are wrong: most NBA teams came back "1st" in 3-point %. So the worker
  ranks ESPN's values itself: `/api/tranks?lg=&team=`. US leagues: one `apis/common/v3/sports/<path>/statistics/byteam?limit=500`
  (every team, own and opponent splits; NFL defensive sacks = the opponent split's passing sacks). Soccer (3.287.1): the league
  table only (goals for, against, difference): ESPN's core API answers Cloudflare with 403, so shots/xG/possession have no rank. The league table is kept 6 hours.
- Not ranked: college basketball (byteam stops at 400 of 699 schools), UCL/UEL (36 clubs, over the request cap), and stats the
  byteam file lacks (NFL red zone TD %, NHL faceoff %). Tiles without a rank just show the number.
- `scripts/shots.py` answers `/api/tranks` from this copy of the worker (`scripts/tranks_local.mjs`) before it's deployed.

## 3.288.0 (Dec 20): every soccer tile ranked
- DJ said yes to ranks for shots, xG, possession and the rest. `scripts/soctranks.py` (run by tick.py every 10 minutes, works
  hourly) reads each club's core API stats from GitHub (Cloudflare gets 403) for the six leagues with team pages and keeps only the
  tile stats in `tranks/soccer` (~53 KB). `/api/tranks` reads just its league (`data->leagues-><lg>`) with the server key and
  merges it under the league table's own goals for, against and difference. Worker cache 1 hour for soccer.
- `python3 scripts/soctranks.py` prints what it would save.

## 3.312.1 (Dec 27): league ranks for college basketball
- DJ said yes to ranks on men's and women's college basketball team pages. `conference=50` limits ESPN's byteam file to Division I (365 men's,
  357 women's), which was the reason they were left out in 3.287.0. `CBB_KEEP` in `worker/tranks.js` keeps only the tiles' stats.

## 3.313.1 (Dec 27): players who left, on NFL team pages
- DJ said yes to "Add the same asterisk to the stats tables on team pages?". `tmMoved` marks them, using the answer `bxMoved` keeps
  (`110-box-score.js`); who left comes from `/api/moved` (rules and data traps in `docs/pages/game.md`). Every sport but soccer since 3.314.0.

## 4.13.0 (Dec 29, 2026): cup games on soccer schedules
- DJ asked if United's schedule had games outside the Premier League, then picked "Yes, with a competition tag". `tmSocSched` (130-teams.js,
  used by the team page and the Teams tiles) joins the league schedule with ESPN's `soccer/all/teams/<id>/schedule` (every competition; each event has `league.slug`).
- Traps: results need `?season=<the league's season year>` or a club with a winter friendly booked (Bayern), and MLS in the off-season, come back empty.
  `?fixture=true` is the upcoming list. The league's own list is still read first: it has the year, and the league record.
- `SOC_FRIENDLY` leaves out club friendlies and preseason cups (Emirates Cup, Joan Gamper). National team friendlies stay, labeled Friendly.
- `socComp(lg, league)` is the label ("" for the team's own league). A cup without a Slate tab (Carabao Cup, DFB-Pokal) opens under the team's league with
  `g.leagueLabel` set, so the matchup shows the cup's name; the box score comes from ESPN's `soccer/all`, which finds any event.
- Next's "Show all" is soccer only for now. One more ESPN request per soccer team than before.
- Slate's take gets the competition of each cup game (`comp`), so it doesn't call one a league game.
- Shootouts: ESPN's period 5 kicks are dropped from the goals (`socShoot`, 090-box-data.js); the result is the header's `shootoutScore`.
- Not changed: the hourly script's `team_facts` (scripts/tick.py) still reads league games only.
