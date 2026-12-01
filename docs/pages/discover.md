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
- `worker/play.js`, route `POST /api/play`: `pick` and `settle`. One shared document a week, `newsdeep/play-<Monday, Central>` (the test account writes `newsdeep/play-test-<Monday>`). The server checks with ESPN that a game has not started (who wins, cover) or is on and close (live call), and reads finals from ESPN itself. Points are worked out on the phone (`dvScore`), so a rule change needs no data rewrite.
- `worker/index.js`: the News write-up now also returns `rundown` {line, now[], today[]}, saved in the day's News document. No extra Claude calls: it rides the scheduled write-up.

## What is in
Filters (the app's `.strip` tab row: Explore, My teams, Live, Games; `.substrip` words under it: All, Big games, News, Stats / This week, Last week). Explore, top to bottom: The rundown (closed by default), the day's theme (photo, paragraph, games as stacked matchups), Headlines (breaking story big, then photo tiles), Live now, the big games with picks, Your teams, More on the stories, In the books, Stats, Games (your score, leaderboard, results).
Games: who wins +10, cover the line +10, live call +15 (only while close: football 8, basketball 10, others 1), perfect night +50 (five or more winners in a day, all right). Board resets every Monday.

## DJ's rules (from seven mockup rounds, Dec 1)
Vertical scrolling only, no text cut off. Every card says league and team up top; a game card's header is only the league tag. Filters are the app's own. Favorites wear the app's star. Another person's pick shows only once made; never say someone hasn't picked. Sections, not a mix. Headlines and breaking news first. No Claude generate button; the rundown starts closed and updates by itself, and opened it is longer and about the biggest stories lately and today. No "Today's theme" tag; theme games are matchups, not one line. No big rank numbers on headline tiles. Photos must be about the story.

## Not built yet
Daily trivia, the full-screen Spotlight, an Ask Claude box, Tune your feed, badges, an all-time board.
- 3.203.2: Stats cards are the figure, its label (the title, which must say what the number counts), then a full sentence. The write-up prompt was changed to match (worker/index.js, "For number and fun items"); older items whose text opens on a verb get the figure put back in front (`dvTile`).
- 3.203.3: every card is checked before a write-up is saved (`worker/cards.js`, `checkPage`: whole sentences, real figure on number cards, team named on the card, no rank in a number label, no repeats, no clock times on game cards or the theme) and again as it is drawn (`dvClean`, `dvOkNum` in 204-discover.js). A failing piece is left out; the saved doc keeps `cut`, how many were dropped. Keep the two copies of the rules in step.
