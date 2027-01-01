#!/usr/bin/env python3
"""Slate's size and secret check (docs/STANDARDS.md). Run by build.py after every build and by GitHub on every push
(.github/workflows/checks.yml). Exit 1 = over a budget or something that looks like a secret: stop and tell DJ.

    python3 scripts/budget.py            check the built files and src/
    python3 scripts/budget.py --quiet    print only problems

The numbers are budgets, not targets: they were set a little above what Slate measured on Dec 12, 2026 (Web 3.243.5),
so normal fixes fit and a change that makes the app noticeably heavier is caught. Raising one is DJ's decision.
"""
import gzip, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KB = 1024
# file: (budget as sent (gzip) in KB, budget as stored in KB). Measured Dec 12, 2026: index.html 666 / 2,156, supabase.js 29 / 110, sw.js 2 / 5.
# DJ raised index.html to 728 / 2,430 on Dec 20, 2026 for the Slate Labs navigation experiment (3.286.0).
# DJ raised it to 757 / 2,527 for a few hours on Dec 29, 2026, while unused code was cleared out (4.0.8), then back to 728 / 2,430.
# DJ raised it to 757 / 2,527 (about 4%) the evening of Dec 29, 2026, after that day's features used the room (4.9.2). This one stays.
# DJ raised the sent size to 787 (about 4%) on Dec 30, 2026, with the app under 1 KB from 757. The stored budget stayed at 2,527.
# DJ raised the sent size to 811 (about 3%) on Jan 1, 2027, with the app at 786.6, and the stored size from 2,527 to 2,603.
# DJ raised it again to 835 / 2,680 (about 3%) later on Jan 1, 2027 (the card "Raise to 835 KB, then trim"), with the app at about 810.
BUDGET = {"index.html": (835, 2680), "supabase.js": (40, 130), "sw.js": (4, 10)}
# what a real secret looks like. Public values (the sb_publishable_ key, the web-push public key) don't match these.
SECRET = [
    (r"sb_secret_[A-Za-z0-9_-]{8,}", "a Supabase secret key"),
    (r"sk-ant-[A-Za-z0-9_-]{16,}", "an Anthropic API key"),
    (r"eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}", "a signed token (JWT), e.g. a Supabase service_role key"),
    (r"gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}", "a GitHub token"),
    (r"-----BEGIN [A-Z ]*PRIVATE KEY-----\s*[A-Za-z0-9+/=]{20,}", "a private key"),
    (r"AKIA[0-9A-Z]{16}", "an AWS key"),
]
SKIP_DIRS = {".git", "node_modules", "__pycache__", "DerivedData", "build"}
TEXT = (".js", ".mjs", ".py", ".html", ".css", ".json", ".jsonc", ".md", ".yml", ".yaml", ".swift", ".plist", ".sh", ".sql", ".toml", ".txt", ".xcconfig", ".entitlements")


def main():
    quiet = "--quiet" in sys.argv
    bad = []
    for name, (sent_kb, raw_kb) in BUDGET.items():
        path = os.path.join(ROOT, name)
        if not os.path.exists(path): continue
        data = open(path, "rb").read()
        sent, raw = len(gzip.compress(data, 9)) / KB, len(data) / KB
        line = "%s: %d KB as sent (budget %d), %d KB stored (budget %d)" % (name, sent, sent_kb, raw, raw_kb)
        if sent > sent_kb or raw > raw_kb: bad.append("OVER BUDGET  " + line)
        elif not quiet: print("ok  " + line)
    for top, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in files:
            if not f.endswith(TEXT) and f != "_headers": continue
            p = os.path.join(top, f)
            try: text = open(p, encoding="utf-8", errors="ignore").read()
            except OSError: continue
            for rx, what in SECRET:
                m = re.search(rx, text)
                if m: bad.append("LOOKS LIKE A SECRET  %s: %s (%s...)" % (os.path.relpath(p, ROOT), what, m.group(0)[:12]))
    if bad:
        print("\n".join(bad))
        print("Slate standards (docs/STANDARDS.md): stop here and tell DJ. Don't raise a budget or push a key to get past this.")
        sys.exit(1)
    if not quiet: print("ok  no secrets found in the working tree")


if __name__ == "__main__":
    main()
