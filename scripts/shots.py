#!/usr/bin/env python3
"""Screenshots of Slate at DJ's three phone shapes, from the index.html you just built (python3 build.py first).

    SLATE_PASS=<test passcode> python3 scripts/shots.py lineup games
    SLATE_PASS=... python3 scripts/shots.py game:Raiders feed:Raiders --sizes folded,iphone
    SLATE_PASS=... python3 scripts/shots.py lineup --scroll .sl-bets       (scroll an element into view first)
    SLATE_PASS=... python3 scripts/shots.py settings --click "#set-sfb"    (tap a button first, e.g. to open a sheet)
    python3 scripts/shots.py lineup games --text xl --tomorrow --full          (no passcode: read-only, saves are blocked)
    SLATE_PASS=... python3 scripts/shots.py games --league WCBB --filter "Both ranked"   (a league tab, then a filter in the row under it)
    python3 scripts/shots.py lineup --gate                                  (the log-in page; --gate invite = the sign-up page)
    SLATE_PASS=... python3 scripts/shots.py settings --readonly --name welcome-2 --eval "document.querySelector('#acct button').click(); document.querySelector('.wl-next').click()"

Options: --text xs|s|m|l|xl|auto (the Text size setting, for this run only), --look dark|paper (the theme, with its own accent, for this run only), --font archivo|mona|flex|saira|noto|serif (the Font setting, for this run only), --teams "A,B" (favorite teams for this run; add --readonly so they are never saved), --players "nba:3945274:Luka Doncic:LAL:Los Angeles Lakers,..." (players you follow, for this run; add --readonly), --newsletters "pulse,bounce" (The Athletic newsletters under the slate, for this run), --tap "sel" (a real finger tap on the first visible match, after --click), --drag "sel@dx,dy[,ms]" (a real finger drag of the first visible match, after --tap, taking ms (default 400); prints where it ended up), --yesterday (the day before: finished games), --tomorrow (the slate's next day:
upcoming games), --full (the whole page, not just the first screen), --wait seconds,
--espn-swap "a=>b,c=>d" (change ESPN request URLs, e.g. "dates=202611=>dates=202511" to show last season's games),
--init "js" (run before the page loads, e.g. "localStorage.setItem('slate-welcome','1')" opens the welcome a new person gets), --eval "js" (run in the page just before each screenshot, e.g. to tap something; what it returns is printed), --name label (added to the file names),
--steps file.js (pieces of JS split by lines of ---, one screenshot after each: a swipe or an animation moment by moment; scripts/steps/feed-swipe.js is a game swipe on the Live feed),
--safe-top 82 (the status bar height the page is told: 82 on the upright open Duo, 59 on an iPhone; without it 0),
--simple [l|xl|xxl] (Simple mode on for this run, at that text size; tap its buttons with --eval),
--old-app (an iPhone app build from before Three pages: shows the Classic menu; without it the app hands the bottom of the screen to the page), --app 3.226.0 (the iPhone app version the page is told; 3.226.0+ draws its own small clock on the folded Duo),
--pane left|right (open Duo: which side the page, game, filters and --click go to; default right; --eval runs on the whole screen),
--sizes sbfold,sbopen (the Duo with Apple's sidebar, Slate Labs: the page beside it; --eval "JSON.stringify(SIDE.slice(-1)[0])" prints what the sidebar shows),
--two (open Duo, 3.141.0: show two pages side by side; without it the page is full screen),
--doc "path=file.json" (show a shared document, e.g. newsdeep/play-day-2026-12-02, with that file's contents for this run),
--scene lights (the admin preview of a daily visual on the slate; use with --readonly),
--snow (as if it's snowing where the person is: falling snow, and the page is dark whatever --look says),
--readonly (with a passcode: log in but block every save), --golf-demo over|live|pre (a past golf Sunday and a TGL match on the day shown, golf rules on; use with --readonly), --darts-demo pre|live|over (the World Darts Championship from this copy of the worker), --wx-demo (made-up weather on football, soccer and baseball games, every icon in turn), --cw-demo (made-up "watching too" names on every slate game), --frd-demo (made-up friends, an ask and a friend's slate in the Friends sheet), --gate [invite] (no passcode: show the log-in page, or the sign-up page with a pretend invite),
--ice 1451 (the hockey Live feed's power play line as if the NHL sent that: away goalie, away skaters, home skaters, home goalie),
--safari (the website in Safari on an iPhone, not the app; invites get a pretend TestFlight link).

Pages: any view SlateApp.go() opens (lineup, games, teams, moments, best, news, settings, notify, rules),
plus game:<team> (that game's matchup page), look:<team> (its quick look on All games) and feed:<team> (its Live feed), found on All games by team name.

Sizes (--sizes, default all of them):
    folded  iPhone Duo folded: 466 x 678, the app's side column on the right (strip mode, 84-point inset)
    open    iPhone Duo unfolded and sideways: 765 x 538, one page full screen (3.141.0); --two for two pages, each its own page
    upright iPhone Duo unfolded and upright, Picture in Picture on the top half: 538 x 454
    tall    iPhone Duo unfolded and upright, whole screen: 538 x 765 (iOS keeps a small side-bar tab over the top left edge)
    iphone  a regular iPhone: 390 x 844
The page is told which phone it's on, so the test profile's own Phone setting doesn't matter (nothing is saved).

Prints each screenshot's path, any page errors, and pages wider than the screen (sideways scrolling).
Screenshots go to /tmp/slate-shots/ (not the repo). Open them with your image viewer or Read tool and look.

The passcode: use the test profile's (ask DJ). Never write it into the repo: the repo is public.
Needs Playwright: pip install playwright --break-system-packages && python3 -m playwright install chromium
"""
import json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def site_headers():  # the headers the live site sends with every file (_headers, the lines under "/*")
    out = {}
    try:
        on = False
        for line in open(os.path.join(ROOT, "_headers"), encoding="utf-8"):
            if line.strip() and not line[0].isspace(): on = line.strip() == "/*"
            elif on and ":" in line: k, v = line.strip().split(":", 1); out[k.strip()] = v.strip()
    except OSError: pass
    return out


SITE_HEADERS = site_headers()
SITE = "https://slate.djvillhard.workers.dev/"
SIZES = {
    "folded": {"w": 466, "h": 678, "device": "duo", "strip": True, "inset": 84},
    "open": {"w": 765, "h": 538, "device": "duo", "strip": False, "inset": 0},
    # unfolded and UPRIGHT with Picture in Picture on the top half: the app gets the bottom half (measured from DJ's screenshot)
    "upright": {"w": 538, "h": 454, "device": "duo", "strip": False, "inset": 0},
    "tall": {"w": 538, "h": 765, "device": "duo", "strip": False, "inset": 0},   # unfolded and upright, the whole screen (DJ, Nov 26)
    # the iPhone Duo's own sidebar (Slate Labs, 291-duo-sidebar.js): the page's width beside iOS's 84-point column
    "sbfold": {"w": 382, "h": 678, "device": "duo", "strip": False, "inset": 0, "side": True},
    "sbopen": {"w": 867, "h": 669, "device": "duo", "strip": False, "inset": 0, "side": True},
    "iph382": {"w": 382, "h": 678, "device": "iphone", "strip": False, "inset": 0},  # a regular iPhone cut to sbfold's size, to compare the two
    "iphone": {"w": 390, "h": 844, "device": "iphone", "strip": False, "inset": 0},
}
OUT = "/tmp/slate-shots"


def make_video(frames, out):  # --video: screencast frames (time, jpeg) -> an H.264 mp4 that plays on an iPhone
    import base64, shutil, subprocess, tempfile
    if not frames: return "no frames"
    d = tempfile.mkdtemp(prefix="slate-video-")
    lines = []
    for n, (t, data) in enumerate(frames):
        f = os.path.join(d, f"{n:05d}.jpg"); open(f, "wb").write(base64.b64decode(data))
        dur = (frames[n + 1][0] - t) if n + 1 < len(frames) else 0.5
        lines += [f"file '{f}'", f"duration {max(dur, 0.001):.4f}"]
    lines.append(f"file '{os.path.join(d, f'{len(frames) - 1:05d}.jpg')}'")
    open(os.path.join(d, "list.txt"), "w").write("\n".join(lines) + "\n")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", os.path.join(d, "list.txt"), "-vf", "fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
                    "-c:v", "libx264", "-profile:v", "high", "-crf", "26", "-preset", "slow", "-movflags", "+faststart", out], check=True)
    shutil.rmtree(d, ignore_errors=True)
    return f"{out} ({len(frames)} frames, {frames[-1][0] - frames[0][0]:.1f}s, {os.path.getsize(out) // 1024} KB)"


def main():
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help"):
        print(__doc__); return
    pw = os.environ.get("SLATE_PASS", "").strip()
    if not pw:   # DJ's Claude project keeps the test account's passcode in its project files (never in this repo, which is public)
        try: pw = open("/mnt/project-files/test-account/passcode").read().strip()
        except Exception: pw = ""
    if "--gate" in args: pw = ""
    if not pw: print("No SLATE_PASS: loading without a passcode (the default profile, read-only: every save is blocked).")
    prof = 0  # --profile SECONDS: record the page's CPU use for that long (after --tap) and print where the time went
    # (line numbers are index.html's: build with python3 build.py --plain first to get real ones, then build normally again)
    tap = None  # --tap "sel": a real touch tap, after --click
    drag = None  # --drag "sel@dx,dy": a real finger drag (touch down, move in steps, lift) from the middle of the first visible match, after --tap
    nls = None  # --newsletters "pulse,bounce": The Athletic newsletters shown under the slate, for this run only
    players = None  # --players: the players followed, for this run only
    teams = None  # --teams "Notre Dame,Duke": favorite teams for this run only (read-only, never saved)
    sizes, wait, scroll, pages, text, tomorrow, full, look, league, filt, click = list(SIZES), 6.0, None, [], None, False, False, None, None, None, None
    oldapp = False
    appver = "3.0"
    rsz = None
    safetop = 0
    steps = []
    pageclk = False
    two = False
    safari = False  # --safari: the website in Safari on an iPhone (no app shell), with a pretend TestFlight link for invites
    simple = ""  # --simple [l|xl|xxl]: Simple mode on for this run (287-simple.js), at that text size
    pane = "right"
    font = ""  # --font: the Font setting for this run (233-fonts.js)
    ev, name, readonly, gate = None, "", False, None
    dartsdemo = ""; wxdemo = False; golfdemo = ""  # --wx-demo: made-up weather for every game (3.241.0)
    frddemo = False  # --frd-demo: made-up friends in the Friends sheet (3.257.0)
    cwdemo = False  # --cw-demo: made-up "watching too" names on every game (3.255.0)
    inits = []  # --init "js": run before the page loads, every load (e.g. localStorage.setItem('slate-welcome','1') opens the new-person welcome)
    fake_docs = {}  # --doc "path=file.json": show a shared document (e.g. newsdeep/play-day-2026-12-02) with this file's contents
    swaps = []  # --espn-swap "a=>b,c=>d": change ESPN request URLs (e.g. show last season's playoffs: "dates=202611=>dates=202511")
    video, cwnames, cwall = False, [], False
    i = 0
    while i < len(args):
        a = args[i]
        if a == "--pane": pane = args[i + 1]; i += 2; continue
        if a == "--sizes": sizes = [s.strip() for s in args[i + 1].split(",") if s.strip()]; i += 2; continue
        if a == "--wait": wait = float(args[i + 1]); i += 2; continue
        if a == "--scroll": scroll = args[i + 1]; i += 2; continue
        if a == "--click": click = args[i + 1]; i += 2; continue
        if a == "--text": text = args[i + 1].lower(); i += 2; continue
        if a == "--look": look = args[i + 1]; i += 2; continue
        if a == "--profile": prof = float(args[i + 1]); i += 2; continue
        if a == "--tap": tap = args[i + 1]; i += 2; continue
        if a == "--drag": drag = args[i + 1]; i += 2; continue
        if a == "--newsletters": nls = [t.strip() for t in args[i + 1].split(",") if t.strip()]; i += 2; continue
        if a == "--players": players = [dict(zip(("lg", "id", "name", "team", "teamName"), x.strip().split(":"))) for x in args[i + 1].split(",") if x.strip()]; i += 2; continue
        if a == "--teams": teams = [t.strip() for t in args[i + 1].split(",") if t.strip()]; i += 2; continue
        if a == "--league": league = args[i + 1]; i += 2; continue
        if a == "--filter": filt = args[i + 1]; i += 2; continue
        if a == "--tomorrow": tomorrow = True; i += 1; continue
        if a == "--simple":
            if i + 1 < len(args) and args[i + 1] in ("l", "xl", "xxl"): simple = args[i + 1]; i += 2
            else: simple = "l"; i += 1
            continue
        if a == "--yesterday": tomorrow = "prev"; i += 1; continue  # the day before: finished games
        if a == "--full": full = True; i += 1; continue
        if a == "--two": two = True; i += 1; continue  # open Duo (3.141.0): two pages side by side instead of one full-screen page
        if a == "--old-app": oldapp = True; i += 1; continue
        if a == "--app": appver = args[i + 1]; i += 2; continue
        if a == "--page-clock": pageclk = True; i += 1; continue  # an app build that leaves the folded Duo's clock to the page (under the hammer)  # the iPhone app's version the page is told (default 3.0), e.g. 3.226.0 for Slate's own Duo clock
        if a == "--eval": ev = args[i + 1]; i += 2; continue
        if a == "--resize": rsz = [int(x) for x in args[i + 1].lower().split("x")]; i += 2; continue  # --resize 951x669: after load, change the window (folding or opening the Duo)
        if a == "--init": inits.append(args[i + 1]); i += 2; continue
        if a == "--safe-top": safetop = int(args[i + 1]); i += 2; continue  # the phone's status bar height in points, as env(safe-area-inset-top): 82 on the upright open Duo, 59 on an iPhone
        if a == "--steps": steps = [x.strip() for x in open(args[i + 1], encoding="utf-8").read().split("\n---\n") if x.strip()]; i += 2; continue  # --steps file.js: pieces of JS split by a line "---", one screenshot after each (-s0, -s1, ...), to look at a swipe or an animation moment by moment
        if a == "--name": name = args[i + 1]; i += 2; continue
        if a == "--video": video = True; i += 1; continue  # record the run as a video (the Slate video, 3.259.0); prints where it is and when --eval started
        if a == "--cw-all": cwall = True; i += 1; continue
        if a == "--cw-names": cwnames = [t.strip() for t in args[i + 1].split(",") if t.strip()]; i += 2; continue
        if a == "--espn-swap": swaps += [x.split("=>", 1) for x in args[i + 1].split(",") if "=>" in x]; i += 2; continue
        if a == "--readonly": readonly = True; i += 1; continue
        if a == "--scene": inits.append("Object.defineProperty(window,'slateIsAdmin',{get:function(){return function(){return true}},set:function(){}});if(localStorage.getItem('slate-scene-try')===null)localStorage.setItem('slate-scene-try','" + args[i + 1] + "')"); i += 2; continue  # a daily visual's admin preview (292-scenes.js)
        if a == "--snow": i += 1; continue  # 3.302.0: as if it's snowing where the person is
        if a == "--frd-demo": frddemo = True; i += 1; continue  # 3.257.0: /api/friends answers with made-up friends
        if a == "--cw-demo": cwdemo = True; i += 1; continue  # 3.255.0: made-up "watching too" names on every game of the day (/api/cowatch)
        if a == "--golf-demo": golfdemo = args[i + 1]; i += 2; continue  # 3.307.0: over|live|pre, a past golf Sunday and a TGL match moved to the day shown, with every golf rule on
        if a == "--ice": i += 2; continue
        if a == "--darts-demo": dartsdemo = args[i + 1]; i += 2; continue  # 4.29.0: pre|live|over, the darts from worker/darts.js (over = with made-up quarter-final results)
        if a == "--wx-demo": wxdemo = True; i += 1; continue  # 3.241.0: made-up weather from /api/wx (every kind of icon, in turn), since Open-Meteo can't be reached from a sandbox
        if a == "--doc": k, f = args[i + 1].split("=", 1); fake_docs[k] = json.load(open(f)); i += 2; continue  # a shared document as this file has it, for this run only
        if a == "--font": font = args[i + 1]; i += 2; continue
        if a == "--safari": safari = True; i += 1; continue
        if a == "--gate":
            gate = "login"; i += 1
            if i < len(args) and args[i] == "invite": gate = "invite"; i += 1
            continue
        pages.append(a); i += 1
    bad = [s for s in sizes if s not in SIZES]
    if bad: sys.exit("Unknown size: " + ", ".join(bad) + " (folded, open, iphone)")
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit("Playwright isn't installed: pip install playwright --break-system-packages && python3 -m playwright install chromium")
    index, ver = os.path.join(ROOT, "index.html"), os.path.join(ROOT, "version.json")
    os.makedirs(OUT, exist_ok=True)

    def frd_demo(route):  # --frd-demo: /api/friends answers with two friends, one ask and one waiting; a friend's slate = every 3rd game of the day
        import urllib.request, urllib.parse
        p = json.loads(route.request.post_data or "{}") or {}
        if p.get("action") == "slate":
            d = p.get("date", ""); key = re.search(r'const PUB = "([^"]+)"', open(os.path.join(ROOT, "worker", "index.js")).read()).group(1)
            paths = ",".join(urllib.parse.quote(x, safe="") for x in [f"slates/{d}", f"slates/{d}-ncaam", f"slates/{d}-ncaaw", f"slates/{d}-ncaaf"])
            ids = []
            try:
                req = urllib.request.Request(f"https://xpkzcdaawaqiqgwkkwst.supabase.co/rest/v1/docs?select=games:data->games&path=in.({paths})", headers={"apikey": key, "Authorization": "Bearer " + key})
                for row in json.load(urllib.request.urlopen(req, timeout=20)): ids += [str(g.get("id")) for g in (row.get("games") or []) if isinstance(g, dict) and g.get("id")]
            except Exception as e: print("frd-demo: couldn't read the day's games:", e)
            return route.fulfill(body=json.dumps({"ok": True, "name": "Taylor", "games": ids[::3][:6]}), content_type="application/json")
        if p.get("action") == "search":
            return route.fulfill(body=json.dumps({"ok": True, "people": [{"id": "dj", "name": "Chris", "user": "chrisk", "is": ""}, {"id": "dad", "name": "Jordan", "user": "jordanp", "is": "friend"}, {"id": "dana", "name": "Dana Ruiz", "user": "danar", "is": "sent"}]}), content_type="application/json")
        yes = p.get("action") == "accept"  # Accept or No thanks: Amy's ask goes away (Accept makes her a friend)
        fr = ([{"id": "amy", "name": "Amy Lee", "user": "amylee"}] if yes else []) + [{"id": "dad", "name": "Jordan", "user": "jordanp"}, {"id": "bro", "name": "Taylor", "user": ""}]
        route.fulfill(body=json.dumps({"ok": True, "me": "tester", "note": "", "friends": fr,
            "asks": [] if p.get("action") in ("accept", "no") else [{"id": "amy", "name": "Amy Lee", "user": "amylee"}], "sent": [{"id": "sam", "name": "Sam", "user": "samb"}]}), content_type="application/json")
    def cw_demo(route):  # --cw-demo: /api/cowatch answers "Drew", "Dad", or both, for each of the day's games (ids from the shared slates/<day>)
        import urllib.request, urllib.parse
        d = (json.loads(route.request.post_data or "{}") or {}).get("date", "")
        key = re.search(r'const PUB = "([^"]+)"', open(os.path.join(ROOT, "worker", "index.js")).read()).group(1)
        paths = ",".join(urllib.parse.quote(x, safe="") for x in [f"slates/{d}", f"slates/{d}-ncaam", f"slates/{d}-ncaaw", f"slates/{d}-ncaaf"])
        ids = []
        try:
            req = urllib.request.Request(f"https://xpkzcdaawaqiqgwkkwst.supabase.co/rest/v1/docs?select=games:data->games&path=in.({paths})", headers={"apikey": key, "Authorization": "Bearer " + key})
            for row in json.load(urllib.request.urlopen(req, timeout=20)): ids += [str(g.get("id")) for g in (row.get("games") or []) if isinstance(g, dict) and g.get("id")]
        except Exception as e: print("cw-demo: couldn't read the day's games:", e)
        names = [["Drew"], ["Dad"], ["Dad", "Drew"], ["Chris", "Dad", "Drew", "Olivia", "Pat", "Sam R."]]
        if cwnames: names = [[cwnames[n % len(cwnames)]] if n % 3 else cwnames[:2] for n in range(4)]  # --cw-names "Sam,Jordan" (a video for everyone)
        if cwall: names = [cwnames]  # --cw-all: every name on every game (four or more shorten to two and a count)
        route.fulfill(body=json.dumps({"ok": True, "off": False, "family": True, "friends": True, "games": {g: names[n % len(names)] for n, g in enumerate(ids)}}), content_type="application/json")
    def wx_demo(route):  # --wx-demo: a different made-up forecast for each game, cycling through snow, rain, storms, wind, cold and the sky
        from urllib.parse import urlparse, parse_qs
        items = (parse_qs(urlparse(route.request.url).query).get("v") or [""])[0].split(";")
        kinds = [(73, 30, 6, 10, 1), (63, 49, 9, 16, 1), (95, 70, 10, 30, 0), (3, 45, 18, 31, 1), (1, 21, 5, 9, 1), (0, 55, 4, 8, 1), (0, 50, 3, 6, 0), (2, 60, 6, 9, 1), (3, 52, 7, 10, 0)]
        out = {}
        for n, it in enumerate(sorted(x for x in items if x)):
            c, t, w, g, d = kinds[n % len(kinds)]
            out[it] = dict(c=c, t=t, f=t - 6, p=(n * 17) % 90, w=w, g=g, wd=(n * 70) % 360, d=d,
                           hr=[dict(c=kinds[(n + k) % len(kinds)][0], t=t - k * 2, f=t - k * 2 - 6, p=(n * 17 + k * 10) % 100, w=w + k, g=g + k, d=d) for k in (1, 2, 3)])
        route.fulfill(body=json.dumps({"wx": out}), content_type="application/json")
    GOLF_SUN, TGL_DAY = "2026-08-23", "2026-01-06"  # the BMW Championship, a women's, a senior, a European and a LIV event; Bay vs Atlanta
    def golf_demo(u):  # the real answer for that day with its dates moved; live = the leaders still on the course, pre = not started
        import datetime as dt
        q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query); lb = "/leaderboard?" in u; tgl = "/golf/tgl/" in u
        src = TGL_DAY if tgl else GOLF_SUN
        if not lb:
            golf_day[0] = q["dates"][0]; u = re.sub(r"dates=\d+", "dates=" + src.replace("-", ""), u)
        d = golf_day[0]; delta = dt.date(int(d[:4]), int(d[4:6]), int(d[6:8])) - dt.date.fromisoformat(src)
        body = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "slate-shots"}), timeout=20).read().decode()
        def mv(m): return (dt.date.fromisoformat(m.group(1)) + delta).isoformat() + m.group(2).replace("T04:00", "T05:00")  # midnight in New York, winter time
        data = json.loads(re.sub(r"(\d{4}-\d\d-\d\d)(T\d\d:\d\d)", mv, body))
        if golfdemo != "over":
            live = golfdemo == "live"; ty = {"id": "2" if live else "1", "name": "STATUS_IN_PROGRESS" if live else "STATUS_SCHEDULED", "state": "in" if live else "pre", "detail": "Round 4 - In Progress" if live else "Scheduled", "shortDetail": "Round 4 - In Progress" if live else "Scheduled"}
            for e in data.get("events") or []:
                e["status"] = dict(e.get("status") or {}, type=ty)
                for ci, c in enumerate(e.get("competitions") or []):
                    c["status"] = dict(c.get("status") or {}, type=ty)
                    for n, x in enumerate(c.get("competitors") or []):
                        x["winner"] = False
                        if tgl:
                            for l in x.get("linescores") or []:
                                for h in l.get("linescores") or []:
                                    if not live or h.get("period", 0) > 11: h.pop("displayValue", None)
                        elif lb and live and x.get("sortOrder", 99) < 15 and (x.get("status") or {}).get("teeTime"):
                            st = x["status"]; st.update(thru=9 + n % 8, todayDetail=str(st.get("detail", "")).split("(")[0] + "(" + str(9 + n % 8) + ")", type={"name": "STATUS_IN_PROGRESS", "state": "in"})
        return json.dumps(data).encode()
    golf_day = [""]
    def espn(route):  # ESPN, fetched from here (the browser's own requests can be blocked in a sandbox)
        try:
            u = route.request.url
            for a, b in swaps: u = u.replace(a, b)
            if golfdemo and re.search(r"/sports/golf/(\w[\w-]*/scoreboard\?dates=\d{8}|leaderboard\?)", u) and "dates=20270115" not in u:
                return route.fulfill(body=golf_demo(u), content_type="application/json", headers={"Access-Control-Allow-Origin": "*"})
            rs = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "slate-shots"}), timeout=20); body = rs.read()
            # 3.249.2: pass on ESPN's own CORS answer. Adding one to every reply hid that depth charts have none, so phones can't read them
            ac = rs.headers.get("Access-Control-Allow-Origin")
            route.fulfill(body=body, content_type="application/json", headers={"Access-Control-Allow-Origin": ac} if ac else {})
        except Exception:
            route.fulfill(status=502, body=b"{}", headers={"Access-Control-Allow-Origin": "*"})

    def settings_for(device):  # the profile's settings as read, with the Phone setting for this size (read-only: nothing is saved)
        def handle(route):
            try:
                r = route.fetch(); body = r.text()
                d = json.loads(body)
                rows = d if isinstance(d, list) else d.get("rows", [d]) if isinstance(d, dict) else [d]
                for row in rows:
                    if isinstance(row, dict) and isinstance(row.get("data"), dict) and str(row.get("path", "user-settings")).endswith("user-settings"):
                        row["data"]["device"] = device
                        if text: row["data"]["textSize"] = text; row["data"]["textSizeWide"] = text
                        if teams: row["data"]["teams"] = teams
                        if players: row["data"]["players"] = players
                        if dartsdemo: row["data"]["rules"] = dict(row["data"].get("rules") or {}, sports={"darts": {"post": True}}, golfers=[{"id": "Gary Anderson", "name": "Gary Anderson", "sp": "darts"}])
                        if golfdemo: row["data"]["rules"] = dict(row["data"].get("rules") or {}, sports={k: {r: True for r in ("majors", "pga", "lpga", "tv", "every", "post", "race", "qual")} for k in ("golf", "wgolf", "tgl", "dpwt", "champ", "liv", "f1")}, golfers=[{"id": g, "name": n, "sp": "golf"} for g, n in (("10140", "Xander Schauffele"), ("9478", "Scottie Scheffler"), ("3470", "Rory McIlroy"), ("5539", "Tommy Fleetwood"))])
                        if nls: row["data"]["newsletters"] = nls
                        if font: row["data"]["font"] = font
                        if look: row["data"]["look"] = look; row["data"]["accent"] = {"paper": "navy"}.get(look, "green")
                route.fulfill(response=r, body=json.dumps(d))
            except Exception:
                route.continue_()
        return handle

    def depth_local(route):  # /api/depth (worker/index.js, 3.249.2) answered here the same way, before it's deployed
        if "college-football" in route.request.url: return route.continue_()  # college: the server's own answer (worker/qbcheck.js)
        try:
            q = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)
            d = json.loads(urllib.request.urlopen(urllib.request.Request("https://site.api.espn.com/apis/site/v2/sports/%s/teams/%s/depthcharts" % (q["path"][0], q["team"][0]), headers={"User-Agent": "slate-shots"}), timeout=20).read())
            off = [x for x in d.get("depthchart") or [] if (x.get("positions") or {}).get("qb")][:1]; pos = {}
            for k in (["qb", "rb", "wr1", "wr2", "wr3", "te"] if off else []):
                a = [{"id": str(x["id"]), "displayName": x.get("displayName", "")} for x in ((off[0]["positions"].get(k) or {}).get("athletes") or [])[:2] if x.get("id")]
                if a: pos[k] = {"athletes": a}
            route.fulfill(body=json.dumps({"depthchart": [{"positions": pos}] if off else []}), content_type="application/json")
        except Exception:
            route.fulfill(status=502, body=b"{}", content_type="application/json")

    def darts_local(route):  # /api/darts (worker/darts.js, 4.29.0) from this copy of the worker, without Wikipedia
        if re.search(r"v=(all|player|meet|rank)", route.request.url):  # a player's page (4.36.0): the live site's own answer, so its facts are real
            q = route.request.url.split("?", 1)[1]; route.fulfill(body=urllib.request.urlopen(urllib.request.Request("https://slate.djvillhard.workers.dev/api/darts?" + q, headers={"user-agent": "slate-shots"}), timeout=20).read(), content_type="application/json"); return
        import subprocess
        route.fulfill(body=subprocess.run(["node", os.path.join(ROOT, "scripts", "darts_local.mjs"), "rank" if "v=rank" in route.request.url else dartsdemo], input=urllib.request.urlopen(urllib.request.Request("https://slate.djvillhard.workers.dev/api/darts?v=all", headers={"user-agent": "slate-shots"}), timeout=20).read().decode(), capture_output=True, text=True, timeout=20).stdout, content_type="application/json")
    wire_cache = {}
    def wire_local(route):
        lg = route.request.url.split("lg=", 1)[-1]  # "nba", or "nba&only=inj"
        if lg not in wire_cache:
            import subprocess
            try: wire_cache[lg] = subprocess.run(["node", os.path.join(ROOT, "scripts", "wire_local.mjs"), lg], capture_output=True, text=True, timeout=60).stdout or '{"error":"none"}'
            except Exception as e: wire_cache[lg] = json.dumps({"error": str(e)})
        route.fulfill(body=wire_cache[lg], content_type="application/json")
    lead_cache = {}
    def leaders_local(route):  # /api/leaders (worker/leaders.js, 3.254.0) from this copy of the worker, before it's deployed
        lg = route.request.url.split("lg=", 1)[-1].replace("&p=", " ")  # "nba", or "nba players" for the Stats page
        if lg not in lead_cache:
            import subprocess
            try: lead_cache[lg] = subprocess.run(["node", os.path.join(ROOT, "scripts", "leaders_local.mjs"), *lg.split(" ")], capture_output=True, text=True, timeout=60).stdout or '{"error":"none"}'
            except Exception as e: lead_cache[lg] = json.dumps({"error": str(e)})
        route.fulfill(body=lead_cache[lg], content_type="application/json")
    def ice_local(route):  # /api/ice (who is on the power play) from this copy of the worker; --ice 1451 answers that instead
        if "--ice" in sys.argv: return route.fulfill(body=json.dumps({"sk": sys.argv[sys.argv.index("--ice") + 1]}), content_type="application/json")
        import subprocess
        try: out = subprocess.run(["node", os.path.join(ROOT, "scripts", "ice_local.mjs"), route.request.url.split("?", 1)[1]], capture_output=True, text=True, timeout=20, env=dict(os.environ, NODE_USE_ENV_PROXY="1")).stdout or '{"error":"none"}'
        except Exception as e: out = json.dumps({"error": str(e)})
        route.fulfill(body=out, content_type="application/json")
    mvd_cache = {}
    def moved_local(route):  # /api/moved (worker/moved.js, 3.313.0) from this copy of the worker, before it's deployed
        q = dict(x.split("=", 1) for x in route.request.url.split("?", 1)[1].split("&") if "=" in x); k = q.get("lg", "") + " " + q.get("team", "")
        if k not in mvd_cache:
            import subprocess
            try: mvd_cache[k] = subprocess.run(["node", os.path.join(ROOT, "scripts", "moved_local.mjs"), q.get("lg", ""), q.get("team", "")], capture_output=True, text=True, timeout=60, env=dict(os.environ, NODE_USE_ENV_PROXY="1")).stdout or '{"error":"none"}'
            except Exception as e: mvd_cache[k] = json.dumps({"error": str(e)})
        route.fulfill(body=mvd_cache[k], content_type="application/json")
    trk_cache = {}
    def tranks_local(route):  # /api/tranks (worker/tranks.js, 3.287.0) from this copy of the worker, before it's deployed
        q = dict(x.split("=", 1) for x in route.request.url.split("?", 1)[1].split("&") if "=" in x); k = q.get("lg", "") + " " + q.get("team", "")
        if k not in trk_cache:
            import subprocess
            try: trk_cache[k] = subprocess.run(["node", os.path.join(ROOT, "scripts", "tranks_local.mjs"), q.get("lg", ""), q.get("team", "")], capture_output=True, text=True, timeout=90).stdout or '{"error":"none"}'
            except Exception as e: trk_cache[k] = json.dumps({"error": str(e)})
        route.fulfill(body=trk_cache[k], content_type="application/json")
    with sync_playwright() as p:
        _px = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")  # a cloud session reaches the web only through its proxy
        browser = p.chromium.launch(executable_path=os.environ.get("SLATE_CHROMIUM") or None, proxy={"server": _px, "bypass": "localhost,127.0.0.1"} if _px else None)  # SLATE_CHROMIUM: a Chromium already on the machine
        for size in sizes:
            S = SIZES[size]
            ua = {"user_agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"} if safari else {}
            ctx = browser.new_context(viewport={"width": S["w"], "height": S["h"]}, service_workers="block", device_scale_factor=2, has_touch=True, is_mobile=True, timezone_id="America/Chicago", **ua)
            page = ctx.new_page()
            if safetop: ctx.new_cdp_session(page).send("Emulation.setSafeAreaInsetsOverride", {"insets": {"top": safetop}})
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            # the page goes out with the site's own headers (_headers), so anything its script rule (CSP) blocks shows up here
            page.on("console", lambda m: errors.append("blocked by the script rule: " + m.text[9:]) if m.text.startswith("SLATECSP ") and ("blocked by the script rule: " + m.text[9:]) not in errors else None)
            page.add_init_script("document.addEventListener('securitypolicyviolation',function(e){console.log('SLATECSP '+e.effectiveDirective+' '+(e.blockedURI||'inline')+(e.sample?' ['+e.sample+']':''))});")
            if safari: page.add_init_script("try{localStorage.setItem('slate-app-link','https://testflight.apple.com/join/SHOTS123')}catch(e){}")
            else: page.add_init_script("window.SLATE_NATIVE={platform:'ios',app:'" + appver + "',pageClock:" + ("true" if pageclk else "false") + ",strip:%s,webNav:%s};try{var k='lineup.look',v=JSON.parse(localStorage.getItem(k)||'{}');v.device='%s';localStorage.setItem(k,JSON.stringify(v));}catch(e){}" % ("true" if S["strip"] else "false", "false" if oldapp else "true", S["device"]))
            if S.get("side"): page.add_init_script("if(window.top===window){window.SLATE_NATIVE.sidebar='test';window.SIDE=[];window.webkit={messageHandlers:{slate:{postMessage:function(m){if(m.t==='side')window.SIDE.push(m);}}}};}")  # SIDE: what the page told the app's sidebar to show
            # the once-only "Pick a username" page (3.213.0) would cover every shot of the test account; skip it like "Not now"
            page.add_init_script("try{sessionStorage.setItem('slate-uname-later','1')}catch(e){}")
            if "--snow" in sys.argv: page.add_init_script("try{if(localStorage.getItem('slate-snowing')===null)localStorage.setItem('slate-snowing',JSON.stringify({at:Date.now(),on:1}))}catch(e){}")
            page.route(re.compile(r".*/api/snowing$"), lambda r: r.fulfill(body=json.dumps({"ok": True, "snow": "--snow" in sys.argv}), content_type="application/json"))
            for js in inits: page.add_init_script("try{%s}catch(e){}" % js)
            if font: page.add_init_script("try{localStorage.setItem('slate-font','%s')}catch(e){}" % font)
            if simple: page.add_init_script("try{localStorage.setItem('slate-simple',JSON.stringify({on:true,size:'%s'}));}catch(e){}" % simple)
            page.route(re.compile(r"^https://slate\.djvillhard\.workers\.dev/(\?.*)?(#.*)?$"), lambda r: r.fulfill(path=index, content_type="text/html", headers=SITE_HEADERS))
            page.route(re.compile(r"^https://slate\.djvillhard\.workers\.dev/fonts/[\w-]+\.woff2$"), lambda r: r.fulfill(path=os.path.join(ROOT, "fonts", r.request.url.rsplit("/", 1)[-1]), content_type="font/woff2"))  # 3.157.0 font choices, from this copy
            page.route(re.compile(r"^https://slate\.djvillhard\.workers\.dev/media/[\w.-]+(\?.*)?$"), lambda r: r.fulfill(path=os.path.join(ROOT, "media", r.request.url.split("?")[0].rsplit("/", 1)[-1]), content_type="video/mp4"))  # the Slate video (3.261.0), from this copy
            page.route(re.compile(r".*/version\.json.*"), lambda r: r.fulfill(path=ver, content_type="application/json"))
            page.route(re.compile(r"^https://site\.api\.espn\.com/.*"), espn)
            if dartsdemo: page.route(re.compile(r".*/api/darts(\?.*)?$"), darts_local)
            if wxdemo: page.route(re.compile(r".*/api/wx\?.*"), wx_demo)
            if cwdemo: page.route(re.compile(r".*/api/cowatch$"), cw_demo)
            if frddemo: page.route(re.compile(r".*/api/friends$"), frd_demo)
            page.route(re.compile(r".*/api/depth\?.*"), depth_local)
            page.route(re.compile(r".*/api/ice\?.*"), ice_local)
            page.route(re.compile(r".*/api/leaders\?lg=\w+$"), leaders_local)
            page.route(re.compile(r".*/api/leaders\?lg=\w+&p=\w+$"), leaders_local)  # the Stats page (worker/lgstats.js, 3.311.0)
            page.route(re.compile(r".*/api/tranks\?.*"), tranks_local)
            page.route(re.compile(r".*/api/moved\?.*"), moved_local)
            page.route(re.compile(r".*/api/wire\?lg=\w+(&only=inj)?$"), wire_local)  # News injuries and moves from this copy of worker/wire.js (3.115.0)
            page.route(re.compile(r".*supabase\.co/rest/v1/docs.*user-settings.*"), settings_for(S["device"]))
            page.route(re.compile(r".*/api/docs$"), settings_for(S["device"]))  # 3.83.1: a person's own documents come from the server
            for dk, dv in fake_docs.items():
                page.route(re.compile(r".*supabase\.co/rest/v1/docs.*path=eq\." + re.escape(dk).replace("/", "(/|%2F)") + r"(&.*)?$"), (lambda dk, dv: lambda r: r.fulfill(body=json.dumps([{"path": dk, "data": dv}]), content_type="application/json", headers={"access-control-allow-origin": "*"}))(dk, dv))
            # 3.243.7: the app asks for several shared documents in one request (path=in.(...)). When one of them is a
            # --doc, the real answer is fetched and that document's row swapped for the file's contents
            if fake_docs:
                def fake_batch(r):
                    from urllib.parse import unquote
                    q = unquote(r.request.url)
                    hit = [dk for dk in fake_docs if '"' + dk + '"' in q or (dk + ",") in q or (dk + ")") in q]
                    if not hit or "select=path,updated_at" in q.replace("%2C", ","): return r.continue_()
                    try: rows = r.fetch().json()
                    except Exception: rows = []
                    rows = [x for x in rows if isinstance(x, dict) and x.get("path") not in hit] + [{"path": dk, "data": fake_docs[dk], "updated_at": "2026-01-01T00:00:00+00:00"} for dk in hit]
                    r.fulfill(body=json.dumps(rows), content_type="application/json", headers={"access-control-allow-origin": "*"})
                page.route(re.compile(r".*supabase\.co/rest/v1/docs.*path=in\..*"), fake_batch)
            # a fake videos/<day> (--doc "videos/2026-12-02=file.json") also answers the worker's /api/videos?d=<day> (Web 3.212.0)
            for dk, dv in fake_docs.items():
                if dk.startswith("videos/"):
                    page.route(re.compile(r".*/api/videos\?d=" + re.escape(dk[7:]) + r"$"), (lambda dv: lambda r: r.fulfill(body=json.dumps({"games": dv.get("games") or {}}), content_type="application/json"))(dv))
            if not pw or readonly:  # read-only: nothing this run does can be saved (the passcode check itself still goes through)
                page.route("**/*", lambda r: r.abort() if r.request.method not in ("GET", "HEAD", "OPTIONS") and "/api/whoami" not in r.request.url and "/api/docs" not in r.request.url and not (cwdemo and "/api/cowatch" in r.request.url) and not (frddemo and "/api/friends" in r.request.url) else r.fallback())
            if not pw and not gate:  # no passcode: just looking, without the log-in page on top
                page.add_init_script("try{localStorage.setItem('slate-view-only','1')}catch(e){}")
            if gate == "invite": page.route("**/api/invite-check", lambda r: r.fulfill(body='{"ok":true,"app":"%s"}' % ("https://testflight.apple.com/join/SHOTS123" if safari else ""), content_type="application/json"))
            page.goto(SITE + ("#pass=" + pw if pw else "#invite=SHOTS2TEST234" if gate == "invite" else ""))
            page.wait_for_timeout(int(wait * 1000))
            # a new test profile opens on the welcome: close it ("Skip for now") unless the welcome is what's being checked
            if pw and "welcome" not in (name or ""):
                try: page.wait_for_selector(".wl-skip", timeout=5000); page.click(".wl-skip"); page.wait_for_timeout(800)
                except Exception: pass
            if S.get("side"): page.evaluate("SlateApp.setSidebar(true)"); page.wait_for_timeout(600)
            if S["inset"]: page.evaluate("SlateApp.setInset(%d)" % S["inset"]); page.wait_for_timeout(400)
            if tomorrow: page.evaluate("document.getElementById('l-day-%s').click()" % ("prev" if tomorrow == "prev" else "next")); page.wait_for_timeout(int(wait * 1000))
            if rsz: page.set_viewport_size({"width": rsz[0], "height": rsz[1]}); page.wait_for_timeout(1500)
            mode = page.evaluate("document.documentElement.className")
            if two and "panes" in mode: page.evaluate("window.slatePaneLayout && window.slatePaneLayout('', 'two')"); page.wait_for_timeout(1500)
            # open Duo (3.80.0): two panes, each its own copy of the page in a frame. Pages, games, filters and clicks
            # go to the right side (--pane left for the left one); --eval and the screenshot stay on the whole screen.
            host = page
            def tgt():
                if "panes" not in mode: return host
                side = host.evaluate("(w => { const i = window.slatePaneInfo && window.slatePaneInfo(); if (!i || !i.on) return ''; return w === 'left' ? i.left : i.right; })(%s)" % json.dumps(pane))
                for fr in host.frames:
                    if ("pane=" + side) in fr.url: return fr
                return host
            for pg in pages or ["lineup"]:
                page = tgt()
                kind, _, team = pg.partition(":")
                if kind in ("game", "feed", "look"):
                    page.evaluate("SlateApp.go('games')"); page.wait_for_timeout(2500)
                    if tomorrow:  # --yesterday / --tomorrow: All games has its own day arrows (e.g. a finished game's Live feed)
                        page.evaluate("(d => { const b = document.getElementById('day-%s'), t = new Date(Date.now() + d * 864e5).toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'America/Chicago'}); if (b && !new RegExp(t + '\\\\b').test((b.parentElement || b).innerText)) b.click(); })(%d)" % (("prev", -1) if tomorrow == "prev" else ("next", 1))); page.wait_for_timeout(3000)  # one-page phones: the slate's own arrow already moved the day
                    if league:  # --league: look under that league's tab (the ALL tab starts with leagues collapsed)
                        page.evaluate("(T => { const b = [...document.querySelectorAll('#strip button')].find(x => x.innerText.trim().toLowerCase() === T.toLowerCase()); if (b) b.click(); })(%s)" % json.dumps(league)); page.wait_for_timeout(1500)
                    hit = page.evaluate("""(T => { const r = [...document.querySelectorAll('#games-body .g')].find(x => x.textContent.toLowerCase().indexOf(T.toLowerCase()) !== -1);
                        if (!r) return false; (r.querySelector('.g-main') || r).click(); return true; })(%s)""" % json.dumps(team))
                    if not hit:  # not under the page's current filter (e.g. Your teams): look again under ALL
                        page.evaluate("(() => { const b = [...document.querySelectorAll('#strip button')].find(x => x.innerText.trim() === 'ALL'); if (b) b.click(); })()"); page.wait_for_timeout(1500)
                        hit = page.evaluate("""(T => { const r = [...document.querySelectorAll('#games-body .g')].find(x => x.textContent.toLowerCase().indexOf(T.toLowerCase()) !== -1);
                            if (!r) return false; (r.querySelector('.g-main') || r).click(); return true; })(%s)""" % json.dumps(team))
                    if not hit:  # leagues on ALL start collapsed (3.100.x): open them all and look once more
                        page.evaluate("document.querySelectorAll('#games-body [aria-expanded=false]').forEach(b => b.click())"); page.wait_for_timeout(1500)
                        hit = page.evaluate("""(T => { const r = [...document.querySelectorAll('#games-body .g')].find(x => x.textContent.toLowerCase().indexOf(T.toLowerCase()) !== -1);
                            if (!r) return false; (r.querySelector('.g-main') || r).click(); return true; })(%s)""" % json.dumps(team))
                    if not hit: print(f"  {size}: no game with '{team}' on All games ({page.evaluate('document.querySelectorAll(\'#games-body .g\').length')} games, {page.url})"); continue
                    page.wait_for_timeout(2000)
                    if kind == "feed":
                        if not page.evaluate("(() => { const b = document.querySelector('.feed-go'); if (!b) return false; b.click(); return true; })()"):
                            print(f"  {size}: '{team}' has no Live feed button (not live?)"); continue
                        page.wait_for_timeout(int(wait * 1000))
                    elif kind == "look":  # the quick look: stay on the card's open tray
                        page.evaluate("(() => { const t = document.querySelector('.tray'); if (t) t.scrollIntoView({block: 'center'}); })()"); page.wait_for_timeout(500)
                    elif page.evaluate("!!document.querySelector('.tray .full-mu')"):
                        page.evaluate("document.querySelector('.tray .full-mu').click()"); page.wait_for_timeout(2000)
                else:
                    page.evaluate("SlateApp.go(%s)" % json.dumps(kind)); page.wait_for_timeout(2500)
                if two and "panes" in mode: host.evaluate("window.slatePaneLayout && window.slatePaneLayout('', 'two')"); host.wait_for_timeout(1500)
                for sel, want in (("#strip button", league if kind not in ("game", "feed", "look") else ""), ("#substrip button", filt)):  # tap a league tab and/or a filter, by its text
                    if not want: continue
                    if not page.evaluate("""((S, T) => { const b = [...document.querySelectorAll(S)].find(x => x.innerText.trim().toLowerCase() === T.toLowerCase()); if (!b) return false; b.click(); return true; })(%s, %s)""" % (json.dumps(sel), json.dumps(want))):
                        print(f"  {size}: no '{want}' button in {sel}")
                    page.wait_for_timeout(1500)
                if click:
                    for c1 in click.split(" ;; "):  # several taps in turn: --click "#a ;; #b"
                        page.evaluate("(s => { const e = document.querySelector(s); if (e) e.click(); })(%s)" % json.dumps(c1)); page.wait_for_timeout(700)
                if tap:  # a real finger tap at the middle of the first visible match (catches anything covering it, unlike --click)
                    box = page.evaluate("(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetWidth); if (!e) return null; e.scrollIntoView({block: 'center'}); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })(%s)" % json.dumps(tap))
                    if box is None: print(f"  {size}: nothing visible matches --tap {tap}")
                    else:
                        off = [0, 0]
                        if page is not host:
                            fe = page.frame_element(); fb = fe.bounding_box(); off = [fb["x"], fb["y"]]
                        hit = host.evaluate("(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + (e.className.baseVal !== undefined ? e.className.baseVal : e.className) : 'nothing'; })(%s)" % json.dumps([box[0] + off[0], box[1] + off[1]]))
                        print(f"  {size}: tapping {tap} at {round(box[0] + off[0])},{round(box[1] + off[1])} (top of the screen there: {hit})")
                        host.touchscreen.tap(box[0] + off[0], box[1] + off[1]); page.wait_for_timeout(1200)
                if drag:  # a real finger drag: what's under the finger, then where the element ended up
                    dsel, _, dd = drag.rpartition("@"); dv = [float(v) for v in dd.split(",")]; ddx, ddy = dv[0], dv[1]; dms = dv[2] if len(dv) > 2 else 400
                    box = page.evaluate("(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetWidth); if (!e) return null; e.scrollIntoView({block: 'center'}); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })(%s)" % json.dumps(dsel))
                    if box is None: print(f"  {size}: nothing visible matches --drag {dsel}")
                    else:
                        off = [0, 0]
                        if page is not host:
                            fe = page.frame_element(); fb = fe.bounding_box(); off = [fb["x"], fb["y"]]
                        x0, y0 = box[0] + off[0], box[1] + off[1]
                        where = "(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetWidth); if (!e) return 'gone'; const r = e.getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); })(%s)" % json.dumps(dsel)
                        before = page.evaluate(where)
                        hit = host.evaluate("(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + (e.className.baseVal !== undefined ? e.className.baseVal : e.className) : 'nothing'; })(%s)" % json.dumps([x0, y0]))
                        cdp = host.context.new_cdp_session(host)
                        def touch(t, x, y): cdp.send("Input.dispatchTouchEvent", {"type": t, "touchPoints": [] if t == "touchEnd" else [{"x": x, "y": y, "id": 1}]})
                        touch("touchStart", x0, y0); host.wait_for_timeout(80)
                        nst = max(12, int(dms / 30))
                        for k in range(1, nst + 1): touch("touchMove", x0 + ddx * k / nst, y0 + ddy * k / nst); host.wait_for_timeout(max(1, dms / nst))
                        mid = page.evaluate(where)
                        touch("touchEnd", 0, 0); host.wait_for_timeout(900)
                        print(f"  {size}: dragging {dsel} by {ddx:g},{ddy:g} from {round(x0)},{round(y0)} (under the finger: {hit}): {before} -> {mid} while down -> {page.evaluate(where)} after")
                if prof:
                    cdp = host.context.new_cdp_session(host if page is host else page)
                    cdp.send("Profiler.enable"); cdp.send("Profiler.setSamplingInterval", {"interval": 500}); cdp.send("Profiler.start")
                    host.wait_for_timeout(int(prof * 1000))
                    pr = cdp.send("Profiler.stop")["profile"]
                    nodes = {n["id"]: n for n in pr["nodes"]}; parent = {}
                    for n in pr["nodes"]:
                        for c in n.get("children", []): parent[c] = n["id"]
                    dts = pr.get("timeDeltas", []); selfms = {}; totms = {}
                    for sid, dt in zip(pr.get("samples", []), dts[1:] + [0]):
                        cf = nodes[sid]["callFrame"]; key = f"{cf['functionName'] or '(anon)'} :{cf['lineNumber'] + 1}"
                        selfms[key] = selfms.get(key, 0) + dt / 1000
                        seen = set(); nid = sid
                        while nid in nodes:
                            cf = nodes[nid]["callFrame"]; k2 = f"{cf['functionName'] or '(anon)'} :{cf['lineNumber'] + 1}"
                            if k2 not in seen: totms[k2] = totms.get(k2, 0) + dt / 1000; seen.add(k2)
                            nid = parent.get(nid)
                    busy = sum(v for k, v in selfms.items() if not k.startswith("(idle)") and not k.startswith("(program)"))
                    print(f"  {size}: CPU busy {busy:.0f}ms of {prof * 1000:.0f}ms")
                    print("  most time including what they call:")
                    for k, v in sorted(totms.items(), key=lambda x: -x[1])[:30]:
                        if not k.startswith(("(idle)", "(root)", "(program)")): print(f"    {v:7.0f}ms  {k}")
                    print("  most time in the function itself:")
                    for k, v in sorted(selfms.items(), key=lambda x: -x[1])[:15]:
                        if not k.startswith(("(idle)", "(program)")): print(f"    {v:7.0f}ms  {k}")
                if scroll:
                    page.evaluate("(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({block: 'start'}); })(%s)" % json.dumps(scroll)); page.wait_for_timeout(500)
                page = host
                if ev:
                    if video:  # --video: the --eval run filmed with fast screenshots at the phone's full sharpness, made into an mp4 by ffmpeg
                        frames, cdp = [], ctx.new_cdp_session(page)
                        page.evaluate("(() => { window.__vid = null; Promise.resolve(" + ev.strip().rstrip(";") + ").then(r => { window.__vid = String(r); }, e => { window.__vid = 'error ' + e; }); })()")
                        t0, r = time.time(), None
                        while time.time() - t0 < 240:
                            sx, sy = page.evaluate("[scrollX, scrollY]")  # the clip is in page coordinates: follow the scroll
                            shot = cdp.send("Page.captureScreenshot", {"format": "jpeg", "quality": 88, "optimizeForSpeed": True, "clip": {"x": sx, "y": sy, "width": S["w"], "height": S["h"], "scale": 2}})
                            frames.append((time.time(), shot["data"]))
                            if len(frames) % 8 == 0:
                                r = page.evaluate("window.__vid")
                                if r is not None: break
                        print("video:", make_video(frames, os.path.join(OUT, f"video-{pg}{'-' + name if name else ''}-{size}.mp4")))
                    else:
                        r = page.evaluate(ev)
                    page.wait_for_timeout(1200)
                    if r is not None: print(r)  # whatever the script returns (e.g. computed styles)
                for n, js in enumerate(steps):
                    sz = re.match(r"size (\d+)x(\d+)(?: (\d+))?\s*", js)  # "size 951x669 1500": fold, unfold or turn the phone without reloading, then wait that many ms (the rest of the piece is JS)
                    if sz: page.set_viewport_size({"width": int(sz[1]), "height": int(sz[2])}); page.wait_for_timeout(int(sz[3] or 1500)); js = js[sz.end():] or "void 0"
                    r = page.evaluate(js); f = os.path.join(OUT, f"{re.sub(r'[^A-Za-z0-9]+', '-', pg).strip('-')}{'-' + name if name else ''}-{size}-s{n}.png"); page.screenshot(path=f); print(f"  step {n}: {r if r is not None else ''}")
                wide = max([page.evaluate("document.scrollingElement.scrollWidth - innerWidth")] + [fr.evaluate("document.scrollingElement.scrollWidth - innerWidth") for fr in page.frames[1:] if "pane=" in fr.url])
                path = os.path.join(OUT, f"{re.sub(r'[^A-Za-z0-9]+', '-', pg).strip('-')}{'-' + name if name else ''}-{size}{'-' + text if text else ''}{'-' + look if look else ''}{'-' + font if font else ''}{('-yesterday' if tomorrow == 'prev' else '-tomorrow') if tomorrow else ''}.png")
                page.screenshot(path=path, full_page=full)
                print(f"{path}  ({size}: {mode})" + (f"  WIDER THAN THE SCREEN by {wide}px" if wide > 1 else ""))
            for e in errors: print(f"  page error ({size}): {e}")
            try: page.unroute_all(behavior="ignoreErrors")  # quiet close: ESPN calls still in flight are dropped
            except Exception: pass
            ctx.close()
        browser.close()


if __name__ == "__main__":
    main()
