# Supabase data use (egress)

Dec 2, 2026: Supabase emailed DJ that the "DJ V" org went over the free plan's 5.5 GB/month egress (grace period until Jan 1, 2027).
DJ chose: trim usage now, upgrade to Pro (~$25/month) in late December only if it's still over. Usage page: Supabase dashboard > Organization > Usage > Egress.

## What used it (measured Dec 2 with a byte counter around tick.py --dry, publishable key, shared docs only)
- `scripts/tick.py`, every 10 minutes (144 runs a day): ~950 KB of shared docs per run + ~100 KB private (alertsets, work, settings). ~4.5 GB/month. The biggest one.
  Whole docs read just for a date: news/athletic 173 KB, code/teamids 78 KB, events/catalog 30 KB, standouts yesterday+today 100-250 KB, moments' standouts 100 KB; slates.starts/ranks re-read the same day docs 2-4 times (~200 KB).
- `worker/alerts.js` runAlerts, every minute: alertsets/<day> (~42 KB on a 170-game day) + 6 prefs docs per person. ~2 GB/month.
- Phones (`src/boot/db-shim.js`): every 5 minutes and on every return to the app, every open shared doc was downloaded again in full (300+ KB on the slate); every live change was downloaded twice (once in the realtime message, again by notify()).

## What 3.208.2 changed
- tick.py: `sb_fields(paths, fields)` reads only top-level fields (`select=path,f:data->f`). Used for updatedAt/at/final checks and the alertsets compare (tick now saves `sig`, a hash, with alertsets; worker followNow deletes `sig` when it patches so the next tick rebuilds, as before).
- moments_work reads standouts/<day> only when a league still needs facts.
- slates.py: `_memo` per run; `sb_get` answers repeat reads from it, `sb_put` updates it; tick hands it the day docs it already read (`SL.remember`).
- worker/alerts.js: `getDocsFresh` asks for `path,updated_at` and reads in full only docs whose time changed since the worker's in-memory copy (MEMO). A cold worker reads everything once, as before.
- db-shim.js: onLive uses the realtime payload's row (falls back to a read if it's missing/too big); times normalized with fixAt(). recheck() = caughtUp(names+times) for shared docs + the private since-check.

## Estimate (monthly)
Before: ~6.5-7.5 GB (tick ~4.5, alert minute job ~2, phones the rest). After: ~1-1.5 GB (tick ~0.9, alerts ~0.1-0.3 depending on worker reuse, phones lower).
Not measured: the private docs (prefs/*, alertsets) can't be read with the public key, so their sizes are from the dry run's output.

## Open
- Check the Supabase Usage page around Dec 9 to confirm the daily egress dropped.

## Live speed (Web 3.237.1, Dec 12, 2026)
DJ asked for the fastest possible live updates. The path, measured Dec 12:
- ESPN's scoreboard and game summary are cached at ESPN's edge for about 10 seconds. A cache-busting query got nothing newer (NBA, CBB, 24 changes compared, median 0.1s), so don't add one.
- Phone: slate and favorite games' leagues every 10s (040-live.js livePoll), Live feed every 4s (145-live-feed.js), open box score every 10s. 3.237.1: other live games every 20s (was 60s), every 10s while on screen (All games, quick look, matchup, feed).
- Worker (Lock Screen live notifications, Board, score alerts): was once a minute. 3.237.1: runAlerts runs twice a minute, each pass a separate SELF request (`/api/alerts/run`, `?half=1` for the :30 pass) with its own 50-request allowance. High-priority APNs at most once a minute per notification (`hiPrio`, `p10`); other changes go at priority 5. Overlap guard `ALERTS_BUSY` per worker copy.
- Egress: the extra pass costs only the updated_at checks; the worker's own `prefs/sent-<D>` saves are kept in MEMO (putDoc) so they aren't downloaded again; bc/channels is read only when it changed.
- Cost of a CBB Saturday poll on the phone: 1.8 MB JSON (140 KB gzipped); ~7 ms parse + 4 ms matching on the test machine. Fine; revisit if taps lag.
- Open: iPhone side (would need DJ's OK): updating a running Live Activity from the page while the app is open; widget refresh is iOS-budgeted.

## Fast feed (Web 3.281.0, Dec 19, 2026)
DJ asked whether anything is faster than ESPN. Measured on live games Dec 19 (thread "Find live data faster than ESPN"): ESPN's core API (`sports.core.api.espn.com/v2/sports/<sport>/leagues/<league>/events/<id>/competitions/<id>/status` and `/plays`) showed the same clock and plays sooner than site.api's summary: NFL 18s, college football 8s, NBA 11s (clock) and 18s (plays), college basketball 9s (medians). `site.web.api.espn.com` is the same as site.api. CORS *, already inside connect-src (`*.espn.com`).
- `src/app/041-espn-fast.js`: `fastPull` (status + newest plays), `fastMerge` (puts a newer clock, score and plays into a site summary; plays only when they follow on from the summary's last play without a gap; football only into the drive in progress; soccer and baseball get the clock only), `fastAhead` (never steps the clock back).
- Live feed (145-live-feed.js `feedPoll`): asks the fast feed alongside every summary while the game is live; reads the 25-play page holding the summary's last play (about 29 KB).
- Cards (040-live.js `fastCards`): after each scoreboard check, up to 6 live slate/favorite/open games ask status + the newest play only (`limit=1`, play N = page N; about 3 KB a game). `fastLiveAhead` keeps a fast clock/score from being overwritten by the slower scoreboard. LIVE keeps ESPN's away/home order.
- Not switched: the worker (Lock Screen live notifications, Board, alerts; 50-request limit per run), box scores, odds (already core), news, clips, standings, depth charts, weather, photos (speed doesn't matter).
- Other feeds checked: NHL api-web.nhle.com 0-9s ahead of ESPN's site feed (one OT goal 26s), no CORS (would need the worker); cdn.nba.com refuses cloud requests (not timed); NCAA's live data is sdataprod.ncaa.com GraphQL with persisted-query hashes (fragile); MLB statsapi (CORS *) to time in March. Paid: SportsDataIO says 20-30s behind TV; Sportradar about $5-10k+/month, yearly contracts. Not worth it.

## Weather (Web 3.241.0)
No Supabase reads. The phone learns stadiums from ESPN scoreboards it already fetches and asks Slate's `/api/wx` (Open-Meteo) about once an hour per game; answers are cached 30 minutes at the edge and kept on the phone. docs/pages/weather.md.

## Speed review (Dec 12, 2026, Web 3.243.6)
Baseline and budgets: docs/STANDARDS.md section 7; re-measure with `node scripts/netcount.js`.
- 3.243.6: `_headers` caches `/fonts/*` for a year (immutable: never change a font file in place, add a new name) and `supabase.js`, `icon.png`, `icon.svg` for a day (stale-while-revalidate a week). A new `supabase.js` also needs sw.js's `SHELL` name bumped, because the service worker keeps its copy until then.
- 3.243.7: `fetchShared` in db-shim.js reads shared documents asked for within 30 ms in one request (`path=in.(...)`, 40 names at most each), like `fetchPrivate`. The slate's first load went from 20 database requests to 3 or 4. scripts/shots.py `--doc` swaps its fake row into a batched answer.
- `src/app/012-espn-once.js`: every `fetch` of a `https://site.api.espn.com/` address (string URL, GET, no abort signal) shares one request while it is in flight and for 3 seconds after it answers; each caller gets a clone. 3 s is under the fastest poll (Live feed, 4 s) and ESPN's own 10 s refresh. Before: three requests per scoreboard inside 0.2 s on the slate's first load. A new ESPN fetch needs nothing: it is covered by itself.
- Was open: the same ESPN scoreboard is fetched by more than one part of a page within seconds; nothing is ever deleted from the docs table.
- 3.253.4: worker/newsletters.js remembers the next due check in the worker copy (`NEXT_CHECK`), so the every-minute run no longer reads `news/newsletters` (8.8 KB) 1,080 times a day (about 280 MB a month). Looked at and left: the morning email's read every 2 minutes (it must notice "Send one now" quickly).

## Falling snow (3.302.0)
No Supabase reads. `/api/snowing`, a yes or no, at most every 15 minutes while the slate is on screen; one Open-Meteo lookup per map square every 10 minutes.
