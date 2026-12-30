"""DJ picks the Game of the day (DJ, Dec 29, 2026: "I want to help manually pick the game of the day for the next amount of days
that slates are generated. Hoping my edits or selections will help you going forward"). Notes: docs/pages/discover.md.

  users/gotd-options   written here after the morning build: for today and the next three days, every game with Slate's order
                       and the true reason for each. The picker (src/app/239-gotd-pick.js, through worker/gotd.js) shows it.
  users/gotd-picks     written by worker/gotd.js: days: {"<day>": {id, tags, note, at, name, slate: {id, name}, shown: [...]}}
  slates/<day>.gotd    what everyone sees. DJ's pick goes in whole, with by: "dj" and slate: what Slate would have picked.

scripts/tick.py calls settle() before slates.game_of_day, so a day DJ hasn't picked works exactly as before.

  python3 scripts/gotd.py --report     DJ's picks beside Slate's, with his reasons (needs the feedback reader key)
"""
import datetime, sys

OPTIONS, PICKS = "users/gotd-options", "users/gotd-picks"
DAYS, SHOW, PER_LEAGUE = 4, 8, 3
KEEP = ("id", "league", "away", "home", "awayAbbr", "homeAbbr", "awayShort", "homeShort", "awayRecord", "homeRecord", "awayRank", "homeRank",
        "awayColor", "homeColor", "awayAlt", "homeAlt", "start", "note")


def day_games(SL, day):
    docs = SL.sb_get([f"slates/{day}{x}" for x in ("", "-ncaam", "-ncaaw", "-ncaaf")])
    return list({g["id"]: g for d in docs.values() for g in d.get("games") or [] if g.get("id") and g.get("league") and g.get("away") and g.get("home")}.values())


def why_of(SL, g, games):
    """The reason shown for a game, true whatever its place in the order (the words are SCN_WHY in src/app/292-scenes.js)."""
    a, h, rk = SL.pct(g, "away"), SL.pct(g, "home"), [g.get("awayRank"), g.get("homeRank")]
    if g["league"] not in SL.SOCCER and a is not None and h is not None and min(a, h) >= .6:
        rest = [(SL.pct(x, "away"), SL.pct(x, "home")) for x in games if x["id"] != g["id"] and x["league"] == g["league"]]
        rest = [(x + y) / 2 for x, y in rest if x is not None and y is not None]
        if rest and all(x < (a + h) / 2 for x in rest): return "records"
    if all(rk): return "ranked"
    wa, wh = SL.wld(g, "away"), SL.wld(g, "home")
    if wa[0] > wa[1] and wh[0] > wh[1]: return "winning"
    return "post" if g.get("post") else "top25" if any(rk) else "pick"


def order(SL, games):
    """Every game, in the order Slate would pick them: its pick, then its pick if that game weren't there, and so on."""
    rest, out = list(games), []
    while rest:
        b = SL.best_game(rest) or SL.next_best(rest)
        if not b: break
        g = next(x for x in rest if x["id"] == b["id"]); rest.remove(g); out.append(g)
    return out


def slate_pick(SL, games):
    b = SL.best_game(games) or SL.next_best(games)
    return {"id": b["id"], "why": b["why"]} if b else None


def write_options(SL, today):
    """All games for the picker: Slate's pick first, then strong ones from a mix of leagues (top), then the rest in order."""
    days = {}
    for k in range(DAYS):
        day = (datetime.date.fromisoformat(today) + datetime.timedelta(days=k)).isoformat()
        gs = day_games(SL, day)
        if not gs: continue
        ranked, per, top = order(SL, gs), {}, []
        for g in ranked:
            if len(top) < SHOW and per.get(g["league"], 0) < PER_LEAGUE: top.append(g["id"]); per[g["league"]] = per.get(g["league"], 0) + 1
        rows = []
        for g in ranked:
            r = {f: g[f] for f in KEEP if g.get(f) not in (None, "")}
            r["tv"] = (g.get("tv") or [])[:2]; r["why"] = why_of(SL, g, gs); rows.append(r)
        # Slate's own words for its pick, so the picker says what the app will say
        sp = slate_pick(SL, gs)
        for r in rows:
            if sp and r["id"] == sp["id"]: r["why"] = sp["why"]
        days[day] = {"slate": sp and sp["id"], "top": top, "games": rows}
    SL.sb_put(OPTIONS, {"for": today, "at": SL.iso(datetime.datetime.now(SL.UTC)), "days": days})
    return {d: len(v["games"]) for d, v in days.items()}


def settle(SL, day, pick):
    """DJ's pick for the day, put on slates/<day> in one write. None when there is nothing to do: no pick, already on, the game is
    gone from the day, or one of the two games has started (nobody's Game of the day changes under them)."""
    if not pick or not pick.get("id"): return None
    v = SL.sb_get([f"slates/{day}"]).get(f"slates/{day}")
    if not v: return None
    cur = v.get("gotd") or {}
    if cur.get("id") == pick["id"] and cur.get("by") == "dj": return None
    gs = day_games(SL, day); by = {g["id"]: g for g in gs}; g = by.get(pick["id"])
    if not g: return None
    now = datetime.datetime.now(SL.UTC)
    if cur.get("id") != pick["id"]:
        for x in (g, by.get(cur.get("id"))):
            t = x and SL.parse(x.get("start"))
            if t and t <= now: return None
    sp = slate_pick(SL, gs)
    why = sp["why"] if sp and sp["id"] == g["id"] else why_of(SL, g, gs)
    new = {"id": g["id"], "why": why, **{k: g[k] for k in ("awayRecord", "homeRecord") if g.get(k)},
           "by": "dj", "slate": cur.get("slate") or sp, "rule": SL.GOTD_RULE, "at": SL.iso(now)}
    if cur.get("id") == g["id"] and cur.get("g"): new["g"] = cur["g"]
    elif hasattr(SL, "gotd_facts"):
        try:
            f = SL.gotd_facts(day, g)
            if f is not None: new["g"] = f
        except Exception as e: print("game of the day facts failed", day, e)
    v["gotd"] = new; SL.sb_put(f"slates/{day}", v)
    return g["id"]


def report():
    import feedback
    d = feedback.post("/api/gotd", {"key": feedback.key(), "action": "list"})
    ps = d.get("picks") or {}
    if not ps: print("No picks yet."); return
    same = sum(1 for p in ps.values() if p.get("id") == (p.get("slate") or {}).get("id"))
    print(f"{len(ps)} days picked, {same} the same as Slate")
    for day in sorted(ps):
        p = ps[day]; s = p.get("slate") or {}
        print(f"\n{day}  DJ: {p.get('name')} ({p.get('id')})" + ("  = Slate's pick" if p.get("id") == s.get("id") else f"\n            Slate: {s.get('name')} ({s.get('id')})"))
        if p.get("tags"): print("            why: " + ", ".join(p["tags"]))
        if p.get("note"): print("            note: " + p["note"])


if __name__ == "__main__":
    if "--report" in sys.argv: report()
    else: print(__doc__)
