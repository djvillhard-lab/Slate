# Notifications (alerts, live notifications, Dynamic Island)
Last updated: Dec 16, 2026, 3.256.0
Code: `worker/alerts.js` (minute cron: alerts, live notifications, scoreboard), `ios/SlateLive/SlateLiveActivity.swift`,
`ios/Shared/SlateGameAttributes.swift`; settings page `src/app/220-notifications.js`. Plan: `docs/NOTIFICATIONS-PLAN.md`.

## Done
- 3.256.0 (Jack's idea, DJ approved Dec 16): **Something special** alerts, Settings > Alerts under Upset watch, off by
  default (`special: {on, bball, hockey, soccer, baseball}` in prefs/notify; sport chips show once it's on). Any live game,
  not just slate/teams. `specials()` in worker/alerts.js reads only ESPN scoreboard numbers: team points leader at
  40/50/60/70 (WNBA 35/40/45/50, one alert per level, lower levels marked sent), triple-double from the rating leader's
  line (three stats 10+) or one player leading points+rebounds+assists at 10+, NHL goals leader at 3, soccer 3 scoring
  plays by one player (no own goals/shootout), MLB a team at 0 hits once period >= 8. A miss is fine; never a false one.
  Sent list `special` keys `<game>:pts40:<athlete>`, `:td:`, `:hat:`, `:nh:<side>`. Leagues not already read for
  slates add one scoreboard read each, capped at 6 extra per run (SPECIAL_LEAGUES order). College hoops left out (size).
- 3.112.0 (iPhone build, competitor review recs 8 and 9):
  - Tonight's slate widget (`ios/SlateLive/SlateTonightWidget.swift`, kind "SlateTonight", small + medium; large
    added in 3.113.0 at DJ's ask: 8 games in 2 columns of 4 as TonightTile: two LeanShape pills (fixed 10 pt lean,
    parallel inner edges so all slants line up) with logo + score, clock/start under them. The Board activity's
    BoardGrid uses the same TonightTile (dark in the island) since 3.113.0; BoardLine is no longer used. SlateMark (ios/SlateLive/SlateMark.swift, the app's svg.brand redrawn as
    Paths, SlateLook.accent green) on every live notification view (LockCard: a top-left header row with the league, DJ wanted it fixed top left like the others; Board Lock Screen header, expanded island by the clock, Board island title, compact leading before the start, Watch) and every widget size; not in minimal/narrow; plus
    "N games left"; started games without a recent score show "Live" + channel; the page sends up to 12). The page
    sends `{t:"slate", date, at, games:[SlateBoardGame…]}` from livePoll (040-live.js laSlateWidget, once per change);
    WebModel saves it to the app group as tonight.json (`ios/Shared/SlateTonight.swift`) and reloads the widget.
    Timeline: every 15 min for 6 h plus each start; next 3 not-final games, live first; score hidden after 20 min stale;
    started > 4 h ago = over; data older than 20 h = "Open Slate".
    3.113.0 (DJ): finals stay 30 min. ESPN has no end time, so the page notes it (laEndOf, localStorage
    slate.widgetEnds, per day) when a game it saw live goes final and sends it as `e`; finals with no `e` or older
    than 30 min are dropped. The large size is 4 fixed rows that stretch to the full height (TonightTile fill:true),
    empty slots blank. LA_LINGER (worker) is 30 min for game card, Board and broadcast finals.
  - Your bet on the card: attributes.bet (SlateBet l/k/sd/ou/ln/d3), first of mybFor(g). The app sends it at start
    (laAttrsOf → laBetOf); the phone also shares today's bets to prefs/livebets (laBetsShare) so the worker's
    push-to-start has it (LBT in laAttrs). Status worked out in Swift (BetLook.say) from the score, like mybSay.
    Fixed at start (attributes): a bet added later shows next time. Props show the label only.
  - Watch Smart Stack: SlateLiveActivity adds .supplementalActivityFamilies([.small]); FamilyLock shows WatchCard
    for .small. The SlateLive extension's deployment target is now iOS 18 (WidgetBundleBuilder can't take
    `if #available`, so a split iOS 17/18 bundle doesn't compile); the app stays at iOS 17.
  - Ended live notifications stay LA_LINGER = 20 min after the final (was 4 h), game and Board.
  - 28 pt narrow island reviewed: NarrowAwareSide keeps MiniSide stacked on both sides (DJ's Duo mockup). Not
    verifiable without an iOS 27 device.
- Apple interruption levels: Active for starting/close/OT/upset/goal/final, Passive for brief, hourly score, and a final the
  live notification already shows. Never Time Sensitive. thread-id is `game-<id>`, so a game's alerts stack (3.32.0).
- Live notifications start 10 min before kickoff: 0-0, start time, "On NBC"; "Starting" once the listed time passes (3.32.0, 3.33.1).
- Real abbreviations and team colors before kickoff, and the scoreboard looks up its picks all day (3.33.1).
- Folded Duo island: chip and score stacked in the tall pill; no 0-0 before kickoff (3.33.1, build 36).
- Expanded island: each team's standout (ESPN "rating" leader in basketball, game leaders in football), team lines
  (FG%, 3PT, REB / timeouts), last play, "ESPN win chance" (3.38.0, build 37). Fields ap, hp, at, ht, lp, wp.
- Lock Screen: smaller scores (24), a standout line per team, kept after the final; football fallback ox/op (3.39.1, build 38).
- Preview line (the slate's one-liner) on live notifications and in Starting now alerts (3.58.0, build 39): the phone
  shares PV lines to prefs/pvlines (100-highlights.js pvShare); the worker reads them per person (PVL). Field pv; pre-game
  it also goes in line for older builds. Dropped after the final. Only games the phone has shown on its slate that day.

- Live one-liner (the slate card's red line while a game is on) on live notifications (3.61.1, web only): pvShare also
  sends `live` lines + `liveAt` (re-sent every 5 min while Slate is open); the worker uses them for pv and line while
  the game is in progress (LVL). 3.64.0: no 20-minute cutoff any more (DJ saw the preview line while his slate card
  showed the live line); the last shared live line stays. Shared game channels keep
  a line someone shared when the next person has none (bcPick).
- Board one-liners (3.64.0, build 41), TAKEN OFF in 3.65.8 at DJ's ask (single games only; the server sends no ln): SlateBoardGame.ln, live line else preview line, not after the final; 2 lines on the
  Lock Screen with 1-2 games, 1 line otherwise and in the island. The Board the phone starts itself has no ln until the
  server's first update.
- Soccer scorers line (3.64.0): goalLine() from the ESPN scoreboard's competitions[0].details (scoringPlay, not
  shootout; ownGoal flips the side; penaltyKick "pen"). sc.gl replaces pv/line and the Board ln while live.
- Fitted lines (3.66.3): fitLine() sizes pv to 44 letters under standouts, 80 alone (first clause of a two-part line,
  else whole words + "…"); standout() shortens ap/hp/op to last name + 3 numbers. Football standout = most yards.
- Team logos (3.67.0, build 43, needs DJ's App Group setup): App Group group.com.djvillhard.slate on both targets
  (ios/Slate.entitlements, ios/SlateLive.entitlements). The page sends {t:"logos", segs:["nba/bos.png",…]} for today's
  games (040-live.js laLogos, from livePoll); WebModel -> SlateLogos.fetch saves 64 px ESPN 500-dark (else 500) logos to
  the group's Logos/ folder, refreshed weekly. Attributes awayLogo/homeLogo (server laAttrs from the scoreboard's team.logo,
  page laAttrsOf from teamLook) and Board al/hl; Chip draws the saved image, else the colored chip.
- Redesign (3.68.0, DJ): one standout per game (bball: higher ESPN rating value; football: most yards), pv never about
  the standout (s.tn last name) -> wp, shooting, preview line; header "Slate • CBB" (LA_CODE / LA_LG); tag shared from
  the phone (pvlines.tags) and sent as st.tag. The app shows tag in the header from build 44 (3.68.5).
- Football (3.71.3): sit is just ESPN's down and spot when possession is known; fitLine also splits on ", and have/are/…".
  Build 45 (3.75.1) moves the down next to the football icon by the team name and drops its own row; the island gets
  a football icon by the score, no timeouts (at/ht for football), no timeout/break last plays, and wp only without pv.
- Logo pick (3.81.7, build 46): SlateLogos.fetch measures the dark logo; under 0.12 average saturation it tries the
  regular one and keeps it if saturation > 0.3 and brightness >= 0.3 (same rule as 045-team-logos.js and the email's
  LOGO_PLAIN). Saved to Logos2 so old picks are replaced. The page sends the game's own logo first (national teams).
- 3.92.0 (build 47, waiting for DJ's OK): the face-off card. DJ picked "slanted panels" from the mockup
  (https://claude.ai/artifact/NmK9P5wVXLsnrzwjeVFm1W; inspired by another app's Live Activity, not copied).
  Logos 40pt with names under them, slanted team-color panels (62% to 30% opacity) at each edge, the score big in the
  middle, the clock in a square-cornered tag. New ContentState keys: ag/hg (soccer scorers per side, 2 lines max),
  yl/ds (football ball spot and drive start, 0 = away goal line). The worker reads the spot from the down text and the
  drive start from situation.lastPlay.drive.start.text (not yet seen live; the bar just skips the drive without it).
- 3.101.0 (waiting for DJ's OK): Board tiles in the face-off style (mockup: Board frame on the same canvas). Lock tiles
  64pt tall (two rows must fit the Lock Screen's 160pt), island tiles 58pt. TeamPanel and ClockTag take sizes now.
  Board one-liners (ln) are no longer drawn; DJ removed them earlier anyway.
- 3.92.0's Xcode Cloud build never reached TestFlight; touching ios/WEEKEND.md on main started it again (arrived as
  3.100.5). If a build goes missing, ask DJ for Xcode Cloud > Builds; we can't see App Store Connect.
## Open
- Check the face-off card on DJ's Duo once build 47 is out: a live football game (field bar) and a soccer game with goals.
- Hockey: ESPN's scoreboard has no per-team leaders during a game (checked Nov 16, MTL-NYR 2nd period), so no standout.
- Not yet seen on DJ's Duo: the expanded island (build 37) and the Lock Screen lines (build 38). Ask for screenshots.
- Hockey and soccer: no extra lines until ESPN's live numbers are checked during a game.
- Football's other-team leader needs ESPN's summary (about 650 KB per game). Skipped because of the worker's CPU time; Cloudflare plan unknown.
- Rest of plan Phase 1: relevance-score, per-sport lines, finals 1 hour, Board auto-start at 3+, Close finish/OT riding the live notification.

## Decisions
- Worth a look missing a game is usually DJ's "National TV only" setting (he turned it off Nov 15), not a bug.
- The Cloudflare "Workers Builds" check fails on branches and sometimes on main while the site still deploys; check
  https://slate.djvillhard.workers.dev/version.json instead.

## iPhone builds not starting (Nov 19, 2026)
- 3.113.0 never reached TestFlight on its own: the push to main was a merge commit (Xcode Cloud seems to judge the
  head commit's own changes, which were web-only), and a direct ios/WEEKEND.md change the next morning didn't start
  one either. DJ started build 49 by hand. Xcode Cloud still reports builds back to GitHub fine.
- `.github/workflows/xcode-cloud-watch.yml` now checks 10 minutes after every push to main that touches ios/ and
  fails (GitHub emails DJ) if no "Slate | TestFlight" check appeared. Fix: App Store Connect > Xcode Cloud > Start Build.
- Ship iPhone work to main as a plain fast-forward or a commit that itself changes ios/, not a merge of main into the branch.

## Widgets stay full (4.47.1, Dec 31, 2026)
- DJ: "My slate widgets should always remain full, even if showing finished games". Replaces the 30-minute rule for the
  widgets (live notifications keep it).
- Web half (laSlateWidget): older finals fill up the twelve games sent. Apps up to 4.41.1 drop a final 30 minutes after
  `e` and put finals before coming games, so only once nothing is still to come do finals get `e` = start + a day and
  `r` = 100 and up (after the live games).
- iPhone half (on a branch until DJ's yes): TonightLook.next adds the other finals, newest first, after live and coming
  games. The widget reads ESPN's scoreboards itself (SlateTonight.refreshed, the Watch's `u` links, every 20 minutes at
  most while a game is on), so a game that ends with Slate closed shows its final. Large with five or seven games gives
  the first a full row; small with one or two games uses the tiles. From 5 AM an old slate is headed "LAST SLATE".
- Limits: after 20 hours without opening Slate the widget is empty; iOS decides how often it really refreshes.

## Home Screen widget with few games, and scores over 99 (4.28.2, Dec 31, 2026; DJ said yes to the build)
- DJ's screenshot (unfolded Duo, 365 x 386 pt large widget): one final in the top left corner, both scores cut to "1…".
  A pill two to a row is about 77 pt wide, too narrow for a 26 pt logo and three digits. Now a score over 99 (either
  side) uses a 20 pt logo and 22 pt digits on both. The Board shares the tile, so it changes too.
- Large: one to four games are one to a row at full width and share the height (TileLook.large); five to eight stay two
  to a row. Medium: one or two games as tiles, three as rows. Small: only the score shrinks to fit ("128–131" was cut beside a Live tag).
- Big tiles use a 200 px logo copy (SlateLogos `large`, first 24 logos the page sends). Live notifications keep the
  64 px ones: iOS can refuse one whose pictures are too big for the Dynamic Island.
- Why one game: finals leave 30 minutes after they end (DJ, 3.113.0). Kept.
- `ios/tools/widgetcheck` draws every size with sample games on GitHub's Mac (the widget job in ios.yml; pictures on
  the ios-screenshots branch until the app's own replace them about 25 minutes later). It is not a real Home Screen: check there after the build.

## Lock Screen widgets and Apple Watch app (3.120.0)
- SlateLockWidget (ios/SlateLive/SlateLockWidget.swift, kind "SlateLock"): inline, rectangular, circular, from the
  same tonight.json as the home widget. Several live: the page sends each game's slate position `r`; live games sort
  by r (TonightLook.next, WatchLook.next), extras show as "+N" / "+N live".
- Watch: ios/SlateWatch (watchOS 10 app, bundle .watchkitapp, embedded in the iPhone app), ios/SlateWatchWidgets
  (complication, .watchkitapp.complications), ios/WatchShared (model/look), ios/Common (SlateMark, also in SlateLive).
  The phone sends tonight.json as WCSession application context (ios/Slate/WatchLink.swift); the Watch refreshes
  scores from the ESPN scoreboard URL `u` the page sends, matching games by abbreviations. Page also sends lg, st, bl.
- Targets come from ios/tools/gen_project.py (re-run it to change settings). CI builds with a simulator destination.
- Open: the Watch shows your bet's label only (no covering/needs line yet); logos load from ESPN on the Watch.
- 3.120.1 (DJ): SlantShape leans both sides the same way (right side insets at the top); TeamWash uses a fixed 12 pt lean.
- 3.120.2 (DJ): before the start, the card's center shows the channel (a.channel) under "Starting", not the one-liner
  (it only shows once, at the bottom) or the slate tag ("National TV"); the tag still shows while the game is on.
- 3.121.9 (DJ): large Tonight's slate widget shows LeagueTag (lg, 5 chars max, else none) before each game's time;
  TonightTile(league: true) only there. Medium/small unchanged (DJ didn't ask).

## Live scoreboard: Your slate, all day (3.133.0, DJ Nov 26)
- board.auto (default on in the sheet; saved on the next change): the server's boardRoll (worker/alerts.js) takes the
  person's slate (alertsets w.slate) in start order, drops finals 15 min after it first saw them final (sent.bfin) and
  games with no score that started 3+ hours ago, and shows the first 4. "done" only when nothing after them is left.
- Games are in the Board's content-state, so swapping games is a plain update: no iPhone build needed.
- iOS ends a live notification at 8 hours: all day ends it at 7.5 h and starts a fresh one (needs a push-to-start token).
- It starts again every day 15 min before the first game while board.on; a token older than 8 h isn't reused.
- Page side: boardRoll/boardIds in 040-live.js (sheet, Board button, the switch-on); picking games yourself needs the
  choice turned off. Open: no setting for how long a final stays (15 min, DJ's number).
- 3.133.3: a final only gets its 15 minutes if the job saw it live (sent.blive); one already over when first seen
  drops at once (DJ: old finals filled the Board right after switching it on). Sheet: X, Done, tap outside, swipe down
  on its top; only #board-list scrolls; html:has(#sheet-board.open) locks the page. Lit Board button = accent outline
  and text (the glass look's fill covers a solid accent fill).
- 3.134.8 (DJ: the Island sometimes showed color chips, not logos): the chip is the fallback when the app has no saved
  logo file (SlateLogos.image). The app's fetch takes Set(segs).prefix(300), unordered, so >300 logos dropped some;
  laLogos now sends the slate's first, in batches of 200, and resends every 30 min. Still open: a push-started live
  notification for a team the app never saved (Slate not opened that day) shows the chip; fixing that needs the app
  to save logos in the background (iPhone build).
- 3.163.3 (DJ): the Board's narrow island (the Duo's side screen, MiniSide) now gets g.al/g.hl; MiniSide gives a logo 18 pt.
- 3.174.1 (DJ): MiniSide (narrow island, Duo side screen) score 18 pt (was 12), column 26 pt.
- 3.178.6 (DJ): TonightTile (Board, large widget) and WatchTile dim the losing score only after the final, never while live.
- 3.179.2 (DJ: it should come back every day, hideable): iOS reports any end as .dismissed, and board-gone set board.on
  = false, so all day switched itself off at the first end. Now with board.auto, board-gone sets board.gone (time);
  runBoard treats a gone while the current one was running (not within 3 min of the 7.5 h swap, sent.broll) as a
  swipe: ended for today (cur.hid). Next day starts as usual. Picked games keep the old behavior (off).


## Lineups out (3.186.0, Nov 28, 2026)
- DJ: "create a notification for starting lineups for your favorite teams when they are announced". New alert kind `lineups` (`lineups: { myTeams: true }` in `DEFAULTS` / `NOTIFY_DEFAULTS`, on by default; "Lineups out" row on Notifications, my teams only, soccer only).
- `worker/alerts.js`: each minute, for a person's team games in soccer from 80 min before kickoff to 10 min after, the worker reads ESPN's game summary (`boxFor`) and, once a team has 11 starters, sends one alert per game (`sent.lineups`): "Lineups are out: Man Utd vs Brentford on Peacock, 9:00 AM" then each XI, home team first, keeper to strikers (`lineupText`, exported so it can be tested with node). The matchup page's Lineups section shows the same lineup (docs/pages/soccer-lineups.md).
- Open: no "Lineups out" tag on the game card yet (the card has no lineup data without opening the game).
- 3.195.2 (DJ): live notifications no longer get st.tag (TGL); the down/spot (sit) stays. pvShare joins hl-row rows with " · ".

## Board button and priority games (Web 3.205.0, Dec 2 2026)
- DJ didn't like Board in the slate's sort row (and turned down three mockups: corner button above the day arrows, a live bar, a split capsule). His pick: Board gets its own round glass button **bottom left** of today's slate, the same glass as the day arrows and the bar (`#n3-bd` in 283-three-pages.js, CSS in `styles/116-board.css`). Lit (accent) with an "N on" tag while the Board is on. Live stays in the sort row. Where the bar doesn't show (Classic menu, the left pane of the open Duo) the old row button still shows (`n3BoardHere()`).
- The sheet starts with a two-way choice: **Your slate, all day** | **Pick games** (replaces the old checkbox row).
- All day: tap a game to star it (`liveAct.board.pri`, game ids). A starred game takes a spot first once it's live, a fresh final, or within an hour of starting; the other spots fill in start order. Same rule in the page (`boardPick` in 040-live.js) and the server (`boardRoll` in worker/alerts.js). Starring doesn't restart the activity (no `at` change).
- Open: nothing. Web only, no iPhone build needed.
- 3.206.3: no count badge on the button (it covered the word); lit green while on. All day stays on all day: the server starts it right away (not 15 min before the first game) whenever games remain, restarts right after the 7.5-hour swap even in a gap, and re-pushes every 8 min so the 10-min stale date never dims it (cur.u). No iPhone build needed (app already takes push-to-start and updates).
- 3.206.2 (DJ: "confusing, too much text"): the button's icon is the Board itself (a card with four games, each two slanted team pills and a time line). Sheet: one line under the title, All day | Pick games fixed above the list. All day lists On the Board / Up next / Finished, each game with a star; Pick games lists Your picks with check boxes and "N of 4". The old long explanations are gone.
- 3.206.4 (DJ: "when board live notification is on, turn off all other live notifications from slate by default"): with liveAct.board.on, the lineup/myTeams defaults for single-game live notifications are off (page liveDefault, server runLive bdOn); running ones not switched on by hand (games[id] = 1) are ended. Hand-switched games still work.
- 3.206.5 (iPhone build, DJ OK'd Dec 2: "the countdown island could include the two team logos and the countdown timer"): narrow Board island before kickoff (BoardNarrowAwareSide in SlateBoardActivity.swift) = away MiniSide above the camera; BoardKickoff (size 11) over the home MiniSide below. BoardKickoffRing removed. The wide island already had mark + both logos + countdown.
