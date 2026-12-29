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

// Explore's header matches the Slate's and All games' (DJ, Dec 11, 2026): the same full-size mark and a second line with
// the day ("Fri, Dec 11" beside the calendar mark), instead of the short one-line header. Explore shows today, so the
// line is plain text, not a date picker. Three pages navigation only; the open Duo's two panes keep their own headers.
(function () {
  var cal = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5h16V20H4zM4 10.5h16M8.5 4v4M15.5 4v4"/></svg>';
  var rt0 = renderTop;
  renderTop = function () {
    rt0();
    var sub = $("title-sub"), tl = $("title"), td = $("title-d");
    if (state.view !== "news" || isDuo || !sub || !tl || (td && !td.hidden) || !(typeof n3On === "function" && n3On())) { if (sub) sub.classList.remove("dv-day"); return; }
    var t = todayInHome(), txt = fmtDate(t, { weekday: "short" }) + ", " + fmtDate(t, { month: "short", day: "numeric" });
    if (sub.getAttribute("data-day") !== txt || !sub.querySelector("svg")) { sub.innerHTML = cal + "<span></span>"; sub.lastChild.textContent = txt; sub.setAttribute("data-day", txt); }
    sub.classList.add("dv-day"); sub.hidden = false; tl.classList.remove("one-line");
  };
})();

// The clock under the mark (DJ, Dec 11, 2026: "shrink the logo slightly and add the clock directly beneath it"; "Pages
// without the hammer will just not show the clock"). An iPhone app build that no longer draws its own clock in the side
// column says so with SLATE_NATIVE.pageClock; then, on the folded Duo, the page shows the time under the hammer in the
// top left of every page that has it, in the same spot on every page (styles/123-header-clock.css).
(function () {
  var N = window.SLATE_NATIVE;
  if (!N || !N.pageClock) return;
  var root = document.documentElement, tl = $("title"), mark = $("brand-r");
  if (!tl || !mark) return;
  root.classList.add("page-clk");
  // DJ (Dec 11): "On duo, we no longer need to account for the clock on the right hand side at all. Not on any page".
  // The app still reports its side column's width (setInset); the page now treats it as 0, so the top bar's buttons, the
  // rows, the Live feed and the floating controls all use the normal right margin. side-col stays, so the folded Duo is
  // still known. 3.241.2 (DJ, Dec 12: "Buttons hidden by WiFi in unfolded horizontal"): only on the FOLDED Duo. Open, iOS
  // still draws its own clock, Wi-Fi and location in the column, so the app's width is kept and the page steps around them
  // as before 3.234.3 (the open Duo's right page reads it too: 288-panes.js, 145-live-feed.js).
  // Folded = the cover screen, about 466 points on its short side; open, the Duo is 600 or more both ways (shots.py open: 538).
  // 3.243.2: measured from the app's window, not screen.width (which can keep the shape the app started in), and again
  // whenever the Duo is folded or opened, because the app keeps running across the fold.
  function folded() { return duoFolded(); }
  var inset0 = window.SlateApp && window.SlateApp.setInset, lastPx = null;
  if (inset0) window.SlateApp.setInset = function (px) {
    lastPx = px;
    inset0.apply(this, arguments);
    if (!folded()) return;
    root.style.setProperty("--strip-w", "0px");
    try { applyLook(); fitTitle($("title-t")); repinDock(); } catch (e) {}
  };
  if (folded() && parseFloat(root.style.getPropertyValue("--strip-w")) > 0) root.style.setProperty("--strip-w", "0px");
  var wasF = folded();
  window.addEventListener("resize", function () {
    var f = folded(); if (f === wasF) return; wasF = f;
    if (f) { if (parseFloat(root.style.getPropertyValue("--strip-w")) > 0) root.style.setProperty("--strip-w", "0px"); }
    else if (inset0 && lastPx != null) { try { inset0.call(window.SlateApp, lastPx); } catch (e) {} }
  });
  var c = document.createElement("span"); c.id = "hdr-clk"; c.setAttribute("role", "timer"); c.setAttribute("aria-label", "Time");
  mark.insertAdjacentElement("afterend", c);
  var fmt;
  try { fmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }); } catch (e) { fmt = null; }
  function tick() {
    var d = new Date(), s;
    if (fmt && fmt.formatToParts) s = fmt.formatToParts(d).filter(function (p) { return p.type !== "dayPeriod"; }).map(function (p) { return p.value; }).join("").trim();
    else s = (d.getHours() % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0");
    if (c.textContent !== s) c.textContent = s;
  }
  tick();
  setInterval(tick, 5000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
})();

// 3.242.1/3.243.2 (DJ, Dec 13: "Unfolded horizontal view on duo still has buttons covered by WiFi"). Open, iOS draws its
// own clock, Wi-Fi and location over the top right of the screen, but the app doesn't always report its column's width
// there, so --strip-w and --pn-isl can be 0. The open Duo (in the app, a window 520 points or more on its short side and
// not phone-tall) gets "open-duo", and 123-header-clock.css keeps the top bar's buttons a fixed 84 points clear of the
// corner, sideways and upright, on a single page, a full-screen page and the right page. 3.242.1 read screen.width, which
// on DJ's Duo kept the folded shape after opening; 3.243.2 measures the app's own window (the top one, for pane pages) and
// checks again on every resize, since folding and opening doesn't reload the page.
function duoDims() { var w = window; try { if (window.top && window.top.innerWidth) w = window.top; } catch (e) {} return [w.innerWidth || 0, w.innerHeight || 0]; }
function duoFolded() { var d = duoDims(), s = Math.min(d[0], d[1]); return s > 0 && s < 520; }
(function () {
  var N = window.SLATE_NATIVE;
  try { if (!N && window.parent !== window) N = window.parent.SLATE_NATIVE; } catch (e) {}
  if (!N || N.platform === "preview") return;
  function check() {
    var d = duoDims(), s = Math.min(d[0], d[1]), l = Math.max(d[0], d[1]);
    var r = document.documentElement, on = s >= 520 && l / s < 1.8 && !r.hasAttribute("data-side");  // data-side: iOS's sidebar sits beside the page, not over it (291-duo-sidebar.js)
    // DJ (Dec 28, 2026, screenshot: "Fix just the WiFi covering buttons"): the open Duo held sideways with Slate on one
    // half beside another app. That window is about 468 x 669, nearly the folded cover screen's shape (466 x 678), so the
    // page lays out as folded; but iOS draws its own clock, location and Wi-Fi over the top right there, starting about
    // 391 points across, and they covered the edge of Search (which stops at 394 for the folded camera). Told apart by the
    // height: the open screen is 669 tall, the cover screen 678 (or by the screen itself being the open one). Then
    // "duo-split", and 123-header-clock.css stops the top bar's buttons 20 points sooner. Nothing else moves.
    var scr = 0; try { scr = Math.min(screen.width || 0, screen.height || 0); } catch (e) {}
    var split = s > 0 && s < 520 && d[0] < d[1] && ((d[1] >= 640 && d[1] <= 673) || scr >= 520);
    if (split !== r.classList.contains("duo-split")) { r.classList.toggle("duo-split", split); try { fitTitle($("title-t")); } catch (e) {} }
    if (on !== r.classList.contains("open-duo")) { r.classList.toggle("open-duo", on); try { if (state.view === "lineup") render(); } catch (e) {} }
  }
  check(); window.slateOpenDuo = check;
  window.addEventListener("resize", check);
  try { if (window.top !== window) window.top.addEventListener("resize", check); } catch (e) {}
})();
