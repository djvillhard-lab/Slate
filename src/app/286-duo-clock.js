// Folded iPhone Duo with the iPhone app 3.226.0 or later (DJ, Dec 11, 2026): iOS's clock, Wi-Fi and battery are hidden and
// the app draws only a small clock at the top of the side column (about 400-440 of 466 points across, 82-104 down).
// The page marks that with "own-clk", so the rows that used to stop short of the old clock and Wi-Fi (down to 152
// points) run the full width again (styles/118-duo-clock.css, 099-duo-corner.css). Older app builds get no class and
// nothing changes for them. Slate's own Live Activities never show in the island while Slate is open, so they don't count.
// "fd-pin" (3.232.4): the Live feed's score bar is pinned at the top, level with the clock, so it keeps its cut then.
(function () {
  var N = window.SLATE_NATIVE;
  if (!N || N.platform !== "ios") return;
  var a = String(N.app || "").split("."), want = [3, 226, 0], newer = true;
  for (var i = 0; i < 3; i++) { var x = Number(a[i]) || 0; if (x !== want[i]) { newer = x > want[i]; break; } }
  if (!newer) return;
  var root = document.documentElement, ticking = false;
  root.classList.add("own-clk");
  function pin() {
    ticking = false;
    var on = false;
    if (state.view === "feed" && root.classList.contains("side-col")) {
      var b = document.querySelector("#feed-body .fd-bug");
      if (b) { var top = parseFloat(getComputedStyle(b).top) || 0; on = window.scrollY > 0 && b.getBoundingClientRect().top <= top + 1; }
    }
    if (on !== root.classList.contains("fd-pin")) root.classList.toggle("fd-pin", on);
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(pin); } }, { passive: true });
})();
