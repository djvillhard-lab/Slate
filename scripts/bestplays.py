"""The best plays of the day (DJ, Dec 31, 2026: "Slate builds a series of the best plays from the previous day, users watch them
all and rank their favorites"). Since 4.54.0 Claude picks them (DJ, Jan 1, 2027: "I'm not confident that slate is able to pick the 10 best", then "Use
it, with game stories"): this file gathers the clips, the play-by-play and ESPN's game stories, worker/plays-pick.js asks. The fixed rules
below still pick ten too, and theirs go out when Claude can't answer.

tick.py runs run() on every tick. Once all of yesterday's games (Central) are over, or from 5 AM whatever is left, it picks up to
TOP plays and saves plays/<day> ONCE: the list never changes after that, so everyone ranks the same plays (REMAKE is the one way to make a list again).
  {"v": 1, "day", "at", "n": clips looked at, "plays": [{"id", "h": headline, "d": seconds, "mp4", "th", "web", "at": when ESPN posted it,
     "lg", "ev", "start", "note", "a"/"h_": {"n": name, "s": short name, "ab", "c": color, "r": rank, "p": final score}, "fin": "Final/OT",
     "why": "Put USC ahead 21-17", "when": "4th quarter, 1:12 left", "sa"/"sh": the score just after the play}]}
why, when, sa and sh are there only when the headline can mean exactly one play in ESPN's play-by-play. Never guessed.
worker/best-plays.js serves it. Notes: docs/pages/best-plays.md.

    python3 scripts/bestplays.py 2026-12-31 [-v]     print that day's list, saving nothing
"""
import concurrent.futures as cf, datetime, html, json, re, sys, unicodedata

SPARE = 12                  # the next best: DJ starts with 15 plays and cuts to ten, and the rest stand by for swaps (worker/best-plays.js)
TOP, LEAST = 10, 5          # plays in a series; fewer than LEAST good ones = no series that day
PER_LEAGUE = 4              # no limit for one game or one player (DJ, Jan 1, 2027: "Remove two from one game and one play from one player")
WAIT = 45 * 60             # how long Claude gets before the rules' list goes out instead
TRY = []   # past days to have picked once, to check the picking
SWAP = {"2027-01-01": {"50941359": "50940441"}}   # one clip for another in a list that is out, at DJ's word: {day: {out: in}}. Other plays keep their likes and rankings
REMAKE = {"2026-12-31": 3}  # lists made again on purpose, {day: its version}. DJ asked for this one while only he could see it (3: the new picker's ten)
BIG = {"nfl": 4, "nba": 3, "ncaaf": 3, "nhl": 3, "mlb": 3, "epl": 4, "ucl": 4, "intl": 3, "wnba": 2, "mls": 2, "uel": 2, "facup": 2,
       "laliga": 2, "seriea": 2, "bundesliga": 2, "ligue1": 1, "ncaam": 1, "ncaaw": 1}
# what makes a play special, from ESPN's headline: (pattern, points)
WORDS = [
    (r"buzzer|walk-?off|at the horn|as time expires|half-?court|hail mary", 7),
    (r"game[- ]winn|wins? it|winner\b|overtime winner|\bin OT\b|to OT\b|overtime", 5),
    (r"go-ahead|reclaims? (?:the )?lead|\bseals?\b|\bices?\b|secures?|\blate\b|final seconds|(?:ties|tie) (?:it|the)|last-second|clutch", 3),
    (r"pick[- ]six|(?:punt|kick(?:off)?|interception|fumble) return|blocked|(?:takes|runs|brings) .*back|to the house|safety\b|trick play|big man td", 4),
    (r"one[- ]hand|behind[- ]the[- ]back|between[- ](?:the|his|her)[- ]legs|no[- ]look|spin|acrobatic|diving|toe[- ]tap|juggl|bicycle|volley|solo goal|from distance|michigan|lacrosse", 5),
    (r"poster|monstrous|massive|nasty|filthy|insane|incredible|unreal|ridiculous|unbelievable|amazing|stunning|crazy|wild\b|wow\b|sensational|(?<!up )huge|big-time|embarrass|ankles?\b|crossover", 3),
    (r"\brobs?\b|stretch|sprawling|glove save|pad save|highway robbery|shorthanded|breakaway|hat trick|dangle", 3),
    (r"alley-oop|dunk|slam|jam\b|flush", 1), (r"swat|block|stuff", 1), (r"coast[- ]to[- ]coast|steals? and|full[- ]court", 3),
    (r"home run|grand slam|inside-the-park|robs .* (?:homer|home run)", 3),
    (r"(?:big-time|massive) (?:swat|block|stuff|save)|(?:denies|robs) .*with (?:a )?(?:swat|block|stuff|save)", -3),   # ESPN's stock lines
    (r"field goal|extra point|automatic|knocks down|hits the (?:shot|basket|bucket|3|trey|triple)|drills (?:shot|basket|bucket)|drops in|impresses with|and-1|plus the foul|the harm|basket\b|shows off the range|what a shot by|nails it from|dials from|sinks it", -2),
]
WORDS = [(re.compile(p, re.I), n) for p, n in WORDS]
# not plays to celebrate, or not plays at all
NEVER = re.compile(r"highlights|recaps?\b|interview|injur|carted|ejected|eject|brawl|fight|scuffle|scrum|vicious|penalt(?:y|ies) after|unsportsmanlike|reacts?\b|postgame|pregame|warm-?ups|mic'?d|celebrat|"
                   r"drops \d+ points|\d+ points in|arrives|tribute|honou?r|disastrous|own goal|missed|misses|"
                   # a play that did not come off (DJ, Jan 2, 2027: "a wemby missed lob attempt. Not a good highlight")
                   r"\bfail(?:s|ed)?\b|unsuccessful|whiff|botch|blooper|air-?ball|air ball|bricks?\b|\bflubs?\b|comes up (?:short|empty)|can'?t (?:finish|convert|connect)|(?:just )?short on", re.I)
KIND = [("dunk", r"dunk|slam|jam\b|flush|alley-oop"), ("block", r"swat|block|stuff|rejects"), ("three", r"\b3\b|3-point|triple|\btrey\b|\bthree\b|downtown|long distance"), ("save", r"save|robs|denies"),
        ("pick", r"intercept|pick[- ]six"), ("td", r"\bTDs?\b|touchdown|end zone|to the house|pay dirt"), ("goal", r"goal|scores|lamp|nets")]
SPORT = {"nfl": "fb", "ncaaf": "fb", "nhl": "hk", "nba": "bb", "wnba": "bb", "ncaam": "bb", "ncaaw": "bb"}

def norm(s): return re.sub(r"[^a-z0-9 ]+", "", re.sub(r"[-]", " ", unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower())).strip()
def safe(u, hosts): u = str(u or ""); h = u[8:].split("/")[0]; return u if u.startswith("https://") and re.search(hosts, h) else ""
def kind(h): return next((k for k, p in KIND if re.search(p, h, re.I)), "other")
def num(x):
    try: return int(float(x))
    except Exception: return None

def words(h): return sum(n for p, n in WORDS if p.search(h))

def side(c):
    t = c.get("team") or {}; r = num((c.get("curatedRank") or {}).get("current"))
    return {"n": str(t.get("displayName") or "")[:60], "s": str(t.get("shortDisplayName") or t.get("displayName") or "")[:40], "ab": str(t.get("abbreviation") or "")[:6],
            "c": "#" + t["color"] if re.fullmatch(r"[0-9a-fA-F]{6}", str(t.get("color") or "")) else "", "r": r if r and r < 26 else 0, "p": num(c.get("score"))}

def clip(v):
    s = ((v.get("links") or {}).get("source")) or {}
    mp4 = safe((s.get("HD") or {}).get("href") or s.get("href"), r"(^|\.)(akamaized\.net|espn\.com|espncdn\.com)$")
    h = re.sub(r"\bNo\. \d+ ", "", str(v.get("headline") or "")).strip()
    if not mp4 or not h or NEVER.search(h) or (v.get("tracking") or {}).get("coverageType") not in (None, "", "OnePlay"): return None
    if re.search(r"(?<!US)[ _]ONLY", str((v.get("tracking") or {}).get("trackingName") or "")): return None   # another country's rights ("AUS ONLY")
    d = num(v.get("duration")) or 0
    if d > 90: return None
    return {"id": str(v.get("id")), "h": h[:160], "d": d, "mp4": mp4, "th": safe(v.get("thumbnail"), r"(^|\.)(akamaized\.net|espncdn\.com|espn\.com)$"),
            "web": safe(((v.get("links") or {}).get("web") or {}).get("href"), r"(^|\.)espn\.com$"), "at": v.get("originalPublishDate") or ""}

# ---- the one play a headline can mean ----
def plays_of(lg, s):
    """Each play worth matching: who, what kind, yards, the score before and after, the clock."""
    sp, out, a0, h0 = SPORT.get(lg), [], 0, 0
    if sp == "fb": src = s.get("scoringPlays") or []
    elif sp == "hk": src = [p for p in s.get("plays") or [] if p.get("scoringPlay")]
    elif sp == "bb": src = s.get("plays") or []
    else: return []
    for p in src:
        tx, a, h = str(p.get("text") or ""), num(p.get("awayScore")), num(p.get("homeScore"))
        if a is None or h is None: continue
        n, ck = num((p.get("period") or {}).get("number")) or 0, str((p.get("clock") or {}).get("displayValue") or "")
        e = {"who": "", "by": "", "k": "", "yd": 0, "n": n, "a": a, "h": h, "a0": a0, "h0": h0, "ck": ck}
        if sp == "fb":
            m = re.match(r"(.+?) (\d+) Yds? ", tx); b = re.search(r"pass from ([^(]+?)\s*(?:\(|$)", tx)
            if m and "Field Goal" not in tx: e.update(who=norm(m[1]), yd=int(m[2]), k="td", by=norm(b[1]) if b else "")
        elif sp == "hk":
            m = re.match(r"(.+?) Goal\b", tx)
            if m: e.update(who=norm(m[1]), k="goal")
            t = re.match(r"(\d+):(\d\d)$", ck)   # ESPN counts hockey's clock up
            if t and n <= 3: x = 1200 - int(t[1]) * 60 - int(t[2]); e["ck"] = f"{x // 60}:{x % 60:02d}"
        else:
            m = re.match(r"(.+?) (makes|made|blocks) ", tx)
            if m: e.update(who=norm(m[1]), k="block" if m[2] == "blocks" else "dunk" if re.search(r"dunk", tx, re.I) else "three" if re.search(r"three point|3-point|\b3pt\b|2[3-9]-foot|[3-9]\d-foot", tx, re.I) else "two")
        a0, h0 = a, h
        if e["who"]: out.append(e)
    return out

def match(lg, h, plays):
    sp, t, k = SPORT.get(lg), " " + norm(re.sub(r"['’]s?\b", "", h)) + " ", kind(h)
    has = lambda w: bool(w) and f" {w} " in t
    if sp in ("fb", "hk"):
        if not re.search(r"\b(tds?|touchdown|goal|scores?|scored|lamp|nets?|end zone|house|pay dirt|punches|walks it in|winner|lead)\b", t) or re.search(r"\b(save|robs|denies|stop|fumble|interception|loss|sack)\b", t): return None
        c = [p for p in plays if has(p["who"])]; yd = re.search(r"\b(\d+) (?:yard|yards|yd)\b", t)
        if yd and not c: c = [p for p in plays if has(p["by"])]
        if not c: c = [p for p in plays if has(p["who"].split(" ")[-1])]
        if yd: c = [p for p in c if p["yd"] == int(yd[1])]
    elif sp == "bb" and k in ("dunk", "three", "block"):
        c = [p for p in plays if p["k"] == k and has(p["who"])]
    else: return None
    return c[0] if len(c) == 1 else None

def last_period(lg): return 3 if lg == "nhl" else 2 if lg == "ncaam" else 4
def secs(ck):
    m = re.match(r"(\d+):(\d\d)", ck or ""); return int(m[1]) * 60 + int(m[2]) if m else (num(ck) if re.match(r"[\d.]+$", ck or "") else None)

def tell(c, p):
    """why, when and the score after, from the matched play; and how much the moment mattered"""
    lg, L = c["lg"], last_period(c["lg"]); home = (p["h"] - p["h0"]) > (p["a"] - p["a0"])
    when = "Overtime" if p["n"] > L else ["", "1st", "2nd", "3rd", "4th"][p["n"]] + (" half" if L == 2 else " period" if L == 3 else " quarter")
    left = secs(p["ck"]); ck = p["ck"] if ":" in p["ck"] else f"{p['ck']} seconds" if p["ck"] else ""
    if ck: when += f", {ck} left"
    out, pts = {"when": when, "sa": p["a"], "sh": p["h"]}, 0
    if p["k"] == "block": return out, pts   # a block changes no score
    me, op, me0, op0 = (p["h"], p["a"], p["h0"], p["a0"]) if home else (p["a"], p["h"], p["a0"], p["h0"])
    t = ("the " if lg in ("nfl", "nba", "wnba", "nhl", "mlb") else "") + (c["h_"] if home else c["a"])["s"]; over = p["a"] == c["a"]["p"] and p["h"] == c["h_"]["p"]
    if p["n"] > L and over and me > op and me0 <= op0: out["why"] = f"Won it for {t}, {me}-{op}"; pts += 5
    elif me == op: out["why"] = f"Tied it {me}-{op}"; pts += 1
    elif me0 <= op0 and me > op: out["why"] = f"Put {t} ahead {me}-{op}"; pts += 1
    elif me < op and op - me <= 8: out["why"] = f"Got {t} within {op - me}"
    if p["n"] >= L and left is not None and abs(me - op) <= 8 and (out.get("why") or p["n"] > L): pts += 3 if left <= 120 else 1
    if p["yd"] >= 40: pts += min(4, p["yd"] // 20)
    return out, pts

def same(x, y):
    """two clips of one play: the same play in ESPN's play-by-play, or posted within 15 minutes about the same thing"""
    if x["ev"] != y["ev"]: return False
    if x.get("pid") and y.get("pid"): return x["pid"] == y["pid"]
    try: near = abs((datetime.datetime.fromisoformat(x["at"]) - datetime.datetime.fromisoformat(y["at"])).total_seconds()) <= 900
    except Exception: near = False
    rare = lambda c: set(re.findall(r"safety|intercept|pick-six|sack|fumble|hat trick|shootout|block", c["h"].lower()))
    return near and ((x["who"] and x["who"] == y["who"] and x["k"] == y["k"]) or bool(rare(x) & rare(y)))

def pick(cands):
    """the best ones, mixing leagues and kinds of play; returned in the order they happened"""
    out, left = [], sorted(cands, key=lambda c: -c["n"])
    while left and len(out) < TOP:
        def cost(c):
            return c["n"] - (2.5 if c["k"] in ("block", "save", "dunk", "three") else 1) * sum(x["k"] == c["k"] for x in out) - 0.7 * sum(x["lg"] == c["lg"] for x in out)
        left = [c for c in left if not any(same(x, c) for x in out)]
        if not left: break
        # a fifth from one league only when nothing else is left
        b = max([c for c in left if sum(x["lg"] == c["lg"] for x in out) < PER_LEAGUE] or left, key=lambda c: (cost(c), -c["d"])); out.append(b); left.remove(b)
    return sorted(out, key=lambda c: c["at"])

def build(day, T):
    """(the day's plays, clips looked at, games still to finish). T is tick.py"""
    lgs = list(T.PATHS); games, open_ = [], 0
    with cf.ThreadPoolExecutor(8) as ex: evs = dict(zip(lgs, ex.map(lambda lg: T.scoreboard_events(lg, day), lgs)))
    for lg, es in evs.items():
        for e in es:
            t = T.parse(e.get("date"))
            if not t or t.astimezone(T.CT).date().isoformat() != day: continue
            st = ((e.get("status") or {}).get("type")) or {}
            if st.get("state") == "in": open_ += 1
            if st.get("completed") is not True: continue
            c = (e.get("competitions") or [{}])[0]; cs = {x.get("homeAway"): x for x in c.get("competitors") or []}
            if "away" in cs and "home" in cs: games.append((lg, e, c, side(cs["away"]), side(cs["home"]), st))
    return games, open_

# ESPN's automatic titles for college basketball say nothing about the play ("gets the and-1 to fall"): left out unless it was late in a close game
STOCK = re.compile(r"and-1|hoop and the harm|plus the foul|3-point|\btrey\b|\btriple\b|\b3\b|downtown|long distance|behind the arc|rocks the rim|throws down|skies for|gets up for|elevates for|slams it home|takes flight|nice shot|what a shot|"
                   r"fights off defender|(?:drills|hits|knocks down|drops in|drains|sinks|buries|nails) .*(?:shot|basket|bucket|from)|sends the shot away|rises to block|(?:denies|with) .*(?:block|stuff|swat)", re.I)
SPECIAL = re.compile(r"\bwin|dramatic|final|buzzer|\bties?\b|half-?court|massive|monstrous|ferocious|insane|one[- ]hand|behind[- ]the|poster|ridiculous|spectacular|wild|crazy|\blate\b|comeback|to OT", re.I)

def story(s):
    """ESPN's own story of the game, as plain text"""
    t = html.unescape(re.sub(r"<[^>]+>", " ", str((s.get("article") or {}).get("story") or ""))); return re.sub(r"\s+", " ", t).strip()[:3600]

def choose(day, games, T):
    """(the rules' ten, clips looked at, what Claude gets to pick from: {"cands": every clip worth a look, "games": each one's game and story})"""
    site = lambda lg, q: T.get(f"https://site.api.espn.com/apis/site/v2/sports/{T.base(lg)}/{q}")
    with cf.ThreadPoolExecutor(10) as ex: vids = list(ex.map(lambda g: site(g[0], f"videos?event={g[1]['id']}&limit=40").get("videos") or [], games))
    cands, seen, n = [], set(), 0
    for (lg, e, c, a, h, st), vs in zip(games, vids):
        for v in vs:
            x = clip(v)
            if not x or x["id"] in seen: continue
            if T.parse(x["at"]) and T.parse(e.get("date")) and T.parse(x["at"]) < T.parse(e.get("date")): continue   # posted before the game: an old clip
            seen.add(x["id"]); n += 1; who = re.match(r"(?:[A-ZÀ-Þ][\w.'’-]+ ){1,2}[A-ZÀ-Þ][\w.'’-]+|[A-ZÀ-Þ][\w.'’-]+", x["h"])
            close = a["p"] is not None and h["p"] is not None and abs(a["p"] - h["p"]) <= (8 if SPORT.get(lg) in ("fb", "bb") else 1)
            x.update(lg=lg, ev=str(e["id"]), start=e.get("date"), note=str(((c.get("notes") or [{}])[0] or {}).get("headline") or "")[:80], a=a, h_=h, fin=str(st.get("shortDetail") or "Final")[:20],
                     k=kind(x["h"]), who=" ".join(norm(who[0]).split(" ")[:2]) if who else "", n=BIG.get(lg, 1) + words(x["h"]) + (1 if a["r"] or h["r"] else 0) + (1 if close else 0))
            ds = str(v.get("description") or "").strip()[:200]; x["ds"] = ds if norm(ds) != norm(x["h"]) else ""   # ESPN's second line sometimes says what the title leaves out
            yd = re.search(r"(\d+)[- ]yard", x["h"])
            if yd and int(yd[1]) >= 40: x["n"] += 2
            cands.append(x)
    cands.sort(key=lambda x: -x["n"]); per = {}
    near = [x for x in cands if per.setdefault(x["lg"], []).append(1) or len(per[x["lg"]]) <= 12]; evs = {(x["lg"], x["ev"]) for x in cands}
    with cf.ThreadPoolExecutor(10) as ex: sums = dict(zip(evs, ex.map(lambda k: (lambda s: (plays_of(k[0], s), story(s)))(site(k[0], f"summary?event={k[1]}")), evs)))
    ids = {x["id"] for x in near}
    for x in cands:
        p = match(x["lg"], x["h"], sums[(x["lg"], x["ev"])][0])
        if p:
            more, pts = tell(x, p); x.update(more, pid=f"{p['n']}|{p['ck']}|{p['who']}")
            if x["id"] in ids: x["n"] += pts
    def worth(x):
        if x["lg"] not in ("ncaam", "ncaaw"): return True
        t = [t for t in (x["h"], x["ds"]) if t]
        late = re.search(r"Overtime|(?:4th quarter|2nd half), (?:[0-2]:\d\d|[\d.]+ seconds) left", x.get("when", "")) and x.get("sa") is not None and abs(x["sa"] - x["sh"]) <= 8
        return bool(late or any(SPECIAL.search(y) or not STOCK.search(y) for y in t))
    good = [x for x in cands if worth(x)]
    ok = [x for x in near if x["n"] >= 4]; ten = pick(ok)   # under 4 is an ordinary play: a shorter series beats a filler
    spare = sorted(pick([x for x in ok if x["id"] not in {y["id"] for y in ten} and not any(same(x, y) for y in ten)]), key=lambda x: -x["n"])[:SPARE]
    return ten, n, {"spare": spare, "cands": good, "games": {k[1]: sums[k][1] for k in {(x["lg"], x["ev"]) for x in good}}}

OWN = ("n", "k", "who", "pid", "ds")   # for choosing only, never saved with the series
def doc_of(day, plays, n, at, spare=None):
    own = lambda xs: [{k: v for k, v in x.items() if k not in OWN} for x in xs or []]
    r = {x["id"]: i + 1 for i, x in enumerate(sorted(plays, key=lambda x: -x.get("n", 0)))}
    return {"v": REMAKE.get(day, 1), "day": day, "at": at, "n": n, "plays": [{**x, "no": r[x["id"]]} for x in own(plays)], "spare": own(spare)}

def hand_over(key, day, plays, n, more, at, sb_put):
    """what worker/plays-pick.js needs to ask Claude: the clips and the stories, and the rules' own list in case Claude can't answer"""
    cands = sorted(more["cands"], key=lambda x: (x["lg"], x["start"] or "", x["ev"], x["at"]))
    sb_put(f"plays/in-{key}", {"v": 1, "day": day, "at": at, "n": n, "games": more["games"], "cands": [{k: v for k, v in x.items() if k not in ("n", "k", "who")} for x in cands],
                               "backup": doc_of(day, plays if len(plays) >= LEAST else [], n, at, more.get("spare"))})
    sb_put("plays/auto", {"key": key, "at": at, "tries": 0, "next": 0, "done": ""}); print("best plays: handed over", key, len(cands), "of", n)

def swap(day, sb_fields, sb_put):
    path, src = f"plays/{day}", f"plays/in-{day}"; d = sb_fields([path], ["v", "day", "at", "n", "by", "usage", "drop", "swap", "plays"]).get(path) or {}
    todo = {a: b for a, b in SWAP[day].items() if any(x["id"] == a for x in d.get("plays") or [])}
    if not todo: return
    new = {x["id"]: {k: v for k, v in x.items() if k not in ("pid", "ds")} for x in (sb_fields([src], ["cands"]).get(src) or {}).get("cands") or []}
    todo = {a: b for a, b in todo.items() if b in new and not any(x["id"] == b for x in d["plays"])}
    if not todo: return print("best plays: nothing to swap in", day)
    d["plays"] = sorted([new[todo[x["id"]]] if x["id"] in todo else x for x in d["plays"]], key=lambda x: x["at"]); d["swap"] = {**(d.get("swap") or {}), **todo}
    sb_put(path, d); print("best plays: swapped", day, todo)

# Jan 1's set was saved before sets had spares: these are its stand-ins, read off the day's list by hand
SPARES = {"2027-01-01": ["50939226", "50942345", "50939076", "50942760", "50941260", "50941906", "50941530", "50940324", "50942482", "50941724", "50942222", "50942806", "50941649"]}
def spares(day, sb_fields, sb_put):
    path, src = f"plays/{day}", f"plays/in-{day}"; d = sb_fields([path], ["day", "plays", "spare", "out", "ok"]).get(path) or {}
    gone = {x["id"] for k in ("plays", "spare", "out") for x in d.get(k) or []}; add = [i for i in SPARES[day] if i not in gone]
    if not d.get("day") or d.get("ok") or not add: return
    c = {x["id"]: {k: v for k, v in x.items() if k not in ("pid", "ds")} for x in (sb_fields([src], ["cands"]).get(src) or {}).get("cands") or []}
    s = (d.get("spare") or []) + [c[i] for i in add if i in c]; sb_put(path, {"spare": s}, True); print("best plays: spares for", day, len(s))

def run(now, sb_fields, sb_put, T):
    ct = now.astimezone(T.CT); day = (ct.date() - datetime.timedelta(days=1)).isoformat()
    if day in SWAP: swap(day, sb_fields, sb_put)
    if day in SPARES: spares(day, sb_fields, sb_put)
    if ct.hour >= 15: return
    got = sb_fields([f"plays/{day}", "plays/auto"], ["v", "key", "at", "done"]); was, auto = got.get(f"plays/{day}"), got.get("plays/auto") or {}
    if was and was.get("v") == REMAKE.get(day, 1): return trial(now, auto, sb_fields, sb_put, T)
    if auto.get("key") == day:   # Claude has it. The rules' list goes out if it failed or takes too long, so there is always a series
        if auto.get("done") == "failed" or (now - T.parse(auto.get("at"))).total_seconds() > WAIT:
            b = (sb_fields([f"plays/in-{day}"], ["backup"]).get(f"plays/in-{day}") or {}).get("backup")
            if b: sb_put(f"plays/{day}", b); print("best plays:", day, "the rules' list,", len(b["plays"]))
        return
    games, open_ = build(day, T)
    if open_ and ct.hour < 5: return
    # clips go up about 10 minutes after the play: give the last game's half an hour (3 hours from its start)
    ends = [T.parse(e.get("date")) for _, e, *_ in games]
    if ct.hour < 5 and ends and (now - max(ends)).total_seconds() < 3 * 3600: return
    plays, n, more = choose(day, games, T)
    if len(plays) < LEAST and ct.hour < 12: return   # a thin day gets more tries until noon
    hand_over(day, day, plays, n, more, T.iso(now), sb_put)

def trial(now, auto, sb_fields, sb_put, T):
    """past days picked once to compare, saved apart as plays/try-<day>, which nobody is shown; the answer is printed here"""
    if str(auto.get("key") or "").startswith("try-"):
        k = auto["key"]; d = sb_fields([f"plays/{k}"], ["plays", "usage"]).get(f"plays/{k}") or {}
        for x in d.get("plays") or []: print(" ", k, x["lg"], x["h"], "|", x.get("say", ""), "|", x.get("why", ""))
        print(" ", k, auto.get("done") or "waiting", d.get("usage"))
        if not auto.get("done") and (now - T.parse(auto.get("at"))).total_seconds() < WAIT: return
    if not TRY: return
    have = sb_fields([f"plays/in-try-{d}" for d in TRY], ["v"]); day = next((d for d in TRY if f"plays/in-try-{d}" not in have), None)
    if day: games, _ = build(day, T); plays, n, more = choose(day, games, T); hand_over("try-" + day, day, plays, n, more, T.iso(now), sb_put)

if __name__ == "__main__":
    import tick as T
    day = sys.argv[1]; games, open_ = build(day, T); plays, n, more = choose(day, games, T); print(day, len(games), "games over,", open_, "still on,", n, "clips")
    for x in plays: print(f"{x['n']:>3} {x['lg']:<6}{x['k']:<6}{x['d']:>3}s {x['h']} | {x.get('why', '')} | {x.get('when', '')} {x.get('sa', '')}-{x.get('sh', '')} | {x['a']['ab']} {x['a']['p']} {x['h_']['ab']} {x['h_']['p']} {x['fin']}")
    json.dump(doc_of(day, plays, n, T.iso(T.now_utc())), open(f"/tmp/plays-{day}.json", "w"))
    hand_over(day, day, plays, n, more, T.iso(T.now_utc()), lambda p, d: json.dump(d, open("/tmp/" + p.replace("/", "-") + ".json", "w")))
