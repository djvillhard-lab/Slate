"""Every club's season numbers for soccer league ranks on team pages (Web 3.288.0, Dec 20, 2026).

DJ chose "Yes, add them" for ranks on the other soccer stats (shots, xG, possession...). ESPN's core API has each
club's season numbers but refuses Cloudflare's servers (403), so Slate's server can't read them; GitHub can. tick.py runs
this every 10 minutes and it works once an hour: for each league, the clubs in ESPN's league table, then each club's
core API stats (about 130 requests in all, 8 at a time). Only the numbers the Team stats tiles show are kept, in
tranks/soccer = {at, leagues: {lg: {clubId: {"category.name": value}}}}. worker/tranks.js ranks them for /api/tranks.

    python3 scripts/soctranks.py        print what it finds (writes nothing); "players" prints the Stats page's player leaders
"""
import datetime, json, re, urllib.request, concurrent.futures as cf

LEAGUES = {"epl": "eng.1", "mls": "usa.1", "laliga": "esp.1", "seriea": "ita.1", "bundesliga": "ger.1", "ligue1": "fra.1"}
# the soccer tiles in src/app/131-team-stats.js (lower case); goals for, against and difference come from the table itself
KEEP = ["offensive.totalgoals", "goalkeeping.goalsconceded", "general.goaldifference", "offensive.totalshots", "offensive.shotsontarget",
        "goalkeeping.cleansheet", "offensive.avggoals", "offensive.avgexpectedgoals", "goalkeeping.avggoalsconceded",
        "goalkeeping.avgexpectedgoalsconceded", "offensive.possessionpct", "offensive.woncorners", "general.woncorners"]
EVERY = 3600   # seconds between refreshes

def _get(url):
    for _ in range(2):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "slate-tick"}), timeout=20))
        except Exception: pass
    return None

def league(slug):
    st = _get(f"https://site.api.espn.com/apis/v2/sports/soccer/{slug}/standings")
    if not st: return None
    ids, s0 = [], ((st.get("children") or [{}])[0].get("standings") or {})
    def walk(n):
        for c in n.get("children") or []: walk(c)
        for e in (n.get("standings") or {}).get("entries") or []:
            i = str((e.get("team") or {}).get("id") or "")
            if i and i not in ids: ids.append(i)
    walk(st)
    year, typ = s0.get("season"), s0.get("seasonType") or 1
    if not year or not ids: return None
    def club(i):
        d = _get(f"https://sports.core.api.espn.com/v2/sports/soccer/leagues/{slug}/seasons/{year}/types/{typ}/teams/{i}/statistics")
        if not d: return i, None
        m = {}
        for c in (d.get("splits") or {}).get("categories") or []:
            for x in c.get("stats") or []:
                k = (str(c.get("name") or "") + "." + str(x.get("name") or "")).lower()
                if k in KEEP and isinstance(x.get("value"), (int, float)) and k not in m: m[k] = x["value"]
        return i, m or None
    with cf.ThreadPoolExecutor(8) as ex: got = dict(ex.map(club, ids))
    out = {i: m for i, m in got.items() if m}
    return out if len(out) >= max(4, len(ids) // 2) else None   # most clubs missing: keep the last good copy

# ---- player leaders for the Stats page (worker/lgstats.js): shots, shots on target, saves and yellow cards, top 10 a league.
# Goals and assists come from ESPN's site API, which Slate's server reads itself. ESPN sends ids only here, so each
# player's name is asked for once and then kept in the saved copy. Saved in leaders/soccer =
# {at, leagues: {lg: {cat: [{id, n, s, pos, t, tn, v}]}}}.
PLAYER_CATS = ["totalShots", "shotsOnTarget", "saves", "yellowCards"]

def players(slug, known):
    st = _get(f"https://site.api.espn.com/apis/v2/sports/soccer/{slug}/standings")
    if not st: return None
    s0, clubs = ((st.get("children") or [{}])[0].get("standings") or {}), {}
    def walk(n):
        for c in n.get("children") or []: walk(c)
        for e in (n.get("standings") or {}).get("entries") or []:
            t = e.get("team") or {}; clubs[str(t.get("id") or "")] = (t.get("abbreviation") or "", t.get("displayName") or "")
    walk(st)
    year, typ = s0.get("season"), s0.get("seasonType") or 1
    if not year: return None
    d = _get(f"https://sports.core.api.espn.com/v2/sports/soccer/leagues/{slug}/seasons/{year}/types/{typ}/leaders?limit=10")
    if not d: return None
    rid = lambda x, k: (re.search(k + r"/(\d+)", str((x or {}).get("$ref") or "")) or [None, ""])[1]
    cats = {c.get("name"): [(rid(l.get("athlete"), "athletes"), rid(l.get("team"), "teams"), l.get("value")) for l in c.get("leaders") or []]
            for c in d.get("categories") or [] if c.get("name") in PLAYER_CATS}
    def who(i):
        a = _get(f"https://sports.core.api.espn.com/v2/sports/soccer/athletes/{i}")
        return i, a and {"n": a.get("displayName") or "", "s": a.get("shortName") or "", "pos": (a.get("position") or {}).get("abbreviation") or ""}
    new = {i for rows in cats.values() for i, _, _ in rows if i and i not in known}
    with cf.ThreadPoolExecutor(8) as ex: known.update({i: p for i, p in ex.map(who, sorted(new)) if p and p["n"]})
    out = {}
    for k, rows in cats.items():
        # a name that didn't load would leave a hole in the ranking: skip the stat this hour
        if rows and all(i in known and t in clubs and isinstance(v, (int, float)) for i, t, v in rows):
            out[k] = [dict(id=i, t=clubs[t][0], tn=clubs[t][1], v=v, **known[i]) for i, t, v in rows]
    return out or None

def build_players(old):
    known = {r["id"]: {k: r.get(k, "") for k in ("n", "s", "pos")} for cats in old.values() for rows in cats.values() for r in rows}
    return {lg: p for lg, slug in dict(LEAGUES, ucl="uefa.champions").items() for p in [players(slug, known)] if p}

def build():
    return {lg: t for lg, slug in LEAGUES.items() for t in [league(slug)] if t}

def run(now, sb_fields, sb_put, iso):
    old = sb_fields(["tranks/soccer"], ["at"]).get("tranks/soccer") or {}
    try: at = datetime.datetime.fromisoformat(str(old.get("at")).replace("Z", "+00:00"))
    except Exception: at = None
    if at and (now - at).total_seconds() < EVERY - 120: return
    leagues = build()
    if leagues: sb_put("tranks/soccer", {"at": iso(now), "leagues": leagues})
    kept = (sb_fields(["leaders/soccer"], ["leagues"]).get("leaders/soccer") or {}).get("leagues") or {}
    lead = build_players(kept)
    if lead: sb_put("leaders/soccer", {"at": iso(now), "leagues": {**kept, **lead}})
    else: print("soccer ranks: ESPN gave nothing")

if __name__ == "__main__":
    if "players" in __import__("sys").argv: print(json.dumps(build_players({}), ensure_ascii=False)); raise SystemExit
    b = build()
    print({lg: len(t) for lg, t in b.items()}, len(json.dumps(b)), "bytes")
    print(json.dumps({k: v for k, v in list((b.get("epl") or {}).items())[:2]}))
