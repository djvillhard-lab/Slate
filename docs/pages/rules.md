# Slate rules

Files: `src/app/190-rules.js` (the page, the Add sheet, a page per rule, Back), `src/app/180-worth-a-look.js` (rule
wording `optInfo`/`optShort`/`optPhrase`, `rulesSentence`, `lgOptRows` = a league's choices, `eventPicker`, `setLg`),
`src/app/165-events.js` (golf and F1 options `EV_RULES`, `setEvRule`), `src/styles/104-slate-rules.css`.
Saved rules: `state.rules` (`normRules` in 050-slate-engine.js). The page never changes how rules are stored.

## Layout (3.136.0, DJ Nov 26, 2026)
DJ found "Every league" / "By league" confusing and couldn't tell his current rules from editing or adding.
He picked layout A from three concepts (https://claude.ai/artifact/JpT2cMpLqNEGUZ97q8My1n).
- Main page: the summary card (count + `rulesSentence`), Suggested rules, **Your rules** (only rules that are on, one
  `.rl-row` each: icon, name, plain summary, tonight's count, chevron), a dashed **Add a rule** button, **Limits**
  (Starts after, Most games as two boxes).
- Rule ids: `favorites`, `events`, `lg:<league>`, `ev:<golf|wgolf|tgl|dpwt|champ|liv|f1>`. `rlInfo(id)` says on / summary / count.
- Tapping a row sets `state.rulesEdit = id`: the rule's own page (header with icon and "Picks N tonight", its choices,
  Remove this rule with `topUndo`, Done). Leagues use `lgOptRows`; chips are 44px tall like Worth a look settings.
- Add a rule: `.sheet-backdrop#sheet-rladd` (the app's glass sheet). Rules that are off, grouped Your teams and events /
  College / Pro / Soccer / Golf and racing (`rlGroups`), with tonight's game count. My teams and Big events turn on
  straight away; a league or sport opens its page with nothing picked yet (backing out adds nothing).
- Back: `rulesBack()` (hooked first in `goBack`, 070-navigation.js) closes the sheet, then the rule's page.
  Entering the page from elsewhere starts on the main list (`setView` clears `state.rulesMain`).

## Open
- `evRulesBlock` and the `.lgcard` styles were removed in 3.293.1.

## Big events: switching one off sticks (3.213.1, Dec 3, 2026)
Drew couldn't switch off the SEC/ACC Women's Challenge. `wlFavEvents` (232-welcome.js) switches an event on by name
(`eventsOn`) when one of your teams plays in it and your rules wouldn't show it, and steps aside only for `eventsOff`.
The picker (`eventPicker`, 180-worth-a-look.js) used to leave a switched-off event in neither list when its group was
off, so it came straight back. Now switching an event off always adds it to `eventsOff`, and switching a group off adds
all its listed events to `eventsOff` (switching the group back on clears them). Unsuffixed college favorites (legacy
"Texas Longhorns" = every college sport) count as favorites in women's games too, which is how Drew got there.

## Rivalries (3.239.0, DJ Dec 12, 2026)
New league rule `rival` (Derbies for soccer) for every league with a rivalry list: college, NFL, NBA, NHL, MLB, Premier
League, FA Cup, MLS and the other European leagues (not WNBA, Champions/Europa League or International). `RIVALS` and
`rivalOf` moved from 180-worth-a-look.js into 050-slate-engine.js; `MATCH.rival` tags games "Rivalry" (64).
`scripts/email_kit.py` copies them into worker/slate-kit.js, and scripts/tick.py has a Python copy (`RIVALS`, `rival_of`;
it also learned `cup`). Change the list in the engine, then run email_kit.py and copy it into tick.py.

## My players (3.295.0, DJ Dec 22, 2026)
DJ: "if a user has a player favorited, then that player's team when playing should appear on slate. add that to rules and
turn on for current users."
- `rules.players` (true/false). Missing = on, in both `normRules` (050-slate-engine.js) and `norm_rules` (tick.py), so
  everyone's saved rules got it with no data change; an explicit false sticks.
- `followedIn(g)` (050-slate-engine.js): which followed players (`state.players`) have a team in the game. ESPN's full team
  name; the short name only in pro leagues (college short names repeat). Soccer: any competition the club plays in.
- `ruleHits` tags it "Your player" (90, right under "Your team" 100) and sets `keep`: like your teams, it skips "Starts after"
  and comes before "Most games".
- Copies to keep in step: `followed_in` in scripts/tick.py, and worker/slate-kit.js (run scripts/email_kit.py).
- Simple mode leaves the rule out of its list until the person follows someone.
- Golfers are separate: they're part of the golf rules (`rules.golfers`).

- 3.321.6 (DJ: "MLS shows derbies and those derbies aren't relevant to MLS"): the Derbies wording is per soccer league (optInfo rival). RIVALS.soccer got real MLS pairs plus a few Ligue 1/Bundesliga/La Liga ones; ESPN names: "Red Bull New York", "CF Montréal" (matched as "cf montr"), "FC Cologne". Keep tick.py RIVALS in step.

## Two strong teams (4.22.0, DJ Dec 30, 2026)
DJ: Drew's Saturday had too many games because of national TV. He tried "national TV, power teams, both 70%", then winning records, and landed on:
"not even for nationally televised, Drew wants both teams 70% but if both teams in a power 5 conference, then do 60%. Not exactly that but something like that."
- League choice `strong`, men's and women's college hoops, tag "Strong teams" (57). The numbers are in `MATCH.strong` and `winPct`
  (050-slate-engine.js): 70, 60, and at least five games played (our pick: 70% means little after two or three).
- `walPower` (Big East counts in hoops) moved from 180-worth-a-look.js into 050-slate-engine.js.
- Men's (`ncaam`) lost its `national` choice (DJ, same day, on a card: "Replace it for everyone"). Saved rules aren't rewritten: `normLg`, `put` and
  tick.py's `norm_rules` read a saved men's `national` as `strong` (old formats and all-leagues national TV too). Once someone next changes a
  setting, the app saves it as `strong`. Setup's "On national TV" answer for men's is now "Two strong teams".
- Women's (`ncaaw`) has both; choices add up, as the page's "Any one counts" says.
- `winRec` and `winPct` read the record the day's list was built with (`Rec0`, set in `recApply`, 040-live.js), not the live one: a loss
  would otherwise drop the game from the slate at the final. tick.py reads the same saved record.
- Days two and three ahead save only the bigger college games; `big` in slates.py now keeps these too, so games off national TV show early.
- New user setup, run again: women's `strong` shows as "On national TV" and is kept (232-welcome.js).
- Copies to keep in step, numbers included: `win_pct` and `strong` in scripts/slates.py (tick.py uses them too), worker/slate-kit.js (email_kit.py), worker/ask.js, the wording in `optInfo`.

## Suggested rules learn from take-offs too (4.23.0, Dec 30, 2026)
Slate never changes a rule by itself: each idea is a card to accept (with Undo) or wave off for about four months. Up to three on Slate rules, the first
one on the Suggestions sheet. `ruleSuggestions` (180-worth-a-look.js), `habCuts`, `habTeams`, `habCard` (186-slate-habits.js).
- Narrow or turn off: at least 4 games taken off, over 3 days, and 60% of what that choice picked in 30 days. Only games one choice alone picked
  count against it. Any ranked team narrows to Top-10 or both ranked first, then Both ranked. When no single choice is to blame, "Pick fewer NHL games" opens the league's rule.
- Big events: turns off the group (Bowl games, Holiday tournaments…).
- Star a team: added by hand 3 times in 30 days. Those adds don't also count toward a league rule.
- Add or widen a rule: as before (3 adds, 60% of the league's adds fit), now also a wider choice of a rule you have.
- Cards say what the change does to the day showing ("That's 3 fewer games tonight"), worked out by trying it on a copy (`habEffect`).
- Open: nothing suggests the Limits (Starts after, Most games) yet.
