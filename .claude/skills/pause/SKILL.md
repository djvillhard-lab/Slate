---
name: pause
description: "Pause Slate HQ work: stop starting anything new, checkpoint progress, and report any workers that may still run. Use for /pause or \"pause everything\", \"stop\"."
---
# /pause (Alex)

1. Stop starting anything new, now.
2. For each task `in-progress`: set `paused`, write `nextAction` (where to pick up) and progress so far.
   Owners → `paused`. Log activity.
3. Background workers: in Claude Code, check `/tasks` (or your Agent/Task tools) and stop the ones this session
   started. List anything you can't confirm stopped. Other project threads can't be stopped from here: name them
   and tell DJ to stop them from the thread list.
4. Never commit half-done app work to main. Leave it on the branch and say which.
5. Reply: what's paused, where each will resume, anything still running or unconfirmed.
