# See the play (touchdowns and big plays in the football Live feed)

Shipped in Web 4.45.0 (Dec 31, 2026). Code: `src/app/156-see-the-play.js`, `src/styles/149-see-the-play.css`, called from `fxDecorate` in `153-feed-extras.js`.

## What it does
- A "See the play" button on the last player line of a touchdown card. It opens a tilted night field under the players: throw or run, scorer's photo in the end zone, then up to three facts (`stpFacts`).
- Everything comes from ESPN's play text, already loaded by the feed. No extra request, no Claude.
- Drawn: touchdown passes and runs of any length (short runs since 4.61.6; DJ, Jan 1: "Touchdown didn't get a play dropdown"). Returns and bare texts ("Harry Lodge 17 Yd pass from...") get no button.
- An open field stays open when the feed refreshes. The animation plays once per tap, and not at all with Reduce Motion.

## Decisions (DJ, Dec 31, 2026)
- He asked for formation and routes. No free source has them in time, so they are out. Never draw a formation or another player's route as if it were fact.
- Details that arrive later must come within a day to be worth it; minutes after the score is the goal.
- He picked the tilted field over a straight-down one. The sideways one was dropped.
- The button sits on a line that was already there so a closed card doesn't grow. At the largest text size it can add one line (up to 27 px).

## Data facts
- College text gives the catch spot ("caught at MIZ40"), so air yards and yards after the catch are real. NFL text gives only short or deep, the side and the total, so the strip says "total yards".
- The side is known, the exact spot across the field is not; the note under the field says so.
- A penalty on the extra-point try can sit in a touchdown's text. Reversed plays use the final ruling (`fdRev`).

## Check it
`node scripts/seeplay_check.js <ESPN summary.json>...` prints draw or skip for each touchdown. On Dec 31: 64 games, 319 touchdowns, 187 drawn; the skips were runs under 10 yards and bare texts. With short runs (Jan 1): 302 of 321; the 19 skips are bare texts.

## Open
- NFL catch spot: nflverse has air yards, but whether it lands within a day isn't proven.
- The round Focus button (`289-feed-compact.js`) hides and returns with Back, so the bounce at the page's end doesn't put it on top of the button. Anyone scrolling up mid-page can still have it over a card for a moment.
- Player lines (`fdThen`, 144): ESPN's box score can miss a passing touchdown its plays have (Carr to Flanagan, Jan 1). The plays win when each counted touchdown is a play ESPN scored.

## The facts under the field (4.65.2, DJ, Jan 1: "Find something better to show beneath the graphic")
- Never repeat the card or the drawing (the snap spot, the yards and the direction did). In order: ESPN's win chance before and after, the biggest gain of the drive (10+ yards, and at least as long as the touchdown), then yards after the catch (college, 5+) or conversions on third and fourth down.
- ESPN's win chance for a touchdown already has the kick or two-point try in it (it equals the kickoff's number), so a two-point touchdown says "after the two-point try". No win chance in overtime, where ESPN's numbers jump about, or when it didn't go up a point.
- Checked on 304 touchdowns: 293 have at least one fact, 236 have two or three. With none, only the field shows.
- Left out: the scorer's touchdowns this season. It needs another ESPN request, and whether it counts tonight's game isn't clear.
- Banner logos: `fdBanPlate` (145) puts a disc behind a logo that disappears into its banner's color.

## Big plays (4.66.0, DJ, Jan 1: "Can we do see the play for big plays as well?")
- Same button on the cards with the Big play banner: throws and runs of 20+ yards. The field runs from behind the snap to about 11 yards past where the play ended, and fades out there; the end zone is only drawn when the play got within 12 yards of it.
- Facts: win chance, yards after the catch, and the score it set up on the same drive (only from plays already in the feed, so a delay holds).
- Checked on 64 games: of 374 gains of 20+, 371 can be drawn. A flag that changed the yards gets no button.
- NFL interceptions (Web 4.68.0, `stpPick`): the text gives the side, the pick spot and the return. `cy` = pick spot, `e` = where the return ended (yards from the defense's goal line, 100 = pick six), `int` marks them. ESPN's own end spot must agree with the text or there is no button; live penalties, fumbles and laterals get none. Ribbon and face use the intercepting team's color (`c.run`), win chance and the score it led to are that team's (same half, next drive only). A return up the middle is drawn bending right so it clears the passer. 48 of 55 in the saved games draw; the other 7 had live penalties or were overturned.
- Not done: college interceptions (no side in the text) and fumbles (texts vary a lot).

Basketball's version, See the shot (4.79.0), is `156-see-the-shot.js`; it uses this file's helpers and styles. Notes in live-feed.md, 4.79.0.
