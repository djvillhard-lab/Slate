# Suggested for you and Worth a look: thumbs up and down

Code: `src/app/185-thumbs.js` (storage, learning, buttons, Settings panel), hooked into `src/app/180-worth-a-look.js`
(`gameSuggestions`, `liveSuggestions`, `walBlock`, `suggestionBlock`), Settings row in `src/body.html` (`#fb-head`)
rendered from `230-settings.js`, styles at the end of `src/styles/070-ux-review-3.css` (shell.html was held by another thread, so no new style file).

## Done (3.57.0, Nov 16, 2026)
- 👍 / 👎 on every Suggested for you card (left of Add to slate) and every Worth a look card (where the ✕ was).
  👎 hides the game (logs the old "skip" so it's gone for the day) with a top Undo. 👍 lights up; tap again to undo.
- Stored per person in `data/users/<uid>/feedback` (`{v:1, list:[{v:±1, t, d, id, src, tag, league, start, away, home,
  *Short, *Conf, *Rank, nat}]}`), last 300 within a year. Drew and Doug's go to `u/<id>/feedback` through the
  existing save path. No database change was needed.
- Learning: each thumb teaches features (team, league, college conference, the suggestion's reason tag, late/early
  start, national TV, ranked-vs-ranked or no ranked team). Weight = sum of ±1 halving every 45 days. Score change =
  sum of coefficient × weight (team 6, reason 5, league/conf/time/ranked 3, TV 2), each weight capped at +2 / −3,
  total capped at +15 / −40.
- Variety guards: likes lift at most 15 and a game still needs its own reason; a team with net ≥ 2 likes gets a
  "You gave X a thumbs up" reason; Suggested for you shows at most two games per league; old thumbs fade.
- Two net thumbs down on a team (not one of your teams) keeps its games out of both sections. Worth a look also drops
  a game when the thumbs push it down by 20 or more.
- Settings › Thumbs up and down: summary, More of / Fewer of chips, Start over (with Undo).

## Testing (Nov 16, 2026)
- On a light Monday nothing reached the 45 bar (the best was 40), so both sections were empty. 3.57.1 added a temporary
  per-phone test switch (bar 25, up to five; Worth a look took any live game), and 3.58.1 removed it after DJ rated 7 games.
- DJ's 7 thumbs (2 up: two women's/late college games; 5 down: unranked national-TV men's college, an event, NHL, a live
  game) taught: fewer college games with no ranked team, men's college hoops, NHL and "Spotlight" picks; more women's
  hoops and late starts. A conference can net to zero when one team in it is liked and another disliked (Big Ten here).

## Specific beats broad (3.59.1)
- DJ didn't want a few thumbs down on weak national-TV men's college games to stop those games being suggested.
  Now: teams count from the first thumb (coef 6); categories (league, conf, reason tag, time, TV, ranked) ignore the
  first 2 net thumbs (FB_FREE), count at most ±2 after that, coef 2 (TV 1), and all categories together are capped at
  ±8 (FB_BROAD_CAP). "No ranked team" was dropped as a feature. Settings lists only features that actually bite.
- Spotlight (national TV) suggestions get +10 in a league with affinity ≥ 8, so they reach the 45 bar on their own.
  On Nov 16 that put Alcorn State at Maryland and WKU at Tulsa in DJ's Suggested for you (46 each).

## Thumbs only on Suggested for you (3.60.1)
- DJ: thumbs up should add the game to the slate, and Worth a look should keep just + and ✕. So: 👍 = fbSet(+1) +
  logAct accept + toggle() (its "Added to slate" toast; undo = the ✓ on the slate). Add to slate button removed.
  Worth a look's ✕ is restored as before 3.57.0 (logs "skip" only, hides for today; no learning). Its scoring still
  uses fbAdj, so thumbs from Suggested for you shape it.

## Open / ideas
- Thumbs on the rule-picked slate cards themselves weren't added (they'd clutter every card); the rules decide those.
- Forgetting a single chip in Settings (tap to remove) if DJ wants finer control.

## Settings sub-page (3.61.0)
The "Thumbs up and down" row now sits on Settings > Slate and games (see `docs/pages/settings.md`). Ids and behavior are unchanged.

## Worth a look: which games, league by league (3.134.0, Nov 26, 2026)
DJ asked for more specific Worth a look rules for college and other leagues (only ranked teams, power conferences…).
- Settings > Slate and games > Worth a look: under the league chips, "Which games, league by league" lists each picked
  league that has choices, as `.rchoice` chips (same chips as the Slate rules page, 44px tall here). "Every game" = none picked.
  Picks are OR'd: a game shows if it fits any one.
- Stored as `state.walRules.by = { ncaaf: ["ranked", "power2"], … }`. The old `walRules.ranked` switch ("College: ranked
  teams only") is gone; when `by` hasn't been saved yet and `ranked` was on, the three college leagues read as ["ranked"].
- Choices (`walOpts` in 180-worth-a-look.js): college = a ranked team, ranked vs ranked, a top-10 team, a power conference
  team, power vs power, rivalries. Power = SEC, Big Ten, Big 12, ACC, plus Notre Dame in football and Big East in hoops
  (`WAL_POWER`, `walPower`; conference names come from slates.py's CONF map). NBA/NHL/WNBA = top N (TOP_N) teams, both
  winning records, rivalries. NFL = both winning records, division games, rivalries. MLB = winning records, rivalries.
  EPL = top of table, Big Six, derbies; FA Cup = Big Six, derbies; UCL/UEL = giants, English club, knockouts, derbies;
  other soccer = top of table, derbies; Internationals = USA, big nation, games that count. Tests reuse MATCH and rivalOf.
- Applies to live games not on your slate (`liveSuggestions` via `walLgPass`). Games on your slate keep their tag regardless.
- Open: "playoff contenders" is approximated by both winning records (no playoff-odds source). Rivalries only cover the
  RIVALS list in 180-worth-a-look.js; add pairs there if DJ names more.

## Suggested for you hidden, Worth a look off by default (3.173.2, Nov 26, 2026)
- DJ: "Remove suggestions [for slate games]. I need to think about that more." Since 4.0.8 the code (with the thumbs and their Settings row) is in `docs/retired/suggested-for-you.js`. Before: `SUGG_SLATE_ON = false` in
  180-worth-a-look.js makes `suggestionBlock("slate")` return nothing; the Thumbs up and down row in Settings is hidden
  with it (thumbs only live there). Suggested rules on the Slate rules page are untouched. Set it to true to bring it back.
- Worth a look defaults to OFF. `walOnFor(r)`: a Settings choice made from 3.173.2 on is saved as `walRules.on2` and wins;
  without it, profiles `dj` and `bro` (Drew) keep the old meaning (on unless `on === false`), everyone else (Dad = `dad`,
  new people, `tester`) is off. Profile id comes from localStorage `slate-user` (empty = dj). No one's saved data was changed.

## Suggestions button on Today's Slate (3.236.0, Dec 12, 2026)
DJ: a button that shows other games today worth adding that the slate rules didn't pick, the biggest games plus ones with a
good story, each tagged with why, only when tapped, easy to add, closing goes back to the slate.
- Code: `src/app/173-slate-suggest.js` (button `ssgBtn`, list `ssgList`, sheet `ssgOpen`/`ssgFill`/`ssgClose`), styles
  `src/styles/124-slate-suggest.css`. The button sits left of Sort in `.sl-sort-row` (170-slate-page.js); with no games on the
  slate it gets its own `.ssg-row`. Not on past days. `slSortPlace` drops the ride onto the heading line when the button would
  touch the heading's words, so sorted by league the pair gets its own row.
- Reasons: `suggReasons(g, cx)` in 180-worth-a-look.js (pulled out of `gameSuggestions`, which still uses it) plus, in the
  sheet: live drama from `walEval` (Close finish, Upset watch, Big night; whatever Worth a look's own settings are; unranked
  college games off national TV rank 15 lower), "Storyline" from `pvNote` (the slate's 📰 News notes, 60+), and "Biggest club
  in the world" for any Manchester United game (DJ's Dec 2 rule). Quiet reasons (a ranked team, top-N team, winning records,
  national TV, Spotlight, an early cup round) fill the list to 14 after the strong ones.
- No score bar. Up to 18 strong games, filled to 14 with quiet ones, at most 3 per league while others qualify, at most 4 live.
  (DJ, Dec 29: "a few more suggestions listed"; before, 6 strong games hid every quiet one, so Dec 29 stopped at 8, now 14.)
  Big clubs and Heavyweights are soccer only: "New Mexico" had matched Mexico.
- 4.0.2 (DJ, Dec 29: "Expected to see Illinois basketball game today in suggestions"): the Game of the day (`gotd` on slates/<day>)
  always leads the sheet, past habits, thumbs and league limits, unless it's on the slate or was removed or ✕'d that day. A top 5
  team is never a quiet game. Opened before the college parts load, the sheet refills when they arrive (`ssgWait`). "On now" and "Coming up" headings.
  Skips games on the slate, games DJ took off it, games ✕'d in Worth a look today, and thumbs-down vetoes (fbAdj).
- The + on each card is the normal `toggle()`; a capture listener remembers the id (`SSG.kept`) and redraws so it stays, ticked,
  until the sheet closes. Feed buttons are hidden on these cards (they covered the TV line and the +). Close, tap outside or Esc.
- App tour: new "Suggestions" stop after "Sort the slate".
- Open: no thumbs in the sheet (adding already teaches `logAct("add")`). Storyline only appears once that league's news notes
  have loaded this session.
- 3.236.1 (DJ): the button is just the ✦ icon (round, 36pt, 44pt tap area). The sheet ignores the right safe-area inset
  (the folded Duo's old side column) so its content runs to the right edge; the sheet starts below the camera.
- 3.241.1 (DJ: "add league/sport to matchup cards in top left corner… add the other tags directly on the matchup card rather
  than above. It's hard to follow"): cards use gameRow's `{ league: true }` league line; the main reason is the card's corner
  tab (`.ctag.ssg-ctag`, accent tint, red tint for live drama); a second reason is a small tag in front of the why line
  (`p.hl.ssg-in`, inside the card before the tray), which replaces the card's usual one-liners. Line is ink, red only for live drama.
- 4.12.0 (DJ, Dec 29): the day's big games (`slates/big`, the same five as Explore) lead the sheet after the Game of the day; see discover.md "Big games".
- Dec 29 (DJ: "Worth a look games should show their real one liners, not some short version"): Worth a look cards and Suggestions
  cards keep gameRow's own one-liners. Worth a look has no reason line now (the tag says it); `WAL_ON` lists its games so
  110-box-score.js polls and redraws them like slate games. In the sheet the reason is `p.ssg-in` above the one-liners, left out
  for live drama and when a News line already says it; `ssgLines()` redraws the open sheet when a line arrives.

## Learning from adds and take-offs (4.23.0, Dec 30, 2026)
DJ: "Slate should learn from the user what they add to the slate, but also what they remove! This would be valuable in suggestions to
the user and helping them with their perfect slate rules." Code: `src/app/186-slate-habits.js`, the log in `180-worth-a-look.js`.
- The log (`data/users/<uid>/activity`) keeps only what you settled on. Undo, putting a game back, taking off one you had just added and
  Back to default slate forget the entry (`actUndo`, `actDrop`). Before, a game taken off and put back stayed logged as taken off, and one
  added then taken off as added. Taking off a finished game isn't logged. Clear slate never was.
- Suggestions and Worth a look: an add counts like a thumbs up and a take-off like a thumbs down (`habThumbs` into `fbWeights`), with the thumbs' own
  caps and 45-day fading: teams count from the first one, whole leagues or kinds only past two. A team is held back at two or more take-offs and
  more take-offs than adds, never one of your teams. The Game of the day still leads whatever you took off.
- `habKey(g)` = the one rule choice that put a game on; saved on each take-off as `by`. Nothing for your teams and players.
- `slatekept` (per person): once a day, how many games each rule choice put on that you left on, 30 days, counts only. Without it "6 of the last 8" can't be said.
  It starts empty on Dec 30, 2026, so ideas from take-offs need at least three days of use.
- The log also keeps this phone's last two days in localStorage (`slate-act-new`), put back into any older copy read later; the open Duo's sides share it.
- Room for 400: the oldest opened games go first, never adds and take-offs while there are opens.
- Ideas for rules: docs/pages/rules.md. The best one also sits at the top of the Suggestions sheet.
