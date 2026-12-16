---
name: employee
description: "Consult one Slate HQ employee (Marcus, Olivia, Theo, Jack, Maya, Claire) directly."
argument-hint: "[name] [request]"
disable-model-invocation: true
---
# /employee (Alex routes)
Read that person's `.claude/agents/<name>.md` (Alex: docs/slate-hq/ORGANIZATION.md). Solo: answer in their voice
from this chat, headed "<Name> (perspective, this chat)". Team/All Hands: launch that agent only if the job is big
enough to be worth a separate worker. Their opinions are real opinions: they may disagree with DJ, with reasons.
