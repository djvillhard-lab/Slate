"""Slate day documents: every game for a date, built straight from ESPN. Free (runs on GitHub).

Replaces the Claude "morning slate" run. Writes, per date:
  slates/<date>            pro, soccer and international games
  slates/<date>-ncaam|ncaaw|ncaaf   every D-I basketball and FBS + FCS football game
For dates beyond the next two days, only slates/<date> is written, with the college games that are on
national TV, have a ranked team, or involve one of DJ's teams.

  python3 slates.py                    today and the next three days (Central)
  python3 slates.py 2026-11-14 ...     exactly those dates, all four documents, plus scores for past dates
  add --dry to print instead of writing
Needs SUPABASE_SECRET. Standard library only.
"""
import copy, json, os, sys, re, datetime, urllib.request, concurrent.futures as cf
from zoneinfo import ZoneInfo

CT = ZoneInfo("America/Chicago"); ET = ZoneInfo("America/New_York"); UTC = datetime.timezone.utc
SB = "https://xpkzcdaawaqiqgwkkwst.supabase.co"
KEY = os.environ.get("SUPABASE_SECRET", "")
DRY = "--dry" in sys.argv

FEEDS = {
    "nfl": ["football/nfl"], "nba": ["basketball/nba"], "wnba": ["basketball/wnba"], "nhl": ["hockey/nhl"], "mlb": ["baseball/mlb"],
    "mls": ["soccer/usa.1"], "epl": ["soccer/eng.1"], "ucl": ["soccer/uefa.champions"], "uel": ["soccer/uefa.europa"],
    "laliga": ["soccer/esp.1"], "seriea": ["soccer/ita.1"], "bundesliga": ["soccer/ger.1"], "ligue1": ["soccer/fra.1"], "facup": ["soccer/eng.fa"],
    "intl": ["soccer/fifa.friendly", "soccer/uefa.nations", "soccer/concacaf.nations.league", "soccer/uefa.euroq", "soccer/fifa.worldq.uefa",
             "soccer/fifa.worldq.conmebol", "soccer/fifa.worldq.concacaf", "soccer/concacaf.gold", "soccer/conmebol.america", "soccer/fifa.world"],
    "ncaaf": ["football/college-football&groups=80&limit=500", "football/college-football&groups=81&limit=500"],
    "ncaam": ["basketball/mens-college-basketball&groups=50&limit=500"],
    "ncaaw": ["basketball/womens-college-basketball&groups=50&limit=500"],
}
PROS = {"nfl", "nba", "wnba", "nhl", "mlb"}
COLLEGE = {"ncaaf", "ncaam", "ncaaw"}
SOCCER = {"mls", "epl", "ucl", "uel", "laliga", "seriea", "bundesliga", "ligue1", "facup", "intl"}
NATIONS = ["united states", "usa", "argentina", "brazil", "france", "england", "spain", "germany", "portugal", "netherlands", "italy",
           "belgium", "croatia", "uruguay", "mexico", "colombia", "morocco", "japan", "switzerland", "denmark", "canada", "senegal",
           "south korea", "korea republic"]
NATIONAL_TV = {"ESPN", "ESPN2", "ESPNU", "ABC", "FOX", "FS1", "FS2", "CBS", "CBSSN", "NBC", "USA", "TNT", "truTV", "TBS", "BTN",
               "SEC Network", "ACC Network", "CW", "Peacock"}
RENAME = {"CBS Sports Network": "CBSSN", "CBS Sports Net": "CBSSN", "USA Net": "USA", "USA Network": "USA", "SECN": "SEC Network",
          "ACCN": "ACC Network", "Big Ten Network": "BTN", "B1G Network": "BTN", "Fox": "FOX", "NHL Net": "NHL Network", "NBA TV": "NBA TV",
          "truTV": "truTV", "TRUTV": "truTV", "Tru TV": "truTV", "HBO Max": "HBO Max", "Max": "HBO Max", "Prime Video": "Prime Video",
          "Amazon Prime Video": "Prime Video", "Apple TV+": "Apple TV", "Paramount+": "Paramount+", "ESPN Unlimited": "ESPN+",
          "The CW": "CW", "Tele": "Telemundo", "CW Network": "CW", "MLB Net": "MLB Network", "NFL Net": "NFL Network"}
LINEAR = ["ABC", "CBS", "NBC", "FOX", "ESPN", "ESPN2", "ESPNU", "ESPNEWS", "TNT", "TBS", "truTV", "FS1", "FS2", "CBSSN", "USA", "NBA TV",
          "NHL Network", "MLB Network", "NFL Network", "BTN", "SEC Network", "ACC Network", "CW", "Universo", "Telemundo"]
CONF = {"America East Conference": "America East", "American Conference": "AAC", "Atlantic 10 Conference": "A-10", "Atlantic Coast Conference": "ACC",
        "Atlantic Sun Conference": "ASUN", "Big 12 Conference": "Big 12", "Big East Conference": "Big East", "Big Sky Conference": "Big Sky",
        "Big South Conference": "Big South", "Big Ten Conference": "Big Ten", "Big West Conference": "Big West", "Coastal Athletic Association": "CAA",
        "Conference USA": "CUSA", "FBS Independents": "Independent", "FCS Independents": "Independent", "Horizon League": "Horizon", "Ivy League": "Ivy",
        "Metro Atlantic Athletic Conference": "MAAC", "Metro Conference": "MAAC", "Mid-American Conference": "MAC", "Mid-Eastern Athletic Conference": "MEAC",
        "Missouri Valley Conference": "MVC", "Missouri Valley Football Conference": "MVFC", "Mountain West Conference": "MWC", "Northeast Conference": "NEC",
        "Ohio Valley Conference": "OVC", "Pac-12 Conference": "Pac-12", "Patriot League": "Patriot", "Pioneer Football League": "Pioneer",
        "Southeastern Conference": "SEC", "Southern Conference": "SoCon", "Southland Conference": "Southland", "Southwestern Athletic Conference": "SWAC",
        "Summit League": "Summit", "Sun Belt Conference": "Sun Belt", "United Athletic Conference": "UAC", "West Coast Conference": "WCC",
        "Western Athletic Conference": "WAC"}

# teams ESPN gives the wrong main color: their real colors, main then second (src/app/045-team-logos.js has the same list)
TEAM_HEX_FIX = {"dayton flyers": ("#ce1141", "#004b8d"), "manchester united": ("#da020e", "#fbe122"), "nottingham forest": ("#c8102e", "#ffffff")}

def get(url, tries=2):
    for _ in range(tries):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "slate"}), timeout=30))
        except Exception: pass
    return {}

# Day documents already read in this run (Dec 2, 2026, Supabase data use): the start-time and rank checks read the same days
# every 10 minutes, about 200 KB a run. A path read or written here once is answered from this copy for the rest of the run
# (None = no such document). Only in memory: each run starts empty.
_memo = {}
def remember(docs):
    for p, v in docs.items(): _memo[p] = copy.deepcopy(v)

def sb_get(paths):
    need = [p for p in paths if p not in _memo]
    if need:
        q = ",".join(need)
        r = urllib.request.Request(f"{SB}/rest/v1/docs?select=path,data&path=in.({q})", headers={"apikey": KEY, "Authorization": "Bearer " + KEY})
        got = {x["path"]: x["data"] for x in json.load(urllib.request.urlopen(r, timeout=30))}
        for p in need: _memo[p] = got.get(p)
    return {p: copy.deepcopy(_memo[p]) for p in paths if _memo.get(p) is not None}

def sb_put(path, data, merge=False):
    if merge: _memo.pop(path, None)
    else: _memo[path] = copy.deepcopy(data)
    if DRY: print("would write", path, len(json.dumps(data)), "bytes"); return
    b = json.dumps({"p_path": path, "p_data": data, "p_merge": merge}).encode()
    r = urllib.request.Request(f"{SB}/rest/v1/rpc/mirror_doc", data=b, method="POST",
                               headers={"apikey": KEY, "Authorization": "Bearer " + KEY, "Content-Type": "application/json"})
    urllib.request.urlopen(r, timeout=30)

def iso(t): return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
def parse(s):
    try: return datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except Exception: return None
def ordinal(n): return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"

# ---- games that moved to another day (Jan 1, 2027: the Rose Bowl, rained out on Friday and played on Saturday) ----
# slates/moved: {games: {"<ESPN event>": {lg, id, away, home, aa, ha, note, from, to, was, start, on?, gd?, g?}}}
#   from, to: Central days; to "" = postponed, no new date yet (off: taken off its old day, as ESPN has named another one without a time). was, start: the old and new start. gd: it was that day's Game of the day.
#   on: ESPN's own list it is still filed under ("20270101"), when that isn't its new date. ESPN kept the Rose Bowl on Friday's list with
#   Saturday's time, so anything that asks ESPN for a day's games must read that list too. g: the saved game, kept until there's a date.
MOVED, MOVED_KEEP = "slates/moved", 21
_mv_bad = []
def moves_now(): return (sb_get([MOVED]).get(MOVED) or {}).get("games") or {}   # before a write: a failed read stops it, never an empty list
def moves():
    if _mv_bad: return {}
    try: return moves_now()
    except Exception as e: _mv_bad.append(1); print("moved games couldn't be read", type(e).__name__); return {}
def moved_to(lg, day): return {ev: m for ev, m in moves().items() if m.get("lg") == lg and m.get("to") == day and m.get("on")}
def marks(day):
    """The moves a phone needs to know on this day, kept on slates/<day> (moved): games that left it and games that came."""
    return [{k: m[k] for k in ("lg", "id", "away", "home", "aa", "ha", "note", "from", "to", "was", "start", "on", "gd") if m.get(k)} | {"ev": ev}
            for ev, m in sorted(moves().items()) if day in (m.get("from"), m.get("to")) and (m.get("to") or m.get("off") or m.get("gd"))]

def feed(lg, day):
    """ESPN's lists for a Central day (its Eastern date and the next), plus games moved here that ESPN still files elsewhere.
    Each event carries _on, the list it came from. The second answer is False when any list couldn't be read."""
    d = datetime.date.fromisoformat(day); out, ok, mv = {}, True, moved_to(lg, day)
    own = [f"{x:%Y%m%d}" for x in (d, d + datetime.timedelta(days=1))]
    urls = []
    for f in FEEDS[lg]:
        path, _, extra = f.partition("&")
        for ymd in own + sorted({m["on"] for m in mv.values()} - set(own)):
            urls.append((ymd, f"https://site.api.espn.com/apis/site/v2/sports/{path}/scoreboard?dates={ymd}" + ("&" + extra if extra else "")))
    with cf.ThreadPoolExecutor(6) as ex:
        res = list(ex.map(lambda u: (u[0], get(u[1])), urls))
    for ymd, j in res:
        if not isinstance(j.get("events"), list): ok = False; continue
        lname = ((j.get("leagues") or [{}])[0] or {}).get("name", "")
        for e in j["events"]:
            i = str(e.get("id"))
            if i in out or (ymd not in own and i not in mv): continue
            e["_league_name"], e["_on"] = lname, ymd; out[i] = e
    return list(out.values()), ok

def ev_status(e): return (((e.get("status") or {}).get("type") or {}).get("name")) or ""
def ev_day(e): t = parse(e.get("date")); return t.astimezone(CT).date().isoformat() if t else ""

def events(lg, day):
    """Every event that starts on this Central date (ESPN dates are Eastern: fetch the day and the next)."""
    return [e for e in feed(lg, day)[0] if ev_day(e) == day and ev_status(e) not in ("STATUS_CANCELED", "STATUS_CANCELLED")]

_stand = {}
def standings(lg):
    """team abbreviation -> (conference, position text) from ESPN's standings feed."""
    if lg in _stand: return _stand[lg]
    m = {}
    paths = {"ncaaf": ["football/college-football", "football/college-football?group=81"]}.get(lg) or [p.split("&")[0] for p in FEEDS[lg]]
    for p in paths:
        u = "https://site.api.espn.com/apis/v2/sports/" + (p.replace("?", "/standings?") if "?" in p else p + "/standings")
        j = get(u)
        for c in j.get("children") or []:
            name, ab = c.get("name") or "", c.get("abbreviation") or ""
            for e in ((c.get("standings") or {}).get("entries") or []):
                tm = (e.get("team") or {}).get("id")
                if not tm: continue
                st = {s.get("name"): s.get("value") for s in e.get("stats") or []}
                pos = st.get("playoffSeed") or st.get("rank")
                label = ""
                if lg in ("nba", "nhl", "wnba"): label = ab if ab in ("East", "West") else ab
                elif lg == "nfl": label = ab
                elif lg == "mlb": label = ab
                elif lg in SOCCER: label = name.replace("Group ", "") if name.startswith("Group ") else ""
                text = ""
                try:
                    if pos and int(pos) > 0: text = (ordinal(int(pos)) + (" " + label if label else "")).strip()
                except Exception: pass
                m[tm] = (CONF.get(name, ab), text)
    _stand[lg] = m
    return m

def fix_tv(name):
    n = str(name or "").strip()
    return RENAME.get(n, n)

def tv_for(lg, comp, mine_side):
    names = []
    for b in comp.get("broadcasts") or []:
        mk = str(b.get("market") or "national").lower()
        if mk != "national" and mk != mine_side: continue
        for n in b.get("names") or []: names.append(fix_tv(n))
    for gb in comp.get("geoBroadcasts") or []:
        med = (gb.get("media") or {}).get("shortName"); typ = ((gb.get("type") or {}).get("shortName") or "").lower()
        mkt = ((gb.get("market") or {}).get("type") or "").lower()
        if typ == "radio" or not med: continue
        if mkt == "national": names.append(fix_tv(med))
        elif mine_side and mkt == mine_side: names.append(fix_tv(med))  # a regional channel, only for DJ's St. Louis teams
    seen, out = set(), []
    for n in names:
        if not n or n in seen or re.search(r"radio|\bAM\b|\bFM\b", n, re.I): continue
        seen.add(n); out.append(n)
    # Spanish-language channels go last (4.15.0): the app, the Lock Screen, alerts and the email show the first one only
    es = lambda n: bool(re.search(r"deportes|universo|telemundo|^tele$|univision|tudn|unim[aá]s", n, re.I))
    out.sort(key=lambda n: (es(n), 0, LINEAR.index(n)) if n in LINEAR else (es(n), 1, 0))
    if not any(n in LINEAR or n in ("ESPN+", "Peacock", "Prime Video", "Apple TV", "Netflix", "Paramount+", "HBO Max") for n in out):
        if lg == "nba": out = out or ["NBA League Pass"]
        elif lg == "nhl": out = out or ["ESPN+"]
        elif lg == "mlb": out = out or ["MLB.TV"]
    return out

def parse_team(t):
    m = re.match(r"^(.*?)\s*\(([^)]*)\)\s*$", t or "")
    return (m.group(1), m.group(2).lower()) if m else (t, "")
SPORTWORD = {"ncaam": "men's basketball", "ncaaw": "women's basketball", "ncaaf": "football", "nfl": "football", "nba": "basketball", "nhl": "hockey", "mlb": "baseball"}
def is_mine(name, lg, teams):
    for t in teams:
        nm, sp = parse_team(t)
        if nm and nm.lower() == str(name or "").lower():
            if not sp or (SPORTWORD.get(lg, "") and sp.startswith(SPORTWORD.get(lg, "")) and not (sp.startswith("men") and lg == "ncaaw")): return True
            if sp == "football" and lg == "ncaaf": return True
    return False

def playoff_round(lg, e, c):
    """The round's name when ESPN has this as a playoff or postseason game, else "".
    MLS: "MLS Cup Playoffs · East Round One"; other leagues: their own note, or "Playoffs" / "Postseason" when ESPN gives none."""
    se = e.get("season") or {}
    slug = str(se.get("slug") or "").lower()
    if lg == "mls":
        if "playoff" not in slug and "mls-cup" not in slug: return ""
        if re.search(r"mls-cup(-final)?$", slug) and "playoff" not in slug: return "MLS Cup final"
        side = "East " if slug.startswith("eastern") else "West " if slug.startswith("western") else ""
        rnd = slug.split("---")[-1] if "---" in slug else ""
        rnd = {"wild-card": "Wild Card", "round-one": "Round One", "conference-semifinals": "Conference Semifinal", "semifinals": "Conference Semifinal",
               "conference-final": "Conference Final", "conference-finals": "Conference Final", "final": "Conference Final"}.get(rnd, rnd.replace("-", " ").title())
        return "MLS Cup Playoffs" + (" · " + side + rnd if rnd else "")
    if lg in SOCCER: return ""    # cups and European knockouts already carry their round in the note and stage
    if se.get("type") == 3 or slug == "post-season":
        return "Bowl game" if lg == "ncaaf" else "Postseason" if lg in COLLEGE else "Playoffs"
    return ""

# College rankings (DJ, Dec 1, 2026: "Need to ensure college rankings are updated as AP poll comes out").
# Basketball: the AP Top 25 from ESPN's rankings feed (the scoreboard rank is only the fallback when that feed fails).
# Football: ESPN's scoreboard rank (curatedRank), which is the AP poll until the playoff committee's first ranking in November and
# that ranking after it. DJ picked "Playoff ranking once it's out" on a card (Dec 1, 2026). ESPN's rankings feed has no playoff list,
# so "espn" reads each day's scoreboard instead.
RANK_POLL = {"ncaaf": "espn", "ncaam": "ap", "ncaaw": "ap"}
_polls = {}
def nkey(x): return re.sub(r"[^a-z0-9]", "", str(x or "").lower())
def poll_ranks(lg, day=None):
    """{"id:<ESPN team id>": rank, "nm:<location+name>": rank, "ab:<ABBR>": rank} from the league's poll, or None if the
    feed failed or came back short (callers then keep what they have). Fetched once per run (per day for "espn")."""
    if RANK_POLL.get(lg) == "espn":
        if not day: return None
        if (lg, day) in _polls: return _polls[(lg, day)]
        evs, out = events(lg, day), None
        if evs:
            out = {}
            for e in evs:
                for c in ((e.get("competitions") or [{}])[0].get("competitors") or []):
                    n, tm = int(((c.get("curatedRank") or {}).get("current")) or 99), c.get("team") or {}
                    if not 0 < n < 26: continue
                    out["id:" + str(tm.get("id"))] = n
                    out["nm:" + nkey(f'{tm.get("location", "")} {tm.get("name", "")}')] = n
                    if tm.get("abbreviation"): out["ab:" + tm["abbreviation"].upper()] = n
        _polls[(lg, day)] = out
        return out
    if lg in _polls: return _polls[lg]
    d = get(f"https://site.api.espn.com/apis/site/v2/sports/{FEEDS[lg][0].split('&')[0]}/rankings")
    p = next((r for r in d.get("rankings") or [] if r.get("type") == RANK_POLL.get(lg)), None)
    out = None
    if p and len(p.get("ranks") or []) >= 20:
        out = {}
        for r in p["ranks"]:
            n, tm = int(r.get("current") or 0), r.get("team") or {}
            if not 0 < n < 26: continue
            out["id:" + str(tm.get("id"))] = n
            out["nm:" + nkey(f'{tm.get("location", "")} {tm.get("name", "")}')] = n
            if tm.get("abbreviation"): out["ab:" + tm["abbreviation"].upper()] = n
    _polls[lg] = out
    return out

def team_rank(lg, tm, comp=None):
    """A college team's rank (0 = unranked). tm: an ESPN team block; comp: its scoreboard competitor."""
    p = None if RANK_POLL.get(lg) == "espn" else poll_ranks(lg)
    if p is None:
        rk = ((comp or {}).get("curatedRank") or {}).get("current") or 99
        return rk if rk < 26 else 0
    return p.get("id:" + str(tm.get("id"))) or 0

def saved_rank(lg, g, side, day=None):
    """The rank for a team on a saved game (saved games keep names, not ESPN ids); None if the poll isn't available.
    By full name ("Georgia Bulldogs"); the abbreviation only counts when the card's short name starts the ranked team's name."""
    p = poll_ranks(lg, day)
    if p is None: return None
    r = p.get("nm:" + nkey(g.get(side)))
    if r: return r
    ab = str(g.get(side + "Abbr") or "").upper()
    r = p.get("ab:" + ab) if ab else 0
    if r:
        full = next((k for k, v in p.items() if k.startswith("nm:") and v == r), "")[3:]
        sh = nkey(g.get(side + "Short"))
        if sh and full.startswith(sh): return r
    return 0

def ranks(days):
    """New ranks onto games already saved, as soon as ESPN publishes a poll (hoops AP Monday; football AP Sunday, or the playoff
    ranking Tuesday night once it's out), instead
    of waiting for the next 4 AM build. Only games that haven't started: a game keeps the rank it was played under. Changes nothing
    else; a league whose poll can't be read is left alone. Returns the ranks changed."""
    now = datetime.datetime.now(UTC)
    paths = [f"slates/{d}{x}" for d in days for x in ("", "-ncaam", "-ncaaw", "-ncaaf")]
    docs = {p: v for p, v in sb_get(paths).items() if v and v.get("games")}
    out = []
    for p, v in docs.items():
        changed = False
        for g in v["games"]:
            lg = g.get("league")
            if lg not in COLLEGE: continue
            t = parse(g.get("start"))
            if not t or t <= now: continue
            for s in ("away", "home"):
                r = saved_rank(lg, g, s, p.split("/")[1][:10])
                if r is None: break
                if (g.get(s + "Rank") or 0) == r: continue
                out.append(f'{g.get(s)}: {g.get(s + "Rank") or "-"} -> {r or "-"}')
                if r: g[s + "Rank"] = r
                else: g.pop(s + "Rank", None)
                changed = True
        if changed: v["ranksAt"] = iso(now); sb_put(p, v)
    return out

def build(lg, day, teams, old_ids):
    st = standings(lg)
    games = []
    for e in sorted(events(lg, day), key=lambda e: (e.get("date") or "", e.get("id") or "")):
        c = (e.get("competitions") or [{}])[0]
        sides = {x.get("homeAway"): x for x in c.get("competitors") or []}
        if "home" not in sides or "away" not in sides: continue
        if lg == "intl":
            names = [((sides[s].get("team") or {}).get("displayName") or "").lower() for s in ("away", "home")]
            if not any(any(n == x or n.startswith(x) for x in NATIONS) for n in names): continue
            if any(re.search(r"\b(women|u-?\d\d)\b", n) for n in names): continue
        g = {"league": lg, "start": iso(parse(e["date"])), "ev": str(e.get("id"))}
        mv = moves().get(g["ev"]) or {}
        if mv.get("on") and mv.get("to") == day and e.get("_on") == mv["on"]: g["on"] = mv["on"]   # the phone and the alerts look there too
        mine = False
        for s in ("away", "home"):
            t = sides[s]; tm = t.get("team") or {}
            ab = (tm.get("abbreviation") or "").upper()
            g[s] = tm.get("displayName") or tm.get("name") or ""
            loc = tm.get("location") or ""
            g[s + "Short"] = ((loc if loc and len(loc) <= 18 else tm.get("shortDisplayName")) if lg in COLLEGE else tm.get("shortDisplayName") if lg in SOCCER else tm.get("name")) or tm.get("shortDisplayName") or g[s]
            g[s + "Abbr"] = ab
            if tm.get("logo"): g[s + "Logo"] = tm["logo"]
            if tm.get("color"): g[s + "Color"] = "#" + tm["color"].lower()
            if tm.get("alternateColor"): g[s + "Alt"] = "#" + tm["alternateColor"].lower()
            fx = TEAM_HEX_FIX.get(g[s].lower())   # ESPN's wrong main colors (Dayton came back blue, DJ Dec 19)
            if fx: g[s + "Color"], g[s + "Alt"] = fx
            rec = ((t.get("records") or [{}])[0] or {}).get("summary")
            if rec: g[s + "Record"] = rec
            if lg in COLLEGE:
                rk = team_rank(lg, tm, t)
                if rk: g[s + "Rank"] = rk
                conf = (st.get(tm.get("id")) or ("", ""))[0]
                if conf: g[s + "Conf"] = conf
            else:
                pos = (st.get(tm.get("id")) or ("", ""))[1]
                if pos: g[s + "Standing"] = pos
            if is_mine(g[s], lg, teams): mine = True
        stl = next((s for s in ("away", "home") if "st. louis" in str(g[s]).lower() and is_mine(g[s], lg, teams)), None)
        g["tv"] = tv_for(lg, c, stl)
        if c.get("neutralSite"): g["neutral"] = True
        note = "; ".join(n.get("headline") for n in c.get("notes") or [] if n.get("headline"))
        if lg in SOCCER:
            g["stage"] = (e.get("season") or {}).get("slug") or ""
            if lg == "intl":
                g["comp"] = e.get("_league_name") or ""
                cn = "Friendly" if "friendly" in g["comp"].lower() else g["comp"]
                note = (cn + " · " + note) if note and cn and cn not in note else (note or cn)
        # playoff and postseason games in every league (DJ, Nov 17, 2026: "ensure you know what games are playoff games").
        # ESPN marks them by season type 3 ("post-season") in the US leagues and colleges, and by a round slug in MLS
        # ("eastern-conference-playoffs---round-one"), which comes with no note, so the card said nothing
        rd = playoff_round(lg, e, c)
        if rd:
            g["post"] = True
            if not note or (lg == "mls" and "playoff" not in note.lower()): note = rd + (" · " + note if note else "")
            ser = (c.get("series") or {}).get("summary") or ""
            if ser and ser.lower() not in note.lower(): note += " · " + ser
        if note: g["note"] = note[:120]
        g["_mine"] = mine; g["_ev"] = e
        games.append(g)
    # ids: league-away-home, kept stable against what's already saved
    used = set()
    for g in games:
        key = (g["league"], g["away"].lower(), g["home"].lower(), g["start"][:10])
        gid = old_ids.get(key) or old_ids.get(key[:3]) or old_ids.get((key[0], key[2], key[1]))
        if not gid or gid in used:
            gid = re.sub(r"[^a-z0-9-]", "", f'{lg}-{g["awayAbbr"]}-{g["homeAbbr"]}'.lower())
            n, base = 2, gid
            while gid in used: gid = f"{base}-{n}"; n += 1
        used.add(gid); g["id"] = gid
    return games

def win_pct(g, side):  # winPct in the app (050-slate-engine.js): 0 until a team has played five
    try: w, l = [int(x) for x in str(g.get(side + "Record") or "").split("-")][:2]
    except ValueError: return 0
    return w * 100 / (w + l) if w + l >= 5 else 0
def strong(g):
    """The Slate rules choice "Two strong teams" in college hoops (4.22.0), the same test as MATCH.strong in the app."""
    w = min(win_pct(g, "away"), win_pct(g, "home"))
    return g.get("league") in ("ncaam", "ncaaw") and (w >= 70 or (w >= 60 and all(g.get(s + "Conf") in ("SEC", "Big Ten", "Big 12", "ACC", "Big East") for s in ("away", "home"))))

def big(g):
    return strong(g) or g.get("_mine") or g.get("awayRank") or g.get("homeRank") or any(t in NATIONAL_TV for t in g.get("tv") or [])

def clean(gs): return [{k: v for k, v in g.items() if not k.startswith("_")} for g in gs]

FOOTBALL = {"nfl", "ncaaf"}
def pct(g, side):
    try: p = [int(x) for x in str(g.get(side + "Record") or "").split("-")]
    except ValueError: return None
    tie = p[2] / 2 if len(p) > 2 and g.get("league") == "nfl" else 0   # an NFL tie is half a win, as in the standings; hockey's third number is overtime losses
    return (p[0] + tie) / sum(p) if len(p) > 1 and sum(p) >= 8 else None

def wld(g, side):
    """Wins, losses, ties. Soccer's record reads W-D-L; hockey's third number is overtime losses, so they are losses."""
    try: p = [int(x) for x in str(g.get(side + "Record") or "").split("-")]
    except ValueError: p = []
    if len(p) < 2: return 0, 0, 0
    x = p[2] if len(p) > 2 else 0
    return (p[0], x, p[1]) if g.get("league") in SOCCER else (p[0], p[1] + x, 0) if g.get("league") == "nhl" else (p[0], p[1], x)

def _won(g, side, even=4):
    """Share of games won; a short record is pulled toward even, so 2-0 doesn't beat 24-6."""
    w, l, t = wld(g, side); return (w + t / 2 + even / 2) / (w + l + t + even)

def _national(g): return any(t in NATIONAL_TV or t in ("Prime Video", "Netflix") for t in g.get("tv") or [])

PLAYOFF_SIZE = {"nfl": 5, "ncaaf": 5, "intl": 5, "nba": 4, "mlb": 4, "ncaam": 4, "nhl": 3, "ucl": 3}   # the rest: 2
def playoff_size(g):
    """How big a playoff game is, 0 when it isn't one. A bowl outside the College Football Playoff isn't, nor is an FCS or an
    invitational (NIT) game. Soccer: the Champions League and World Cup knockouts, and the finals of the other cups."""
    lg, note, stage = g["league"], str(g.get("note") or ""), str(g.get("stage") or "")
    if lg in SOCCER and lg != "mls":
        ko = re.search(r"final|round-of|knockout", stage) and not re.search(r"qualif|preliminary", stage)
        if not ko: return 0
        if lg == "intl":
            if "world cup" not in str(g.get("comp") or "").lower() or "qualif" in str(g.get("comp") or "").lower(): return 0
        elif lg != "ucl" and stage != "final": return 0
        note = stage.replace("-", " ")
    elif not g.get("post"): return 0
    elif lg == "ncaaf" and "college football playoff" not in note.lower(): return 0
    elif lg in ("ncaam", "ncaaw") and not re.search(r"\bNCAA\b|march madness", note, re.I): return 0
    elif "pro bowl" in note.lower() or "all-star" in note.lower(): return 0
    n = note.lower()
    if re.search(r"quarter-?finals?|round of 16|sweet (16|sixteen)|elite (8|eight)|divisional", n): step = .5
    elif re.search(r"semi-?finals?|final four|\b(east\w*|west\w*|conference|afc|nfc|al|nl|alcs|nlcs) (conference )?(finals?|championship)|\b[an]lcs\b", n): step = 1
    elif re.search(r"\bfinals?\b|super bowl|world series|stanley cup|national championship", n): step = 2
    else: step = 0
    return PLAYOFF_SIZE.get(lg, 2) + step

def primetime(g):
    """An NFL night game: 7 PM Eastern or later."""
    t = parse(g.get("start")); return g["league"] == "nfl" and bool(t) and t.astimezone(CT).hour >= 18

def no_losers(g): return all(w >= l for w, l, _ in (wld(g, "away"), wld(g, "home")))
def both_losing(g): return all(w < l for w, l, _ in (wld(g, "away"), wld(g, "home")))

def big_college(g):
    """Two ranked teams, on national TV or both in the top 10."""
    rk = [g.get("awayRank") or 0, g.get("homeRank") or 0]
    return g["league"] in COLLEGE and all(rk) and (_national(g) or max(rk) <= 10)

_ev, _line = {}, {}   # a league's day, read once a run; each game's point spread
def lines(day, games):
    """Reads the day's football and basketball point spreads for closeness(). A league ESPN can't give is left out: those games count as average."""
    for lg in sorted({g["league"] for g in games} & {"nfl", "ncaaf", "ncaam", "ncaaw", "nba", "wnba"}):
        try: es = _ev.get((lg, day)) or _ev.setdefault((lg, day), events(lg, day))
        except Exception: continue
        by = {}
        for e in es:
            c = (e.get("competitions") or [{}])[0]; o = (c.get("odds") or [None])[0] or {}
            sd = {x.get("homeAway"): (x.get("team") or {}).get("displayName") for x in c.get("competitors") or []}
            try: by[sd.get("away"), sd.get("home")] = abs(float(o["spread"]))
            except (KeyError, TypeError, ValueError): pass
        for g in games:
            sp = by.get((g.get("away"), g.get("home")))
            if g["league"] == lg and sp is not None: _line[g["id"], day] = sp
    return games

def closeness(g):
    """DJ, Dec 31, 2026 (picked "Yes, favor closer games" on a card): among games of similar size the closer one goes first. +.05 for
    a pick'em, 0 at a touchdown or with no spread out, down to -.15 for a rout, so it never lifts a small game past a much bigger one."""
    t = parse(g.get("start")); sp = t and _line.get((g["id"], t.astimezone(CT).date().isoformat()))
    return 0 if sp is None else max(-.15, (7 - sp) / 7 * .05)

def size_key(g):
    """How big the game is (DJ picked "By how big the game is", Dec 29, 2026): playoffs, then the big NFL and ranked college games on one
    scale, then the rest. DJ, Dec 30: "nfl primetime is being ranked too high now"; Dec 31: "it still chose primetime nfl instead of the
    bears lions game which is clearly bigger. Also a huge wcbb game that I'd put above slates pick". So on that scale an NFL game (neither
    team with a losing record) counts its two records, and primetime only adds to them; a college game counts how high the two teams
    are ranked. His Jan 3 order holds: Lions (12-3) at Bears (12-3), No. 1 at No. 3 in women's basketball, Broncos (11-4) at Patriots
    (8-7) at night."""
    lg, a, h = g["league"], _won(g, "away"), _won(g, "home")
    cl, rec = closeness(g), (a + h + min(a, h)) / 3   # the weaker team counts double: a great team against a poor one isn't a big game
    ps = playoff_size(g)
    if ps: return (3, ps, rec + cl)
    if lg == "nfl" and no_losers(g): return (2, 2 * rec - .45 + (.15 if primetime(g) else 0) + cl, rec)   # 2x: 12-3 at 12-3 is 1.0, 8-7 at 8-7 .6
    if big_college(g): return (2, (52 - g["awayRank"] - g["homeRank"]) / 50 + {"ncaaf": .4, "ncaam": .1}.get(lg, 0) + cl, rec)
    # the rest: records first, with some help for football, national TV, ranked teams and bowls. College basketball records run
    # high (soft early schedules), so they are marked down, and a college game without a ranked team or a bowl comes last
    rk = bool(g.get("awayRank")) + bool(g.get("homeRank"))
    v = rec + {"nfl": .12, "ncaaf": .06, "ncaam": -.15, "ncaaw": -.2}.get(lg, 0) + (.06 if _national(g) else 0) + .03 * rk + (.03 if g.get("post") else 0) + (.1 if primetime(g) and not both_losing(g) else 0) + cl
    return (0, 1 if lg not in COLLEGE or rk else 0, v)

def why_of(g, games):
    """The reason shown for a game, true of it whatever its place (the words are SCN_WHY in src/app/292-scenes.js)."""
    if playoff_size(g): return "playoff"
    if primetime(g): return "prime"
    if g.get("awayRank") and g.get("homeRank"): return "ranked"
    a, h = pct(g, "away"), pct(g, "home")
    if g["league"] not in SOCCER and a is not None and h is not None and min(a, h) >= .6:
        rest = [(pct(x, "away"), pct(x, "home")) for x in games if x["id"] != g["id"] and x["league"] == g["league"]]
        rest = [x + y for x, y in rest if x is not None and y is not None]
        if rest and all(x < a + h for x in rest): return "records"
    a, h = wld(g, "away"), wld(g, "home")
    if a[0] > a[1] and h[0] > h[1]: return "winning"
    return "post" if g.get("post") else "top25" if g.get("awayRank") or g.get("homeRank") else "pick"

def by_size(games): return sorted((g for g in games if g.get("away") and g.get("home")), key=size_key, reverse=True)

def best_game(games):
    """The Game of the day: the biggest one, with the records it was picked on. There is always one (DJ, Dec 28, 2026: "Slate should
    always have a game of the day every day"); None only without games."""
    ok = by_size(games)
    if not ok: return None
    g = ok[0]; return {"id": g["id"], "why": why_of(g, games), **{k: g[k] for k in ("awayRecord", "homeRecord") if g.get(k)}}

GOTD_RULE = 7   # 7 (Dec 31, 2026): the point spread favors the closer of two similar games. 6 (Dec 31, 2026): the NFL and ranked college games on one scale. 5 (Dec 30, 2026): an NFL night game leads only without a losing team. 4 (Dec 29, 2026): by how big the game is. 2 (Dec 28, 2026): NFL ties count as half a win. 3 (same day): next_best, so every day has one. Raise it when best_game changes: a day left empty under an older rule is judged once more
def gotd_due(p): return not p or (not p.get("id") and (p.get("rule") or 1) < GOTD_RULE) or bool(p.get("id") and "g" not in p)

def gotd_facts(day, g):
    """The picked game for Make Picks (worker/play.js, 4.6.0), with ESPN's event number, which the day's games don't carry. {} when the game
    isn't on ESPN's scoreboard any more; None when ESPN couldn't be read, so the next tick tries again."""
    try: es = _ev.get((g["league"], day)) or _ev.setdefault((g["league"], day), events(g["league"], day))
    except Exception: es = []
    if not es: return None
    for e in es:
        sd = {x.get("homeAway"): (x.get("team") or {}).get("displayName") for x in ((e.get("competitions") or [{}])[0].get("competitors") or [])}
        if sd.get("away") == g["away"] and sd.get("home") == g["home"]:
            out = {"ev": str(e["id"]), "lg": g["league"], "away": g["away"], "home": g["home"], "start": g["start"], "tv": (g.get("tv") or [])[:2]}
            for k, s, f in (("aa", "away", "Abbr"), ("ha", "home", "Abbr"), ("ac", "away", "Color"), ("hc", "home", "Color"), ("ar", "away", "Record"), ("hr", "home", "Record"), ("ak", "away", "Rank"), ("hk", "home", "Rank")):
                if g.get(s + f): out[k] = g[s + f]
            for k in ("note", "stage"):   # what the game is, for the reason shown (gotdWhy in 292-scenes.js)
                if g.get(k): out[k] = g[k]
            return out
    return {}

# DJ's own choice for a day whose pick moved away, tapped on a card (Jan 1, 2027: the Rose Bowl went to Saturday)
GOTD_DJ = {"2027-01-01": "ncaaf-byu-uga"}
def game_of_day(day):
    """Picked once, after the morning build, and never changed again that day (DJ, Dec 27, 2026: "chosen once per day. Same for
    everyone"). Kept on slates/<day> as "gotd"; an empty id means no games at all. run() carries it through a rebuild."""
    docs = sb_get([f"slates/{day}{x}" for x in ("", "-ncaam", "-ncaaw", "-ncaaf")])
    v = docs.get(f"slates/{day}")
    if not v or not gotd_due(v.get("gotd")): return None
    seen = {g["id"]: g for d in docs.values() for g in d.get("games") or [] if g.get("id") and g.get("league")}
    gs = list(seen.values())
    old = v.get("gotd") or {}
    if not old.get("id") and v.get("moved"):   # picked again because the first one moved to another day: not a game that's already over
        sc = (sb_get([f"scores/{day}"]).get(f"scores/{day}") or {}).get("games") or {}
        gs = [g for g in gs if (sc.get(g["id"]) or {}).get("state") != "post"] or gs
        gs = [g for g in gs if g["id"] == GOTD_DJ.get(day)] or gs
    if not old.get("id"): v["gotd"] = {**(best_game(lines(day, gs)) or {"id": ""}), "rule": GOTD_RULE, "at": iso(datetime.datetime.now(UTC))}
    if v["gotd"]["id"]:   # a pick that's already made only gets its facts filled in
        g = seen.get(v["gotd"]["id"]); fx = gotd_facts(day, g) if g else {}
        if fx is not None: v["gotd"] = {**v["gotd"], "g": fx}
    if v["gotd"] == old: return None
    sb_put(f"slates/{day}", v)
    return v["gotd"]["id"] or "no games"

BIG, BIG_SHOW, BIG_LEAGUE, BIG_RULE = "slates/big", 5, 3, 1
def big_list(games, first=""):
    """The day's big games, in the Game of the day's order (size_key), with the Game of the day (first) leading. Below the
    playoffs, at most three from one league, so the list isn't all bowls or all women's basketball."""
    ranked = by_size(games); top = [g for g in ranked if g["id"] == first][:1]; per = {}
    for g in top: per[g["league"]] = 1
    for g in ranked:
        if len(top) >= BIG_SHOW: break
        if g in top or (size_key(g)[0] < 3 and per.get(g["league"], 0) >= BIG_LEAGUE): continue
        top.append(g); per[g["league"]] = per.get(g["league"], 0) + 1
    return top

def big_stale(first):
    """A day isn't on the list yet, or doesn't start with its Game of the day. first: {day: game id, or None when nothing is picked}."""
    days = (sb_get([BIG]).get(BIG) or {}).get("days") or {}
    return any(d not in days or (g and ([x["id"] for x in days[d]["games"]] or [""])[0] != g) for d, g in first.items())

def big_days(today, picks=None, morning=True):
    """slates/big: today's, tomorrow's and the next day's big games for Explore, the same for everyone (DJ, Dec 29, 2026: "These sections
    in explore don't make much sense ... Not consistent throughout the app"). Whole games, as on slates/<day>, so the page can draw
    tomorrow's cards without loading tomorrow. Today's five are settled once the Game of the day is in and then only get fresh facts;
    a Game of the day changed later moves to the front. Writes only a change."""
    cur = sb_get([BIG]).get(BIG) or {}; days = {}
    for k in range(3):
        day = (datetime.date.fromisoformat(today) + datetime.timedelta(days=k)).isoformat()
        docs = sb_get([f"slates/{day}{x}" for x in ("", "-ncaam", "-ncaaw", "-ncaaf")])
        by = {g["id"]: g for d in docs.values() for g in d.get("games") or [] if g.get("id") and g.get("league") and g.get("away") and g.get("home")}
        was = (cur.get("days") or {}).get(day) or {}
        if not by:
            if was: days[day] = was
            continue
        gotd = ((docs.get(f"slates/{day}") or {}).get("gotd") or {}).get("id") or "" if not k else ((picks or {}).get(day) or {}).get("id") or ""
        out = big_list(lines(day, list(by.values())), gotd)
        if not k and was.get("set") and was.get("rule") == BIG_RULE:
            keep = [by[g["id"]] for g in was.get("games") or [] if g.get("id") in by and g["id"] != gotd]
            out = (([by[gotd]] if gotd in by else []) + keep + [g for g in out if g["id"] != gotd and g not in keep])[:BIG_SHOW]
        # each game's reason (Suggestions shows it) and, for Make Picks, ESPN's event number: looked up once, today and tomorrow only
        evs, gl = {g["id"]: g["ev"] for g in was.get("games") or [] if g.get("ev")}, list(by.values()); rows = []
        for g in out:
            ev = evs.get(g["id"]) or (((gotd_facts(day, g) or {}).get("ev") or "") if k < 2 else "")
            rows.append({**g, "why": why_of(g, gl), **({"ev": ev} if ev else {})})
        days[day] = {"rule": BIG_RULE, "games": rows}
        if not k and morning and gotd: days[day]["set"] = True
    if days == cur.get("days"): return None
    sb_put(BIG, {"at": iso(datetime.datetime.now(UTC)), "days": days})
    return {d: [g["id"] for g in v["games"]] for d, v in days.items()}

def run(dates, on_demand):
    now = datetime.datetime.now(UTC)
    today = now.astimezone(CT).date()
    paths = []
    for d in dates: paths += [f"slates/{d}", f"slates/{d}-ncaam", f"slates/{d}-ncaaw", f"slates/{d}-ncaaf"]
    old = sb_get(paths + ["mine/user-settings", "prefs/notify"])
    teams = (old.get("mine/user-settings") or {}).get("teams") or (old.get("prefs/notify") or {}).get("teams") or []
    summary = []
    for d in dates:
        full = on_demand or (datetime.date.fromisoformat(d) - today).days <= 1
        old_ids = {}
        for p in [f"slates/{d}", f"slates/{d}-ncaam", f"slates/{d}-ncaaw", f"slates/{d}-ncaaf"]:
            for g in (old.get(p) or {}).get("games") or []:
                if g.get("id") and g.get("away") and g.get("home"):
                    k = (g.get("league"), g["away"].lower(), g["home"].lower())
                    old_ids[k + (str(g.get("start", ""))[:10],)] = g["id"]; old_ids.setdefault(k, g["id"])
        pro = []
        for lg in [l for l in FEEDS if l not in COLLEGE]:
            pro += build(lg, d, teams, old_ids)
        col = {lg: build(lg, d, teams, old_ids) for lg in ("ncaam", "ncaaw", "ncaaf")}
        stamp = iso(datetime.datetime.now(UTC))
        gotd = (old.get(f"slates/{d}") or {}).get("gotd"); keep = {"gotd": gotd} if gotd else {}   # the day's pick stays put
        mk = marks(d)
        if mk: keep["moved"] = mk
        if full:
            sb_put(f"slates/{d}", {"date": d, **keep, "updatedAt": stamp, "source": "ESPN scoreboard and standings feeds", "games": clean(sorted(pro, key=lambda g: g["start"]))})
            for lg, gs in col.items():
                sb_put(f"slates/{d}-{lg}", {"date": d, "updatedAt": stamp, "source": "ESPN scoreboard and standings feeds", "games": clean(gs)})
            summary.append(f"{d}: {len(pro)} pro/soccer, " + ", ".join(f"{len(v)} {k}" for k, v in col.items()))
        else:
            extra = [g for gs in col.values() for g in gs if big(g)]
            allg = sorted(pro + extra, key=lambda g: g["start"])
            sb_put(f"slates/{d}", {"date": d, **keep, "updatedAt": stamp, "source": "ESPN feeds; college: national TV, ranked, two strong teams or DJ's teams", "games": clean(allg)})
            # a college day that was loaded in full earlier (DJ asked for it) keeps its own documents: refresh them too, or their
            # records go stale (Nov 20, 2026: SIUE showed 2-1 from Nov 11 while it was 4-2, under a correct "4-0 at home" line)
            for lg, gs in col.items():
                if old.get(f"slates/{d}-{lg}"): sb_put(f"slates/{d}-{lg}", {"date": d, "updatedAt": stamp, "source": "ESPN scoreboard and standings feeds", "games": clean(gs)})
            summary.append(f"{d}: {len(pro)} pro/soccer + {len(extra)} college")
        if on_demand and datetime.date.fromisoformat(d) < today:
            sc = {}
            for g in pro + [x for gs in col.values() for x in gs]:
                c = (g["_ev"].get("competitions") or [{}])[0]; stt = ((c.get("status") or g["_ev"].get("status") or {}).get("type") or {})
                if stt.get("state") not in ("in", "post"): continue
                sd = {x.get("homeAway"): x for x in c.get("competitors") or []}
                try: sc[g["id"]] = {"a": int(float(sd["away"].get("score"))), "h": int(float(sd["home"].get("score"))), "state": stt["state"], "detail": stt.get("shortDetail", "")}
                except Exception: pass
            sb_put(f"scores/{d}", {"date": d, "updatedAt": stamp, "games": sc})
    print("; ".join(summary))
    return summary

def _n(x): return re.sub(r"[^a-z0-9]", "", str(x or "").lower())
def _sides(e): return {c.get("homeAway"): c.get("team") or {} for c in ((e.get("competitions") or [{}])[0].get("competitors") or [])}
def _same(g, e):
    cs = _sides(e)
    if "away" not in cs or "home" not in cs: return False
    def team(side, t): return _n(t.get("displayName")) == _n(g.get(side)) or (bool(g.get(side + "Abbr")) and (t.get("abbreviation") or "").upper() == g[side + "Abbr"].upper())
    return (team("away", cs["away"]) and team("home", cs["home"])) or (team("away", cs["home"]) and team("home", cs["away"]))
def _by_ev(lg, ev):
    """One event by its number, in the scoreboard's shape (None when ESPN couldn't be read)."""
    for f in FEEDS[lg]:
        h = get(f"https://site.api.espn.com/apis/site/v2/sports/{f.partition('&')[0]}/summary?event={ev}").get("header") or {}
        c = (h.get("competitions") or [None])[0]
        if c and str(h.get("id")) == str(ev): return {"id": str(ev), "date": c.get("date"), "status": c.get("status") or {}, "competitions": [c]}
    return None
def _timed(e): return ((e.get("status") or {}).get("type") or {}).get("state") == "pre" and (e.get("competitions") or [{}])[0].get("timeValid") is not False and ev_status(e) != "STATUS_POSTPONED"
def _parts(day): return [f"slates/{day}", f"slates/{day}-ncaam", f"slates/{day}-ncaaw", f"slates/{day}-ncaaf"]

def carry_preview(old_id, new_id, day, to):
    """A preview someone already asked Claude for goes along, unless its words name a day ("tonight", "Friday"): then it's written fresh on a tap."""
    try:
        e = (((sb_get([f"previews/{day}"]).get(f"previews/{day}") or {}).get("games")) or {}).get(old_id)
        if not e or e.get("recap") or not e.get("summary"): return
        if re.search(r"\b(tonight|today|tomorrow|this (morning|afternoon|evening)|(mon|tues|wednes|thurs|fri|satur|sun)day|new year)", json.dumps(e), re.I): return
        sb_put(f"previews/{to}", {"date": to, "games": {new_id: e}}, True)
    except Exception as x: print("carrying the preview", type(x).__name__)

def carry_lineups(old_id, new_id, day, to):
    """Someone who added this game to their slate, or took it off, keeps that on its new day. Writes only for them."""
    try:
        reg = (sb_get(["users/registry"]).get("users/registry") or {}).get("users") or {}
        pre = [""] + sorted({f"u/{u['id']}/" for u in reg.values() if u.get("id") and u["id"] != "dj"})
        had = sb_get([f"{p}mine/user-lineup-{day}" for p in pre])
        who = {p: [k for k in ("added", "removed") if old_id in ((had.get(f"{p}mine/user-lineup-{day}") or {}).get(k) or [])] for p in pre}
        who = {p: k for p, k in who.items() if k}
        if not who: return 0
        for p in who: _memo.pop(f"{p}mine/user-lineup-{to}", None)
        now = sb_get([f"{p}mine/user-lineup-{to}" for p in who]); n = 0
        for p, ks in who.items():
            L = now.get(f"{p}mine/user-lineup-{to}") or {"v": 2, "date": to, "ids": [], "added": [], "removed": [], "custom": []}
            if L.get("v") != 2 or any(new_id in (L.get(k) or []) for k in ("added", "removed")): continue   # they've already said what they want that day
            for k in ks: L[k] = (L.get(k) or []) + [new_id]
            L["updatedAt"] = iso(datetime.datetime.now(UTC)); sb_put(f"{p}mine/user-lineup-{to}", L); n += 1
        return n
    except Exception as e: print("carrying slate edits", type(e).__name__); return 0

def move_game(g, e, day, to):
    """Takes a saved game off one day and puts it on another, at ESPN's new time. Each step can be run again: the record first, then
    the new day, then the old one, so a run that dies halfway is finished by the next one."""
    ev, et, now = str(e["id"]), parse(e["date"]), iso(datetime.datetime.now(UTC))
    all_ = moves_now(); old = all_.get(ev) or {}
    today = datetime.datetime.now(CT).date().isoformat()
    m = {"lg": g["league"], "id": g["id"], "away": g.get("away"), "home": g.get("home"), "aa": g.get("awayAbbr"), "ha": g.get("homeAbbr"), "note": g.get("note"),
         "from": day, "to": to, "was": g.get("start"), "start": iso(et), "at": now}
    if old.get("to") == day and day > today: m.update({k: old[k] for k in ("from", "was", "gd") if old.get(k)})   # moved again before it was played: people last saw it on the first day
    if old.get("gd") and old.get("from") == m["from"]: m["gd"] = 1
    on = e.get("_on") or (et.astimezone(ET).strftime("%Y%m%d"))
    if "_on" not in e: on = (parse(g.get("start")) or et).astimezone(ET).strftime("%Y%m%d")   # found by its number only: try the list it used to be on
    if on not in (et.astimezone(ET).strftime("%Y%m%d"), to.replace("-", "")): m["on"] = on
    docs = {p: v for p, v in sb_get(_parts(day) + _parts(to)).items() if v}
    src, dst = docs.get(f"slates/{day}"), docs.get(f"slates/{to}")
    if (((src or {}).get("gotd")) or {}).get("id") == g["id"] and day >= today: m["gd"] = 1
    new = {**{k: v for k, v in g.items() if k not in ("on",)}, "start": iso(et), "ev": ev}
    if m.get("on"): new["on"] = m["on"]
    there = [x for p in _parts(to) for x in (docs.get(p) or {}).get("games") or []]
    twin = next((x for x in there if x.get("ev") == ev or (_same(x, e) and abs((parse(x.get("start")) - et).total_seconds()) < 3 * 3600)), None)
    used, k = {x.get("id") for x in there}, 2
    if twin: new["id"] = twin["id"]
    else:
        while new["id"] in used: new["id"] = f'{g["id"]}-{k}'; k += 1
    m["id"] = new["id"]
    for x in [x for x, r in all_.items() if max(r.get("from") or "", r.get("to") or "") < (datetime.date.fromisoformat(today) - datetime.timedelta(days=MOVED_KEEP)).isoformat()]: all_.pop(x)
    all_[ev] = {k: v for k, v in m.items() if v}
    sb_put(MOVED, {"at": now, "games": all_})
    part = f"slates/{to}-{g['league']}"; whole = not dst or not str(dst.get("source", "")).startswith("ESPN feeds; college")
    puts = [part] if docs.get(part) else []
    if dst and (g["league"] not in COLLEGE or (not whole and big(new))): puts.append(f"slates/{to}")
    for p in puts:
        v = docs[p]; gs = [x for x in v["games"] if x.get("id") != new["id"]] + [new]
        v["games"] = sorted(gs, key=lambda x: x.get("start") or ""); v["startsAt"] = now
    if dst: dst["moved"] = marks(to)
    for p in dict.fromkeys(puts + ([f"slates/{to}"] if dst else [])): sb_put(p, docs[p])
    n = carry_lineups(g["id"], new["id"], day, to)
    carry_preview(g["id"], new["id"], day, to)
    if day >= today: leave_day(g, day, True)
    return f'{g.get("away")} at {g.get("home")}: {day} -> {to} {et.astimezone(CT):%-I:%M %p} CT' + (f", {n} slate edits kept" if n else "")

def leave_day(g, day, off):
    """The old day's documents: the game goes (off), its moves are noted, and a day whose Game of the day it was gets a new one (slates_work)."""
    docs = {p: v for p, v in sb_get(_parts(day)).items() if v}; now = iso(datetime.datetime.now(UTC))
    for p, v in docs.items():
        gs = [x for x in v.get("games") or [] if x.get("id") != g["id"]] if off else v.get("games") or []; hit = len(gs) != len(v.get("games") or [])
        if p == f"slates/{day}":
            mk, gd = marks(day), (v.get("gotd") or {}).get("id") == g["id"]; hit = hit or gd or mk != (v.get("moved") or [])
            v["moved"] = mk
            if gd: v.pop("gotd")
        if hit: v["games"] = gs; v["startsAt"] = now; sb_put(p, v)

def hold_game(g, ev, day, off):
    """Postponed with no new time yet: remembered, so waiting() can place it. off: ESPN has already named another day, so it leaves this
    one; otherwise it stays where it was, and the app says Postponed."""
    all_ = moves_now(); old = all_.get(ev) or {}
    if old.get("g") and not old.get("to") and bool(old.get("off")) == off: return False
    gd = ((sb_get([f"slates/{day}"]).get(f"slates/{day}") or {}).get("gotd") or {}).get("id") == g["id"] and day >= datetime.datetime.now(CT).date().isoformat()
    m = {"lg": g["league"], "id": g["id"], "away": g.get("away"), "home": g.get("home"), "aa": g.get("awayAbbr"), "ha": g.get("homeAbbr"), "note": g.get("note"),
         "from": day, "was": g.get("start"), "at": iso(datetime.datetime.now(UTC)), "off": 1 if off else 0, "gd": 1 if gd or old.get("gd") else 0, "g": g}
    all_[ev] = {**{k: v for k, v in m.items() if v}, "to": ""}
    sb_put(MOVED, {"at": m["at"], "games": all_}); leave_day(g, day, off)
    return True

def waiting():
    """Postponed games that had no date: is there one now? One ESPN read each, once an hour (tick.py)."""
    out = []; today = datetime.datetime.now(CT).date()
    for ev, m in list(moves().items()):
        if m.get("to") or not m.get("g"): continue
        if m["from"] < (today - datetime.timedelta(days=MOVED_KEEP)).isoformat(): continue
        e = _by_ev(m["lg"], ev)
        if e and _timed(e) and ev_day(e) != m["from"] and ev_day(e) >= today.isoformat(): out.append(move_game(m["g"], e, m["from"], ev_day(e)))
    return out

def starts(day, moved_games=None):
    """Start times for a day already built: ESPN often sets or moves a kickoff after the 4 AM build (Nov 30, 2026: St. Louis
    CITY's playoff game on Dec 2 was saved at 7:00 PM CT and ESPN moved it to 7:30 an hour later, and the app kept showing 7:00 until
    that morning). Matches each saved game to ESPN by its two teams on that date. A game ESPN has put on another day goes there
    (move_game, 4.75.0), listed in moved_games. Returns what changed."""
    docs = {p: v for p, v in sb_get(_parts(day)).items() if v and v.get("games")}
    lgs = sorted({g.get("league") for v in docs.values() for g in v["games"] if g.get("league") in FEEDS})
    if not lgs: return []
    with cf.ThreadPoolExecutor(4) as ex: evmap = dict(zip(lgs, ex.map(lambda lg: feed(lg, day), lgs)))
    moved, away, held = [], {}, []; now = datetime.datetime.now(UTC)
    for p, v in docs.items():
        changed = False
        for g in v["games"]:
            evs, ok = evmap.get(g.get("league")) or ([], False)
            if not evs: continue   # a feed that failed or came back empty never touches its games
            same = [e for e in evs if _same(g, e) and ev_status(e) not in ("STATUS_CANCELED", "STATUS_CANCELLED")]
            hits = [e for e in same if ev_day(e) == day]
            et, gt = None, parse(g.get("start"))
            if not gt: continue
            if not hits:
                # gone from this day: the same event with another day's start. Known by its number, or, on days saved before games carried one, by still
                # being on ESPN's list for the day it was due. Two teams that simply meet again the next day are never taken for a move
                own = gt.astimezone(ET).strftime("%Y%m%d")
                e = next((e for e in same if str(e["id"]) == g.get("ev")), None) if g.get("ev") else None
                if not e and not g.get("ev"):
                    c = [e for e in same if e.get("_on") == own and parse(e["date"]).astimezone(ET).strftime("%Y%m%d") != own]; e = c[0] if len(c) == 1 else None
                if not e and g.get("ev") and ok and gt > now: e = _by_ev(g["league"], g["ev"])
                if not e or ((e.get("status") or {}).get("type") or {}).get("state") != "pre" or ev_status(e) == "STATUS_POSTPONED": continue
                et = parse(e.get("date"))
                if not et or ev_day(e) == day: continue
                lt = et.astimezone(CT)
                # a late game pushed past midnight stays on the night it belongs to
                if not (lt.hour < 4 and lt.date() == datetime.date.fromisoformat(day) + datetime.timedelta(days=1) and abs(et - gt) < datetime.timedelta(hours=6)):
                    away[g["id"]] = (g, e); continue
            elif len(hits) != 1: continue   # the same two teams twice that day: leave it to the morning build
            else:
                e = hits[0]
                if ev_status(e) == "STATUS_POSTPONED":
                    held.append((g, e)); continue
                if ((e.get("status") or {}).get("type") or {}).get("state") != "pre": continue
                et = parse(e.get("date"))
                if g.get("on") and e.get("_on") != g["on"]: g.pop("on"); changed = True   # ESPN has filed it under its real date now
            if not et or abs((et - gt).total_seconds()) < 60: continue
            moved.append(f'{g.get("away")} at {g.get("home")}: {gt.astimezone(CT):%-I:%M} -> {et.astimezone(CT):%-I:%M %p} CT')
            g["start"] = iso(et); changed = True
        if changed:
            if p == f"slates/{day}": v["games"].sort(key=lambda g: g.get("start") or "")
            v["startsAt"] = iso(now); sb_put(p, v)
    # more than a handful at once looks like a bad feed, not weather: leave them for the next check to be sure of
    if len(away) > 8 and len(away) > sum(len(v["games"]) for v in docs.values()) / 2: print("too many games moving at once, left alone", day, len(away)); return moved
    for g, e in away.values():
        if _timed(e): t = move_game(g, e, day, ev_day(e)); moved.append(t); (moved_games if moved_games is not None else []).append(g["id"])
        # a new day without a time yet: nothing to show on that day, so it waits for the time
        elif hold_game(g, str(e["id"]), day, True): moved.append(f'{g.get("away")} at {g.get("home")}: off {day}, no time yet'); (moved_games if moved_games is not None else []).append(g["id"])
    for g, e in held:
        if hold_game(g, str(e["id"]), day, False): moved.append(f'{g.get("away")} at {g.get("home")}: postponed'); (moved_games if moved_games is not None else []).append(g["id"])
    return moved

if __name__ == "__main__":
    if not KEY: sys.exit("SUPABASE_SECRET is not set")
    args = [a for a in sys.argv[1:] if re.match(r"^\d{4}-\d{2}-\d{2}$", a)]
    if args: run(args, True)
    else:
        t = datetime.datetime.now(UTC).astimezone(CT).date()
        run([(t + datetime.timedelta(days=k)).isoformat() for k in range(4)], False)
