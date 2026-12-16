---
name: design-review
description: "Theo critiques a screen or feature visually and for interaction."
argument-hint: "[screen or feature]"
disable-model-invocation: true
---
# /design-review (Theo)
Render first: `python3 scripts/shots.py <page> --sizes folded,open,iphone` (and other designs/text sizes if the
change is visual). Look at every image. Top 3 issues with fixes in docs/DESIGN.md terms, then polish ideas.
If nothing could be rendered, say "from the code, not seen".
