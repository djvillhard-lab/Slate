# Stats page (3.311.0, Dec 27 2026)

DJ (Dec 27): "Need a spot in slate for league wide stats". Asked where, he picked "Its own Stats page" (its own hammer row button) over a
Standings / Stats switch on the Standings page.

## What's built
- View `stats` (`#view-stats`), `renderStats` in `src/app/138-stats-page.js`. Reached from the hammer row (5 buttons now, `.n3-row` 346px),
  and the Classic menu (`#nav-stats`). Same swipe and Back rules as Standings.
- One row of league tiles (Standings' `.std-strip`, no golf), a Players / Teams switch, a card a stat: top 3, then "Show top 10" (players),
  "Show all" (teams) or "Show top 25" (college teams). Your teams are lit and always listed in Teams, wherever they rank. Kept in `slate-stats`.
- `lsMine`: in college the whole name must match (`isFav` matches any part, so Kansas lit Arkansas State).
- Fetched only for the league and side on screen, kept an hour. `/api/leaders?lg=&p=players|teams` -> `worker/lgstats.js`.

## Where the numbers come from (checked Dec 27)
- Players: ESPN's leaders file (top 10). MLB matched MLB's own leaders, NHL matched NHL.com.
- Teams: ESPN's all-teams file, ranked by `lgstats.js` (ESPN's ranks are wrong). Points for and against matched the standings for every NBA,
  NFL, NHL and FBS team. Men's college: 361 of 365 matched; for Little Rock and Northwestern State the standings were wrong and this file
  right (added up from game scores); Lindenwood and Missouri State were one game short in the file.
- `conference=50` on that file = Division I only (365 men's, 357 women's teams). Without it the list is 700 schools and stops at 400.
- NFL passer rating: ESPN ranks a 2-game quarterback first, so it's re-ranked with the NFL's minimum, 14 passes a team game.
- NHL save % and goals against average: only goalies NHL.com counts (ESPN lists some short of the games minimum). NHL.com down = no card.
- Soccer: goals and assists from ESPN's site API. Shots, shots on target, saves and yellow cards are saved hourly by GitHub
  (`scripts/soctranks.py`, doc `leaders/soccer`), because ESPN's core API refuses Cloudflare. Team shots, xG and possession: `tranks/soccer`.
- Left out as wrong at the source: PER, MLB opponents' average. Out of season = last season's final numbers, and the page says so.
- Check: `node scripts/leaders_local.mjs nba players`, `python3 scripts/soctranks.py players`, `scripts/shots.py stats`.

## Pictures (4.54.1, DJ, Jan 1 2027)
- Rows use `.rk-fw` at 40px with the face filling it (before, a 36px face sat in the corner of a 44px box). Ask Slate's rows share it.
- Soccer faces: `lsFace` tags the row, `plFaces(root, who)` (122-box-office-epl.js, shared with Box Office) fills them from `/api/photos`.

## Compare players (4.57.0, DJ, Jan 1 2027)
DJ: "Button at top, select league, and search for player names. Also include list of players beneath with a smart dynamic suggestions".
- `src/app/139-compare.js`: `cmpButton()` tops the Stats page and opens `#sheet-cmp` (Back closes it: `cmpBack` in `goBack`, after the player page).
- Suggestions (`cmpLists`): nobody picked = followed, the day's games, your teams, season leaders. One picked = followed in the same role, that day's opponent,
  closest numbers (`cmpFar`: every scored stat against the league's highest, the headline stat counts 3 times, another position counts against), same team, leaders.
- Data: `scripts/cmpstats.py`, run by tick.py, saves `compare/<league>` every 3 to 12 hours (daily out of season, 40 seconds of work a run at most). `/api/leaders?lg=&p=all`
  passes it on unread and keeps it an hour. ESPN's all-players files are 3 to 15 MB, too big for the phone or Cloudflare. 10 to 150 KB reaches the phone.
- Checked Jan 1 against the Stats page's own leaders: about 1,000 numbers in 13 leagues matched; one WNBA average was rounded differently by ESPN (2.8 and 2.9).
- ESPN traps: college football's all-players file has blank stats, so its numbers come from the core API's top-1,000 lists; the NHL's file has no team names;
  soccer has no such file, so each club's squad page is read (MLS between seasons: last season's squads).
- No winner is marked for minutes, attempts, innings and the like (flag "." in `cmpstats.py`).
- Between seasons (`lgstats.js`): MLB's leaders answer 500 with no year in January, so last year is asked for; MLS's list is empty, so it's made from `compare/mls`.
- Check: `python3 scripts/cmpstats.py --sizes`, `scripts/shots.py stats`.

### Fuller numbers and live games (4.61.0, DJ, Jan 1 2027)
DJ: "These stat comparisons are not good. Not enough stats, not valuable, and these qbs are live against each other right now too".
- Columns, rank rules and the live box's stats all live in `scripts/cmpstats.py` and travel in the file (`sec.c`, `one`, `live`), so adding a stat needs no page change.
  After changing columns, bump `V` there, `v=` in `cmpLoad` and the cache key in `worker/lgstats.js`, or phones keep the old file for an hour.
- Two sources: the league file has what's ranked; a picked player's full numbers come from ESPN's core API (`cmpOne`, 20 to 30 KB each, kept 20 minutes).
  Where both have a number they match: 3,583 checked in 14 leagues Jan 1, one off (ESPN's double-doubles for one women's player).
- College football: leaders lists only pick who; each player's own file (about 2,300, 18 seconds, every 12 hours) has the numbers.
- Ranks (`cmpRank`) are counted from our own rows, never ESPN's. Rates need enough tries (14 passes, 6.25 carries, 1.875 catches, 1 inning a team game...), averages 70% of games. Past 100th isn't shown.
- Live (`cmpLive`): today's game for either player, from the summary every 20 seconds, only while the sheet is open, the page is visible and the game is live. Final: "Today's game".
- Soccer reads season type 0 (all combined), which is what squad pages count; type 1 leaves out MLS playoffs.
- Left out as wrong at the source: ESPN's goalkeeper save % (Raya 36% with 36 saves and 16 against), attempts in the box, MLB opponents' average.
- A defender's section shows only when one of the two is a defender.

## Open
- Compares two players, this season only. Player pages open it with that player picked (4.58.0, docs/pages/players.md).
- Champions League team stats are goals only. No golf.
