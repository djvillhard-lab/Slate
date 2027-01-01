#!/usr/bin/env python3
"""Builds index.html (the app the phone loads) from src/.

    python3 build.py           build index.html and version.json
    python3 build.py --check   exit 1 if index.html doesn't match src/ (nothing written)
    python3 build.py --force   rebuild even if index.html was edited by hand (e.g. after a merge conflict)
    python3 build.py --plain   build with the app's code as written, for reading errors and profiles by line number.
                               Never commit a --plain build: run python3 build.py again afterwards.

src/shell.html is the page skeleton. Each {{path}} in it is replaced by that file from src/
({{app/*.js}} = every file in src/app/, in name order, all inside one shared function scope).
{{CHANGES}} becomes CHANGELOG.md (shown in Settings > Release history) and {{BUILD}} the build time.

The app's code ({{app/*.js}}) and styles ({{styles/*.css}}) go into the page with their comments and spare spaces taken
out (scripts/shorten.js, scripts/rcssmin.py). Variables inside functions get short names too (4.68.1, needs node); function names
stay, so errors and profiles still show the real ones.

A new build time (Central, YYYYMMDDHHMMSS) is stamped only when the page actually changed;
open apps compare it with version.json and reload onto the new version by themselves.
"""
import datetime, glob, hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
OUT = os.path.join(ROOT, "index.html")
VER = os.path.join(ROOT, "version.json")
LOG = os.path.join(ROOT, "CHANGELOG.md")
HEAD_RE = re.compile(r"^<!-- Built by build\.py from src/.*\(sha ([0-9a-f]{12})\) -->\n", re.M)


def read(p):
    with open(p, encoding="utf-8", newline="") as f:
        return f.read()


def one(text):  # a file's text without its final newline (the marker's own line break takes its place)
    return text[:-1] if text.endswith("\n") else text


RECENT = 1  # release notes built into the page (3.254.5: was 40, ~23 KB; 4.67.0: was 3, to stay under the size budget); Settings > Release history loads the rest from /CHANGELOG.md when opened


def recent(log):  # the changelog's newest entries (the whole file was 14% of the page, on every load)
    parts = re.split(r"(?m)^(?=## )", log)
    return "".join(parts[1:RECENT + 1])  # not the opening lines: no page shows them


PLAIN = False  # --plain: the app's code as written


def shrink(js):  # comments, spare whitespace and unused bits out, and short names for the variables inside functions
    # scripts/terser.min.js is a copy of terser 5 (BSD), run by scripts/shorten.js with node. Function names stay as written,
    # so errors and profiles still show the real ones. SLATE_VERSION keeps its name.
    import subprocess
    try:
        r = subprocess.run(["node", os.path.join(ROOT, "scripts", "shorten.js")], input=js.encode("utf-8"), capture_output=True)
    except FileNotFoundError:
        sys.exit("build.py: node is needed to build Slate (nodejs.org)")
    if r.returncode:
        sys.exit("build.py: couldn't shorten the app's code\n" + r.stderr.decode("utf-8", "replace")[:2000])
    out = r.stdout.decode("utf-8").rstrip("\n")
    # the iPhone app's build reads the version from index.html with these exact spaces (ios/ci_scripts/ci_pre_xcodebuild.sh)
    out, n = re.subn(r'\bSLATE_VERSION="([\d.]+)"', r'SLATE_VERSION = "\1"', out, count=1)
    if n != 1:
        sys.exit("build.py: SLATE_VERSION went missing while shrinking the code")
    return out


def shrink_css(css):  # the same for the styles: comments and spare whitespace out (scripts/rcssmin.py, rCSSmin 1.3.0, Apache 2.0)
    sys.path.insert(0, os.path.join(ROOT, "scripts"))
    import rcssmin
    return rcssmin.cssmin(css)


# Text size (3.264.0, DJ: "they don't actually make all text bigger but rather change the entire size of pages"): every
# font size written in px is sent as rem, and the page sets 1rem = 10px x the Text size (106-text-size.css, applyLook in
# 020-look.js). So the setting grows the words only; spacing, logos, buttons and cards keep their size. Write sizes in px
# as before. Simple mode keeps its own sizes (287-simple.js is left as written).
PX_FONT = re.compile(r"(font-size:\s*)(\d+(?:\.\d+)?)px")
PX_FONT_SH = re.compile(r"(font:\s*(?:[a-z0-9-]+\s+)*?)(\d+(?:\.\d+)?)px(?=[\s/])")


def rem(m):
    n = float(m.group(2)) / 10
    return m.group(1) + ("%g" % n).lstrip("0") + "rem" if n else m.group(0)


def text_scale(text):
    return PX_FONT_SH.sub(rem, PX_FONT.sub(rem, text))


def assemble(build):
    shell = read(os.path.join(SRC, "shell.html"))
    if not PLAIN:  # Jan 1, 2027: the comment lines in shell.html's own scripts were still sent
        shell = re.sub(r"(?m)^[ \t]*//[^\n]*\n", "", shell)

    def sub(m):
        key = m.group(1)
        if key == "CHANGES":
            return json.dumps(recent(read(LOG)))
        if key == "BUILD":
            return build
        if key == "CSP":
            return CSP_MARK
        paths = sorted(glob.glob(os.path.join(SRC, key))) if "*" in key else [os.path.join(SRC, key)]
        if not paths or not all(os.path.isfile(p) for p in paths):
            sys.exit("build.py: src/%s not found" % key)
        text = one("".join(text_scale(read(p)) if not p.endswith(("287-simple.js", "010-fonts.css")) else read(p) for p in paths))
        if key.startswith("styles/") and not PLAIN:
            return shrink_css(text)
        if key == "boot/db-shim.js" and not PLAIN:  # 3.311.0: the data layer was the one script still sent with its comments (3.7 KB)
            sys.path.insert(0, os.path.join(ROOT, "scripts")); import rjsmin
            return rjsmin.jsmin(text)
        return shrink(text) if key == "app/*.js" and not PLAIN else text

    body = re.sub(r"\{\{([A-Za-z0-9_./*-]+)\}\}", sub, shell)
    return body.replace(CSP_MARK, script_rule(body), 1)


CSP_MARK = "<!--script-rule-->"


def script_rule(body):
    # The page's script rule (CSP), written into the page itself so it can never fall out of step with the code:
    # only the script blocks build.py put here (listed by fingerprint) and files from Slate's own address may run.
    # A script that got in any other way (say inside a headline or a name from an outside feed) is refused by the browser.
    # The rest of the rule (where the page may send and fetch) is in _headers.
    import base64
    blocks = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", body, re.S)
    marks = " ".join("'sha256-%s'" % base64.b64encode(hashlib.sha256(b.encode("utf-8")).digest()).decode() for b in blocks)
    return '<meta http-equiv="Content-Security-Policy" content="script-src \'self\' %s">' % marks


def strip_head(html):
    return HEAD_RE.sub("", html, count=1)


def with_head(body):
    sha = hashlib.sha256(body.encode("utf-8")).hexdigest()[:12]
    head = "<!-- Built by build.py from src/. Don't edit this file: edit src/, then run python3 build.py (sha %s) -->\n" % sha
    i = body.index("\n") + 1  # right after <!DOCTYPE html>
    return body[:i] + head + body[i:]


def check_version(body):
    v = re.search(r'\bSLATE_VERSION = "([\d.]+)"', body)
    log = read(LOG)
    top = re.search(r"^## (\d+\.\d+\.\d+)\b.*$", log, re.M)
    if not v or not top:
        sys.exit("build.py: couldn't find SLATE_VERSION (src/app/010-core.js) or a '## X.Y.Z' entry in CHANGELOG.md")
    if v.group(1) != top.group(1):
        sys.exit("build.py: SLATE_VERSION is %s (src/app/010-core.js) but CHANGELOG.md's newest entry is %s. Make them match."
                 % (v.group(1), top.group(1)))
    entry = log[top.end():].split("\n## ", 1)[0]
    if "TestFlight:" not in entry:
        sys.exit("build.py: CHANGELOG.md's %s entry needs its TestFlight line (see the top of CHANGELOG.md)." % top.group(1))
    return v.group(1)


def now_central():
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo("America/Chicago"))
    except Exception:
        return datetime.datetime.now()


def main():
    args = set(sys.argv[1:])
    global PLAIN
    PLAIN = "--plain" in args
    try:
        old_build = json.loads(read(VER)).get("build", "") if os.path.exists(VER) else ""
    except ValueError:  # merge-conflict marks in version.json: --force rebuilds it, anything else stops here
        if "--force" not in args:
            sys.exit("build.py: version.json isn't readable (merge-conflict marks?). Run python3 build.py --force")
        old_build = ""
    current = read(OUT) if os.path.exists(OUT) else ""
    m = HEAD_RE.search(current)
    current_body = strip_head(current)
    if m and hashlib.sha256(current_body.encode("utf-8")).hexdigest()[:12] != m.group(1) and "--force" not in args:
        import difflib
        stamp = re.search(r'window\.SLATE_BUILD = "(\d*)"', current_body)
        d = list(difflib.unified_diff(assemble(stamp.group(1) if stamp else old_build).split("\n"), current_body.split("\n"),
                                      "built from src/", "index.html now", n=1, lineterm=""))
        print("\n".join(x[:300] for x in d[:80]))
        sys.exit("\nbuild.py: index.html was changed by hand since its last build (or has merge-conflict marks); the lines above\n"
                 "are the hand edits. Put them in src/ (they'd be lost otherwise), then run python3 build.py --force.\n"
                 "After a merge conflict in index.html or version.json, don't merge them by hand: run python3 build.py --force")

    same = assemble(old_build)
    if "--check" in args:
        if same != current_body:
            sys.exit("build.py --check: index.html is out of date with src/. Run: python3 build.py")
        print("index.html matches src/")
        return
    version = check_version(same)
    # the morning email copies slate code out of src/app/ (worker/slate-kit.js); keep that copy current on every build.
    # It went stale on Nov 19, 2026 and every email to someone with golf or F1 rules failed for a week.
    import subprocess
    kit = subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "scripts", "email_kit.py"), "--quiet"], capture_output=True, text=True)
    if kit.stdout.strip(): print(kit.stdout.strip())
    if kit.returncode: print("WARNING, the morning email's copy of the slate code wasn't updated:\n" + (kit.stderr or kit.stdout).strip())
    if same == current_body and m:
        print("Slate %s: index.html already up to date (build %s)" % (version, old_build))
        return
    build = old_build if same == current_body else now_central().strftime("%Y%m%d%H%M%S")
    body = assemble(build)
    with open(OUT, "w", encoding="utf-8", newline="") as f:
        f.write(with_head(body))
    with open(VER, "w", encoding="utf-8", newline="") as f:
        f.write(json.dumps({"build": build}))
    print("Slate %s: built index.html (%d KB), build %s" % (version, len(body.encode("utf-8")) // 1024, build))
    # docs/STANDARDS.md: the size budget and the secret patterns, checked on every build (GitHub checks them again on push)
    if not PLAIN:
        chk = subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "scripts", "budget.py"), "--quiet"], capture_output=True, text=True)
        if chk.returncode: print("STANDARDS CHECK FAILED (docs/STANDARDS.md). Don't push this:\n" + (chk.stdout or chk.stderr).strip())
    if PLAIN:
        print("A --plain build, for looking only. Don't commit it: run python3 build.py again when you're done.")


if __name__ == "__main__":
    main()
