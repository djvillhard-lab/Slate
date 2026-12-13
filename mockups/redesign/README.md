# Slate redesign mockups (not part of the app)

DJ asked for a full visual redesign (Dec 12, 2026). This folder holds the audit and three directions for the main slate
screen. Nothing here is loaded by the app, and nothing in `src/` changed.

- `index.html`: the diagnosis, the three directions as live frames, and the recommendation.
- `a.html` Rundown (keeps Midnight and Archivo), `b.html` Marquee, `c.html` Press Box: self-contained, open on a phone.
  Add `#duo` to see the folded Duo's camera cut-out and the clock under the hammer.
- `python3 mockups/redesign/build.py` rebuilds them from `src/` and `slate-snapshot.raw.json` (the test account's real
  slate, Sat Dec 12, 2026, 9:10 PM CT, read from the live app with `scripts/shots.py --readonly`).
