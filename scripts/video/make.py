"""Film scripts/video/stage.html into media/slate-video.mp4 (Slate in a minute, 3.265.0). docs/pages/tour.md.

    python3 scripts/video/make.py <clip.mp4> <story.json> [out.mp4]

clip.mp4 and story.json come from filming the app with scripts/video/story.js (shots.py --video prints the clip's path,
then the story's JSON). The clip is cut into frames, and every frame of the video is drawn by the page's render(t) and
captured one at a time, so motion is smooth whatever the machine's speed.
"""
import os, shutil, subprocess, sys, tempfile, urllib.parse
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
clip, story = os.path.abspath(sys.argv[1]), open(sys.argv[2]).read().strip()
out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(ROOT, "media", "slate-video.mp4")
FPS = 30
fr = tempfile.mkdtemp(prefix="slate-clip-")
subprocess.run(["ffmpeg", "-loglevel", "error", "-i", clip, "-vf", f"fps={FPS}", "-q:v", "3", os.path.join(fr, "%05d.jpg")], check=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("SLATE_CHROMIUM") or None, args=["--allow-file-access-from-files"])
    pg = b.new_page(viewport={"width": 540, "height": 675}, device_scale_factor=2)
    pg.goto("file://" + os.path.join(HERE, "stage.html") + "#" + urllib.parse.quote("file://" + fr + "|" + story))
    pg.evaluate("document.fonts.ready")
    total = pg.evaluate("window.total"); n = int(total * FPS)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                           "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-crf", "25", "-preset", "slow", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for f in range(n):
        pg.evaluate(f"render({f / FPS})")
        ff.stdin.write(pg.screenshot(type="jpeg", quality=90))
    ff.stdin.close(); ff.wait(); b.close()
shutil.rmtree(fr, ignore_errors=True)
print(f"{out}: {n} frames, {total:.1f}s, {os.path.getsize(out) // 1024} KB")
