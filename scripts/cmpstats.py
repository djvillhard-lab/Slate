"""Every player's season numbers, for Compare players on the Stats page (Web 4.57.0, Jan 1, 2027).

ESPN's all-players files run 3 to 15 MB a league, too big for a phone or Slate's server to read, so GitHub trims them.
tick.py runs this every 10 minutes; it refreshes the leagues whose copy is old (EVERY hours; once a day out of season) and stops
after BUDGET seconds, leaving the rest for the next run. Saved in compare/<league>, sent on by /api/leaders?lg=&p=all:
  {v, at, season, live, one, sec: [{t, u, k, c: [[label, flag, ESPN's name, text after, rank rule]]}], teams: {id: [short, name, color]}, rows: [[id, name, pos, team, games, main, {section: [text]}]]}
Numbers are ESPN's own text. flag: "" more is better, "-" less is better, "." neither. k = the section's headline stat, u its unit;
main = the section that says most about him. one = where the phone reads a picked player's full numbers; live = a live box score's stats;
sec.main = shown only when it's what one of the two does (a receiver's two tackles say nothing).
Soccer is read from season type 0, everything combined, which is what the squad pages count (MLS playoffs included).
A stat the phone reads itself is null in the rows. Rows come best headline number first (only an order, never shown as a stat).

    python3 scripts/cmpstats.py nba          print what it would save (writes nothing); --sizes prints every league's size
"""
import concurrent.futures as cf, datetime, gzip, json, re, sys, time, urllib.request

V, BUDGET = 2, 40
# a stat: (label, "category.name" in ESPN's file, flag, text after the number, league rank). Rank: ALL = among everyone; (games, stat, at least)
# = among players with that share of a season's games and that much of another stat a team game ("=7": 7 flat, for averages); 0 = none;
# ONE = not in the all-players file (or not worth its weight there): the phone reads it for the two picked players only.
ALL, ONE = (0, "", 0), None
G7 = (.7, "", 0)
def hoops(pro): return [
    ("Per game", "PTS", 0, [("Points", "offensive.avgPoints", "", "", G7), ("Rebounds", "general.avgRebounds", "", "", G7), ("Assists", "offensive.avgAssists", "", "", G7), ("Steals", "defensive.avgSteals", "", "", G7),
        ("Blocks", "defensive.avgBlocks", "", "", G7), ("Threes made", "offensive.avgThreePointFieldGoalsMade", "", "", G7), ("Offensive rebounds", "offensive.avgOffensiveRebounds", "", "", ONE), ("Turnovers", "offensive.avgTurnovers", "-", "", 0), ("Fouls", "general.avgFouls", "-", "", ONE), ("Minutes", "general.avgMinutes", ".", "", 0)]),
    ("Shooting", "FG%", 2 if pro else 0, ([("True shooting %", "offensive.trueShootingPct", "", "%", ONE), ("Effective field goal %", "offensive.effectiveFGPct", "", "%", ONE)] if pro else []) +
       [("Field goal %", "offensive.fieldGoalPct", "", "%", (.7, "offensive.avgFieldGoalsAttempted", "=7")), ("2-point %", "offensive.twoPointFieldGoalPct", "", "%", ONE), ("3-point %", "offensive.threePointFieldGoalPct", "", "%", (.7, "offensive.avgThreePointFieldGoalsAttempted", "=2.5")),
        ("Free throw %", "offensive.freeThrowPct", "", "%", (.7, "offensive.avgFreeThrowsAttempted", "=1.8")), ("Shots a game", "offensive.avgFieldGoalsAttempted", ".", "", 0), ("Threes tried a game", "offensive.avgThreePointFieldGoalsAttempted", ".", "", 0), ("Free throws tried a game", "offensive.avgFreeThrowsAttempted", ".", "", 0)]),
    ("Impact", "", 0, ([("Plus-minus", "general.plusMinus", "", "+", ONE)] if pro else []) + [("Assists per turnover", "general.assistTurnoverRatio", "", "", ONE), ("Double-doubles", "general.doubleDouble", "", "", ALL), ("Triple-doubles", "general.tripleDouble", "", "", ALL), ("Season points", "offensive.points", "", "", ALL)])]
def football(pro): return [
    ("Passing", "PASS YDS", 2, [("Passer rating", "passing.QBRating", "", "", (0, "passing.passingAttempts", 14)), ("QBR", "passing.adjQBR", "", "", (0, "passing.passingAttempts", 14)), ("Yards", "passing.passingYards", "", "", ALL), ("Yards a game", "passing.passingYardsPerGame", "", "", ONE),
        ("Touchdowns", "passing.passingTouchdowns", "", "", ALL), ("Interceptions", "passing.interceptions", "-", "", 0), ("Completion %", "passing.completionPct", "", "%", (0, "passing.passingAttempts", 14)), ("Yards a pass", "passing.yardsPerPassAttempt", "", "", (0, "passing.passingAttempts", 14)),
        ("Passes that score", "passing.passingTouchdownPct", "", "%", ONE), ("Passes picked off", "passing.interceptionPct", "-", "%", ONE), ("First downs", "passing.passingFirstDowns", "", "", ONE), ("Longest", "passing.longPassing", "", "", ONE), ("Sacks taken", "passing.sacks", "-", "", 0), ("Passes", "passing.passingAttempts", ".", "", 0)]),
    ("Rushing", "RUSH YDS", 0, [("Yards", "rushing.rushingYards", "", "", ALL), ("Yards a game", "rushing.rushingYardsPerGame", "", "", ONE), ("Touchdowns", "rushing.rushingTouchdowns", "", "", ALL), ("Yards a carry", "rushing.yardsPerRushAttempt", "", "", (0, "rushing.rushingAttempts", 6.25)),
        ("First downs", "rushing.rushingFirstDowns", "", "", ONE), ("Longest", "rushing.longRushing", "", "", ONE), ("Fumbles lost", "rushing.rushingFumblesLost", "-", "", ONE), ("Carries", "rushing.rushingAttempts", ".", "", 0)]),
    ("Receiving", "REC YDS", 0, [("Yards", "receiving.receivingYards", "", "", ALL), ("Yards a game", "receiving.receivingYardsPerGame", "", "", ONE), ("Catches", "receiving.receptions", "", "", ALL), ("Touchdowns", "receiving.receivingTouchdowns", "", "", ALL), ("Yards a catch", "receiving.yardsPerReception", "", "", (0, "receiving.receptions", 1.875)),
        ("Yards after catch", "receiving.receivingYardsAfterCatch", "", "", ALL if pro else ONE), ("First downs", "receiving.receivingFirstDowns", "", "", ONE), ("Catches of 20+ yards", "receiving.receivingBigPlays", "", "", ONE), ("Longest", "receiving.longReception", "", "", ONE), ("Fumbles lost", "receiving.receivingFumblesLost", "-", "", ONE)] + ([("Targets", "receiving.receivingTargets", ".", "", 0)] if pro else [])),
    ("Defense", "TKL", 0, [("Tackles", "defensive.totalTackles", "", "", ALL), ("Solo tackles", "defensive.soloTackles", "", "", ONE), ("Sacks", "defensive.sacks", "", "", ALL), ("Tackles for loss", "defensive.tacklesForLoss", "", "", ALL), ("Interceptions", "defensiveinterceptions.interceptions", "", "", ALL),
        ("Passes defended", "defensive.passesDefended", "", "", ALL), ("Forced fumbles", "general.fumblesForced", "", "", ALL), ("Fumbles recovered", "general.fumblesRecovered", "", "", ONE), ("Interception touchdowns", "defensiveinterceptions.interceptionTouchdowns", "", "", ONE)])] + ([
    ("Kicking", "FG", 0, [("Field goals", "kicking.fieldGoalsMade", "", "", ALL), ("Field goal %", "kicking.fieldGoalPct", "", "%", (0, "kicking.fieldGoalsMade", 1)), ("Longest", "kicking.longFieldGoalMade", "", "", ALL), ("From 50+", "kicking.fieldGoalsMade50", "", "", ALL), ("From 40 to 49", "kicking.fieldGoalsMade40_49", "", "", ONE),
        ("Extra point %", "kicking.extraPointPct", "", "%", 0), ("Points", "scoring.totalPoints", "", "", ONE), ("Field goals tried", "kicking.fieldGoalAttempts", ".", "", ONE)]),
    ("Punting", "AVG", 0, [("Yards a punt", "punting.grossAvgPuntYards", "", "", (0, "punting.punts", 2.5)), ("Net yards a punt", "punting.netAvgPuntYards", "", "", (0, "punting.punts", 2.5)), ("Inside the 20", "punting.puntsInside20", "", "", ALL), ("Longest", "punting.longPunt", "", "", ONE), ("Touchbacks", "punting.touchbacks", "-", "", ONE), ("Punts", "punting.punts", ".", "", 0)])] if pro else [])
BAT, INN = (0, "batting.atBats", 2.8), (0, "pitching.innings", 1)
MLB = [("Hitting", "HR", 5, [("Wins above replacement", "batting.WARBR", "", "", ALL), ("OPS", "batting.OPS", "", "", BAT), ("Batting average", "batting.avg", "", "", BAT), ("On-base %", "batting.onBasePct", "", "", BAT), ("Slugging", "batting.slugAvg", "", "", BAT), ("Home runs", "batting.homeRuns", "", "", ALL), ("RBIs", "batting.RBIs", "", "", ALL), ("Runs", "batting.runs", "", "", ALL),
            ("Hits", "batting.hits", "", "", ALL), ("Doubles", "batting.doubles", "", "", ALL), ("Triples", "batting.triples", "", "", ONE), ("Extra-base hits", "batting.extraBaseHits", "", "", ONE), ("Total bases", "batting.totalBases", "", "", ONE), ("Stolen bases", "batting.stolenBases", "", "", ALL), ("Walks", "batting.walks", "", "", ALL), ("Strikeouts", "batting.strikeouts", "-", "", 0), ("At bats", "batting.atBats", ".", "", 0)]),
       ("Pitching", "K", 3, [("Wins above replacement", "pitching.WARBR", "", "", ALL), ("ERA", "pitching.ERA", "-", "", INN), ("WHIP", "pitching.WHIP", "-", "", INN), ("Strikeouts", "pitching.strikeouts", "", "", ALL), ("Strikeouts per nine", "pitching.strikeoutsPerNineInnings", "", "", INN), ("Strikeouts per walk", "pitching.strikeoutToWalkRatio", "", "", ONE),
            ("Wins", "pitching.wins", "", "", ALL), ("Losses", "pitching.losses", "-", "", 0), ("Saves", "pitching.saves", "", "", ALL), ("Holds", "pitching.holds", "", "", ONE), ("Quality starts", "pitching.qualityStarts", "", "", ALL), ("Home runs allowed", "pitching.homeRuns", "-", "", ONE), ("Walks", "pitching.walks", "-", "", 0), ("Starts", "pitching.gamesStarted", ".", "", ONE), ("Innings", "pitching.innings", ".", "", 0)])]
NET = (.3, "", 0)
NHL = [("Skating", "PTS", 0, [("Points", "offensive.points", "", "", ALL), ("Points a game", "offensive.pointsPerGame", "", "", ONE), ("Goals", "offensive.goals", "", "", ALL), ("Assists", "offensive.assists", "", "", ALL), ("Plus-minus", "general.plusMinus", "", "+", ALL), ("Power play goals", "offensive.powerPlayGoals", "", "", ALL), ("Power play assists", "offensive.powerPlayAssists", "", "", ONE),
            ("Short-handed goals", "offensive.shortHandedGoals", "", "", ONE), ("Game winners", "offensive.gameWinningGoals", "", "", ALL), ("Shots", "offensive.shotsTotal", "", "", ALL), ("Shooting %", "offensive.shootingPct", "", "%", (0, "offensive.shotsTotal", 1)), ("Hits", "defensive.hits", "", "", ONE), ("Blocked shots", "defensive.blockedShots", "", "", ONE),
            ("Faceoffs won", "offensive.faceoffsWon", "", "", ONE), ("Faceoff %", "offensive.faceoffPercent", "", "%", ONE), ("Penalty minutes", "penalties.penaltyMinutes", "-", "", 0), ("Ice time a game", "general.timeOnIcePerGame", ".", "", 0)]),
       ("Goaltending", "W", 2, [("Save %", "defensive.savePct", "", "", NET), ("Goals against average", "defensive.avgGoalsAgainst", "-", "", NET), ("Wins", "general.wins", "", "", ALL), ("Losses", "general.losses", "-", "", 0), ("Overtime losses", "defensive.overtimeLosses", "-", "", ONE), ("Shutouts", "defensive.shutouts", "", "", ALL), ("Saves", "defensive.saves", ".", "", 0), ("Power play saves", "defensive.powerPlaySaves", "", "", ONE), ("Starts", "general.gameStarted", ".", "", ONE)])]
SOC = [("Attack", "G", 0, [("Goals", "totalGoals", "", "", ALL), ("Assists", "goalAssists", "", "", ALL), ("Shots", "totalShots", "", "", ALL), ("Shots on target", "shotsOnTarget", "", "", ALL), ("Big chances missed", "offensive.bigChanceMissed", "-", "", ONE), ("Touches in the box", "offensive.touchesInOppBox", "", "", ONE), ("Headed goals", "offensive.headedGoals", "", "", ONE), ("Penalty goals", "offensive.penaltyKickGoals", ".", "", ONE),
            ("Fouls won", "foulsSuffered", "", "", ALL), ("Starts", "general.starts", ".", "", ONE), ("Minutes", "general.minutes", ".", "", ONE)]),
       ("Passing and carrying", "", 0, [("Big chances created", "offensive.bigChanceCreated", "", "", ONE), ("Passes leading to shots", "offensive.shotAssists", "", "", ONE), ("Pass completion", "general.passPct", "", "x100", ONE), ("Passes completed", "offensive.accuratePasses", "", "", ONE), ("Carries toward goal", "offensive.progressiveCarries", "", "", ONE)]),
       ("Defending", "", 0, [("Tackles won", "defensive.effectiveTackles", "", "", ONE), ("Interceptions", "defensive.interceptions", "", "", ONE), ("Balls won back", "defensive.recoveries", "", "", ONE), ("Clearances", "defensive.totalClearance", "", "", ONE), ("Duels won", "general.duelsWon", "", "", ONE)]),
       ("Goalkeeping", "SV", 1, [("Clean sheets", "goalKeeping.cleanSheet", "", "", ONE), ("Saves", "saves", "", "", ALL), ("Goals against", "goalsConceded", "-", "", 0), ("Penalties saved", "goalKeeping.penaltyKicksSaved", "", "", ONE), ("Crosses caught", "goalKeeping.crossesCaught", "", "", ONE), ("Starts", "general.starts", ".", "", ONE), ("Minutes", "general.minutes", ".", "", ONE)]),
       ("Discipline", "YC", 0, [("Yellow cards", "yellowCards", "-", "", 0), ("Red cards", "redCards", "-", "", 0), ("Fouls", "foulsCommitted", "-", "", 0)])]
NBA, CBB, NFL, CFB = hoops(True), hoops(False), football(True), football(False)
# a live game's box score: [name in ESPN's box, what to call it, flag]
_B = [["points", "Points", ""], ["rebounds", "Rebounds", ""], ["assists", "Assists", ""], ["steals", "Steals", ""], ["blocks", "Blocks", ""], ["fieldGoalsMade-fieldGoalsAttempted", "Shots", "."], ["threePointFieldGoalsMade-threePointFieldGoalsAttempted", "Threes", "."], ["freeThrowsMade-freeThrowsAttempted", "Free throws", "."],
      ["turnovers", "Turnovers", "-"], ["fouls", "Fouls", "-"], ["plusMinus", "Plus-minus", ""], ["minutes", "Minutes", "."]]
_F = [["passing." + k, t, f] for k, t, f in (("completions/passingAttempts", "Completions", "."), ("passingYards", "Passing yards", ""), ("passingTouchdowns", "Passing touchdowns", ""), ("interceptions", "Interceptions thrown", "-"), ("yardsPerPassAttempt", "Yards a pass", ""), ("QBRating", "Passer rating", ""), ("sacks-sackYardsLost", "Sacks, yards lost", "."))] + \
     [["rushing." + k, t, f] for k, t, f in (("rushingAttempts", "Carries", "."), ("rushingYards", "Rushing yards", ""), ("rushingTouchdowns", "Rushing touchdowns", ""), ("longRushing", "Longest run", ""))] + \
     [["receiving." + k, t, f] for k, t, f in (("receptions", "Catches", ""), ("receivingYards", "Receiving yards", ""), ("receivingTouchdowns", "Receiving touchdowns", ""), ("longReception", "Longest catch", ""), ("receivingTargets", "Targets", "."))] + \
     [["fumbles.fumblesLost", "Fumbles lost", "-"]] + [["defensive." + k, t, f] for k, t, f in (("totalTackles", "Tackles", ""), ("sacks", "Sacks", ""), ("tacklesForLoss", "Tackles for loss", ""), ("passesDefended", "Passes defended", ""))] + \
     [["interceptions.interceptions", "Interceptions", ""], ["kicking.fieldGoalsMade/fieldGoalAttempts", "Field goals", "."], ["kicking.longFieldGoalMade", "Longest field goal", ""], ["kicking.totalKickingPoints", "Kicking points", ""], ["punting.grossAvgPuntYards", "Yards a punt", ""], ["punting.puntsInside20", "Inside the 20", ""]]
_H = [["goals", "Goals", ""], ["assists", "Assists", ""], ["shotsTotal", "Shots", ""], ["plusMinus", "Plus-minus", ""], ["hits", "Hits", ""], ["blockedShots", "Blocked shots", ""], ["takeaways", "Takeaways", ""], ["giveaways", "Giveaways", "-"], ["saves", "Saves", ""], ["savePct", "Save %", ""], ["goalsAgainst", "Goals against", "-"], ["penaltyMinutes", "Penalty minutes", "-"], ["timeOnIce", "Ice time", "."]]
_M = [["batting." + k, t, f] for k, t, f in (("hits-atBats", "Hits, at bats", "."), ("homeRuns", "Home runs", ""), ("RBIs", "RBIs", ""), ("runs", "Runs", ""), ("walks", "Walks", ""), ("strikeouts", "Strikeouts", "-"))] + \
     [["pitching." + k, t, f] for k, t, f in (("fullInnings.partInnings", "Innings", ""), ("strikeouts", "Strikeouts", ""), ("hits", "Hits allowed", "-"), ("earnedRuns", "Earned runs", "-"), ("walks", "Walks allowed", "-"), ("pitches", "Pitches", "."))]
_S = [["totalGoals", "Goals", ""], ["goalAssists", "Assists", ""], ["totalShots", "Shots", ""], ["shotsOnTarget", "Shots on target", ""], ["saves", "Saves", ""], ["goalsConceded", "Goals against", "-"], ["foulsSuffered", "Fouls won", ""], ["foulsCommitted", "Fouls", "-"], ["yellowCards", "Yellow cards", "-"], ["redCards", "Red cards", "-"]]
LIVE = {"basketball": _B, "football": _F, "hockey": _H, "baseball": _M, "soccer": _S}
# league: (ESPN path, sections, what to sort ESPN's file by (one file each), hours between refreshes)
LG = {"nba": ("basketball/nba", NBA, ["offensive.avgPoints"], 3), "nfl": ("football/nfl", NFL, ["passing.passingYards"], 3), "nhl": ("hockey/nhl", NHL, ["offensive.points"], 3),
      "ncaam": ("basketball/mens-college-basketball", CBB, ["offensive.avgPoints"], 6), "ncaaw": ("basketball/womens-college-basketball", CBB, ["offensive.avgPoints"], 6), "ncaaf": ("football/college-football", CFB, [""], 12),
      "mlb": ("baseball/mlb", MLB, ["batting.homeRuns", "pitching.strikeouts"], 3), "wnba": ("basketball/wnba", NBA, ["offensive.avgPoints"], 3),
      **{k: ("soccer/" + s, SOC, [], 6) for k, s in {"epl": "eng.1", "ucl": "uefa.champions", "mls": "usa.1", "laliga": "esp.1", "seriea": "ita.1", "bundesliga": "ger.1", "ligue1": "fra.1"}.items()}}
# enough playing time to list a section: {section: (stat, at least, or another stat, at least...)}
ENOUGH = {"nfl": {0: ("passing.passingAttempts", 10), 1: ("rushing.rushingAttempts", 5), 2: ("receiving.receptions", 2), 3: ("defensive.totalTackles", 3), 4: ("kicking.fieldGoalAttempts", 1), 5: ("punting.punts", 5)},
          "mlb": {0: ("batting.atBats", 20), 1: ("pitching.innings", 5)}, "nhl": {1: ("defensive.shotsAgainst", 1)},
          "ncaaf": {0: ("passing.passingAttempts", 40), 1: ("rushing.rushingAttempts", 15), 2: ("receiving.receptions", 8), 3: ("defensive.totalTackles", 20, "defensive.sacks", 3, "defensiveinterceptions.interceptions", 2)}}
WEIGHT = {"nfl": [1, .97, .97, .7, .3, .2], "ncaaf": [1, .97, .97, .7], "nhl": [1, .6], "mlb": [1, .97], "soc": [1, 0, 0, .5, 0]}   # the order of the list only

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
    """ESPN's all-players file has college football's names and games but blank stats. So: everyone on its leaders lists (top 1,000 a stat),
    then each one's own full numbers, about 2,500 small files, 80 a second."""
    core = f"https://sports.core.api.espn.com/v2/sports/football/leagues/college-football/seasons/{season.get('year')}/types/2/"
    d = _get(core + "leaders?limit=1000")
    if not d: return None
    by = {p["id"]: p for p in people}; who = {}
    for p in people: p["v"] = {k: x for k, x in p["v"].items() if k == "general.gamesPlayed"}
    low = {"passingYards": 200, "rushingYards": 100, "receivingYards": 100, "totalTackles": 20, "sacks": 2, "interceptions": 2}   # enough to be worth asking for
    for c in d.get("categories") or []:
        for l in c.get("leaders") or []:
            m = re.search(r"athletes/(\d+)", str((l.get("athlete") or {}).get("$ref") or "")); p = m and by.get(m.group(1))
            if p and (l.get("value") or 0) >= low.get(c["name"], 1e9): who[p["id"]] = p
    def one(p):
        for c in ((_get(core + f"athletes/{p['id']}/statistics/0") or {}).get("splits") or {}).get("categories") or []:
            cat = str(c.get("name")).lower() if str(c.get("name")).lower() == "defensiveinterceptions" else c.get("name")
            for s in c.get("stats") or []: p["v"][f"{cat}.{s['name']}"] = s.get("displayValue")
        return len(p["v"]) > 1
    with cf.ThreadPoolExecutor(32) as ex: got = sum(ex.map(one, who.values()))
    return got > len(who) * .95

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
            if all(c[4] is ONE for c in cols): continue      # a section only the phone fills
            need = ENOUGH.get(lg, {}).get(i)
            if need and not any((num(v.get(need[j])) or 0) >= need[j + 1] for j in range(0, len(need), 2)): continue
            if lg == "nhl" and i == 0 and p["pos"] == "G" or soc and i != 4 and (i == 3) != (p["pos"] == "G"): continue
            out = []
            for _, k, _, after, rk in cols:
                if rk is ONE: out.append(None); continue
                x = v.get(k)
                if x is not None: x = str(x); x = x + "%" if after == "%" else "+" + x if after == "+" and (num(x) or 0) > 0 and x[0] != "+" else x
                out.append(x if x is not None else "–")
            if any(x not in ("–", None) for x in out): s[i] = out
        if s and g: rows.append((p, int(g), s))
    top = {i: max([num(s[i][secs[i][2]]) or 0 for _, _, s in rows if i in s] or [0]) or 1 for i in range(len(secs))}
    w = WEIGHT.get("soc" if soc else lg) or [1, 0, 0]; out = []
    for p, g, s in rows:
        few = min(1, g / (most * .4)) if secs in (NBA, CBB) else 1     # two hot games don't lead the list
        score, main = max(((num(x[secs[i][2]]) or 0) / top[i] * w[i] * few, -i) for i, x in s.items())
        for x in s.values():
            while x and x[-1] is None: x.pop()
        out.append((score, [p["id"], p["n"], p["pos"], p["tid"], g, -main, s]))
    out.sort(key=lambda x: (-x[0], x[1][1])); used = {r[3] for _, r in out}
    text, over = season_text(season, lg)
    T = most * (.75 if lg == "ncaaf" else 1)      # a team's games: a playoff team plays four more than most
    def rank(r, cols):      # [fewest games, which stat, at least], or 0 for no rank
        if not r: return 0
        ks = [c[1] for c in cols]; return [round(r[0] * most, 1), ks.index(r[1]) if r[1] else -1, float(r[2][1:]) if str(r[2])[:1] == "=" else round(r[2] * T, 1)]
    sp, slug = path.split("/")
    return {"v": V, "season": text, "over": over, "live": LIVE[sp], "one": f"https://sports.core.api.espn.com/v2/sports/{sp}/leagues/{slug}/seasons/{(season or {}).get('year')}/types/{0 if soc else 2}/athletes/",
            "sec": [{"t": t, "u": u, "k": k, **({"main": 1} if t == "Defense" else {}), "c": [[c[0], c[2], c[1], c[3], rank(c[4], cols)] for c in cols]} for t, u, k, cols in secs],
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
