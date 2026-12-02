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
