  // ---------- two panes on the unfolded Duo (3.80.0, DJ Nov 17, 2026) ----------
  // Open and sideways, the screen is split at the fold into two panes. Each pane is this same page in a frame
  // (?pane=a / ?pane=b), so each side has its own page, Back, menu, scroll and live updates, and any page works on
  // either side: two Live feeds at once, the slate beside Box Office, and so on. The copy of the page around them
  // (the "host") waits behind, laid out like the folded phone, and comes back when the phone is folded.
  // One menu (DJ, Nov 17): the menu and Back always work the right side, and a game, Live feed or team tapped on the
  // left opens on the right; the left side stays put. The grip on the fold: drag it either way (or tap it) and the
  // two sides swap places. Drag it right for the other way round. Each side's page is remembered while the
  // app is open, so a quick fold and unfold puts both back.
  // 3.320.x (DJ, Dec 28: "It gets stuck constantly and I can't control the two pages or navigate easily"): with two pages
  // up, EACH page now has its own bar, Back and layout button and works like the folded phone, and what you tap opens on
  // the page you tapped. The old rules above (one menu for the right side, left taps open on the right, hold to lock)
  // only remain for a page with something opened beside it (PN.beside: the list on the left still opens on the right).
  // Buttons that are not on a page (the iPhone app's own, the Labs sidebar) work the page touched last: pnAct().
  var PN = { on: false, el: null, frames: {}, left: "a", drag: null, routes: {} };
  var PN_KEY = "slate-panes";
  var PN_PAGES = [["lineup", "Tonight's Slate"], ["games", "All games"], ["moments", "Box Office"], ["news", "News"], ["teams", "Teams"], ["standings", "Standings"], ["stats", "Stats"], ["settings", "Settings"]];
  // the settings both sides share: when one side saves, the other side (and the host) take the same values,
  // so neither one later saves an old copy over the change
  var PN_SET_KEYS = ["teams", "look", "accent", "textSize", "textSizeWide", "font", "device", "navPos", "watchVia", "foldNudge", "rules", "tickerLeague", "showScores", "hiddenLeagues", "gamesOrder", "players", "teamOrder", "pvStyle", "slateSort", "slateLgOrder", "slateFold", "walRules", "newsletters", "notify"];
  function panesOn() { return PN.on; }
  function panesOK() {
    if (PANE || /[?&]panes=off\b/.test(location.search)) return false;
    if (document.getElementById("gate") || document.getElementById("wl")) return false;
    try { if (localStorage.getItem("slate-welcome")) return false; return !!(localStorage.getItem("slate-pass") || localStorage.getItem("slate-view-only")); } catch (e) { return false; }
  }
  function pnOther(id) { return id === "a" ? "b" : "a"; }
  function pnWin(id) { var f = PN.frames[id]; try { return f && f.contentWindow && f.contentWindow.SlateApp ? f.contentWindow : null; } catch (e) { return null; } }
  function pnSave() { try { sessionStorage.setItem(PN_KEY, JSON.stringify({ left: PN.left, routes: PN.routes, lock: !!PN.lock, from: PN.from || "", days: PN.days || null, today: todayInHome(), two: !PN.full && !PN.beside })); } catch (e) {} }
  // ---- 3.141.0 (DJ, Nov 25: "B plus the bar button"): full-screen pages on the unfolded Duo ----
  // A page opens across the whole screen (PN.full): the right side's frame is stretched over both halves and the other
  // frame waits hidden under it. Tapping a game, Live feed, team or story there opens it beside the page (PN.beside):
  // the page slides into the left half, the hidden frame shows the game on the right, and Back on the right closes it
  // and gives the page the whole screen again. The layout button in the bar (283-three-pages.js) switches between
  // full screen and two pages by hand, and each page remembers which one it was left in (localStorage slate-duo-lay,
  // only "two" is kept: full screen is the default).
  var PN_LAY_KEY = "slate-duo-lay";
  function pnKind(r) { return String(r || "lineup").split(":")[0]; }
  function pnDetail(r) { return /^(feed|game|team):/.test(r || ""); }
  function pnPrefs() { try { return JSON.parse(localStorage.getItem(PN_LAY_KEY) || "{}") || {}; } catch (e) { return {}; } }
  // 3.160.0 (DJ: two pages should work "similar to the old controls of two pages"): ONE choice for the whole app, not one
  // per page. Two pages stays two pages on every page and after folding and unfolding, exactly as before 3.141.0 (the
  // menu works the right side, the grip swaps, a hold locks), until the layout button is tapped again. Kept under "all".
  function pnWant(r) { return pnPrefs().all === "two" ? "two" : "full"; }
  function pnRemember(r, lay) { if (pnDetail(r)) return; try { localStorage.setItem(PN_LAY_KEY, JSON.stringify(lay === "two" ? { all: "two" } : {})); } catch (e) {} }
  function pnAfter() { if (PN.full) PN.touched = null; pnPlace(); pnSave(); pnAlign(); setTimeout(pnAlign, 300); if (typeof nativeSync === "function") nativeSync(); }
  // full screen: the frame `id` takes both halves
  function pnFull(id) { PN.full = true; PN.beside = false; PN.story = false; PN.left = pnOther(id); pnAfter(); }
  // two pages: the right side stays where the bar is; the left side shows its last page, never the same page twice
  function pnTwo() {
    PN.full = false; PN.beside = false; PN.story = false;
    var lw = pnWin(PN.left), rr = PN.routes[pnRight()], lr = PN.routes[PN.left];
    if (lw && lw.SlateApp.paneGo && (!lr || lr === rr || pnDetail(lr))) lw.SlateApp.paneGo(rr === "games" ? "lineup" : "games");
    pnAfter();
  }
  // the layout button: full screen <-> two pages, remembered for the page the bar is on
  window.slatePaneLayout = function (id, want) {
    if (!PN.on) return;
    var to = want || (PN.full ? "two" : "full"), r = PN.routes[pnRight()];
    if (to === "two") { if (PN.full) pnTwo(); else { PN.beside = false; PN.story = false; pnAfter(); } } else pnFull(PN.full ? pnRight() : (id === "a" || id === "b" ? id : pnRight()));
    pnRemember(r, to);
  };
  window.slatePaneInfo = function () { return { on: PN.on, full: !!PN.full, beside: !!PN.beside, left: PN.left, right: pnRight() }; };
  // a frame is about to open something. The hidden frame opening a game, feed, team or story means "open it beside
  // the page": the page moves to the left half and this frame shows on the right.
  window.slatePaneWake = function (id, r) {
    if (!PN.on) return;
    var det = r === "story" || pnDetail(r);
    if (PN.full && id === PN.left && det) { PN.full = false; PN.beside = true; PN.story = r === "story"; PN.left = pnOther(id); pnAfter(); return; }
    // a story's Close puts the right side back on its old page: the page on the left gets the whole screen again
    if (PN.beside && PN.story && id === pnRight() && !det) pnFull(PN.left);
  };
  // the full-screen page tapped a game, Live feed or team: it opens in the other frame, beside the page
  window.slatePaneBeside = function (id, route, day) {
    if (!PN.on || !PN.full || id !== pnRight()) return false;
    var w = pnWin(pnOther(id)); if (!w || !w.SlateApp.paneGo) return false;
    w.SlateApp.paneGo(route, day); return true;
  };
  // Back on the right side left the game that was opened beside the page: the page takes the whole screen again
  window.slatePaneClose = function (id) { if (PN.on && PN.beside && id === pnRight()) pnFull(PN.left); };
  function pnLoad() { try { return JSON.parse(sessionStorage.getItem(PN_KEY) || "null") || {}; } catch (e) { return {}; } }

  // ---- the host: builds the two frames and the grip ----
  function enterPanes() {
    if (PN.on) return;
    var sv = pnLoad(); PN.on = true; PN.lock = false; PN.touched = null; PN.beside = false; PN.story = false; PN.at = Date.now();
    PN.left = sv.left === "b" ? "b" : "a";
    PN.routes = sv.routes && typeof sv.routes === "object" ? sv.routes : {};
    // DJ (Nov 17): the left side opens on whatever the front screen showed; the right side keeps its last page, but
    // never the same page as the left (then All games, or the slate when the left is All games)
    // 3.141.0 (DJ): the front screen's page now opens on the right side, where the bar is, across the whole screen
    // unless that page was left in two pages; the other side keeps its last page for when two pages come back
    // 4.44.7: folded again before the last fold had put its page up? Then that page is still the one to open (PN.pend)
    var pd = PN.pend, lr = pd ? pd.r : pnRouteOf(), day = pd && pd.day || state.date, two = typeof sv.two === "boolean" ? sv.two : pnPrefs().all === "two"; PN.pend = null;
    // 4.44.7 (DJ, Dec 31): two pages come back as they were, also when picked on a game or Live feed (which the app-wide
    // choice doesn't remember). The page the front screen showed goes back to the side it was
    // folded from, and the other side keeps its page, a game or Live feed too. Before, the front page always went to the
    // right, so every fold and unfold swapped the two sides
    var back = two && sv.from === PN.left, fr = back ? PN.left : pnOther(PN.left), bk = pnOther(fr), rr = PN.routes[bk], was = PN.routes[fr];
    if (!back && was && was !== lr && !pnDetail(was)) rr = was;
    if (!rr || rr === lr || (pnDetail(rr) ? !back : !PN_PAGES.some(function (p) { return p[0] === rr; }))) rr = lr === "games" ? "lineup" : "games";
    PN.routes[fr] = lr; PN.routes[bk] = rr;
    var days = {}; days[fr] = day; days[bk] = back && sv.days && sv.today === todayInHome() && sv.days[bk] || day;
    PN.full = !two;
    state.menuOpen = false; N3.row = false; N3.filt = false;   // nothing left open behind the two pages to come back on the next fold
    document.documentElement.classList.add("panes");
    var box = el("div", "pn"); box.id = "panes";
    ["a", "b"].forEach(function (id) {
      var f = document.createElement("iframe"); f.className = "pn-frame"; f.id = "pn-" + id;
      f.src = location.pathname + "?pane=" + id + "#go=" + encodeURIComponent(PN.routes[id] || "lineup") + (days[id] !== todayInHome() ? "&day=" + days[id] : "");
      f.addEventListener("load", function () { pnMark(); setTimeout(pnMark, 500); setTimeout(pnAlign, 600); });
      PN.frames[id] = f; box.appendChild(f);
    });
    var hinge = el("div", "pn-hinge");
    var grip = el("button", "pn-grip"); grip.type = "button";
    grip.setAttribute("aria-label", "Swap the two sides");
    grip.appendChild(el("i"));
    // the lock (hold the bar): both sides work on their own
    var lk = document.createElementNS("http://www.w3.org/2000/svg", "svg"); lk.setAttribute("viewBox", "0 0 24 24"); lk.setAttribute("class", "pn-lock"); lk.setAttribute("aria-hidden", "true");
    lk.innerHTML = '<rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';
    grip.appendChild(lk);

    hinge.appendChild(grip); box.appendChild(hinge);
    box.appendChild(el("div", "pn-shield"));
    document.body.appendChild(box); PN.el = box;
    pnPlace(); pnGrip(grip); if (PN.lock) box.classList.add("pn-locked");
    if (typeof nativeSync === "function") setTimeout(nativeSync, 0);
  }
  function exitPanes() {
    if (!PN.on) return;
    // DJ (Nov 17): folding shows the left side's page on the front screen
    var keep = PN.full ? pnRight() : PN.left, lr;
    PN.days = {};
    ["a", "b"].forEach(function (id) { var w = pnWin(id); try { if (w && w.SlateApp.paneRoute && PN.routes[id]) { PN.days[id] = JSON.parse(w.SlateApp.paneState()).date; PN.routes[id] = w.SlateApp.paneRoute(); } } catch (e) {} });
    lr = PN.routes[keep] || "lineup"; var day = PN.days[keep]; PN.from = keep; PN.pend = { r: lr, day: day };
    PN.on = false; PN.drag = null; pnSave();
    if (PN.el) PN.el.remove(); PN.el = null; PN.frames = {};
    document.documentElement.classList.remove("panes");
    state.view = "lineup"; state.menuOpen = false; state.backTo = null; window.scrollTo(0, 0);
    setTimeout(function () {
      if (PN.on) return;   // opened again already: enterPanes took the page from PN.pend
      PN.pend = null; if (day && day !== state.date) setDate(day);
      if (lr !== "lineup") { pnGoTo(lr, openMatchup, openFeed, openTeam); window.scrollTo(0, 0); }
    }, 0);
  }
  function pnPlace() {
    if (!PN.on) return;
    ["a", "b"].forEach(function (id) {
      var f = PN.frames[id], left = PN.left === id;
      // full screen: the right side's frame covers both halves; the other one waits under it, where it will show
      f.style.gridColumn = PN.full ? (left ? "3" : "1 / 4") : left ? "1" : "3";
      f.style.visibility = PN.full && left ? "hidden" : ""; f.style.zIndex = PN.full && !left ? "2" : "";
      f.title = PN.full ? (left ? "" : "Page") : left ? "Left side" : "Right side";
      if (PN.full && left) f.setAttribute("aria-hidden", "true"); else f.removeAttribute("aria-hidden");
    });
    if (PN.el) PN.el.classList.toggle("pn-one", !!PN.full);
    pnMark();
  }
  // DJ (Nov 17): one menu. The menu and Back (the app's own capsule, or the right side's buttons in a browser) always
  // work the right side; the left side keeps no menu or Back of its own and stays put until a page is slid over.
  function pnRight() { return pnOther(PN.left); }
  // the page that buttons outside the pages work: the one touched last, or the right one (always the page in view when
  // one page has the whole screen)
  function pnAct() { return !PN.full && (PN.touched === "a" || PN.touched === "b") ? PN.touched : pnRight(); }
  function pnActMark() { if (PN.el) { var act = pnAct(); ["a", "b"].forEach(function (id) { if (PN.frames[id]) PN.frames[id].classList.toggle("pn-act", id === act); }); PN.el.classList.toggle("pn-act-l", !PN.full && act === PN.left); } }
  function pnMark() {
    if (!PN.on) return;
    var nm = !!(NATIVE && (NATIVE.float || NATIVE.strip));
    ["a", "b"].forEach(function (id) {
      var f = PN.frames[id], d; try { d = f.contentDocument && f.contentDocument.documentElement; } catch (e) { d = null; }
      if (!d) return;
      var left = PN.left === id;
      // locked: the left side keeps its own menu and Back and opens things on its own side
      // the left side never has its own menu or Back (DJ). Unlocked, it also opens things on the right side.
      var was = d.className;
      d.classList.toggle("pn-left", left); d.classList.toggle("pn-fwd", left && !!PN.beside); d.classList.toggle("pn-right", !left);
      d.classList.toggle("pn-rail", !PN.full);   // two pages in view: each page's bar stands upright on its outer edge (097-panes.css)
      d.classList.toggle("pn-full", !!PN.full && !left); d.classList.toggle("pn-beside", !!PN.beside && !left);
      // DJ (Nov 28): "Buttons in top corner are covered in this view". The clock and Wi-Fi sit over the top right of the
      // right side (and of a full-screen page). This page knows how wide they are (--strip-w, from the app); the side
      // under them gets it as --pn-isl, and 097-panes.css keeps the header's Settings and Search buttons left of it.
      var isl = left ? 0 : (parseFloat(document.documentElement.style.getPropertyValue("--strip-w")) || 0);
      if (d.style.getPropertyValue("--pn-isl") !== isl + "px") d.style.setProperty("--pn-isl", isl + "px");
      if (was !== d.className) { var mw = pnWin(id); try { if (mw && mw.SlateApp.paneMark) mw.SlateApp.paneMark(); } catch (e) {} }
      // the app draws the menu capsule over the right side: that side hides its own, like the app's floating menu does
      if (!left && nm) d.setAttribute("data-float", ""); else d.removeAttribute("data-float");
    });
    pnActMark();
  }
  // the grip on the fold: drag a page across, or tap to bring the right page left
  function pnGrip(grip) {
    function frames() { var L = PN.frames[PN.left], R = PN.frames[pnOther(PN.left)]; return { L: L, R: R, span: R.getBoundingClientRect().left - L.getBoundingClientRect().left }; }
    function reset(anim) {
      var fs = frames();
      [fs.L, fs.R].forEach(function (f) { f.style.transition = anim && !REDUCED ? "transform .2s ease, opacity .2s ease" : "none"; f.style.transform = ""; f.classList.remove("pn-moving", "pn-dim"); });
      PN.el.classList.remove("pn-dragging");
    }
    grip.addEventListener("pointerdown", function (e) {
      if (!PN.on || PN.drag) return;
      PN.drag = { x: e.clientX, dx: 0, moved: false, id: e.pointerId, held: false };
      var d0 = PN.drag;
      try { grip.setPointerCapture(e.pointerId); } catch (er) {}
      e.preventDefault();
    });
    // DJ (Nov 17): no dragging, the bar only takes a tap (swap) or a hold (lock). A finger that wanders off just cancels.
    grip.addEventListener("pointermove", function (e) {
      var d = PN.drag; if (!d || e.pointerId !== d.id || d.held) return;
      if (Math.abs(e.clientX - d.x) > 24) d.moved = true;
    });
    // holding the bar must not select text, show a callout or the iPhone's magnifier
    grip.addEventListener("touchstart", function (e) { e.preventDefault(); }, { passive: false });
    ["contextmenu", "selectstart", "dragstart"].forEach(function (t) { PN.el.addEventListener(t, function (e) { e.preventDefault(); }); });
    // 3.81.8: a finger on the fold (the bar or the gap) must not pan or bounce this page under the two sides; the
    // sides' own scrolling happens inside their frames, which this never sees
    ["touchstart", "touchmove"].forEach(function (t) { PN.el.addEventListener(t, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false }); });
    function end(e, cancel) {
      var d = PN.drag; if (!d || e.pointerId !== d.id) return;
      PN.drag = null;
      var fs = frames();
      if (cancel) { reset(true); return; }
      clearTimeout(d.t);
      if (d.held) { reset(false); return; }
      reset(false); if (!d.moved) pnMove(-1);
    }
    grip.addEventListener("pointerup", function (e) { end(e, false); });
    grip.addEventListener("pointercancel", function (e) { end(e, true); });
    grip.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") { e.preventDefault(); pnMove(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); pnMove(-1); } });
    grip.addEventListener("click", function (e) { if (e.detail === 0) pnMove(-1); });  // keyboard / VoiceOver activation
  }
  // DJ (Nov 17): hold the bar to lock or unlock. Locked, the two sides are fully separate: each has its own menu and
  // Back (the app's menu still works the right side), and a game or Live feed tapped on the left opens on the left.
  // DJ (Nov 17): the grip swaps the two sides: the right page goes left and the left page goes right (no picker).
  // The menu then sets the new right side.
  function pnMove(dir) {
    if (!PN.on) return;
    var L = PN.frames[PN.left], R = PN.frames[pnOther(PN.left)], span = R.getBoundingClientRect().left - L.getBoundingClientRect().left;
    var mover = dir < 0 ? R : L, stay = mover === R ? L : R;
    mover.classList.add("pn-moving");
    var fin = function () {
      [L, R].forEach(function (f) { f.style.transition = "none"; f.style.transform = ""; f.classList.remove("pn-moving", "pn-dim"); });
      PN.el.classList.remove("pn-dragging");
      PN.left = pnOther(PN.left); PN.beside = false; PN.story = false;
      pnPlace(); pnSave();
      if (typeof nativeSync === "function") nativeSync();
    };
    if (REDUCED) { fin(); return; }
    [mover, stay].forEach(function (f) { f.style.transition = "transform .22s ease"; });
    void mover.offsetWidth;
    mover.style.transform = "translateX(" + (mover === R ? -span : span) + "px)";
    stay.style.transform = "translateX(" + (stay === R ? -span : span) + "px)";
    setTimeout(fin, 230);
  }
  // what the active side reports to the iPhone app's strip (its Back and menu work that side)
  function paneSyncMsg() {
    var w = pnWin(pnAct()); if (!w || !w.SlateApp.paneState) return null;
    try {
      var m = JSON.parse(w.SlateApp.paneState()); m.duo = true;
      return m;
    } catch (e) { return null; }
  }
  window.slatePaneSync = function (id) {
    if (!PN.on) return;
    var w = pnWin(id);
    if (w && w.SlateApp.paneRoute) {
      var r = w.SlateApp.paneRoute();
      if (r !== PN.routes[id]) {
        var r0 = PN.routes[id]; PN.routes[id] = r; pnSave();
        // the bar's side moved to another page (not while things settle after unfolding, not for a game opened beside):
        // that page comes up the way it was left, full screen unless it was left in two pages
        if (id === pnRight() && !PN.beside && !pnDetail(r) && pnKind(r) !== pnKind(r0) && Date.now() - (PN.at || 0) > 4000) {
          var want = pnWant(r);
          // (two pages never turn into full screen by themselves any more: only the layout button or Back from a game opened beside does that)
          if (want === "two" && PN.full) pnTwo();
        }
      }
    }
    pnMark(); pnAlign(); setTimeout(pnAlign, 400);
    if (id === pnAct() && typeof nativeSync === "function") nativeSync();
  };
  // the left side opened a game, Live feed or team from its list: it opens on the right side instead
  window.slatePaneOpen = function (route, day) {
    var w = PN.on ? pnWin(pnRight()) : null; if (w && w.SlateApp.paneGo) w.SlateApp.paneGo(route, day);
  };
  // DJ (Nov 17): the two sides' headers line up exactly, whatever page each shows. Each side reports where its page
  // name sits and how tall its header is on its own; both then take the same top space and the same header height,
  // measured on the phone itself (fonts and text size differ from any fixed number).
  function pnAlign() {
    if (!PN.on) return;
    var ws = ["a", "b"].map(pnWin), hs = ws.map(function (w) { try { return w && w.SlateApp.paneHead ? w.SlateApp.paneHead() : null; } catch (e) { return null; } });
    if (!hs[0] || !hs[1]) { ws.forEach(function (w, i) { if (w && hs[i]) w.SlateApp.paneHeadSet(0, 0); }); return; }
    // a name-only header (Teams, News, Settings) has a bigger name centered in the block instead (DJ): no top padding
    var two = hs.filter(function (h) { return !h.one; }), tt = two.length ? Math.max.apply(null, two.map(function (h) { return h.tt; })) : 0;
    var pad = hs.map(function (h) { return h.one ? 0 : tt - h.tt; }), H = Math.max(hs[0].h + pad[0], hs[1].h + pad[1]);
    ws.forEach(function (w, i) { w.SlateApp.paneHeadSet(H, pad[i]); });
  }
  setInterval(pnAlign, 1500);
  // one side saved its settings: the other side and this copy take the same values
  window.slatePaneSaved = function (id, json) {
    pnTakeSettings(json);
    var w = pnWin(pnOther(id)); if (w && w.SlateApp.paneSettings) w.SlateApp.paneSettings(json);
  };
  function pnTakeSettings(json) {
    var d; try { d = JSON.parse(json); } catch (e) { return; }
    PN_SET_KEYS.forEach(function (k) { if (k in d) state[k] = d[k]; });
    applyLook();
  }
  // the iPhone app's menu and Back reach the right side. Locked, Back works whichever side was touched last, since the
  // left side has no Back of its own.
  window.slatePaneTouch = function (id) { if (PN.touched === id) return; PN.touched = id; pnActMark(); if (typeof nativeSync === "function") nativeSync(); };
  ["go", "today", "back", "openGame", "day", "toggleMenu", "watch"].forEach(function (k) {
    var f0 = window.SlateApp[k];
    window.SlateApp[k] = function () {
      var side = pnAct();
      var w = PN.on ? pnWin(side) : null;
      if (w) return w.SlateApp[k].apply(w.SlateApp, arguments);
      return f0.apply(window.SlateApp, arguments);
    };
  });
  // the app's floating menu or side-column menu turning on or off: the right side hides or shows its own
  ["setFloat", "setStrip", "setInset"].forEach(function (k) {  /* setInset: the clock and Wi-Fi width changed (--pn-isl) */
    var f0 = window.SlateApp[k];
    window.SlateApp[k] = function () { var r = f0.apply(window.SlateApp, arguments); pnMark(); return r; };
  });
  ["liveShowing", "liveGone"].forEach(function (k) {
    var f0 = window.SlateApp[k];
    window.SlateApp[k] = function () {
      var r = f0.apply(window.SlateApp, arguments), args = arguments;
      if (PN.on) ["a", "b"].forEach(function (id) { var w = pnWin(id); if (w && w.SlateApp[k]) try { w.SlateApp[k].apply(w.SlateApp, args); } catch (e) {} });
      return r;
    };
  });
  // signing in or closing the welcome happens after the layout was chosen: switch to the two panes then
  if (!PANE) setInterval(function () { if (!PN.on && isDuo && panesOK()) applyLayout(true); }, 1500);
  // a page as a short name: lineup, games, moments, news, teams, settings, best, feed:<game>, game:<game>, team:[name, league]
  function pnRouteOf() {
    var v = state.view;
    if (v === "feed" && state.feedId) return "feed:" + state.feedId;
    if (v === "game" && state.gameId) return "game:" + state.gameId;
    if (v === "team" && state.team && state.team.name) return "team:" + JSON.stringify([state.team.name, state.team.lg || ""]);
    if (PN_PAGES.some(function (p) { return p[0] === v; })) return v;
    if (v === "notify" || v === "rules") return "settings";   // the pages inside Settings
    return "lineup";
  }
  // open a page by its short name (a game waits a few seconds for the day's games to load)
  function pnGoTo(r, openM, openF, openT) {
    var t = /^team:(.+)$/.exec(r || "");
    if (t) { try { var tt = JSON.parse(t[1]); openT(tt[0], tt[1] || ""); } catch (e) {} return; }
    var m = /^(feed|game):(.+)$/.exec(r || ""), tries = 0, v0 = state.view;
    if (m) {
      (function look() {
        if (tries && (state.view !== v0 || PN.on)) return;   // moved on to another page while it was loading: stay there
        var g = games().filter(function (x) { return String(x.id) === m[2]; })[0];
        if (g) { if (m[1] === "feed" && feedOk(g)) openF(g); else openM(g); window.scrollTo(0, 0); return; }
        if (++tries < 30) setTimeout(look, 500);
      })();
      return;
    }
    if (r && r !== "lineup" && PN_PAGES.some(function (p) { return p[0] === r; })) window.SlateApp.go(r);
  }
  // the host's own page waits behind the panes: don't spend the phone's time drawing it
  var pnRender0 = render;
  render = function () { if (PN.on) return; pnRender0(); };

  // ---- a pane: report its page and follow the other side's settings ----
  if (PANE) {
    document.documentElement.classList.add("in-pane");
    var pnRoute = pnRouteOf;
    window.SlateApp.paneRoute = function () {
      if (!pnReady()) return pnWantR;
      var r = pnRoute();
      try { var h = "#go=" + encodeURIComponent(r); if (location.hash !== h) history.replaceState(null, "", location.pathname + location.search + h); } catch (e) {}
      return r;
    };
    window.SlateApp.paneState = function () {
      return JSON.stringify({ t: "state", view: state.view, date: state.date, today: todayInHome(), look: document.documentElement.getAttribute("data-look") || "dark", menuOpen: !!state.menuOpen, device: deviceMode(), back: backKind() });
    };
    // the header's own size, with the shared spacing taken off (see pnAlign in the host)
    window.SlateApp.paneHead = function () {
      var t = $("toprow-r"), rs = document.documentElement.style; if (!t) return null;
      var h0 = rs.getPropertyValue("--pn-head"), p0 = rs.getPropertyValue("--pn-tpad");
      rs.setProperty("--pn-head", "0px"); rs.setProperty("--pn-tpad", "0px");
      var r = t.getBoundingClientRect(), T = t.querySelector(".title .t"), out = null;
      // sizes come back zoomed by the text size (--z on the header); the CSS values are set before that zoom
      var z = 1; try { var zz = t.closest("[style*=zoom]") ? 1 : parseFloat(getComputedStyle(t.closest("header") || t).zoom); if (zz > 0) z = zz; } catch (e) {}
      if (r.height > 0) out = { h: r.height / z, tt: (T ? T.getBoundingClientRect().top - r.top : 0) / z, one: !!t.querySelector(".title.one-line") };
      rs.setProperty("--pn-head", h0 || "0px"); rs.setProperty("--pn-tpad", p0 || "0px");
      return out;
    };
    window.SlateApp.paneHeadSet = function (h, pad) { var rs = document.documentElement.style; rs.setProperty("--pn-head", (h || 0) + "px"); rs.setProperty("--pn-tpad", (pad || 0) + "px"); };
    window.SlateApp.paneMark = function () { applyLook(); render(); if (typeof n3Draw === "function") n3Draw(); renderBack(); };  // the width changed: cards re-fit their names
    window.SlateApp.paneMenu = function (on) { if (!!state.menuOpen === !!on) return; state.menuOpen = !!on; renderTop(); };
    window.SlateApp.paneSettings = function (json) {
      var d; try { d = JSON.parse(json); } catch (e) { return; }
      PN_SET_KEYS.forEach(function (k) { if (k in d) state[k] = d[k]; });
      applyLook(); if (typeof maybeAutoAdd === "function" && state.settingsLoaded) maybeAutoAdd(); render();
    };
    var pnSnap = function () { var d = {}; PN_SET_KEYS.forEach(function (k) { if (state[k] !== undefined) d[k] = state[k]; }); return JSON.stringify(d); };
    var pnSaveSet0 = saveSettings, pnSaveNt0 = saveNotify;
    saveSettings = function () { pnSaveSet0.apply(null, arguments); try { window.parent.slatePaneSaved(PANE, pnSnap()); } catch (e) {} };
    saveNotify = function () { pnSaveNt0.apply(null, arguments); try { window.parent.slatePaneSaved(PANE, pnSnap()); } catch (e) {} };
    // on the left side, a game, Live feed or team tapped in a list opens on the right side (the left stays put).
    // Inside a matchup or Live feed that was slid over to the left, switching games stays on the left.
    var pnLeft = function () { return document.documentElement.classList.contains("pn-fwd") && state.view !== "feed" && state.view !== "game" && state.view !== "team"; };
    // 3.141.0: on a full-screen page, a game, Live feed or team tapped in a list opens beside the page
    var pnDet = function () { return state.view === "feed" || state.view === "game" || state.view === "team"; };
    var pnSolo = function () { return document.documentElement.classList.contains("pn-full") && !pnDet(); };
    // Explore and News send a tapped story or game to the other page (203-news-front.js, 204-discover.js). With two pages
    // up that would replace whatever the other page shows, so it only happens for a full-screen page (opens beside) and
    // for the page with something already open beside it; otherwise the tap opens on this page, as on the folded phone.
    if (typeof nlOther === "function") { var pnOther0 = nlOther; nlOther = function () { var c = document.documentElement.classList; return c.contains("pn-full") || c.contains("pn-fwd") ? pnOther0() : null; }; }
    var pnBeside = function (r) { try { return !!window.parent.slatePaneBeside(PANE, r, state.date); } catch (e) { return false; } };
    // Back out of the game that was opened beside a page: the page gets the whole screen again
    var pnBack0 = goBack;
    goBack = function () {
      var bes = document.documentElement.classList.contains("pn-beside") && pnDet(), r = pnBack0.apply(null, arguments);
      if (bes && !pnDet()) try { window.parent.slatePaneClose(PANE); } catch (e) {}
      return r;
    };
    window.addEventListener("pointerdown", function () { try { window.parent.slatePaneTouch(PANE); } catch (e) {} }, { capture: true, passive: true });
    var pnToRight = function (r) { try { window.parent.slatePaneOpen(r, state.date); return true; } catch (e) { return false; } };
    var pnOpenM0 = openMatchup, pnOpenF0 = openFeed, pnOpenT0 = openTeam;
    openMatchup = function (g) { if (g && pnLeft() && pnToRight("game:" + g.id)) return; if (g && pnSolo() && pnBeside("game:" + g.id)) return; return pnOpenM0.apply(null, arguments); };
    openFeed = function (g) { if (g && g.rg) return pnOpenF0.apply(null, arguments); /* a past game is only known on this side, as in rgOpen */ if (g && pnLeft() && pnToRight("feed:" + g.id)) return; if (g && pnSolo() && pnBeside("feed:" + g.id)) return; return pnOpenF0.apply(null, arguments); };
    openTeam = function (name, lg) { var tr = "team:" + JSON.stringify([name, lg || ""]); if (pnLeft() && pnToRight(tr)) return; if (pnSolo() && pnBeside(tr)) return; return pnOpenT0.apply(null, arguments); };
    // open the page this side had (#go=feed:<game>, game:<game>, or a menu page)
    // day: the other side's day, so a game from another day's slate is found here too. A game sent over replaces the one
    // already open here, so Back still goes to what this side had under it (and not through every game tapped in the list).
    var pnGo = function (r, day) {
      try { window.parent.slatePaneWake(PANE, r); } catch (e) {}
      var at = bkPlace();
      if (/^(game|feed|team):/.test(r || "")) {
        if (pnDet()) { while (at && /^(game|feed|team)$/.test(at.view)) at = at.parent; at = at || { view: homeView(), y: 0, date: state.date, off: state.date !== todayInHome() }; }
        if (day && day !== state.date && !/^team:/.test(r)) setDate(day);
      }
      var go = function (fn) { return function () { return bkFrom(at, fn, null, arguments); }; };
      pnGoTo(r, go(pnOpenM0), go(pnOpenF0), go(pnOpenT0));
    };
    window.SlateApp.paneGo = pnGo;
    // a News story sent over from the other side (203-news-front.js) shows this side first when it was hidden
    setTimeout(function () {
      var ns0 = window.SlateApp.newsStory; if (!ns0) return;
      window.SlateApp.newsStory = function () { try { window.parent.slatePaneWake(PANE, "story"); } catch (e) {} return ns0.apply(window.SlateApp, arguments); };
    }, 0);
    var pnStart = /[#&]go=([^&]+)/.exec(location.hash);
    var pnDay = /[#&]day=(\d{4}-\d{2}-\d{2})/.exec(location.hash);   // the day the front screen was on
    // ready: this side shows the page it was sent to. A game waits for the day's games; folding before that must not read the
    // slate it still shows as the page to go back to
    var pnWantR = pnStart ? decodeURIComponent(pnStart[1]) : "", pnT0 = Date.now(), pnUp = !pnWantR;
    function pnReady() { return pnUp = pnUp || pnRoute() === pnWantR || state.view !== "lineup" || Date.now() - pnT0 > 15000; }
    if (pnStart) setTimeout(function () { if (pnDay) setDate(pnDay[1]); pnGo(pnWantR); if (!/^(feed|game):/.test(pnWantR)) pnUp = true; }, 0);
    // 4.44.7: this page's own width changed (the screen was still opening when it loaded, or the fold's place arrived
    // late): fit the words and names to the new width. Before, a page that loaded narrow kept its tiny text
    var pnW = window.innerWidth, pnWT = 0;
    window.addEventListener("resize", function () {
      clearTimeout(pnWT);
      pnWT = setTimeout(function () { if (Math.abs(window.innerWidth - pnW) < 2) return; pnW = window.innerWidth; window.SlateApp.paneMark(); fitTitle($("title-t")); }, 150);
    });

  }
