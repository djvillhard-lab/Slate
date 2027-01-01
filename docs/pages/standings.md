# Standings page (3.234.0, Dec 12 2026)

DJ (Dec 12): "Remove all the standings from all games ... standings needs a new place and new methods to get to that
page, which should make it very easy to view standings for all sports and leagues", then "And tournaments". 3.232.2
removed them from All games; DJ picked concept A of three (https://claude.ai/artifact/Hc4SLHp66KkejN5PEtTAe3): a page
under the hammer. B (a bar button opening a sheet from any page) and C (an Explore tab) were not picked.

## What's built
- View `standings` (`#view-standings` in body.html), drawn by `renderStandings` in `src/app/135-standings-page.js`.
  Reached from the hammer row (N3_MORE, 4 buttons now; `.n3-row` is 292px wide in 101-three-pages.css), the Classic
  menu (`#nav-standings`), `openStandings(lg)` (team page "Standings", matchup "Full standings"; `SDG_HOME` true).
- Top: league logo row (`stdOrder`: your teams' leagues, then today's, then the rest), then a Tournaments row
  (`STD_TOURS`, each only in its months): College Football Playoff (Dec, Jan), Champions League table (Sep to Jan),
  MLS Cup bracket (Oct to Dec). The pick is kept in localStorage `slate-std`.
- Tables: `sdgRender` in 132-standings.js (unchanged rules). MLS Cup: 133-brackets.js. Both redraw via `sdgRedraw`.
- CFP bracket (`cfpRender`): seeds from ESPN rankings ("College Football Playoff Seedings"), games from the CFB
  scoreboard `seasontype=3&groups=80` whose note says College Football Playoff. Fixed bracket 8/9→1, 5/12→4, 6/11→3,
  7/10→2; 1 and 4 sides meet, 2 and 3 sides meet. A known game opens its matchup via `rgOpen(rgFromEvent(...))`.
  The final moves above the bracket once both teams are set.
- From the hammer: bar shows and no swipe Back. Opened from a team page or matchup: Back shows (n3BarOn checks
  `state.backTo`) and a swipe goes back; the logo rows (`.std-strip`) never swipe.

## Live soccer tables (3.235.0, DJ Dec 12: "Ensure soccer tables are live, in the same way FotMob does it")
- 3.235.1: full soccer table (PL W D L +/- GD Pts, `sdgCols(lg, true)`), zone color bars from ESPN note colors (`r.zc`) with a key under the table; Box Office EPL keeps 3 columns.
- `sdgLive` in 135 (called from sdgRender): ESPN's table counts finished games only, so each game "in" on the league's
  scoreboard (`slvLoad`, every minute while live) is added as if it ended now, then the group is re-sorted (points, GD,
  goals for, ESPN order). Zone notes stay with the places. Dots: `.sdg-lv` w (accent) / l (live red) / d (dim), per
  DJ's FotMob screenshot. Finals are never added (ESPN already has them). Checked against FotMob on Dec 12: identical.

- 3.253.12: league/tournament pickers are a wrapping grid (all leagues visible), the pick uses aria-current (designs restyle aria-pressed buttons; Press Box made a cream block), dark-variant logos only on dark looks.

- 3.267.0 (DJ Dec 17: "Need a college football playoff bracket. And AP top 25 standings"): Rankings row (`STD_POLLS`, ids ap-cfb/ap-cbb/ap-wcbb kept in SDG.tour) drawn by `apRender` from ESPN /rankings (the AP poll, cached 30 min). CFB/CBB tables get "Playoff bracket ›" / "AP Top 25 ›" links (`.std-go`). The CFP bracket itself shipped in 3.234.0.

## Open
- No NBA Cup bracket (ESPN marks no knockout games; the Cup final was Dec 11). Champions League knockout bracket,
  NFL playoffs and March Madness are next candidates, each after DJ's OK.
- The native Duo strip has no Standings button (needs an iPhone build); the hammer row covers it.

## 3.267.2 (Dec 17): one row of league tiles
DJ: "Shouldn't be its own rankings filter. Should show when cbb cfb or wcbb is selected from the already existing filters", then "Same with tournaments. Doesn't need to be its own filter".
- No Tournaments or Rankings rows. CFB, CBB and WCBB open on the AP Top 25 with a `.seg` switch AP Top 25 / Conferences; CFB adds Playoff (the CFP bracket) in Dec and Jan. `SDG.tour` now means the view inside a college league ("ap" default, "conf", "cfp"); `stdView()` reads it.
- Champions League is a league tile (after Premier) in its months (`stdLgOk`); MLS Cup is reached by MLS's own Table / Bracket switch.
- A team page's Standings link sets "conf" so a college team lands on its conference table. Old saved `slate-std` tours are moved to the matching league.

## 3.286.1 (Dec 20): Standings card on team pages
DJ: "From a team page, should see their standings in their league". `sdgTeamCard` (132-standings.js) draws the team's own table under Schedule on the team page, the team lit (matched by ESPN id, then name): division for NFL/NHL/MLB, conference for NBA and college, whole league for soccer (live dots, zone colors). "Full standings ›" opens the Standings page (college at Conferences). Replaced the small Standings link under the team name. Table drawing is shared through `sdgBox`.

## 3.307.0 (Dec 26): golf leagues
PGA Tour, LPGA, TGL, DP World, Champs Tour and LIV are league tiles after the others, drawn by `glfRender` (166-golf-leagues.js) with their own
`.seg` switch (standings or money, then schedule). What each has and why: `docs/pages/events.md`, 3.307.0.

## NHL playoff picture (3.331.3, Dec 29, 2026)
- Nate's feedback: the NHL's Playoff picture showed the top 8 by points per conference. ESPN's `playoffSeed` for the NHL is points-only, so it is not the real format.
- Now (`sdgNhlWild` in 132-standings.js): per conference, each division's top 3 (from the `level=3` read), then "Wild card" for everyone else with the playoff line after 2. The division holding the conference's top seed goes first.
- If the two ESPN tables don't match up, or the divisions haven't loaded yet, the plain conference tables show with no line, so the page never shows a wrong line.

## 4.24.0 (Dec 30, 2026): places on cards are live
DJ: "Make sure the soccer and other sports standings are shown correctly and in real time on matchup cards". The place on a card was written by the morning build (slates.py) and never changed, while the record beside it did.
- `136-live-places.js`: `plcApply` (called by `recApply`, so every game `games()` hands out) sets `awayStanding`/`homeStanding` from the same ESPN table as this page, soccer games in play included. The morning's place stays in `Stand0`; the Slate rules read that (`standNo`), and Claude is told the place by finished games only (`plcOfficial`).
- `plcSweep` runs with the score check: the table is read once per league on the day shown, every 10 minutes while that league plays, once a minute for 15 minutes after a final (`plcDue`), else every half hour. College cards show no place, and its table is 6 MB, so it is never read. Earlier days keep the places they had.
- `slvCount` (split from `sdgLive`): also counts a finished game until ESPN's table has it (by games played), ignores playoff and knockout games, and breaks MLS ties by wins. Points, then goal difference, then goals gives exactly ESPN's order in the five big leagues and both European league phases (checked Dec 30). La Liga and Serie A's head-to-head tiebreak isn't worked out during a game.
- The record on the card is ESPN's and changes at the final; the place moves during the game. A tight card (iPhone, two columns) still drops the place first so names aren't cut (3.121.11).

## 4.25.4 (Dec 30, 2026): the championship is part of the playoff bracket
Drew's feedback: the final sat below the bracket. `cfpRender` now draws four columns in `.cfp-sc`, which scrolls sideways when the bracket (462px, wider with larger text) doesn't fit; `CFP.x` keeps the place through a redraw, and `.cfp-sc` is on the no-swipe list in 280-ios-bridge.js. Once both finalists are set, the final also still shows on top.

## 4.25.5 (Dec 31, 2026): short conference names everywhere
DJ: "Use SEC for conference name instead of southeastern. Do that convention for all".
- `confShort(name)` in 132-standings.js is the one list for the page; it matches `CONF` in `scripts/slates.py` (what games carry in `awayConf`/`homeConf`). Add a new or renamed conference to both. `standShort` does the same for ESPN's "11th in Eastern Conference".
- `sdgParse` groups carry `name` (short, shown) and `full` (ESPN's, only so Ask Slate can match a typed full name).
- Pro divisions keep their names (Pacific Division), except baseball's, which read AL East and so on.
- 4.26.1: the summaries Slate writes follow the same rule (one sentence in `RULES`, worker/index.js).

## 4.30.0 (Dec 31, 2026): Darts
DJ: "Pull in world darts (PDC) to standings page". A Darts tile after golf (`dartsStd` in 167-darts.js): Bracket (the World Championship from the last 16,
`DARTS_DRAW` = match ids in the PDC's draw order, on the CFP bracket's styles) and Rankings (PDC Order of Merit from Wikipedia, `/api/darts?v=rank`, read every
6 hours, with the page's own "as of" date). Next year: new `DARTS_DRAW` with the new match list. Check with `shots.py standings --darts-demo over`.

## 4.39.0 (Dec 31, 2026): NFL playoff race
DJ: "Can you ensure accuracy in showing nfl playoffs stakes and standings".
- Checked: the NFL's own tiebreakers, run over all 240 games played, gave ESPN's 32 seeds exactly, and 141,000 made-up finishes agreed with every clinched and eliminated mark. ESPN's table is right; the mistakes were in what Slate said about it.
- `nflRace` (100-highlights.js) is the one source: the card's line (`nflStake`), the morning email (slate-kit.js, built by `scripts/email_kit.py`) and the write-ups (`worker/stakes.js`) all read it. It adds to ESPN only what records prove: division still open, only way in is the division, gap to first when it can be passed on record. Anything that hangs on a tiebreaker is left out, never guessed.
- `sdgClinch` (132-standings.js) puts ESPN's mark in words under the team's name.
- The News write-up gets no standings facts (its run is near the 50-request limit); it relies on its searches.
- A saved preview keeps the stakes from when it was written, until someone taps Regenerate.

## 4.40.0 (Dec 31, 2026): what a win clinches
DJ chose "Yes, add it" on the card "Add what a win this week would clinch for NFL teams?".
- `scripts/nflclinch.py`, run by tick.py from Dec 8 to Jan 14 whenever a result changes the standings, saves `live/nfl-clinch`. A clinch is listed only when proved: every open game that matters is tried (win, loss, tie), and strength of victory or anything later always goes against the team. So it can miss one, never invent one.
- Checked: the Week 17 list matched CBS's published win-and-in scenarios exactly (7 teams), and over 300,000 random finishes of real and made-up seasons gave no wrong claim.
- `nflRace(d, wins)` adds `win`; the line is `nflStake`. It drops off when the team's record changes or ESPN marks it clinched. `NFL_WINS=file node scripts/lines_check.js` shows the lines with a saved list.
- Not done: clinches that need help from another game, and what a loss would end.
