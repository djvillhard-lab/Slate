# Slate tick (scripts/tick.py, .github/workflows/tick.yml)

The 10-minute job: scores, odds, start times, standings, work/D for Claude, Box Office facts, alerts.

- Dec 6, 2026 (3.219.1): Supabase reads (`sb_read`, used by `sb_get` and `sb_fields`) try three times, 3 and 6 seconds apart, on timeouts, dropped connections and 5xx answers. If all three fail, `SupabaseDown` ends the run with a GitHub warning and exit 0, so no failure email; the next run is 10 minutes later. Cause: four runs on Dec 3, 08:13–13:13 UTC, died on one Supabase TLS handshake or read timeout. No other tick failures in the run history.
- Open: `sb_put` already retries once and only prints on failure. `slates.py` has its own `sb_get` without the retry; it runs inside try blocks, so it can't fail the job.
