"""Every club's season numbers for soccer league ranks on team pages (Web 3.288.0, Dec 20, 2026).

DJ chose "Yes, add them" for ranks on the other soccer stats (shots, xG, possession...). ESPN's core API has each
club's season numbers but refuses Cloudflare's servers (403), so Slate's server can't read them; GitHub can. tick.py runs
this every 10 minutes and it works once an hour: for each league, the clubs in ESPN's league table, then each club's
core API stats (about 130 requests in all, 8 at a time). Only the numbers the Team stats tiles show are kept, in
tranks/soccer = {at, leagues: {lg: {clubId: {"category.name": value}}}}. worker/tranks.js ranks them for /api/tranks.

    python3 scripts/soctranks.py        print what it finds (writes nothing)
"""
import datetime, json, urllib.request, concurrent.futures as cf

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

def build():
    return {lg: t for lg, slug in LEAGUES.items() for t in [league(slug)] if t}

def run(now, sb_fields, sb_put, iso):
    old = sb_fields(["tranks/soccer"], ["at"]).get("tranks/soccer") or {}
    try: at = datetime.datetime.fromisoformat(str(old.get("at")).replace("Z", "+00:00"))
    except Exception: at = None
    if at and (now - at).total_seconds() < EVERY - 120: return
    leagues = build()
    if leagues: sb_put("tranks/soccer", {"at": iso(now), "leagues": leagues})
    else: print("soccer ranks: ESPN gave nothing")

if __name__ == "__main__":
    b = build()
    print({lg: len(t) for lg, t in b.items()}, len(json.dumps(b)), "bytes")
    print(json.dumps({k: v for k, v in list((b.get("epl") or {}).items())[:2]}))
