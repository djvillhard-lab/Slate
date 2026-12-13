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
- Rule ids: `favorites`, `events`, `lg:<league>`, `ev:<golf|wgolf|f1>`. `rlInfo(id)` says on / summary / count.
- Tapping a row sets `state.rulesEdit = id`: the rule's own page (header with icon and "Picks N tonight", its choices,
  Remove this rule with `topUndo`, Done). Leagues use `lgOptRows`; chips are 44px tall like Worth a look settings.
- Add a rule: `.sheet-backdrop#sheet-rladd` (the app's glass sheet). Rules that are off, grouped Your teams and events /
  College / Pro / Soccer / Golf and racing (`rlGroups`), with tonight's game count. My teams and Big events turn on
  straight away; a league or sport opens its page with nothing picked yet (backing out adds nothing).
- Back: `rulesBack()` (hooked first in `goBack`, 070-navigation.js) closes the sheet, then the rule's page.
  Entering the page from elsewhere starts on the main list (`setView` clears `state.rulesMain`).

## Open
- `evRulesBlock` in 165-events.js and the `.lgcard` styles are no longer used by this page; remove when 165 is next touched.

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
