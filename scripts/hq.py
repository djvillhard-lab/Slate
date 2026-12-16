#!/usr/bin/env python3
"""Slate HQ Mission Control: a tiny local server, a snapshot maker and a state checker. Python standard library only.

    python3 scripts/hq.py                    serve Mission Control on http://127.0.0.1:8787 (this computer only)
    python3 scripts/hq.py --port 9000        another port
    python3 scripts/hq.py --bundle out.html  one self-contained, read-only page with today's state baked in
    python3 scripts/hq.py --check            validate docs/slate-hq/state/*.json (exit 1 on a problem)

Internal only. Not part of the Slate app or its build, and never served by Cloudflare (.assetsignore).
The server binds to 127.0.0.1, accepts only Host: localhost/127.0.0.1, and every write needs the random token
it puts in the page, so another site can't change the state. It makes no AI calls and no outside requests.
"""
import argparse, copy, datetime, json, os, re, secrets, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HQ = os.path.join(ROOT, "docs", "slate-hq")
STATE = os.path.join(HQ, "state")
PAGE = os.path.join(HQ, "mission-control", "index.html")
FONT_CSS = os.path.join(ROOT, "src", "styles", "010-fonts.css")
FILES = ["settings", "employees", "tasks", "decisions", "ideas", "activity"]
LIST_KEY = {"employees": "employees", "tasks": "tasks", "decisions": "decisions", "ideas": "ideas", "activity": "activity"}

MODES = ["standby", "solo", "team", "all-hands"]
EMP_STATUS = ["idle", "assigned", "working", "awaiting-dj", "blocked", "paused", "unconfirmed"]
TASK_STATUS = ["backlog", "ready", "in-progress", "in-review", "blocked", "complete", "released", "paused", "deferred", "rejected"]
PRIORITIES = ["P0", "P1", "P2", "P3", "P4"]
EFFORTS = ["XS", "S", "M", "L", "XL"]
ID_RE = {"tasks": r"^SLATE-\d{3,}$", "decisions": r"^DEC-\d{3,}$", "ideas": r"^IDEA-\d{3,}$", "activity": r"^ACT-\d{3,}$"}


def now():
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def load():
    st = {}
    for f in FILES:
        with open(os.path.join(STATE, f + ".json"), encoding="utf-8") as fh:
            st[f] = json.load(fh)
    mt = max(os.path.getmtime(os.path.join(STATE, f + ".json")) for f in FILES)
    st["meta"] = {"syncedAt": datetime.datetime.fromtimestamp(mt, datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
                  "source": "docs/slate-hq/state"}
    return st


def save(st, names):
    for f in names:
        path = os.path.join(STATE, f + ".json")
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(st[f], fh, indent=2, ensure_ascii=False)
            fh.write("\n")
        os.replace(tmp, path)


def check(st):
    """Return a list of problems (empty = fine)."""
    p = []
    s = st["settings"]
    if s.get("mode") not in MODES:
        p.append("settings.mode must be one of " + ", ".join(MODES))
    for m in MODES:
        if m not in s.get("modes", {}):
            p.append("settings.modes is missing " + m)
    if any(s.get("automation", {}).values()):
        p.append("settings.automation: something is switched on; HQ automation must stay off unless DJ asked")
    for k, rx in ID_RE.items():
        seen = set()
        for it in st[k][LIST_KEY[k]]:
            i = it.get("id", "")
            if not re.match(rx, i):
                p.append("%s: bad id %r" % (k, i))
            if i in seen:
                p.append("%s: duplicate id %s" % (k, i))
            seen.add(i)
    emp_ids = {e["id"] for e in st["employees"]["employees"]}
    for e in st["employees"]["employees"]:
        if e.get("status") not in EMP_STATUS:
            p.append("employee %s: bad status %r" % (e.get("id"), e.get("status")))
        if e.get("currentTask") and e["currentTask"] not in {t["id"] for t in st["tasks"]["tasks"]}:
            p.append("employee %s: currentTask %s doesn't exist" % (e["id"], e["currentTask"]))
    for t in st["tasks"]["tasks"]:
        if t.get("status") not in TASK_STATUS:
            p.append("%s: bad status %r" % (t["id"], t.get("status")))
        if t.get("priority") not in PRIORITIES:
            p.append("%s: bad priority %r" % (t["id"], t.get("priority")))
        if t.get("effort") not in EFFORTS:
            p.append("%s: bad effort %r" % (t["id"], t.get("effort")))
        if t.get("owner") and t["owner"] not in emp_ids:
            p.append("%s: unknown owner %r" % (t["id"], t["owner"]))
        if not t.get("source"):
            p.append("%s: no source (every task says where it came from)" % t["id"])
        if t.get("status") == "blocked" and not t.get("blocker"):
            p.append("%s: blocked without a blocker" % t["id"])
    working = [e["id"] for e in st["employees"]["employees"] if e.get("status") == "working"]
    limit = s.get("modes", {}).get(s.get("mode"), {}).get("maxWorkers", 0)
    if len(working) > max(limit, 0) and s.get("mode") != "standby":
        p.append("%d recorded as working but %s mode allows %d" % (len(working), s.get("mode"), limit))
    # next ids must be past the highest used
    for k, key in (("tasks", "task"), ("decisions", "decision"), ("ideas", "idea"), ("activity", "activity")):
        nums = [int(re.sub(r"\D", "", it["id"]) or 0) for it in st[k][LIST_KEY[k]]]
        if nums and s.get("nextIds", {}).get(key, 0) <= max(nums):
            p.append("settings.nextIds.%s must be above %d" % (key, max(nums)))
    return p


def next_id(st, key, prefix):
    n = st["settings"]["nextIds"][key]
    st["settings"]["nextIds"][key] = n + 1
    return "%s-%03d" % (prefix, n)


def log(st, who, typ, text, related=None):
    st["activity"]["activity"].insert(0, {"id": next_id(st, "activity", "ACT"), "at": now(), "who": who, "type": typ, "text": text, "related": related or []})


def find(lst, i):
    for it in lst:
        if it.get("id") == i:
            return it
    raise ValueError("no item " + str(i))


def apply(st, a):
    """Apply one dashboard action. Returns the names of files changed. Every action is recorded as DJ's."""
    t = a.get("type")
    ts = now()
    if t == "mode.set":
        m = a.get("mode")
        if m not in MODES:
            raise ValueError("unknown mode")
        old = st["settings"]["mode"]
        st["settings"]["mode"] = m
        log(st, "dj", "mode", "Mode changed from %s to %s on Mission Control." % (old, m))
        changed = ["settings", "activity"]
    elif t == "focus.set":
        title = str(a.get("title", "")).strip()[:120]
        if not title:
            raise ValueError("focus needs a title")
        objs = [str(o).strip()[:200] for o in (a.get("objectives") or []) if str(o).strip()][:6]
        f = st["settings"].get("focus") or {}
        if f.get("title"):
            st["settings"].setdefault("previousFocus", []).append({"title": f["title"], "endedAt": ts, "tasks": f.get("tasks", []),
                                                                  "note": "Replaced on Mission Control; its tasks are kept."})
        st["settings"]["focus"] = {"title": title, "initiative": None, "objectives": objs, "tasks": [], "setAt": ts, "recommendedNext": None}
        log(st, "dj", "focus", "Focus set to: %s." % title)
        changed = ["settings", "activity"]
    elif t == "task.status":
        if a.get("status") != "paused":
            raise ValueError("the dashboard can only pause a task; start work from a Claude chat")
        tk = find(st["tasks"]["tasks"], a.get("id"))
        if tk["status"] != "in-progress":
            raise ValueError("only an in-progress task can be paused")
        tk["status"], tk["updatedAt"] = "paused", ts
        for e in st["employees"]["employees"]:
            if e.get("currentTask") == tk["id"]:
                e["status"] = "paused"
        log(st, "dj", "assignment", "%s paused on Mission Control. Any Claude still running it must be stopped in Claude." % tk["id"], [tk["id"]])
        changed = ["tasks", "employees", "activity"]
    elif t == "task.assign":
        tk = find(st["tasks"]["tasks"], a.get("id"))
        owner = a.get("owner")
        find(st["employees"]["employees"], owner)
        tk["owner"], tk["updatedAt"] = owner, ts
        log(st, "dj", "assignment", "%s assigned to %s." % (tk["id"], owner.capitalize()), [tk["id"]])
        changed = ["tasks", "activity"]
    elif t in ("idea.approve", "idea.reject", "idea.defer"):
        it = find(st["ideas"]["ideas"], a.get("id"))
        verb = t.split(".")[1]
        it["status"] = {"approve": "approved", "reject": "rejected", "defer": "deferred"}[verb]
        it["decidedAt"] = ts
        changed = ["ideas", "activity", "settings"]
        if verb == "approve":
            tid = next_id(st, "task", "SLATE")
            st["tasks"]["tasks"].append({"id": tid, "title": it["title"], "description": it.get("userValue", ""), "owner": it.get("from") if it.get("from") in {e["id"] for e in st["employees"]["employees"]} else "alex",
                                         "status": "ready", "priority": "P2", "effort": it.get("effort") if it.get("effort") in EFFORTS else "M", "initiative": None,
                                         "approval": "approved", "needsIphoneBuild": False, "blocker": None, "nextAction": "DJ starts it when he wants it built.",
                                         "completionEvidence": None, "source": it["id"] + " approved on Mission Control", "verify": False, "updatedAt": ts})
            it.setdefault("related", []).append(tid)
            changed.append("tasks")
            log(st, "dj", "decision", "Approved %s (%s). Now %s in Ready; not started." % (it["id"], it["title"], tid), [it["id"], tid])
        else:
            log(st, "dj", "decision", "%s %s (%s)." % ("Rejected" if verb == "reject" else "Deferred", it["id"], it["title"]), [it["id"]])
    elif t in ("decision.approve", "decision.reject", "decision.defer"):
        d = find(st["decisions"]["decisions"], a.get("id"))
        verb = t.split(".")[1]
        if verb == "defer":
            d["status"] = "deferred"
            d["decision"] = "Deferred by DJ."
        else:
            d["status"] = "decided"
            d["decision"] = ("Yes: " + d["recommendation"]) if verb == "approve" and d.get("recommendation") else ("Yes." if verb == "approve" else "No.")
        d["decidedAt"] = ts
        log(st, "dj", "decision", "%s: %s" % (d["title"], d["decision"]), [d["id"]] + d.get("related", []))
        changed = ["decisions", "activity", "settings"]
    else:
        raise ValueError("unknown action")
    st["settings"]["updatedAt"] = ts
    if "settings" not in changed:
        changed.append("settings")
    return changed


def font_css():
    try:
        with open(FONT_CSS, encoding="utf-8") as fh:
            css = fh.read()
        m = re.search(r"@font-face\s*\{[^}]*\}", css)
        return m.group(0) if m else ""
    except OSError:
        return ""


def page(token=None, state=None):
    with open(PAGE, encoding="utf-8") as fh:
        html = fh.read()
    html = html.replace("/*HQ_FONT*/", font_css(), 1)
    html = html.replace("/*HQ_TOKEN*/", token or "", 1)
    if state is not None:
        blob = json.dumps(state, ensure_ascii=False).replace("</", "<\\/")
        html = html.replace("<script>\n(function () {", "<script>window.__HQ_STATE__ = " + blob + ";</script>\n<script>\n(function () {", 1)
    return html


class Handler(BaseHTTPRequestHandler):
    token = ""
    port = 8787

    def log_message(self, fmt, *args):
        sys.stderr.write("  " + (fmt % args) + "\n")

    def _ok_host(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        return host in ("127.0.0.1", "localhost")

    def _send(self, code, body, ctype="application/json"):
        data = body.encode("utf-8") if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if not self._ok_host():
            return self._send(403, '{"error":"localhost only"}')
        path = self.path.split("?")[0]
        if path in ("/", "/index.html"):
            return self._send(200, page(self.token), "text/html")
        if path == "/api/state":
            return self._send(200, json.dumps(load(), ensure_ascii=False))
        self._send(404, '{"error":"not found"}')

    def do_POST(self):
        if not self._ok_host() or self.path != "/api/action":
            return self._send(403, '{"error":"no"}')
        if not secrets.compare_digest(self.headers.get("X-HQ-Token", ""), self.token):
            return self._send(403, '{"error":"bad token: reload the page"}')
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if n > 20000:
                raise ValueError("too big")
            action = json.loads(self.rfile.read(n) or b"{}")
            st = load()
            work = copy.deepcopy(st)
            changed = apply(work, action)
            problems = check(work)
            if problems:
                raise ValueError("would break state: " + "; ".join(problems[:3]))
            save(work, sorted(set(changed)))
            self._send(200, json.dumps({"ok": True, "state": load()}, ensure_ascii=False))
        except (ValueError, KeyError, json.JSONDecodeError) as e:
            self._send(400, json.dumps({"error": str(e)}))


def main():
    ap = argparse.ArgumentParser(description="Slate HQ Mission Control")
    ap.add_argument("--port", type=int, default=8787)
    ap.add_argument("--bundle", metavar="OUT.html")
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    try:
        st = load()
    except (OSError, json.JSONDecodeError) as e:
        print("Slate HQ state can't be read: %s" % e)
        sys.exit(1)
    if args.check:
        probs = check(st)
        for p in probs:
            print("  problem: " + p)
        print("Slate HQ state: %s" % ("ok" if not probs else "%d problem(s)" % len(probs)))
        sys.exit(1 if probs else 0)
    if args.bundle:
        with open(args.bundle, "w", encoding="utf-8") as fh:
            fh.write(page(None, st))
        print("Wrote a read-only Mission Control snapshot to %s (%d KB)." % (args.bundle, os.path.getsize(args.bundle) // 1024))
        return
    Handler.token = secrets.token_urlsafe(24)
    Handler.port = args.port
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print("Slate HQ Mission Control: http://127.0.0.1:%d   (this computer only; Ctrl+C to stop)" % args.port)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
