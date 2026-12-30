# Box Office (and Player rankings)
Last updated: Dec 30, 2026, 4.23.3

**4.0.8:** the Player rankings page (`best` view), which nothing opened any more, is out of the app and saved in `docs/retired/player-rankings.js`. Mentions of it below are history.
Code: `src/app/120-box-office.js` (Box Office = the `moments` view, `renderMoments`; Player rankings = the `best` view, `renderBest`, not in the menu). Styles: `src/styles/095-box-office.css` (plus older `rk-`/`mm-` rules in 040-components.css).

## Done
- Premier League pictures, logos and ratings (4.23.3, DJ Dec 30: "Player pictures messed up here and team logos. And doesn't include their score"). Pictures: ESPN has almost none for soccer, so `plFaces` (122) uses TheSportsDB through `socPhotoGet` (090), the lineup's own cache; ESPN's picture is the fallback, then initials. The source answers about 10 new players every few minutes, so a new name can take a while the first time; after that it's kept for everyone. Logo: `.badge { position: relative }` (080-team-logos.css) was beating `.rk-mark { position: absolute }`, in every league; `.badge.rk-mark.rk-mark` fixes it. Score = the Slate rating (Claude's reading; the match score was already there): `plRate` reads ESPN's player stats for the 20 shown only, once for a finished match, every minute live, and gives the same number as the matchup lineup (`socRtOf`, `socRtPeople`). None under 15 minutes. The order is still goals, assists and so on, not the rating: ranking by rating would need every player's stats (about 200 requests a day).
- Football on one line (4.22.2, DJ Dec 30), every phone, top performers only: `mmBest` orders the line (most yards first, all TDs added together, then details; defenders: sacks, INT, then tackles) and drops zeros and interceptions thrown; `.mm-one` hides whole stats that don't fit, so it holds at any width or text size. The saved line and the full stats on a tap are untouched. Over and underachievers keep their own line.
- Two pages open on the unfolded Duo (4.20.3, DJ picked it Dec 30): `mmSlim()` is also true in a pane that isn't `pn-full` (not by width: a page is about 475 wide on the real phone), and a resize that changes it redraws. Folded and full screen keep the Duo card.
- Matchup button (4.20.1, DJ Dec 30): an opened card has the box score and a Full matchup button; the game's quick look under it is gone. `mmMatchup` loads the game's day only at that tap, then opens the page with `openSub("game")` on the same side of the Duo (`openMatchup` hands it to the page beside, which can be on another day and never find it). Back returns to the same league, day and scroll spot with the card open.
- Full box score on a tap (4.19.0, DJ Dec 30), every phone: `mmBox(r)` adds the player's full name and his whole ESPN line (`r.st`; Premier League `r.stx`, all of ESPN's roster stats) to the opened card, above the matchup. `MM_BOX` lists the labels per sport in order; a football part with only zeros is left out. ESPN's hockey "SOG" is shootout goals, so shots come from "S". Its soccer "shotsFaced" read 0 for a keeper with 3 saves, so it isn't shown. Baseball has no list yet, and Champions League rows have no box score, so those open the matchup only.
- Regular iPhones (4.18.1, DJ Dec 30: "make all of the current stats fit on one line. Move the game result line to the bottom"): `mmSlim()` (not a Duo, 460 or narrower) adds `mm-slim` and puts `.mm-res` in the tag row at the bottom; styles in 095-box-office.css. Stats get about 260 points at 375 wide, and the longest basketball line on file is 259 in Saira. Some basketball lines still take two at text size Large and up. DJ's rule: a player's name is never cut off (tags wrap under it). The Duo card is unchanged, because DJ asked for regular iPhones only.
- Tap jumping to today (4.18.1): with the page fallen back to last night by itself (`mm.auto`), opening a game loaded that day, `mmDraw` looked at today again, and the page went to today's empty list. A tap now sets `mm.picked`.
- Game count: in the Top performers heading of the open league ("8 games · 1 live"), from `lgGameCount(day, lg)`: the loaded day counts `games()` (same as All games), other days read ESPN's scoreboard once and cache it. Postponed and canceled games don't count.

- Player cards (3.76.0, DJ: "the same design" as the slate's Top performers): `mmCard` draws top performers, overachievers and underachievers with the slate's tp- card look (tp- rules in 050-ux-review.css, owned by the slate page) plus Box Office's own grid in 095-box-office.css: rank (or ▲/▼), headshot (`playerFace`, shared helper: ESPN headshot in a team-color circle with the badge; DJ 3.76.1 preferred it to the jersey), name + position + team, stat line (each stat kept whole), Claude's why, a rare night-leader tag under the stats (`mmLeaders` + `MM_LEAD`: one per category to the league's leader in the list; ties of 3+ get none), and the game on the right (W/L score over vs/@ opp, or live clock).
- Rows carry `jer` (jersey) and `st` (ESPN box score labels → values; football keys are "group.LABEL", e.g. "passing.YDS"): scripts/standouts.py saves them, and the live rows (`rkGameRows`) add them too. Claude's over/under rows borrow color, jersey and `st` from the night's rankings by player id (or team) with `mmLookup`.
- Player rankings (`best` view) still uses the old `bestRow` and isn't in the menu.

- Power conferences (3.79.0, college tabs): "All / Power conferences" row (`mmPowerBar`, remembered in localStorage `slate-bo-power`). `MM_POWER` = ESPN conferenceIds (hoops ACC 2, Big East 4, Big Ten 7, Big 12 8, SEC 23; CFB ACC 1, Big 12 4, Big Ten 5, SEC 8). A row's conference comes from that day's ESPN scoreboard (`gcBoard`, by team abbreviation or `#id`), which also gives the power game count (games with a power team). Filters top performers (re-ranked), leader tags, over/underachievers. The heading drops the live count when Power is on (it's league-wide). College keeps the top 80 players a night (standouts.py TOP_COLLEGE, RK_TOP_COLLEGE) so the filtered list still fills 20.

- Team logos (3.89.4): every scoreboard Box Office reads (`gcBoard` for the shown day and league, and the live poll) passes each team's logo to `logoNote`, so badges don't depend on the phone's weekly team list (which missed some of last night's college teams on DJ's phone).

- Headshot badge logo (3.90.1): `playerFace` uses the logo straight from Box Office's scoreboards (`MM_LOGO` via `mmLogoNote`, by league + abbreviation or #id) as a plain img; only falls back to the lettered chip / shared `addLogo` when there's none or it fails. DJ's phone showed lettered chips for most college teams through the shared lookup even after 3.89.4; not reproducible in a browser.

- "Slate" chip on a card whose game was on your slate that day (`onSlateRow`): the loaded day matches the slate's games by both teams; other days use the saved lineup ids (league-away-home, a "-2" suffix ignored). The 3.76.0 cards had dropped it; back in 3.100.4.

- Headshot badge position (3.243.8, DJ's screenshot Dec 12): in two or more columns (#mm-body 660px+, Duo open sideways) the headshot is 32px and the old right -7px overhang pushed the logo into the stat line. Box Office cards now keep the badge on the photo's bottom corner (right -2px, bottom -3px; scale .4 in columns, .45 in one column), all in 095-box-office.css. The shared rk- rules in 040-components.css are untouched.

- Marquee filters (3.266.5, DJ's screenshot Dec 17): the All / Power conferences row is square chips (scoreboard capitals, padded, pressed = accent fill) and the league row is a flat card block, in 132-design-marquee.css scoped to #view-moments / .mm-strip. Teams and Standings filter rows in Marquee weren't touched.

## Open
- Unfolded Duo (two columns): a long name (S. Gilgeous-Alexander) is still cut short on the closed card; the opened card shows it in full. DJ asked for full names on regular iPhones.
- Wild finishes don't follow the Power filter yet.
- Best plus-minus tag: offered, DJ didn't pick it (3.78.0). Football/hockey season highs not built (only basketball points).
- Nights saved before 3.76.0 have no stat maps, so no leader tags. Could re-run standouts.py for recent nights if DJ wants them filled.
- "+12 vs avg" on over/underachievers needs season averages, which Box Office doesn't load yet (ESPN's athlete pages have them). Not built: DJ's rule is only stats a source provides.
- Nothing from DJ waiting on this page.

- Rare tags (3.78.0, `mmRare` → `mmTags`, shown before leader tags, two per card max): 👑 Triple-double (box score); 📈 Season-high N (basketball points, ESPN gamelog at site.api.espn.com/apis/common/v3/sports/<path>/athletes/<id>/gamelog, 5+ earlier games, 20+ pts pro / 15+ college, finals only, only the night's biggest jump past an old high); 🏆 Game-winner (basketball and football close finals: the go-ahead-for-good scoring play in the last 30 s / 2 min of regulation or OT, from the summary's plays / scoringPlays; football matches the scorer by name at the start of the play text).

## Decisions
- DJ (Dec 30): turned down cards with only the best three stats; he wants all five kept.
- DJ (Nov 17, 3.77.3): no slate tags (tpTags) on Box Office, too many and hard to follow. Only night-leader tags, so most cards have none. Game result stays on the right.
- DJ (Nov 17, 3.76.1): no game counts on the league tabs (tried in 3.73.0, didn't like it); the count goes in the heading instead. Headshots, not jerseys, on Box Office cards.
- DJ (Nov 17): wanted the per-league game count on the Box Office tabs for the picked day.

## Redraws (3.100.7)
- `renderMoments()` is now a gate: it waits while a finger is down or within 0.4 s of lifting (`agBusy`, unless the redraw comes from a tap), builds the page off screen with `mmDraw(nb)`, and skips the swap when the HTML is identical to the last one drawn. Before, score ticks and late data rebuilt #mm-body every few seconds, swapping cards out mid-tap (DJ: lost taps, an 11.8 s freeze). Checked: 0 rebuilds in 40 s on a live night, taps still open a card at once.
- Note the name: `mmBuild(day, lg)` is the "Build this night's Box Office" request, not the page builder.

## Night games missing from last night (3.112.1)
- standouts.py dropped games that hadn't started (`events()` kept only in/post), so `pending` was never set and an afternoon run marked the day `final`; tick.py then never re-ran it. Nov 17 was frozen at 4 college games, missing Stojakovic's 46. Now `pre` games set `pending`, and tick.py re-runs yesterday once more if its `final` doc was written on that same Central-time day.


## 3.122.0 (Nov 22, 2026): "Generated by Claude <when>" on every Claude write-up
- DJ: "Everything in the app generated by Claude via buttons should show when it was last generated."
- One helper in `080-claude.js`: `clWhen(at)` ("today at 7:04 PM", "yesterday at…", weekday within a week, else "Nov 12 at…") and `clStamp(at, cls)` (a dim `.pv-at.cl-at` line, "Generated by Claude …"). Use it for any new Claude output.
- Box Office: Claude's over and underachievers show the stamp at the top of that part; the bottom line just names the sources.

## Premier League tab (3.198.0, Nov 30, 2026)
- DJ: "Rework the premier league box office page - match the other box office pages and make specific to premier league". Code: `src/app/122-box-office-epl.js` (`PL`, `plDay`, `plTop`, `plResults`, `plTable`, `plBoot`), hooked into `mmDraw` with `plOn(lg)`; styles at the end of `095-box-office.css` (`pl-`).
- Everything is free ESPN data read on the phone (nothing saved, no standouts.py change): the day's scoreboards (Central day, like the rest), each match's summary (finished ones kept in memory), `soccer/eng.1/statistics` (scorers and assists, every 30 min) and the All games standings code (`sdgLoad("epl")`, `sdgCols`, `sdg-` rows; 132-standings.js is only called, not changed).
- Sections, in order: Top performers (mmCard, live on match days; ranked from ESPN's roster stats: goal 3, assist 2, shot on target that wasn't a goal 0.5, keeper save 0.4, clean sheet keeper 2 / defender 1 for a starter who stayed on in a finished match, own goal and red card -2; under 1 point isn't listed) · Claude's over/underachievers (unchanged) · Results (in place of Wild finishes: every match home first, scorers and minutes from keyEvents, OG/pen marked; tags only when earned: Late winner = one-goal win settled by a goal from 85', Late equaliser, Comeback = winner trailed, Rout = 3+ goals; tap opens the matchup) · The table (top 7 + bottom 5, ESPN zone notes, "X lead by N points", your clubs lit, that day's result next to clubs that played, Show all 20) · Golden Boot race + Most assists (top 5 each).
- Tags on cards: ⚽ Most goals, 🅰️ Most assists, 🧤 Most saves (the usual leader rule: 1-2 players only), 🎩 Hat-trick, 🏆 Late winner.
- Claude's own soccer `top` list (worker prompt) is no longer shown for the Premier League; the Champions League tab still uses it. UCL Wild finishes now read home first.
- Open: Champions League gets the same treatment once DJ is happy with this one (DJ's one-sport-first rule). The Slate soccer rating (092-soc-rating.js) isn't used for ranking: it needs one ESPN request per player. ESPN has few soccer headshots, so most cards show initials.
