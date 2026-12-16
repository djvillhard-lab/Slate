# Technical architecture (summary)

Detail lives in README.md ("How it works"), docs/STANDARDS.md and CLAUDE.md. Marcus keeps this summary short.

## Stack (confirmed)
- **App:** one generated `index.html` built by `build.py` from `src/` (≈80 numbered JS files sharing one scope,
  CSS in `src/styles/`, markup in `body.html`). No framework, no bundler, no npm dependencies in the app.
  `sw.js` offline copy, `version.json` reload trigger. Strict CSP: no inline handlers.
- **Hosting:** Cloudflare Workers with static assets from the repo root; deploys on every push to `main` (~1 min).
  Worker (`worker/`) does `/api/*`: Claude summaries (workflow), alerts, saves via `save_doc`, weather, depth charts.
  Crons every minute. Free plan: 50 outside requests per run (keep under 35).
- **Data:** Supabase, one `docs` table of JSON documents; RLS everywhere; public key reads shared data only.
- **Jobs:** GitHub Actions `tick.yml` runs `scripts/tick.py` every 10 min (scores, odds, standings, to-do list).
  Claude scheduled tasks write previews and recaps. `checks.yml` runs budgets and gitleaks.
- **iPhone:** `ios/` SwiftUI shell + widgets + Watch, Xcode Cloud → TestFlight. Bridge: `280-ios-bridge.js` ↔
  `ios/Slate/WebModel.swift`.

## Live scores
Phone polls ESPN for live games only, stops in the background; ESPN GETs shared in flight (012-espn-once.js);
Lock Screen and alerts from the worker about twice a minute (Web 3.237.1). docs/pages/tick.md, live-speed notes.

## Known technical debt (confirmed unless marked)
- **index.html at its size budget:** 2,292 / 2,300 KB stored, 689 / 710 KB sent (budget.py, Dec 16). SLATE-004.
- **Supabase egress** went over the free 5.5 GB in Dec; cut to ~2 GB/mo in 3.208.2. DJ decides on Pro late Dec.
- **Opening the slate makes 4 /api/save calls** (speed-security notes; not yet explained).
- **Watch can't self-refresh soccer scores** (keys AWAY|HOME after the soccer home-first swap); needs an iOS build.
- **ESPN depth charts lack CORS**: phones can't read them directly; proxied via `/api/depth`. shots.py can't catch
  CORS gaps (cloud Chromium can't reach ESPN directly).
- **Design drift:** each page's "Known drift" list in docs/DESIGN.md.
