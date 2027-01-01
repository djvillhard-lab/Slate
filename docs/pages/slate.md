# Today's Slate
Last updated: Nov 17, 2026, 3.77.0


## 4.50.0 (Jan 1, 2027): banners and the bell
With the bell (`231-bell.js`, `docs/pages/bell.md`), only a new iPhone version, a friend request and a Game of the day that moved are banners. DJ's Game of the day pick (4.77.0), the tour, picks reminder and Send feedback are in the bell's list. Without the bell the old order stands.

## Done
- 4.47.2 (DJ, Jan 1: "On finished slate, would still like to see the start time for each of the games"): `slDoneList` puts `.sl-st` ("11:00 AM · ") in front of
  Final in the card's right column, not a heading row, so cards keep their height. It is small and narrow on purpose: wider, it pushed long team names to abbreviations. Golf tournaments have none.
- 4.46.0 (DJ, Dec 31: "Find a better way to display when all games are completed. Too much unused space here"): when every game and golf event is over
  (and past the 10-minute hold), or on a past day, `allDone` in `renderLineup` draws `slDoneList`: one run of cards in start order, no time headings, no
  Finished fold. "Finished" (`.sl-done-t`) goes inside the buttons' row. League sort keeps its league headings, without times. Box score shares
  the `.hl-mu` line (`styles/150-slate-done.css`; Marquee, two columns and cards without that line keep the corner). On the unfolded Duo in Classic the wide
  last card has its lines in a third column, so its button goes there. While any game is live or to come, the Finished group is unchanged.
- 4.20.0 to 4.20.4 (DJ, Dec 30): LeBron's birthday banner and popup, that day only. DJ wanted it for everyone (Simple mode too), ahead of every
  other banner, up until its ✕ was tapped. Taken out Dec 31 on his yes; the code and how to bring it back: `docs/retired/birthday.js`.
- 4.0.8 (DJ, Dec 29: "Do both", raise the size limit for now and clear out unused code, then lower it again): app-wide cleanup, limit back at
  728 / 2,430 KB (757 / 2,527 since that evening, DJ's yes). How it was found: functions nothing can reach, pages nothing opens (Player rankings), style rules for classes nothing makes, and
  style settings the same selector always overrides later. Paused features live in `docs/retired/` now, each with how to bring it back.
  `pvStatAlts` is gone (only `scripts/lines_check.js` ran it). Looked dead but isn't: the old split layout (`isDuo`, 030-duo.css) still shows
  on the unfolded Duo while someone isn't logged in or is in the welcome. Next candidates: that layout, the Classic menu, designs (DJ decides in January).
- 4.28.4 (DJ, Dec 31): **Daily games** swap, DJ's picks: C'mon Ump! (cmonump.com) for Immaculate Grid, Career Path (futbolle.com/career-path) for
  Missing 11. He passed on Tipoff, Two-Minute Drill, The Heatmap and GroundIQ. The rest of the list is unchanged.
- 3.328.1 (DJ: "After selecting a daily game, fade it out"): a tapped Daily game gets `.read` (half strength) until the day turns over. Kept on this
  phone only (localStorage `slate-dg`, `{d: day, k: {url: 1}}`). It marks opened, not finished: the sites tell Slate nothing.
- 3.328.0 (DJ, Dec 29: "add links to the bottom of Slate page"): **Daily games**, `dailyGames()` in `178-daily-games.js`, last section on today's slate
  only (not past or future days, not Simple mode). Five fixed links in `DAILY_GAMES`, same for everyone, open by default, fold saved as `__dgShut`.
  Links only: no scores or streaks from those sites. Betting lines was removed in the same release (`docs/pages/best-bets.md`).
- 3.325.2 (DJ, Dec 28: "Some football games on my slate tomorrow don't have a tag showing why they were added"): 3.253.6 hid the "Event"
  corner tag, so a game on only by the Events rule had none. When Event is the only reason, `evTag(g)` (050-slate-engine.js) now names the
  kind of event ("Bowl game", "Playoff", "Tournament"…, from `evGroup`); with another reason, that one shows and Event stays hidden.
  Every game the rules add must show a reason. Same tags on All games (150-game-row.js draws both).
- 3.310.1: eight empty style rules removed (040, 131, 132, 133) to stay under the page size limit, which was 10 bytes away.
- 3.310.1 (DJ, Dec 27: "A finished game on slate page should remain in its spot for 10 mins after the game is completed"): `finHeld(g)`
  (040-live.js) keeps a final in its time group (Time sort) or its place in its league (League sort) for `FIN_HOLD`, 10 minutes, then the
  normal minute redraw moves it down. The end time is the moment this phone saw live turn to final, else `end` in `scores/<day>`: tick.py
  `ended_at` saves ESPN's time on the last play when a game goes from live to final (one summary request per game, once). Before the tick has
  run, a final whose saved score still says live counts as just ended. Postponed and canceled games don't wait. Golf and F1 have no hold
  (no end time), and Simple mode keeps its own On now / Finished lists.
- 4.5.1: a live card with no line under the teams (not loaded yet, ESPN unreachable, or none) keeps 46 points at the bottom for the
  Feed button, the rule All games already had (040-components.css). Before, the button sat on the channel.
- 3.327.0 (DJ, Dec 29: "add a banner for the user reminding them ... Don't show two banners at once"): the picks reminder
  (`dvNudge`, 204-discover.js). Up on today's slate while a Make Picks game is still to start and you have no pick on any of
  today's games (one pick counts as made, our reading). Tap, close or pick ends it for that day (`slate-picks-hid` = the day, on
  this phone only). Off in Simple mode and during the tour. It reads two small documents (the day's list, the week's picks) and
  asks the server to build the list at most once a visit.
  **One banner at a time:** order is new iPhone version, friend request, app tour, picks, feedback (4.5.0, `sfbCard`, see feedback.md). All that apply are drawn and
  050-ux-review.css shows the first; the "New designs" bubble and DJ's "New visual" strip check `slBan()`. A new banner on the
  slate goes in the list in `renderLineup` with class `app-upd`, never beside it.
  Checked with `shots.py lineup --readonly --doc newsdeep/play-day-<day>=... --doc newsdeep/play-test-<Monday>=...`.
  Removed for room under the size budget: unused `wlBig`, `wlLgSet`, and unused styles in 085 and 109. About 0.3 KB is left.
- 3.293.1 (DJ, Dec 21: clean up rather than raise the size limit): unused functions and styles removed app-wide, 727 to 716 KB as sent.
  Anything DJ paused (Suggested for you, the share button, the Live feed sayings) stays. `pvStatAlts` looks unused but
  `scripts/lines_check.js` runs it. Next place to look: the retired news code in 200-news.js (still wired up, never run).
- 4.23.1 (DJ, Dec 30: red card "should be smaller and be elsewhere"): `.redc` moved out of the name into `.sc`, just left of the
  score, like football's ball (`.g-ball`); 6 x 9 px (was 9 x 13). On the matchup page it hangs off the left of the big score, so the
  score stays centered. Supersedes "after the name" below.
- 3.293.0 (DJ, Dec 21: "Villa had a red card, would like that shown directly on matchup cards"): soccer's `teamLine` (060-cards.js)
  draws one `.redc i` per player sent off, after the name. Counts are `ra`/`rh` on a score: `liveReds` (040-live.js) while the app
  polls, `reds_of` (scripts/tick.py) in `scores/<day>` for finished games. No extra request: ESPN's scoreboard `details` has them
  (`redCard` true). Days saved before this have none. Not on the Lock Screen or Board (their own drawing, needs an iPhone build).
- Small cards (two columns) never show the Feed button (3.208.5, DJ Dec 2: "Feed button covering text here", it sat on the
  second team's score). The button kit's `display ... !important` on `.g-feed` (112-button-kit.css, two `:not(#_)`) beat the
  small card's hide-everything-else rule. `109-slate-two.css` and `103-all-games-compact.css` each end with a stronger hide
  rule. A new button class added to the kit's list needs the same treatment if it can sit on a game card.
- Game cards line up one score column for the whole slate (fitScores in 240-chrome.js sets --tmw on #lineup-body):
  just past the longest team name, rank and record, the same spot on every card.
- 3.68.2: cards inside a folded time group (or a hidden slate) are skipped when measuring. They have no width,
  and measuring them set the column to 0px, so names vanished and scores printed over the records.

- 3.68.3: the Worth a look card no longer sets the column (it's narrower: its box and the +), so long names
  aren't cut on a regular iPhone; it gets its own --tmw sized to its width.

- 3.68.8: names never cut short. After fitScores, slateFitNames (170-slate-page.js) hides a cut card's records,
  then swaps both names for the badge abbreviations (STMN, LIU), like All games 3.68.7. fitScores calls
  slateUnfitNames first so the column is always measured from the full names.

- 3.71.0: a live game's one-liner is in the color of the team it's about (hlLine marks data-side; hlTeamInk in
  150-game-row.js uses pairColors, then lightens/darkens to 4.5:1 against --card). No side (both teams) = live red.
  Slate cards only; All games and Worth a look keep red.
- 3.71.0: preview lines take the card's ranks (pvCompute's 4th arg g), since ESPN's summary can lag a new poll.
- 3.72.0: football Scoring (quick look and matchup) is the live feed's own play box: fdPlayCard in 145-live-feed.js
  (pulled out of the feed loop), listed by fdScoringList from the summary the quick look already has. Oldest first.
  Checked team text colors: all 1,287 team colors (660 teams) reach 4.5:1 on Midnight and Sunday Paper after hlInk.
- 3.74.0: Top performers (boxStars in 140-game.js, quick look and matchup) are cards: team edge (hlInk color),
  the feed's jerseys (fdJersey football, hpJersey basketball, a numbered square otherwise; numbers from the
  summary), name + team, stat line always under the name.
  Scoring lists newest first (scoringBlock reverses both the boxes and the plain list).
- 3.75.0 (DJ): no big numbers; the right side holds up to three tags (tpTags(sport, v, over) for basketball, hockey,
  baseball, soccer; tpFootTags for football's summed groups), fd-tag pills. Under 340px wide the tags drop under the
  stat line (container query on .gv-watch). Box Office reuses tpTags and the tp- classes.
- 3.91.1 (DJ): the stripe is always 50/50 of the card's height; no more measuring the team rows.
- 3.91.0 (DJ: News game cards' colors on all matchup cards): `teamStripe(box, g, rowSel)` in 155-team-stripe.js adds `.tstripe` with --ts-a/--ts-h from pairColors and measures --ts-split between the two team rows after layout; CSS at the end of 050-ux-review.css paints two 4px pieces on a card-sized ::before (rounded with the card). Used by gameRow (every .g.panel), the matchup header (.gv-head), and bet cards (teamStripe1 for a player line).
- 3.90.5 (DJ: lines still cut with … on All games): `pvCuts` lists every shorter version (brackets removed, then cut at each clause word), longest first, for both the news line and the stats line; All games stats line gets `.hl-one` + `pvFit` in 150-game-row.js.
- 3.90.2 (DJ: lines update with every new News page): `pvnGet` watches each source with onSnapshot (mine/news-<date>, newsdeep l-<league>) instead of a 10-minute get; a changed snapshot redraws the slate and All games, and `pvNewsIndex` rebuilds when any source object changes.
- 3.90.0 (DJ: news first, on All games too): `pvNewsIndex` gathers today's Claude notes once (mine/news game hits, top stories with team, team lines, league hits; newsdeep l-<league> briefing lead, latest, injuries for leagues with cards drawn; an open game breakdown; preview bullets) by game id and by team; `pvNote` only looks a card up there. `pvnSide` matches full name, card name, or a full-name start at least as long as the card name. All games appends `pvNewsNode` for upcoming games (150-game-row.js, no 160 change).
- 3.89.6 (DJ: one-liner wrapped on the folded Duo; "MSU: No. 2 Michigan St"): the stats line is `.hl-one` (one line); `pvStatAlts` gives shorter versions (filler cut, best fact alone, first clause) and `pvFit` keeps the longest that fits after layout. pvCompute names teams with the card's `awayShort`/`homeShort`; pvNode drops the `.hl-tm` prefix. Cached lines without g4 are recomputed.
- 3.89.3 (DJ: news line must not wrap): `.hl-news` is one line (nowrap, ellipsis only as a safety net). `pvnShorts` tightens the note by rule (club short names, filler words, "before he starts at X" -> "before joining X", trailing weekday) and offers a clause cut; after layout the longest version that fits is kept. No team prefix on the news line.
- 3.89.2 (DJ): `noteShort` in 150-game-row.js trims ESPN event notes for the league line (drops the "X lead a-b on aggregate" tail, "Concacaf/UEFA Nations League" to "Nations League", "2nd leg", leading "The"). The aggregate line in pvCompute scores 70 so it always leads.
- 3.89.1 (DJ: keep the original one-liners): the stats line never changes; pvNewsNode adds a second line `p.hl.hl-news` with a `.hl-news-tag` "📰 News" under it when pvNote scores 60+ (story tag or story words). Notifications send the stats line only. Styles at the end of 050-ux-review.css.
- 3.89.0 (DJ): preview lines use Claude's saved notes (105-pv-notes.js, pvBlend): mine/news-<date> game hits and team lines, newsdeep/<date>-g-<id> watch and number, state.previews bullets. Read with db get, 10-minute cache, or News's own nw.docs. pvNoteScore: tag (Schedule/Record/Ranking/Matchup/Aggregate skipped; Last game, Staff, Coaching, Storyline, Injury and similar 62, others 46) plus 16 for story words (final match, in charge, debut, return, fired...). Wins only over the stats line's top score (PV sc, stored since this version). Lines about another sport, start times and TV are dropped. No new Claude calls.
- 3.88.3 (DJ): preview lines (pvCompute): singular verbs for college and soccer (conj), no repeated verb when two facts about one team merge, soccer second legs lead with the aggregate (comp.series leg 2), spread and predictor never both. Saved lines without g2 are rewritten. Pochettino-style news angles come from Claude's saved notes since 3.89.0.
- 3.299.0 (DJ, Dec 23): finished cards get a Box score button in Feed's corner (`.g-feed.g-box`, row class `has-box`, slate and
  All games, sports with a live feed). `openBox` (140-game.js) opens the matchup and `boxLand` scrolls to `#gv-boxscore`, again at
  each redraw for 8 s or until a touch; it goes through sessionStorage because the unfolded Duo may open it in the other pane.
  One-liners keep the full width: `137-box-button.css` puts a button-sized `::after` after the last words, so the card only grows
  when that line has no room. Not used: has-feed's right padding. Soccer's button says Box score too and lands on timeline + lineups.
- 3.299.0 (DJ, Dec 23: "Move the game scores over to the right"): Classic slate scores sit at the right end of the team rows on every
  phone (end of `137-box-button.css` drops the `--tmw` cap). `--side-w` is shared, so they still line up. fitScores still sets
  `--tmw`, but the cap now does nothing on the slate.
- 3.77.1 (DJ): Feed button on live games only, not finished ones (DJ, Nov 17).
- 3.77.0 (DJ): no bell on slate cards; a Feed button in its corner opens openFeed(g) (feedOk: live or final football and
  basketball). Notifications stay in the quick look. The Athletic Newsletters fold like Betting lines (slNlFold wraps
  newsletterBlock from 130-teams.js; slateFold.__nlShut, open by default).

## Open
- No position chip on Top performers: ESPN's game summary doesn't carry positions for these players.
- Live feed's own colors don't use hlInk: 36 teams' edge colors (white/yellow, e.g. Nets, Columbus Crew) barely show
  on Sunday Paper (fdTint only guards dark backgrounds), and 17 jerseys' numbers are under 3:1 (e.g. Marlins).
- Scoring boxes for other sports wait until DJ likes football's.
- The morning email's copy of pvCompute (worker/slate-kit.js) still uses the summary's ranks.
- If DJ likes team-colored lines, All games and Worth a look could follow.
- Open Duo's left pane is under 330px, so records hide there (050-ux-review.css container rule), by design.

## Decisions
- Keep one shared score column (3.31.0) rather than per-card positions, so scores line up down the page.

## One-liner fallback facts (3.91.2)
When no strong fact exists, pvCompute (100-highlights.js) now tries quieter facts before the plain records line: a slump (1 or 0 wins in the last five), division leader by N games or last in the division (pro leagues only, 8+ games played, from the summary's standings groups), a .700+ home/road record (6+ games), ESPN's predictor at 58–84%, and the better team's top scorer (basketball). Cached records-only lines (fb) are dropped on load so they recompute.

## Last season's games in "last five" (3.91.3)
ESPN's lastFiveGames pads early-season lists with last season's games (Central Michigan's March loss on a 4-0 team). `l5Season(events, gameDate)` in 080-claude.js keeps this season only (cut at a 60+ day gap, drop anything 60+ days old). Used by trimEspn (Claude facts: `last5[].newestFirst`, dated), pvCompute form, Best bets totals, slate-kit (regenerated with email_kit.py) and tick.py (`season_only`). The worker RULES now make Claude check every result and "last game" against the record. Old previews keep their text until regenerated.

## Color edge order (3.91.6)
`teamStripe(box, g, order)` paints the top half with the color of the team listed on top: `sideOrder(g)` by default (soccer lists home first), or an explicit order (Betting lines game totals pass ["away","home"] because their badges are away over home).

## Playoff games (3.93.0)
scripts/slates.py `playoff_round()` sets `g.post = true` for postseason games: ESPN season type 3 / slug "post-season" (US leagues, college), or an MLS round slug ("eastern-conference-playoffs---round-one" → note "MLS Cup Playoffs · East Round One"; MLS playoff games have no ESPN note). The series summary is appended to the note. pvCompute adds a "pser" series line (72) and drops regular-season-only facts (div, table, season series) when post. clGame sends `post` to previews, News facts send `playoff`; the worker prompts tell Claude to frame them as playoffs. Other soccer cups already carry rounds in note/stage. Existing slates pick it up on the next slates.py run.

## Nothing the record already shows (3.101.3)
DJ (Nov 18, 2026): one-liners must add what the record does not. pvCompute clears a team's form when its games played <= the last-five window, skips a win streak when the team has no losses (or a losing streak with no wins), and no longer adds "still unbeaten" (unb0, unbs) or "looking for a first win". Cache flag is g5, so old lines recompute.

## Worth watching back (3.103.0)
DJ, from the Nov 18 competitor review. `src/app/152-watch-back.js`: `wwbCompute(lg, sum)` counts facts from ESPN's summary (`plays`, or `scoringPlays` in football): overtime or shootout, lead changes (basketball: 3+ in the last period and overtime; football: 3+ all game), the winning side going in front for good in the last 30 or 10 seconds (basketball) or the last two minutes or overtime (football), a one-possession (3), one-score (8) or one-goal finish, and a comeback from 15 (basketball), 14 (football) or 2 goals (hockey). Three facts at most. Never a team or a score, so it shows with scores hidden. Saved per game in `localStorage` `slate-wwb` for four days (`wwbPut`, called from bxFetch in 110-box-score.js); `wwbNode` in gameRow draws it on finished cards on the slate and All games and asks for the summary once if nothing is saved (All games: only after the card has been on screen, `agSeen`). Checked against the Nov 17 NBA night (Timberwolves 106-105 on a layup with 2.6 left; Lakers in overtime after trailing by 18).
Open: soccer and baseball (no facts yet); hockey has no late-goal fact because ESPN's hockey clock counts up; the thresholds are our own choices, so say if DJ wants them moved. `scripts/shots.py --yesterday` now opens the day before.
Tag wording (3.134.2): DJ found "Worth watching back" too long, so the tag reads "▶ Rewatch" (the ▶ forced to text style with U+FE0E so iOS doesn't draw an emoji). Other options offered: "Replay", "Watch back". 3.148.2: DJ asked to remove the tag altogether; the facts line stays, with no label.
Dec 21 review (3.294.1, DJ): one fact at most, and only one the team lines don't already say. `wwbCompute` returns every fact and `wwbPick(facts, said)` picks in `WWB_ORD` order, leaving out what the card's `.hl` lines cover ("came back from" covers the comeback; "won it"/"walked it off" covers the late winner and the close finish; lead changes; overtime and shootout). Still no team names or scores.

## Spread check (3.111.1)
The favorite line needs pickcenter.spread to match the number in details (and be 45 or under); otherwise details is a moneyline and the line is skipped.

## Bet line vs Feed button (Nov 18, 2026)
On a live card with a Feed button, the last .myb-bar gets margin-right 72px (050-ux-review.css) so its text wraps clear of the button. pvCompute no longer joins a same-team second fact onto a line that names both teams (has "; " or starts "Both").

## Accuracy review (3.113.2, DJ: "lots of errors in the claude summaries and the one-liners")
Checked all of Nov 18–19's one-liners (236 games) against ESPN with the new `node scripts/lines_check.js`: it runs the real pvCompute/pvStatAlts from src/app and flags streaks longer than the record, "N of its last N", "100% chance", a second fact joined onto the wrong team, a spread on the wrong team, and shortened versions that end on a fragment. Exits 1 when anything is flagged. Run it after any change to 100-highlights.js or 105-pv-notes.js. Before 3.113.2: 36 flagged; after: 0.
- ESPN's predictor is shown at 99% at most. form5/slump lines never say "five of its last five" / "lost five of its last five" (they stepped in when the streak line was left out on an unbeaten record).
- pvCuts never keeps a cut that ends on a fragment (PVN_DANGLE: a word or two after a comma, or a dangling verb like "takes").
- Claude side (080-claude.js, worker/index.js): last5 dates and the game's `day` (clGame) are US Eastern via clDay; the worker's "Today is" is Eastern (etToday). RULES now cover dates, last season vs this season (web results checked against this season's dated results), head-to-head = "last N meetings", numbers-only player lines. `tidy()` in the worker rewords or drops first-person sentences and drops Watch/Stars entries without a number, before saving.
- Open: Claude write-ups saved before 3.113.2 keep their text (today's Celtics–Nuggets preview still has the late dates) until they're written again. A second-opinion check by a cheaper model on each write-up was considered and left for DJ (costs money per write-up).

## Server fact check (3.113.3, DJ: "I do want the server check"; DJ declined a "Wrong fact?" tap)
`worker/factcheck.js` runs on every preview, recap, game breakdown (deep g) and News page before it's saved (worker/index.js save step). It only leaves sentences out, never rewrites. It checks against the facts sent with the write-up: each team's record, and this season's dated results (`last5[].newestFirst`, now with the opponent's full name, "Nov 13: L vs Georgetown Hoyas (GTWN) 85-78"). Catches: a score paired with the wrong date; a record next to a team's name that isn't its record (recaps allow the record either side of the game; "would/if" sentences skipped); a win or loss against a team not on this season's schedule, only when the dated results cover the whole season (early season, where the errors were); streaks the results or record don't allow; "unbeaten"/"winless" against the record. What was left out is saved with the write-up as `fc` [{where, said, why}] and logged ("fact check left out").
Tested on Nov 16–18's saved write-ups (rebuilding pre-game facts from team schedules): 13 wrong sentences caught, 0 correct ones dropped. A test lives in this thread's notes only; to re-test, run factCheck from worker/factcheck.js on a write-up with trimEspn facts from worker/slate-kit.js.
Not covered: "all on the road"-type claims, standings ("second in the East"), player stats. A paid second-opinion check (Haiku) is on hold until DJ asks.

## Rules from DJ (3.113.4)
- "Won it on …" (hlWinner, finals): only when the deciding score kept the game close: basketball final margin 3 or less, football 8 or less (hockey, soccer, baseball walk-offs unchanged). Otherwise hlWinner returns null and the next line wins. DJ: Notre Dame 110-100 in OT "didn't really win the game on this guy's three".
- 📰 News line (pvNoteScore): a team's last result is not news on its own (DJ: "a team losing their game before isn't newsworthy"). "Last game"/"Result" tags and notes that open "<Team> lost/beat/won…" score -1 unless they carry PVN_WOW story words; "last game" left PVN_TOP and PVN_WOW. The News page prompt no longer offers a "Last game" tag and says a hit is never just a previous result.

**3.113.5 (Nov 18, DJ: "Text cut off"):** the 📰 News line wraps to its full text now (no ellipsis, no clause cuts; that reverses 3.89.3's one-line rule because the cuts read as fragments). Notes that tie a player to the other team are dropped: `wrongTeamLine` in 105-pv-notes.js (players from the game's ESPN summary leaders and injuries, `pvnPlayers`) and the same function in worker/factcheck.js (players from facts.leaders/injuries). It only fires on ownership phrases ("the Heat's Giannis", "Heat star Giannis", "the Heat's depth beyond Giannis", "Giannis leads the Heat"), so "Giannis faces the Heat" stays. Limit: the client check needs the game's ESPN summary loaded; the News page itself has no player list, so the server check doesn't cover it.

**3.113.7:** saved final lines (this phone's `slate-hlc` copy, the day's `live/<date>` doc, the in-memory line) go through `hlStaleWin` in 100-highlights.js: a "won it" line with a final margin over 3 (basketball) or 8 (football) is skipped, the phone copy deleted, and the game refetched so the line is worked out again.


**3.113.9 (Players to watch):** a note claiming a team lead (top/leads/best/both…) is rewritten from ESPN season stats by `pwNote`/`pwLeads` in 080-claude.js (basketball: points, rebounds, assists; players with at least half the team's most games). Leads nothing = note dropped. Worker prompt asks Claude to name the stat.

**3.113.10 (DJ: "some of these one-liners provide no value"):** `pvBlandHead` drops ESPN's preview headline when it only restates the matchup (team + take on/host/visit…, no number, no other name); pvNode hides the plain records fallback (p.fb) and such saved headlines; `pvAllHome` skips a home/road record equal to the whole record. Both functions are in lines_check.js and email_kit.py's lists.

## Ranks are not news (3.120.3)
pvBlandHead strips "No. 8" / "#8" / "8th-ranked" before its has-a-number test, so "No. 8 Houston faces No. 11 Kansas" counts as matchup-only filler. lines_check.js flags any line pvBlandHead calls filler.

## Verified against the card record (3.120.4)
pvCompute stores the total records it used (recs); pvRecOff hides a line whose records differ from g.awayRecord/g.homeRecord (checked when computed and when drawn; cache flag g6). Home/road records bigger than the total are dropped. Soccer form only counts games in the same competition. slates.py refreshes slates/D-ncaa* documents that already exist for days 2+ ahead (they went stale after an early load). lines_check.js flags home/road records bigger than the total and treats a missing record as unknown.

## Early-loaded days stay fresh (Nov 20, 2026)
tick.py slates_work: after the morning check, any slates/D-ncaa* document 2-7 days ahead older than 6 hours is refreshed (one day per tick) through slates.run(non-full), which rewrites existing college documents.

## 3.121.0 (Nov 20, 2026): records update in the app
- 040-live.js: REC_NOW (league|team → record) is learned from every ESPN scoreboard read (livePoll, plus recSweep: one scoreboard per league and day shown, at most every 30 min, no retries). games() applies it via recApply. A game going final re-checks its day's records 5 min later.
- 100-highlights.js pvNode: a cached line whose records disagree with the card is rebuilt within a minute instead of 30.

## 3.121.1 (Nov 20, 2026): a one-liner on every game
- DJ: "We need some one-liner text to show for every slate game." pvCompute's last real-fact fallbacks (below pred/scorer): goals leader (hockey, soccer, 19), division place (pro, 16), soccer table places (15), any home/road split not already used (12-15). NHL div lines use PTS (no GB in hockey standings).
- `node scripts/lines_check.js --missing` lists games with no usable line; Nov 20-22: only TBD-vs-TBD tournament games.

## 3.121.4 (Nov 20, 2026): game count
- Drew (feedback 20261120152537-bro-8074): "N games on your slate" (.sl-count, 050-ux-review.css) sits above the Time/League/Board/Live row in renderLineup; counts the whole day even with Live only on.

## 3.121.5 (Nov 20, 2026): the odd game, by name
- DJ: "I'd like to know who Murray State lost to." form5/slump lines add ", losing only to X" / ", beating only X" (+ " last time out" when it was the latest game), from lastFiveGames opponent; short name from TEAM_LIST col 6. A line with a ", " clause is never "and"-merged with a same-team fact. Soccer slump needs no draws.

## 3.121.7
- PV cache flag g6 -> g7: saved lines from before 3.121.5 are dropped on load. Bump it again whenever line wording changes and DJ needs it at once.
- 3.121.8: pvStatAlts (105-pv-notes.js) adds short forms of the odd-game line ("X's only loss in the last five: Y", "X's lone loss in five: Y") ahead of pvCuts, which used to drop the clause on one-line cards.

## 3.121.10 (Nov 21, 2026)
- Worth a look hide X (.wal-x) gets margin-right = strip width on html.side-col (not in the left pane), like .rlink, so the folded island never covers it.

## 3.131.1 (Nov 25, 2026): the same one-liner on every phone
- DJ: "one liners on regular iPhone are shorter than duo. Make sure all are the same, lean towards the longer current versions and make them two lines if needed." The shortening was in drawing, not in writing the line: `.hl-one` forced one line and `pvFit` swapped in the longest shorter version (`pvStatAlts`) that fit, so the 390pt iPhone got shorter lines than the wider folded Duo.
- Now `.hl-one` wraps (no clamp) and pvNode / All games no longer call pvFit, so every phone shows the full line, two lines when needed. `pvFit`, `pvStatAlts` and `pvCuts` stay in 105-pv-notes.js (unused by the stats line now); lines_check.js no longer flags shorter versions.

## 3.134.6 (Nov 26, 2026): live soccer and hockey lines name every scorer
- DJ: "In games like soccer and hockey, I want the live one-liners to always show the teams' goal scorers. If there's only been one, can provide a second featured line in addition to the goalscorer."
- hlCompute builds `liveSc` (soccer from keyEvents via scorerList, home first; hockey from the box score's G column, away first, team nicknames) and, while the game is live, pushes it as the top candidate (`livesc`, score 999). After exactly one goal it appends "; " + the best candidate that isn't another take on a goal (SCK list). Finals are unchanged (hlFinal and the "won it" lines).
- The Worth a look card still shows its own reason line ("Big night": "X has two goals, hat trick watch"), not the scorers line, by design since 3.39.2.
- DJ also asked to reset every one-liner to test: a one-time stamp (`slate-lines-reset` = "3.134.6") drops each phone's saved finals lines (slate-hlc) and preview lines (slate-pv) on first load. Change the stamp to reset again.

## 3.134.9 (Nov 26, 2026): every one-liner reads "Team: line"
- DJ: "I want all one liners to follow the same format of team name, colon, then one liner." DJ picked "one line per team" for lines about both teams (decision card).
- Display only, in `hlLine` (100-highlights.js), so the slate, All games and Worth a look all follow it; the text the lines are built from (notifications, lines_check) is unchanged. `hlRows` splits a line at "; ", gives each clause to the team it names first (`hlNames`: card names, nickname, abbr, "No. N", "the"), merges clauses per team (one row per team), and takes the name out of the sentence: a leading "Team (has|have|is|are)" or "Team's", a trailing "for (the) Team", and "gives Team a" -> "gives them a". Label = `short(g, side)` in bold (`.hl-tm`). Two rows: `p.hl-rows` with `span.hl-row[data-side]`, each in its team color when live (hlTeamInk in 150-game-row.js). A clause naming neither team joins the row before it; a single line naming no team uses the line's team (tm) or no label; a matchup line ("X and Y play…", "X vs Y") keeps its sentence with no label.
- pvNode and All games no longer remove the label (reverses 3.89.6's "never MSU: in front").
- The 📰 News line keeps its own "📰 News" tag.
- Fix: plays whose home/away are flipped from the header (neutral-site games; Michigan "came back from 50 down") are read swapped in the comeback/run check.
- The one-time reset stamp is now "3.134.9".
- 3.139.1 (DJ: "One liners should show team names as abbreviations"): the label is `abbr(g, side)` (the card's abbreviation), not the short name.
- 3.139.1 (DJ: "Basketball games should show best player and stats from each team, unless there is some other one liner that trumps… Apply our new one liner rules to all sports"; "United game doesn't show the sporting goal scorers"): hlCompute keeps `bestP[teamId]` (bball: most points; football: passing yds*0.5+TD*20-INT*10 vs rush/rec yds+TD*20; baseball: batter H*10+HR*25+RBI*8, starter with 5+ IP IP*8+K*4-ER*10) and, after hlFinal, pushes a `best|…` line (score 998, away first) unless a trump exists: win, cb, finished triple-double, pts 40+, a 15-0 run. Soccer/hockey scorer line (`livesc`, `scoredTx` for "has scored twice"/"scored twice") now also applies to finals. Reset stamp "3.139.1".
- 3.141.1 (DJ: "Sporting one-liner is not formatted correctly. Include minute that the goal was scored"): soccer `liveSc` lists each scorer with minutes from keyEvents clock.displayValue ("Suárez 33' (pen), 80'", own goal "(OG)"), one clause per scorer ending "for <ESPN abbr>"; hockey and bestP clauses end "for <abbr>" too, and `hlNames` includes g.awayAbbr/homeAbbr, so hlRows always finds the team (the bug: "Man Utd" didn't match the card's "Manchester United", so MAN's clause joined SCP's row). Hockey keeps names with counts, no period/time (too long for two rows). Reset stamp "3.141.1".

## 3.144.1 (Nov 26, 2026): richer pre-game lines
- DJ: "I expect more with the one liners for my slate tomorrow. Enhance them going forward." pvCompute now returns several clauses: one matchup/storyline clause (best candidate with no team id, sc >= 28: art, bothhot/form, coin, close, tight/big, tot), then each team's best fact and a second one (sc >= 28, different kind, both <= 110 chars). Soccer home first, else away first. hlRows turns them into "ABBR:" rows.
- New candidates: `flip|team` / `move|team` (DraftKings pointSpread open vs close from pickcenter; skipped at neutral sites, where ESPN's open line can be from the other side, and flips only within 6 points), `tot` (over/under moved 3+ football, 4+ basketball), `lead|team` (football: 900+ rush or rec yds, else QB with 8+ TD passes), per-team `scorer|` (12+ ppg) and `goals|` (3+). ESPN's preview headline (`art`) is up to 120 chars at sc 44. pvBlandHead also drops "…meet in <Place>" and "(CA)" tags and knows "squares off".
- No paid source: everything is ESPN's free game summary. Claude/web search stays tap-only (DJ's cost rule).

## 3.148.0 (Nov 26, 2026): finals say how the game went
- DJ: "The post game one liners don't have to only include the top performers... Something more to give the user an idea of how the game went... only if valuable." DJ judged 8 real finals before/after on Yes/No cards and said yes to all, except "Won the turnover battle 3-1" ("would rather just know number of turnovers").
- hlCompute builds `story` on finals (tid.length 2): bball lead changes (>=10, from plays, no team: its own top row via `storyLead`), wire-to-wire (never trailed, led by 15+), threes (14+ made at 45%+, or <=20% on 25+), paint edge 16+ (from `tsAll` team stats); football turnovers (each team's count on its own row via `pair`, margin 2+) and total yards gap 120+; bball/football `cb`; soccer late/lateq/pm/red/cb/cbd/smash plus dom/ot/shots at score 40+; hockey hkpp/hkpp0, 35+ saves, 12+ shot gap. Kept at sc >= 36, max 2, not the same team twice when there's a third. Leading team names are stripped ("Lille came from behind" -> "LILL: Came from behind").
- Appended to the best-player line (bball/football/baseball) and the soccer/hockey scorer line with an explicit "ABBR: " prefix, which hlRows now honors. `cb` no longer trumps the best-player line; it joins the winner's row. Reset stamp "3.148.0".
- 3.149.1 (DJ: "Bills chiefs tomorrow should have the line about the qbs above the individual team lines"): in `hlRows`, the first clause of a multi-clause line that names both teams gets no label (side null), and unlabeled rows always sort above the team rows. Later clauses naming both teams still go to the first team named (e.g. "Slavia Prague managed one shot on target to Villarreal's 5").
- 3.153.2 (DJ: didn't like "CHI: Become the favorite after opening as 2.5-point underdogs"; asked which two points a move compares and wants WHY it moved): flip/move now read "X are now N-point favorites, up/down from M when the line opened" / "...after opening as M-point underdogs", plus ", with <other team> QB/leader out" or "QB <name> making his first start" (`keyOut` from sum.injuries: any QB out in football, or a season leader out; QB first, one name). No reason = no flip/move line. The other team's "are without" line is dropped when the move names the injury. Open = DraftKings' first line in ESPN's pickcenter (no date given).

## 3.155.1 (Nov 26, 2026): larger text sizes (L, XL)
- DJ: "Need to review xl font size, some things are cut off… Might just be a duo problem" and "Xl font also removes team records. Find a way to fit them." All fixes are in `src/styles/106-text-size.css`.
- Records no longer hide at `html.bigtext` (the 050-ux-review rule and the `@container (max-width: 330px)` rule are gone). `.tm .nmw` wraps: the name keeps its width, the record drops under it only when both don't fit.
- The sort row: Board and Live sit in a `.lo-end` span (170-slate-page.js), and `.lo-row` wraps, so they move to a second line together instead of the row overflowing left (the row is `justify-content: flex-end`, so overflow cut off Time).
- Headers at `html.zoomed` (XL where it grows: folded Duo, iPhone), not in panes (`.panes`, `.in-pane`): Settings and Search stack, because the day arrows' 44-point targets ran under Settings. Two-pane headers had room and stay in a row.
- Box Office / top performers `.tp-top` wraps at bigtext so the name isn't ellipsized by pos/team/Slate tags.
- Checked with an overlap/offscreen/ellipsis audit (`--eval`) on lineup, games, news, teams, moments, tv, settings, notify, rules, matchup and quick look at folded, open (full and --two) and iPhone.

- 3.156.1 (DJ: "The player positions in one-liners are sometimes confusing. And not obvious that they are player positions"): pre-game injury and line-move names use `pvPosWord` (inside pvCompute, so lines_check can run it): the position in words + full name ("safety Chuck Clark", "running back Kenneth Walker III"); QB stays "QB Jalen Hurts". Football only, as before.
- 3.157.1 (DJ: "I don't like that. I liked the abbreviations just need a new format"; picked "After the name: Clark (S)" on a card): `pvPosWord` returns "Full Name (POS)" for every position, QB included. Line-move reason reads ", with Jalen Hurts (QB) out for the Eagles" ("the" only for pro leagues).
- Nov 26: Cloudflare's "Workers Builds" check failed on several main pushes in a row (7dd04ce, da5f245, c38495c, 3fe4719) while `wrangler deploy --dry-run` was fine locally; the site only updated on the next push that built. If version.json stays behind after a push, check that check run first.
- 3.157.3 (DJ: "Make the buttons above slate matchups fit on one line"): `#lineup-body .lo-row` gets `zoom: calc(1 / var(--z))` at bigtext, so the controls stay their normal size (padding-right then uses the full --strip-w). Records: `.nm` is `flex: 1 1 0; max-width: max-content` (never pushes the record, never wraps away from its rank); `slateFitNames` adds `.rec-under` (record on its own line) instead of hiding records, then abbreviations if still cut. Its cut test now unsqueezes the name and compares widths to 0.05px, because a half-pixel squeeze shows an ellipsis that scrollWidth rounds away. fitScores (240-chrome.js) ignores `.sugg` cards (suggested games, narrower) for the shared score column, like `.wal-item`; at XL on an iPhone they had squeezed every live card to "U…".

- 4.22.1 (DJ, Dec 30: "need an icon for basketball vs football. Can't tell the difference between the matchup cards"): in two columns, the sport's icon (`sportIcon`, the league line's own) sits in front of each small card's bottom line, in all three designs (`.g-sp`, 150-game-row.js + 109-slate-two.css). All games doesn't have it: its small cards always sit under their league's heading. The page was at its size budget, so the slate's never-used copies of All games' best-player line (`.ag2s`) styles were removed.
- 3.170.0 (DJ: "Want two columns option on my slate page too"): square-grid button after Time | League (`.sl2-btn`, `slTwo()`/`slSetTwo()` in 170-slate-page.js, kept in localStorage `slate-sl-two`) puts `.sl2` on `#lineup-body`. All rules are in `styles/109-slate-two.css`: All games' small card (103-all-games-compact.css) pointed at `.tg-games > .g.panel`. In this mode `.tgroup` and `.tg-games` are `display: contents` inside a 2-column `.tgroups` grid (4 on the unfolded Duo full screen), so cards of every start time run on and both columns fill; the time rail and the folded-group summary are hidden (a folded group shows its games). Each `.tgroup` carries `--tg-t` (its start time as a CSS string), drawn in front of the countdown on upcoming small cards. Finals just say "Final" (All games' best-player line `ag2s` is built in 160-all-games.js and not here; could be added). Worth a look and Best bets are untouched. The row's padding is tightened only when the button is there so Board and Live stay on the first line at folded and iPhone widths.
- 3.172.1 (DJ, folded Duo: "Button layout is messed up here"): with the Board on the control row needed 364px and the folded Duo has 350 left of the clock and Wi-Fi, so Board and Live wrapped. In 109-slate-two.css the row hides Board's icon, uses 9px button padding and a 6px gap inside `.lo-end`: about 341px with "Board 4" and "Live 2". Check with the Board ON when touching this row (shots.py: add `.on` and a `<b>4</b>` to `.lo-board` in `--eval`).
- 3.176.1 (DJ: "looks great for duo, looks crowded on regular iphone", with Large text; "team related ones should come first, then best player stats"): `.hl.hl-rows` no longer reserves 76px on every row for the Feed button, only on the last row (050-ux-review.css). With a tournament name, `html.iphone` cards show the league tag (`span.lgt`, info(g).tag: CBB, WCBB) instead of `.lgn` (150-game-row.js + 105-event-label.css); Duo unchanged. hlRows moves player-stat clauses (`PSTAT`: "X had/has/averages N pts…", "(a-b FG)") after team clauses within each team row.
- 3.178.5 (DJ: "Steelers have 2 defensive TDs. The live one liner should include that"): football `bigTx` in hlCompute reads sum.scoringPlays for non-offense TDs (type text with interception/fumble/punt/kickoff/blocked/return + touchdown, or "Fumble Recovery in End Zone"), live and final, appended to the best-player line as "ABBR: …" (one: "X scored on a 36-yard pick-six"; 2+: "2 defensive TDs: A (…), B (…)"). Key gets "|bigN" so the line refreshes. Not added for other sports yet (hockey shorthanded goals would be the next fit).
- 3.179.1 (DJ: "Too much detail in the defensive td one liner"): bigTx is only the count and kind: "Pick-six", "Defensive TD", "Special-teams TD", "2 defensive TDs".
- 3.182.4 (DJ: "Columbus crew one liner has a duplicate line"): story items keep `orig` (text before the team name was stripped) so storyTx(skip) matches the one-goal second fact; hlRows drops any clause already on the card (normalized text); with one goal, late/lateq story items are dropped.
- 3.183.2 (DJ: "Live soccer games shouldn't say still goalless for a team without a goal"): the live `nil` candidate is gone (it was tagged to the shots leader and said "lead the shots 4 to 4" when level); finals keep "Goalless, though…" only with a 3+ shot gap. "goalless" appears nowhere else in src/ or worker/.
- 3.183.3 (DJ: "One liner for ND says they're ranked 3 while the matchup shows 4"): the `art` headline's "No. N <team>" is rewritten to T[i].rank (curatedRank, what the card shows) or dropped when unranked. ESPN headlines use the CFP ranking. Reset stamp "3.183.3".
- 3.191.2 (DJ: "News tag here doesn't provide value", on Michigan at Ohio State: "Rivalry meets in Columbus at noon ET on FOX…"): 105-pv-notes.js PVN_TOP drops storyline/rivalry/revenge/history, PVN_WOW drops rivalry, and pvNoteScore rejects notes naming noon/midnight ET or a TV network ("on FOX").
- 3.191.4 (DJ: "make the player stat one liners shorter without filler words"): display only, `pcomp` in hlRows: "Name has/had N …" -> "Name N …", " and " -> ", ", pass/rush/rec yds, "N pass TD", "a TD" -> "1 TD", "averages X points" -> "X ppg". The underlying text (notifications, lines_check) is unchanged.
- 3.194.2 (DJ: "separate the matchup one liner from the team one-liners… feels crowded"; picked A of three mockups in /mnt/project-files/one-liner-layout/): in hlLine, a row with no team gets `.hl-mu` (italic, var(--head), thin var(--hair) line under it, 050-ux-review.css).
- 3.195.1 (DJ, Nov 28): Worth a look's live card has only one line under the teams, so the 32px corner Feed button
  (button kit) overlapped the channel on the folded Duo. `.wal-item .g.panel.has-feed > .hl { padding-bottom: 16px }`
  in 050-ux-review.css. Slate and All games cards measured clear (two lines, or #games-body's 40px).

## Games that move to another day (4.75.0, Jan 1, 2027)
- The Rose Bowl was rained out on Friday and moved to Saturday. ESPN changed its time but kept it on **Friday's list** (`scoreboard?dates=20270101`), so the old check left it on today at 7:00 PM and Saturday's build would have missed it.
- `slates.starts` finds the move, `move_game` does it: the record (`slates/moved`, fields explained in `scripts/slates.py`), the new day, then the old day. Any step can run again. Today is checked every tick, the other three days every second tick.
- How a move is told from two teams simply meeting again: ESPN's event number (`ev`, on saved games since 4.75.0), or the event still sitting on the old date's list. A feed that fails moves nothing. A start pushed past midnight (before 4 AM, under 6 hours later) stays on its night.
- No new date: the game stays and says "Postponed" (`gOff` in `040-live.js`). A new day without a time: off its old day until there is one. `waiting()` asks ESPN about both once an hour for 21 days.
- Anything that asks ESPN for a day's games must also read the list the game is still on (`on`): `feed` in slates.py, `worker/moves.js` (News, Make Picks, recap, QB check), `liveScores` in alerts.js, and on the phone every scoreboard read, in `012-espn-once.js`.
- Goes along: slate adds and removals (only for people who have that game in them), and a saved Claude preview unless its words name a day.
- Game of the day: the day it left gets a new one, never a finished game (`GOTD_DJ` holds DJ's own choice for Jan 1). Banner: `mvCard` in `170-slate-page.js`, only when the moved game was the Game of the day.
- Make Picks: `moveGames` in `worker/play.js`. The game keeps its line on the new day's list. Saved picks are never rewritten: the day they count for comes from the start saved with the final (`res.st`). A move into another week leaves the picks in their week and doesn't list the game twice.
- Limits: the Apple Watch and server alerts pick up a move with the next ten-minute run. Explore's birthday and "this day" cards don't know about moves.

## Start times (3.201.1, Nov 30, 2026)
- Day documents (`slates/D` and the college parts) are built at 4 AM CT for today and the next three days. ESPN often sets or moves kickoffs later (St. Louis CITY vs LAFC on Dec 2 was saved at 7:00 CT, ESPN moved it to 7:30).
- Now `slates.starts(day)` (called from `tick.py` `slates_work`, two days per tick, so each day about every 20 minutes) matches each saved game to ESPN by its two teams on that date and fixes only `start`, for games not yet started. A failed or empty feed, or the same two teams twice that day, changes nothing. A game moved to another date goes there on the same check (4.75.0, below).
- The app still fixes times itself within 3 hours of a start (livePoll) and from `scores/D` on game day.
- Open: days 4+ ahead aren't built until they're 3 days out, so they have no times to be wrong yet.

## College ranks (3.201.2, Dec 1, 2026)
UPDATE 3.201.3: DJ picked "Playoff ranking once it's out" for football on a card. Football = ESPN's scoreboard rank (curatedRank:
AP until the first CFP ranking, CFP after); RANK_POLL ncaaf = "espn", and `ranks(day)` reads that day's scoreboard for it.
Basketball stays the AP Top 25 from the rankings feed. News scores and Claude's poll follow the same split. The notes below are for basketball.
DJ: "Need to ensure college rankings are updated as AP poll comes out."
- Every college rank Slate saves is the AP Top 25 from ESPN's rankings feed (`slates.py` RANK_POLL, `team_rank`). ESPN's scoreboard
  rank (curatedRank) is only the fallback when that feed fails: from November it is college football's playoff committee ranking.
  To switch football to the playoff ranking, the feed has no CFP list, so it would mean using curatedRank for ncaaf again.
- `slates.ranks(day)` runs beside `starts(day)` in tick.py, so each of today's four built days gets the newest poll about every
  20 minutes. Only games that haven't started change (a game keeps the rank it was played under). Matching is by full team name,
  then abbreviation if the card's short name starts the ranked team's name.
- Open: on days 2-3 (built "light", only big college games), a game that just became big because of a new rank appears at the
  next 4 AM build. Early-loaded days 4-7 pick up a new poll at their 6-hour refresh.
- One-liners use the card's ranks for every college game (100-highlights.js), news scores use the AP poll (worker/newswire.js),
  and the poll in Claude's league facts is AP (tick.py `poll`).
- 3.225.0 (DJ, Dec 11: liked Explore's team-color gradient; picked "Soft" from mockups in /mnt/project-files/slate-gradient/, "remove the team colors on the left strip", "build it everywhere there are matchup cards"): `teamStripe`/`teamStripe1` (155-team-stripe.js) now add `.tgrad` (top team top left, bottom team bottom right, 14% over `--card`, middle plain; `styles/118-card-gradient.css`) instead of the 4px split edge. Reaches slate, All games, Teams, On TV, Worth a look, Betting lines, the game page header. Explore's Live now cards keep their 26% version (`dv-sg`, wins on specificity). Live one-liners keep team colors (DJ checked a live mockup). The old `.tstripe` CSS is unused now.
- 3.225.1 (DJ, Dec 11, "go back to the previous design"): 3.225.0 undone; the left strip is back. DJ's reason: his eye follows the team names down the left side, so the corner gradient only showed the top team's color, and the strip told him both teams' colors at a glance (and matched the colored live one-liners). Don't propose the corner gradient again; options he was about to see (color wash behind each team's row, glow behind each logo, left wash split per team) were dropped unseen.

- 3.226.1 (DJ, Dec 11): the Live button and its count are gone from the sort row. "Live only" is reset off at load (an old saved "on" would hide games); setLiveOnly/liveOnly in 160-all-games.js stay for now but nothing turns it on. On the folded Duo with app 3.226.0+ the sort row runs to the right edge (118-duo-clock.css).
- 3.226.4 (DJ, Dec 11): League sort has no "My teams" group (DJ's teams' games go in their own league) and no "Finished" group: in each league, today's live and upcoming games come first (timeGroups), then its finals (timeGroups(list, "|fin"), so a final's time group folds apart from a live group at the same time). Time sort keeps the Finished group. The Section order box lists leagues only; an old "mine" in a saved slateLgOrder is ignored.
- 3.226.8 (DJ, Dec 11: Undo after removing a game did nothing): the save's echo from the server replaces state.lineup with a new object, so an Undo that wrote to the lineup captured at remove time changed a stale copy. toggle() and buildSlate() in 250-actions.js now write to state.lineup when Undo is tapped. Keep that pattern for any new lineup Undo.
- 3.228.0 (DJ, Dec 11, concept B of three: count in the date line / one Sort button / one words line): the "N games on your slate" line and the Time | League + tiles row are gone. `slDaySub` (called from 240-chrome.js and 283-three-pages.js like All games' agDaySub) adds " · N games" to the day line. `slSortBtn` is a glass pill (⇅ Time/League) in `.sl-sort-row`; `slMenu` opens a small menu (Sort: By time / By league; Layout: Full cards / Two columns), closed by a tap outside or a scroll. `slSortPlace` runs at the end of renderLineup: when the first thing under the row is a league section or a stacked time heading (not two columns, not the wide time rail), the row gets `.ride` (height 0) and the pill is moved down level with that heading; a league heading gets `.sl-h-ride` padding so its count clears it. Otherwise the pill keeps a slim row of its own. Folded Duo keeps the --duo-cut so it stops short of the clock. CSS in styles/119-slate-sort.css. Concept mockups: /mnt/project-files/slate-header/ (project files).
- 3.229.2 (DJ, Dec 11): the Sort button's right edge = the Search button's (--sl-pr on #lineup-body, measured in slSortPlace), which also clears the folded Duo clock. League sort: it rides on the first league heading only when it clears that heading's count (else its own line); headings are never padded. My bets (176-my-bets.js) gets .shut when folded so its arrow turns. fitTitle (250-actions.js) shrinks on any overflow (a 1px overflow used to pass and show the ellipsis), down to 15px, and re-runs after document.fonts.ready.
- 3.230.1 (DJ: still under the clock on the folded Duo): the Search button was measured only when it had an offsetParent, which a fixed header doesn't, so --sl-pr fell to 0 on the phone; now getClientRects. Folded Duo also keeps padding-right max(--sl-pr, --duo-cut, 64px) as a floor.
- 3.230.2 (DJ, 5:02 PM CT: still under the clock): slSortPlace runs again in the next frame and after 400ms (the header can draw after the slate), a failed measure keeps the last good --sl-pr, and the 64px floor applies to html.own-clk as well as .side-col.
- 3.230.3 (DJ, 5:07 PM CT, still under the clock): the real cause was 118-duo-clock.css: its own-clk rule (html[data-native].side-col.own-clk... #lineup-body .lo-row) sets padding-right 0 !important with more specificity than 119's, so on the phone (app 3.226.0+, own-clk) the button ran to the right edge; shots.py has no own-clk. 119 now uses that same selector plus .sl-sort-row and pads max(--sl-pr, strip width), like All games' tiles button. To test own-clk in shots, add the class with --eval.
- 3.232.0 (DJ, Dec 11, picked B of: color only the label / whole line / small logo): on slate cards every team one-liner row is in its team's color (hlTeamInk on each p.hl at the end of gameRow, mode lineup), not only live. Live-only coloring was 3.71.0.
- 3.234.2 (DJ: center it under Settings and Search, more room from the card): --sl-pr centers the pill under the gear-to-Search span (falls back to Search's right edge); the riding pill sits 3pt higher and the first time group's cards get 6px more top margin. On the iPhone Search's right edge equals the row's, so the check is <= (it was <, which skipped the measure).

## The day turning over (3.245.2, Dec 13)
- DJ: "It should switch to Today at midnight if no in progress games are going on the previous days slate". `todayInHome()` (030-helpers) is now the Central calendar day; it used to be 4 AM.
- 3.329.1 (DJ, Dec 29, 12:05 AM CT, with Wolves at Nuggets in the 4th: "Don't move the slate page to the next days slate if previous matchups from the day before are still live. Barring delays"): between midnight and 4 AM the day before now stays "today" until `dayTurn()` (047-day-turn.js) has checked that whole slate and nothing on it is live; it then marks the day ended (localStorage `slate.dayEnd`, shared by both Duo pages) and moves. The first version only held if the app was already open on the old day at midnight, and lost the hold on a reload, on looking at another day, or when settings or scores loaded late.
- Doesn't hold: delayed, suspended, or 30+ minutes late to start. A game that has started but has no score on the phone yet holds (up to 4 hours after its start) until the score arrives. It never moves back, and only moves you if you were on the day that ended. Cost: the first open after midnight briefly shows the old slate when nothing on it is live, once a night.
- The title stays "Tonight's Slate" while held. The server (worker/alerts.js Board and alerts) still turns its day at 4 AM; that's separate.

## League line uses the room beside it (Web 3.247.3, DJ Dec 13, 2026)
- DJ: "There's room here for challenge to go on the top line and not move to it's own line." `slateWidenLeague` (170-slate-page.js, called at the end of `slateFitNames`) gives a wrapping `.g-lg` a negative right margin up to the corner tag (or the card edge), and keeps it only if the line is then one line and overlaps nothing in `.g-side`, `.add` or `.ctag`. Slate only; All games is untouched.

## The View button (3.248.0, DJ Dec 13)
- DJ: "the suggestions button and one other button next to it that allows for sorting of Slate page, switch to other app design, and easily change app text size. Available to all users". The controls row holds exactly two buttons: Suggestions (`.ssg-btn`) and View (`slSortBtn`, class still `.sl-sort`, so `slSortPlace` and the clock clearance rules are unchanged). Don't add a third button there.
- `slMenu` groups: Sort, Layout, Design, Text size. Sort and Layout close the menu (the page redraws); Design and Text size redraw and reopen it under the button (`slMenuAgain`) so several can be tried. Text size sets `state.textSizeWide` on the open Duo, `state.textSize` otherwise, same as Settings.
- Menu is 264 px wide, about 366 tall, buttons 44 high; checked in all four designs at xs/s/l/xl on iPhone and folded and xs/xl on the open Duo. Styles: 119-slate-sort.css plus a block at the end of each design file.
- 3.251.1 (DJ, Dec 15: View "opens and closes the menu a few times before working"): the menu's close-on-scroll listened to every scroll on the page (capture), so a redraw restoring the scroll, a page settling after a swipe or any strip moving shut it. `sc` in `slMenu` now closes only if the View button itself has moved more than 12 pt since the menu opened (or is gone). `slMenuAt` ignores a second click within 350 ms. Not reproduced on a phone; if DJ still sees it, look at redraws replacing the button mid-tap.

## Channel buttons on cards (3.253.1, Dec 15)
- DJ: "Don't show Blues App when I can't even click on it." Cards (slate and All games, `statusSide` in 060-cards.js) show at most two channels, and only ones `watchOptions` can open (national TV via YouTube TV, ESPN/Peacock apps, streamers). Team apps and local channels with no app are left off the card; the matchup page still lists all of them.
- Golf/F1 event cards (165-events.js) still show a plain label for an unknown channel; not changed.
- 3.254.6 (HQ review, Dec 16): `slateWidenLeague` (170-slate-page.js) stops a widened league line before the unfolded Duo feature card's one-liner divider (`.hl` in column 3) and counts `.hl` as something it must not touch.

## Watching too (3.255.0, DJ Dec 16, 2026: Olivia's idea, on by default)
- **3.330.1 (DJ, Dec 29: "All are users, there can be friends in the app")**: accepted friends only, through `friendsOf` in worker/friends.js; the family list is gone here. DJ chose not to make the old family friends automatically: they add each other. 4+ names = two and a count; the line is then a button that opens to all (`CW.open`). A new or removed friend is asked about at once (`cwFriends`, called by 174-friends.js). The Settings row needs a friend (`slate-cw-friends`). Check: `--cw-demo --cw-all --cw-names "A,B,C,D"`. The older lines below that say "family" are history.
- 4.36.1 (DJ, Dec 31: "Feed button slightly covering text here"): in Classic, a live card's last `.g-cw` line is at least 26px tall
  (050-ux-review.css), so the 32px Feed button beside it stays under the full-width one-liner row above (3.298.1). Glass and
  Marquee already pad that row. Checked at the smallest, normal and largest text.
- A `.g-lu .g-cw` line on upcoming and live slate cards: "👀 Drew is watching too". Client `172-cowatch.js` (`cwNode`, called from `gameRow` in 150-game-row.js); server `worker/cowatch.js`, POST `/api/cowatch {pass, date, off?}`.
- Source: `alertsets/<day>.people[].slate` (the alert job's list of everyone's slate games; only its `people` field is read). Family = DJ + registry people not `via: "app"`, never `tester`. Opt-out list `users/cowatch {off: {id: time}}`; off hides you both ways.
- Asked when the slate draws for today, at most every 10 minutes, no timer. Settings row `#cw-row` (My slate > While you watch) uses the Show-scores switch look (`data-pref="cowatch"`, `#cw-seg` in 070-ux-review-3.css), hidden for people outside the family.
- Check: `shots.py slate --readonly --cw-demo` answers with made-up names for every game. Not in the app tour (a self-explaining line).

## Every goalscorer on soccer one-liners (3.268.5, DJ Dec 19, 2026)
- DJ: "These games aren't showing all the goalscorers on the one liners" (Leeds 3-0 Fulham showed one scorer; Man City 2-1 Hull had no Hull scorer).
- Cause: ESPN's summary `keyEvents` lags the match by several goals, and its `commentary` can carry a goal as text only (no `play`). `socKeyEv(sum)` in 090-box-data.js adds every commentary goal keyEvents lacks (matched by play id or the "Goal! A 2, B 1." score), with team and player ids filled in, in time order. Used by the one-liner (`hlCompute`), the quick look's goal list (`out.ev`) and Box Office's Premier League results (`plResult`).
- A finished soccer game's line saved on the phone that names fewer goal minutes than the score is worked out again once (`hlShortGoals`, 100-highlights.js).
- 3.270.1 (DJ, Dec 19: "Sancomb and Liberty host Dayton" = "No value"): `pvBlandHead` drops player names joined to the team ("X and Team", "X, Y and Team") before its bland-verb test; `pvShowText` also drops a bland first clause from a line saved before the fix.

## 3.291.2 (Dec 20, 2026): no blank one-liners
- DJ: "There are a few games with no one liners on my slate tomorrow… any game should never have no one liner. There can always show team leaders." Cause: 16 of Dec 21's 134 games had a good line refused by `pvRecOff`, because the slate doc's records were a game behind ESPN (teams that played Dec 20). `pvRecNewer` (100-highlights.js) now puts ESPN's record into REC_NOW when it has more games played than the card's, so the card updates and the line stays; an older ESPN record still loses its line.
- Last fallback in pvCompute: when no candidate scores 18+, each team's ESPN season leader (`ldr|`, score 18): points per game (basketball), points/goals/assists, never records, spread or rank.
- `node scripts/lines_check.js --slate [day]` runs the saved slate's games (all leagues, the card's own records and pvRecOff) and lists every game the card would leave blank. Dec 21: 134 games, 0 blank (was 16).

## 3.292.0 (Dec 21, 2026): one-liner review, all 8 changes
DJ picked "All of 1-8 now" from the review doc (https://claude.ai/artifact/L7wrcq4zEZNzfR4HhyM2gt). All in pvCompute (100-highlights.js), no new requests: everything comes from the game summary already fetched.
1. Streaks: `TS[i].streak` (boxscore.teams statistics, "L7") extends a streak that fills the last five. NW goes to twelve, digits after.
2. Repeats: when ESPN's headline (`art`) is the matchup row and names a team, that team's won/lost (headline says streak) and perf/good/bad/split (headline says home/road) lines go, and a player line whose player the headline names goes. `pvBlandHead` also refuses, without needing team names, "Names (and Names) host/visit/face/meet/lead X against Y" with no number (ESPN headlines spell teams differently from its data: UMKC, SIU-Edwardsville).
3. Injury lines use the full name.
4. Basketball `dd|` (double-double, 30), `reb|`/`ast|` (23; NBA 10/8, college 9/6); scorer lines 25 when pts >= 25 NBA / 19 college. A dd line replaces that team's scorer line.
5. Basketball matchup lines from avgPoints/avgPointsAgainst: `ovd` 40, `def2`/`off2` 36, `mgap` 30 (thresholds per league in LV).
6. `spNew`: home/road lines (perf, bad, good, split) only when the split's win% differs from the whole record's by 0.2+.
7. `last|`: basketball overtime (24), blowouts (25 NBA, 35 college, 5 hockey goals; 22) in the last 8 days; college blowouts only against a team in TEAM_LIST. Hockey OT/shootouts skipped (too common).
8. Soccer (league comps only): `def|` (<=0.8 conceded a game, 38), `leak|` (>=2, 34), `att|` (>=2.2 scored, 36), `gd|` league-best goal difference (40, not for the leader). Uses boxscore totals only when their difference equals the table's GD; skipped for a team the g5 lines already cover.
Dec 21 slate (138 games): points + home/road were 70% of facts, now 51%; 0 blank; lines_check 0 flagged.

## 3.292.1 (Dec 21, 2026): NFL "Playoff race" line
DJ, on "Patriots and Chiefs understand the playoff stakes when they meet Monday night": "doesn't help me understand what the playoff stakes actually are. Find a way to show that." `pvRace` (100-highlights.js) reads ESPN's conference standings (`site.api.espn.com/apis/v2/sports/football/nfl/standings`, 164 KB, cached 30 min, NFL regular season in Dec/Jan only, pre-game) into sum.pvRace. pvCompute adds a `race` matchup line (62): each team's seed (or Nth and games out of the 7th spot), ESPN's clincher (* bye, z division, x/y spot, e out), and games behind its division leader (summary standings, up to 3). A headline that only mentions playoff/postseason/seed goes. Both out: "Both teams are out of the playoff race" (30). NBA/NHL could get the same later (DJ's rule: first sport first).
Page budget (727/728 KB gzip): removed dead code in pvCompute to fit: the soccer "close" table line (off since 3.232.1), a duplicate streak filter, the "better team's top scorer" block (the per-team scorer lines cover it; that line now uses the full name) and the gl0 goals-leader block (never fired: the per-team goals line always came first). About 100 bytes of gzip room left.

## 3.294.1 (Dec 22, 2026): a finished card can't stay blank
- Dec 21 review: Omaha vs Howard had no line. Two causes were reproduced (which one happened that night can't be proven): (1) ESPN's summary came without its player box, the empty result was saved in `slate-hlc`, and the card never asked again; (2) one failed request on a finished day was never retried, because nothing redraws that day.
- Fixes: `hlCompute` falls back to ESPN's own leaders for that game (`sum.leaders`: points, passing, rushing, receiving; real figures only); `hlcPut` never saves an empty line and the loader drops old empty ones; `bxAgain(g)` (110-box-score.js) asks again for a finished game with no line, three times at most (20 s, 90 s, 10 min). A canceled game has no line.
- Checked against all 291 finals of Dec 20 and 21: the only blank is Vanderbilt vs ECU, which was canceled.

## 3.298.1 (Dec 23, 2026): one-liners on one line
DJ: "Would like one liners to stick to one line as much as possible" (folded Duo screenshot: "(4-8 FG)", "(6-6 FG)", "INT" wrapping). hlRows: `lastN` shortens a two-word player name (+ Jr./Sr./II/III/IV) to the last name in a team row's stat clause (needs a stat word: pts, reb, yds, goals…), keeps "QB ". Injury lines keep full names. 050-ux-review.css: a live card's one-liner rows drop the 92px Feed padding when a p (the watching-too line, News) follows them; that last p.g-cw gets the padding instead. Predictor line: "ESPN's predictor picks underdog X over Y, 58%". Playoff race: the second team's conference is left out when it's the same; "out of a playoff spot"; division without the conference ("in the West").

## Fireworks button (4.31.0, DJ Dec 31, 2026)
- DJ: "For new years today and tomorrow, add a fireworks button to the app. Pressing makes fireworks. Can be just on slate page." Everyone, Dec 31 and Jan 1 (`fwDay`, by `todayInHome`), left of Friends. Not in Simple mode.
- `022-fireworks.js` + `139-fireworks.css`. Five a press, 40 at most at once, on one canvas that never takes a tap; removed after the last one or on leaving the slate, no timer between presses. Reduce Motion: a still burst that fades. `fwShell`/`fwPaint` also draw the Game of the day's New Year's visual.

- 4.32.0 (DJ, same day: "also say happy new year 2027 on screen", "include some sports balls or something in the fireworks every once in a while. And slate logo"): `.fw-say`, sized by the screen so it fits at any text size. `FW_PICS` are small drawings read into dots once (`fwPics`); presses 2 and 5 of every six end in a ball, press 6 in the logo (random start), placed clear of the words.

- 4.60.2 (DJ, Jan 1: "Fireworks button in wrong spot here"): on the upright unfolded Duo the bottom bar has `zoom: 1.25`, so anything placed above it needs the same zoom. Any later floating button: measure its gap to `#n3-dr` and `#n3-dt` at every size in shots.py, `tall` included, on today and another day.

## Falling snow (3.300.0, DJ Dec 25, 2026)
- DJ: "I want to do the same thing for slate, with a button by the friends button to turn off the falling snow feature. Snow should only fall in dark mode, so turning it off returns to the users previous design choices. But turning on makes it dark mode with snow fall. Only on slate page."
- Christmas (3.302.1, DJ, Dec 25: "It should show all day for Christmas"): on December 25 by the phone's own date `snowRead` counts as snowing whatever the weather. A saved off still wins.
- NOW (3.302.0, DJ, Dec 25 evening: "I want the snow to only show in slate if the weather of the user is actually snowing irl"): replaces on-for-everyone. `SNOWING` = it is snowing there; without it no snow, no button, own look. `GET /api/snowing` (`worker/snowing.js`) answers `{ok, snow}` from Cloudflare's rough location (`req.cf`, rounded to 0.1 degree) and Open-Meteo's current weather; the location is never logged, saved or returned. Phone keeps only yes or no in `slate-snowing`; asked at most every 15 minutes, when the slate is drawn or the app comes back. A saved off (`slate-snow` = "") still wins. On cell data or a VPN the location can be another city's. Exact location would need the iPhone's permission and a new build: ask DJ first.
- `021-snow.js` + `138-snow.css`. Snowflake button left of Friends. Per phone: `localStorage["slate-snow"]`. On for everyone since 3.300.2 (DJ, Dec 25: "Turn on snow by default for all users"), people on Light included: only a saved "" (turned off) keeps it off. `meLook` is wrapped so the morning email keeps the person's own colors. `shots.py` runs without snow unless `--snow`.
- While on, the whole app is drawn dark (`lookKey()`/`accentKey()`), but flakes show only on the slate. `state.look` and `state.accent` never change, so off restores them exactly and nothing dark is saved to the account. Read `lookKey()`, not `state.look`, for "what is on screen". Picking a look by hand calls `snowStop()`.
- Flakes are CSS animations on small elements (transform/translate only): no timer, no canvas loop, no script while falling, `display: none` off the slate. Under the bottom bar, menus and sheets; never takes a tap. Reduce Motion: still flakes. Simple mode: no snow.
- Snow collects on the cards (3.301.0, DJ, same day: "slowly collect on top of matchup cards on slate. Have a maximum amount ... Each open of the app should reset"): `snowCaps()` runs after `renderLineup` and puts one `.snowcap` on every `#lineup-body .g.panel` (Marquee: on the top team's bar). 6 to 9 points high, 5 in Marquee so the channel tags stay clear; full after 3 to 5 minutes. One CSS animation with a negative delay from `SNOW_AT`, so redraws keep the pile. `SNOW_AT` restarts at load, when the snow is turned on, and each time the app comes back to the front.
- Row spacing: the round buttons sit 8 points apart now (were 16) so four fit beside the first time.
- Open: no season limit; it works all year.

## Daily visuals (3.308.0, DJ Dec 27, 2026)
- DJ, after the Christmas snow: "fun visual ideas like that ... that would rotate per day". Then: "build the visuals one at a time and allow me to view them in the app and approve them before you add them to the Slate. Let's build the visual that would be chosen today and finish it. Then tomorrow, next day, next day, etc. for a few days".
- `292-scenes.js` + `140-scenes.css`. `SCENES` lists them; each has `ok` (false until DJ approves that one, then set true), `find(games)` (its reason in the day's games, with a score; highest wins) and `draw(box)`.
- Preview is for the admin account only (`scnTry` checks `isAdmin()`): Settings > Look and text > Slate Labs > Daily visuals. Kept in `localStorage["slate-scene-try"]` until Done, so closing and opening the app shows the real opening. If the game isn't on his slate, the preview uses the day's best game and says so.
- 3.308.1 (DJ: "I don't see the visual"): the newest unapproved scene is also offered on the slate itself, admin only, as a "New visual" strip (`scnNew`, `scnBar`) with Preview and Later; Later or Done puts it away (`localStorage["slate-scene-later"]`) until the next scene.
- No button for it (3.312.2, DJ, Dec 27: "don't add the button at the top. Plays once for everyone and then has that game of day tag to replay it after that"). 3.308.0 to 3.312.0 had one left of Friends; it and its off switch are gone. Later scenes follow the same rule. An approved scene steps aside for falling snow. Nothing in Simple mode or on other days.
- NOW (3.310.0, DJ, Dec 27: "should play when the user scrolls to have the chiefs game shown ... It freezes, the visual plays, and highlights the game and says something like game of the day ... whatever reasoning Slate had"): `scnWatch` waits until 60% of the game's card is in view and no finger is down, then `scnPlay` glides the card under the lamps, holds the page about 5 seconds (each frame puts the scroll back) and dims all but the card (`.scn-hole`). `find()` gives `title` and `say`, which state only what the records show. A tap ends it. Redraws wait (`SCN.late`).
- DJ, same day: "Plays once in a day, but ... they should be able to trigger it again": by itself once a day (`slate-scene-played`; a preview plays once per app open), and the "Game of the day" label on the card (`.scn-tag`) replays it any time.
- One pick for everyone (3.315.1, DJ, Dec 27: "Game of the day should be chosen once per day. Same for everyone. Doesn't show the animation unless on the users slate"): `game_of_day` in `scripts/slates.py` picks from every game after the 4 AM CT build and writes `gotd` on `slates/<day>` once (`id` empty = no games at all since 3.319.1; `why`: records, ranked, winning, post, top25 or pick; the records it was picked on). Rebuilds carry it over. The page only reads it. College needs both teams ranked, or small schools with great records would win most days. Test before the morning's pick with `shots.py --doc "slates/<day>=file.json"`. Later scenes must also take their reason from the server, not from one person's slate.
- Afterwards nothing stays but the "Game of the day" label (4.0.5, DJ, Dec 29: "Want to remove the spotlights lighting on my slate page"). Two soft beams and a lit card used to stay; don't leave any light behind in a new scene. Reduce Motion: only the label, as plain text.
- Stadium lights: two teams at 60% wins or better after 8 games, football weighted a little; the card gets `.scn-lit`. Stays after that game is final. Soccer is not judged (records leave out the table).
- Check: `scripts/shots.py lineup --readonly --scene lights --teams "San Francisco 49ers"`.
- Approved: Stadium lights (DJ, Dec 27, 12:26 PM CT, "Add it for everyone"; live for everyone in Web 3.312.0). An approved scene drops out of the preview strip and Slate Labs. Each approval also gets a mention in the tour if it adds something to tap.
- Rejected: Through the uprights (3.318.0, removed 3.318.1, Dec 28; a kick through goalposts on the only NFL game of a Monday or Thursday night). DJ: "Remove it. Don't like it"; he also asked if it was the Game of the day. A second special game beside the Game of the day confuses, so don't add one without asking.
- 3.321.2 (DJ, Dec 28: "Game of the day slightly covers top buttons"): `scnRoom` moves the card down until its label is 6px clear of the Friends, Suggestions and View row, only when it comes right under them. Test with the View hint off (`slate-view-hint` = VH_DONE): the hint pushes the cards down and hides the problem.
- Arena intro (`intro`, 3.331.0, Dec 29): approved by DJ Dec 29, live for everyone in Web 3.332.0. The same Game of the day (`scnBigGame`), only a different look when it's basketball; score 2 puts it ahead of the lights. Colors from `pairColors`, or the second color when the first is gray; logos the 500-dark kind. A preview takes the day's game in any sport. Test with a Game of the day on the tester's slate through `shots.py --doc`.
- Helmet clash (`clash`, 4.17.0, Dec 30): approved by DJ Dec 30, live for everyone in Web 4.18.0. Football days. Shares `scnMeet` with Arena intro (last argument true = helmets, smoke and turf; false = logos, spotlights and hardwood). The helmet is our own drawing (`scnHelm`), shell in the team's color, stripe in its second color.
- A card too tall to share the screen with the words runs off the bottom (`least` and `.tight` in `scnPlay`).
- New Year's fireworks (`year`, 4.27.0, Dec 31): approved by DJ Dec 31, live for everyone in Web 4.28.0. Dec 31 and Jan 1, any sport, score 3 (ahead of the other looks). `scnYear` draws on a canvas timed by its own CSS animation, so tests can freeze it; about 1.5 ms of script a frame (lines of one color are drawn together; the water is one flipped copy at half size).
- This was the last of DJ's "few days" of visuals (Dec 27 to 31). Any more: only if DJ asks, each previewed by DJ first.

## One format for every one-liner (Dec 27, 2026)
DJ: "Motor city won hole 3 should show as a one liner like the football one. All matchups should show one liners in that format". Every card (slate, All games, Explore): a line about both teams in italics, a thin divider (Classic), then one "ABBR: ..." row per team in its color, in the order the card lists the teams.
- `hlTop(g, row)` in 100-highlights.js puts the italic line on live and finished cards. Live football: ball, down and spot. Finished: the watch-back fact (`wwbText`, 152; it used to be a line of its own at the bottom, class `wwb`, gone). Otherwise `hlVs`: how the two teams compare in ESPN's box score. Football total yards or time of possession, basketball shooting %, hockey shots on goal or hits, soccer shots and the ball, or corners. It skips a number the team rows already say.
- The comparison is `mu` on the live line (`hlCompute`) and in the phone's saved finals (`slate-hlc`; copies without `mu` are dropped once).
- Upcoming cards get the italic line only when there is a real line about both teams. No filler (DJ's one-liner rules).
- 4.13.2 (DJ, Dec 29, Everton 0-0 Man City: "No one liner?"): a 0-0 final with close shots and no 4-save keeper had no candidate line. `nil00` in 100-highlights.js now gives each team's shots, ranked last.
- The " · " in card lines is a drawn dot on a space (`hlDots` in 150-game-row.js, `.hl-dot`), so a wrapped row never ends in a dot. It is only on the card: read `hlLine` text, not the card's, where the dot matters.
- Not done: baseball has no comparison line yet (check ESPN's box before March). Golf tournaments keep their single line: no two teams.
- Explore: the one-liner has 10px above it (137-box-button.css); it had none and touched the lower logo.

## Highlights on finished cards, one channel per game (4.15.0, Dec 29)
- 4.38.0 (DJ, Dec 31): until highlights are posted the button plays the official condensed game and says "Condensed" (game.md, "Condensed games").
- DJ: "finished games, should show the channel without the play button, and show highlights with the play button". `statusSide` (060-cards.js) adds the Highlights button (`vidSide`, 144-game-video.js) once `/api/videos` has the game's video, and only then draws the channel as a plain `span.net`. DJ, same day: "Keep the channel button until the highlights are live". Golf and F1 have no highlights, so their channel stays a button. It plays in `lpPlay`, like the Videos row. The matchup page keeps its own Highlights capsule, so its header passes `noVid`. When a video arrives, `vidRedraw` draws the pages on screen.
- Small two-column cards don't show it (their one row is the best player); opening the card does.
- DJ: "Don't show universo as a secondary channel. Remove all secondary channels. Should only show one". `oneTv` (060-cards.js) picks it: the first channel that isn't Spanish-language, else the first. Use it anywhere a channel is shown. `tv_for` (scripts/slates.py) also sorts Spanish-language channels last, because the worker and the iPhone app read the first one. On TV still groups by every channel.

## The right side of a card is centered on the teams (4.15.8, Dec 29)
- DJ: "Doesn't seem like the info on the right is centered on the matchup cards". The stack was centered on the whole left side, league line included. `146-card-sides.css` pads it by the league line's height (`--lgh`, measured by `sideMid`'s ResizeObserver in 150-game-row.js, because the line can wrap). A tagged card with no league line gets equal space above and below, so the tag stays clear.
- Marquee (a strip on the top line), small two-column cards and golf/F1 cards are left alone. Glass: the + on All games is its own column now, not in the corner.
- Measured within 2 points of center: Classic and Glass, smallest, default and largest text, 1 to 4 lines, with and without a tag, a wrapped league line, live, upcoming and finished.

## One-liners that repeat the card (4.18.3, Dec 30)
- DJ, on the Game of the day (Miami vs Utah, "CFP quarterfinals kick off with a Fiesta Bowl between Utah and Miami and a host of star players"): "Repeat of information already on the card". It was ESPN's preview headline. `pvBlandHead` now also drops a headline that names both teams and the occasion (bowl, round, CFP, cup) with no number, no other name and no story word (unbeaten, rematch, title, first...). Saved lines are checked too, so phones drop it at once.
- New football lines in `pvCompute`, college and NFL: `common` (an opponent both played in their last five: 58 when both won by 3 or less or in overtime, 45 when one won and one lost, 38 / 36 when both won / lost) and `ovd` 42 (strength on strength from ESPN's points, rushing and passing averages, thresholds in FL). ESPN's own headline is 44, the NFL playoff race 62.
- No Game of the day special case: the same rules for every card, and nothing is written by Claude.

## Game count on future days (4.22.3, Dec 30)
- DJ: "Show how many games on slate that day, for future days". The day line only had the count within a day of today; `n3Top` (283-three-pages.js) now adds it for any future day ("In 3 days · 10 games"). It's your own slate's count, and there is none until that day's games are loaded. Days before yesterday still show no count (not asked for).
- Two pages on the open Duo: the day line ran under the Settings button (today's too), so there it is 12px with no calendar mark (097-panes.css, end). The date is still tappable.

## Player-and-team headlines (4.24.6, Dec 30)
- DJ: "Comma error on Dayton game" ("Dockery, La Salle Explorers to visit Derkack , Dayton Flyers", ESPN's own text). `pvBlandHead` now drops a headline that is only names, a host/visit/face/square off verb and more names, with players on either side and "to visit" / "to host". Saved lines are checked too. Run against the 273 games with ESPN headlines from Dec 27 to 31, it dropped five more, all of this kind, and no real storyline.
- A space before a comma, semicolon or colon is removed from ESPN's headline when it's read.
- `pvMatchOpen` ignores hyphens in names: ESPN's "SIU-Edwardsville plays Lindenwood, seeks 5th straight home win" got past it and landed on Lindenwood's row.

## Fireworks button (4.31.0 and 4.31.1, Dec 31)
- DJ: "Move fireworks button to be more accessible on slate page". `#fw-fab` (fwFab in 022-fireworks.js, 139-fireworks.css) floats bottom right above the day arrows instead of sitting in the top button row.
- New Year's Eve and New Year's Day only, so nothing to remove on January 2.

## Event names are one line (4.67.2, DJ Jan 1, 2027)
- DJ: "The title of this cfp game on the matchup card is too long. Find a better way for this, maybe collapsed with … and selecting will expand it or something". Replaces 3.138.1's wrapping (and Glass's two lines).
- `noteShort` (150-game-row.js) writes the short name: "CFP Quarterfinal · Cotton Bowl", "NCAA Tournament · Sweet 16 · East" (the round before the region, so a cut keeps the round), "NBA Play-In · East · 7th vs 8th". A non-playoff bowl loses its sponsor only past 24 characters ("Pop-Tarts Bowl", "Duke's Mayo Bowl" are real names). Checked against 352 real ESPN names, Dec 2025 to Jan 2027.
- A name that says the league ("CFP", "NBA Cup") drops the league in front of it; past 24 characters the league is its short tag on every phone (`.lg-s`). The NCAA Tournament keeps CBB / WCBB: that's what tells men's from women's.
- What still doesn't fit ends in "…". No tap target on the "…": the card's own tap opens the quick look, which starts with the whole name (`trayBlock`, past 24 characters). The matchup page shows the short name too (its line cut the long one).
- `g.note` itself is never changed: playoff checks, Game of the day (`gotdRest` gets the raw note) and search read it.
