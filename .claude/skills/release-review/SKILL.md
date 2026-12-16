---
name: release-review
description: "Evaluate release readiness (web or TestFlight) without deploying."
disable-model-invocation: true
---
# /release-review (Claire + Marcus)
Compare main vs the last release (CHANGELOG top, version.json), run build.py, budget, lines_check and shots.py on
touched pages, check the iPhone-build rule and pace rule. Verdict with evidence. Never deploy, push or start a build.
