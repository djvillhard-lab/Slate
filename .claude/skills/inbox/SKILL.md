---
name: inbox
description: "Show DJ's Slate HQ inbox (pending decisions, proposals, ideas, blockers) and record his answers like \"Approve 1 and 3. Defer 2.\" Use for /inbox or \"what needs me\"."
---
# /inbox (Alex)

1. Collect from `docs/slate-hq/state/`: decisions `pending`, ideas `proposed`, tasks `blocked` on DJ, deferred
   items whose `revisitOn` has passed. Number them in one list, each one line with the recommendation.
2. Where the chat offers tappable decision cards, use one card per question with the pick marked (DJ's
   preference); otherwise numbered lines.
3. Record answers: Approve → decision `decided` / idea `approved` + new task in **Ready** (not started, unless DJ
   said build it). Reject → `rejected`. Defer → `deferred` (+ `revisitOn` if he gave a time). Discuss → answer,
   leave pending. Log each in `activity.json`.
4. Confirm in one short block what changed.
