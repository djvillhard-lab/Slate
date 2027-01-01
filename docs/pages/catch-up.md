# Catch Up stories (Explore, Slate Labs)

DJ, Dec 31, 2026: "Something for a user to do in the app when no games are going", maybe "a more instagram story based method". He picked Catch Up stories from six ideas, saw a tap-through mockup (https://claude.ai/artifact/G4KEuVbADGKik6QdhAGkEh), then chose "Build it in Slate Labs".

## State
4.47.0 (Dec 31, 2026): live for the admin account only, off until the switch in Settings > Look and text size > Slate Labs is on (`slate-labs-catch`, on that phone). Waiting for DJ's review.

## How it works (`src/app/293-catch-up.js`, `src/styles/151-catch-up.css`)
- **Card** (`cuCard`, called at the top of `dvRecap` in 209-day-recap.js): on top of Explore Home once two games of the day are final; before 3 PM it shows yesterday's. Not in Simple mode.
- **Games** (`cuGames`, six at most): your slate's finals with the Game of the day first, then the day recap's games, then the big games list.
- **Nothing is fetched until Start**, then one ESPN summary a game: the one on screen and the next.
- **A story:** the final (ESPN's headline without its "No. 24", and a photo from a story naming a team since the game began, else ESPN's own still, else both logos), up to three clips, then Box Office's top player (`boRows`).
- **Clips** (`cuRank`): go-ahead and late scores, long plays and the top player's plays first; shown in ESPN's order. Full highlights are left out.
- **Score on a clip** (`cuMatch`): only when its headline can mean exactly one scoring play (football and hockey). Never guessed: two touchdowns by one player with no yardage in the headline means no score. Basketball clips don't say which play they are.
- **Controls:** tap right or left, hold to pause, swipe sideways for another game, swipe down or Close. One `<video>` for every clip, so iOS lets the next one start by itself. Sound is off until turned on, and remembered.
- **Seen games** are kept on the phone (`slate-cu`), so it picks up where you left off.
- **End:** the next day's big games and Make picks.

## Known limits
- How many clips a game has is up to ESPN. Dec 31: 3 to 15 for bowls, 3 to 10 in the NHL, 3 to 7 in the NBA. NFL games often have none (one in five games checked on Dec 27).
- Clips play from espnmedia-cdn.akamaized.net, which cloud sessions can't reach. The player was checked with a stand-in video; real clips need DJ's phone.

## Other ideas DJ saw, not approved
A Big Plays feed, a Play of the Night vote, Who Am I, Higher or Lower, Relive a game with the score hidden, and an Explore Home that keeps going.
