# Matchup page (game detail)
Last updated: Dec 31, 2026, 4.33.0

## Done
- 4.33.0 college starting QBs (DJ picked "Build both parts", Dec 31, after "Slate is showing the wrong mizzou QB"): ESPN has no depth charts,
  injuries or transactions for college football and keeps players who left as active. `worker/qbcheck.js` searches the news on game day (from 7 AM
  Central, and 100 minutes before kickoff) and falls back to who started the last game (first passer in ESPN's play-by-play). The answer is in
  `live/cfb-qb`, what each look found, dropped and cost in `live/cfb-qb-log` (both readable with the public key). The app gets it through `/api/depth`:
  `bxDepth` (starter), `bxCollegeOut` (injury report and leaders), `BX_SAT` (scoreboard leaders in `qlLearn`).
  Checked before saving: the page must be one the search returned; a change of starter needs a page that names him or two sites that expect him; "out"
  needs a reason. To correct one by hand: `BY_HAND` in worker/qbcheck.js (used when the news check has nothing for that team). `QB.ONCE`: a new label checks the next three days at once.
  Test, Dec 31, 8 games: Haiku 4.3 cents a look, Sonnet 7.8; both named all 16 starters, Sonnet found more players out, so bowls use Sonnet and the regular season Haiku.
- 4.23.2 (DJ said yes, Dec 30): the favorite star beside a long name on the poster was cut off. `posterFit` (140-game.js) adds `.fv-in`
  when the star has no room beside the centered name: name and star are centered together and both names shrink a little to fit.
- Header: league, teams (tap for team page), status, standings, location, Add to slate, Live feed button.
- Betting line strip under the header, then Claude's button (write preview / write recap / Regenerate) right under it, in every sport.
- Upcoming: Preview, Player stats (this season, not soccer), Team stats (this season). Live: Top performers and players, Team stats, Preview. Final: Recap and players, Team stats.
- Quick look (tray, `trayBlock` in `110-box-score.js`), before the start: location, betting line, Claude's preview or button, then the rest. Once a game is live or final, the location moves to the foot of the tray, under the box score (3.123.2: DJ missed it on a live neutral-site game, Dayton vs Northwestern; it used to vanish at tip-off). Soccer shows lineups once announced, no season player stats.
- Code: `src/app/140-game.js` (`renderGame`, `previewSections`); Claude's button is `gameClaudeCtl` in `080-claude.js`.

- Players who left (3.313.0, DJ: "Maybe an asterisk that explains he was sent to the Vikings on x date"): NFL Player stats before the
  start keep his row, with an asterisk and a line under each table he's in (`bxMoved` in `110-box-score.js`). `/api/moved?lg=nfl&team=`
  (`worker/moved.js`, kept an hour) lists someone only when he's off ESPN's roster file (which includes injured reserve, suspended and the
  practice squad) and either his own ESPN page has another team or "Free Agent", or his old team's newest transaction about him says waived,
  released or traded and he isn't in its minors. How and when comes from ESPN's transactions, his old team's list
  first, then his new team's; if neither says, only the new team is named. ESPN once sent the Browns' stats for the Bills, so the
  team id of both files is checked. Check every team: `NODE_USE_ENV_PROXY=1 node scripts/moved_local.mjs nfl 13 16`.
  Every sport but soccer since 3.314.0 (DJ: "Build that for all sports"). ESPN files transactions by calendar year (`season=2026` is the
  year, even for the NBA's 2027 season) and shows only this year's by default, so the worker asks for last year's too once a season
  crosses New Year. College has no transactions ("Now at Keiser"). Soccer (checked Dec 27, 2026): no transactions, a player who leaves
  is dropped from the club's list, and ESPN's player pages name youth or wrong clubs (Luke Shaw: "Leamington"), so nothing is marked. The
  Premier League's Fantasy feed (`scripts/eplnews.py`) does keep players who left, with goals and assists, if DJ ever wants them added.
  Team pages' Player stats have it too since 3.313.1 (`tmStats` in `130-teams.js`; `tmMoved` reads `bxMvd`, which `bxMoved` fills).

## Open
- Nothing asked for yet.

## Decisions
- "On your slate" / "Add to slate" is a small 30px button on the right of the header card, beside the conference and arena lines (DJ, 3.66.5: "too big, should be on the right side"). Done in CSS only (`.gv-head` is a two-column grid; end of `040-components.css`); the tap area stays 44 points. It sits below the score row, so it's clear of the folded Duo's clock.
- No Player stats section before the start for soccer (DJ, 3.52.5). 3.52.5 hid it for every sport; DJ wanted it back for the others (3.52.7).
- Claude's button lives at the top of the page only, not inside the sections (DJ, 3.52.5). The quick look keeps its own button, ordered the same way (under location and line, 3.52.8).

## Soccer live one-liners (3.60.2)
- Own goals are written as "an own goal by <player>" (ESPN's keyEvent participant is the player who put it in his own net). They're never the subject of "has scored" and never a team's standout: liveLeadLine drops any leader named "own goal".
- A goal with no scorer name from ESPN is left out of the scorer list, not called an own goal.
- 3.62.1: a missed or saved penalty with no name from ESPN names the team instead.
- Not checked on a live game yet (no soccer on when it shipped); worth a look next time an own goal happens.
- 3.62.3 (DJ: "I want to know which team missed the penalty, as well as the player"): soccer lines name player and team, as "Arsenal's Saka has missed a penalty", "an own goal by Chelsea's Smith" (the player's own team), "set up two goals for Arsenal", "Arsenal's Raya ... clean sheet". Team alone only when ESPN has no name; lines are rebuilt each refresh, so the player appears once ESPN adds him. Checked against six real games with own goals and a saved penalty (Nov 2026 EPL, Bundesliga, Serie A).

## Players to watch stats (3.66.6)
- DJ: "Pritchard here should show his 3 point percentage or something instead of saying Boston guard." Claude sometimes wrote a role ("Boston guard") as the stat line when ESPN's game summary had no numbers for that player (it only lists each team's leaders).
- Now every Players to watch row (quick look and matchup page) shows ESPN season numbers: `pwFill`/`pwLine`/`pwRow` in `080-claude.js`, fetched once per team per session from ESPN's team season stats (`seasonFetch`), matched by name. The numbers follow Claude's line and note ("Shooting from three" → 3P%, "glass" → rebounds, "creator" → assists); otherwise points plus rebounds or assists of 5+, or 3P% for a 4+ attempt shooter. Hockey: G, A, PTS (goalies SV%, GAA, W). Football: pass yds/TD/INT, rush yds, receiving, tackles. Baseball: AVG/HR/RBI or ERA/W-L/K. Soccer: goals, assists, games.
- If ESPN has no match, Claude's own line shows only when it has a number; a role alone is never shown. Top performers (recap) keep Claude's box lines.
- The preview prompt (`worker/index.js`) now says each line must be numbers, never a role.
- shots.py now closes the welcome screen on the test account before taking pictures.


## Lockdown tag (3.100.5)
DJ (Nov 17, 2026): Top performers tag "🔒 Lockdown" needs STL + BLK >= 5 (was 3; 3 was our own pick, not from a source).

## Recaps: standouts lead (3.100.6)
Recaps are written by Claude (Haiku 5.5, low effort) when someone taps Write/Regenerate on a finished game, from trimEspn facts (score, game leaders, team stats, quick box recap, ESPN article) plus one web search; shared by everyone and locked 12 hours (SHARE_MIN) unless the stored recap.v is older than RECAP_V (worker). tick.py marks it final 50 minutes after writing. recapStandouts(sum) in 080-claude.js lists big box-score games; the recap prompt must lead with them.

## 3.107.0 (Nov 18): Send a game
**Out of the app since 4.0.8, saved in `docs/retired/share-button.js` (DJ wants it back later).** Code was: `src/app/142-share.js` (`shareBtn(g)`, `shareText`, `shareUrl`), one line in `140-game.js` (the `gv-acts` row).
- "Send" opens the phone's share sheet (`navigator.share`) with the matchup, start time, channel and a `?game=<id>` link
  (the link a tapped alert uses). No score, ever, so it can't spoil a game. No share sheet: copies the line (`toast`).
- Like "Add to slate", it isn't shown on past days or custom games.
- Open: not tried inside the iPhone app (the share sheet there depends on the app's web view allowing `navigator.share`;
  if it doesn't, the copy fallback runs). The link opens the game only on the day the game is loaded.

## 3.108.0 (Nov 18): Game flow (win-chance line, shot chart)
Code: `src/app/146-game-graphics.js` (styles inside, `GFX_CSS`), two `section("gfx", …)` lines in `140-game.js`.
- Live and final football and basketball games get a "Game flow" section, closed to start. Opening it fetches ESPN's
  game summary (`bxFindEvent` → `bxSummaryUrl`), cached per game (60 s live, kept once final).
- Win chance: `winprobability[].homeWinPercentage`, one point per play; home up, away down; quarter marks from each
  play's period (men's college: halves). Shot chart (basketball): `plays[].coordinate` on shooting plays, hoop at
  (25, 0), x 0-50; free throws and heaves past half court have no spot and are skipped. Made = team color, miss = ring.
- Hidden scores: the section shows `boxGate` until the box score is shown. Nothing is estimated.
- Open: seen on a finished NBA game (iPhone, folded Duo). Not seen: a football game, a live game, the unfolded Duo.
  Hockey shot map not built. `shots.py game:<team>` still finds 0 games; open a card and tap Full matchup instead.
- 3.109.1 (DJ, Nov 18: "Keep the share a game option for the future, remove for now"): the Send button is off behind
  `SHARE_ON = false` in `142-share.js` (since 4.0.8 the code is in `docs/retired/share-button.js`). Don't switch it back on unless DJ asks.

## 3.121.6 (Nov 20, 2026)
- Players to watch (pwNote, 080-claude.js): "Leads Dayton in…" for college/soccer, "Leads the Nuggets in…" for pro.

## Soccer lineup pitch (3.121.15)
- Players are placed by ESPN's `formationPlace`, which is Opta's numbered spot (1 keeper, 2 right back, 3 left back, 5/6 centre backs, 4/8 midfield pair, 7/11 wide, 9/10 forwards). `SOC_SPOTS` in `090-box-data.js` lists each of the 24 Opta formations as rows from the back line forward, left to right with the team attacking up the screen (from mplsoccer's Opta table; checked against ESPN games that send detailed positions like CD-L, AM-R). Unknown formations fall back to the old guess from position letters.
- Root cause of the Man United at Liverpool bug (Nov 22): that game only had G/D/M/F positions, and the old code sorted by depth then place number, so 4-2-3-1 put the right winger (7) in the holding pair and the RB on the left.
- ESPN changed `subbedIn`/`subbedOut` from true/false to `{didSub: false}`; read through `socSubbed()` (and in `worker/alerts.js`). Before this, every bench player showed ↑ and starters were greyed.

## 3.122.0 (Nov 22, 2026): "Generated by Claude <when>" on every Claude write-up
- DJ: "Everything in the app generated by Claude via buttons should show when it was last generated."
- One helper in `080-claude.js`: `clWhen(at)` ("today at 7:04 PM", "yesterday at…", weekday within a week, else "Nov 12 at…") and `clStamp(at, cls)` (a dim `.pv-at.cl-at` line, "Generated by Claude …"). Use it for any new Claude output.
- Game: the stamp sits right under the quick read and under Claude's recap (not the box-score recap), in the quick look and on the matchup page. Preview time = `newsAt` (a recap later moves `updatedAt`); recap time = `recap.at` (`pvAt`). The old `byLine` (070-navigation.js, shared) is no longer called; remove it next time someone holds that file.

## Soccer lineup: the floodlit pitch (3.123.0)
- DJ passed on eight mockups' worth of plain pitches and lists ("something creative") and picked the floodlit pitch: a night pitch seen from behind the team's own goal, players as pins that get smaller up the pitch, team name and formation in the corner.
- Drawn in `socLineup` (`090-box-data.js`): `P(x, y)` projects pitch metres to the box (camera distance `D`, visible length `L`); grass bands and markings are one SVG; pins are HTML placed by percent and scaled. Styles are the `.soc-pitch` block in `040-components.css`.
- It keeps fixed night colors in every look on purpose (a broadcast graphic, like the Live feed's field). The keeper's pin is white; the rest use the team color.
- Formations with five outfield lines draw pins 16% smaller so far rows don't overlap. Lines of five use narrower name plates (`.tight`).
- Not done: players who came on don't take a place on the pitch (they show on the Bench line with ↑ minute), same as before.
- 3.123.1 (DJ: "don't like the small line beneath each player's name... too small, can we get player pictures in?"): the tick under the name is gone, pins 40px and names 13px, the minute a player came off moved into the tag by his number. Player pictures: ESPN has almost no soccer headshots (1 of 22 starters in Man United at Liverpool, about half of an MLS roster), which is why `bxFace` skips soccer. Photos need another source; waiting on DJ's choice.
- 3.124.0: player pictures on the pitch (DJ said yes to TheSportsDB, Nov 22). `worker/photos.js`: `/api/photos?team=&p=a|b` looks each starter up by name on TheSportsDB (free key), accepts only a soccer player at the same club (or the one exact name match), and answers with `/api/photos/img?u=` paths so the phone only talks to Slate. Kept in the edge cache: found 30 days, none 1 day. **Limit, measured:** about 10 lookups, then TheSportsDB refuses (429, Cloudflare 1015) for about 3 minutes; the worker then sets a 200-second "cool" marker and answers `wait`, and the app (`socPhotoLoad`) asks again every 70 seconds while that pitch is showing. So the first time a team is opened, pictures arrive about 10 at a time; after that they are instant. Players without a picture keep the number circle.
- Coverage checked: all 11 Liverpool starters and the 4 Man United players looked up had pictures. Not measured across other leagues (the limit made a full sweep too slow).
- Layout with pictures: pitch is 10:13.5, camera `D` 130, keeper at 0.02 and lines from 0.27 up; picture circle 46px with the number on a badge; event tags sit centered above the head; a player who came off is greyscale.
- Ideas if the slow first load bothers DJ: warm the pictures from the worker's cron for today's lineups and keep them in Supabase instead of the per-city edge cache.
- TheSportsDB and its image host are blocked from Claude's cloud sessions; test through the live worker (`/api/photos?...&debug=1`).

## Long press on a game card (3.124.1)
- 4.11.1 (DJ, Dec 29: "Holding down on the scores or slightly to the right of them on iPhone Duo should open game preview"): the press is listened for on the whole card (`row`), not only `.g-main`, whose box ends at the score's right edge. `lpSkip` leaves out anything with its own tap (Feed, Box score, channels, +, the quick look). Not new in 4.10.4: it had never worked there, on any phone.
- 4.10.4 (DJ, Dec 29: "Holding down in the app attempts to highlight text on the matchup cards"): only `.g-main` (the teams) had `user-select: none`, so the clock, tags, one-liners and quick look could be highlighted. The rule in `040-components.css` now covers whole game cards on every page. A new kind of game card goes in that rule. `lpHold` in `150-game-row.js` puts `lp-held` on the page from the moment a long press opens the matchup until the finger lifts, since iOS would otherwise highlight the new page. Explore's previews and headlines stay copyable on purpose. Checked by computed styles and simulated touches in Chromium, not on an iPhone.
- Holding a card's teams for 450 ms (iPhone, folded Duo, All games in either pane) opens the full matchup at once, while the finger is still down (`lpT` in `150-game-row.js`).
- DJ (Nov 22): "a delay and shows a different page first". Cause: the open ran from a timer with the finger down, so `renderHeld` (240-chrome.js) held the redraw until 0.4s after lifting, while `setView` had already scrolled the slate to its top (the "different page"). Fix: the open runs as the press's own redraw (`agTapping`), the press stops counting as a finger down (`agDown = false`), and letting go doesn't add the 0.4s wait (`agSwipeAt`). Test: the long-press script in the thread drove a touchstart and timed the page switch (slate jumped at ~600 ms and the matchup never drew while held; now the matchup is up at ~500 ms).
- 3.130.0: Slate ratings on the pitch and in a list under the bench: see docs/pages/soccer-rating.md.
- 3.130.1 (DJ: "I'd rather use headshots than full body pictures. And I don't like graying them out when they are subbed off"): `socFace` in `090-box-data.js` reads the cut-out picture on a canvas (same origin through `/api/photos/img`), finds the head (width near the top, then the row where the shoulders make it 1.45x wider) and `socPhotoPut` zooms the picture so the face fills the circle (`.soc-ph` clips it; the medium 350px picture is used so it stays sharp). A picture with no clear background keeps the old top crop. Subbed-off players are no longer dimmed or gray; the ↓minute tag is the only mark. (The same release tuned ratings toward FotMob; 3.130.2 undid that, see docs/pages/soccer-rating.md.)
- 3.130.3 (DJ, with a matchup-page screenshot: "They're too small"): the picture circle is `clamp(52px, 15cqw, 84px)` of the pitch's width (`.soc-pitch` is a size container), 12cqw when five stand across (`.tight`); the pitch is now 10:15 and the lines are spread `0.25 + 0.77 * t^1.12` so the far rows no longer overlap. Ratings changes in the same release: docs/pages/soccer-rating.md.
- 3.130.6 (DJ's screenshot: Man Utd showed numbers, no faces, hours after they had shown): not reproducible from the cloud (the list and all 33 picture sizes answered fine), so the likely cause is the edge cache being per Cloudflare location plus TheSportsDB's 10-lookup limit. Now: `worker/photos.js` also writes every answer to a Supabase doc per team (`photos/<team>`, read before any lookup; older edge entries are copied in once, flag `s`), the app keeps found pictures in localStorage `slate-soc-photos` for 30 days, and `socPhotoPut` falls back medium to small, then retries, before removing the picture. If it happens again, ask DJ which team and check `/api/photos?team=..&p=..&debug=1`. The formation label moved next to the team name (left) because the folded Duo's clock and Wi-Fi cover the top right.
- 3.133.1 (DJ: "Basketball box score doesn't show free throws and percentages for shooting stats"): the quick look's box score (also the Live feed's, which reuses it) now lists FT after FG and 3PT (`BX_COMPACT.bball`); the full box score already had it. Every basketball made-attempted cell (FG, 3PT, FT) gets its % beside the number in small muted type (`bxPct` / `.bxp-pct`), worked out from ESPN's made and attempted numbers (ESPN gives players no % in the box score); none with 0 attempts. The column width math counts the % so the columns still line up; the rows already scroll sideways, so narrow screens don't break. Team row already showed FG/3FG/FT % under each number.

## Tournament name on game cards (3.138.1)
- DJ (Nov 25, screenshot of "College Hoops Southwest Maui Invitational - Fifth Place Game" cut off with "…"): wants the whole name. The card's top line (`leagueLine` / `noteShort` in `150-game-row.js`) now flows like a sentence (icon, league, event) and wraps back to the card's left edge instead of ending in "…" (`src/styles/105-event-label.css`; display block beats the old flex + ellipsis, including the Finished section's `display:flex !important`). Measured on Nov 25's 43-game slate: every name fits in 2 lines on iPhone, folded and open Duo.
- `noteShort` also tidies names: "Southwest Maui Invitational" → "Maui Invitational" (the only sponsor word removed by name), "pres. by X" dropped, "Fifth Place Game" → "5th place", "Championship Game" → "Championship", " - " → " · " with a no-break space so the dot never starts a line. Add other sponsor words by exact name only, never a general rule.
- Kept the league name ("College Hoops") on purpose: it's how men's and women's hoops tell apart, and the event names rarely say so. The 2-column small cards on All games still hide this line (unchanged).

## The long preview (3.187.0, Nov 28, 2026)
- DJ (Nov 27): previews were "too much talk of recent results". The quick read (3.183.4) is now one paragraph about storylines, with at most one past result, and form in a few words.
- The long read is no longer paragraphs. DJ picked a mix of two mockups (A storyboard + B tale of the tape; mockups in project files `matchup-preview/`) and asked for "more to read/see at once" and team logos. It is drawn by `pdBlock` in `src/app/141-preview-deep.js` (styles inside, `PD_CSS`):
  tale of the tape (logos, table spot or rank and record, form, the season-leader categories both teams have, past meetings bar), Claude's big question, "The preview" in up to 4 storylines (tag tinted by team color, team logo), recent results tiles, "What decides it", the Generated by Claude stamp.
- Claude writes only words: `deep: {question, parts[{tag, side, title, text}], decides}` (worker/index.js preview prompt, `deepOf`). Every number, result and logo comes from ESPN's game summary (leaders, lastFiveGames, seasonseries), fetched by `pdLoad` and cached 30 minutes per game.
- Data-only version (DJ: "If there isn't enough... a simple version just based on data"): no preview written, or Claude returned no parts, shows the tape and recent results only. Before kickoff only.
- After the game the full preview folds under "Before the game" (same saved open/closed choice as the old deep dive). Old previews without parts still show the old paragraphs; Regenerate works right away for them (PREVIEW_V in the worker).
- DJ dropped a "Key duel" section ("doesn't provide much"). The big question must name the team each part is about.
- Fact check: "winless in five" is now checked against the last five results instead of the season record (it was dropping true sentences); `question`, `decides` and `parts` are checked like other text.
- 3.189.0, after the game (DJ: "the same for post game"; mockup `matchup-preview/postgame-mockup.png`): `pgBlock` / `pgTape` in 141-preview-deep.js. Scoreboard (logos, final, line score), five team stats per sport as split bars (`PG_STATS`, ESPN boxscore team stat names; lower-is-better ones flagged), Claude's headline ("The story"), top performers (`boxStars`, unchanged), "How it was won" parts, "What it means". Claude's recap JSON has `story {headline, parts, means}`, saved as `recap.deep` in the preview's shape (question/parts/decides). RECAP_V 3 lets older recaps be regenerated at once.
- DJ removed a win-chance chart from the post-game mockup ("confusing"); the Game flow section still has the full one. Shown only once the score is shown (boxShown); the parts also wait for the recap to be shown (recapShown). Older recaps keep their paragraph inside the new layout.
- 3.189.0 also (DJ, Nov 28): storyline (big question / story) at the very top of both; part tags are the app's `fd-tag hot` pills with an emoji (`PD_EMOJI`); Players to watch moved inside the preview (`pwRow`, the separate card is skipped when the new preview shows); leader rows are headshot + name + one key number (`pdKeyVal`, `pdFace`; DJ: football was "too much focus on player stats"). Prompts: stories and things to watch for first, numbers only when extraordinary (PREVIEW_V 4, RECAP_V 4).
- 3.189.2 (DJ: Players to watch "just doesn't match up with other designs"): `pdWatch` draws it with `tpRow`, the Top performers card and rows; a team lead from `pwNote` becomes a "👑 Most …" pill.
- 3.189.3 (DJ: "Need either team logos or player headshots"): Players to watch swaps the jersey for the headshot from ESPN's leaders (`pdFace`) or the team logo (`pdBadge`).
- 3.191.0 (DJ: "highlighting surprises or changes from last starting lineup"): soccer pre-game "Lineup changes" in pdBlock (`pdXI`, `pdLastXI`, `pdLineup`): this game's ESPN starters vs the starters in each team's newest lastFiveGames match (fetched once per event). In / benched / not in squad, as tpRow rows with pill tags. ESPN's summary is fetched every 2 minutes in the 90 minutes before kickoff until the XI appears.

## 3.191.3 (Nov 28)
- Recent results tiles moved right under the tale of the tape; the Form dots row shows only when ESPN gave no tiles (DJ: duplicate).
- Players to watch rows have no tags (DJ disliked "👑 Most ..." and the cut-off team-leader note); photo, name and season line only.

## 3.192.0 (Nov 28): quick look for finished games
- 143-quick-final.js (qlFinal), hooked in trayBlock0 (110-box-score.js). Football and soccer only (QL_SPORTS); other sports keep the old drop-downs until DJ picks a design.
- Line: Claude recap headline if written, else from period scores (football) or goal order (soccer). Bet chips from the pregame line (who covered, over/under); replaces the line strip.
- Football: Player of the game = winner's best by yds/10 + TD*6 - INT*4, plus next two. Soccer: goal scorers per side + possession, shots, on target bars.
- Next (DJ, Nov 28): redesign the quick look before, during and after the game for every sport, one sport at a time with mockups, football first.
- 3.193.0: football before (qlPre: line, one player to watch per team from ESPN season leaders, quick read clamped to 3 lines; pv-watch, injuries, headlines removed from the tray) and during (qlLive: situation from LIVE sit, last real play, top two by the Top performers score). Positions come from ESPN leaders (box score has none). DJ picked "A · Faces" + positions.
- 3.193.2: soccer scorer columns headed by team badge + name; soccer line leads with a brace/hat trick or a 3+ goal win.

## Betting lines kept current to kickoff (3.197.1, Nov 30)
- DJ: Oklahoma at Missouri showed an old line. ESPN's DraftKings feed: opened MIZ -1.5, closed OU -1.5 / O/U 42.5; Slate's saved line was OU -1.5 / 41.5. Cause: scripts/tick.py refreshed `previews/D` odds only for the top 12 slate games, other people's slates and today's requests (summary pickcenter); a game opened earlier kept whatever line it had. And the app ranked that saved line above its own fresh fetch.
- Now: tick.py refreshes every pre-game entry in `previews/D` that has odds from the scoreboard it already fetched (`odds_of`, no extra requests; the scoreboard keeps moneylines under `moneyline.<side>.close.odds`). Only while ESPN says "pre", so the saved line freezes at kickoff as the closing line.
- App (`oddsStrip`, 110-box-score.js): before kickoff the game's own ESPN fetch (`b.odds`, refreshed every 20 min) wins; after kickoff the saved line wins. `previewBlock` (080-claude.js) no longer draws its own line in the quick look; `oddsStrip` does.
- Open: tick runs every 10 min, so a move in the last ~10 minutes before kickoff can be missed. ESPN only carries one book (DraftKings); no paid odds service (DJ's rule).
- 3.199.0 (Nov 30): basketball quick look, "A · Faces" (DJ's pick): before = leading scorer per team (summary leaders pointsPerGame), during = lead + clock, last play (sum.plays), best player per team, after = Player of the game (pts + 1.2 reb + 1.5 ast + 2 stl/blk − TO) + two more. All quick look player cards are one per line now (DJ: "make sure player names don't get cut off"). Live basketball couldn't be screenshotted on ship day (no games on); qlLive is wrapped in try so a failure falls back to the old box. Next: hockey, baseball, soccer before/during.
- 3.200.0 (Nov 30): soccer quick look before and during, A + A (DJ's pick). Before = lastFiveGames form dots (games before kickoff only) + goalsLeaders top scorer per team (initials; ESPN has few soccer headshots). During = qlSocLive: lead + minute, last goal/card from b.ev, then qlSoccer (scorers + bars). Live soccer couldn't be screenshotted on ship day. Next: hockey, then baseball.
- 3.201.0 (Nov 30): hockey quick look, "B · Goals + stats" (DJ's pick). Before shares the soccer block (lastFiveGames + points leader with G/A). During/after = qlHkBody: goals from sum.plays scoringPlay (play clock = time elapsed), PP/SH/EN tags, running score; bars shots, PP (goals of chances), faceoff %. qlBarC swaps too-dark team colors for the alt color. qlBets skips moneylines (|line| >= 50). Checked live on OTT-NSH. Next: baseball (off-season until spring).

- 3.208.6 (DJ, folded Duo: "Game score is covered in this view"): the header's team rows (`.gv-teams`, which end in the scores) stop short of the clock and Wi-Fi, the same way the status line under them already did (`099-duo-corner.css`). The same rule covers the unfolded Duo's right-hand page when the app reports the clock over it (`--pn-isl`); it does nothing when that is 0. Only the header moves; rows further down still run edge to edge (DJ rejected a full gutter in 3.36.1).

## Feed button vs stat lines (3.208.7, Dec 2)
- The card's Feed button (32 points tall since the button kit) covers the last line under the teams and part of the one above it. Both now stop 92px short of the right edge (`050-ux-review.css`, `.hl-row:nth-last-child(2)`); higher rows keep the full width (DJ, 3.176.1). Found on a regular iPhone (390 wide), where long college lines are common.
- Open: a long line can still break inside a stat, e.g. "(7-" / "12 FG)". Fixing that needs the stat text itself to keep "(7-12 FG)" together.

## Full-game highlights on YouTube (3.212.0, Dec 3, 2026)
- DJ: "I don't want ESPN's short form highlights videos. I want to wait until full game highlights are released, usually on YouTube, and provide a link to them." And: "For some, it may not be posted by official league channels. Need a way around this too."
- A finished game gets a "▶ Highlights" capsule beside Add to slate on the matchup page (shown on past days too), and "▶ Full-game highlights · <channel>" above Full matchup in the quick look. Only once a real video is found; never a generic search link. The link names the channel, never the video title (LALIGA's titles carry the score). In the app it opens through `nativePost({t: "open"})` (the YouTube app or Safari); no new iPhone build needed.
- Finder: `scripts/videos.py`, run by tick.py every 10 minutes for the day (D) and for the day before (only its slate games still waiting). Saved to `videos/<day>` (`games: {id: {v, ch, len, src, full}}`, `pend` = slate games still being searched). The app reads it through the worker, `/api/videos?d=<day>` (2-minute edge cache), not Supabase directly, because `src/boot/db-shim.js` only reads its SHARED list straight from Supabase.
- Source 1, official feeds (YouTube RSS of each channel's long uploads, `UULF` + channel id; no key, Shorts left out): NBA ("X at Y | FULL GAME HIGHLIGHTS"), NHL, NFL, MLB, MLS ("Full Match Highlights"), NBC Sports (Premier League), LALIGA, Serie A, Bundesliga, CBS Sports Golazo (UCL, UEL, cups), ESPN (college "Full Game Highlights"), ACC Digital Network, Big Ten Network, Big 12, BIG EAST. A feed only holds the newest 15 uploads, which is why it runs every 10 minutes.
- Source 2, YouTube search (scraped results page, no key) for slate games (everyone's slates) that no feed had, or had only a short conference cut: one search 20 minutes apart, then 40, 80 ... up to 4 hours; given up 40 hours after the start; 8 searches a run. Kept only: a verified channel (or one of the feed channels), 2 to 35 minutes, uploaded after the game, title names both teams and says highlights. A "Full Game Highlights" upload beats a 3-minute conference cut.
- Title rules (`title_ok`): both teams in the same "|" part of the title; a short school name inside a longer one doesn't count ("Texas" in "North Texas" or "Texas A&M"); reaction, postgame, preview, live, condensed, full replays, simulations, picks and the like are thrown out; men's games reject "women", and a women's game without "women" in the title is accepted only when the two schools' men didn't also play that week.
- Tested Dec 3 on DJ's Dec 1 and Dec 2 slates: 21 of 23 finished games found (ESPN, ACC, BIG EAST, MLS channels). Not found, correctly: Pittsburgh at Missouri and Auburn at Clemson (no real highlights posted, only fan uploads and reactions). Untested: NFL titles (only previews in the feed on a Wednesday), MLB (offseason).
- YouTube is blocked from Claude's cloud sessions; test on GitHub Actions (a throwaway workflow on a branch) or read `videos/<day>`.
- Open: searches are only for slate games, so a non-slate college game with no feed match shows nothing. ESPN's feed is busy, so its college videos often come from the search.
- 3.248.1 (Dec 13), DJ: "official game highlights for all games. Not random ones that are quickly uploaded to YouTube after game time." The search used to keep any verified channel, which let in re-uploaders (Footballia, Sponitor, Samodelki Vitmana, GAMETIME HIGHLIGHTS, Arabic and Russian channels; ~40 games Dec 3–13). Now a search result counts only from: a feed channel (by id), a verified channel named in `worker/official-videos.json` (leagues, conferences, US English rights holders), or a verified team channel of one of the two teams (`team_channel`: the team's name plus at most Sports, Athletics, Basketball, Football, MBB/WBB, so "PurdueSports" yes, "Purdue Fans TV" no; saved with `team: true`). Spanish and other-language rights holders (Fox Deportes, Telemundo, NBA Brasil) are left out on purpose. Old unofficial search hits are dropped when videos.py next touches that day, and `/api/videos` drops them for every day (only `src: "feed"`, `team`, or a listed channel name goes out). To trust a new channel, add its exact YouTube name to the JSON.

## 3.221.8 (Dec 11): headshots, Form and health for both teams
- Round headshots (`.pd-face img`, 141-preview-deep.js) are centered with left 50% + translateX(-50%) and 150% of the circle wide, so they fill any circle size; the quick look's own px overrides were removed. DJ: "not centered and don't look correct" (they were 44px wide in a 40px circle, nudged left, head small).
- Form and health (`pdHealth`, 141-preview-deep.js; called from `previewSections` in 140-game.js and the data-only preview) is ESPN-only, per team: record and streak (ESPN standings in the game summary), days off since the last game (before the game only), the injury report sorted Out, doubtful, questionable/game-time, day-to-day, with the injury and ESPN's expected return for Out players; "No injuries reported" when ESPN lists none. Then "Head to head": the last meeting from either team's this-season results (l5Season), else ESPN's season series, else Claude's pv.series. Claude's old `pv.injuries` line shows only when ESPN's data hasn't loaded. DJ (Dec 11): "should include the two teams' injury reports and other information that makes sense inside a form and health header".
- Open: not seen on soccer/hockey/football yet (standings stats there may lack wins/losses; the header record is used then).

## 3.227.0 (Dec 11): quick look tidy-up, mockup A "Slim rows" (DJ's pick)
- DJ: "the players to watch doesn't use space well", "the quick read is cutoff", the bottom buttons are "ugly and clunky and take up too much space". Mockups A/B/C are in project files quick-look-tighten/ (B face-off side by side, C one Watch line); DJ picked A.
- Before the game, players to watch = `qlSlim` (143-quick-final.js): one box, a 44-point row per player, "F · SA" over the full name (wraps, never cut off), the stat on the right (number bold, unit small; "pts a game" shows as PPG). Football, basketball, soccer and hockey (inside `qlSocWatchBox`). Live and final quick looks keep their `qlMini` cards.
- The quick read is no longer clamped (the 3.193.0 clamp is gone) and its heading is hidden in the tray (`.pv.ql-pre > .pv-hrow`); the matchup page keeps it.
- Buttons (150-game-row.js, CSS in 143-quick-final.js `ql-css3`): `.tray-fm` = Full matchup at 44 points with no subtitle (its description moved into the aria-label), and on the slate the × (Remove, still two taps with Keep) beside it. `.qa-row` = 32-point kit capsules: Alerts, Lock Screen (`notifyBtn(g, kind, true)` in 040-live.js), then the team stars on the right. On a 390-wide iPhone the row fits with 2 points to spare; at bigger text the stars wrap to a second line. A custom game (no Full matchup) keeps its × in the capsule row.


## 3.230.0 (Dec 11): top card is a "fight poster"
- DJ: the old header "looks terrible" (empty right side, time on its own row, odds and Add bet floating outside the card). DJ was shown options A, B and C and picked B (face to face). Then from four face-to-face mockups (team colors, tale of the tape, fight poster, score bug) DJ picked the fight poster. Mockups are in project files matchup/.
- Code: `poster` in `renderGame` (140-game.js) moves the status (`.gv-stat`) between the two `teamLine`s and adds each team's standing to its `.rec`. It drops the separate standings line, and moves the odds strip and Add bet into the card. The styles are in `src/styles/120-matchup-poster.css`. The diagonal uses teamStripe's --ts-a/--ts-h, and the left stripe is hidden there.
- Folded Duo (old app, no own-clk): the clock's cut becomes padding on `.gv-teams`, so the color band still reaches the edge.
- Custom games keep the old layout.

## 3.231.0 (Dec 11): one scrolling page, Claude's button by what it writes
- DJ: "move everything out of these dropdowns and just show it all via scroll", and "I'm confused by the generate button as I don't know what it generates. Feels out of place". `section()` in renderGame is now always open, with a plain heading (`.gv-sech`, styles in 120-matchup-poster.css). There's no toggle, and `state.gvSec` isn't used anymore.
- Claude's control (`gameClaudeCtl(g, true, true)`) is the first thing in the section it writes: "pv" before the game and while it's on, "recap" after. Its Regenerate button reads "Rewrite preview" or "Rewrite recap" (the new `reLabel`/`lbl` parameters in 080-claude.js). Everywhere else it still reads "Regenerate".
- Open: inside the preview, "Before the game" (after a recap) and "The deep dive" are still tap-to-open.
- 3.231.1: the favorite star sits beside the name with a negative right margin, so the name stays centered and both sides line up (DJ).
- 3.231.2: in 3.231.1 the poster's 'flex: none' rule overrode .rec's flex-basis, so on DJ's phone the standing moved onto the name line under the star. Now .rec is flex: 0 0 100%. Checked in the Saira and Archivo fonts.
- 3.232.3 (DJ, Dec 11): The Athletic's headlines card is the last thing on the Matchup page (end of renderGame), not inside the preview or recap section (pvExtras).
- 3.248.3 (DJ, Dec 14: "Slate thinks Aaron Rodgers is playing for the Steelers tonight"): before a game ESPN's summary `leaders` are season leaders and kept Rodgers (released Nov 26, ESPN athlete status "Free Agent"). `bxGoneLeaders` (110-box-score.js) drops free agents/retired from pregame summaries; it runs inside `rkFetch` (120) for every `/summary?event=` URL and in the Live feed's `fdGet` (145). The team then has no leader in that category (the summary lists only the top one). Open: injured "Out" leaders still show; the scoreboard's own leaders carry no status, so they can't be checked this way.
- 3.249.0 (DJ, Dec 14: "I want slate to know who the starting qb is or most likely is going to be and show them", "if the QB changes before kickoff, should be updated"): `bxStarterQB` (110-box-score.js) runs after `bxGoneLeaders` on every pregame football summary (rkFetch, fdGet): the passing leader becomes the depth chart QB1 (QB2 when QB1 is out/doubtful/suspended/reserve in the summary injuries) with his season line from `common/v3/.../athletes/<id>/stats`. `cat.starter` = his id, `cat.seasonLeader` = the real leader (pvQB uses it for first-start checks). Depth charts (`bxDepth`, also behind `depthOf`) and stats are cached 20 minutes so a starter change shows. email_kit.py takes bxDepth for the worker kit.
- 3.249.1 (DJ: "I don't see Rudolph shown on the card still"): the quick look's pregame players box (qlWatchParse, 143-quick-final.js) adds the expected starting QB (`cat.starter` from bxStarterQB) above the team's player to watch when they differ.
- 3.249.2: ESPN `teams/<id>/depthcharts` sends no CORS header, so phones never got depth charts (pvQB, bxStarterQB, first-start notes all silently fell back since 3.220.0). The app now reads `/api/depth?path=football/nfl&team=<id>` (worker/index.js, trimmed to the offense's first two names per spot, cached 10 min); the worker kit still calls ESPN directly. shots.py now passes on ESPN's own CORS header instead of adding one and answers /api/depth locally, but Playwright's fulfilled routes still don't enforce CORS, so check a new ESPN endpoint with `curl -D - -H 'Origin: https://slate.djvillhard.workers.dev'` (look for access-control-allow-origin).

## Key plays (3.260.0, Dec 16)
DJ picked "Matchup page: Key plays" (after story clips on Explore, 3.259.0). A finished game's ESPN clips (`videos?event=`, ESPN's order, up to 12, "Game Highlights" left out) as a sideways row, two a page with dots: on the matchup page under the recap / top performers (`gv-kp` card), and in the quick look under the full-game highlights button (`tray-kp`). Code `kpSlot` / `kpWheel` in 207-story-clips.js; plays in the same sheet as story clips (`scPlay`, mp4, Open on ESPN). Only when the score is shown (`boxShown`): clip titles give results away. The slot fills itself when the clips arrive (no redraw); cached 10 minutes per game. Tray buttons have a global 34-point height rule, overridden by `.tray .tray-kp .lp-vr`.
Checking: `shots.py games --yesterday --eval` that opens a league header and a game (the game: shortcut can miss a game on a long day).

## Condensed games (Web 4.38.0, Dec 31, 2026)
DJ: "Add condensed game until highlights is posted", then "Actually, add condensed games to videos for all matchups if they exist and are different from highlights video". Cause: ACC Digital Network posted only a condensed game for Cal at Notre Dame (women), and "Cal" didn't match California (now in `ALIAS`, videos.py).
- `scripts/videos.py` keeps them in `cond` beside `games` in `videos/<day>`: same official channels, up to 60 minutes long, title must say "condensed game" or "condensed match". Feeds are read for them for 24 hours after the start; a slate game also gets ONE search of its own, 6 hours or more after the start. Games on nobody's slate rely on the feeds.
- `/api/videos`: `games[id]` is the highlights, or the condensed game with `cond: true` while there are none; with both, and different videos, the condensed one rides along as `games[id].c`.
- Page: `vidKind` names it, the card's button says "Condensed" or "Highlights" (`vidSide`), and `kpVids` leads the Videos row with one or both.

## Full-game highlights in Key plays (Web 3.270.0, Dec 19)
DJ: show the full-game highlight preview in Key plays, first. `kpFull` (207-story-clips.js) puts the YouTube video at the front of the Key plays row (YouTube's mqdefault picture, a "Full game" tag, "Full-game highlights · channel", never the title) and plays it in Explore's sheet (`lpPlay`, 206-league-page.js). Key plays now shows with the full-game video alone too. Still gated on the score being shown. In the quick look, the "Full-game highlights · channel" capsule above it is gone when Key plays has the video (DJ, Dec 26: "Don't need both options"); it still shows when Key plays can't (scores hidden). The matchup page's small "Highlights" capsule beside Add to slate stays.
- 3.316.3 (Dec 27, 2026), DJ: "After selecting video, I want a popup explaining why the video can't be played in the app and show the button to take to YouTube". `lpCant` (206-league-page.js) turns the player sheet into that message; the NFL (`lpYtOnly`) gets it without loading the player, other channels when the player reports an error, and Live feed clips too (`fxFramePlay`). Full-game failures are no longer remembered: an NBC video failed, then loaded minutes later. YouTube sends error 150 for both a block and a country limit, so the wording names both. The matchup page's Highlights capsule is a plain YouTube link and shows no popup. Real embeds can be tested from cloud sessions (www.youtube-nocookie.com is allowed), but not playback.
- 3.316.2 (Dec 27, 2026), DJ's screenshot of "Video unavailable" on Titans at Raiders: the NFL blocks its videos outside YouTube, so `lpPlay` (206-league-page.js) opens channel "NFL" straight in YouTube (`lpYtOnly`), and the label adds "on YouTube". For other channels the sheet listens for the YouTube player's error: in the app it closes and opens YouTube, in a browser it says so; 101 and 150 are remembered per video (`FX.ytOk`). Tested with a stand-in player; YouTube can't be reached from cloud sessions.
- 3.307.2 (Dec 26, 2026), DJ: "These shouldn't say 'key plays' if they contain the full game highlights and a post game press conference". The row's heading is "Key plays" only when every clip is a single play (ESPN's `tracking.coverageType` = `OnePlay`), otherwise "Videos" (full-game video, `PressConference`, `Interview`, `Analysis`, or no label). Checked in the Premier League, UCL, MLS, NBA, NHL, college basketball and college football.
- 3.307.4 (Dec 26, 2026), DJ picked "Yes, hide them": clips ESPN put up before the start time (`originalPublishDate` before `g.start`, `kpPre`) are left out of the row, before the 12-clip cut. Plays and clips with no date always stay. Checked on 391 clips from 9 leagues: every preview was 3 hours or more before the start, everything else 15 minutes or more after it.

- 3.270.6 (Dec 20, 2026): socKeyEv (090-box-data.js) reads the scorer after the running score (team names with "St." broke it) and skips a commentary goal whose running score has more goals than the match (VAR ruled it out).

## Full standings (3.299.3, Dec 24, 2026)
DJ: "Standings here should show full table and highlight the teams in it". This replaces the one-row-a-team card from 3.253.8.
- `sdgGameCard(g)` (132-standings.js) draws the table each team is in with the team page's `sdgBox`: one table when they share it, else two in the page's team order. Division for NFL, NHL, MLB; conference for NBA and college; whole league for soccer and Champions League (live scores counted).
- The numbers are ESPN's current standings, also on a past day's game. Other cups, or ESPN not answering, fall back to one row a team from the saved day (`standFill`, 140-game.js).
- `sdgPageRedraw` redraws whichever page shows a table; a failed standings read waits 30 seconds before asking again.
- Open: an NBA game across conferences is 30 rows. At the largest text size on an iPhone "Commanders" still shortens.

## Soccer preview rebuilt (3.309.0, Dec 27, 2026)
DJ, on Man Utd v Nottm Forest: "Rework the premier league full matchup preview formatting, data, and accuracy. This doesn't look good to me or accurate."
- Code: `pdSoccer` in `src/app/141-preview-soccer.js`, called from `pdBlock` for every soccer league. Order: quick read headed by the big question (140-game.js), comparison, Recent results, last five meetings, Storylines, What decides it, Players to watch, Team news, Lineup changes, then the Lineups section and the Table. Each fact shows once: the comparison lists scorers only while no preview is written, and the old Form and health card and Team stats rows are gone for soccer.
- 4.22.4 (DJ, Dec 30: "too high on the page, and maybe should be collapsible"): Team news sits after the preview, by the lineups, closed to one line with the counts of both teams together.
- 4.24.1 (DJ, Dec 30: "everything in full game preview of United match should be dropdowns. Rather than having to scroll to find what I want"): for soccer this replaces his Dec 11 "show it all via scroll". Before kickoff every section, Weather to The Athletic, is a `pvFold(key, title, sum, node)` (141-preview-soccer.js): one line with a short answer, tap to open. Open or closed is kept per section for every match, on the phone (`slate-pvfold`). Claude's choices: only the quick read starts open; the live page folds only its Preview part; other sports still scroll. To check a written preview on a coming match, fake it with shots.py `--doc "previews/<day>=file.json"`.
- 4.24.5 (DJ, Dec 30, "Yes, do those too"): finished soccer matches fold the same way. `pgFolds` (141-preview-soccer.js) turns the post-game block into dropdowns, `boxFill` and `teamSec` (140-game.js) do the rest; the story starts open. A Box score button opens Lineups (`gv-boxscore`) for that visit without changing what the phone remembers (`state.boxJumped`). With scores hidden and not yet tapped to show, the page keeps its old layout. Open: during a match only the Preview part folds.
- 4.24.7 (DJ, Dec 30, night: "For soccer, too many drop downs. Some of those should be out of dropdowns and always shown, or maybe always open by default"): short sections are `pvShow` cards (always shown, nothing to tap), long ones stay `pvFold`, all in one group after them. This replaces the two lists above. Which ones fold was Claude's choice: storylines, meetings, team news (his earlier ask), lineup changes, lineups, weather and table before kickoff; how it was won, lineups, team stats and table after. Announced lineups start open (their own key, `xi11`); a likely lineup starts closed.
- Records: ESPN's soccer records are won-drawn-lost. The old card printed wins, losses, ties (2-9-5 for a 2-5-9 team).
- Injuries: ESPN has none for soccer (no `injuries` in the summary; every squad player says Active). `scripts/eplnews.py` (run by tick.py every 10 minutes on days with a Premier League game) reads the Premier League's Fantasy game (`fantasy.premierleague.com/api/bootstrap-static/`, free, no key) into `live/epl-out`. Players marked "u" (sold or on loan) are left out. The app ignores a list more than 24 hours old and shows no Team news card rather than an empty claim. Once ESPN has the real lineups, anyone in the squad drops off the list. `socGuess` marks the same players on the likely lineup. That host is blocked from Claude's cloud sessions: check `live/epl-out` instead.
- Any sport: "No injuries reported" only shows when ESPN's summary really has an injury list.
- The write-up (soccer has its own version, `PREVIEW_VS` 8 in worker/index.js = `CL_PV_S` in 080-claude.js, **change both together**): `worker/eplout.js` puts the out list in the facts, so the fact check drops a line that has an injured player playing; `trimEspn` sends dated meetings; `stakes.js` gives a team in the drop zone its distance to safety; stock lines are ruled out.
- `rgFromTile` now reads "2026-27 UEFA Champions League" as Champions League, so those tiles open the right match.
- Open: other leagues have no injury source. Meetings and tape checked on EPL only.
- 3.309.1: the first live rewrite still got two sums wrong (what a win or draw does, a tally of the meetings). `stakes.js` now does the sums (`ifWin`, `ifDraw`), the prompt bars its own arithmetic and tallies, and the official team sheet goes in the facts (`lineups`) once it's out. The fact check no longer drops a true "unbeaten in their last five".

## Box score scrolling (4.44.5, Dec 31, 2026)
- DJ: "Scrolling on box score is not always smooth". Only in live games: every rebuild (matchup 10 s, Live feed 4 s) replaced the table. Measured on Knicks-Suns; it was there before 4.38.1.
- `gameFresh` (110-box-score.js) is how new data redraws the matchup page: it waits while a finger is down or the page is still coasting (at most 15 s). Use it, not `keepScroll(renderGame)`, for anything that isn't a tap.
- `BX_X` keeps each table's sideways position through a redraw. Sliding a table also sets `FD.scrollAt`, so the Live feed's poll waits (sideways scrolls don't reach its window listener).
- The fade at a table's right edge is a strip on `.bxp-scw`, not a mask on the scroller, except in Glass (see-through cards).

## Box score tables: stats fill the width (4.38.1, Dec 31, 2026)
- DJ, on Baylor-Missouri on the folded Duo: "Feels like still not utilizing the space here efficiently for box score". Every box score, every sport (`bxRows`, `122-box-headers.css`).
- Columns spread over the whole width (`flex: 1 0 0` with a rem `min-width` from `bxRows`); football's five-stat tables nearly line up with each other.
- The group's name (Passing) is in the header row's name column, not on its own line. `fdBoxShine` reads it from `data-grp` on `.bxp-list`.
- Live feed football shows five stats a group: AVG for all, INT (passing), LONG (rushing), TGTS or LONG (receiving: targets where ESPN has them).
- Names never cut off: `bxShortNames` uses the first initial when a name doesn't fit, then drops the jersey number.
- Rows stay 40 points tall: the name is a tap target and 40 is DESIGN.md's floor.

## Box score tables: one table per group (3.313.2, Dec 27, 2026)
DJ, on a live Raiders game on the upright open Duo: "Confusing stat layout here". Rushing was split into two tables side by side, cut off on the right.
- The two-players-per-row layout for small football groups (`.bxp-few`, 3.170.2) and its second header (`.bxp-hd2`) are gone everywhere. The Live feed had already dropped it in 3.291.0. Don't bring it back.
- Every group is one table in `122-box-headers.css`; one too wide for the screen scrolls sideways with the fade (small football groups used to be clipped on a phone with no way to scroll).
- Column widths (`bxRows`) are in rem, so they grow with the Text size, and leave room for the header words ("SACKS" ran into "RTG").
- Football tables carry `.bxp-fb`: a 170px name column from 540px wide, 210px in the Live feed from 440px.
- Checked live on Titans at Raiders: Classic, Glass, Marquee, default and largest text; Duo folded and upright, iPhone.
- 3.315.2 (DJ, Dec 27: "Timberwolves injury list doesn't include Anthony Edwards"): ESPN's summary `injuries` stops at five a team, newest report first. `bxFullInj` (110-box-score.js), first step of `bxStarterQB`, so every summary the app reads goes through it, adds the missing players to a team with five or more from `/api/wire?lg=&only=inj` (worker/wire.js, 20 minutes in the worker and on the phone, one request a league, 2.5 second limit). Finals more than a day old are left alone: ESPN shows today's injuries there anyway. Form and health shows the whole list; Claude's facts take 14 a team. 3.315.4: the morning email does the same (see morning-email.md). Open: college and soccer have no fuller list.
- 3.316.1 (DJ: "These scoring plays on the full matchup page should include clips"): `scoringBlock` calls `fxClips` on its football cards (`.scs[data-clips]`), so matching and the player are the Live feed's (153-feed-extras.js). `fxClipRedo` tags both places when clips arrive. A finished game shares the Videos row's `videos?event=` answer (`scEvClips`). Open: hockey's Scoring list is plain rows, no clips yet.

## 4.12.2 (Dec 29, 2026): finished games, Full matchup up and Game feed down
- DJ: "In short game preview, move full matchup button higher up, and move down the live feed button. For finished games." `makeTray` (150-game-row.js): when the game is over, `.tray-fm.tray-top` (Full matchup) goes inside the quick look after `.ql-chips`, else `.ql-line`, else the loading text or odds strip, else first. `.tray-ff` at the foot holds Game feed (44 points, no second line) and the ×. No feed: the × joins the stars' row. Upcoming and live games are unchanged.
- The unfolded Duo's slate has no quick look buttons (a tap opens the matchup); its All games does.

## 4.12.3 (Dec 29, 2026): quick look players = Box Office's ratings
- DJ, on Cavaliers at Celtics (Dec 28): "Makes no sense to show these 3 players. Payton Pritchard had the best game by far ... Should definitely line up with box office and how those ratings are determined." `qlByBo` (143-quick-final.js) ranks `qlFbList` / `qlBbList` with Box Office's `rkGameRows`; there is no second formula. Finished: the top three, either team. Live football: top two. Live basketball: each team's best.
- Hockey's quick look lists goals and soccer's lists scorers, so neither names a best player. Baseball still has the old drop-downs.
- 4.12.4 (DJ: "box office should always be honored when listed a teams 'best' player"; standing rule): `boRows(g, sum)` is the one door to Box Office's ratings for a single game (`rkGameRows`, or `plRows` for the Premier League). Used by the quick look, Top performers (`boxStars`, 140-game.js) and All games' small cards (`agShortBox`, 160-all-games.js). The card's one-liners (`best` in `hlCompute`, 100-highlights.js) take each team's top-rated player, a defender included. Saved finals' lines are dropped once per phone (`slate-lines-bo`). Plain facts stay: "leads all scorers with", "Top scorers:", goal scorers, and the stand-in lines from ESPN's scoreboard before the box score loads (`liveLeadLine`, and the Lock Screen's line, which only has the scoreboard).
- 4.12.4, recaps: `trimEspn` sends `best` (Box Office's order) and the recap prompt in worker/index.js follows it. A saved recap's own `stars` list gives way to `boStars` on screen. Recaps saved before this keep their words.

## Player cards in the quick look: a standard set of stats (Dec 29, 2026)
- DJ, on Rockets-Lakers live: "Show more stats here for the players maybe, otherwise it's duplicative of the one liners". The first
  try (4.15.1) picked numbers by player (3PT, FT, +/-, MIN or TO). DJ: "better showing fg percentage and 3 point fg percentage. This
  is not a standard set of stats". Rule: one fixed set per job, same order, zeros shown, columns lined up. No plus/minus.
- `qlCells(g, p)` in 143-quick-final.js: basketball FG%, 3P%, FT%, STL, BLK (a dash with no attempts); QB C/ATT, AVG, INT, RUSH;
  RB CAR, AVG, LONG, REC; WR/TE REC, TGT, AVG, LONG (college has no targets: REC, AVG, LONG, TD); defense TKL, SACK, TFL, PD (`qlDef`).
- Beside the name when the box is 24em or wider, else one row under it (container query on `.ql-mini`; em, because Slate's rem is 10px).
- Hockey and soccer quick looks list goals and team bars, not player cards.
