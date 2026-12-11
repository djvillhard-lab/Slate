// Folded iPhone Duo with the iPhone app 3.226.0 or later (DJ, Dec 11, 2026): iOS's clock, Wi-Fi and battery are hidden and
// the app draws only a small clock at the top of the side column (about 400-440 of 466 points across, down to about
// 106 points). The page marks that with "own-clk", so the rows that used to stop short of the old clock and Wi-Fi
// (down to 152 points) run the full width again (styles/118-duo-clock.css). While one of Slate's live games or the Board
// is in the island ("isl-on"), the island runs down to about 150 points and the clock sits under it, so the old cuts
// stay. Older app builds get neither class and nothing changes for them.
(function () {
  var N = window.SLATE_NATIVE;
  if (!N || N.platform !== "ios") return;
  var a = String(N.app || "").split("."), want = [3, 226, 0], newer = true;
  for (var i = 0; i < 3; i++) { var x = Number(a[i]) || 0; if (x !== want[i]) { newer = x > want[i]; break; } }
  if (!newer) return;
  var root = document.documentElement;
  root.classList.add("own-clk");
  function isl() {
    var m = state.liveShowing;
    root.classList.toggle("isl-on", !!state.boardShowing || !!(m && Object.keys(m).length));
  }
  var shown = window.SlateApp && window.SlateApp.liveShowing;
  if (shown) window.SlateApp.liveShowing = function () { var r = shown.apply(this, arguments); isl(); return r; };
  isl();
})();
