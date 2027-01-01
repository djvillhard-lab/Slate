"""Every player's season numbers, for Compare players on the Stats page (Web 4.57.0, Jan 1, 2027).

ESPN's all-players files run 3 to 15 MB a league, too big for a phone or Slate's server to read, so GitHub trims them.
tick.py runs this every 10 minutes; it refreshes the leagues whose copy is old (EVERY hours; once a day out of season) and stops
after BUDGET seconds, leaving the rest for the next run. Saved in compare/<league>, sent on by /api/leaders?lg=&p=all:
  {v, at, season, sec: [{t, u, k, c: [[label, flag]]}], teams: {id: [short, name, color]}, rows: [[id, name, pos, team, games, main, {section: [text]}]]}
Numbers are ESPN's own text. flag: "" more is better, "-" less is better, "." neither. k = the section's headline stat, u its unit;
main = the section that says most about him. Rows come best headline number first (only an order, never shown as a stat).

    python3 scripts/cmpstats.py nba          print what it would save (writes nothing); --sizes prints every league's size
"""
import concurrent.futures as cf, datetime, gzip, json, re, sys, time, urllib.request

V, BUDGET = 1, 40
# a stat: (label, "category.name" in ESPN's file, flag, text after the number)
HOOPS = [("Per game", "PTS", 0, [("Points", "offensive.avgPoints", "", ""), ("Rebounds", "general.avgRebounds", "", ""), ("Assists", "offensive.avgAssists", "", ""), ("Steals", "defensive.avgSteals", "", ""),
            ("Blocks", "defensive.avgBlocks", "", ""), ("Threes made", "offensive.avgThreePointFieldGoalsMade", "", ""), ("Turnovers", "offensive.avgTurnovers", "-", ""), ("Minutes", "general.avgMinutes", ".", "")]),
         ("Shooting", "FG%", 0, [("Field goal %", "offensive.fieldGoalPct", "", "%"), ("3-point %", "offensive.threePointFieldGoalPct", "", "%"), ("Threes tried a game", "offensive.avgThreePointFieldGoalsAttempted", ".", ""),
            ("Free throw %", "offensive.freeThrowPct", "", "%"), ("Free throws tried a game", "offensive.avgFreeThrowsAttempted", ".", "")])]
NFL = [("Passing", "PASS YDS", 0, [("Yards", "passing.passingYards", "", ""), ("Touchdowns", "passing.passingTouchdowns", "", ""), ("Interceptions", "passing.interceptions", "-", ""), ("Completion %", "passing.completionPct", "", "%"),
            ("Yards a pass", "passing.yardsPerPassAttempt", "", ""), ("Passer rating", "passing.QBRating", "", ""), ("QBR", "passing.adjQBR", "", ""), ("Sacks taken", "passing.sacks", "-", "")]),
       ("Rushing", "RUSH YDS", 0, [("Yards", "rushing.rushingYards", "", ""), ("Touchdowns", "rushing.rushingTouchdowns", "", ""), ("Carries", "rushing.rushingAttempts", ".", ""), ("Yards a carry", "rushing.yardsPerRushAttempt", "", ""), ("Fumbles lost", "rushing.rushingFumblesLost", "-", "")]),
       ("Receiving", "REC YDS", 0, [("Yards", "receiving.receivingYards", "", ""), ("Catches", "receiving.receptions", "", ""), ("Touchdowns", "receiving.receivingTouchdowns", "", ""), ("Targets", "receiving.receivingTargets", ".", ""), ("Yards a catch", "receiving.yardsPerReception", "", ""), ("Yards after catch", "receiving.receivingYardsAfterCatch", "", "")]),
       ("Defense", "TKL", 0, [("Tackles", "defensive.totalTackles", "", ""), ("Sacks", "defensive.sacks", "", ""), ("Tackles for loss", "defensive.tacklesForLoss", "", ""), ("Interceptions", "defensiveinterceptions.interceptions", "", ""), ("Passes defended", "defensive.passesDefended", "", ""), ("Forced fumbles", "general.fumblesForced", "", "")]),
       ("Kicking", "FG", 0, [("Field goals", "kicking.fieldGoalsMade", "", ""), ("Field goal %", "kicking.fieldGoalPct", "", "%"), ("Longest", "kicking.longFieldGoalMade", "", ""), ("From 50+", "kicking.fieldGoalsMade50", "", ""), ("Extra point %", "kicking.extraPointPct", "", "%")]),
       ("Punting", "AVG", 0, [("Yards a punt", "punting.grossAvgPuntYards", "", ""), ("Net yards a punt", "punting.netAvgPuntYards", "", ""), ("Inside the 20", "punting.puntsInside20", "", ""), ("Punts", "punting.punts", ".", "")])]
MLB = [("Hitting", "HR", 1, [("Batting average", "batting.avg", "", ""), ("Home runs", "batting.homeRuns", "", ""), ("RBIs", "batting.RBIs", "", ""), ("Runs", "batting.runs", "", ""), ("Hits", "batting.hits", "", ""), ("Doubles", "batting.doubles", "", ""),
            ("Stolen bases", "batting.stolenBases", "", ""), ("On-base %", "batting.onBasePct", "", ""), ("Slugging", "batting.slugAvg", "", ""), ("OPS", "batting.OPS", "", ""), ("Walks", "batting.walks", "", ""), ("Strikeouts", "batting.strikeouts", "-", ""), ("Wins above replacement", "batting.WARBR", "", "")]),
       ("Pitching", "K", 2, [("ERA", "pitching.ERA", "-", ""), ("WHIP", "pitching.WHIP", "-", ""), ("Strikeouts", "pitching.strikeouts", "", ""), ("Strikeouts per nine", "pitching.strikeoutsPerNineInnings", "", ""), ("Wins", "pitching.wins", "", ""), ("Losses", "pitching.losses", "-", ""),
            ("Saves", "pitching.saves", "", ""), ("Innings", "pitching.innings", ".", ""), ("Walks", "pitching.walks", "-", ""), ("Quality starts", "pitching.qualityStarts", "", ""), ("Wins above replacement", "pitching.WARBR", "", "")])]
NHL = [("Skating", "PTS", 0, [("Points", "offensive.points", "", ""), ("Goals", "offensive.goals", "", ""), ("Assists", "offensive.assists", "", ""), ("Plus-minus", "general.plusMinus", "", "+"), ("Shots", "offensive.shotsTotal", "", ""), ("Shooting %", "offensive.shootingPct", "", "%"),
            ("Power play goals", "offensive.powerPlayGoals", "", ""), ("Game winners", "offensive.gameWinningGoals", "", ""), ("Ice time a game", "general.timeOnIcePerGame", ".", ""), ("Penalty minutes", "penalties.penaltyMinutes", "-", "")]),
       ("Goaltending", "W", 0, [("Wins", "general.wins", "", ""), ("Losses", "general.losses", "-", ""), ("Save %", "defensive.savePct", "", ""), ("Goals against average", "defensive.avgGoalsAgainst", "-", ""), ("Shutouts", "defensive.shutouts", "", ""), ("Saves", "defensive.saves", ".", "")])]
# college football: ESPN's all-players file has the names and games but blank stats, so the numbers come from its leaders lists (top 1,000 a stat)
CFB = [("Passing", "PASS YDS", 0, [("Yards", "passingYards", "", ""), ("Touchdowns", "passingTouchdowns", "", "")]), ("Rushing", "RUSH YDS", 0, [("Yards", "rushingYards", "", ""), ("Touchdowns", "rushingTouchdowns", "", "")]),
       ("Receiving", "REC YDS", 0, [("Yards", "receivingYards", "", ""), ("Catches", "receptions", "", ""), ("Touchdowns", "receivingTouchdowns", "", "")]),
       ("Defense", "TKL", 0, [("Tackles", "totalTackles", "", ""), ("Sacks", "sacks", "", ""), ("Interceptions", "interceptions", "", "")])]
SOC = [("Attack", "G", 0, [("Goals", "totalGoals", "", ""), ("Assists", "goalAssists", "", ""), ("Shots", "totalShots", "", ""), ("Shots on target", "shotsOnTarget", "", ""), ("Fouls won", "foulsSuffered", "", "")]),
       ("Discipline", "YC", 0, [("Yellow cards", "yellowCards", "-", ""), ("Red cards", "redCards", "-", ""), ("Fouls", "foulsCommitted", "-", "")]),
       ("Goalkeeping", "SV", 0, [("Saves", "saves", "", ""), ("Goals against", "goalsConceded", "-", "")])]
# league: (ESPN path, sections, what to sort ESPN's file by (one file each), hours between refreshes)
LG = {"nba": ("basketball/nba", HOOPS, ["offensive.avgPoints"], 3), "nfl": ("football/nfl", NFL, ["passing.passingYards"], 3), "nhl": ("hockey/nhl", NHL, ["offensive.points"], 3),
      "ncaam": ("basketball/mens-college-basketball", HOOPS, ["offensive.avgPoints"], 6), "ncaaw": ("basketball/womens-college-basketball", HOOPS, ["offensive.avgPoints"], 6), "ncaaf": ("football/college-football", CFB, [""], 12),
      "mlb": ("baseball/mlb", MLB, ["batting.homeRuns", "pitching.strikeouts"], 3), "wnba": ("basketball/wnba", HOOPS, ["offensive.avgPoints"], 3),
      **{k: ("soccer/" + s, SOC, [], 6) for k, s in {"epl": "eng.1", "ucl": "uefa.champions", "mls": "usa.1", "laliga": "esp.1", "seriea": "ita.1", "bundesliga": "ger.1", "ligue1": "fra.1"}.items()}}
# enough playing time to list a section: {section: (stat, at least, or another stat, at least...)}
ENOUGH = {"nfl": {0: ("passing.passingAttempts", 10), 1: ("rushing.rushingAttempts", 5), 2: ("receiving.receptions", 2), 3: ("defensive.totalTackles", 3), 4: ("kicking.fieldGoalAttempts", 1), 5: ("punting.punts", 5)},
          "mlb": {0: ("batting.atBats", 20), 1: ("pitching.innings", 5)}, "nhl": {1: ("defensive.shotsAgainst", 1)},
          "ncaaf": {0: ("passingYards", 200), 1: ("rushingYards", 150), 2: ("receivingYards", 150), 3: ("totalTackles", 20, "sacks", 3, "interceptions", 2)}}
WEIGHT = {"nfl": [1, .97, .97, .7, .3, .2], "ncaaf": [1, .97, .97, .7], "nhl": [1, .6], "mlb": [1, .97], "soc": [1, 0, .5]}   # the order of the list only

def _get(url):
    for _ in range(2):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "slate-tick"}), timeout=60))
        except Exception: pass
    return None

def num(x):
    try: return float(str(x).replace(",", "").replace("%", "").replace("+", "").replace(":", "."))
    except Exception: return None

def season_text(s, lg):
    m = re.match(r"\d{4}(-\d{2})?", str((s or {}).get("displayName") or ""))
    over = bool(s and s.get("endDate") and str(s["endDate"])[:10] < datetime.date.today().isoformat())
    return (m.group(0) + " season" if m else "This season") + (", final" if over else "") + (", bowl games included" if lg == "ncaaf" else ""), over

def everyone(lg, path, sorts):
    """ESPN's all-players file: [{id, n, pos, tid, v: {"category.name": text}}], its teams and its season."""
    people, teams, season = {}, {}, None
    base = f"https://site.api.espn.com/apis/common/v3/sports/{path}/statistics/byathlete?isqualified=false&seasontype=2&limit=1000" + ("&conference=50" if lg in ("ncaam", "ncaaw") else "")
    for sort in sorts:
        srt, extra, n, pages = (f"&sort={sort}:desc" if sort else ""), "", 1, 1
        while n <= pages:
            d = _get(base + srt + extra + f"&page={n}")
            if d and n == 1 and not d.get("athletes") and not extra:   # a new season with no games yet: last season's
                extra = f"&season={int((d.get('requestedSeason') or {}).get('year') or 0) - 1}"; continue
            if not d or "athletes" not in d: return None
            season, pages = d.get("requestedSeason") or season, (d.get("pagination") or {}).get("pages") or 1
            names = {c["name"]: c.get("names") or [] for c in d.get("categories") or []}
            for p in d["athletes"]:
                a = p.get("athlete") or {}; i = str(a.get("id") or "")
                if not i: continue
                ts = a.get("teams") or []; t = next((x for x in ts if x.get("abbreviation") == a.get("teamShortName")), ts[0] if ts else {})
                tid = str(t.get("id") or a.get("teamId") or "")
                if tid and t: teams[tid] = [t.get("abbreviation") or "", t.get("displayName") or "", t.get("color") or ""]
                v = people.setdefault(i, {"id": i, "n": a.get("displayName") or "", "pos": (a.get("position") or {}).get("abbreviation") or "", "tid": tid, "v": {}})["v"]
                for c in p.get("categories") or []:
                    for k, x in zip(names.get(c.get("name")) or [], c.get("totals") or []):
                        if x not in ("-", "", None): v.setdefault(c["name"] + "." + k, x)
            n += 1
    if any(p["tid"] and p["tid"] not in teams for p in people.values()):   # the NHL's file names no teams, only their ids
        d = _get(f"https://site.api.espn.com/apis/site/v2/sports/{path}/teams?limit=1000") or {}
        for t in ((d.get("sports") or [{}])[0].get("leagues") or [{}])[0].get("teams") or []:
            t = t["team"]; teams.setdefault(str(t["id"]), [t.get("abbreviation") or "", t.get("displayName") or "", t.get("color") or ""])
    return list(people.values()), teams, season

def cfb_numbers(people, season):
    d = _get(f"https://sports.core.api.espn.com/v2/sports/football/leagues/college-football/seasons/{season.get('year')}/types/2/leaders?limit=1000")
    if not d: return None
    by = {p["id"]: p for p in people}; whole = set()
    for p in people: p["v"] = {k: x for k, x in p["v"].items() if k == "general.gamesPlayed"}
    for c in d.get("categories") or []:
        ls = c.get("leaders") or []
        if len(ls) < 1000: whole.add(c["name"])      # the full list: anyone not on it has none
        for l in ls:
            m = re.search(r"athletes/(\d+)", str((l.get("athlete") or {}).get("$ref") or "")); p = m and by.get(m.group(1))
            if p and isinstance(l.get("value"), (int, float)): p["v"][c["name"]] = f"{l['value']:,.1f}".removesuffix(".0")
    for p in people:
        for k in whole: p["v"].setdefault(k, "0")
    return True

def clubs(path, year=""):
    """Soccer has no all-players file: each club's squad page has its players' season numbers."""
    d = _get(f"https://site.api.espn.com/apis/site/v2/sports/{path}/teams?limit=100")
    ids = [str(t["team"]["id"]) for t in (((d or {}).get("sports") or [{}])[0].get("leagues") or [{}])[0].get("teams") or []]
    people, teams, season, missed = {}, {}, None, 0
    with cf.ThreadPoolExecutor(6) as ex: got = list(ex.map(lambda i: _get(f"https://site.api.espn.com/apis/site/v2/sports/{path}/teams/{i}/roster" + (f"?season={year}" if year else "")), ids))
    for i, r in zip(ids, got):
        if not r: missed += 1; continue
        t, season = r.get("team") or {}, season or r.get("season")
        teams[i] = [t.get("abbreviation") or "", t.get("displayName") or "", t.get("color") or ""]
        for a in r.get("athletes") or []:
            v = {s["name"]: s.get("displayValue") for c in (((a.get("statistics") or {}).get("splits") or {}).get("categories") or []) for s in c.get("stats") or []}
            if (num(v.get("appearances")) or 0) > 0: people[str(a["id"])] = {"id": str(a["id"]), "n": a.get("displayName") or "", "pos": (a.get("position") or {}).get("abbreviation") or "", "tid": i, "v": v}
    if not year and not missed and len(people) < 30 and (season or {}).get("year"): return clubs(path, season["year"] - 1)   # a new season with no games yet: last season's
    return None if missed > len(ids) // 10 else (list(people.values()), teams, season)

def league(lg):
    path, secs, sorts, _ = LG[lg]; soc = path.startswith("soccer/")
    got = clubs(path) if soc else everyone(lg, path, sorts)
    if not got or len(got[0]) < 30: return None
    people, teams, season = got
    if lg == "ncaaf" and not cfb_numbers(people, season or {}): return None
    games = lambda v: max([num(v.get(k)) or 0 for k in ("general.gamesPlayed", "general.games", "batting.gamesPlayed", "pitching.gamesPlayed", "appearances")])
    most, rows = max(games(p["v"]) for p in people), []
    for p in people:
        v, s = p["v"], {}; g = games(v)
        if lg in ("ncaam", "ncaaw") and (g < most / 3 or (num(v.get("general.avgMinutes")) or 0) < 8): continue
        for i, (_, _, _, cols) in enumerate(secs):
            need = ENOUGH.get(lg, {}).get(i)
            if need and not any((num(v.get(need[j])) or 0) >= need[j + 1] for j in range(0, len(need), 2)): continue
            if lg == "nhl" and i == 0 and p["pos"] == "G" or soc and (i == 2) != (p["pos"] == "G"): continue
            out = []
            for _, k, _, after in cols:
                x = v.get(k)
                if x is not None: x = str(x); x = x + "%" if after == "%" else "+" + x if after == "+" and (num(x) or 0) > 0 and x[0] != "+" else x
                out.append(x if x is not None else "–")
            if any(x != "–" for x in out): s[i] = out
        if s and g: rows.append((p, int(g), s))
    top = {i: max([num(s[i][secs[i][2]]) or 0 for _, _, s in rows if i in s] or [0]) or 1 for i in range(len(secs))}
    w = WEIGHT.get("soc" if soc else lg) or [1, 0]; out = []
    for p, g, s in rows:
        few = min(1, g / (most * .4)) if secs is HOOPS else 1     # two hot games don't lead the list
        score, main = max(((num(x[secs[i][2]]) or 0) / top[i] * w[i] * few, -i) for i, x in s.items())
        out.append((score, [p["id"], p["n"], p["pos"], p["tid"], g, -main, s]))
    out.sort(key=lambda x: (-x[0], x[1][1])); used = {r[3] for _, r in out}
    text, over = season_text(season, lg)
    return {"v": V, "season": text, "over": over, "sec": [{"t": t, "u": u, "k": k, "c": [[c[0], c[2]] for c in cols]} for t, u, k, cols in secs],
            "teams": {k: t for k, t in teams.items() if k in used}, "rows": [r for _, r in out]}

def run(now, sb_fields, sb_put, iso):
    t0, old = time.time(), sb_fields(["compare/" + k for k in LG], ["at", "v", "over"]); due = []
    for lg in LG:
        o = old.get("compare/" + lg) or {}
        try: age = (now - datetime.datetime.fromisoformat(str(o.get("at")).replace("Z", "+00:00"))).total_seconds() / 3600
        except Exception: age = 1e6
        if o.get("v") != V: age = 1e6
        late = age - (24 if o.get("over") else LG[lg][3])
        if late > -.05: due.append((-late, list(LG).index(lg), lg))
    for _, _, lg in sorted(due):
        if time.time() - t0 > BUDGET: break
        try: d = league(lg)
        except Exception as e: print("compare", lg, "error", e); continue
        if d: sb_put("compare/" + lg, dict(d, at=iso(now)))
        else: print("compare", lg, "ESPN gave nothing, kept the last copy")

if __name__ == "__main__":
    if "--sizes" in sys.argv:
        def one(lg):
            t = time.time(); d = league(lg); b = json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode()
            return f"{lg}: {d and len(d['rows'])} players, {len(b) // 1000} KB, {len(gzip.compress(b)) // 1000} KB sent, {time.time() - t:.0f}s, {d and d['season']}, {d and [(r[1], r[6]) for r in d['rows'][:2]]}"
        with cf.ThreadPoolExecutor(5) as ex:
            for x in ex.map(one, [a for a in sys.argv[1:] if a in LG] or LG): print(x, flush=True)
    else: print(json.dumps(league(sys.argv[1]), ensure_ascii=False, separators=(",", ":")))
