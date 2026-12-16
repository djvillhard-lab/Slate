# Working on right now

Who is changing what, so DJ's and Drew's Claudes never work on the same page at once.
Rules: CLAUDE.md, "Before you start". Add your line and push it to main **before** writing code;
remove it in the same push that ships the work. A line older than 24 hours is abandoned and can be cleared.

| Who asked | Page or area | Files | Started (UTC) |
|---|---|---|---|
| DJ | shared: ios/ (folded Duo native side bar test, branch claude/project-thread-hank9t only, waits for DJ before main) | ios/Slate/RootView.swift, ios/Slate/WebModel.swift | 2026-12-16 03:20 |
| DJ | shared: 280-ios-bridge.js + three-pages bar (same side bar test, branch only) | src/app/280-ios-bridge.js, src/app/283-three-pages.js | 2026-12-16 03:20 |
| DJ | Covered-content fixes: slate New designs note, open Duo slate divider, All games empty status switch | src/app/238-designs.js, src/styles/097-panes.css, src/app/160-all-games.js | 2026-12-16 06:45 |
| DJ | Notifications: "Something special" alerts (player milestones) | worker/alerts.js, src/app/220-notifications.js | 2026-12-16 06:50 |
| DJ | Project status: heartbeat check (status page, server jobs) | status.html, worker/index.js, scripts/tick.py, docs/pages/status.md | 2026-12-16 06:55 |
| DJ | Slate: "watching too" tag on slate cards (Olivia) | src/app/172-cowatch.js (new), src/app/150-game-row.js, src/body.html (My slate settings row), worker/cowatch.js (new); worker/index.js route hook waits for the status row | 2026-12-16 06:55 |
