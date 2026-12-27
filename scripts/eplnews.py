"""Premier League team news: who is out or a doubt, for the matchup preview (Web 3.309.0).

ESPN has no soccer injury list at all, so the matchup page said "No injuries reported" on a day Manchester United had
five players out (DJ, Dec 27, 2026: "doesn't look accurate"). The Premier League publishes every player's status with its own Fantasy
game (free, no key). This reads it, keeps only the players who aren't fully available, and saves them to live/epl-out:

    {"at": when it was read, "teams": {"MAN": [{"n": "L. Yoro", "f": "Leny Yoro", "s": "out|doubt|susp", "why": "Hamstring injury",
                                                "back": "02 Jan", "pct": 25, "min": 810, "on": "2026-12-05"}]}}

Team keys are ESPN's abbreviations. Run by scripts/tick.py every 10 minutes; written when something changed, and at least
every 2 hours so the app can tell a current list from one that stopped updating. `python3 scripts/eplnews.py` prints it.
"""
import datetime, json, re, urllib.request

URL = "https://fantasy.premierleague.com/api/bootstrap-static/"
ESPN = {"MCI": "MNC", "MUN": "MAN"}   # the only two short names ESPN spells its own way
STATUS = {"i": "out", "s": "susp", "d": "doubt", "n": "out"}   # "a" is available, "u" has left the club or is out on loan


def names(p):
    first, second, web, known = (str(p.get(k) or "").strip() for k in ("first_name", "second_name", "web_name", "known_name"))
    if " " in known: return known[0] + ". " + known.split(" ", 1)[1], known   # "Gabriel Martinelli"
    bare = web.split(".")[-1].strip()                       # "B.Fernandes" -> "Fernandes"
    # the family name the way the full name writes it ("De Ligt" -> "de Ligt")
    m = re.search(r"(?<!\w)" + re.escape(bare) + r"(?!\w)", first + " " + second, re.I)
    fam = m.group(0) if m else bare
    if fam and fam.lower() in (first.lower(), (first + " " + second).lower()): return fam, fam   # one-name players: Murillo
    if first and fam.lower().startswith(first.lower() + " "): return first[0] + ". " + fam[len(first) + 1:], fam   # "Chadi Riad"
    if not first or not fam: return web or second, (first + " " + second).strip()
    return first[0] + ". " + fam, first.split()[0] + " " + fam


def split_news(t):
    """'Hamstring injury - Expected back 02 Jan' -> ('Hamstring injury', '02 Jan'); an unknown return or a chance gives no date"""
    t = re.sub(r"\s+", " ", str(t or "")).strip()
    why, _, rest = t.partition(" - ")
    m = re.search(r"(?:expected back|until|return(?:s|ing)?(?: on)?)\s+(\d{1,2} [A-Z][a-z]{2})", rest or t, re.I)
    if not rest and m: why = t[:m.start()].strip(" -,")
    return why[:80], m.group(1) if m else ""


def parse(d):
    """The fantasy game's data -> {team: [players]}, or None when it doesn't look like the usual feed."""
    teams = {t.get("id"): ESPN.get(t.get("short_name"), t.get("short_name")) for t in d.get("teams") or []}
    els = d.get("elements") or []
    if len(teams) != 20 or len(els) < 300: return None
    out = {t: [] for t in teams.values()}
    for p in els:
        s = STATUS.get(p.get("status")); ab = teams.get(p.get("team"))
        if not s or not ab: continue
        why, back = split_news(p.get("news")); n, f = names(p)
        if not n or re.search(r"\b(joined|loan|transfer|left the club|contract)\b", why, re.I): continue
        row = {"n": n, "f": f, "s": s, "why": why, "min": int(p.get("minutes") or 0)}
        if back: row["back"] = back
        pct = p.get("chance_of_playing_this_round")
        if pct is None: pct = p.get("chance_of_playing_next_round")
        if s == "doubt":
            if pct == 0: row["s"] = "out"
            elif pct is not None: row["pct"] = pct
        if p.get("news_added"): row["on"] = str(p["news_added"])[:10]
        out[ab].append(row)
    rank = {"out": 0, "susp": 0, "doubt": 1}
    for v in out.values(): v.sort(key=lambda r: (rank[r["s"]], -r["min"], r["n"]))
    return out


def fetch():
    req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0 (compatible; sports-app)", "Accept": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=30))


def run(now, games, sb_get, sb_put):
    if not any((g or {}).get("league") == "epl" for g in games): return   # only on a day with Premier League games
    teams = parse(fetch())
    if teams is None: print("epl team news: the feed changed shape"); return
    old = sb_get(["live/epl-out"]).get("live/epl-out") or {}
    try: age = (now - datetime.datetime.fromisoformat(str(old.get("at")).replace("Z", "+00:00"))).total_seconds()
    except ValueError: age = 1e9
    if old.get("teams") == teams and age < 7200: return
    sb_put("live/epl-out", {"at": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "teams": teams})
    print("epl team news:", sum(len(v) for v in teams.values()), "players")


if __name__ == "__main__":
    for ab, rows in sorted((parse(fetch()) or {}).items()):
        print(ab); [print("   ", r) for r in rows]
