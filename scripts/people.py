#!/usr/bin/env python3
"""Who uses Slate and which version each person is on, newest sign-up first (Web 3.331.2).

    python3 scripts/people.py            # everyone
    python3 scripts/people.py --new 7    # only people who joined in the last 7 days

Uses the feedback reader key (see scripts/feedback.py). Names, dates and versions only; prints no secrets.
"""
import sys
from datetime import datetime, timedelta, timezone
from feedback import key, post, when

d = post("/api/usage/versions", {"key": key()})
people = sorted(d["people"], key=lambda p: p["joined"], reverse=True)
if "--new" in sys.argv:
    since = (datetime.now(timezone.utc) - timedelta(days=float(sys.argv[sys.argv.index("--new") + 1]))).isoformat()
    people = [p for p in people if p["joined"] >= since]
print("Newest iPhone build in use: %s%s" % (d["build"], " (Xcode Cloud finished %s)" % d["ver"] if d["ver"] else ""))
for p in people:
    app = p["app"] + (" BEHIND" if p["behind"] else " newest" if p["behind"] is False else "") if p["app"] else "no iPhone app yet"
    print("%s | joined %s | app %s | Slate %s | last open %s" % (p["name"], when(p["joined"]) if p["joined"] else "before sign-ups", app, p["web"] or "?", when(p["last"]) if p["last"] else "never"))
if not people:
    print("Nobody new.")
