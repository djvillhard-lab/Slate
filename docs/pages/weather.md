# Weather on game cards (Web 3.241.0, Dec 13, 2026)

DJ asked (Dec 12): a small icon on football game cards for the game's weather, kept current; a dome when it's indoors; otherwise sunny, snow, rain, cold, windy and so on. Minutes later: soccer too, and baseball. (He waived the one-sport-first rule for this.)

## What's built
- `src/app/046-weather.js`: all of it on the phone. `wxLearn` (called from `recLearn` in 040-live.js) keeps each game's stadium from the ESPN scoreboards the app already reads: town (`city,region,country`), kickoff hour (UTC), `in` (indoors), and ESPN's own forecast where it has one (football only: AccuWeather condition number and temperature, no wind). It's keyed by league, team and Eastern date, for both teams.
- `wxAsk` (every 10 s from livePoll; each town and hour asked at most every 5 minutes) asks `/api/wx` for outdoor games in the next 7 days or on now, when the forecast is over an hour old. Answers are kept in localStorage `slate.wx` (3 days).
- `wxOf(g)` picks one icon by priority: snow > storms > rain/drizzle > wind (sustained 15 mph or gusts 25) > cold (32° or below) > sky (sun / moon at night / partly cloudy / cloudy or fog). Indoors = dome.
- Card (3.243.0, DJ: "part of the lines of text on the right side"): `wxCorner` (end of gameRow in 150-game-row.js) appends a `.s-wx` line (icon + temperature; dome alone) as the last line of `.g-side`, under the TV channel. DJ saw it above the clock and below the channel (/mnt/project-files/weather/weather-spot-options.png); below keeps the clock on top. Tried and dropped: by the time (3.241.0), by the top-right tag (3.242.0), bottom-right corner (clashed with the Feed button, never shipped). Suggestions re-runs it. Explore's `dvGame` cards keep the icon in the header before `.dv-kind`. Upcoming and live only.
- Quick look: `venueLine(g, cls)` in 110-box-score.js puts the short weather on the venue's line (only when `cls` is passed, i.e. the tray).
- Matchup page: `wxReport` (a Weather section in 140-game.js under the line and bets): kickoff conditions, feels like (shown when 3°+ off), wind with direction and gusts, rain/snow chance, then hours through the game (football/baseball 4, soccer 3). /api/wx sends `f, p, wd` and `hr` (the next 3 hours) since 3.242.0 (edge cache key wx/v2; phone storage v2).
- Dome icon: DJ saw five options (/mnt/project-files/weather/dome-options.png) and kept the original (Dec 12).
- Styles: `src/styles/126-weather.css`. Icons are line SVGs in `--muted`.
- Server: `worker/weather.js`, `GET /api/wx?v=town~YYYYMMDDHH;...` (max 40). Open-Meteo geocoding (kept 30 days at the edge, misses 1 day) + one multi-location forecast request. At most 30 new towns per run, so it stays under Cloudflare's 50 outside requests; a partial answer isn't kept and the phone asks again. Whole answers kept 30 minutes.
- Indoors: ESPN's `venue.indoor` for football and baseball (true for retractable roofs too: Rogers Centre, Daikin Park, Chase Field, Globe Life Field, Tropicana). Soccer has no flag: `WX_ROOF` lists roofed grounds (BC Place, Mercedes-Benz Stadium, Johan Cruijff ArenA, Veltins-Arena, Merkur Spiel-Arena, Stade Pierre-Mauroy / Decathlon Arena, Principality, Bernabéu). Add names there.
- Checks: `scripts/shots.py ... --wx-demo` answers /api/wx with made-up weather (every icon in turn), since the sandbox can't reach Open-Meteo. Baseball was checked against ESPN's Sep 15, 2026 scoreboard in node (domes right, outdoor parks asked).

## Open
- Explore's game tiles and the Board don't show it.
- Hockey and basketball are always indoors, so they're left out on purpose.
- A retractable roof shows the dome whether it's open or closed (no source says which).
