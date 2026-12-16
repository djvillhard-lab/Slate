# Working on right now

Who is changing what, so DJ's and Drew's Claudes never work on the same page at once.
Rules: CLAUDE.md, "Before you start". Add your line and push it to main **before** writing code;
remove it in the same push that ships the work. A line older than 24 hours is abandoned and can be cleared.

| Who asked | Page or area | Files | Started (UTC) |
|---|---|---|---|
| DJ | shared: ios/ (folded Duo native side bar test, branch claude/project-thread-hank9t only, waits for DJ before main) | ios/Slate/RootView.swift, ios/Slate/WebModel.swift | 2026-12-16 03:20 |
| DJ | shared: 280-ios-bridge.js + three-pages bar (same side bar test, branch only) | src/app/280-ios-bridge.js, src/app/283-three-pages.js | 2026-12-16 03:20 |
| DJ | Matchup page + quick look: Key plays clips (and trimming old News code) | src/app/140-game.js, src/app/144-game-video.js, src/app/150-game-row.js, src/app/203-news-front.js, src/app/204-discover.js | 2026-12-16 17:40 |
| DJ | Text size (all pages): only text grows, not whole pages | build.py, src/styles/030-duo.css, src/styles/106-text-size.css, src/app/287-simple.js, docs/pages/designs.md | 2026-12-16 17:50 |
| DJ | shared: 010-core.js, 020-look.js (text size scale) | src/app/010-core.js, src/app/020-look.js | 2026-12-16 17:50 |
| DJ | App tour becomes the Slate video (welcome's last page too) | src/app/234-tour.js, src/styles/115-tour.css, src/app/232-welcome.js, media/, scripts/shots.py, docs/pages/tour.md | 2026-12-16 18:05 |
| DJ | Explore: Learn more on story cards (Olivia) | src/app/208-story-learn.js (new), src/styles/129-story-learn.css (new), worker/index.js (/api/learn), docs/pages/claude.md; 204-discover.js hook lines via the Video clips thread | 2026-12-16 17:58 |
