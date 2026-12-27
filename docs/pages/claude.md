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
- `POST /api/explain {pass, ev, pid, path}` (worker/index.js; the instructions, facts and check live in `worker/explain.js`): reads the ESPN summary
  itself, finds the play (`explainFind`, same ids as the feed's data-id: drive plays, plays, soccer commentary `c<sequence>`, key events), asks Claude
  Sonnet 5.5, no search (Haiku 5.5 was tried first and got rules wrong), saves `live/calls-<ESPN event>` `{plays: {pid: {text, at, v}}}`
  (public read via the `live/` prefix). Never rewritten: a second tap returns the saved one, free.
- **3.309.3 (DJ, Dec 27: soccer VAR should be "more about the exact VAR decision in this case? Less about what VAR is"):** `varFacts` in `worker/explain.js` reads the decision,
  which way it went and why from ESPN's plays around it. "Goal awarded" / "decision cancelled" = the first call was changed; "Goal confirmed" / "decision confirmed" = it stood.
  The name in brackets on "VAR Decision: Goal" isn't always the scorer (it was the assister on Coventry's), so the scorer comes from the goal play. ESPN never says why a goal that was
  later given was first ruled out: the text says no reason was listed, never a guess. `VAR_HOW` replaces the usual three parts, and `explainCheck` turns away a lesson on what VAR is.
  3.309.4: the score on "VAR Decision: No Goal" is the score before and after (the ruled-out goal was never in it, 15 of 15 checked); `explainCheck` turns away any other score.
  Soccer explanations are version 5 (`xcV`, same in `151-explain-call.js`), other sports 3. Card titles come from `scVar` in `147-live-feed-soccer.js`.
- **3.299.4 (DJ, Dec 25: "This explain this call has the 'wait' in it", "dumb this down a little so that anyone can understand it", keep names):**
  GB at CHI's pass interference read "Wait—the enforcement must be exact", started over and stopped mid-sentence. Cause: low effort left Claude
  working out the yard line in the answer itself, and the server saved whatever came back, cut at 600 characters.
  - Claude now gets ESPN's own penalty, down and spot before and after, and full names from the box score (`fullNames`: a tagged name on its team, any other
    only on the team with the ball, only when exactly one player fits), so it has nothing to work out. Medium effort.
  - The answer is three required parts (structured output: who did what, the rule, what it changes), shown as one paragraph, written for someone who has never watched.
  - `explainCheck` runs before anything is saved or shown: a missing part, an unfinished sentence, over 90 words, thinking out loud, talk about "the text", I/we,
    the flagged player's name missing, a repeated sentence, or a yard line ESPN doesn't give. Rewritten, told why; then an error, and the failed try doesn't use one of the 10.
  - 3.299.5: the first live test invented a first name ("Keisean" for K.Raymond) and a basket, and rambled about a soccer score. Now: names also looked up on the
    other team, `explainCheck` turns away a first name ESPN doesn't give, high effort, and a second Claude read (`explainReview`) compares the finished text with
    ESPN's facts and the rule before it's saved. Up to two rewrites.
  - `XC_V` (worker/explain.js and 151-explain-call.js, **change both together**) hides explanations from older instructions; those plays show the button again.
- **Button place (3.300.x, DJ, Dec 25: "bottom right of the live card, to not make the card any bigger"):** it sits over the card's empty bottom right corner.
  `xcFit` measures the words, tags and faces on each card and takes the first of `XC_FIT` that covers nothing and leaves the height alone: "Explain this call", "Explain",
  the same small, the card's tags moved up beside the score, only the sparkle, just above the players. Only a card with a quarter recap, or no room at all, keeps it on its own line.
  Checked at +0 height on folded, unfolded and iPhone, four designs, smallest and largest text. The button's own messages say Slate, not Claude (DJ, same day).
- The app reads that doc when the feed opens and at most once a minute while it's open (`xcLoad`), so everyone sees explanations others asked for.
- Cost: about 1 to 3 cents a play (writing plus the second read; more when it is rewritten). Counts as 1 of the tapper's 10 a day.

## Open
- The other ideas on the list (What to watch now, Catch me up, Best bets case, race explainer, player take, series history, quiz, Ask Claude, Simple mode recap, budget) wait for DJ.
- XC_FROM (3.240.1, hid explanations by date) was replaced by `XC_V` in 3.299.4.

## Learn more on Explore stories (3.262.0, DJ Dec 16, 2026)
- `src/app/208-story-learn.js`: `slLearnBtn(x)` on dvBreaking, dvStory (under the card) and dvTile (inside the source line) in 204-discover.js; no button on number cards (`x.value`) or game cards. Styles `styles/129-story-learn.css` (button = the `.cl-re` Claude button; sheet = the usual sheet, full height).
- Sheet: Write it (nothing runs before) → `POST /api/learn {pass, key, title, url, text}` (worker/index.js): Sonnet 5.5 with up to 3 web searches, low effort, JSON `{bg, why, next}`, passed through `tidy` (no "I"/"we"). Saved to `live/learn-<key>` (public read), read once per story when the sheet opens.
- Key = `slKey`/`learnKey` (two FNV-1a hashes of the story's ESPN/Athletic link, else its headline). The server recomputes it, so a key can't point at another story. **Change both together.**
- Wait: `SL_WAIT` (client) = `LEARN_MIN` (worker), 720 min. Before that the server returns the saved one free; the sheet shows "Rewrite in X h" dimmed and a tap toasts the time. Counts toward the 10 a day and the daily budget.
- Fix (DJ, Dec 16 evening: "Doesn't fill the popup and text can scroll right and left"): the sheet fits its content (max full height) and `.sl-body` has `overflow-x: hidden` (the `.cl-re` button's 44-point `::after` stuck out 4 px).

## 3.270.6 (Dec 20, 2026): cost fixes from the Dec 19 audit
- A refusal (`stop_reason: "refusal"`) comes back from askClaude like a too-long answer (`tooLong` + `refused`): its cost is logged as failed (doesn't use one of the 10) and the step isn't retried.
- The 3.85.0 "old way" retry on a 400 is gone: it dropped `effort: low` and ran at full effort. A 400 now fails with the API's reason.
- Still open (suggested, not done): the Haiku and no-effort routes use `web_search_20250305`; both models take the newer search tool. Measure cost per write-up before switching.

## 3.299.1 (Dec 24, 2026): stakes are named, and players who are out stay out
DJ, on Texans at Eagles ("Houston still has something to play for"): "it doesn't say what that is". Houston was already eliminated.
- Cause 1: Claude got only the card's "9th in AFC". `worker/stakes.js` `raceOf(game)` now reads ESPN's standings (`?level=3`, one request inside the write-up's own run, only when someone taps) for NFL, NBA, WNBA, NHL, MLB and the soccer leagues: clinched/eliminated, games from the last spot and the division lead, or points from each zone. College, playoff and knockout games, and a table that doesn't match the teams' records give nothing, and Claude is told to say nothing about chances. NHL and WNBA get no "games out" (their playoff formats aren't a simple cut).
- Cause 2: ESPN's game summary lists only five injuries a team, so Barkley (injured reserve) was missing and still listed as the rushing leader. `trimEspn` reads the leader's own `status`, puts him on the injury list and takes him off the leaders.
- `worker/factcheck.js`: `stakesWrong` drops vague stakes (nothing named in that sentence or the next) and an eliminated team written up as alive; a sentence or a Players to watch entry with a player listed Out/IR is dropped unless it says he's missing. The sentence splitter no longer breaks at initials ("C.J. Stroud"). Checked on all 91 write-ups saved in December: only the two bad Texans lines are dropped as vague.
- `PREVIEW_V`/`CL_PV_V` are 5, so older previews can be rewritten at once. `RECAP_V` stays 4.
- Limit: a player who is out but is neither in ESPN's five nor a season leader can still slip through.

## 3.300.1 (Dec 25, 2026): only injuries that matter
DJ, on "Boston is without Amari Williams" (1 game, 3 minutes this season): "him being out isn't even worth mentioning in the preview, other than the injury report."
- `trimEspn` sends each listed player's ESPN id and position (`inj`). `worker/injuries.js` looks up their season-by-season stats inside the write-up's run (14 players at most, one request each) and splits the list. Kept, with games and minutes beside the name: a regular this season, or a regular last season who has been hurt since (Jimmy Butler, Puka Nacua). Everyone else is taken out of the facts.
- The bar (`matters`): in a quarter of the team's games, plus 12 minutes a game (basketball) or about 2 touches or 1.5 tackles a game, sacks and picks counting for 4 (football). Last season's regular: 20 games at 24 minutes (basketball), 40 games at 15 minutes (hockey), 8 games (football), 100 games or 20 pitching appearances (baseball).
- `factcheck.js` drops a sentence naming a barely-used player (his name can still come from a web search) unless it also names one who matters, and any "no injuries" or "fully healthy" line.
- `PREVIEW_V`/`CL_PV_V` are 6. The matchup page's injury report is ESPN's own list and is unchanged.
- Limit: ESPN has no useful stats for football linemen, so they stay on the list and Claude judges from its searches.
