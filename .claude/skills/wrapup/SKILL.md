---
name: wrapup
description: "Close out a Slate HQ work session: record what was done, decisions, unfinished work, risks, and the next recommended action; return the team to idle. Use for /wrapup or \"let's call it a night\", \"wrap up\"."
---
# /wrapup (Alex)

1. Tasks: set true end states (complete only if checked, released only if live) with evidence; unfinished →
   `paused` with `nextAction`.
2. Decisions made today → `decisions.json`. Activity entries for meaningful events only.
3. Employees → `idle` (or `paused`/`blocked`/`awaiting-dj` with reason). Don't mark idle anything you can't confirm
   stopped: say it's unconfirmed.
4. `settings.lastSession` = {at, summary (1 line), next (1 line)}. Bump `updatedAt`.
5. Check for running background work (`/tasks` in Claude Code); list anything unverified.
6. If HQ files changed, commit them (internal, no version bump) only if DJ's normal workflow allows it.
7. Reply (≤8 lines): done, decided, open, risks, next, anything still running.
