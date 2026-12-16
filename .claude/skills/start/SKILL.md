---
name: start
description: "Begin an approved Slate HQ assignment (by SLATE id or description) within the current mode. Use for /start or \"start SLATE-003\", \"start items 1 and 3\". With no argument, list recommended Ready tasks."
argument-hint: "[SLATE-### or description]"
---
# /start (Alex)

1. No argument: show up to 5 Ready tasks (priority, then age) as a numbered list with owner and effort. Stop.
2. With an assignment: find it in `docs/slate-hq/state/tasks.json` (or create it if DJ described new work: that's
   his approval). DJ naming it here is approval to complete it, including shipping per CLAUDE.md.
3. Check the mode: Standby → say so and ask to switch. Solo → do it in this chat, taking the owner's perspective.
   Team/All Hands → launch only the specialists that clearly help, within the worker limit, with clear file
   ownership.
4. Set the task `in-progress`, owner `working` with `currentTask`; log activity.
5. Do the work the normal CLAUDE.md way (claim the page, build, check, version, commit, push, report versions as
   "Web x · iPhone y (n)"). iPhone-build work waits for DJ's yes. Ask Claire's view (Solo: in this chat) before
   calling it complete.
6. End: task `complete` (checked) or `released` (live on main) with `completionEvidence`, or `blocked` with the
   blocker. Owner back to `idle`. One line offering the next Ready item. Do not start it.
