# Discover (the page that took News's place)

Trial in Web 3.202.0 (Dec 1, 2026, behind a switch only DJ saw). **Live for everyone since Web 3.203.0** (DJ: "make live for everyone, replace the current news page, create a new explore icon for the menu"). The view is still called `news` in the code.

## State
- `dvOn()` returns true, so `nlRender` always draws Discover. The old News page code in `203-news-front.js` (`nlRenderNews` and its helpers) is unused and can be retired; `nlModel`, `nlSbPoll`, `nlFeaturePic`, the story view and the helpers Discover calls must stay.
- Name and icon: page title (`240-chrome.js`), bottom bar label (`283-three-pages.js`), menu item and compass icon (`body.html`, `#nav-news`, which the bar copies).
- The native side strip on the Duo says Discover with the `safari` (compass) symbol since iPhone 3.203.1 (`ios/Slate/RootView.swift`). Still says News: Simple mode's News button and Settings wording.
- Rankings are a small number in front of the team name (`.dv-rk`), never "No. 11".

## Code
- `src/app/204-discover.js` (everything, `dv*`), styles at the end of `src/styles/103-news-front.css` (`.dv-*`).
- `src/app/203-news-front.js`: `nlRender` hands over to `dvRender` when the switch is on; `nlFeaturePic` (the theme photo, shared); `nlSbPoll` also keeps each game's line (`line`, `fav`, `pts`) and `nl.sbBy` (league + teams to ESPN's event number, so the app's live games can be picked).
- `worker/play.js`, route `POST /api/play`: `slate`, `pick`, `lock` and `settle`. One shared document a week, `newsdeep/play-<Monday, Central>` (the test account writes `newsdeep/play-test-<Monday>`). The server checks with ESPN that a game has not started (who wins, cover) or is on and close (live call), and reads finals from ESPN itself. Points are worked out on the phone (`dvScore`), so a rule change needs no data rewrite.
- `worker/index.js`: the News write-up now also returns `rundown` {line, now[], today[]}, saved in the day's News document. No extra Claude calls: it rides the scheduled write-up.

## What is in (Web 3.204.0, Dec 2: DJ asked for three tabs, three picks a game, a lock, and summaries on headlines)
Three tabs in the app's `.strip` row, nothing under it: **Home** (the same for everyone: rundown, theme, headlines, live, today's big games, stories, finals, stats, this week's board and a button to Play games), **My teams** (`dvMineTab`: one section per starred team with its game, stories and numbers; quiet teams named in one line), **Play games**.
Headline tiles show one or two sentences under the headline: Claude's summary where the write-up has the story (those tiles come first), ESPN's own line otherwise, minus teaser sentences (questions, exclamations, "we").
Play games: the day's list is `newsdeep/play-day-<day, Central>`, built by the server (`daySlate` in `worker/play.js`) from the write-up's theme games then previews, up to 5, with ESPN's spread, total and winner points fixed when the game goes on the list. Phones ask for it with `{action:"slate"}` (at most every 10 minutes while it is short or unlined). Picks per game: who wins (5 for a side whose moneyline is -135 or shorter, else 10; soccer draw 10), against the spread 10, over/under 10. Soccer has no spread (ESPN's is half a goal). **ESPN's `details` text is the moneyline in soccer and hockey, never parse it as a spread**: use `spread`, `overUnder`, the favorite flags and `moneyLine`.
Lock: `picks["<user>|lock|<day>"]`, one game a day, every right pick on it doubles; movable until the locked game starts (`action:"lock"`). Perfect night: 3 or more winners in a day, all right, +25. Live calls are gone (old ones still score 15). Picks close at the start.
Boards: This week, Last week, All time. `settle` also writes each week's totals to `newsdeep/play-stats` (`scoreWeek`), which the all-time board and "Your record" add up with the current week. Scoring lives twice: `scoreWeek`/`pickRight` on the server, `dvScore`/`dvRight`/`dvWorth` on the phone. Keep them in step.
Checking Play games: `scripts/shots.py news --doc "newsdeep/play-day-<day>=file.json" --doc "newsdeep/play-test-<Monday>=file.json"` shows the page with those documents (read-only runs can't make picks).

## DJ's rules (from seven mockup rounds, Dec 1)
Vertical scrolling only, no text cut off. Every card says league and team up top; a game card's header is only the league tag. Filters are the app's own. Favorites wear the app's star. Another person's pick shows only once made; never say someone hasn't picked. Sections, not a mix. Headlines and breaking news first. No Claude generate button; the rundown starts closed and updates by itself, and opened it is longer and about the biggest stories lately and today. No "Today's theme" tag; theme games are matchups, not one line. No big rank numbers on headline tiles. Photos must be about the story.

## Not built yet
Daily trivia, the full-screen Spotlight, an Ask Claude box, Tune your feed, badges. Unused code to retire: `dvSwitch`/`dvSet`, old News `nlRenderNews`.
- 3.203.2: Stats cards are the figure, its label (the title, which must say what the number counts), then a full sentence. The write-up prompt was changed to match (worker/index.js, "For number and fun items"); older items whose text opens on a verb get the figure put back in front (`dvTile`).
- 3.203.3: every card is checked before a write-up is saved (`worker/cards.js`, `checkPage`: whole sentences, real figure on number cards, team named on the card, no rank in a number label, no repeats, no clock times on game cards or the theme) and again as it is drawn (`dvClean`, `dvOkNum` in 204-discover.js). A failing piece is left out; the saved doc keeps `cut`, how many were dropped. Keep the two copies of the rules in step.
