  // ---------- a fullscreen video never costs you your place (DJ, Jan 1, 2027) ----------
  // DJ: "I was watching fullscreen embedded video in explore feed, closing full screen took me to top of explore page". Turning the
  // phone for the video turns Slate under it too. On the unfolded Duo that swapped the one-page and two-page screens, which builds
  // the page again from the top (and, with two pages, threw the playing video away); on a phone the page drifted by a screen or so.
  // Now: while a video is open a turn doesn't swap the screens (vpHold, asked by applyLayout), and the page goes back to what you
  // were looking at. YouTube's fullscreen can't be seen from here, so this goes by Slate's own video sheets being open.
  // The spot is kept for two minutes after a turned video closes too, for the turn back.
  var VP = { on: false, spot: null, turned: false, t: 0, at: 0, tok: 0, busy: 0, sz: null };
  function vpSc() { return isDuo ? $("pane-r") : document.scrollingElement; }
  function vpLeaves() { return Array.prototype.filter.call($("view-" + state.view).querySelectorAll("*"), function (e) { return !e.firstElementChild && e.textContent.length > 11; }); }
  function vpNear(all, i) { return all.slice(Math.max(0, i - 8), i + 9).map(function (e) { return e.textContent; }); }
  // what is on screen: a few lines of text and how far down each sits (scroll numbers mean nothing once the width changes)
  function vpSpot() {
    var at = [], all = vpLeaves();
    all.some(function (e, i) {
      var r = e.getBoundingClientRect(), p = e; if (!r.height || r.top < 90 || r.top > window.innerHeight - 60) return false;
      while (p && !/sticky|fixed/.test(getComputedStyle(p).position)) p = p.parentElement;
      return !p && at.push([e.textContent, r.top, vpNear(all, i)]) > 7;
    });
    VP.spot = { view: state.view, y: vpSc().scrollTop, at: at, ex: state.view === "news" && [dv.tab, dv.lg] };
  }
  function vpPut(s) {   // true = put back (or nothing to do)
    if (state.view !== s.view) return false;
    if (s.y < 5) return true;
    var all = vpLeaves(), best = null, top = 0;
    // a headline can be on the page twice (Headlines and its own card): the right one has the same lines around it
    s.at.forEach(function (a) {
      all.forEach(function (e, i) {
        if (e.textContent !== a[0] || !e.offsetHeight) return; var n = vpNear(all, i), sc = a[2].filter(function (t) { return n.indexOf(t) !== -1; }).length;
        if (sc > top) { top = sc; best = [e, a[1]]; }
      });
    });
    if (!best) return false;
    var d = best[0].getBoundingClientRect().top - Math.min(best[1], window.innerHeight * .6); if (Math.abs(d) > 1) vpSc().scrollTop += d;
    return true;
  }
  // a page that was just built fills in over a few seconds: keep at it until the spot is there, or a finger takes over
  function vpLand(s) {
    var tok = ++VP.tok, t0 = Date.now(), hit = 0, ex = s.ex; VP.spot = s; VP.at = t0; VP.busy = 1;
    ["touchstart", "wheel"].forEach(function (n) { window.addEventListener(n, function () { if (tok === VP.tok) { VP.tok++; VP.busy = 0; } }, { once: true, passive: true, capture: true }); });
    (function go() {
      if (tok !== VP.tok) return; var now = Date.now();
      if (ex && state.view === "news") { if (dv.tab !== ex[0] || dv.lg !== ex[1]) { dv.tab = ex[0]; dv.lg = ex[1]; renderNews(true); } ex = 0; }   // the league page it was on
      if (vpPut(s) && !hit) hit = now;
      if (hit && now - hit > 2500 || now - t0 > 10000) VP.busy = 0; else setTimeout(go, 200);
    })();
  }
  window.slateVp = { on: function () { return VP.on; }, land: vpLand, spot: function () { return (VP.on || Date.now() - VP.at < 120000) && VP.spot && VP.spot.view === state.view ? VP.spot : null; } };
  // this page, and the two in front of it
  function vpAll() { return [window, pnWin(pnRight()), pnWin(PN.left)].filter(function (w, i) { return w && w.slateVp && !(PN.on && !i && !VP.on); }); }
  function vpTake() { return vpAll().reduce(function (s, w) { return s || w.slateVp.spot(); }, null); }
  // a video is open and this is the same screen turned (a fold changes its size too, and always goes through)
  function vpHold() {
    var a = [window.innerWidth, window.innerHeight], n = function (x, y) { return x - y; }, o = VP.sz; if (!o || !vpAll().some(function (w) { return w.slateVp.on(); })) return false;
    a.sort(n); o = o.slice().sort(n); return Math.abs(a[0] / o[0] - 1) < .1 && Math.abs(a[1] / o[1] - 1) < .1;
  }
  // the screens did swap: the page that came up goes to the spot
  function vpCarry(s, t0) {
    t0 = t0 || Date.now(); setTimeout(function () {
      var w = PN.on ? vpAll().filter(function (x) { return x !== window && x.document.documentElement.getAttribute("data-view") === s.view; })[0] : window;
      if (w) w.slateVp.land(s); else if (Date.now() - t0 < 10000) vpCarry(s, t0);
    }, 100);
  }
  window.slateVpDone = function () { applyLayout(); };
  new MutationObserver(function () {
    var on = !!document.querySelector("body > .lp-pl, body > #bp"); if (on === VP.on) return; VP.on = on;
    if (on) { VP.turned = false; VP.tok++; VP.busy = 0; vpSpot(); return; }
    clearInterval(VP.t); if (!VP.turned) { VP.at = 0; return; }
    vpLand(VP.spot);
    setTimeout(function () { try { (PANE ? window.parent : window).slateVpDone(); } catch (e) {} }, 0);   // closed while still turned: the screens swap now, at the same spot
  }).observe(document.body, { childList: true });
  function vpBack() { if (!VP.on) return; var n = 0; VP.turned = true; clearInterval(VP.t); VP.t = setInterval(function () { vpPut(VP.spot); if (++n > 6) clearInterval(VP.t); }, 200); }   // through each re-fit (refit)
  window.addEventListener("resize", vpBack);
  document.addEventListener("visibilitychange", vpBack);
  var vpT = 0;
  window.addEventListener("scroll", function () { if (VP.on || VP.busy || Date.now() - VP.at > 120000) return; clearTimeout(vpT); vpT = setTimeout(function () { if (!VP.on && !VP.busy) vpSpot(); }, 250); }, { passive: true, capture: true });
  VP.sz = [window.innerWidth, window.innerHeight];
