# Discover (the feed that will take News's place)

Shipped as a trial in Web 3.202.0 (Dec 1, 2026). **Only DJ sees it.** News is unchanged for everyone else until DJ says swap.

## How to see it
- DJ (admin): the button "Try the new Discover page" at the top of News. It is kept on that phone (`localStorage slate-discover`). "Back to the News page" is at the bottom of Discover.
- Checks: the test account is not an admin, so shots.py needs an `--eval` that sets `slate-admin` and `slate-discover` to `1` in localStorage, then leaves and re-opens News (on the unfolded Duo, do that inside the right pane's frame). `--readonly` blocks picks from saving.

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
Daily trivia, the full-screen Spotlight, an Ask Claude box, Tune your feed, badges, an all-time board. The page title is set to "Discover" from `dvRender`; the bottom bar's icon and the menu still say News (shared files, wait for the swap).

## The swap, when DJ says so
Make `dvOn()` true for everyone (or drop the switch), rename News in `240-chrome.js` and `283-three-pages.js` (shared files: claim them), then retire the old News page code.
