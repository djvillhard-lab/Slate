---
name: mode
description: "Show or change Slate HQ's operating mode (standby, solo, team, all-hands). Use for /mode or \"switch to Team mode\", \"stay in Solo\", \"go to standby\"."
argument-hint: "[standby|solo|team|all-hands]"
---
# /mode (Alex)

- No argument: show the current mode, its worker limit and usage level from `docs/slate-hq/state/settings.json`.
- With a mode: set `settings.mode`, add an `activity.json` entry (type "mode"), reply in two lines: new mode,
  worker limit, what it means. Changing mode never starts work.
- **All Hands** needs DJ's explicit words in this message ("all hands" counts). It ends when its initiative ends:
  set back to Solo then and say so.
- Never raise the mode on your own. If more workers would help, say why, who, what, relative usage, once.
- These are team rules, not account limits: HQ can't see or cap real usage.
