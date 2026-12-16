# Slate: vision and principles

## What Slate is (confirmed, README.md)
"Your night of sports, already planned." Slate builds tonight's watch slate from rules you set once, tells you where
to watch, has a short read ready before tip-off, follows the games live, and tells you what happened after.
Web app on Cloudflare plus a native iPhone shell; TestFlight beta for DJ, his brother Drew, his dad Doug and a few
invited testers. A passion project: no ads, no fundraising, no growth targets.

## Why it exists (DJ, HQ brief, Dec 16, 2026)
Build an exceptional sports app DJ loves using, premium in feel, competitive with ESPN, theScore, Apple Sports,
FotMob, SofaScore and others, and fun to build.

## Standing principles (DJ decided; sources in CLAUDE.md and project notes)
- **One design style.** docs/DESIGN.md: Scorebug content, glass controls, theme colors only, sharp 4–8px corners,
  Archivo by width, red = live, accent = selected, 44-point targets.
- **One hand, right-handed.** DJ's main phone is the iPhone Duo: folded, unfolded two panes, and the side strip.
  Check every layout on all three shapes.
- **Real stats only.** Never estimate or recreate a stat a source doesn't give (no made-up xG).
- **Claude costs money, so only on a tap.** Counted, capped (10 a day for others, daily budget). Free ESPN data
  needs no limits.
- **Plain, specific words** in the app and the changelog. AI text never says "I" or "we".
- **Pace (Dec 15):** fixes same day; moves, restyles and renames wait for a weekly release with a What's new note.
  A moved page stays put 30 days.
- **iPhone builds wait for DJ's yes.** Apple review lag leaves Drew and Dad behind.
- **Only Cloudflare and the iPhone app.** No feature that only works in a Claude-hosted copy.
- **Never remove Drew's or Dad's access**; their data carries over to real profiles.
- **One-liners add something the record doesn't show.** No filler.

## Questions Olivia keeps asking (hypotheses until tested)
Why open Slate every day instead of the default sports app? What does Slate do that nobody else does (the slate
itself, built from your rules)? What should it never become (a news firehose, a betting app, a settings maze)?
