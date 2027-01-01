"""What a win in its next game clinches for each NFL team, whatever happens anywhere else (DJ's yes, Dec 31, 2026).

tick.py runs clinch_work() in the last weeks of the season and saves live/nfl-clinch:
  {"at", "sig", "teams": {"DET": {"ev": ESPN game id, "vs": "CHI", "rec": "12-3", "win": "division"}}}   win = bye | division | playoffs
The app (nflRace in 100-highlights.js), the morning email and the write-ups (worker/stakes.js) read it.

A clinch is listed only when it is PROVED: the team's win is fixed, every win, loss and tie left that can matter is tried, and the NFL's
tiebreakers put the team in every time. Strength of victory and everything after it (which hang on games not tried) always go against the
team. So a true clinch can be missed, a false one can't be listed. "Win and get help" is not worked out.
Later results only remove possibilities, so a saved line stays true until the team plays.

    python3 scripts/nflclinch.py          print the list from ESPN's results now
"""
import itertools, json, random, sys, time, urllib.request

BASE = "https://site.api.espn.com/apis/"
MAX_GAMES = 11      # 3^11 finishes at most for one question; more open games than that = no claim
BUDGET = 75         # seconds for the whole run; what isn't proved by then isn't claimed

def _get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "slate"}), timeout=20) as r: return json.load(r)

def load(get=_get):
    """(teams {abbr: (conf, div)}, results [(a, b, a's points: 1, .5, 0)], open games [(a, b, id, start)])"""
    st = get(BASE + "v2/sports/football/nfl/standings?level=3"); teams = {}
    for c in st.get("children") or []:
        for d in c.get("children") or []:
            for e in d["standings"]["entries"]: teams[e["team"]["abbreviation"]] = (c["abbreviation"], d["name"])
    year, done, left, seen = None, [], [], set()
    sb = get(BASE + "site/v2/sports/football/nfl/scoreboard"); year = sb["season"]["year"]
    for w in range(1, 19):
        for e in get(BASE + f"site/v2/sports/football/nfl/scoreboard?seasontype=2&week={w}&dates={year}").get("events") or []:
            if e["id"] in seen: continue
            seen.add(e["id"]); x, y = e["competitions"][0]["competitors"]; a, b = x["team"]["abbreviation"], y["team"]["abbreviation"]
            if e["status"]["type"].get("completed"):
                p, q = int(x["score"]), int(y["score"]); done.append((a, b, 1 if p > q else 0 if p < q else .5))
            else: left.append((a, b, e["id"], e["date"]))
    return teams, done, left

class Season:
    """Tiebreak steps, for the teams asked about. Every game of those teams must be in games."""
    def __init__(s, teams, games):
        s.T = teams; s.g = {t: [] for t in teams}
        for a, b, r in games: s.g[a].append((b, r)); s.g[b].append((a, 1 - r))
    def pct(s, t, ok=None):
        r = [x for o, x in s.g[t] if ok is None or ok(o)]
        return sum(r) / len(r) if r else None
    def pts(s, t): return sum(r for _, r in s.g[t])
    def steps(s, grp, div):
        T = s.T
        def keep(v): m = max(v.values()); return [t for t in grp if v[t] > m - 1e-9]
        def h2h():
            if div or len(grp) == 2:
                v = {t: s.pct(t, lambda o: o in grp) for t in grp}
                return grp if None in v.values() else keep(v)
            def all_(t, want): return all((lambda r: r and all(x == want for x in r))([x for o, x in s.g[t] if o == u]) for u in grp if u != t)
            w = [t for t in grp if all_(t, 1)]
            if w: return w
            return [t for t in grp if not all_(t, 0)] or grp
        def common(mn):
            cs = set.intersection(*[{o for o, _ in s.g[t]} for t in grp]) - set(grp)
            if any(sum(o in cs for o, _ in s.g[t]) < mn for t in grp): return grp
            return keep({t: s.pct(t, lambda o: o in cs) or 0 for t in grp})
        yield h2h()
        if div: yield keep({t: s.pct(t, lambda o: T[o][1] == T[t][1]) or 0 for t in grp}); yield common(1)
        yield keep({t: s.pct(t, lambda o: T[o][0] == T[t][0]) or 0 for t in grp})
        if not div: yield common(4)
    def firsts(s, grp, div):
        """every team that could come first out of a tie (more than one when it goes past the steps above)"""
        grp = list(grp)
        if len(grp) == 1: return set(grp)
        for k in s.steps(grp, div):
            if len(k) < len(grp): return s.firsts(k, div)
        return set(grp)

def _orders(s, grp, div):   # every possible order of a tied group
    if not grp: yield (); return
    for f in s.firsts(grp, div):
        for r in _orders(s, [t for t in grp if t != f], div): yield (f,) + r

def holds(s, x, goal, near):
    """does x reach the goal in this finish, whichever way the unknown steps go? near = the teams that can finish level with x or ahead"""
    P = {t: s.pts(t) for t in near}; me = P[x]; T = s.T
    up = [t for t in near if P[t] >= me]                       # everyone else in the conference is behind x
    D = {}
    for t in up: D.setdefault(T[t][1], []).append(t)
    mine = D[T[x][1]]; top = max(P[t] for t in mine)
    wins = top == me and s.firsts([t for t in mine if P[t] == top], True) == {x}
    if goal == "division": return wins
    if goal == "bye":
        if not wins: return False
        champs = []
        for d, ts in D.items():
            if d == T[x][1]: continue
            m = max(P[t] for t in ts)
            if m > me: return False
            champs.append(sorted(s.firsts([t for t in ts if P[t] == m], True)))
        return all(s.firsts([x] + list(c), False) == {x} for c in itertools.product(*champs))
    if wins: return True
    # a playoff spot without the division: every possible order inside each division, then the three wild cards
    per = []
    for d, ts in D.items():
        lv = sorted({P[t] for t in ts}, reverse=True)
        per.append([sum(o, ()) for o in itertools.product(*[list(_orders(s, [t for t in ts if P[t] == v], True)) for v in lv])])
    def wild(rest, spots):       # rest: each division's teams still in line, in order
        if not spots: return False
        heads = [r[0] for r in rest if r]; m = max(P[t] for t in heads); tie = [t for t in heads if P[t] == m]
        for f in s.firsts(tie, False):
            if f == x: continue
            if not wild([r[1:] if r and r[0] == f else r for r in rest], spots - 1): return False
        return True
    for combo in itertools.product(*per):
        if next(o for o in combo if x in o)[0] == x: continue   # won the division in this order
        if not wild([list(o[1:]) for o in combo], 3): return False
    return True

def proves(teams, done, left, x, goal, until):
    """x wins its next game: is the goal sure? None when it can't be settled (too many open games, or out of time)"""
    mineg = sorted([g for g in left if x in g[:2]], key=lambda g: g[3])
    if not mineg: return None
    nx = mineg[0]; done = done + [(nx[0], nx[1], 1 if nx[0] == x else 0)]; left = [g for g in left if g is not nx]
    s0 = Season(teams, done); n = lambda t: sum(t in g[:2] for g in left); low = s0.pts(x)
    near = {t for t in teams if teams[t][0] == teams[x][0] and (goal != "division" or teams[t][1] == teams[x][1]) and s0.pts(t) + n(t) >= low}
    op = [g for g in left if g[0] in near or g[1] in near]
    # a quick look for one finish that says no: most questions end here
    for _ in range(300):
        up = {t: random.random() < .7 for t in near}
        rs = [random.choice((0, 1)) if up.get(a) == up.get(b) else (1 if up.get(a) else 0) for a, b, *_ in op]
        rs = [(0 if g[0] == x else 1) if x in g[:2] else r for g, r in zip(op, rs)]
        if not holds(Season(teams, done + [(g[0], g[1], r) for g, r in zip(op, rs)]), x, goal, near): return False
    if len(op) > MAX_GAMES: return None
    for i, rs in enumerate(itertools.product((0, 1, .5), repeat=len(op))):
        if not i % 200 and time.time() > until: return None
        if not holds(Season(teams, done + [(g[0], g[1], r) for g, r in zip(op, rs)]), x, goal, near): return False
    return True

def clinches(teams, done, left, budget=BUDGET, say=None):
    until, out, s = time.time() + budget, {}, Season(teams, done)
    for x in sorted(teams, key=lambda t: -s.pts(t)):
        for goal in ("bye", "division", "playoffs"):     # the biggest thing a win settles
            t0 = time.time(); r = proves(teams, done, left, x, goal, until)
            if say: say(x, goal, r, round(time.time() - t0, 1))
            if r:
                nx = min((g for g in left if x in g[:2]), key=lambda g: g[3]); rs = [q for _, q in s.g[x]]
                out[x] = {"ev": nx[2], "vs": nx[1] if nx[0] == x else nx[0], "rec": f"{rs.count(1)}-{rs.count(0)}" + (f"-{rs.count(.5)}" if .5 in rs else ""), "win": goal}; break
    return out

def run(now, sb_fields, sb_put, iso):
    """tick.py: in the season's last weeks, work it out again each time a game ends (one small ESPN read when nothing did)"""
    if not (now.month == 12 and now.day >= 8 or now.month == 1 and now.day <= 14): return
    st = _get(BASE + "v2/sports/football/nfl/standings?level=3"); sig = []
    for c in st.get("children") or []:
        for d in c.get("children") or []:
            for e in d["standings"]["entries"]:
                v = {x.get("name"): x.get("value") for x in e["stats"]}; sig.append("%s%d-%d-%d" % (e["team"]["abbreviation"], v.get("wins") or 0, v.get("losses") or 0, v.get("ties") or 0))
    sig = " ".join(sorted(sig)); was = (sb_fields(["live/nfl-clinch"], ["sig"]).get("live/nfl-clinch") or {}).get("sig")
    if len(sig.split()) != 32 or sig == was: return
    teams, done, left = load()
    if len(teams) != 32 or len(done) + len(left) != 272: print("nfl clinch: ESPN's schedule is incomplete, nothing saved"); return
    s = Season(teams, done)   # the results read have to be the same ones the standings count
    if sig != " ".join(sorted("%s%d-%d-%d" % ((t,) + tuple(sum(r == k for _, r in s.g[t]) for k in (1, 0, .5))) for t in teams)): print("nfl clinch: standings and results differ for now, nothing saved"); return
    sb_put("live/nfl-clinch", {"at": iso(now), "sig": sig, "teams": clinches(teams, done, left)})

if __name__ == "__main__":
    t, d, l = load(); print(len(d), "played,", len(l), "left")
    print(json.dumps(clinches(t, d, l, 300, lambda *a: a[2] is not False and print(*a)), indent=0))
