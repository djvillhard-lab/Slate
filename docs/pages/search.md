# App-wide search
Last updated: Dec 29, 2026, 3.330.0

Code: `src/app/236-search.js` (its styles are in the same file, `FIND_CSS`, so no shared stylesheet is touched).
One line each in shared files: `240-chrome.js` (the magnifier `#btn-find` shows on every page), `270-wiring.js`
(it calls `openFind()`), `070-navigation.js` (`goBack` asks `findBack()` right after `plrBack()`).

## Done
- The magnifier at the top right of every page's header opens a sheet (`#sheet-find`, the same sheet parts as the
  player page) with one box: "Teams, players or games". On the open Duo each pane has its own.
- Teams: `teamSearch` (the built-in list), top 5, your teams first, then an exact name ("north carolina" = Tar Heels),
  then teams playing on the day showing. Star = add to my teams (`toggleFav`). Tap = team page; a college opens the
  sport it plays that day, else the starred sport, else men's hoops (as on the Teams page).
- Games: the day the app is showing (`visibleGames()`), every word matching the start of a team, abbreviation,
  conference, league or channel word (or TEAM_ALIAS, e.g. "mizzou"); live first, then by start. 6 shown, "Show all N".
  Tap = matchup. This replaces the old All games filter box (`#search`, now never shown; its code is left in place).
- Players: ESPN's free search `site.api.espn.com/apis/search/v2?type=player&query=` (CORS open), 300 ms after typing
  stops, 3+ letters, cached per query. Only leagues Slate follows (`FIND_LG`; national-team slugs go to `intl`).
  Tap = `openPlayer` sheet on top of the search; its Close or Back returns to the search.
- Back closes the search; every open starts with an empty box (DJ, Dec 30; it used to keep the last search).

## Ask Slate (3.330.0, DJ, Dec 29, 2026)
Questions and requests typed in the same box. Page: `src/app/237-ask.js`. Server: `worker/ask.js` (`POST /api/ask`).
- **Who:** DJ's account and `tester` only (`askOn()` on the page, `askOpen()` on the server; change both to open it up). When it
  opens to everyone: add a step to the app tour (`234-tour.js`) and decide if questions need their own daily limit.
- **Claude only returns a plan** (structured output: which game numbers, which rule id, which stat key, which page). It never
  writes a word or number people see, so it can't invent a stat, and feed text can't steer it. `askPlan` drops anything not on the list.
- **Why:** `askWhy` runs the engine's own tests (`ruleHits`, `MATCH`, `eventOn`, limits, added or taken off by hand).
- **Do:** every change is listed and waits for a tap; Undo restores rules, teams and the day's added/removed lists. Only the
  person's own slate, rules and teams. Changes to rules are tried on a copy first to say how many games they add.
- **Look up:** the Stats page's lists (`lgstats.js`) plus `EXTRA` in `ask.js`. Assist-to-turnover uses ESPN's own ranked order; if
  ESPN's order and the numbers shown disagree, there's no answer. Left out: college hoops assist-to-turnover (ESPN's list has no
  minimum), NHL time on ice (goalies come first), college rushing average (values missing). Current season only.
- **Wider (4.14.0, DJ: "Those are just examples", then "ask about slate games and rules and settings"):**
  - `games`: the games that fit a description, one game's score, time or channel (`askList`). The page sends each game's score and
    clock, or only "live"/"final" when the person hides scores.
  - A team (`askTeamCard`: next, last, record), a player (`askPlayerCard`: season line, next game) and a table (`askTable`) are
    answered in place from ESPN, with the team page's, player page's and Standings page's own loaders.
  - `setting` and the `set` action: `askSets()` lists every setting and alert it knows. A new setting goes there and in `HOW` in
    `ask.js`. Following a player: `player_add`.
  - Sample questions come from the day (`askExamples`), never a fixed list. A tap asks right away.
- **Plain search** also finds leagues, tours and tournaments (`findPlaces`): Explore's league page, a tour's standings, a bracket, or the Slate rule.
- **Still can't:** past seasons, careers, last N games, one game's player stats, comparing players, combined stats, injuries (it links the team).
- **Can't:** says so, shows the closest page, and "Send this to DJ" posts to `/api/feedback` with page "Ask Slate".
- **Another day:** "tomorrow" offers a button that opens that day and asks again, since games are read from the day showing.
- **Cost and limit:** runs on a tap or Return only; counts toward the 10-a-day cap (none for DJ) and the daily budget.
- **Never stuck:** every request goes through `findFetch`, which gives up (25 s for a question, 12 s for players). A new question
  replaces one still waiting, and closing the search drops it. Before, one question that never got an answer blocked every later one.
- **Testing without spending:** override `window.fetch` for `/api/ask` with `shots.py --init`.

## Open
- No recent searches and nothing shown before typing beyond a one-line hint.
- The native iPhone menu and the Duo strip have no Search entry (would need an iPhone build). The header icon covers it.
- Games only for the day showing, not upcoming days (a team's next game is on its team page).
- Checked with scripts/shots.py on folded Duo, open Duo and iPhone (teams, games, players, taps into matchup, team
  and player pages). Not checked on a real phone with the keyboard up.
- **Live check, Dec 30 (4.14.0):** ten new wordings, eight read right. Fixed in 4.15.10: an alert switched with `off` instead of `set` (`ONOFF` in `ask.js`), and "quit showing me <league>" when that league has no rule.
