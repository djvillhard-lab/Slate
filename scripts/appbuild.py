"""Which iPhone app version is ready in TestFlight (Web 3.268.2, Dec 17, 2026)?

DJ: "make sure slate is giving me a banner notice when there is a new testflight version available for update".
Before this, the banner on the slate only knew about a build once somebody's phone was already running it
(stats/app-build.build, raised by worker/usage.js). DJ is usually the first to install, so he never saw it.

Xcode Cloud reports each TestFlight build on GitHub as a check on the commit it built ("Slate | TestFlight | Archive - iOS").
The app's version is Slate's SLATE_VERSION at that commit (ios/ci_scripts/ci_pre_xcodebuild.sh). Once that check has passed
and Apple has had PROCESS_MIN minutes to process the upload, the version counts as ready for internal testers (DJ).
tick.py runs this every 10 minutes and merges {ver, verAt, sha} into stats/app-build; /api/usage/app-build hands it out.

    GH_TOKEN=... python3 scripts/appbuild.py      print what it finds (writes nothing)
"""
import datetime, json, os, re, urllib.request

REPO = os.environ.get("GITHUB_REPOSITORY") or "djvillhard-lab/Slate"
API = "https://api.github.com/repos/" + REPO
PROCESS_MIN = 15     # Apple's processing after the upload, before TestFlight offers the build

def _get(url, raw=False):
    h = {"User-Agent": "slate-tick", "Accept": "application/vnd.github.raw" if raw else "application/vnd.github+json"}
    tok = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if tok: h["Authorization"] = "Bearer " + tok
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=20) as r:
        b = r.read()
    return b.decode() if raw else json.loads(b)

def _when(s): return datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))

def latest(now):
    """(version, finished ISO time, sha) of the newest TestFlight build that's had time to process, or None."""
    for c in _get(API + "/commits?sha=main&path=ios&per_page=4"):
        runs = _get(API + "/commits/" + c["sha"] + "/check-runs?per_page=50").get("check_runs") or []
        tf = [r for r in runs if "TestFlight" in (r.get("name") or "") and "Archive" in (r.get("name") or "")]
        ok = [r for r in tf if r.get("conclusion") == "success" and r.get("completed_at")]
        if not ok: continue                     # still building, failed, or never started: look at the build before it
        done = max(_when(r["completed_at"]) for r in ok)
        if now - done < datetime.timedelta(minutes=PROCESS_MIN): continue   # Apple is still processing it
        src = _get(API + "/contents/src/app/010-core.js?ref=" + c["sha"], raw=True)
        m = re.search(r'SLATE_VERSION\s*=\s*"(\d+\.\d+\.\d+)"', src)
        if m: return m.group(1), done.strftime("%Y-%m-%dT%H:%M:%SZ"), c["sha"]
    return None

def run(now, sb_fields, sb_put):
    cur = sb_fields(["stats/app-build"], ["sha"]).get("stats/app-build") or {}
    got = latest(now)
    if got and got[2] != cur.get("sha"):
        sb_put("stats/app-build", {"ver": got[0], "verAt": got[1], "sha": got[2]}, merge=True)
    return got

if __name__ == "__main__":
    print(latest(datetime.datetime.now(datetime.timezone.utc)))
