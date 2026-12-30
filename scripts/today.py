#!/usr/bin/env python3
"""The "today" cards on Explore (Web 4.21.0): newsdeep/today-<day>, made once a morning from 4 AM Central by scripts/tick.py.

DJ, Dec 30, 2026: "the explore page should include stuff about today specifically. Birthdays, this day in history, etc."
The page (src/app/205-today.js) draws whatever cards are here, so a new kind of card needs no page code.
Free data only (ESPN, NHL.com, MLB), nothing written by AI. scripts/history.json is the checked list for older history.
Print a day without saving it:  python3 scripts/today.py [2026-12-30]
"""
import collections, concurrent.futures as cf, datetime, json, os, re, sys, unicodedata, urllib.request
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
CT = ZoneInfo("America/Chicago"); ET = ZoneInfo("America/New_York"); UTC = datetime.timezone.utc
SITE = "https://site.api.espn.com/apis/site/v2/sports/"
WEB = "https://site.web.api.espn.com/apis/common/v3/sports/"
NHL = "https://api-web.nhle.com/v1/"
SP = {"nba": "basketball/nba", "nfl": "football/nfl", "nhl": "hockey/nhl", "epl": "soccer/eng.1", "mlb": "baseball/mlb", "ncaaf": "football/college-football", "ncaam": "basketball/mens-college-basketball"}
MONTHS = "January February March April May June July August September October November December".split()


def get(url):
    for _ in range(2):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "slate-tick"}), timeout=20))
        except Exception: pass
    return {}


def plain(s): return re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower())
def num(v):
    try: return float(str(v).replace(",", ""))
    except Exception: return 0.0
def ct_day(iso): return datetime.datetime.fromisoformat(str(iso).replace("Z", "+00:00")).astimezone(CT).date().isoformat()
def nick(t): return t.get("name") or t.get("shortDisplayName") or t.get("displayName") or ""


def board(lg, day):
    """One Central day's games in a league: [(event, competition)]."""
    q = {"ncaaf": "&groups=80", "ncaam": "&groups=50"}.get(lg, "")
    out = []
    for e in get(SITE + SP[lg] + "/scoreboard?limit=400&dates=" + day.replace("-", "") + q).get("events") or []:
        c = (e.get("competitions") or [{}])[0]
        try:
            if ct_day(e["date"]) == day and len(c.get("competitors") or []) == 2: out.append((e, c))
        except Exception: pass
    return out


def rosters():
    """Every NBA, NFL, NHL and Premier League player ESPN lists, and MLB's from MLB: name, birth date, number, photo, status."""
    teams = []
    for lg in ("nba", "nfl", "nhl", "epl"):
        try: teams += [(lg, x["team"]) for x in get(SITE + SP[lg] + "/teams?limit=60")["sports"][0]["leagues"][0]["teams"]]
        except Exception: print("today: no teams for", lg)
    def one(t):
        lg, tm = t; out = []
        for a in get(SITE + SP[lg] + "/teams/%s/roster" % tm["id"]).get("athletes") or []:
            for p in (a["items"] if "items" in a else [a]):
                pos = p.get("position") or {}
                out.append({"lg": lg, "id": str(p.get("id")), "n": p.get("displayName") or "", "t": tm.get("displayName"), "nick": nick(tm), "tid": str(tm["id"]), "dob": str(p.get("dateOfBirth") or "")[:10],
                            "no": str(p.get("jersey") or ""), "pos": pos.get("abbreviation") or "", "posn": str(pos.get("displayName") or pos.get("name") or "").lower(), "exp": int(num((p.get("experience") or {}).get("years"))),
                            "f": lg + "/" + str(p["id"]) if (p.get("headshot") or {}).get("href") else "",
                            "out": any(re.match(r"out|injured reserve|suspen|ir\b", str(i.get("status") or ""), re.I) for i in p.get("injuries") or [])})
        return out
    ps = []
    with cf.ThreadPoolExecutor(10) as ex:
        for o in ex.map(one, teams): ps += o
    yr = datetime.datetime.now(CT).year
    names = {t["id"]: t for t in get("https://statsapi.mlb.com/api/v1/teams?sportId=1").get("teams") or []}
    for p in get("https://statsapi.mlb.com/api/v1/sports/1/players?season=%d" % yr).get("people") or []:
        t = names.get((p.get("currentTeam") or {}).get("id"))
        if t: ps.append({"lg": "mlb", "id": "", "n": p["fullName"], "t": t["name"], "nick": t["teamName"], "tid": "", "dob": p.get("birthDate") or "", "no": str(p.get("primaryNumber") or ""),
                         "pos": p["primaryPosition"]["abbreviation"], "posn": p["primaryPosition"]["name"].lower(), "exp": max(0, yr - int(str(p.get("mlbDebutDate") or yr)[:4])), "f": "", "out": False})
    return [p for p in ps if p["n"]]


def career(p):
    """ESPN's own career numbers for an NBA player: totals, and this season's averages."""
    out = {}
    for c in get(WEB + "basketball/nba/athletes/%s/stats" % p["id"]).get("categories") or []:
        if c.get("name") in ("totals", "averages") and c.get("totals"):
            out[c["name"]] = dict(zip(c.get("names") or [], c["totals"]))
            if c["name"] == "averages" and c.get("statistics"): out["now"] = dict(zip(c["names"], c["statistics"][-1].get("stats") or []))
    return out


def weight(p):
    """How well known a player is, roughly, from numbers a source gives (only used to put the list in order)."""
    if p["lg"] == "nba":
        c = career(p); return num((c.get("averages") or {}).get("avgPoints")) * 2 + num((c.get("totals") or {}).get("points")) / 1000
    if p["lg"] == "nfl": return {"QB": 20, "RB": 12, "WR": 12, "TE": 10, "LB": 8, "DE": 9, "CB": 8, "S": 7}.get(p["pos"], 3) + min(p["exp"], 10) * 1.6
    if p["lg"] == "nhl": return (10 if p["pos"] == "G" else 5) + min(p["exp"], 14) * 2
    if p["lg"] == "mlb": return 4 + min(p["exp"], 14) * 1.8
    return 9 + min(p["exp"], 12)


def ranked(ps, top):
    with cf.ThreadPoolExecutor(8) as ex: w = list(ex.map(weight, ps))
    return [p for _, p in sorted(zip(w, ps), key=lambda x: -x[0])][:top]


def games_by_team(day):
    out = {}
    for lg in ("nba", "nfl", "nhl", "epl", "mlb"):
        for e, c in board(lg, day):
            for i, t in enumerate(c["competitors"]):
                o = c["competitors"][1 - i]["team"]
                out[(lg, t["team"].get("displayName"))] = {"at": e["date"], "v": ("vs. " if t["homeAway"] == "home" else "at ") + ("" if lg == "epl" else "the ") + nick(o), "opp": nick(o), "ev": e["id"], "tid": str(t["team"]["id"])}
    return out


def pos_name(p):
    s = p["posn"]
    return s if s and s not in ("not available", "unknown") else "player"


def today_line(o, p, games):
    g = games.get((p["lg"], p["t"]))
    if g and not p["out"]: o["at"] = g["at"]; o["v"] = g["v"]
    return o


def birthday_best(p, day):
    """The most points an NBA player has scored on his birthday, from ESPN's game logs."""
    if p["lg"] != "nba" or p["exp"] < 2: return ""
    y, md = int(day[:4]), day[5:]; first = int(p["dob"][:4]) + 18
    def one(s):
        d = get(WEB + "basketball/nba/athletes/%s/gamelog?season=%d" % (p["id"], s)); L = d.get("labels") or []
        ids = {i: ct_day(e["gameDate"]) for i, e in (d.get("events") or {}).items() if e.get("gameDate") and ct_day(e["gameDate"])[5:] == md and ct_day(e["gameDate"]) < day}
        return [(int(num(x["stats"][L.index("PTS")])), ids[x["eventId"]][:4]) for st in d.get("seasonTypes") or [] for c in st.get("categories") or [] for x in c.get("events") or [] if x.get("eventId") in ids and "PTS" in L and len(x.get("stats") or []) == len(L)]
    with cf.ThreadPoolExecutor(6) as ex: r = [x for o in ex.map(one, range(first, y + 2)) for x in o]
    return " His birthday best is %d points, in %s." % max(r) if r and max(r)[0] >= 20 else ""


def born(day, ps, hist, games):
    y, md = int(day[:4]), day[5:]; out = []
    for b in (hist.get("born") or {}).get(md) or []:
        out.append({"w": b.get("w", 60), "o": {"lg": b["lg"], "t": b.get("t", ""), "f": b.get("f", ""), "h": b["n"], "p": b["p"] + ".", "n": str(y - b["y"])}})
    known = {plain(x["o"]["h"]) for x in out}
    act = ranked([p for p in ps if p["dob"][5:] == md and y - int(p["dob"][:4]) >= 18 and plain(p["n"]) not in known], 11)
    for i, p in enumerate(act):
        text = "%s %s%s." % (p["nick"], pos_name(p), ", out injured" if p["out"] else "")
        w = weight(p) if i < 3 else 0
        if not i: text += birthday_best(p, day)
        out.append({"w": 80 if w > 50 else 40 - i, "o": today_line({"lg": p["lg"], "t": p["t"], "f": p["f"], "h": p["n"], "p": text, "n": str(y - int(p["dob"][:4]))}, p, games)})
    out = [x["o"] for x in sorted(out, key=lambda x: -x["w"])][:12]
    for o in out: o["u"] = "years"; o["lh"] = "%s turns %s" % (o["h"], o["n"])
    if not out: return None
    return {"k": "born", "kind": "Born today", "items": out}


def on_this_day(day, hist):
    it = [{"lg": e["lg"], "t": e["t"], "y": str(e["y"]), "h": e["h"], "p": e["p"]} for e in (hist.get("on") or {}).get(day[5:]) or [] if e["y"] < int(day[:4])]
    return {"k": "hist", "kind": "On this day", "items": it} if it else None


# ---- who can reach a round career number today (NBA from ESPN's career totals, NHL from NHL.com's)
NBA_M = (("points", "avgPoints", "PTS", "point", 1000, 1.0), ("totalRebounds", "avgRebounds", "REB", "rebound", 1000, 1.5), ("assists", "avgAssists", "AST", "assist", 1000, 2.0))
NHL_M = (("points", "point", 100, 2, .02), ("goals", "goal", 50, 1, .045), ("assists", "assist", 100, 2, .022))


def miles(day, ps, games):
    found = []
    def nba(p):
        c = career(p); tot, now = c.get("totals") or {}, c.get("now") or {}; out = []
        for k, avg, lab, word, step, per in NBA_M:
            v, a = int(num(tot.get(k))), num(now.get(avg)); left = step - v % step
            if v > 400 and a >= 2 and num(now.get("gamesPlayed")) >= 3 and left <= a * 1.3: out.append((per * (v + left) / 1000, p, word, v + left, left, lab, games[("nba", p["t"])]["ev"]))
        return out
    on = [p for p in ps if p["lg"] == "nba" and ("nba", p["t"]) in games and not p["out"]]
    with cf.ThreadPoolExecutor(10) as ex:
        for o in ex.map(nba, on): found += o
    sched = next((d for d in get(NHL + "schedule/" + day).get("gameWeek") or [] if d.get("date") == day), {}).get("games") or []
    espn = {plain(p["n"]): p for p in ps if p["lg"] == "nhl"}; people = []
    for g in sched:
        if g.get("gameType") != 2: continue
        for side in ("awayTeam", "homeTeam"):
            r = get(NHL + "roster/%s/current" % g[side]["abbrev"])
            people += [(g["id"], p) for k in ("forwards", "defensemen") for p in r.get(k) or []]
    def nhl(x):
        gid, r = x; p = espn.get(plain(r["firstName"]["default"] + r["lastName"]["default"])); out = []
        if not p or p["out"] or ("nhl", p["t"]) not in games: return out
        d = get(NHL + "player/%s/landing" % r["id"]); tot = (d.get("careerTotals") or {}).get("regularSeason") or {}
        now = (((d.get("featuredStats") or {}).get("regularSeason") or {}).get("subSeason")) or {}; gp = now.get("gamesPlayed") or 0
        for k, word, step, near, per in NHL_M:
            v = int(tot.get(k) or 0); left = step - v % step
            # close enough that he could do it in one game: his own pace this season has to make it plausible
            if v >= 100 and gp >= 5 and left <= near and (now.get(k) or 0) / gp >= (.2 if left == 1 else .45): out.append((per * (v + left), dict(p, nid=r["id"]), word, v + left, left, k, str(gid)))
        return out
    with cf.ThreadPoolExecutor(10) as ex:
        for o in ex.map(nhl, people): found += o
    items = []
    for w, p, word, target, left, lab, ev in sorted(found, key=lambda x: -x[0])[:5]:
        g = games[(p["lg"], p["t"])]; words = word + ("" if left == 1 else "s")
        items.append({"lg": p["lg"], "t": p["t"], "f": p["f"], "h": p["n"], "p": "Next up: %s career %ss." % (format(target, ","), word), "lh": "%s is %d %s from %s" % (p["n"], left, words, format(target, ",")),
                      "n": str(left), "u": words + " away", "at": g["at"], "v": g["v"], "w": {"ev": ev, "id": str(p.get("nid") or p["id"]), "k": lab, "need": left, "to": target, "word": word, "opp": g["opp"]}})
    return {"k": "miles", "kind": "Milestone watch", "items": items} if items else None


def settle(doc, now):
    """After a game: a milestone reached says so, one that wasn't comes off the card. True when the card changed."""
    card = next((c for c in doc.get("cards") or [] if c.get("k") == "miles"), None); changed = False
    if not card: return False
    for o in list(card["items"]):
        w = o.get("w")
        if not w or datetime.datetime.fromisoformat(o["at"].replace("Z", "+00:00")) > now: continue
        got, over = None, False
        if o["lg"] == "nba":
            d = get(SITE + "basketball/nba/summary?event=" + w["ev"]); over = bool((((d.get("header") or {}).get("competitions") or [{}])[0].get("status") or {}).get("type", {}).get("completed"))
            for tm in (d.get("boxscore") or {}).get("players") or []:
                for s in tm.get("statistics") or []:
                    for a in s.get("athletes") or []:
                        if str(a["athlete"]["id"]) == w["id"] and a.get("stats") and w["k"] in s["labels"]: got = int(num(a["stats"][s["labels"].index(w["k"])]))
        else:
            d = get(NHL + "gamecenter/%s/boxscore" % w["ev"]); over = d.get("gameState") in ("OFF", "FINAL")
            for side in ("awayTeam", "homeTeam"):
                for k in ("forwards", "defense"):
                    for a in ((d.get("playerByGameStats") or {}).get(side) or {}).get(k) or []:
                        if str(a["playerId"]) == w["id"]: got = int(a.get(w["k"]) or 0)
        if got is not None and got >= w["need"]:
            o["lh"] = "%s reaches %s career %ss" % (o["h"], format(w["to"], ","), w["word"]); o["p"] = "He got there today against the %s." % w["opp"]
            o["n"] = format(w["to"], ","); o["u"] = w["word"] + "s"
            for k in ("w", "at", "v"): o.pop(k, None)
            changed = True
        elif over: card["items"].remove(o); changed = True
    if not card["items"]: doc["cards"].remove(card)
    return changed


def year_ago(day):
    d = datetime.date.fromisoformat(day)
    try: was = d.replace(year=d.year - 1).isoformat()
    except ValueError: return None
    all_, per = [], collections.Counter()
    for lg in ("nfl", "ncaaf", "nba", "nhl", "ncaam", "epl", "mlb"):
        for e, c in board(lg, was):
            st = (c.get("status") or {}).get("type") or {}; line = next((h.get("shortLinkText") or "" for h in c.get("headlines") or []), "").strip()
            if not st.get("completed") or not line or len(line) > 130: continue
            a, b = sorted(c["competitors"], key=lambda t: -num(t.get("score"))); m = num(a["score"]) - num(b["score"])
            rk = [t for t in (a, b) if 0 < ((t.get("curatedRank") or {}).get("current") or 99) <= 25]
            w = {"nfl": 6, "ncaaf": 4, "nba": 4, "nhl": 2.5, "ncaam": 1, "epl": 3, "mlb": 3}[lg] + 1.5 * len(rk) + (3 if re.search("OT|SO", st.get("detail") or "") else 0) + (1.5 if m <= {"nfl": 7, "ncaaf": 7, "nba": 5, "ncaam": 5}.get(lg, 1) else 0) + (3 if (e.get("season") or {}).get("type") == 3 else 0)
            all_.append((w, lg, a, b, line))
    items = []
    for w, lg, a, b, line in sorted(all_, key=lambda x: -x[0]):
        if per[lg] >= 2 or len(items) >= 5: continue
        per[lg] += 1; short = (lambda t: t["team"].get("location") or nick(t["team"])) if lg.startswith("ncaa") else lambda t: nick(t["team"])
        items.append({"lg": lg, "t": a["team"].get("displayName"), "h": "%s %s, %s %s" % (short(a), a["score"], short(b), b["score"]), "p": line.rstrip(".") + "."})
    return {"k": "year", "kind": "One year ago", "items": items} if items else None


def number(day, ps, games):
    d = int(day[8:]); wear = [p for p in ps if p["no"] == str(d) and p["f"]]
    # the best known in each league first; weight() asks ESPN once per NBA player
    top = ranked(wear, 7); items = [today_line({"lg": p["lg"], "t": p["t"], "f": p["f"], "h": p["n"], "p": "%s %s%s." % (p["nick"], pos_name(p), ", out injured" if p["out"] else "")}, p, games) for p in top]
    suf = "th" if 11 <= d <= 13 else {1: "st", 2: "nd", 3: "rd"}.get(d % 10, "th")
    for o in items: o["lh"] = "%s wears No. %d" % (o["h"], d)
    return {"k": "num", "kind": "No. %d on the %d%s" % (d, d, suf), "items": items} if len(items) > 2 else None


def build(day):
    hist = json.load(open(os.path.join(HERE, "history.json"), encoding="utf-8")); ps, games = rosters(), games_by_team(day); cards = []
    for name, fn in (("born", lambda: born(day, ps, hist, games)), ("miles", lambda: miles(day, ps, games)), ("hist", lambda: on_this_day(day, hist)), ("year", lambda: year_ago(day)), ("num", lambda: number(day, ps, games))):
        try:
            c = fn()
            if c: cards.append(c)
        except Exception as e: print("today:", name, "left out:", repr(e))
    return {"date": day, "cards": cards}


def run(now, sb_get, sb_fields, sb_put, iso):
    ct = now.astimezone(CT); day = ct.date().isoformat(); path = "newsdeep/today-" + day
    prev = "newsdeep/today-" + (ct.date() - datetime.timedelta(days=1)).isoformat()
    have = sb_fields([path], ["date"])
    if path not in have:
        if ct.hour >= 4:
            doc = build(day)
            if doc["cards"]: settle(doc, now); sb_put(path, dict(doc, at=iso(now)))
        if ct.hour >= 4: return
    # milestones of games under way: read the card only from the afternoon on, until everyone on it is settled
    p = prev if ct.hour < 4 else path
    if 4 <= ct.hour < 11: return
    doc = sb_get([p]).get(p)
    if doc and any(o.get("w") for c in doc.get("cards") or [] for o in c.get("items") or []) and settle(doc, now): sb_put(p, dict(doc, at=iso(now)))


if __name__ == "__main__":
    day = sys.argv[1] if len(sys.argv) > 1 else datetime.datetime.now(CT).date().isoformat()
    print(json.dumps(build(day), indent=1, ensure_ascii=False))
