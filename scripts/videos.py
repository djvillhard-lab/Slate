# Full-game highlight videos for finished games (DJ, Dec 3, 2026: "I don't want ESPN's short form highlight videos.
# I want to wait until full game highlights are released, usually on YouTube, and provide a link to them").
#
# Run from tick.py every 10 minutes. Two free sources, no YouTube key:
#  1. The official channels' upload feeds (YouTube RSS, long videos only: the UULF playlist leaves out Shorts):
#     NBA, NHL, NFL, MLB, MLS, NBC Sports (Premier League), LALIGA, Serie A, Bundesliga, CBS Sports Golazo,
#     ESPN (its college "Full Game Highlights"), ACC Digital Network, Big Ten Network, Big 12, BIG EAST.
#  2. For games on someone's slate that no feed covered (DJ: "some may not be posted by official league channels"):
#     a YouTube search, keeping only an OFFICIAL channel's video (DJ, Dec 13: "official game highlights for all games.
#     Not random ones that are quickly uploaded to YouTube after game time"): one of the feed channels, a verified channel
#     named in worker/official-videos.json (leagues, conferences, the networks that carry the games), or a verified team
#     channel of one of the two teams ("PurdueSports"). Title names both teams and says highlights, 2 to 35 minutes long,
#     uploaded after the game started. Nothing is linked until a real match is found.
# Official CONDENSED GAMES too (DJ, Dec 31, 2026: "add condensed games to videos for all matchups if they exist and are
# different from highlights video"), from the same channels, up to an hour long. Kept apart, in "cond": the card's button uses
# one until highlights are posted, and the Videos row shows both. Feeds are read for them for a day after the start, and a
# slate game gets one search of its own.
# Saved to videos/<day>: {"games": {id: {"v": youtube id, "ch": channel, "len": "9:52", "src": "feed"|"search", "at"}},
#                         "cond": {id: the same, for the condensed game},
#                         "pend": {id: {...game, "n": searches so far, "t": last search, "cs": condensed game searched,
#                                       "feed": true = on nobody's slate, so feeds only}}}
import datetime, html, json, os, re, unicodedata, urllib.parse, urllib.request

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
CH = {
    "nba": "UCWJ2lWNubArHWmf3FIHbfcQ", "nhl": "UCqFMzb-4AUf6WAIbl132QKA", "nfl": "UCDVYQ4Zhbm3S2dlz7P1GBDg",
    "mlb": "UCoLrcjPV5PbUrUyXq5mjc_A", "mls": "UCSZbXT5TLLW_i-5W8FZpFsg", "nbc": "UCqZQlzSHbVJrwrn5XvzrzcA",
    "laliga": "UCTv-XvfzLX3i4IGWAm4sbmA", "seriea": "UCBJeMCIeLQos7wacox4hmLQ", "bundesliga": "UC6UL29enLNe4mqwTfAyeNuw",
    "golazo": "UCET00YnetHT7tOpu12v8jxg", "espn": "UCiWLfSweyRNmLpgEHekhoAg", "acc": "UC0hy7TcR1gGD8nQBqrF2FaA",
    "btn": "UC4LeRw7pIZ_kseS4Krn_DQA", "big12": "UCLnfOCTbfqMy_3ah8OmTHEQ", "bigeast": "UCAcXdiimhsuivSn2PxtsRFw",
}
COLLEGE_CH = ["espn", "acc", "btn", "big12", "bigeast"]
FEEDS = {  # league -> channels, best first
    "nba": ["nba"], "nhl": ["nhl"], "nfl": ["nfl"], "mlb": ["mlb"], "mls": ["mls"], "epl": ["nbc"],
    "laliga": ["laliga", "golazo"], "seriea": ["seriea", "golazo"], "bundesliga": ["bundesliga", "golazo"],
    "ucl": ["golazo"], "uel": ["golazo"], "ncaam": COLLEGE_CH, "ncaaw": COLLEGE_CH, "ncaaf": COLLEGE_CH,
}
OFFICIAL_IDS = set(CH.values())
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "worker", "official-videos.json")) as _f:
    _OFFICIAL_RAW = json.load(_f)["names"]
TEAM_SUFFIX = ("", "sports", "athletics", "mbb", "wbb", "basketball", "mensbasketball", "womensbasketball", "football", "hoops", "fc", "sc")

HL = re.compile(r"highlight|resumen|sintesi", re.I)
BAD = re.compile(r"react|postgame|post-game|press conf|rueda de prensa|preview|\blive\b|en directo|stream|simulation|gameplay|"
                 r"\bfc ?2\d\b|\b2k\d|pick|predict|odds|bets?\b|interview|podcast|condensed|replay|mic'?d|all access|\bcam\b|"
                 r"breakdown|\bfilm\b|top \d+|best of|every (bucket|goal|basket)|season highlights|career highlights|mixtape|"
                 r"\bradio\b|fan |watchalong|tier list|reaction|full game(?! highlights)", re.I)
WOMEN = re.compile(r"\bwomen|\bwbb\b|\blady\b|\bw\.? ?basketball", re.I)
MEN_ONLY = re.compile(r"(?<!wo)men'?s\b|\bmbb\b", re.I)
# a short school name inside a longer one ("Texas" in "North Texas" or "Texas A&M") isn't that school
BEFORE = re.compile(r"(north|south|east|west|central|northern|southern|eastern|western|middle|coastal|ut|texas|new|little|boston|la|st\.?) $")
AFTER = re.compile(r"^ ?(state|st\b|st\.|tech|a&m|a & m|a&t|christian|southern|atlantic|gulf|international|central|baptist|"
                   r"university|college|\(|-|city|wesleyan|poly|pacific|united|rockets|forest)")
ALIAS = {
    "manchester united": ["man united", "man utd"], "manchester city": ["man city"], "tottenham hotspur": ["tottenham", "spurs"],
    "wolverhampton wanderers": ["wolves"], "nottingham forest": ["nottm forest", "forest"], "brighton & hove albion": ["brighton"],
    "afc bournemouth": ["bournemouth"], "west ham united": ["west ham"], "newcastle united": ["newcastle"], "leeds united": ["leeds"],
    "atletico madrid": ["atletico de madrid", "atleti"], "barcelona": ["fc barcelona", "barca"], "paris saint-germain": ["psg"],
    "internazionale": ["inter"], "inter milan": ["inter"], "ac milan": ["milan"], "bayern munich": ["bayern", "bayern munchen", "fc bayern"],
    "borussia dortmund": ["dortmund", "bvb"], "bayer leverkusen": ["leverkusen"], "athletic club": ["athletic bilbao", "athletic"],
    "real betis": ["betis"], "celta vigo": ["celta"], "lafc": ["los angeles fc", "los angeles football club"],
    "la galaxy": ["galaxy"], "inter miami cf": ["inter miami"], "st. louis city sc": ["st. louis city", "st louis city"],
    "nc state": ["north carolina state"], "ole miss": ["mississippi"], "uconn": ["connecticut"], "pittsburgh": ["pitt"],
    "miami": ["miami (fl)"], "california": ["cal"], "lsu": ["louisiana state"], "byu": ["brigham young"], "smu": ["southern methodist"], "tcu": ["texas christian"],
}

def fold(s):
    s = unicodedata.normalize("NFKD", html.unescape(str(s or ""))).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[’'`]", "", re.sub(r"\s+", " ", s)).replace("saint ", "st. ").strip()

OFFICIAL_NAMES = {fold(n) for n in _OFFICIAL_RAW}

def compact(s): return re.sub(r"[^a-z0-9]", "", fold(s))

def team_channel(ch, g):
    """A verified channel that is one of the two teams' own: its name is the team's name, maybe plus Sports, Athletics,
    Basketball and the like ("PurdueSports", "Boston Celtics", "Duke Men's Basketball"). Fan channels add other words."""
    c = compact(ch)
    for n in g.get("_a", []) + g.get("_h", []):
        k = compact(n)
        if len(k) >= 4 and any(c == k + s or c == k + "university" + s for s in TEAM_SUFFIX): return True
    return False

def official(r, g):
    """Whose upload can be linked from a search: feed channels by id, else verified and official by name or a team's own."""
    if r.get("cid") in OFFICIAL_IDS: return "id"
    if not r.get("ok"): return None
    if fold(r.get("ch")) in OFFICIAL_NAMES: return "name"
    if team_channel(r.get("ch"), g): return "team"
    return None

def names(full, short, abbr):
    full, short = fold(full), fold(short)
    out = {full, short} - {""}
    if short and full.startswith(short + " "): out.add(full[len(short) + 1:])        # nickname: "longhorns"
    elif short and full.endswith(" " + short): out.add(full[: -len(short) - 1])       # location: "indiana" (short "pacers")
    for k in list(out): out.update(fold(a) for a in ALIAS.get(k, []))
    for pre in ("afc ", "fc ", "cf "):
        for k in list(out):
            if k.startswith(pre): out.add(k[len(pre):])
    for suf in (" fc", " sc", " cf"):
        for k in list(out):
            if k.endswith(suf): out.add(k[: -len(suf)])
    return sorted((n for n in out if n[:1].isalnum() and len(n) >= 3), key=len, reverse=True)

def find(text, variants, taken):
    for v in variants:
        for m in re.finditer(r"(?<![a-z0-9])" + re.escape(v) + r"(?![a-z0-9])", text):
            a, b = m.span()
            if any(a < t1 and t0 < b for t0, t1 in taken): continue
            if BEFORE.search(text[max(0, a - 12):a]) and not text[max(0, a - 12):a].endswith(" vs "): continue
            if AFTER.match(text[b:b + 14]): continue
            return (a, b)
    return None

def both_teams(title, g):
    for seg in fold(title).split("|"):
        taken = []
        x = find(seg, g["_a"], taken)
        if not x: continue
        taken.append(x)
        if find(seg, g["_h"], taken): return True
    return False

def full(title): return bool(re.search(r"full (game|match) highlights|extended highlights", title, re.I))

COND = re.compile(r"condensed (game|match)", re.I)

def title_ok(title, g, pairs, cond=False):
    """A highlights title for this game; with cond, a condensed-game title instead (never both)."""
    title = fold(title)
    if cond:
        if not COND.search(title): return False
        title = COND.sub(" ", title)
    elif not HL.search(title): return False
    if BAD.search(title) or not both_teams(title, g): return False
    lg = g["league"]
    if lg == "ncaam" and WOMEN.search(title): return False
    if lg == "ncaaw":
        if MEN_ONLY.search(title): return False
        if not WOMEN.search(title) and pairs.get(("ncaam", g["_pair"])): return False   # same two schools' men played too: needs "women"
    return True

def fetch(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9"})
    return urllib.request.urlopen(req, timeout=timeout).read().decode("utf-8", "replace")

def feed(ch_id):
    x = fetch("https://www.youtube.com/feeds/videos.xml?playlist_id=UULF" + ch_id[2:])
    out = []
    for e in re.findall(r"<entry>(.*?)</entry>", x, re.S):
        vid = re.search(r"<yt:videoId>([^<]+)", e); t = re.search(r"<title>([^<]*)", e)
        p = re.search(r"<published>([^<]+)", e); a = re.search(r"<name>([^<]*)", e)
        if vid and t and p: out.append({"v": vid.group(1), "t": html.unescape(t.group(1)), "p": p.group(1), "ch": html.unescape(a.group(1)) if a else ""})
    return out

def ago_hours(s):
    m = re.search(r"(\d+)\s*(mo|s|m|h|d|w|y)[a-z]*\s+ago", s or "")   # "23h ago", "2 hours ago", "1 month ago"
    if not m: return None
    return int(m.group(1)) * {"s": 1 / 3600, "m": 1 / 60, "h": 1, "d": 24, "w": 168, "mo": 720, "y": 8760}[m.group(2)]

def secs(s):
    p = [int(x) for x in re.findall(r"\d+", s or "")]
    v = 0
    for x in p: v = v * 60 + x
    return v

def search(q):
    h = fetch("https://www.youtube.com/results?search_query=" + urllib.parse.quote(q) + "&sp=EgIIAw%253D%253D")  # uploaded this week
    m = re.search(r"var ytInitialData = (\{.*?\});</script>", h)
    if not m: return None
    out = []
    def walk(x):
        if isinstance(x, dict):
            if "videoRenderer" in x:
                v = x["videoRenderer"]; own = (v.get("ownerText") or {}).get("runs") or [{}]
                out.append({"v": v.get("videoId"), "t": "".join(r.get("text", "") for r in (v.get("title") or {}).get("runs", [])),
                            "ch": own[0].get("text", ""), "cid": (((own[0].get("navigationEndpoint") or {}).get("browseEndpoint") or {}).get("browseId") or ""),
                            "len": (v.get("lengthText") or {}).get("simpleText", ""), "ago": (v.get("publishedTimeText") or {}).get("simpleText", ""),
                            "ok": any("VERIFIED" in json.dumps(b) for b in v.get("ownerBadges") or [])})
            else:
                for y in x.values(): walk(y)
        elif isinstance(x, list):
            for y in x: walk(y)
    walk(json.loads(m.group(1)))
    return out

def prep(g):
    g = dict(g)
    g["_a"] = names(g.get("away"), g.get("awayShort"), g.get("awayAbbr"))
    g["_h"] = names(g.get("home"), g.get("homeShort"), g.get("homeAbbr"))
    g["_pair"] = tuple(sorted([fold(g.get("awayShort") or g.get("away")), fold(g.get("homeShort") or g.get("home"))]))
    return g

def parse_t(s):
    try: return datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except Exception: return None

def query(g, what="highlights"):
    a, h = g.get("awayShort") or g.get("away"), g.get("homeShort") or g.get("home")
    return f"{a} vs {h} " + ("women's basketball " if g["league"] == "ncaaw" else "") + what

def pick_search(g, res, now, pairs, cond=False):
    st = parse_t(g.get("start"))
    best = None
    for r in res or []:
        if not r.get("v") or not official(r, g): continue
        n = secs(r["len"])
        if n < 120 or n > (60 if cond else 35) * 60: continue
        hrs = ago_hours(r["ago"])
        if hrs is None or (st and now - datetime.timedelta(hours=hrs) < st + datetime.timedelta(minutes=50)): continue
        if not title_ok(r["t"], g, pairs, cond): continue
        score = (3 if r["cid"] in OFFICIAL_IDS else 0) + (2 if full(r["t"]) else 0)
        if not best or score > best[0] or score == best[0] and n > best[1]: best = (score, n, r)
    return best[2] if best else None

def entry(x, now, iso, g, src):
    return {"v": x["v"], "ch": x["ch"], "src": src, "at": iso(now)} | ({"len": x["len"]} if x.get("len") else {}) | ({"full": True} if full(x["t"]) else {}) \
           | ({"team": True} if src == "search" and official(x, g) == "team" else {})

def run(now, games, states, focus, docs_get, put, day, iso, max_search=8, log=print):
    """games: the day's game dicts; states: id -> 'pre'|'in'|'post'; focus: ids on someone's slate (searched if no feed has them)."""
    path = f"videos/{day}"
    doc = docs_get([path]).get(path) or {}
    found = dict(doc.get("games") or {}); cond = dict(doc.get("cond") or {}); pend = dict(doc.get("pend") or {})
    before = json.dumps([found, cond, pend], sort_keys=True)
    # saved before Dec 13 from any verified channel: drop the unofficial ones (a slate game still in its window is searched again)
    for i, v in list(found.items()):
        if v.get("src") == "search" and not v.get("team") and fold(v.get("ch")) not in OFFICIAL_NAMES: found.pop(i)
    byid = {g["id"]: g for g in games if g and g.get("id")}
    for i, p in pend.items(): byid.setdefault(i, dict(p, id=i))
    def age(g):  # hours since the start
        st = parse_t(g.get("start")); return (now - st).total_seconds() / 3600 if st else 0
    isfull = lambda i: bool((found.get(i) or {}).get("full"))
    need_h = lambda i: not isfull(i) and (i not in found or i in pend)     # highlights, or a full cut in place of a short one
    need_c = lambda i: i not in cond and age(byid[i]) < 24                 # a condensed game
    gs = {i: prep(g) for i, g in byid.items() if g.get("league") and (states.get(i) or g.get("state")) == "post" and (need_h(i) or need_c(i))}
    pairs = {(g["league"], g["_pair"]): True for g in (prep(x) for x in byid.values() if x.get("league") in ("ncaam", "ncaaw"))}
    # 1. official feeds; a "full game highlights" upload beats a shorter "game highlights" one
    want = sorted({c for g in gs.values() for c in FEEDS.get(g["league"], [])}, key=lambda c: list(CH).index(c))
    vids = {}; new = set()
    for c in want:
        try: vids[c] = feed(CH[c])
        except Exception as e: log("video feed", c, e)
    for i, g in gs.items():
        st = parse_t(g.get("start")); best = None; short = None
        for c in FEEDS.get(g["league"], []):
            for v in vids.get(c, []):
                pt = parse_t(v["p"])
                if st and pt and not (st + datetime.timedelta(minutes=50) <= pt <= st + datetime.timedelta(hours=72)): continue
                if title_ok(v["t"], g, pairs) and (not best or full(v["t"]) and not full(best["t"])): best = v
                elif not short and title_ok(v["t"], g, pairs, True): short = v
        if best and need_h(i) and (i not in found or full(best["t"])): found[i] = entry(best, now, iso, g, "feed"); new.add(i)
        if short and i not in cond: cond[i] = entry(short, now, iso, g, "feed")
    # 2. search, for slate games no feed had, or had only a short conference cut (one more look for a full one).
    # Spaced out: 20 min, 40, 80 ... up to 4 hours; given up 40 hours after the start. A slate game also waits here a day for its
    # condensed game. One with a condensed game and no highlights waits too, even on nobody's slate ("feed": feeds only).
    for i in gs:
        if i not in pend and (i in focus and (i not in found or i in new and not isfull(i) or need_c(i)) or i in cond and i not in found):
            g = byid[i]
            pend[i] = {k: g[k] for k in ("league", "start", "away", "home", "awayShort", "homeShort", "awayAbbr", "homeAbbr") if g.get(k)} | {"n": 0, "state": "post"}
            if i not in focus: pend[i]["feed"] = True
        elif i in pend and i in focus: pend[i].pop("feed", None)
    n_s = 0
    for i in sorted(pend, key=lambda i: pend[i].get("n", 0)):
        p = pend[i]; slate = not p.get("feed")
        more_h = i not in found or slate and not isfull(i) and p.get("n", 0) < 1
        more_c = slate and i not in cond and age(p) < 24
        if age(p) > 40 or not more_h and not more_c: pend.pop(i, None); continue
        if not slate or n_s >= max_search: continue
        g = gs.get(i) or prep(p)
        if more_h:
            last = parse_t(p.get("t"))
            if last and now - last < datetime.timedelta(minutes=min(240, 20 * 2 ** p.get("n", 0))): continue
            q = query(g); p["n"] = p.get("n", 0) + 1; p["t"] = iso(now)
        elif not p.get("cs") and age(p) >= 6: q = query(g, "condensed game"); p["cs"] = True   # once, when it has had time to go up
        else: continue
        n_s += 1
        try: res = search(q)
        except Exception as e: log("video search", i, e); res = None
        hit = pick_search(g, res, now, pairs)
        if hit and (i not in found or full(hit["t"]) and not isfull(i)): found[i] = entry(hit, now, iso, g, "search")
        cut = pick_search(g, res, now, pairs, True)
        if cut and i not in cond: cond[i] = entry(cut, now, iso, g, "search")
        log("video search", i, "->", (hit or cut or {}).get("t", "none" if res is not None else "no answer"))
    if json.dumps([found, cond, pend], sort_keys=True) != before:
        put(path, {"date": day, "updatedAt": iso(now), "games": found, "cond": cond, "pend": pend})
    return found
