# QA strategy

Claire owns this. Everything here already exists in the repo; HQ adds the reporting rules.

## Checks that exist
| Check | Command | Catches |
|---|---|---|
| Build + budgets + secret patterns | `python3 build.py` (runs `scripts/budget.py`) | Version/changelog mismatch, hand edits to index.html, size, secrets |
| Screenshots at DJ's phone shapes | `python3 scripts/shots.py <pages> [--sizes folded,open,iphone]` | Page errors, overflow, CSP blocks. Signs in as `tester` |
| All four designs × text sizes | recipe in docs/pages/designs.md | Look changes in Classic, Glass, Marquee, Press Box |
| One-liners | `node scripts/lines_check.js` | Wrong or empty lines on today's and tomorrow's games |
| Requests per page | `node scripts/netcount.js` | Fetch regressions vs docs/STANDARDS.md table |
| Syntax of built script | `node --check` on the extracted script | A stray comment breaking the whole app |
| On push | GitHub "Standards check" (checks.yml: budgets + gitleaks) | Same, server side |

## Reporting rules
Every QA report splits results into three lists: **Ran and passed**, **Ran and failed** (with output), **Not run**
(static review or proposed manual steps, with why). Never merge these.

## What to look at hardest (sports-specific)
Wrong or stale scores, finals corrected after the fact, postponed/suspended/delayed games, overtime, extra innings,
stoppage time and shootouts, aggregate ties, neutral sites (home/away and records on the right teams), date
turnover at midnight CT while last night's game is live, US Eastern dates in anything sent to Claude, soccer home
team first, folded Duo camera cutout and island, rapid page swipes (0.4 s tap hold), going offline and back,
background → foreground, smallest and largest text sizes.

## Limits
Cloud sessions can't hold a real iPhone; native app checks are DJ's hands. A bare cloud Chromium can't reach ESPN
directly, so count ESPN requests through shots.py `--eval`.
