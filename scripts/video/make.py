"""Film scripts/video/stage.html into media/slate-video.mp4 (Slate in a minute, 3.263.0). docs/pages/tour.md.

    python3 scripts/video/make.py <folder of app screens> [out.mp4]

The folder holds slate.png, tray.png, matchup.png, classic.png, glass.png, marquee.png, pressbox.png, suggestions.png,
friends.png, board.png, picks.png, games.png: iPhone-size screenshots from scripts/shots.py (2x). Every frame is drawn
by the page's render(t) and captured one at a time, so motion is smooth whatever the machine's speed.
"""
import os, subprocess, sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
src = os.path.abspath(sys.argv[1]); out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "media", "slate-video.mp4")
FPS = 30
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("SLATE_CHROMIUM") or None, args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 540, "height": 675}, device_scale_factor=2)
    pg.goto("file://" + os.path.join(HERE, "stage.html") + "#file://" + src)
    pg.evaluate("document.fonts.ready.then(() => Promise.all(Array.from(document.images).map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))))")
    total = pg.evaluate("window.total"); n = int(total * FPS)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                           "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-crf", "24", "-preset", "slow", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for f in range(n):
        pg.evaluate(f"render({f / FPS})")
        ff.stdin.write(pg.screenshot(type="jpeg", quality=92))
    ff.stdin.close(); ff.wait(); b.close()
print(f"{out}: {n} frames, {total:.1f}s, {os.path.getsize(out) // 1024} KB")
