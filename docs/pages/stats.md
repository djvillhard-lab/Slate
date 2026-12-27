# Stats page (3.311.0, Dec 27 2026)

DJ (Dec 27): "Need a spot in slate for league wide stats". Asked where, he picked "Its own Stats page" (its own hammer row button) over a
Standings / Stats switch on the Standings page.

## What's built
- View `stats` (`#view-stats`), `renderStats` in `src/app/138-stats-page.js`. Reached from the hammer row (5 buttons now, `.n3-row` 346px),
  the Classic menu (`#nav-stats`), Slate Labs' bar and Duo sidebar. Same swipe and Back rules as Standings.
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

## Open
- Team pages could show league ranks for college basketball now (`conference=50`); `TS_RANK` in 131-team-stats.js still leaves it out.
- Champions League team stats are goals only. No golf.
