#!/usr/bin/env python3
"""Builds the three redesign mockups (a.html, b.html, c.html) as self-contained files.
   python3 mockups/redesign/build.py
Data: slate-snapshot.raw.json is the test account's real slate, read from the live app on Sat Dec 12, 2026, 9:10 PM CT.
Nothing here is loaded by the app."""
import json, re, base64, os
H = os.path.dirname(os.path.abspath(__file__))
rd = lambda p: open(os.path.join(H, p), encoding="utf-8").read()
b64 = lambda p: base64.b64encode(open(os.path.join(H, p), "rb").read()).decode()

raw = json.load(open(os.path.join(H, "slate-snapshot.raw.json")))
games = []
for i, g in enumerate(raw):
    tm = re.search(r", (\d+:\d+ [AP]M)\.", g["aria"]).group(1)
    side = {c.split()[0]: (t, a) for c, t, a in g["side"]}
    st = side.get("s-row", side.get("s-final", ("", "")))[0]
    state = "final" if g["done"] else ("pre" if st.startswith("in ") else "live")
    wx = side.get("s-wx")
    def team(t, col):
        m = re.search(r"background: rgb\((\d+), (\d+), (\d+)\); --ring: (#\w+)", t["style"])
        bg = "#%02x%02x%02x" % tuple(int(x) for x in m.groups()[:3])
        return dict(ab=t["abbr"], rk=t["rk"], nm=t["nm"], rec=t["rec"], sc=t["sc"], col=col or bg, ring=m.group(4), lose="lose" in t["cls"])
    hl = []
    for s, t in g["hl"]:
        c = re.search(r"rgb\((\d+), (\d+), (\d+)\)", s)
        m = re.match(r"([A-Z&']+): (.*)", t)
        hl.append(dict(ab=m.group(1) if m else "", t=m.group(2) if m else t, team=bool(c)))
    lg = g["lg"]
    games.append(dict(id=i, state=state, time=tm, lg=lg[0], lgs=lg[1] if len(lg) > 1 else "", ev=lg[2].replace(" ", " ") if len(lg) > 2 else "",
        a=team(g["teams"][0], g["stripe"][0]), h=team(g["teams"][1], g["stripe"][1]), status=st, net=side.get("net", ("", ""))[0],
        wx=(dict(t=wx[0], label=wx[1].replace("Weather: ", "")) if wx else None), hl=hl, tag=g["tag"], soccer=lg[0] == "MLS"))
DATA = dict(
    day="Sat, Dec 12", dayLong="Saturday, December 12", count=15, now="9:10 PM", games=games,
    golf=dict(lg="Men's golf", time="1:00 PM", name="Grant Thornton Invitational", sub="Day 2 of 3 · Started 1:00 PM · Mixed teams · Tiburón Golf Club, Naples, Fla.",
              playing=["Korda / Brennan", "Ko / Day", "Henderson / Conners", "Woad / Fitzpatrick", "Thompson / English"], more="Show all 16", nets=["Golf Channel", "NBC"]),
    bets=dict(n=5, tally=["1 live", "2 leaned right", "1 leaned wrong"]),
    logos={f[:-4]: "data:image/png;base64," + b64("assets/logos/" + f) for f in sorted(os.listdir(os.path.join(H, "assets/logos")))})

faces = json.load(open(os.path.join(H, "assets/fonts/faces.json")))
def font(css_name):
    out = []
    for b in faces[css_name]:
        fn = re.search(r"FILE:([^)]+)", b).group(1)
        out.append(b.replace("FILE:" + fn, "data:font/woff2;base64," + b64("assets/fonts/" + fn)))
    return "\n".join(out)
DIRS = {
    "a": ("Rundown", ["Archivo.css", "IBM+Plex+Mono.css"]),
    "b": ("Marquee", ["Archivo.css", "Big+Shoulders+Display.css"]),
    "c": ("Press Box", ["Archivo.css", "Fraunces.css"]),
}
shell = rd("src/shell.html"); common = rd("src/common.js"); base = rd("src/base.css")
for k, (name, fonts) in DIRS.items():
    html = (shell.replace("%NAME%", name).replace("%KEY%", k)
            .replace("%FONTS%", "\n".join(font(f) for f in fonts))
            .replace("%CSS%", base + "\n" + rd("src/%s.css" % k))
            .replace("%DATA%", json.dumps(DATA, ensure_ascii=False, separators=(",", ":")))
            .replace("%JS%", common + "\n" + rd("src/%s.js" % k)))
    open(os.path.join(H, k + ".html"), "w", encoding="utf-8").write(html)
    print(k, name, len(html) // 1024, "KB")
