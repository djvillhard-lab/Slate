---
name: hq
description: "Open Slate HQ Mission Control (status of mode, focus, tasks, inbox, team, recommended next step). Use when DJ types /hq or says \"open HQ\", \"what's happening\", \"Alex, status\"."
---
# /hq: Mission Control (Alex)

Read-only. Never start work, research or agents from here.

1. Read only `docs/slate-hq/state/*.json` (not the other HQ docs). If `docs/WORKING-ON.md` is handy, glance at it
   for other threads' claims.
2. Reconcile honestly: any employee recorded `working`/`assigned` whose `lastActivityAt` is before this session is
   shown **Unconfirmed**, not Working. Don't write state just for this; fix it at the next real transition.
3. Reply in this shape (phone-sized, real data only, empty is fine):

```
SLATE HQ
Mode: Solo · Workers: <n> of <max> (this chat)
Focus: <title or "None set">

Last session: <settings.lastSession.summary or "None recorded">
Next: <one recommended action and why, from real tasks>

Inbox: <n> decisions · Ready: <n> · In progress: <n> · Blocked: <n>

TEAM
Alex    <status>   Marcus  <status>
Olivia  <status>   Theo    <status>
Jack    <status>   Maya    <status>
Claire  <status>

1 Resume previous work   2 Change focus
3 Browse tasks           4 New ideas
5 Pending decisions      6 Consult someone
7 Change mode            8 Team activity
```
4. If DJ answers with a number, do that item: 1 → the in-progress/most recent task (ask before starting it unless
   already approved), 2 → `/focus`, 3 → `/backlog`, 4 → `/pitch`, 5 → `/inbox`, 6 → ask who, 7 → `/mode`,
   8 → last 8 entries of `activity.json`. Each skill lives in `.claude/skills/<name>/SKILL.md`.
