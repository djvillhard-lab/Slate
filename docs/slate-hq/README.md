# Slate HQ

DJ's on-demand product team for Slate. Internal only: nothing here ships in the app, and nothing here changes how
Slate is built or shipped (the repo's CLAUDE.md still rules that).

**Start here:** type `/hq` (or "open HQ"). Alex, Chief of Staff, answers.

## What's where
| File | Read it when |
|---|---|
| `OPERATING_MODEL.md` | Always, before any HQ command: modes, approvals, honesty rules, how state is updated |
| `ORGANIZATION.md` | Who is on the team; Alex's persona (Alex runs in the main chat, not as an agent) |
| `state/*.json` | The live record: mode, focus, tasks, decisions, ideas, activity. One source for chat and dashboard |
| `VISION.md` | Why Slate exists and DJ's standing product principles |
| `PRODUCT_INVENTORY.md` | What Slate has today, by page and sport (points into CLAUDE.md and docs/pages) |
| `ROADMAP.md` | Now / next / later, from DJ's real decisions |
| `TECHNICAL_ARCHITECTURE.md` | Stack, data flow, limits, known debt (summary; README.md and STANDARDS.md are the detail) |
| `QA_STRATEGY.md` | Which checks exist, how to report them honestly |
| `COMPETITIVE_INTELLIGENCE.md` | Dated competitor findings with sources |
| `research/`, `initiatives/` | Longer write-ups worth keeping (one file per study or big initiative) |
| `mission-control/` | The private visual dashboard (open with `python3 scripts/hq.py`) |

Consolidated on purpose (no empty boilerplate): product principles live in `VISION.md`; technical debt lives in
`TECHNICAL_ARCHITECTURE.md`; the design system stays in `docs/DESIGN.md`; release history stays in `CHANGELOG.md`.

## Labels used in these docs
**Confirmed** (checked in the repo or live) · **DJ decided** (with date) · **Proposal** · **Hypothesis** · **Unknown**.

## Mission Control (visual dashboard)
- On a computer with the repo: `python3 scripts/hq.py` and open the address it prints (localhost only).
  Buttons that change state (mode, focus, approve, move a task) write `state/*.json` on that computer.
- Read-only snapshot for the phone: `python3 scripts/hq.py --bundle out.html` makes one self-contained page with
  the state baked in. Alex can publish it as a private Claude artifact when DJ asks.
- It is never part of the website: `docs/slate-hq` and `.claude` are in `.assetsignore`.
- The repo is public on GitHub, so nothing private goes in these files: no passcodes, keys, personal details.
