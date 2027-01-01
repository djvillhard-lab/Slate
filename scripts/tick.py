"""Slate tick: the number work, run free on GitHub every 10 minutes.

Reads DJ's slate and settings from Supabase, then:
  1. scores/D       live and final scores plus moved start times for every game of the day
  2. odds           the current line for every slate (and requested) game, into previews/D
  3. recaps         freezes a written recap 50 minutes after it was written
  4. leagues        standings, AP poll and league news for tonight's leagues (every 3 hours)
  5. work/D         the games Claude needs to write (new, line moved, injuries changed, news due,
                    recap due) plus the ESPN facts it needs, so the Claude run skips all fetching
  6. standouts/X    player rankings for yesterday and today
D = the Central date four hours ago, so late games still count for the evening they started.
Needs SUPABASE_SECRET in the environment. Standard library only.
"""
import hashlib, json, os, sys, re, time, datetime, urllib.request, urllib.error, urllib.parse, subprocess, concurrent.futures as cf
from zoneinfo import ZoneInfo

CT = ZoneInfo("America/Chicago"); ET = ZoneInfo("America/New_York"); UTC = datetime.timezone.utc
SB = "https://xpkzcdaawaqiqgwkkwst.supabase.co"
KEY = os.environ.get("SUPABASE_SECRET", "")
DRY = "--dry" in sys.argv
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
for _m in ("slates", "standouts"):  # a runner that only downloaded tick.py: fetch the helpers it imports
    if not os.path.exists(os.path.join(HERE, _m + ".py")):
        try:
            _r = urllib.request.Request(f"https://xpkzcdaawaqiqgwkkwst.supabase.co/rest/v1/docs?path=eq.code/{_m}&select=data", headers={"apikey": "sb_publishable_G7sLoJ7ihWxKivYsmkxRJw_CgomPngZ", "Authorization": "Bearer sb_publishable_G7sLoJ7ihWxKivYsmkxRJw_CgomPngZ"})
            open(os.path.join(HERE, _m + ".py"), "w").write(json.load(urllib.request.urlopen(_r, timeout=30))[0]["data"]["py"])
        except Exception as _e: print("couldn't fetch", _m, _e)

PATHS = {
    "nfl": ["football/nfl"], "ncaaf": ["football/college-football&groups=80&limit=500", "football/college-football&groups=81&limit=500"],
    "nba": ["basketball/nba"], "wnba": ["basketball/wnba"],
    "ncaam": ["basketball/mens-college-basketball&groups=50&limit=500"], "ncaaw": ["basketball/womens-college-basketball&groups=50&limit=500"],
    "nhl": ["hockey/nhl"], "mlb": ["baseball/mlb"], "mls": ["soccer/usa.1"], "epl": ["soccer/eng.1"],
    "ucl": ["soccer/uefa.champions"], "uel": ["soccer/uefa.europa"], "laliga": ["soccer/esp.1"], "seriea": ["soccer/ita.1"],
    "bundesliga": ["soccer/ger.1"], "ligue1": ["soccer/fra.1"], "facup": ["soccer/eng.fa"],
    "intl": ["soccer/fifa.friendly", "soccer/uefa.nations", "soccer/concacaf.nations.league", "soccer/uefa.euroq", "soccer/fifa.worldq.uefa", "soccer/fifa.worldq.conmebol", "soccer/fifa.worldq.concacaf", "soccer/concacaf.gold", "soccer/conmebol.america", "soccer/fifa.world"],
}
def base(lg): return PATHS[lg][0].split("&")[0]
SPORT = {"nba": "bb", "wnba": "bb", "ncaam": "bb", "ncaaw": "bb", "nfl": "fb", "ncaaf": "fb", "nhl": "hk", "mlb": "base"}
COLLEGE = {"ncaaf", "ncaam", "ncaaw"}

# ---------- small helpers ----------
def now_utc(): return datetime.datetime.now(UTC)
def iso(t): return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
def parse(s):
    if not s: return None
    s = str(s).replace("Z", "+00:00")
    if re.match(r".*T\d\d:\d\d\+", s): s = s.replace("+", ":00+", 1)
    try: return datetime.datetime.fromisoformat(s).astimezone(UTC)
    except Exception: return None

def get(url, tries=3):
    for _ in range(tries):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "slate-tick"}), timeout=30))
        except Exception: pass
    return {}

# Dec 6, 2026: a Supabase read is tried three times. On Dec 3 (2-7 AM Central) four runs failed on one slow answer
# ("handshake operation timed out" / "read operation timed out") and GitHub emailed DJ each time.
class SupabaseDown(Exception): pass
def sb_read(q):
    req = urllib.request.Request(SB + "/rest/v1/docs?" + q, headers={"apikey": KEY, "Authorization": "Bearer " + KEY})
    for i in range(3):
        try: return json.load(urllib.request.urlopen(req, timeout=30))
        except urllib.error.HTTPError as e:
            if e.code < 500 or i == 2: raise
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if i == 2: raise SupabaseDown(str(e)) from e
        time.sleep(3 * (i + 1))

def sb_get(paths):
    q = "select=path,data,updated_at&path=in.(" + ",".join(urllib.parse.quote(p, safe="/-") for p in paths) + ")"
    rows = sb_read(q)
    return {r["path"]: r["data"] for r in rows}

# Only a few top-level fields of each document (Dec 2, 2026: Supabase's free plan counts every byte read, and the 10-minute run
# used to read about 1 MB, mostly whole documents it only needed a date from, e.g. 170 KB of Athletic headlines for "updatedAt").
def sb_fields(paths, fields):
    sel = ",".join(f"{f}:data->{f}" for f in fields)
    q = "select=path," + sel + "&path=in.(" + ",".join(urllib.parse.quote(p, safe="/-") for p in paths) + ")"
    rows = sb_read(q)
    return {r["path"]: {f: r.get(f) for f in fields if r.get(f) is not None} for r in rows}

WRITES = []
def sb_put(path, data, merge=False):
    WRITES.append(path + (" (merge)" if merge else ""))
    if DRY:
        os.makedirs("/tmp/tick", exist_ok=True); json.dump(data, open("/tmp/tick/" + path.replace("/", "_") + ".json", "w"), indent=1); return
    body = json.dumps({"p_path": path, "p_data": data, "p_merge": merge}).encode()
    for i in range(2):
        try:
            req = urllib.request.Request(SB + "/rest/v1/rpc/mirror_doc", data=body, method="POST",
                                         headers={"apikey": KEY, "Authorization": "Bearer " + KEY, "Content-Type": "application/json"})
            urllib.request.urlopen(req, timeout=30); return
        except Exception as e:
            if i: print("write failed", path, e)

def ct_hour(t):  # hour in Central; midnight-4 AM counts as late (24-27)
    h = t.astimezone(CT).hour
    return h + 24 if h < 4 else h

# ---------- the slate, same rules as the app ----------
NATIONAL_TV = ["ABC", "CBS", "NBC", "FOX", "ESPN", "ESPN2", "ESPNU", "ESPNEWS", "TNT", "TBS", "truTV", "NBCSN", "FS1", "FS2", "CBSSN", "USA", "NBA TV", "NHL Network", "MLB Network", "NFL Network", "BTN", "SEC Network", "ACC Network", "CW", "Golf Channel", "Tennis Channel", "beIN SPORTS", "Telemundo", "Universo", "Univision", "TUDN", "UniMás", "ESPN Deportes", "Fox Deportes"]
NAT_EXTRA = {"nba": ["prime video", "peacock"], "wnba": ["prime video", "ion"], "mlb": ["apple tv", "netflix", "peacock"], "epl": ["cnbc"], "ncaam": ["peacock"], "ncaaf": ["peacock", "prime video"]}
LG_OPTS = {
    "ncaaf": ["ranked", "national", "rival", "all"], "ncaam": ["ranked", "strong", "rival", "all"], "ncaaw": ["ranked", "national", "strong", "rival", "all"],
    "nfl": ["prime", "division", "rival", "winning", "all"],
    "nba": ["national", "top", "rival", "winning", "cup", "all"], "nhl": ["national", "top", "rival", "winning", "all"], "wnba": ["national", "top", "winning", "all"],
    "mlb": ["national", "rival", "winning", "all"],
    "epl": ["bigsix", "top", "rival", "national", "all"],
    "ucl": ["bigclubs", "english", "knockout", "bigsix", "national", "all"], "uel": ["bigclubs", "english", "knockout", "bigsix", "national", "all"], "facup": ["bigsix", "rival", "national", "all"],
    "mls": ["top", "rival", "national", "all"], "laliga": ["top", "rival", "national", "all"], "seriea": ["top", "rival", "national", "all"], "bundesliga": ["top", "rival", "national", "all"], "ligue1": ["top", "rival", "national", "all"],
    "intl": ["usa", "bignations", "competitive", "national", "all"],
}
CHOICES = {"ranked": ["both", "top10", "any"], "bigsix": ["both", "any"], "bigclubs": ["both", "any"], "bignations": ["both", "any"]}
BIG_CLUBS = ["real madrid", "barcelona", "atletico madrid", "atlético madrid", "bayern", "dortmund", "paris saint-germain", "manchester city", "manchester united", "liverpool", "arsenal", "chelsea", "tottenham", "internazionale", "inter milan", "ac milan", "juventus", "napoli"]
ENGLISH = ["arsenal", "aston villa", "bournemouth", "brentford", "brighton", "burnley", "chelsea", "crystal palace", "everton", "fulham", "ipswich", "leeds", "leicester", "liverpool", "manchester city", "manchester united", "newcastle", "nottingham forest", "southampton", "sunderland", "tottenham", "west ham", "wolverhampton"]
BIG_NATIONS = ["argentina", "brazil", "france", "england", "spain", "germany", "portugal", "netherlands", "italy", "belgium", "croatia", "uruguay", "united states", "mexico"]
def in_list(lst, name): n = str(name or "").lower(); return any(c in n for c in lst)
def is_usa(name): return bool(re.match(r"^(united states|usa)\b", str(name or "").strip(), re.I))
def is_knockout(g):
    st, n = str(g.get("stage") or ""), str(g.get("note") or "")
    return bool((st and not re.search(r"league|group|regular", st, re.I)) or re.search(r"\bleg\b|round of|quarter|semi|final|playoff|knockout", n, re.I))
def is_competitive(g):
    c = str(g.get("comp") or g.get("leagueLabel") or "") + " " + str(g.get("note") or "")
    return bool(c.strip()) and not re.search(r"friendl", c, re.I) and bool(re.search(r"world cup|qualif|nations league|gold cup|copa|euro|afcon|asian cup|olympic", c, re.I))
def event_key(g): return str(g.get("note") or "").split(" - ")[0].strip().lower()
SOCCER_LGS = {"mls", "epl", "ucl", "uel", "facup", "laliga", "seriea", "bundesliga", "ligue1", "intl"}
CONF_RX = re.compile(r"\b(acc|sec|big ten|big 12|big east|pac-12|a-10|atlantic 10|aac|american athletic|mountain west|wcc|west coast|mvc|missouri valley|mac|sun belt|c-usa|conference usa|horizon|summit|big sky|big west|caa|coastal athletic|colonial|ivy|patriot|swac|meac|ohio valley|asun|southland|southern|northeast|america east|maac|wac)\b.*\b(tournament|championship)", re.I)
def ev_group(name, lg):  # same groups as the app's Big events picker
    n = str(name or "").lower()
    sp = "soccer" if lg in SOCCER_LGS else lg if lg in ("ncaaf", "ncaam", "ncaaw", "nfl", "nba", "nhl", "mlb", "wnba") else "other"
    c = "other"
    if sp == "ncaaf": c = "cfp" if re.search(r"playoff|national championship", n) else "bowls" if "bowl" in n else "confchamp" if "championship" in n else "classics"
    elif sp in ("ncaam", "ncaaw"):
        c = "post" if re.search(r"\bw?nit\b|\bcbi\b|\bwbit\b|crown|invitation", n) else "ncaa" if re.search(r"ncaa|march madness|final four|basketball championship", n) else "conftourn" if CONF_RX.search(n) else \
            "challenges" if re.search(r"challenge|battle|series|showdown", n) and re.search(r"(acc|sec|big|pac|east|ten|12|american|mountain|west)", n) else "mte"
    elif sp == "nfl": c = "sb" if "super bowl" in n else "playoffs" if re.search(r"playoff|wild card|divisional|championship", n) else "other"
    elif sp == "nba": c = "cup" if "cup" in n else "playoffs" if re.search(r"play-in|playoff|finals|conference", n) else "other"
    elif sp == "nhl": c = "outdoor" if re.search(r"winter classic|stadium series|heritage|global series|outdoor", n) else "playoffs" if re.search(r"playoff|stanley cup|final", n) else "other"
    elif sp in ("mlb", "wnba"): c = "playoffs" if re.search(r"world series|playoff|wild card|division series|championship series|finals", n) else "other"
    elif sp == "soccer": c = "finals" if "final" in n else "cups"
    return sp + ":" + c
def event_on(r, g):
    k = event_key(g)
    if k in r["eventsOn"]: return True
    if k in r["eventsOff"]: return False
    gid = ev_group(k, g.get("league"))
    if gid not in r["eventGroups"] and gid.endswith(":post"): gid = gid[:-5] + ":ncaa"  # 3.324.1: unset, NIT and friends follow the NCAA group
    return r["eventGroups"][gid] if gid in r["eventGroups"] else r["eventMode"] != "pick"
TOP_N = {"nba": 4, "nhl": 4, "wnba": 4, "epl": 6, "mls": 4, "laliga": 4, "seriea": 4, "bundesliga": 4, "ligue1": 4}
BIG_SIX = ["arsenal", "chelsea", "liverpool", "manchester city", "manchester united", "tottenham"]
NFL_DIV = {}
for i, d in enumerate([["BUF", "MIA", "NE", "NYJ"], ["BAL", "CIN", "CLE", "PIT"], ["HOU", "IND", "JAX", "JAC", "TEN"], ["DEN", "KC", "LV", "LAC"],
                       ["DAL", "NYG", "PHI", "WSH", "WAS"], ["CHI", "DET", "GB", "MIN"], ["ATL", "CAR", "NO", "TB"], ["ARI", "LAR", "LA", "SF", "SEA"]]):
    for t in d: NFL_DIV[t] = i + 1
EVENT_RX = re.compile(r"(classic|tournament|invitational|showcase|challenge|rivalry|cup|bowl|final|playoff|championship|derby|world series|battle|clash|tip-off|tipoff|opener)", re.I)
RULE_DEFAULT_BY = {"ncaaf": {"ranked": "both"}, "ncaam": {"ranked": "both"}}
COL_SPORT = {"Men's basketball": "ncaam", "Women's basketball": "ncaaw", "Football": "ncaaf"}

def norm_rules(r):
    r = r or {}
    o = {"favorites": True, "players": True, "events": True, "after": 0, "max": 0, "by": {}}
    if isinstance(r.get("favorites"), bool): o["favorites"] = r["favorites"]
    if isinstance(r.get("players"), bool): o["players"] = r["players"]
    if isinstance(r.get("events"), bool): o["events"] = r["events"]
    o["eventMode"] = "pick" if r.get("eventMode") == "pick" else "all"
    o["eventsOn"] = [str(x).lower() for x in (r.get("eventsOn") or []) if isinstance(x, str)]
    o["eventsOff"] = [str(x).lower() for x in (r.get("eventsOff") or []) if isinstance(x, str)]
    o["eventGroups"] = {str(k): bool(v) for k, v in (r.get("eventGroups") or {}).items()} if isinstance(r.get("eventGroups"), dict) else {}
    if r.get("after") in (0, 17, 18, 19, 20): o["after"] = r["after"]
    if r.get("max") in (0, 4, 6, 8, 10): o["max"] = r["max"]
    def put(k, key, v):
        if k == "ncaam" and key == "national": key = "strong"
        if key in LG_OPTS.get(k, []): o["by"].setdefault(k, {})[key] = v
    if r.get("v") == 2:
        for k, b in (r.get("by") or {}).items():
            for key in LG_OPTS.get(k, []):
                v = (b or {}).get(key) or (k == "ncaam" and key == "strong" and (b or {}).get("national"))  # 4.22.0: a saved national TV choice reads as Two strong teams
                if key in CHOICES and (v in CHOICES[key] or (key == "ranked" and v == "big")): put(k, key, v)
                elif key not in CHOICES and v is True: put(k, key, True)
    elif any(x in r for x in ("ranked", "leagues", "natLeagues", "national")):
        if r.get("ranked") in CHOICES["ranked"]: put("ncaaf", "ranked", r["ranked"]); put("ncaam", "ranked", r["ranked"])
        for k in r.get("natLeagues") or []: put(k, "national", True)
        for k in r.get("leagues") or []: put(k, "all", True)
        if r.get("national") is True:
            for k in LG_OPTS: put(k, "national", True)
    else: o["by"] = json.loads(json.dumps(RULE_DEFAULT_BY))
    return o

def parse_team(t):
    m = re.match(r"^(.*?)\s*\((Men's basketball|Women's basketball|Football)\)$", str(t or "").strip())
    return (m.group(1), COL_SPORT[m.group(2)]) if m else (str(t or "").strip(), "")

def is_fav_name(name, lg, teams):
    n = (name or "").lower()
    for t in teams:
        tn, tl = parse_team(t); tn = tn.lower()
        if tn and (n == tn or tn in n) and not (tl and lg and tl != lg): return True
    return False

def abbr(g, side):
    a = g.get(side + "Abbr")
    if not a: parts = str(g.get("id", "")).split("-"); a = (parts[1] if side == "away" else parts[2]) if len(parts) > 2 else ""
    return (a or "").upper()[:4]

def nat_for(g):
    x = NAT_EXTRA.get(g.get("league"), [])
    for n in g.get("tv") or []:
        if n in NATIONAL_TV: return True
        l = str(n).lower()
        if any(l == e or l.startswith(e + " ") for e in x): return True
    return False

def win_rec(g, s):
    try: p = [int(x) for x in str(g.get(s + "Record") or "").split("-")]
    except ValueError: return False
    if len(p) < 2: return False
    return p[0] > p[1] + (p[2] if len(p) > 2 else 0) if g.get("league") == "nhl" else p[0] > p[1]

def stand_no(g, s):
    m = re.match(r"^(\d+)", str(g.get(s + "Standing") or "")); return int(m.group(1)) if m else 0

# rivalries (3.239.0): the same pairs as the app (src/app/050-slate-engine.js RIVALS)
RIVALS = {"nba": [["lakers", "celtics"], ["celtics", "76ers"], ["celtics", "knicks"], ["knicks", "nets"], ["lakers", "clippers"], ["bulls", "pistons"], ["lakers", "warriors"], ["knicks", "heat"], ["celtics", "heat"], ["mavericks", "spurs"], ["suns", "lakers"], ["nuggets", "timberwolves"]], "nhl": [["blues", "blackhawks"], ["bruins", "canadiens"], ["rangers", "islanders"], ["penguins", "flyers"], ["maple leafs", "canadiens"], ["oilers", "flames"], ["avalanche", "red wings"], ["maple leafs", "bruins"], ["capitals", "penguins"], ["kings", "ducks"], ["blues", "predators"]], "nfl": [["bears", "packers"], ["cowboys", "eagles"], ["cowboys", "commanders"], ["eagles", "giants"], ["steelers", "ravens"], ["chiefs", "raiders"], ["patriots", "jets"], ["49ers", "seahawks"], ["49ers", "cowboys"], ["packers", "vikings"], ["bills", "dolphins"], ["chiefs", "broncos"], ["steelers", "browns"]], "mlb": [["yankees", "red sox"], ["cardinals", "cubs"], ["dodgers", "giants"], ["mets", "phillies"], ["yankees", "mets"], ["cubs", "white sox"]], "college": [["michigan wolverines", "ohio state buckeyes"], ["alabama crimson tide", "auburn tigers"], ["duke blue devils", "north carolina tar heels"], ["kentucky wildcats", "louisville cardinals"], ["army black knights", "navy midshipmen"], ["texas longhorns", "oklahoma sooners"], ["usc trojans", "ucla bruins"], ["florida gators", "georgia bulldogs"], ["clemson tigers", "south carolina gamecocks"], ["indiana hoosiers", "purdue boilermakers"], ["iowa hawkeyes", "iowa state cyclones"], ["kansas jayhawks", "missouri tigers"], ["oregon ducks", "washington huskies"], ["notre dame fighting irish", "usc trojans"], ["kansas jayhawks", "kentucky wildcats"], ["illinois fighting illini", "missouri tigers"], ["michigan wolverines", "michigan state spartans"], ["texas longhorns", "texas a&m aggies"], ["ole miss rebels", "mississippi state bulldogs"]], "soccer": [["manchester united", "manchester city"], ["manchester united", "liverpool"], ["liverpool", "everton"], ["arsenal", "tottenham"], ["arsenal", "chelsea"], ["chelsea", "tottenham"], ["manchester united", "leeds"], ["real madrid", "barcelona"], ["real madrid", "atlético"], ["real madrid", "atletico"], ["barcelona", "espanyol"], ["inter", "ac milan"], ["roma", "lazio"], ["juventus", "inter"], ["juventus", "torino"], ["dortmund", "bayern"], ["dortmund", "schalke"], ["paris saint-germain", "marseille"], ["celtic", "rangers"], ["benfica", "porto"], ["ajax", "feyenoord"], ["la galaxy", "lafc"], ["portland timbers", "seattle sounders"], ["red bull new york", "new york city"], ["portland timbers", "vancouver whitecaps"], ["seattle sounders", "vancouver whitecaps"], ["columbus crew", "fc cincinnati"], ["inter miami", "orlando city"], ["atlanta united", "orlando city"], ["houston dynamo", "fc dallas"], ["austin fc", "fc dallas"], ["real salt lake", "colorado rapids"], ["toronto fc", "cf montr"], ["d.c. united", "red bull new york"], ["philadelphia union", "red bull new york"], ["la galaxy", "san jose earthquakes"], ["sporting kansas city", "st. louis city"], ["paris saint-germain", "paris fc"], ["lens", "lille"], ["nice", "monaco"], ["hamburg", "werder bremen"], ["cologne", "mönchengladbach"], ["sevilla", "real betis"], ["athletic club", "real sociedad"], ["valencia", "levante"], ["deportivo", "celta vigo"]]}
def rival_of(g):
    lg = g.get("league"); key = "soccer" if lg in ("mls", "epl", "ucl", "uel", "facup", "laliga", "seriea", "bundesliga", "ligue1", "intl") else "college" if lg in ("ncaaf", "ncaam", "ncaaw") else lg
    a, h = str(g.get("away") or "").lower(), str(g.get("home") or "").lower()
    def hit(n, x): return x in n and not (x == "inter" and re.search(r"internacional|inter miami", n)) and not (x == "rangers" and re.search(r"new york|texas", n))
    return any((hit(a, r[0]) and hit(h, r[1])) or (hit(a, r[1]) and hit(h, r[0])) for r in RIVALS.get(key, []))

def match(key, g, v):
    if key == "ranked":
        ra, rh = int(g.get("awayRank") or 0), int(g.get("homeRank") or 0); both = ra and rh
        t10 = (ra and ra <= 10) or (rh and rh <= 10)
        ok = both if v == "both" else t10 if v == "top10" else (both or t10) if v == "big" else (ra or rh) if v == "any" else False
        if not ok: return None
        return 80 - (ra + rh) / 4 if both else 62 if v in ("top10", "big") else 35
    if key == "bigsix":
        a = any(c in str(g.get("away", "")).lower() for c in BIG_SIX); h = any(c in str(g.get("home", "")).lower() for c in BIG_SIX)
        return 76 if v == "both" and a and h else 46 if v == "any" and (a or h) else None
    if key == "bigclubs":
        a, h = in_list(BIG_CLUBS, g.get("away")), in_list(BIG_CLUBS, g.get("home"))
        return 78 if v == "both" and a and h else 48 if v == "any" and (a or h) else None
    if key == "english": return 50 if in_list(ENGLISH, g.get("away")) or in_list(ENGLISH, g.get("home")) else None
    if key == "knockout": return 68 if is_knockout(g) else None
    if key == "usa": return 72 if is_usa(g.get("away")) or is_usa(g.get("home")) else None
    if key == "bignations":
        a, h = in_list(BIG_NATIONS, g.get("away")), in_list(BIG_NATIONS, g.get("home"))
        return 74 if v == "both" and a and h else 47 if v == "any" and (a or h) else None
    if key == "competitive": return 58 if is_competitive(g) else None
    if key == "top":
        n = TOP_N.get(g.get("league"), 4); a, h = stand_no(g, "away"), stand_no(g, "home")
        return 70 if a and h and a <= n and h <= n else None
    if key == "prime": t = parse(g.get("start")); return 66 if t and ct_hour(t) >= 19 else None
    if key == "division": a, h = NFL_DIV.get(abbr(g, "away")), NFL_DIV.get(abbr(g, "home")); return 56 if a and a == h else None
    if key == "national": return 55 if nat_for(g) else None
    if key == "strong": import slates; return 57 if slates.strong(g) else None
    if key == "winning": return 52 if win_rec(g, "away") and win_rec(g, "home") else None
    if key == "rival": return 64 if rival_of(g) else None
    if key == "cup": return 54 if re.search(r"nba cup", str(g.get("note") or "") + " " + str(g.get("comp") or ""), re.I) else None
    if key == "all": return 40
    return None

# a player you follow has a team in this game (3.295.0): the same test as followedIn in src/app/050-slate-engine.js
SOCCER_LGS = ("mls", "epl", "ucl", "uel", "facup", "laliga", "seriea", "bundesliga", "ligue1", "intl")
def followed_in(g, players):
    lg = g.get("league"); soc = lg in SOCCER_LGS; pro = not soc and lg not in ("ncaaf", "ncaam", "ncaaw")
    names = {str(g.get(s) or "").lower() for s in ("away", "home")}; abbrs = {abbr(g, "away"), abbr(g, "home")}
    for p in players or []:
        if not isinstance(p, dict) or not (p.get("lg") == lg or (soc and p.get("lg") in SOCCER_LGS)): continue
        n, t = str(p.get("teamName") or "").lower(), str(p.get("team") or "").upper()
        if n and n in names: return True
        if t and p.get("lg") == lg and (pro or not n) and t in abbrs: return True
    return False

def compute_slate(games, rules, teams, lineup, players=None):
    r = norm_rules(rules); L = lineup or {}
    v2 = L.get("v") == 2
    added = (L.get("added") or []) if v2 else (L.get("ids") or [])
    removed = set(L.get("removed") or []) if v2 else set()
    cands = []
    for g in games:
        fav = r["favorites"] and (is_fav_name(g.get("away"), g.get("league"), teams) or is_fav_name(g.get("home"), g.get("league"), teams))
        hits = [100] if fav else []
        if r["players"] and followed_in(g, players): hits.append(90); fav = True  # like your teams: any hour, before the limit
        b = r["by"].get(g.get("league"), {})
        for key in LG_OPTS.get(g.get("league"), []):
            if b.get(key):
                m = match(key, g, b[key])
                if m is not None: hits.append(m)
        note = g.get("note") or ""
        if r["events"] and EVENT_RX.search(note) and not re.search(r"group (play|stage)", note, re.I):
            if event_on(r, g): hits.append(60)
        if not hits or g["id"] in removed: continue
        t = parse(g.get("start"))
        if not fav and r["after"] and t and ct_hour(t) < r["after"]: continue
        cands.append((max(hits), g.get("start") or "", fav, g["id"]))
    cands.sort(key=lambda c: (-c[0], c[1]))
    if r["max"]:
        favs = [c for c in cands if c[2]]; rest = [c for c in cands if not c[2]]
        cands = favs + rest[:max(0, r["max"] - len(favs))]
    ids = [c[3] for c in cands]
    known = {g["id"] for g in games}
    for i in added:
        if i not in ids and i not in removed and i in known: ids.append(i)
    return ids

def my_team_ids(games, teams):
    return [g["id"] for g in games if is_fav_name(g.get("away"), g.get("league"), teams) or is_fav_name(g.get("home"), g.get("league"), teams)]

# ---------- ESPN ----------
def scoreboard_events(lg, day):  # day: Central date; ESPN dates are Eastern, so fetch that date and the next
    out = {}
    d0 = datetime.date.fromisoformat(day)
    for p in PATHS[lg]:
        path, _, extra = p.partition("&")
        for d in (d0, d0 + datetime.timedelta(days=1)):
            url = f"https://site.api.espn.com/apis/site/v2/sports/{path}/scoreboard?dates={d.strftime('%Y%m%d')}" + ("&" + extra if extra else "")
            for ev in get(url).get("events", []): out[ev["id"]] = ev
    try:  # a game moved to this day that ESPN still keeps on its old day's list (slates/moved, 4.75.0)
        import slates as SL
        if set(SL.moved_to(lg, day)) - set(out):
            for ev in SL.events(lg, day): out.setdefault(ev["id"], ev)
    except Exception as e: print("moved games", day, e)
    return list(out.values())

def norm(s): return re.sub(r"[^a-z0-9]", "", str(s or "").lower())

def flip_game(g):
    for sd in ("away", "home"): g[sd + "Abbr"] = abbr(g, sd)
    sw = {}
    for k, v in g.items():
        if k.startswith("away"): sw["home" + k[4:]] = v
        elif k.startswith("home"): sw["away" + k[4:]] = v
    for k in [k for k in g if k.startswith("away") or k.startswith("home")]: del g[k]
    g.update(sw); g["flip"] = not g.get("flip")

def find_event(g, events):
    gt = parse(g.get("start")); best = None
    for ev in events:
        comp = (ev.get("competitions") or [{}])[0]; cs = {c.get("homeAway"): c for c in comp.get("competitors", [])}
        if "home" not in cs or "away" not in cs: continue
        def same(side, espn_side):
            t = cs[espn_side].get("team", {})
            return norm(t.get("displayName")) == norm(g.get(side)) or (abbr(g, side) and t.get("abbreviation", "").upper() == abbr(g, side))
        if not (same("away", "away") and same("home", "home")):
            # neutral sites: ESPN sometimes lists the teams the other way round. ESPN's home team is the one
            # shown as home, so turn this game round (in memory) and mark it; the app does the same.
            if not (same("away", "home") and same("home", "away")): continue
            et = parse(ev.get("date"))
            if gt and et and abs((et - gt).total_seconds()) > 3 * 3600: continue
            flip_game(g)
            return ev
        et = parse(ev.get("date"))
        if gt and et and abs((et - gt).total_seconds()) > 3 * 3600: continue
        best = ev; break
    return best

def ev_state(ev):
    st = ev.get("status", {}).get("type", {})
    return st.get("state"), st.get("shortDetail") or st.get("detail") or ""

def ev_scores(ev):
    comp = ev["competitions"][0]; cs = {c["homeAway"]: c for c in comp["competitors"]}
    def n(x):
        try: return int(float(x))
        except Exception: return 0
    return n(cs["away"].get("score")), n(cs["home"].get("score"))

def ended_at(lg, ev, now):
    """When a game that just went final ended: ESPN's time on its last play, or now when it lists none."""
    try:
        s = get(f"https://site.api.espn.com/apis/site/v2/sports/{base(lg)}/summary?event={ev['id']}")
        pl = (s.get("plays") or []) + (s.get("keyEvents") or []) + [p for d in (s.get("drives") or {}).get("previous") or [] for p in d.get("plays") or []]
        t = max((x for x in (parse(p.get("wallclock")) for p in pl) if x), default=None)
        if t and now - datetime.timedelta(hours=1) < t <= now: return iso(t)
    except Exception as e: print("ended at:", e)
    return iso(now)

def reds_of(ev):
    """Soccer: players sent off, as {"ra": away, "rh": home}, only the sides that have one. The app draws a red card for each."""
    comp = ev["competitions"][0]; out = {}
    for c in comp["competitors"]:
        tid = str((c.get("team") or {}).get("id"))
        n = sum(1 for d in comp.get("details") or [] if d.get("redCard") and str((d.get("team") or {}).get("id")) == tid)
        if n: out["ra" if c.get("homeAway") == "away" else "rh"] = n
    return out

def short_leaders(team_block):
    out = []
    for cat in (team_block or {}).get("leaders", [])[:3]:
        for l in cat.get("leaders", [])[:1]:
            out.append({"cat": cat.get("displayName") or cat.get("name"), "name": l.get("athlete", {}).get("displayName"), "value": l.get("displayValue")})
    return out


def season_only(evs):
    """ESPN's last five, this season only, oldest first (3.91.3): early in a season ESPN pads it with last season's games."""
    from datetime import datetime, timezone
    def at(e):
        try: return datetime.fromisoformat(str(e.get("gameDate", "")).replace("Z", "+00:00")).timestamp()
        except Exception: return 0
    out = sorted(evs or [], key=at)
    for i in range(len(out) - 1, 0, -1):
        if at(out[i]) - at(out[i - 1]) > 60 * 86400: out = out[i:]; break
    now = datetime.now(timezone.utc).timestamp()
    return [e for e in out if not at(e) or now - at(e) < 60 * 86400]

def odds_of(g, pc):
    """The sportsbook line from an ESPN pickcenter or scoreboard odds entry, or None."""
    if not pc: return None
    lg = g["league"]
    ml = {}
    for side in ("away", "home"):
        v = (pc.get(side + "TeamOdds") or {}).get("moneyLine")
        if v is None:  # the scoreboard's entry keeps the moneyline here instead ("close" = the latest price)
            m = (pc.get("moneyline") or {}).get(side) or {}
            try: v = int(str((m.get("close") or m.get("open") or {}).get("odds")).replace("+", ""))
            except (TypeError, ValueError): v = None
        if v is not None: ml[side] = v
    o = {"provider": {"Draft Kings": "DraftKings", "Fan Duel": "FanDuel"}.get((pc.get("provider") or {}).get("name"), (pc.get("provider") or {}).get("name"))}
    det = pc.get("details"); sp = pc.get("spread")
    if SPORT.get(lg) in ("bb", "fb"):
        if det: o["spread"] = det
    elif sp not in (None, "") and det:
        mla, mlh = ml.get("away"), ml.get("home")
        fav = "home" if (mlh or 0) < (mla or 0) else "away"
        o["spread"] = f"{abbr(g, fav)} -{abs(float(sp)):g}"
    if pc.get("overUnder") is not None: o["total"] = pc["overUnder"]
    if ml: o["ml"] = ml
    o = {k: v for k, v in o.items() if v not in (None, "", {})}
    return o if len(o) > 1 else None

def summary_facts(g, ev):
    lg = g["league"]; s = get(f"https://site.api.espn.com/apis/site/v2/sports/{base(lg)}/summary?event={ev['id']}")
    comp = ev["competitions"][0]; cs = {c["homeAway"]: c for c in comp["competitors"]}
    ids = {cs[k]["team"]["id"]: k for k in cs}
    f = {"event": ev["id"], "start": ev.get("date")}
    o = odds_of(g, (s.get("pickcenter") or [None])[0] or ((comp.get("odds") or [None])[0]))
    if o: f["odds"] = o
    inj = []
    for blk in s.get("injuries", []):
        side = ids.get(blk.get("team", {}).get("id")); a = abbr(g, side) if side else blk.get("team", {}).get("abbreviation", "")
        rows = [(i.get("athlete", {}).get("displayName"), i.get("status")) for i in blk.get("injuries", [])
                if str(i.get("status", "")).lower() in ("out", "doubtful", "questionable", "day-to-day")]
        for nm, stt in rows[:4]: inj.append(f"{a}: {nm} {str(stt).lower()}")
    f["injuries"] = inj
    lead = {}
    for blk in s.get("leaders", []):
        side = ids.get(blk.get("team", {}).get("id"))
        if side: lead[side] = short_leaders(blk)
    if lead: f["leaders"] = lead
    l5 = {}
    for blk in s.get("lastFiveGames", []):
        side = ids.get(blk.get("team", {}).get("id"))
        if side: l5[side] = "".join(e.get("gameResult", "")[:1] for e in reversed(season_only(blk.get("events", []))))
    if l5: f["last5"] = l5
    ser = [x for x in s.get("seasonseries", []) if x.get("type") == "season"] or s.get("seasonseries", [])
    if ser:
        x = ser[0]; done = [e for e in x.get("events", []) if e.get("status") == "post"]
        f["series"] = {"summary": x.get("summary") or x.get("seriesScore"), "games": x.get("totalCompetitions"), "played": len(done)}
    pr = s.get("predictor") or {}
    if pr.get("homeTeam"): f["projection"] = {"home": pr["homeTeam"].get("gameProjection"), "away": (pr.get("awayTeam") or {}).get("gameProjection")}
    v = (s.get("gameInfo") or {}).get("venue") or {}
    if v.get("fullName"): f["venue"] = v["fullName"] + (", " + v.get("address", {}).get("city", "") if v.get("address", {}).get("city") else "")
    if lg not in SPORT:  # soccer
        sq = {}
        for tid, side in ids.items():
            top, hurt = squad(lg, tid); sq[side] = top
            for h in hurt: f.setdefault("injuries", []).append(f"{abbr(g, side)}: {h}")
        f["squad"] = sq
    teams_ids = set(ids)
    news = []
    for a in (s.get("news") or {}).get("articles", [])[:8]:
        cats = {str(c.get("teamId")) for c in a.get("categories", []) if c.get("teamId")}
        url = ((a.get("links") or {}).get("web") or {}).get("href", "")
        if cats & teams_ids and url.startswith("https"): news.append({"title": a.get("headline"), "source": "ESPN", "url": url, "at": a.get("published")})
    if news: f["espnNews"] = news[:4]
    return f

# soccer: ESPN's game data is thin, but its squad list carries each player's season numbers and injuries
def squad(lg, tid):
    d = get(f"https://site.api.espn.com/apis/site/v2/sports/{base(lg)}/teams/{tid}/roster")
    top, hurt = [], []
    for a in d.get("athletes", []):
        v = {x.get("name"): x.get("value") or 0 for c in ((a.get("statistics") or {}).get("splits") or {}).get("categories", []) for x in c.get("stats", [])}
        if v.get("appearances"):
            top.append((v.get("totalGoals", 0) * 3 + v.get("goalAssists", 0) * 2, {"name": a.get("displayName"), "pos": (a.get("position") or {}).get("abbreviation"),
                        "apps": int(v.get("appearances", 0)), "goals": int(v.get("totalGoals", 0)), "assists": int(v.get("goalAssists", 0)),
                        "shots": int(v.get("totalShots", 0)), "saves": int(v.get("saves", 0)) or None}))
        for inj in a.get("injuries") or []:
            hurt.append(f"{a.get('displayName')} {str(inj.get('status') or 'injured').lower()}")
    top.sort(key=lambda x: -x[0])
    return [t[1] for t in top[:5]], hurt[:4]

# ---------- change detection ----------
def fnum(x):
    try: return float(str(x).replace("+", ""))
    except Exception: return None

def spread_num(s):
    m = re.search(r"([A-Z0-9]+)\s*([+-]?\d+(\.\d+)?)", str(s or ""))
    return (m.group(1), float(m.group(2))) if m else (None, None)

def basis_of(facts):
    o = facts.get("odds") or {}
    # v: the writing rules the words follow (2 = no betting lines in the text); older words get rewritten once
    return {"v": 2, "spread": o.get("spread"), "total": o.get("total"), "ml": o.get("ml"), "injuries": sorted(facts.get("injuries") or []), "start": facts.get("start")}

def line_moved(lg, old, new):
    sp = SPORT.get(lg) or "soccer"
    ot, ov = spread_num(old.get("spread")); nt, nv = spread_num(new.get("spread"))
    if ot and nt and ot != nt and (ov or 0) != 0 and (nv or 0) != 0: return "favorite flipped"
    if ov is not None and nv is not None:
        d = abs(abs(ov) - abs(nv))
        if sp in ("bb", "fb") and d >= 1: return "spread moved"
        if sp == "fb":
            for k in (3, 7):
                if (abs(ov) < k) != (abs(nv) < k): return "spread crossed %d" % k
    a, b = fnum(old.get("total")), fnum(new.get("total"))
    if a is not None and b is not None:
        lim = 2 if sp == "bb" else 1 if sp == "fb" else 0.5
        if abs(a - b) >= lim: return "total moved"
    if sp in ("hk", "base", "soccer"):
        om, nm = old.get("ml") or {}, new.get("ml") or {}
        for side in ("away", "home"):
            x, y = fnum(om.get(side)), fnum(nm.get(side))
            if x is not None and y is not None and abs(x - y) >= 30: return "moneyline moved"
        x, y = fnum(om.get("home")), fnum(nm.get("home"))
        if x is not None and y is not None and (x < 0) != (y < 0): return "favorite flipped"
    return None

def why_rewrite(g, entry, facts, now, start, state):
    """Reasons Claude should (re)write this preview; empty list = leave the words alone."""
    why = []
    if not entry.get("summary") or not entry.get("long") or not entry.get("watch"): return ["new preview"]
    b = entry.get("basis")
    if b and b.get("v") != 2: return ["new preview"]
    if b:
        nb = basis_of(facts)
        mv = line_moved(g["league"], b, nb)
        if mv: why.append(mv)
        if sorted(b.get("injuries") or []) != nb["injuries"]: why.append("injuries changed")
        bt, nt = parse(b.get("start")), parse(nb.get("start"))
        if bt and nt and abs((bt - nt).total_seconds()) >= 60: why.append("start time moved")
    # news: hourly in the 3 hours before the start, every 4 hours otherwise; not during the game
    if state == "pre":
        na = parse(entry.get("newsAt")); mins = (start - now).total_seconds() / 60 if start else 9999
        gap = 60 if mins <= 180 else 240
        if not na or (now - na).total_seconds() / 60 >= gap - 5: why.append("news check")
    return why

# ---------- league extras ----------
def standings(lg, team_abbrs, conf_names):
    path = base(lg); sp = "nfl" if lg == "nfl" else None
    d = get(f"https://site.api.espn.com/apis/v2/sports/{path}/standings" + ("?level=3" if lg == "nfl" else ""))
    groups = []
    def walk(node):
        if node.get("children"):
            for c in node["children"]: walk(c)
        elif node.get("standings"): groups.append(node)
    walk(d)
    out = []
    for grp in groups:
        rows = []
        for e in grp["standings"].get("entries", []):
            st = {}
            for x in e.get("stats", []): st.setdefault(x.get("name"), x.get("displayValue"))
            t = e.get("team", {})
            if lg in SPORT and lg not in ("nhl",) and SPORT[lg] != "soccer":
                extra = st.get("gamesBehind")
            elif lg == "nhl": extra = (st.get("points") or "") + " pts"
            else: extra = (st.get("points") or "") + " pts"
            seed = st.get("playoffSeed") or st.get("rank") or ""
            rows.append({"seed": float(seed) if str(seed).replace(".", "").isdigit() else 999, "abbr": t.get("abbreviation"),
                         "team": t.get("shortDisplayName") or t.get("displayName"), "record": st.get("overall") or "", "extra": extra or ""})
        rows.sort(key=lambda r: r["seed"])
        for i, r in enumerate(rows): r["rank"] = i + 1; r.pop("seed")
        name = grp.get("abbreviation") if lg in ("nba", "nhl", "wnba") and grp.get("abbreviation") else grp.get("name")
        if lg in COLLEGE or lg == "nfl":
            if not any(r["abbr"] in team_abbrs for r in rows): continue
        out.append({"name": name, "rows": rows})
    return out

def poll(lg):
    d = get(f"https://site.api.espn.com/apis/site/v2/sports/{base(lg)}/rankings")
    rks = d.get("rankings") or []
    # the same poll the cards show (slates.RANK_POLL, Dec 1, 2026): football's playoff ranking when the feed has it, else AP
    pick = next((r for r in rks if lg == "ncaaf" and "playoff" in str(r.get("name", "")).lower()), None) or next((r for r in rks if r.get("type") == "ap"), None) or next((r for r in rks if "ap" in str(r.get("name", "")).lower()), None) or (rks[0] if rks else None)
    if not pick: return None, None
    rows = [{"rank": r.get("current"), "abbr": r.get("team", {}).get("abbreviation"), "team": r.get("team", {}).get("nickname") or r.get("team", {}).get("location"),
             "record": r.get("recordSummary", "")} for r in pick.get("ranks", [])[:25]]
    return pick.get("name"), rows

def league_news(lg):
    d = get(f"https://site.api.espn.com/apis/site/v2/sports/{base(lg)}/news")
    out = []
    for a in d.get("articles", []):
        url = ((a.get("links") or {}).get("web") or {}).get("href", "")
        if url.startswith("https") and a.get("headline"): out.append({"title": a["headline"], "source": "ESPN", "url": url})
        if len(out) >= 6: break
    return out

# ---------- team pages: Claude's take on DJ's teams (daily and after each game) and on teams he asks about ----------
PRO_ORDER = ["nfl", "nba", "mlb", "nhl", "mls", "epl", "wnba", "laliga", "seriea", "bundesliga", "ligue1", "ucl"]
_TEAMS = {}
def team_index(lg):
    if lg not in _TEAMS:
        d = get(f"https://site.api.espn.com/apis/site/v2/sports/{base(lg)}/teams?limit=1000")
        idx = {}
        for t in ((d.get("sports") or [{}])[0].get("leagues") or [{}])[0].get("teams", []):
            t = t.get("team", {}); idx[norm(t.get("displayName"))] = {"id": t.get("id"), "abbr": t.get("abbreviation", ""), "name": t.get("displayName")}
        _TEAMS[lg] = idx
    return _TEAMS[lg]

def resolve_team(entry):
    name, lg = parse_team(entry)
    for cand in ([lg] if lg else PRO_ORDER + ["ncaam"]):
        t = team_index(cand).get(norm(name))
        if t: return dict(t, league=cand, key=f"{cand}-{t['abbr'].lower()}")
    return None

def team_facts(t):
    lg, tid = t["league"], t["id"]; b = base(lg)
    info = get(f"https://site.api.espn.com/apis/site/v2/sports/{b}/teams/{tid}").get("team", {})
    sch = get(f"https://site.api.espn.com/apis/site/v2/sports/{b}/teams/{tid}/schedule").get("events", [])
    if lg not in SPORT:  # soccer lists upcoming fixtures separately
        seen = {e.get("id") for e in sch}
        sch += [e for e in get(f"https://site.api.espn.com/apis/site/v2/sports/{b}/teams/{tid}/schedule?fixture=true").get("events", []) if e.get("id") not in seen]
        # knockout games (MLS playoffs, cups) are only on the league scoreboard
        d0 = now_utc().astimezone(CT); d1 = (d0.replace(day=1) + datetime.timedelta(days=32))
        for m in (d0.strftime("%Y%m"), d1.strftime("%Y%m")):
            for e in get(f"https://site.api.espn.com/apis/site/v2/sports/{b}/scoreboard?dates={m}").get("events", []):
                cs = (e.get("competitions") or [{}])[0].get("competitors", [])
                if e.get("id") not in seen and any(str(x.get("team", {}).get("id")) == str(tid) for x in cs): seen.add(e.get("id")); sch.append(e)
    sch.sort(key=lambda e: e.get("date") or "")
    news = get(f"https://site.api.espn.com/apis/site/v2/sports/{b}/news?team={tid}&limit=8").get("articles", [])
    done, nxt = [], []
    for e in sch:
        c = (e.get("competitions") or [{}])[0]; st = (c.get("status") or {}).get("type", {}).get("state")
        me = next((x for x in c.get("competitors", []) if str(x.get("team", {}).get("id")) == str(tid)), None)
        op = next((x for x in c.get("competitors", []) if x is not me), None)
        if not me or not op: continue
        sc = lambda x: (x.get("score") or {}).get("displayValue") if isinstance(x.get("score"), dict) else x.get("score")
        row = {"event": e.get("id"), "date": e.get("date"), "opp": op.get("team", {}).get("displayName"), "home": me.get("homeAway") == "home"}
        if st == "post":
            row.update({"score": f"{sc(me)}-{sc(op)}", "result": "W" if me.get("winner") else "L" if op.get("winner") else "T"}); done.append(row)
        elif st == "pre":
            row["tv"] = [n for bc in c.get("broadcasts", []) for n in ([bc.get("media", {}).get("shortName")] if bc.get("media") else bc.get("names", [])) if n][:2]; nxt.append(row)
    rec = ((info.get("record") or {}).get("items") or [{}])[0].get("summary")
    sq_top, sq_hurt = squad(lg, tid) if lg not in SPORT else ([], [])
    return {"name": t["name"], "league": lg, "abbr": t["abbr"], "record": rec, "standing": info.get("standingSummary"),
            "recent": done[-6:], "upcoming": nxt[:3], **({"squad": sq_top, "injuries": sq_hurt} if lg not in SPORT else {}),
            "news": [{"title": a.get("headline"), "url": ((a.get("links") or {}).get("web") or {}).get("href"), "at": a.get("published")}
                     for a in news if ((a.get("links") or {}).get("web") or {}).get("href", "").startswith("https")][:6]}

def team_work(docs, now, sett, load, todo, out_facts):
    want = {}
    for entry in sett.get("teams") or []:
        t = resolve_team(entry)
        if t: want[t["key"]] = (t, "favorite")
    for key in load.get("teams") or []:
        if key in want: continue
        lg, _, ab = key.partition("-")
        if lg not in PATHS: continue
        t = next((dict(v, league=lg, key=key) for v in team_index(lg).values() if v["abbr"].lower() == ab), None)
        if t: want[key] = (t, "requested")
    if not want: return
    have = sb_get([f"teams/{k}" for k in want])
    for key, (t, kind) in want.items():
        f = team_facts(t)
        doc = have.get(f"teams/{key}") or {}
        last = (f["recent"][-1] or {}).get("event") if f["recent"] else None
        why = []
        if not doc.get("summary"): why.append("new")
        elif kind == "favorite":
            at = parse(doc.get("at"))
            if (doc.get("basis") or {}).get("last") != last: why.append("game since")
            elif not at or (now - at).total_seconds() > 20 * 3600: why.append("daily")
        if kind == "requested" and "new" not in why: why.append("requested")
        if why:
            f["basis"] = {"last": last}
            todo.append({"kind": "team", "key": key, "why": why}); out_facts["team:" + key] = f

# ---------- The Athletic: its public RSS feeds, by league (the app shows them next to ESPN's headlines) ----------
ATHLETIC = {"nba": "nba", "nfl": "nfl", "mlb": "mlb", "nhl": "nhl", "ncaaf": "college-football", "ncaam": "college-basketball",
            "ncaaw": "womens-college-basketball", "wnba": "wnba", "epl": "premier-league", "mls": "mls", "soccer": "football"}
def rss(url):
    import xml.etree.ElementTree as ET, html
    try:
        raw = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (slate)"}), timeout=20).read()
        root = ET.fromstring(raw)
    except Exception:
        return []
    out = []
    for it in root.iter("item"):
        t = (it.findtext("title") or "").strip(); l = (it.findtext("link") or "").strip()
        d = re.sub(r"<[^>]+>", "", html.unescape(it.findtext("description") or "")).strip()
        if t and l.startswith("https"): out.append({"title": html.unescape(t), "url": l, "source": "The Athletic", "at": it.findtext("pubDate") or "", "desc": d[:240]})
    return out

def athletic_work(now):
    have = sb_fields(["news/athletic"], ["updatedAt"]).get("news/athletic") or {}
    at = parse(have.get("updatedAt"))
    if at and (now - at).total_seconds() < 30 * 60: return
    doc = {"updatedAt": iso(now), "leagues": {}}
    for lg, slug in ATHLETIC.items():
        items = rss(f"https://www.nytimes.com/athletic/rss/{slug}/")
        if items: doc["leagues"][lg] = items[:40]
    if doc["leagues"]: sb_put("news/athletic", doc)
    print("athletic feeds:", {k: len(v) for k, v in doc["leagues"].items()})


# ---------- upcoming events catalog (Big events picker) ----------
CAT_PATHS = {"ncaam": ["basketball/mens-college-basketball&groups=50&limit=500"], "ncaaw": ["basketball/womens-college-basketball&groups=50&limit=500"],
             "ncaaf": ["football/college-football&groups=80&limit=500", "football/college-football&groups=81&limit=500"],
             "nfl": ["football/nfl"], "nba": ["basketball/nba"], "nhl": ["hockey/nhl"], "mlb": ["baseball/mlb"],
             "ucl": ["soccer/uefa.champions"], "uel": ["soccer/uefa.europa"], "facup": ["soccer/eng.fa"]}

def event_catalog(now):
    have = sb_fields(["events/catalog"], ["updatedAt"]).get("events/catalog") or {}
    at = parse(have.get("updatedAt"))
    if at and (now - at).total_seconds() < 20 * 3600: return
    today = now.astimezone(CT).date()
    urls = []
    for lg, paths in CAT_PATHS.items():
        for p in paths:
            path, _, extra = p.partition("&")
            for i in range(0, 46):   # every day for the next 45 days
                d = today + datetime.timedelta(days=i)
                urls.append((lg, f"https://site.api.espn.com/apis/site/v2/sports/{path}/scoreboard?dates={d.strftime('%Y%m%d')}" + ("&" + extra if extra else "")))
            for m in range(2, 6):    # then whole months further out (bowls, conference tournaments, March)
                y, mo = today.year + (today.month + m - 1) // 12, (today.month + m - 1) % 12 + 1
                urls.append((lg, f"https://site.api.espn.com/apis/site/v2/sports/{path}/scoreboard?dates={y}{mo:02d}" + ("&" + extra if extra else "")))
    with cf.ThreadPoolExecutor(12) as ex: res = list(ex.map(lambda u: (u[0], get(u[1], tries=2)), urls))
    cat = dict((have.get("events") or {}))
    seen = 0
    for lg, j in res:
        for ev in (j or {}).get("events", []):
            d = (parse(ev.get("date")) or now).astimezone(CT).date().isoformat()
            if d < today.isoformat(): continue
            for n in ((ev.get("competitions") or [{}])[0].get("notes") or []):
                name = str(n.get("headline") or "").split(" - ")[0].strip()
                if not name or not EVENT_RX.search(name) or re.search(r"group (play|stage)|flex game", name, re.I): continue
                k = name.lower(); e = cat.get(k) or {"name": name, "lg": [], "first": d, "last": d, "n": 0, "dates": []}
                if lg not in e["lg"]: e["lg"].append(lg)
                if e.get("seenRun") != iso(now): e["dates"] = [x for x in e.get("dates", []) if x < today.isoformat()]; e["seenRun"] = iso(now)
                if d not in e["dates"]: e["dates"].append(d)
                e["dates"] = sorted(e["dates"])[-40:]; up = [x for x in e["dates"] if x >= today.isoformat()]
                e["first"] = up[0] if up else e["first"]; e["last"] = max(e["last"], d); e["n"] = len(up); e["name"] = name
                cat[k] = e; seen += 1
    cutoff = (today - datetime.timedelta(days=400)).isoformat()
    cat = {k: v for k, v in cat.items() if v.get("last", "") >= cutoff}
    for v in cat.values(): v.pop("seenRun", None)
    sb_put("events/catalog", {"updatedAt": iso(now), "events": cat})
    print("event catalog:", len(cat), "events,", seen, "games with notes")

# ---------- main ----------
# ---- Moments: once each morning, the night before in four leagues (Claude writes it through the Slate worker)
MOMENT_LGS = ["nfl", "nba", "ncaam", "ncaaf", "epl", "nhl", "ncaaw", "ucl", "mlb", "wnba"]
MOMENT_SEASON = {"mlb": (3, 11), "wnba": (5, 10)}  # months; skipped by the morning run outside them
WORKER = "https://slate.djvillhard.workers.dev"

def moment_game(ev):
    c = (ev.get("competitions") or [{}])[0]; st = ((ev.get("status") or {}).get("type") or {})
    if st.get("state") != "post": return None
    sides = {}
    for t in [x for x in (c.get("competitors") or []) if x]:
        tm = t.get("team") or {}; rk = ((t.get("curatedRank") or {}).get("current")) or 99
        ld = []
        for cat in t.get("leaders") or []:
            for a in (cat.get("leaders") or [])[:1]:
                ld.append(f'{cat.get("abbreviation") or cat.get("name")}: {(a.get("athlete") or {}).get("shortName", "")} {a.get("displayValue", "")}')
        sides[t.get("homeAway")] = {"abbr": tm.get("abbreviation"), "name": tm.get("displayName"), "score": t.get("score"),
            "rank": rk if rk and rk < 26 else None, "record": ((t.get("records") or [{}])[0]).get("summary"), "won": bool(t.get("winner")), "leaders": ld[:4]}
    if "away" not in sides or "home" not in sides: return None
    odds = ((c.get("odds") or [{}])[0] or {}).get("details")
    notes = "; ".join(n.get("headline", "") for n in (c.get("notes") or []) if n.get("headline"))
    goals = []
    for d in c.get("details") or []:
        if d.get("scoringPlay"):
            goals.append(f'{(d.get("clock") or {}).get("displayValue", "")} {", ".join((a.get("displayName") or "") for a in d.get("athletesInvolved") or [])}')
    g = {"id": ev.get("id"), "away": sides["away"], "home": sides["home"], "final": st.get("detail"), "line": odds, "note": notes}
    if goals: g["goals"] = goals[:12]
    try: g["margin"] = abs(float(sides["away"]["score"]) - float(sides["home"]["score"]))
    except Exception: g["margin"] = 99
    return g

def moment_interest(g):
    s = 0
    if "OT" in str(g.get("final")) or "SO" in str(g.get("final")): s += 5
    if g["margin"] <= 3: s += 4
    elif g["margin"] <= 7: s += 2
    for side, other in (("away", "home"), ("home", "away")):
        r1, r2 = g[side]["rank"], g[other]["rank"]
        if r1: s += 2
        if g[side]["won"] and r2 and (not r1 or r1 > r2): s += 6
    return s

def moments_facts(lg, day, standouts):
    evs = [e for e in scoreboard_events(lg, day) if ct_day(parse(e.get("date"))) == day]
    games = [g for g in (moment_game(e) for e in evs) if g]
    if not games: return None
    games.sort(key=lambda g: -moment_interest(g))
    facts = {"night": day, "games": games[:40], "gameCount": len(games)}
    perf = ((standouts or {}).get("leagues") or {}).get(lg) or []
    facts["performers"] = [{k: r.get(k) for k in ("id", "name", "team", "pos", "line", "result", "opp")} for r in perf[:25]]
    if lg in ("nba", "ncaam"):  # every regular's line, so Claude can spot the off nights (and pick from many teams)
        lines = []
        path = "basketball/nba" if lg == "nba" else "basketball/mens-college-basketball"
        for g in games[:15 if lg == "nba" else 20]:
            sm = get(f"https://site.api.espn.com/apis/site/v2/sports/{path}/summary?event={g['id']}")
            for tb in ((sm.get("boxscore") or {}).get("players") or []):
                ab = (tb.get("team") or {}).get("abbreviation")
                for grp in tb.get("statistics") or []:
                    lab = grp.get("labels") or []
                    for a in grp.get("athletes") or []:
                        st = dict(zip(lab, a.get("stats") or []))
                        try: mins = int(str(st.get("MIN", "0")).split(":")[0] or 0)
                        except Exception: mins = 0
                        ath = a.get("athlete") or {}
                        if mins >= 18: lines.append(f'{ath.get("displayName")} [id {ath.get("id")}] {ab}: {st.get("MIN")} min, {st.get("PTS")} PTS, {st.get("REB")} REB, {st.get("AST")} AST, {st.get("FG")} FG, {st.get("3PT")} 3PT, {st.get("TO")} TO')
        facts["lines"] = lines[:220]
    if lg in ("nfl", "ncaaf"):  # every quarterback, runner and receiver who did something, so the off days show too
        lines = []
        path = "football/nfl" if lg == "nfl" else "football/college-football"
        for g in games[:16 if lg == "nfl" else 20]:
            sm = get(f"https://site.api.espn.com/apis/site/v2/sports/{path}/summary?event={g['id']}")
            per = {}
            for tb in ((sm.get("boxscore") or {}).get("players") or []):
                ab = (tb.get("team") or {}).get("abbreviation")
                for grp in tb.get("statistics") or []:
                    nm = grp.get("name"); lab = grp.get("labels") or []
                    if nm not in ("passing", "rushing", "receiving"): continue
                    for a in grp.get("athletes") or []:
                        ath = a.get("athlete") or {}; st = dict(zip(lab, a.get("stats") or []))
                        k = (ath.get("id"), ath.get("displayName"), ab); per.setdefault(k, [])
                        if nm == "passing": per[k].append(f'{st.get("C/ATT")} {st.get("YDS")} pass yds {st.get("TD")} TD {st.get("INT")} INT')
                        elif nm == "rushing": per[k].append(f'{st.get("CAR")} car {st.get("YDS")} rush yds {st.get("TD")} TD')
                        else: per[k].append(f'{st.get("REC")} rec {st.get("YDS")} yds {st.get("TD")} TD ({st.get("TGTS", "?")} tgt)')
            for (pid, name, ab), parts in per.items(): lines.append(f'{name} [id {pid}] {ab}: ' + "; ".join(parts))
        facts["lines"] = lines[:220]
    return facts

def ct_day(t): return t.astimezone(CT).date().isoformat() if t else ""

def moments_work(now, force_day=None, only=None):
    loc = now.astimezone(CT)
    if not force_day and loc.hour < 5: return
    day = force_day or (loc.date() - datetime.timedelta(days=1)).isoformat()
    d = sb_get([f"moments/{day}"])   # the night's player rankings only when a league below still needs its facts
    have = (d.get(f"moments/{day}") or {}).get("leagues") or {}
    mo = int(day[5:7])
    for lg in ([only] if only else [l for l in MOMENT_LGS if l not in MOMENT_SEASON or MOMENT_SEASON[l][0] <= mo <= MOMENT_SEASON[l][1]]):
        cur = have.get(lg) or {}
        if cur.get("at") or cur.get("none") or cur.get("ready"): continue
        w = cur.get("writing") or {}
        if w and not w.get("error") and (now - (parse(w.get("at")) or now)).total_seconds() < 900: continue
        if f"standouts/{day}" not in d: d[f"standouts/{day}"] = sb_get([f"standouts/{day}"]).get(f"standouts/{day}")
        facts = moments_facts(lg, day, d.get(f"standouts/{day}"))
        if not facts:
            # no games that night: point at the league's most recent night with games (written once, shared)
            back = None
            for k in range(1, 7):
                b = (datetime.date.fromisoformat(day) - datetime.timedelta(days=k)).isoformat()
                bd = sb_get([f"moments/{b}"]).get(f"moments/{b}") or {}
                bl = (bd.get("leagues") or {}).get(lg) or {}
                if bl.get("see"): back = bl["see"]; break
                if bl.get("at") and not bl.get("none"): back = b; break
                if bl.get("none"): continue
                if any(ct_day(parse(e.get("date"))) == b and ((e.get("status") or {}).get("type") or {}).get("state") == "post" for e in scoreboard_events(lg, b)):
                    back = b; moments_work(now, b, lg); break
            sb_put(f"moments/{day}", {"date": day, "leagues": {lg: ({"see": back} if back else {"none": True}) | {"at": iso(now)}}}, merge=True); continue
        if DRY: print("moments", lg, len(facts["games"]), "games"); continue
        # free part only: the facts Claude would need (kept for the app's "Write" button) and rule-picked wild finishes.
        # Claude's over/underachievers are written only when someone taps the button (they cost money).
        sb_put(f"mfacts/{day}-{lg}", {"date": day, "league": lg, "facts": facts, "at": iso(now)})
        sb_put(f"moments/{day}", {"date": day, "leagues": {lg: {"auto": {"games": auto_finishes(lg, facts["games"])}, "ready": iso(now)}}}, merge=True)
        print("moments ready", lg, day)

def auto_finishes(lg, games):
    """The night's 5 wildest games by rule: overtime, one-score finishes, upsets by rank or by the line."""
    soccer = lg in ("epl", "ucl")
    out = []
    for g in games:
        a, h = g["away"], g["home"]; w, l = (a, h) if a["won"] else (h, a) if h["won"] else (None, None)
        fin = str(g.get("final") or ""); ot = bool(re.search(r"\b(OT|SO|\d+OT)\b", fin))
        close = g["margin"] <= (1 if soccer or lg in ("nhl", "mlb") else 3); s = 0; tag = ""
        fav = None
        m = re.match(r"^([A-Z]{2,5})\s+-", str(g.get("line") or ""))
        if m: fav = m.group(1)
        upset = bool(w and l and ((l["rank"] and (not w["rank"] or w["rank"] > l["rank"])) or (fav and fav == l["abbr"])))
        if upset: s += 6; tag = "Upset"
        if ot: s += 5; tag = tag or "Overtime"
        if close: s += 4; tag = tag or "Thriller"
        if not tag: continue
        def nm(t): return (f"No. {t['rank']} " if t.get("rank") else "") + (t.get("name") or t.get("abbr") or "")
        sc = f"{a['abbr']} {a['score']}, {h['abbr']} {h['score']}"
        if w:
            why = f"{nm(w)} {'stunned' if upset else 'edged' if close else 'beat'} {nm(l)} {w['score']}-{l['score']}" + (" in overtime" if ot else "")
            if upset and fav == l["abbr"] and not l.get("rank"): why += f" as {'an underdog' if not soccer else 'the underdog'}"
            lead = (w.get("leaders") or [""])[0]
            if lead and not soccer and ": " in lead:
                cat, rest = lead.split(": ", 1); who, _, val = rest.rpartition(" ")
                if who and val: why += f". {who} led the way with {val} {cat.lower()}"
            why += "."
        else: why = f"{nm(a)} and {nm(h)} drew {a['score']}-{h['score']}."
        out.append((s, {"away": a["abbr"], "home": h["abbr"], "score": sc, "tag": tag, "why": why}))
    out.sort(key=lambda x: -x[0])
    return [x[1] for x in out[:5]]

def box_requests(now):
    """Box Office for any night and league, on request (the app's Build button): free stats, finishes and facts."""
    reg = (sb_get(["users/registry"]).get("users/registry") or {}).get("users") or {}
    docs = ["prefs/load"] + [f"u/{u.get('id')}/prefs/load" for u in reg.values() if u.get("id") and u.get("id") != "dj"]
    got = sb_get(docs)
    for path in docs:
        d = got.get(path) or {}; reqs = [r for r in d.get("box") or [] if r and re.match(r"^\d{4}-\d{2}-\d{2}$", str(r.get("date"))) and r.get("lg") in MOMENT_LGS]
        if not reqs: continue
        today = now.astimezone(CT).date().isoformat()
        for r in reqs[:6]:
            day, lg = r["date"], r["lg"]
            if day >= today: continue
            st = sb_get([f"standouts/{day}"]).get(f"standouts/{day}") or {}
            if lg in ("nba", "wnba", "ncaam", "ncaaw", "nhl", "nfl", "ncaaf", "mlb") and not (st.get("final") and lg in (st.get("leagues") or {})):
                out = f"/tmp/standouts-{day}.json"
                rr = subprocess.run([sys.executable, os.path.join(HERE, "standouts.py"), day, out], capture_output=True, text=True)
                if rr.returncode == 0 and os.path.exists(out):
                    data = json.load(open(out))
                    if data.get("leagues"): sb_put(f"standouts/{day}", data)
            try: moments_work(now, day, lg)
            except Exception as e: print("box build failed", day, lg, e)
            print("box built", day, lg)
        cur = sb_get([path]).get(path) or {}
        done = {(r["date"], r["lg"]) for r in reqs[:6]}
        cur["box"] = [r for r in cur.get("box") or [] if (r.get("date"), r.get("lg")) not in done]
        sb_put(path, cur)

def pick_game(SL, today, dj=None):
    """DJ's own choice first (scripts/gotd.py); without one, or if it can't be used, Slate's pick as always."""
    try:
        import gotd as GP
        p = GP.settle(SL, today, dj)
        if p: print("game of the day", today, p, "(DJ's pick)")
    except Exception as e: print("DJ's game of the day failed", today, e)
    try:
        p = SL.game_of_day(today)
        if p: print("game of the day", today, p)
    except Exception as e: print("game of the day failed", today, e)

def game_options(SL, today):
    try:
        import gotd as GP
        print("game of the day options", GP.write_options(SL, today))
    except Exception as e: print("game of the day options failed", today, e)

def big_games(SL, today, picks, morning):
    try:
        b = SL.big_days(today, picks, morning)
        if b: print("big games", b)
    except Exception as e: print("big games failed", today, e)

def slates_work(now):
    """Day documents (every game) from ESPN, free: each morning after 4 AM, and right away for dates DJ asks to load."""
    import slates as SL
    loc = now.astimezone(CT); today = loc.date().isoformat()
    d = sb_get(["prefs/load", "users/gotd-picks"]); d.update(sb_fields([f"slates/{today}"], ["updatedAt", "gotd"]))
    load = d.get("prefs/load") or {}
    want = sorted(set((load.get("dates") or []) + (load.get("loading") or [])))
    if want:
        SL.run(want, True)
        cur = sb_get(["prefs/load"]).get("prefs/load") or {}
        cur["dates"] = [x for x in cur.get("dates") or [] if x not in want]; cur["loading"] = [x for x in cur.get("loading") or [] if x not in want]
        sb_put("prefs/load", cur)
    picks = (d.get("users/gotd-picks") or {}).get("days") or {}; dj = picks.get(today)   # DJ's Game of the day for today, if he picked one
    up = parse((d.get(f"slates/{today}") or {}).get("updatedAt"))
    morning = loc.replace(hour=4, minute=0, second=0, microsecond=0)
    if loc.hour >= 4 and (not up or up < morning):
        SL.run([(loc.date() + datetime.timedelta(days=k)).isoformat() for k in range(4)], False)
        pick_game(SL, today, dj)
        game_options(SL, today)
        big_games(SL, today, picks, True)
        return
    on = (d.get(f"slates/{today}") or {}).get("gotd")
    if loc.hour >= 4 and (SL.gotd_due(on) or (dj and dj.get("id") != on.get("id"))): pick_game(SL, today, dj)
    if loc.hour >= 4 and (sb_fields(["users/gotd-options"], ["for", "rule"]).get("users/gotd-options") or {}) != {"for": today, "rule": SL.GOTD_RULE}: game_options(SL, today)
    # start times between builds (Nov 30, 2026): ESPN sets or moves kickoffs during the day, and a day built at 4 AM kept the old
    # time until the next morning. Two of today's four built days per tick, so each is checked about every 20 minutes
    pair = (loc.hour * 6 + loc.minute // 10) % 2
    # a game ESPN moved to another day goes there on the same check (4.75.0); today's games are looked at every time
    gone = []
    if loc.minute < 10:
        try:
            w = SL.waiting()
            if w: print("postponed games placed", "; ".join(w)); gone += w
        except Exception as e: print("postponed check failed", e)
    for k in sorted({0, pair, pair + 2}):
        day = (loc.date() + datetime.timedelta(days=k)).isoformat()
        try:
            mv = SL.starts(day, gone)
            if mv: print("start times moved", day, "; ".join(mv))
        except Exception as e: print("start time check failed", day, e)
        # college ranks the same way (Dec 1, 2026): a new AP poll (football Sunday afternoon, hoops Monday) reaches the saved games
        # within about 20 minutes, instead of the next 4 AM build (Nov 30: UConn showed No. 10 all evening after dropping to 16)
        try:
            rk = SL.ranks([day])
            if rk: print("ranks updated", day, "; ".join(rk))
        except Exception as e: print("rank check failed", day, e)
    if gone and loc.hour >= 4:   # the day it left may need a new Game of the day, and DJ's picker and Explore show where it is now
        if SL.gotd_due((SL.sb_get([f"slates/{today}"]).get(f"slates/{today}") or {}).get("gotd")): pick_game(SL, today, None)
        game_options(SL, today)
    # Explore's big games (slates/big), after today's pick, start times and ranks are in: once an hour, or right away when a day is missing
    # or its Game of the day changed (tomorrow's games are about 200 KB, so they aren't read every ten minutes just for this)
    tom = (loc.date() + datetime.timedelta(days=1)).isoformat(); gid = ((SL.sb_get([f"slates/{today}"]).get(f"slates/{today}") or {}).get("gotd") or {}).get("id")
    if gone or loc.minute < 10 or SL.big_stale({today: gid, tom: (picks.get(tom) or {}).get("id")}): big_games(SL, today, picks, loc.hour >= 4)
    # days loaded in full ahead of time (their own college documents) get fresh records at least every 6 hours (Nov 20, 2026:
    # SIUE's women showed 2-1 from a Nov 11 load while they were 4-2). Checked every tick; one day per tick, oldest first
    ahead = [(loc.date() + datetime.timedelta(days=k)).isoformat() for k in range(2, 8)]
    docs = sb_fields([f"slates/{x}-{lg}" for x in ahead for lg in ("ncaam", "ncaaw", "ncaaf")], ["updatedAt"])
    stale = sorted({p.split("/")[1][:10] for p, v in docs.items() if (parse((v or {}).get("updatedAt")) or now) < now - datetime.timedelta(hours=6)})
    if stale: SL.run(stale[:1], False); print("refreshed early-loaded day", stale[0])

def main():
    if not KEY: sys.exit("SUPABASE_SECRET is not set")
    now = now_utc()
    D = (now.astimezone(CT) - datetime.timedelta(hours=4)).date().isoformat()
    TODAY = now.astimezone(CT).date().isoformat()
    YEST = (now.astimezone(CT).date() - datetime.timedelta(days=1)).isoformat()
    PREV = (datetime.date.fromisoformat(D) - datetime.timedelta(days=1)).isoformat()
    slate_paths = [f"slates/{D}", f"slates/{D}-ncaam", f"slates/{D}-ncaaw", f"slates/{D}-ncaaf"]
    docs = sb_get(slate_paths + [f"scores/{D}", f"previews/{D}", f"previews/{PREV}", f"scores/{PREV}", "prefs/notify", "prefs/load",
                                 f"mine/lineup-{D}", f"mine/user-lineup-{D}", "mine/user-settings", f"work/{D}"])
    # the player rankings are only checked for "final" and "updatedAt" here (step 6): those two fields, not 100+ KB each
    docs.update(sb_fields([f"standouts/{YEST}", f"standouts/{TODAY}", f"standouts/{D}"], ["final", "updatedAt"]))
    try:  # the day documents just read are handed to the start-time and rank checks (slates_work), so they aren't read again
        import slates as SL; SL.remember({p: docs.get(p) for p in slate_paths})
    except Exception as e: print("slates memo", e)
    games, seen = [], set()
    for p in slate_paths:
        for g in (docs.get(p) or {}).get("games") or []:
            if not g or not g.get("id") or not g.get("home"): continue
            k = (g["league"] + "|" + g["away"] + "|" + g["home"] + "|" + str(g.get("start"))[:13]).lower()
            if g["id"] in seen or k in seen: continue
            seen.add(g["id"]); seen.add(k); games.append(g)
    byid = {g["id"]: g for g in games}
    # the app keeps its own copies (mine/user-...): those are what DJ sees, so they win
    sett = docs.get("mine/user-settings") or docs.get("prefs/notify") or {}
    teams = sett.get("teams") or []
    lineup = docs.get(f"mine/user-lineup-{D}") or docs.get(f"mine/lineup-{D}")
    slate = compute_slate(games, sett.get("rules"), teams, lineup, sett.get("players"))
    # other people's slates (users/registry → u/<id>/mine/...) also get odds and facts
    reg = (sb_get(["users/registry"]).get("users/registry") or {}).get("users") or {}
    uids = sorted({u.get("id") for u in reg.values() if u.get("id") and u.get("id") != "dj"})
    others = []; people = [{"prefix": "", "slate": slate, "mine": None, "customs": (lineup or {}).get("custom") or []}]
    if uids:
        ud = sb_get([f"u/{i}/mine/user-settings" for i in uids] + [f"u/{i}/mine/user-lineup-{D}" for i in uids])
        for i in uids:
            us = ud.get(f"u/{i}/mine/user-settings") or {}
            extra = compute_slate(games, us.get("rules"), us.get("teams") or [], ud.get(f"u/{i}/mine/user-lineup-{D}"), us.get("players"))
            others += [x for x in extra[:12] if x not in slate and x not in others]
            people.append({"prefix": f"u/{i}/", "slate": extra, "mine": my_team_ids(games, us.get("teams") or []),
                           "customs": (ud.get(f"u/{i}/mine/user-lineup-{D}") or {}).get("custom") or []})
    load = docs.get("prefs/load") or {}
    requested = [i for i in (load.get("previews") or []) if load.get("previewDate") == D and i in byid and i not in slate]
    mine = my_team_ids(games, teams)
    print(f"D={D} games={len(games)} slate={len(slate)} requested={len(requested)} myteams={len(mine)}")

    # ---- 1. scores for every league with a game today
    leagues = sorted({g["league"] for g in games if g["league"] in PATHS})
    with cf.ThreadPoolExecutor(8) as ex: evmap = dict(zip(leagues, ex.map(lambda lg: scoreboard_events(lg, D), leagues)))
    old_scores = (docs.get(f"scores/{D}") or {}).get("games") or {}
    sc = dict(old_scores); state = {}; evs = {}; ended = []
    for g in games:
        ev = find_event(g, evmap.get(g["league"], []))
        if not ev: continue
        evs[g["id"]] = ev
        st, det = ev_state(ev); state[g["id"]] = st
        if st in ("in", "post"):
            a, h = ev_scores(ev); was = old_scores.get(g["id"]) or {}
            sc[g["id"]] = {"a": a, "h": h, "state": st, "detail": det, **reds_of(ev)}
            if st == "post" and was.get("end"): sc[g["id"]]["end"] = was["end"]
            elif st == "post" and was.get("state") == "in": ended.append(g)  # just finished: when, below
            if g.get("flip"): sc[g["id"]]["flip"] = True
        elif st == "pre":
            et, gt = parse(ev.get("date")), parse(g.get("start")); e = {"state": "pre"}
            if et and gt and abs((et - gt).total_seconds()) >= 60: e["start"] = iso(et)
            if g.get("flip"): e["flip"] = True
            if len(e) > 1: sc[g["id"]] = e
            elif g["id"] in sc and sc[g["id"]].get("state") == "pre": sc.pop(g["id"])
    # the slate keeps a finished game in its spot for 10 minutes (DJ, Dec 27, 2026), so save when it ended
    if ended:
        with cf.ThreadPoolExecutor(4) as ex:
            for g, t in zip(ended, ex.map(lambda g: ended_at(g["league"], evs[g["id"]], now), ended)): sc[g["id"]]["end"] = t
    if sc != old_scores or f"scores/{D}" not in docs:
        sb_put(f"scores/{D}", {"date": D, "updatedAt": iso(now), "games": sc})
    for i, s in sc.items(): state.setdefault(i, s.get("state"))
    # yesterday's games still marked in progress (a late game that ended after the run for that date stopped):
    # finish them from ESPN so the app doesn't show "4th quarter" the next morning
    try:
        prev_sc = (docs.get(f"scores/{PREV}") or {}).get("games") or {}
        stuck = [i for i, e in prev_sc.items() if (e or {}).get("state") == "in"]
        if stuck:
            pp = [f"slates/{PREV}", f"slates/{PREV}-ncaam", f"slates/{PREV}-ncaaw", f"slates/{PREV}-ncaaf"]
            pd = sb_get(pp); pg = {}
            for p2 in pp:
                for g in (pd.get(p2) or {}).get("games") or []:
                    if g and g.get("id") in stuck: pg[g["id"]] = g
            lgs = sorted({g["league"] for g in pg.values() if g["league"] in PATHS})
            with cf.ThreadPoolExecutor(4) as ex: pm = dict(zip(lgs, ex.map(lambda lg: scoreboard_events(lg, PREV), lgs)))
            new = dict(prev_sc)
            for i, g in pg.items():
                ev = find_event(g, pm.get(g["league"], []))
                if not ev: continue
                st, det = ev_state(ev)
                if st in ("in", "post"):
                    a, h = ev_scores(ev); new[i] = dict(new[i], a=a, h=h, state=st, detail=det, **reds_of(ev))
            if new != prev_sc:
                sb_put(f"scores/{PREV}", {"date": PREV, "updatedAt": iso(now), "games": new})
                docs[f"scores/{PREV}"] = {"games": new}
    except Exception as e:
        print("prev scores:", e)

    # ---- 2. facts and odds for the games that get previews
    focus = slate[:12] + others + requested
    def start_of(i):
        s = sc.get(i, {}); return parse(s.get("start")) if s.get("state") == "pre" and s.get("start") else parse(byid[i].get("start"))
    pre_focus = [i for i in focus if i in evs and state.get(i) != "post"]
    with cf.ThreadPoolExecutor(6) as ex: facts = dict(zip(pre_focus, ex.map(lambda i: summary_facts(byid[i], evs[i]), pre_focus)))
    pv_doc = docs.get(f"previews/{D}") or {}; pv = pv_doc.get("games") or {}
    patch = {}
    for i, f in facts.items():
        e = pv.get(i) or {}
        if f.get("odds") and f["odds"] != e.get("odds") and state.get(i) == "pre": patch.setdefault(i, {})["odds"] = f["odds"]
        if e.get("summary") and not e.get("basis"): patch.setdefault(i, {})["basis"] = basis_of(f)  # first time: treat as current
    # every other game that already shows a line (asked for earlier, or no longer in the top 12) keeps it current
    # up to kickoff from the scoreboard ESPN already sent (DJ, Nov 30, 2026: Oklahoma at Missouri kept an old line)
    for i, e in pv.items():
        if i in facts or i not in evs or state.get(i) != "pre" or not e.get("odds"): continue
        o = odds_of(byid[i], ((evs[i].get("competitions") or [{}])[0].get("odds") or [None])[0])
        if o and o != e.get("odds"): patch.setdefault(i, {})["odds"] = o

    # ---- 3. recaps: freeze 50 minutes after writing; flag missing ones
    todo = []
    def recap_pass(day, doc, out_patch, ids, states):
        for i in ids:
            e = (doc.get("games") or {}).get(i) or {}
            if states.get(i) != "post": continue
            r = e.get("recap")
            if r and not r.get("final"):
                ea = parse(r.get("endedAt"))
                if ea and (now - ea).total_seconds() >= 50 * 60: out_patch.setdefault(i, {})["recap"] = {"final": True}
            elif not r: todo.append({"date": day, "id": i, "why": ["recap"]})
    recap_pass(D, pv_doc, patch, focus, state)
    # last night's late finishers (after the run that covered that date stopped)
    prev_doc = docs.get(f"previews/{PREV}") or {}; prev_patch = {}; prev_games = {}
    prev_scores = (docs.get(f"scores/{PREV}") or {}).get("games") or {}
    prev_ids = [i for i, e in (prev_doc.get("games") or {}).items() if not e.get("recap") or not e["recap"].get("final")]
    if prev_ids:
        recap_pass(PREV, prev_doc, prev_patch, prev_ids, {i: (prev_scores.get(i) or {}).get("state") for i in prev_ids})
    if prev_patch: sb_put(f"previews/{PREV}", {"games": prev_patch}, merge=True)

    # ---- 4. what Claude should write
    work_facts = {}
    for i in focus:
        if state.get(i) == "post" or i not in facts: continue
        e = dict(pv.get(i) or {}); e.update(patch.get(i, {}))
        why = why_rewrite(byid[i], e, facts[i], now, start_of(i), state.get(i) or "pre")
        if why: todo.append({"date": D, "id": i, "why": why}); work_facts[i] = facts[i]
    for t in todo:
        if t["why"] == ["recap"]: work_facts.setdefault(t["id"], {"event": (evs.get(t["id"]) or {}).get("id"), "league": byid.get(t["id"], {}).get("league")})
    KEEP = ("league", "start", "away", "home", "awayShort", "homeShort", "awayAbbr", "homeAbbr", "awayRank", "homeRank", "awayRecord", "homeRecord",
            "awayStanding", "homeStanding", "awayConf", "homeConf", "tv", "note", "neutral")
    for i in work_facts:
        if "odds" in work_facts[i] or "injuries" in work_facts[i]: work_facts[i]["basis"] = basis_of(work_facts[i])
        g = byid.get(i) or (prev_games.get(i) if i in prev_games else None)
        if g: work_facts[i]["game"] = {k: g[k] for k in KEEP if g.get(k) not in (None, "", [])}

    # ---- 5. league extras (standings, poll, news) every 3 hours per league
    lg_patch = {}
    focus_leagues = sorted({byid[i]["league"] for i in focus if i in byid})
    old_lg = pv_doc.get("leagues") or {}
    for lg in focus_leagues:
        at = parse((old_lg.get(lg) or {}).get("updatedAt"))
        if at and (now - at).total_seconds() < 3 * 3600: continue
        ab = {abbr(byid[i], s) for i in focus if i in byid and byid[i]["league"] == lg for s in ("away", "home")}
        x = {"updatedAt": iso(now)}
        stn = standings(lg, ab, set()) if lg in PATHS else []
        if stn: x["standings"] = stn
        if lg in COLLEGE:
            nm, rows = poll(lg)
            if rows: x["poll"] = rows; x["pollName"] = nm
        nw = league_news(lg)
        if nw: x["news"] = nw
        lg_patch[lg] = x
    if patch or lg_patch:
        body = {"date": D}
        if patch: body["games"] = patch
        if lg_patch: body["leagues"] = lg_patch
        sb_put(f"previews/{D}", body, merge=True)

    # ESPN team ids for the app's team pages (ESPN's team list can't be read from a web page directly)
    ids_doc = sb_fields(["code/teamids"], ["at"]).get("code/teamids") or {}
    at = parse(ids_doc.get("at"))
    if not at or (now - at).total_seconds() > 3 * 86400:
        allids = {"at": iso(now)}
        for lg in PATHS:
            idx = team_index(lg)
            if idx: allids[lg] = {k: [v["id"], v["abbr"]] for k, v in idx.items()}
        if len(allids) > 5: sb_put("code/teamids", allids)
    # team summaries: checked once an hour (and right away when DJ asks for one)
    old_w = docs.get(f"work/{D}") or {}
    t_at = parse(old_w.get("teamsAt"))
    teams_at = old_w.get("teamsAt")
    if not t_at or (now - t_at).total_seconds() > 55 * 60 or (load.get("teams") and not any(t.get("kind") == "team" for t in old_w.get("todo", []))):
        team_work(docs, now, sett, load, todo, work_facts); teams_at = iso(now)
    else:  # keep the team items from the last hourly check until they're written
        for t in old_w.get("todo", []):
            if t.get("kind") == "team":
                d0 = sb_get([f"teams/{t['key']}"]).get(f"teams/{t['key']}") or {}
                f0 = (old_w.get("facts") or {}).get("team:" + t["key"]) or {}
                if (d0.get("basis") or {}).get("last") != (f0.get("basis") or {}).get("last") or not d0.get("summary") or "requested" in t["why"] and t["key"] in (load.get("teams") or []):
                    todo.append(t); work_facts["team:" + t["key"]] = f0
    work = {"date": D, "updatedAt": iso(now), "teamsAt": teams_at, "slate": slate, "requested": requested, "myTeams": mine,
            "loadDates": load.get("dates") or [], "todo": todo, "facts": work_facts}
    old_work = docs.get(f"work/{D}") or {}
    if {k: v for k, v in old_work.items() if k != "updatedAt"} != {k: v for k, v in work.items() if k != "updatedAt"} or not old_work or \
            (now - (parse(old_work.get("updatedAt")) or now)).total_seconds() > 1800:
        sb_put(f"work/{D}", work)

    try: athletic_work(now)
    except Exception as e: print("athletic failed", e)
    # The Athletic newsletters: checked by the Worker cron now (worker/newsletters.js)
    try: event_catalog(now)
    except Exception as e: print("event catalog failed", e)

    # ---- 6. player rankings
    days = []
    # 3.100.8: a "final" written during that same day (Central time) can be missing the night games (Nov 17: written at
    # 3:23 PM with 4 games), so yesterday gets one more run the next day, which then stamps it with the next day's date
    sy = docs.get(f"standouts/{YEST}") or {}
    sy_at = parse(sy.get("updatedAt"))
    if not sy.get("final") or not sy_at or sy_at.astimezone(CT).date().isoformat() <= YEST: days.append(YEST)
    for d in sorted({TODAY, D}):
        if d == YEST: continue
        started = any((sc.get(g["id"]) or {}).get("state") in ("in", "post") for g in games if g["league"] in ("nba", "wnba", "ncaam", "ncaaw", "nhl", "nfl", "ncaaf", "mlb")) if d == D else False
        if started and not (docs.get(f"standouts/{d}") or {}).get("final"): days.append(d)
    for d in days:
        out = f"/tmp/standouts-{d}.json"
        r = subprocess.run([sys.executable, os.path.join(HERE, "standouts.py"), d, out], capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(out):
            data = json.load(open(out))
            if data.get("leagues"): sb_put(f"standouts/{d}", data)
        else: print("standouts failed", d, r.stderr[-300:])

    print("todo:", [(t.get("id") or t.get("key"), t["why"]) for t in todo])
    # ---- 7. phone alerts: Slate's server sends them every minute (worker cron); it reads who follows what from here
    try:
        people[0]["mine"] = mine
        slim = {}
        for g in games:
            e = {k: g[k] for k in ("league", "start", "away", "home", "awayShort", "homeShort", "awayAbbr", "homeAbbr", "awayRank", "homeRank") if g.get(k) not in (None, "")}
            e["tv"] = (g.get("tv") or [])[:1]
            ev = evs.get(g["id"])
            if ev: e["ev"] = ev.get("id")
            if g.get("flip"): e["flip"] = True
            if g.get("on"): e["on"] = g["on"]
            slim[g["id"]] = e
        aset = {"date": D, "people": people, "games": slim}
        # compared by a fingerprint saved with it (Dec 2, 2026), so the whole list (40+ KB) isn't read back every 10 minutes
        sig = hashlib.sha1(json.dumps(aset, sort_keys=True).encode()).hexdigest()[:16]
        old = sb_fields([f"alertsets/{D}"], ["sig"]).get(f"alertsets/{D}") or {}
        if old.get("sig") != sig: sb_put(f"alertsets/{D}", dict(aset, updatedAt=iso(now), sig=sig))
    except Exception as e: print("alertsets error", e)
    try: moments_work(now)
    except Exception as e: print("moments error", e)
    try: slates_work(now)
    except Exception as e: print("slates error", e)
    try: box_requests(now)
    except Exception as e: print("box requests error", e)
    try:  # once an hour: are ESPN's feeds still shaped the way the app expects? (scripts/feedcheck.py)
        import feedcheck; feedcheck.run(sb_get, sb_put, iso(now))
    except Exception as e: print("feed check error", e)
    try:  # full-game highlight videos for finished games (scripts/videos.py, Web 3.212.0)
        import videos
        videos.run(now, games, state, set(focus), sb_get, sb_put, D, iso)
        videos.run(now, [], {}, set(), sb_get, sb_put, PREV, iso, max_search=4)   # last night's slate games still waiting
    except Exception as e: print("videos error", e)
    try:  # the newest iPhone app version ready in TestFlight, for the update banner (scripts/appbuild.py, Web 3.268.2)
        import appbuild; appbuild.run(now, sb_fields, sb_put)
    except Exception as e: print("app build error", e)
    try:  # Premier League players who are out or a doubt, from the league's own fantasy game (scripts/eplnews.py, Web 3.309.0)
        import eplnews; eplnews.run(now, games, sb_get, sb_put)
    except Exception as e: print("epl team news error", e)
    try:  # what a win in its next game clinches for each NFL team (scripts/nflclinch.py)
        import nflclinch; nflclinch.run(now, sb_fields, sb_put, iso)
    except Exception as e: print("nfl clinch error", e)
    try:  # every club's soccer numbers for league ranks on team pages, once an hour (scripts/soctranks.py, Web 3.288.0)
        import soctranks; soctranks.run(now, sb_fields, sb_put, iso)
    except Exception as e: print("soccer ranks error", e)
    try:  # every player's season numbers for Compare players on the Stats page (scripts/cmpstats.py, Web 4.57.0)
        import cmpstats; cmpstats.run(now, sb_fields, sb_put, iso)
    except Exception as e: print("compare error", e)
    # heartbeat (Dec 16, 2026): the Project status page turns red when this run is more than 30 minutes late
    try:  # Explore's cards about today: birthdays, milestones, this day (scripts/today.py, Web 4.21.0)
        import today; today.run(now, sb_get, sb_fields, sb_put, iso)
    except Exception as e: print("today cards error", e)
    try:  # yesterday's best plays, for everyone to rank (scripts/bestplays.py, Web 4.49.0)
        import bestplays; bestplays.run(now, sb_fields, sb_put, sys.modules[__name__])
    except Exception as e: print("best plays error", e)
    sb_put("stats/tick", {"at": iso(now), "games": len(games)})
    print("writes:", WRITES or "none")

if __name__ == "__main__":
    if "--moments" in sys.argv:  # python tick.py --moments 2026-11-10
        moments_work(now_utc(), sys.argv[sys.argv.index("--moments") + 1])
    else:
        try: main()
        except SupabaseDown as e:  # Supabase didn't answer three times: skip this run quietly, the next one is 10 minutes away
            print(f"::warning::Supabase didn't answer, skipped this tick: {e}"); sys.exit(0)
