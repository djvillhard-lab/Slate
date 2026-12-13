# Claude buttons (app-wide rules) and Explain this call

DJ's rule for every Claude feature (Dec 12, 2026): generation is a button someone taps; one tap updates it for everyone; then
a wait before anyone can generate again. A shared tap counts toward the tapper's 10 a day (DJ picked this on a card, Dec 12).
Ideas list DJ reviewed: https://claude.ai/artifact/RuJav7mSyEvgWHJfhPjNUh. DJ picked #1 and #4 ("Only one and four").

## Visible waits (3.240.0)
- `080-claude.js`: `CL_WAIT` (minutes) mirrors `SHARE_MIN` in worker/index.js; `CL_PV_V`/`CL_RC_V` mirror `PREVIEW_V`/`RECAP_V`
  (a write-up from older instructions can be rewritten at once, so it shows no wait). **Change both places together.**
- An ask carries `wait: {kind, at, v}` (gameAsk for preview/recap, the team page's tAsk). `clReNode` shows `clWaitBtn`
  ("Rewrite in 2 h 10 min", dimmed `.cl-wait`) while `clLeft(ask)` > 0; a tap toasts the time. No timers: the label is
  recomputed on the next redraw, and a tap after the wait is over opens the usual "Rewrite this?" confirm.
- `clFoot` adds "for everyone" to the stamp when the line carries a Regenerate (shared write-ups only).
- Moments (Box Office) has no rewrite once written, so it has no wait to show.

## Explain this call (3.240.0)
- `src/app/151-explain-call.js`, called from `fdSettle` (145-live-feed.js), so every sport's feed gets it. Styles `styles/125-explain-call.css`.
- Which plays get the button: `XC_WORTH` regex per sport on ESPN's play text and type (penalties, reviews, flagrant/technical/
  charge/goaltending, VAR/penalty/handball/red card, hockey penalties, baseball balk/interference). Plain fouls, offside, icing are left out on purpose (too many).
- `POST /api/explain {pass, ev, pid, path}` (worker/index.js): reads the ESPN summary itself, finds the play (`explainFind`, same ids as
  the feed's data-id: drive plays, plays, soccer commentary `c<sequence>`, key events), asks Claude Sonnet 5.5 at low effort, no search (Haiku 5.5 was tried first: it got the too-many-men rule wrong and wrote "power push"; the first test answer, NJ @ BOS Dec 12, still has those mistakes),
  saves `live/calls-<ESPN event>` `{plays: {pid: {text, at}}}` (public read via the `live/` prefix). Never rewritten: a second tap returns the saved one, free.
- The app reads that doc when the feed opens and at most once a minute while it's open (`xcLoad`), so everyone sees explanations others asked for.
- Cost: about 1 cent a play. Counts as 1 of the tapper's 10 a day.

## Open
- The other ideas on the list (What to watch now, Catch me up, Best bets case, race explainer, player take, series history, quiz, Ask Claude, Simple mode recap, budget) wait for DJ.
- 3.240.1: XC_FROM (both files) hides and rewrites explanations saved before 2026-12-13 00:18 UTC (the Haiku test answer with the wrong rule). The app can't delete docs; this is how a bad one is retired.
