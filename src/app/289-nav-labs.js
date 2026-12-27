  // ---- Slate Labs: one bar (DJ, Dec 20, 2026) ----
  // A private experiment for the admin account only (isAdmin(), Settings > Look and text size > Slate Labs). Everyone
  // else keeps Three pages exactly as it is: every change below checks l5On() first and falls back to 283-three-pages.js.
  // With it on:
  // - The glass bar holds five buttons with icons and small words: Slate (the hammer), three pages you pick, and More.
  //   Default: Slate, Explore, All games, Standings, More. The hammer row is gone; More opens a sheet with every other page
  //   (Teams, Box Office, On TV, Settings, and the open Duo's layout switch), plus "Edit bar" to pick and order the middle
  //   three. Kept on this phone in localStorage (slate-labs-tabs), like the Navigation choice.
  // - The day picker leaves the bottom right. It sits at the right end of the first row under the page title (the slate's
  //   Friends / Suggestions / View row, with Board joining them on its left; All games' All / Live / Completed row; a row of
  //   its own on On TV and Box Office). Scrolled away, the same picker comes down top right whenever the bar comes back
  //   (any scroll up), so changing day never means scrolling to the top.
  // - Page swipes follow the bar's order (Slate first). Teams never swipes: its tables scroll sideways.
  // Notes: docs/pages/navigation.md ("Slate Labs").
  var L5_ALL = [["news", "Explore", "nav-news"], ["games", "All games", "nav-games"], ["standings", "Standings", "nav-standings"], ["stats", "Stats", "nav-stats"], ["teams", "Teams", "nav-teams"], ["moments", "Box Office", "nav-moments"], ["tv", "On TV", "nav-tv"]];
  var L5_DEF = ["news", "games", "standings"];
  var L5 = { more: false, edit: false, sig: "", bsig: "", bar: null, sheet: null, scrim: null, pin: null, io: null, seen: true };
  function l5Pref() { try { return localStorage.getItem("slate-labs-nav") === "1"; } catch (e) { return false; } }
  function l5On() { return typeof isAdmin === "function" && isAdmin() && l5Pref() && n3On(); }
  function l5Name(k) { for (var i = 0; i < L5_ALL.length; i++) if (L5_ALL[i][0] === k) return L5_ALL[i]; return null; }
  function l5Tabs() {
    var t = null; try { t = JSON.parse(localStorage.getItem("slate-labs-tabs") || "null"); } catch (e) {}
    if (!Array.isArray(t)) return L5_DEF.slice();
    var out = []; t.forEach(function (k) { if (l5Name(k) && out.indexOf(k) === -1 && out.length < 3) out.push(k); });
    return out.length === 3 ? out : L5_DEF.slice();
  }
  // every page in the order Edit bar shows it: the bar's three first, then the rest as they sit in More
  function l5List() { var t = l5Tabs(); return t.concat(L5_ALL.map(function (p) { return p[0]; }).filter(function (k) { return t.indexOf(k) === -1; })); }
  function l5SaveList(list) { try { localStorage.setItem("slate-labs-tabs", JSON.stringify(list.slice(0, 3))); localStorage.setItem("slate-labs-more", JSON.stringify(list.slice(3))); } catch (e) {} }
  function l5Rest() {
    var t = l5Tabs(), m = null; try { m = JSON.parse(localStorage.getItem("slate-labs-more") || "null"); } catch (e) {}
    var rest = L5_ALL.map(function (p) { return p[0]; }).filter(function (k) { return t.indexOf(k) === -1; });
    if (Array.isArray(m)) rest.sort(function (a, b) { var x = m.indexOf(a), y = m.indexOf(b); return (x === -1 ? 99 : x) - (y === -1 ? 99 : y); });
    return rest;
  }
  // page swipes: Slate, then the bar's pages left to right (not Teams: its tables and brackets scroll sideways)
  function l5Swipes() { return ["lineup"].concat(l5Tabs()).filter(function (k) { return k !== "teams"; }); }
  function l5Dated() { return l5On() && n3BarOn() && n3Dated(); }

  // ---- what 283-three-pages.js does, bent to the new bar while Labs is on ----
  var l5SwipeOk0 = n3SwipeOk;
  n3SwipeOk = function () {
    if (!l5On()) return l5SwipeOk0();
    return n3BarOn() && (!PANE || document.documentElement.classList.contains("pn-right")) && l5Swipes().indexOf(state.view) !== -1 && !L5.more;
  };
  var l5Next0 = n3Next;
  n3Next = function (step) { if (!l5On()) return l5Next0(step); var o = l5Swipes(), i = o.indexOf(state.view); return i === -1 ? null : o[i + step] || null; };
  var l5BoardHere0 = n3BoardHere;
  n3BoardHere = function () { return l5On() ? false : l5BoardHere0(); };   // Board joins the slate's button row instead
  var l5DayOn0 = n3DayOn;
  n3DayOn = function () { return l5On() ? false : l5DayOn0(); };   // no day arrows bottom right
  var l5Away0 = n3Away;
  n3Away = function (on) { l5Away0(on); l5PinDraw(); };
  var l5Draw0 = n3Draw;
  n3Draw = function () { l5Draw0(); l5Draw(); };
  var l5Place0 = slSortPlace;
  slSortPlace = function () {
    if (!l5On()) return l5Place0();
    // the row is its own line now (it holds the day picker), so it never rides on the first time heading
    var body = $("lineup-body"), row = body && body.querySelector(".sl-sort-row"); if (row) { row.classList.remove("ride"); row.style.removeProperty("--sl-ride"); }
    if (body) body.style.setProperty("--sl-pr", "0px");
  };

  function l5Svg(inner, vb) { var b = document.createElement("span"); b.innerHTML = '<svg viewBox="' + (vb || "0 0 24 24") + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>'; return b.firstChild; }
  function l5MoreIcon() { return l5Svg('<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>'); }
  function l5Go(k) {
    l5Close();
    if (k === "settings") { if (state.view !== "settings" || state.setPage) window.SlateApp.go("settings"); return; }
    if (state.view === k) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }  // a tap on the page you're on goes back to its top
    n3Go(k);
  }

  // ---- the bar ----
  function l5Bar() {
    var tabs = l5Tabs(), sig = tabs.join(",");
    if (!L5.bar) { L5.bar = el("nav", "l5-bar"); L5.bar.id = "l5-bar"; L5.bar.setAttribute("aria-label", "Pages"); N3.el.appendChild(L5.bar); }
    if (L5.bsig === sig) return;
    L5.bsig = sig; L5.bar.textContent = "";
    [["lineup", "Slate", "nav-lineup"]].concat(tabs.map(l5Name)).concat([["more", "More", ""]]).forEach(function (p) {
      var b = el("button", "l5-b"); b.type = "button"; b.setAttribute("data-p", p[0]);
      var ic = el("span", "l5-ic"); ic.appendChild(p[0] === "more" ? l5MoreIcon() : n3Icon(p[2])); b.appendChild(ic);
      b.appendChild(el("i", null, p[1]));
      if (p[0] === "more") { b.setAttribute("aria-haspopup", "dialog"); b.addEventListener("click", function () { if (L5.more) l5Close(); else l5Open(); }); }
      else b.addEventListener("click", function () { l5Go(p[0]); });
      L5.bar.appendChild(b);
    });
  }
  function l5Lit() {
    var v = state.view, tabs = l5Tabs();
    if (v === "lineup" || tabs.indexOf(v) !== -1) return v;
    if (l5Rest().indexOf(v) !== -1 || v === "settings") return "more";
    return "";
  }

  // ---- More: a sheet from the bottom ----
  function l5Open() { L5.more = true; L5.edit = false; l5Sheet(); l5Draw(); }
  function l5Close() { if (!L5.more) return; L5.more = false; L5.edit = false; l5Draw(); }
  function l5Tile(k, name, ic, fn, lit) {
    var b = el("button", "l5-tile"); b.type = "button";
    if (lit) b.setAttribute("aria-current", "page");
    var s = el("span", "l5-ti"); s.appendChild(ic); b.appendChild(s); b.appendChild(el("b", null, name));
    b.addEventListener("click", fn); return b;
  }
  function l5Sheet() {
    if (!L5.sheet) {
      L5.scrim = el("div", "l5-scrim"); L5.scrim.hidden = true; L5.scrim.addEventListener("click", l5Close);
      L5.scrim.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
      L5.sheet = el("div", "l5-sheet"); L5.sheet.id = "l5-sheet"; L5.sheet.setAttribute("role", "dialog"); L5.sheet.setAttribute("aria-modal", "true"); L5.sheet.setAttribute("aria-label", "More pages"); L5.sheet.hidden = true;
      document.body.appendChild(L5.scrim); document.body.appendChild(L5.sheet);
    }
    var sh = L5.sheet; sh.textContent = "";
    sh.appendChild(el("i", "l5-grab"));
    var hd = el("div", "l5-sh-h"); hd.appendChild(el("h3", null, L5.edit ? "Edit bar" : "More"));
    var x = el("button", "l5-x"); x.type = "button"; x.setAttribute("aria-label", L5.edit ? "Done" : "Close");
    if (L5.edit) x.appendChild(el("b", null, "Done")); else x.appendChild(l5Svg('<path d="M6 6l12 12M18 6L6 18"/>'));
    x.addEventListener("click", function () { if (L5.edit) { L5.edit = false; l5Sheet(); } else l5Close(); });
    hd.appendChild(x); sh.appendChild(hd);
    if (L5.edit) { l5Editor(sh); return; }
    var g = el("div", "l5-tiles"), v = state.view;
    l5Rest().forEach(function (k) { var p = l5Name(k); g.appendChild(l5Tile(k, p[1], n3Icon(p[2]), function () { l5Go(k); }, v === k)); });
    g.appendChild(l5Tile("settings", "Settings", n3Icon("nav-settings2"), function () { l5Go("settings"); }, v === "settings"));
    // the open Duo: one page across the screen, or two side by side (the bar's own layout button in Three pages)
    var h = document.documentElement;
    if (PANE && h.classList.contains("pn-right")) {
      var full = h.classList.contains("pn-full");
      g.appendChild(l5Tile("layout", full ? "Two pages" : "Full screen", l5Svg(full ? '<rect x="2" y="3" width="10.5" height="16" rx="2.5"/><rect x="15.5" y="3" width="10.5" height="16" rx="2.5"/>' : '<rect x="2" y="3" width="24" height="16" rx="2.5"/>', "0 0 28 22"),
        function () { l5Close(); try { window.parent.slatePaneLayout(PANE); } catch (e) {} }, false));
    }
    sh.appendChild(g);
    var ed = el("button", "l5-edit"); ed.type = "button";
    ed.appendChild(icon("sliders")); ed.appendChild(el("span", null, "Edit bar"));
    ed.setAttribute("aria-label", "Edit bar: pick and order the three pages between Slate and More");
    ed.addEventListener("click", function () { L5.edit = true; l5Sheet(); });
    sh.appendChild(ed);
  }
  // Edit bar: one list, the bar's three on top. Moving a page across the line swaps it with the one there, so the bar
  // always holds three and everything else lands in More by itself.
  function l5Editor(sh) {
    var list = l5List();
    sh.appendChild(el("p", "l5-hint", "Slate is always first and More last. Pick the three pages between them."));
    var box = el("div", "l5-ord");
    list.forEach(function (k, i) {
      if (i === 0) box.appendChild(el("p", "l5-sec", "On the bar"));
      if (i === 3) box.appendChild(el("p", "l5-sec", "In More"));
      var p = l5Name(k), r = el("div", "l5-row" + (i < 3 ? " on" : ""));
      var ic = el("span", "l5-ri"); ic.appendChild(n3Icon(p[2])); r.appendChild(ic); r.appendChild(el("b", null, p[1]));
      [["up", -1, "M6 15l6-6 6 6"], ["down", 1, "M6 9l6 6 6-6"]].forEach(function (m) {
        var b = el("button", "l5-mv"); b.type = "button";
        var j = i + m[1]; b.disabled = j < 0 || j >= list.length;
        b.setAttribute("aria-label", (i === 2 && m[1] > 0) ? "Move " + p[1] + " to More" : (i === 3 && m[1] < 0) ? "Put " + p[1] + " on the bar" : "Move " + p[1] + " " + m[0]);
        b.appendChild(l5Svg('<path d="' + m[2] + '"/>'));
        b.addEventListener("click", function () {
          var o = l5List(), a = o[i]; o[i] = o[j]; o[j] = a; l5SaveList(o); L5.bsig = ""; l5Sheet(); l5Draw();
          var nb = L5.sheet.querySelectorAll(".l5-row")[j]; if (nb) { var f = nb.querySelector(".l5-mv:not(:disabled)" + (m[1] > 0 ? ":last-child" : "")) || nb.querySelector(".l5-mv:not(:disabled)"); if (f) f.focus(); }
        });
        r.appendChild(b);
      });
      box.appendChild(r);
    });
    sh.appendChild(box);
    var cur = l5Tabs().join(","), rs = el("button", "rlink l5-reset", "Back to Explore, All games, Standings"); rs.type = "button";
    rs.hidden = cur === L5_DEF.join(",");
    rs.addEventListener("click", function () { try { localStorage.removeItem("slate-labs-tabs"); localStorage.removeItem("slate-labs-more"); } catch (e) {} L5.bsig = ""; l5Sheet(); l5Draw(); });
    sh.appendChild(rs);
  }

  // ---- the day picker, up top ----
  function l5DayText(box) {
    var d = n3DayOf(), t = todayInHome(), dn = box.querySelector(".l5-dn"), td = box.querySelector(".l5-today"), inp = box.querySelector("input");
    if (dn) { dn.firstChild.textContent = fmtDate(d, { weekday: "short" }); dn.lastChild.textContent = fmtDate(d, { day: "numeric" }); }
    if (td) td.hidden = d === t;
    if (inp && inp.value !== d) inp.value = d;
    var lab = box.querySelector(".l5-dpick"); if (lab) lab.setAttribute("aria-label", "Pick a date. Showing " + fmtDate(d, { weekday: "long" }) + ", " + fmtDate(d, { month: "long", day: "numeric" }));
  }
  function l5Day(pin) {
    var box = el("div", "l5-day" + (pin ? " l5-pin" : "")); box.setAttribute("role", "group"); box.setAttribute("aria-label", "Change day");
    var td = el("button", "l5-today", "Today"); td.type = "button"; td.hidden = true;
    td.addEventListener("click", function () { n3SetDay(todayInHome()); });
    box.appendChild(td);
    var cap = el("div", "l5-dr");
    var p = el("button", "l5-dra"); p.type = "button"; p.setAttribute("aria-label", "Previous day"); p.appendChild(l5Svg('<path d="M15 5l-7 7 7 7"/>'));
    var n = el("button", "l5-dra"); n.type = "button"; n.setAttribute("aria-label", "Next day"); n.appendChild(l5Svg('<path d="M9 5l7 7-7 7"/>'));
    p.addEventListener("click", function () { n3SetDay(shiftDate(n3DayOf(), -1)); });
    n.addEventListener("click", function () { n3SetDay(shiftDate(n3DayOf(), 1)); });
    // the middle (Sat over 19) opens the phone's own date picker, for a day further away
    var mid = el("label", "l5-dpick"), dn = el("span", "l5-dn"); dn.appendChild(el("i")); dn.appendChild(el("b")); mid.appendChild(dn);
    var inp = document.createElement("input"); inp.type = "date"; inp.tabIndex = -1; inp.setAttribute("aria-hidden", "true");
    inp.addEventListener("change", function () { if (inp.value) n3SetDay(inp.value); });
    mid.appendChild(inp);
    cap.appendChild(p); cap.appendChild(mid); cap.appendChild(n); box.appendChild(cap);
    l5DayText(box);
    return box;
  }
  // where the picker goes on each dated page: the right end of the first row under the title
  function l5Put(body, row) {
    if (!body) return;
    var old = body.querySelectorAll(".l5-day:not(.l5-pin)"); Array.prototype.forEach.call(old, function (o) { if (o.parentNode !== row) o.remove(); });
    if (!row) { row = body.querySelector(":scope > .l5-row0"); if (!row) { row = el("div", "lo-row l5-row0"); body.insertBefore(row, body.firstChild); } }
    var d = row.querySelector(":scope > .l5-day");
    if (!d) { d = l5Day(false); row.appendChild(d); } else { l5DayText(d); if (d !== row.lastElementChild) row.appendChild(d); }
    row.classList.add("l5-has");
    l5Watch(d);
  }
  function l5Inline() {
    var v = state.view, on = l5Dated();
    document.documentElement.toggleAttribute("data-l5day", on);
    if (!on) { document.querySelectorAll(".l5-day:not(.l5-pin), .l5-row0").forEach(function (n) { n.remove(); }); l5Watch(null); return; }
    // a picker left on another page (On TV's is in the header's tab row, which other pages use too) goes
    var keep = v === "tv" ? ["substrip", "tv-body"] : [{ lineup: "lineup-body", games: "games-body", moments: "mm-body" }[v]];
    document.querySelectorAll(".l5-day:not(.l5-pin)").forEach(function (n) { if (!keep.some(function (k) { var c = $(k); return c && c.contains(n); })) { if (n.parentNode && n.parentNode.classList) n.parentNode.classList.remove("l5-has"); n.remove(); } });
    if (v === "lineup") {
      var lb = $("lineup-body"), r = lb && lb.querySelector(":scope > .lo-row:not(.l5-row0)");
      if (r) { var r0 = lb.querySelector(":scope > .l5-row0"); if (r0) r0.remove(); }
      else if (lb) {  // nothing on the slate yet (or still loading): a row of its own, under any tour or friends card
        r = lb.querySelector(":scope > .l5-row0");
        if (!r) { r = el("div", "lo-row l5-row0"); var c = lb.firstChild; while (c && c.nodeType === 1 && (c.classList.contains("tour-card") || c.classList.contains("frd-card"))) c = c.nextSibling; lb.insertBefore(r, c || null); }
      }
      l5Put(lb, r);
      var bd = r && r.querySelector(".lo-board > svg"), bdi = document.querySelector("#n3-bd svg");   // Board wears its own picture (four games on a card), as on its glass button
      if (bd && bdi) bd.parentNode.replaceChild(bdi.cloneNode(true), bd);
    } else if (v === "games") {
      // All / Live / Completed needs the whole width, so the day and the two-columns button get the row above it
      var gb = $("games-body"), g0 = gb && gb.querySelector(":scope > .l5-row0"), tb = gb && gb.querySelector(":scope > .ag-top > .ag2-btn");
      if (gb && !g0) { g0 = el("div", "lo-row l5-row0"); gb.insertBefore(g0, gb.firstChild); }
      if (tb) g0.insertBefore(tb, g0.firstChild);
      l5Put(gb, g0);
    }
    else if (v === "tv") { var ss = $("substrip"); l5Put(ss && ss.getClientRects().length ? ss : $("tv-body"), ss && ss.getClientRects().length ? ss : null); }   // the right end of My TVs | Channels
    else if (v === "moments") { var mb = $("mm-body"); l5Put(mb, mb && mb.querySelector(":scope > .mm-when")); }   // the right end of the day's line ("Today, Saturday, Dec 19")
  }
  // scrolled away, the same picker comes down top right (whenever the bar is showing: any scroll up)
  function l5Watch(node) {
    if (L5.io) { L5.io.disconnect(); L5.io = null; }
    L5.seen = true;
    if (node && typeof IntersectionObserver === "function") {
      L5.io = new IntersectionObserver(function (es) { var e = es[es.length - 1]; L5.seen = e.isIntersecting; l5PinDraw(); }, { threshold: 0 });
      L5.io.observe(node);
    }
    l5PinDraw();
  }
  function l5PinDraw() {
    var want = l5Dated() && !L5.seen && !L5.more && !(typeof N3S === "object" && N3S.away);
    if (!L5.pin) { if (!want) return; L5.pin = l5Day(true); L5.pin.id = "l5-pin"; document.body.appendChild(L5.pin); }
    if (want) {
      l5DayText(L5.pin);
      // under the page's top bar when it stays on screen (it does on most pages), else at the top
      var hd = document.querySelector("#pane-r > header.top"), r = hd && hd.getClientRects().length ? hd.getBoundingClientRect() : null;
      var top = r && r.bottom > 0 && r.top > -4 ? Math.round(r.bottom + 6) : 0;
      L5.pin.style.top = top ? top + "px" : "";
    }
    L5.pin.classList.toggle("show", want);
    L5.pin.setAttribute("aria-hidden", want ? "false" : "true");
    if (want) L5.pin.removeAttribute("inert"); else L5.pin.setAttribute("inert", "");
  }

  // ---- drawing ----
  function l5Draw() {
    var h = document.documentElement, on = l5On() && !!N3.el;
    h.toggleAttribute("data-l5", on);
    if (!on) {
      if (L5.bar) L5.bar.hidden = true;
      if (L5.more) { L5.more = false; L5.edit = false; }
      if (L5.sheet) { L5.sheet.hidden = true; L5.scrim.hidden = true; }
      if (h.hasAttribute("data-l5day")) l5Inline();
      l5PinDraw();
      return;
    }
    l5Bar();
    var bar = n3BarOn(); if (!bar) L5.more = false;
    L5.bar.hidden = !bar;
    var lit = L5.more ? "more" : l5Lit();
    Array.prototype.forEach.call(L5.bar.children, function (b) {
      var p = b.getAttribute("data-p");
      if (p === lit) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
      if (p === "more") b.setAttribute("aria-expanded", L5.more ? "true" : "false");
    });
    if (L5.more && !L5.sheet) l5Sheet();
    if (L5.sheet) { L5.sheet.hidden = !L5.more; L5.scrim.hidden = !L5.more; }
    if (L5.more) n3Away(false);
    l5Inline();
    l5PinDraw();
  }
  // each dated page puts the picker back after it draws itself
  ["renderLineup", "renderGames", "renderTV", "renderMoments"].forEach(function (nm) {
    var v = { renderLineup: "lineup", renderGames: "games", renderTV: "tv", renderMoments: "moments" }[nm];
    var f0 = { renderLineup: renderLineup, renderGames: renderGames, renderTV: renderTV, renderMoments: renderMoments }[nm];
    var f = function () { var r = f0.apply(this, arguments); if (state.view === v && (l5On() || document.documentElement.hasAttribute("data-l5day"))) l5Inline(); return r; };
    if (nm === "renderLineup") renderLineup = f; else if (nm === "renderGames") renderGames = f; else if (nm === "renderTV") renderTV = f; else renderMoments = f;
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && L5.more) { e.stopImmediatePropagation(); l5Close(); } }, true);

  // ---- Settings > Look and text size > Slate Labs (the admin account only) ----
  var l5Settings0 = renderSettings;
  renderSettings = function () { l5Settings0(); l5SetRow(); };
  function l5SetRow() {
    var navSeg = $("nav-seg"), card0 = navSeg && navSeg.closest(".setcard"), mine = $("l5-set");
    if (!isAdmin()) { if (mine) { mine.previousSibling && mine.previousSibling.classList && mine.previousSibling.classList.contains("l5-set-h") && mine.previousSibling.remove(); mine.remove(); } return; }
    if (!card0) return;
    var sw;
    if (!mine) {
      var sec = el("div", "sec l5-set-h"); sec.appendChild(el("h2", null, "Slate Labs"));
      mine = el("div", "setcard l5-set"); mine.id = "l5-set";
      var r = el("div", "l5-set-r"), tx = el("div", "l5-set-t");
      tx.appendChild(el("b", null, "New navigation")); tx.appendChild(el("p", "hint", "One bar: Slate, Explore, All games, Standings and More, which you can rearrange. The day picker moves to the top of the page. Only your account sees Slate Labs."));
      sw = el("button", "switch"); sw.type = "button"; sw.id = "l5-sw"; sw.setAttribute("role", "switch"); sw.setAttribute("aria-label", "New navigation"); sw.appendChild(el("span", "knob"));
      sw.addEventListener("click", function () {
        var on = !l5Pref();
        if (on && !n3Can()) { toast("The new navigation needs the newer iPhone app build"); return; }
        try { if (on) { localStorage.setItem("slate-labs-nav", "1"); localStorage.setItem("slate-nav", "three"); } else localStorage.removeItem("slate-labs-nav"); } catch (e) {}
        l5Redraw();
        toast(on ? "New navigation on" : "Back to Three pages");
      });
      r.appendChild(tx); r.appendChild(sw); mine.appendChild(r);
      card0.parentNode.insertBefore(mine, card0.nextSibling); card0.parentNode.insertBefore(sec, mine);
    }
    sw = $("l5-sw"); if (sw) sw.setAttribute("aria-checked", l5Pref() && n3Pref() === "three" ? "true" : "false");
  }
  function l5Redraw() { L5.bsig = ""; L5.more = false; N3.sig = ""; N3.told = null; state.menuOpen = false; nativeApply(); render(); repinDock(); try { if (PANE) window.parent.slatePaneNav && window.parent.slatePaneNav(); } catch (e) {} }
  // the other side of the unfolded Duo (and other tabs) follow the switch and the bar's order
  window.addEventListener("storage", function (e) { if (e && /^slate-labs-/.test(e.key || "")) l5Redraw(); });
