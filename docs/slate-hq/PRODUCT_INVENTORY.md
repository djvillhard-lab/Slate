# What Slate has today

Confirmed from the repo on Dec 16, 2026 (Web 3.254.4, iPhone 3.234.1 (69)). The file map is CLAUDE.md's table; each
page's history and open items are in `docs/pages/<page>.md`. This is the one-screen overview, not the detail.

## Navigation
Three pages on a floating glass bar: **Explore | Today's Slate (hammer) | All games**. Swipes change page; tapping
the lit hammer opens Box Office, On TV, Teams, Settings. Classic menu still selectable in Settings. Unfolded Duo =
two independent panes. (docs/pages/navigation.md, panes.md)

## Pages and features
| Area | What it does | Code |
|---|---|---|
| Today's Slate | Games picked by your rules, edits that stick, where to watch, one-liners, Worth a look, Suggestions sheet, Best bets, Athletic newsletters | 050, 170–190 |
| Matchup | Preview (quick + long), win chance, odds, box score, soccer lineups, game flow, recap, explain-a-call, full-game video | 140–152 |
| Live feed | Play by play with flair, every sport (football, hoops, soccer, hockey, baseball) | 145–149 |
| All games | Every game by league, filters inside each league, ticker | 160, 284 |
| Explore (was News) | Home, per-league pages (games, top performers, clips, leaders, wild finishes, standings, headlines), Play games: pick 'em | 200–206 |
| Teams | Team pages, schedule, past games, player sheet, standings page, brackets | 130–137 |
| Box Office | Night's best performances, Premier League version | 120–122 |
| On TV | Channels, My channels, TV watch setups | 210–215 |
| Alerts | Reminders, finals, upset watch, morning brief, Lock Screen Board ("your slate, all day"), Live Activities | 040, 220 |
| Claude on demand | Summaries on a tap, counted and capped | 080 |
| Settings | Sub-pages; four designs (Classic, Glass, Marquee, Press Box), fonts, text sizes, themes | 230–238 |
| Simple mode | Big type, one page, for older users | 287 |
| Tour + welcome | Usernames, app tour (DJ-only until TOUR_ALL) | 232, 234 |
| Weather | Icon on football, soccer, baseball cards | 046 |
| My bets | Track your own bets, parlays | 176 |
| Morning email | 6 AM slate email | 235 |

## Sports and leagues (LEAGUES in 010-core.js)
NFL, NBA, NHL, MLB, MLS, WNBA, Premier League, Champions League, Europa League, FA Cup, La Liga, Serie A,
Bundesliga, Ligue 1, International, College Football, College Hoops, Women's Hoops; golf and F1 as events (165).

## Data
ESPN (scores, odds, stats, news) read by the phone and by `scripts/tick.py` every 10 min; Supabase `docs` table;
Cloudflare worker for API, alerts, Claude summaries, weather (Open-Meteo); TheSportsDB player photos for lineups.

## Native app (ios/)
SwiftUI shell loading the site, Live Activities, Home and Lock Screen widgets, Apple Watch app, Sign in with
Apple/Google. Built by Xcode Cloud for TestFlight (ios/WEEKEND.md).

## People
DJ (admin), Drew, Doug (Dad), invited testers who sign up in the app, and the `tester` account for checks.
