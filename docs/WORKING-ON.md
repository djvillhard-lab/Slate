# Working on right now

Who is changing what, so DJ's and Drew's Claudes never work on the same page at once.
Rules: CLAUDE.md, "Before you start". Add your line and push it to main **before** writing code;
remove it in the same push that ships the work. A line older than 24 hours is abandoned and can be cleared.

| Who asked | Page or area | Files | Started (UTC) |
|---|---|---|---|
| DJ | A game: box score tables (football groups in one table) | `src/styles/040-components.css` (bxp-few), `122-box-headers.css`, `src/app/110-box-score.js` | 2026-12-27 22:06 |
| DJ | Live feed: Slate's read (football) | new `src/app/154-slates-read.js`, new `src/styles/141-slates-read.css`, new `worker/read.js`, `worker/index.js`, `145-live-feed.js`, `153-feed-extras.js` | 2026-12-27 22:09 |
| DJ | Players who left: every sport (team pages, matchup) | `src/app/130-teams.js`, `worker/moved.js`; then `bxMoved` in `110-box-score.js` once the box score tables row is gone | 2026-12-27 22:13 |
