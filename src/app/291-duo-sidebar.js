  // ---- Slate Labs: the iPhone Duo's own sidebar (DJ, Dec 22, 2026: "B: pages and day arrows") ----
  // A private experiment for the admin account only. With the switch on (Settings > Look and text size > Slate Labs >
  // Duo sidebar), the iPhone app draws Slate's buttons in Apple's bars, which iOS puts in the Duo's side column when the
  // phone is folded or open sideways, and the page sits beside the column instead of running under it.
  // ONE MENU: SD_TABS and SD_MORE below are the only list of pages. The page sends the app what to show (names, symbols,
  // the day, Back) as one message, { t: "side", ... }, and the app draws exactly that, so a new page or button here needs
  // no iPhone build. A tap comes back as SlateApp.side("<action>").
  // Who decides: the page asks (sdWant), the app answers with SlateApp.setSidebar(true/false), because only the app knows
  // whether iOS has a side column right now (open and upright it has none). Only when the app says true does the page put
  // its own bottom bar, day arrows, Board, Back, Search and Settings away. An older app build never answers, so nothing
  // changes there. On the open Duo with two pages, the sidebar works the page touched last (pnAct in 288-panes.js; a thin line marks it).
  // Notes: docs/pages/navigation.md ("Slate Labs: Duo sidebar").
  var SD = { on: false, last: "" };
  // [page, name, Apple's symbol]; "slate.axe" is Slate's own hammer, drawn by the app
  var SD_TABS = [["news", "Explore", "safari"], ["lineup", "Slate", "slate.axe"], ["games", "All games", "list.bullet.rectangle"]];
  var SD_MORE = [["standings", "Standings", "list.number"], ["stats", "Stats", "chart.bar"], ["moments", "Box Office", "ticket"], ["tv", "On TV", "tv"], ["teams", "Teams", "tshirt"]];
  function sdCan() { var n = n3HostNative(); return !!(n && n.sidebar); }   // this iPhone app build can draw it
  function sdPref() { try { return localStorage.getItem("slate-labs-side") === "1"; } catch (e) { return false; } }
  function sdForced() { var n = n3HostNative(); return !!(n && n.sidebar === "test"); }   // the simulator check (a debug build only)
  function sdWant() { return sdCan() && n3Pref() === "three" && deviceMode() === "duo" && ((isAdmin() && sdPref()) || sdForced()); }
  function sdItem(p) { return { id: p[0], title: p[1], icon: p[2] }; }
  function sdLeft() { return document.documentElement.classList.contains("pn-left"); }

  // what the sidebar shows for this copy of the page
  function sdLocal() {
    var v = state.view, bar = n3BarOn(), bk = $("dock-back"), tools = [], menu = [], day = null, h = document.documentElement;
    var tab = SD_TABS.some(function (p) { return p[0] === v; }), more = SD_MORE.some(function (p) { return p[0] === v; });
    if (bar && n3Dated()) {
      var d = n3DayOf(), t = todayInHome();
      day = { iso: d, top: fmtDate(d, { weekday: "short" }), num: fmtDate(d, { day: "numeric" }), label: fmtDate(d, { weekday: "long" }) + ", " + fmtDate(d, { month: "long", day: "numeric" }), today: d === t };
    }
    if (v === "feed") { var fc = h.classList.contains("fd-cmp"); tools.push({ id: "focus", title: fc ? "Full Live feed" : "Focus view", icon: fc ? "arrow.up.left.and.arrow.down.right" : "arrow.down.right.and.arrow.up.left" }); }
    tools.push({ id: "search", title: "Search", icon: "magnifyingglass" });
    if (PANE && (h.classList.contains("pn-right") || h.classList.contains("pn-left"))) { var full = h.classList.contains("pn-full"); tools.push({ id: "layout", title: full ? "Two pages" : "Full screen", icon: full ? "rectangle.split.2x1" : "rectangle" }); }
    if (v === "lineup" && bar) {
      if (typeof boardCtl === "function" && boardCtl() && state.date === todayInHome()) menu.push({ id: "board", title: boardIsOn() ? "Board: on" : "Board", icon: "rectangle.grid.2x2" });
      if (!sideFolded()) {   // folded, the page is a regular iPhone's and has these itself
      if (sdRowBtn("suggest")) menu.push({ id: "suggest", title: "Suggestions", icon: "sparkles" });
      if (sdRowBtn("friends")) menu.push({ id: "friends", title: "Friends", icon: "person.2" });
      if (sdRowBtn("snow")) menu.push({ id: "snow", title: SNOW ? "Falling snow: on" : "Falling snow", icon: "snowflake" });
      if (sdRowBtn("fireworks")) menu.push({ id: "fireworks", title: "Set off fireworks", icon: "sparkle" });
      if (sdRowBtn("view")) menu.push({ id: "view", title: "View", icon: "slider.horizontal.3" });
      }
    }
    menu.push({ id: "settings", title: "Settings", icon: "gearshape" });
    menu.push({ id: "off", title: "Back to the current buttons", icon: "arrow.uturn.backward" });
    return { sel: tab ? v : more ? "more" : "", cur: v, back: !bar && !!bk && !bk.hidden ? "Back" : "", day: day, tools: tools, menu: menu };
  }
  // the slate's own row of buttons stays in the page (out of sight), so its menus open exactly as they do everywhere else
  function sdRowBtn(k) { var q = { suggest: ".ssg-btn:not(.frd-btn):not(.snow-btn):not(.fw-btn)", friends: ".frd-btn", snow: ".snow-btn", fireworks: ".fw-btn", view: ".sl-sort" }[k]; return q ? document.querySelector("#lineup-body > .lo-row " + q) : null; }

  // the page around the panes speaks for the right page (the one the bar works)
  function sdSync() {
    if (PANE) { try { window.parent.slateSideSync(); } catch (e) {} return; }
    if (!sdCan()) return;
    var m = { t: "side", on: false };
    if (sdWant()) {
      var s = null;
      if (panesOn()) { var w = pnWin(pnAct()); try { s = w && w.SlateApp.sideState ? JSON.parse(w.SlateApp.sideState()) : null; } catch (e) {} if (!s) return; }   // the page is still loading: keep what the sidebar shows
      else s = sdLocal();
      m = Object.assign({ t: "side", on: true, tabs: SD_TABS.map(sdItem), more: SD_MORE.map(sdItem) }, s);
    }
    var k = JSON.stringify(m); if (k === SD.last) return; SD.last = k; nativePost(m);
  }
  window.slateSideSync = sdSync;
  window.slateSideOn = function () { return SD.on; };
  window.SlateApp.sideState = function () { return JSON.stringify(sdLocal()); };

  // the app says whether its sidebar is up
  function sdSet(on) {
    var h = document.documentElement; on = !!on;
    if (on === SD.on && h.hasAttribute("data-side") === on) return;
    SD.on = on; h.toggleAttribute("data-side", on);
    // nothing of iOS's lies over the page now, so every allowance for its clock and camera goes (286-duo-clock.js)
    if (!PANE && NATIVE) { h.classList.toggle("own-clk", !on); h.classList.toggle("page-clk", !on && !!NATIVE.pageClock); }
    if (window.slateOpenDuo) window.slateOpenDuo();
    if (on) vhClose();
    L5.bsig = ""; N3.sig = ""; applyLook(); render(); repinDock();
  }
  window.SlateApp.setSidebar = function (on) {
    sdSet(on);
    if (!PANE && panesOn()) { ["a", "b"].forEach(function (id) { var w = pnWin(id); try { if (w && w.SlateApp.setSidebar) w.SlateApp.setSidebar(on); } catch (e) {} }); pnMark(); }
    sdSync();
  };
  if (PANE) { try { if (window.parent.slateSideOn && window.parent.slateSideOn()) sdSet(true); } catch (e) {} }

  // ---- a tap in the sidebar ----
  function sdDo(a) {
    var m = /^(tab|more|day|tool|menu|back):?([\w-]*)$/.exec(String(a || "")); if (!m) return;
    var k = m[1], x = m[2], b;
    if (k !== "menu" && typeof slMenuClose === "function") slMenuClose();
    if (k === "back") { $("dock-back").click(); }
    else if (k === "tab" || k === "more") {
      if (!SD_TABS.concat(SD_MORE).some(function (p) { return p[0] === x; })) return;
      if (state.view === x) window.scrollTo({ top: 0, behavior: "smooth" }); else n3Go(x);   // a tap on the page you're on goes back to its top
    }
    else if (k === "day") {
      if (!n3Dated()) return;
      if (x === "prev" || x === "next") n3SetDay(shiftDate(n3DayOf(), x === "next" ? 1 : -1));
      else if (x === "today") n3SetDay(todayInHome());
      else if (/^\d{4}-\d{2}-\d{2}$/.test(x)) n3SetDay(x);
    }
    else if (x === "search") openFind();
    else if (x === "focus") { b = $("fdc-btn"); if (b) b.click(); }
    else if (x === "layout") { try { window.parent.slatePaneLayout(PANE); } catch (e) {} }
    else if (x === "board") openBoard();
    else if (x === "settings") { if (state.view !== "settings" || state.setPage) { openSub("settings"); showCost(); } }
    else if (x === "off") sdPick(false);
    else { b = sdRowBtn(x); if (b) b.click(); }
    sdSync();
  }
  window.SlateApp.side = function (a) {
    var w = !PANE && panesOn() ? pnWin(pnAct()) : null;
    if (w && w.SlateApp.side) w.SlateApp.side(a); else sdDo(a);
  };

  // ---- the page keeps the sidebar up to date ----
  var sdNative0 = nativeSync;
  nativeSync = function () { sdNative0(); sdSync(); };
  var sdDraw0 = n3Draw;
  n3Draw = function () { sdDraw0(); sdSync(); };
  new MutationObserver(sdSync).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });   // Focus view and one or two pages are classes
  // with the sidebar up, the other Labs bar and the page's own placing of the View button stand aside
  var sdL50 = l5On;
  l5On = function () { return !SD.on && sdL50(); };
  var sdHint0 = vhSeen;
  vhSeen = function () { return (SD.on && !sideFolded()) || sdHint0(); };   // the "New designs" bubble points at the View button, which is in the sidebar's menu now
  var sdPlace0 = slSortPlace;
  slSortPlace = function () {
    if (!SD.on || sdLeft() || sideFolded()) return sdPlace0();
    var body = $("lineup-body"), row = body && body.querySelector(".sl-sort-row"); if (row) { row.classList.remove("ride"); row.style.removeProperty("--sl-ride"); }
    if (body) body.style.setProperty("--sl-pr", "0px");
  };

  // ---- Settings > Look and text size > Slate Labs ----
  function sdPick(on) {
    try { if (on) { localStorage.setItem("slate-labs-side", "1"); localStorage.setItem("slate-nav", "three"); } else localStorage.removeItem("slate-labs-side"); } catch (e) {}
    N3.sig = ""; N3.told = null; render(); sdSync();
    toast(on ? "Duo sidebar on" : "Back to the current buttons");
  }
  var sdSettings0 = renderSettings;
  renderSettings = function () { sdSettings0(); sdRow(); };
  function sdRow() {
    var box = $("l5-set"), r = $("sd-row"); if (!box) return;   // only the admin account has the Slate Labs card
    if (!r) {
      r = el("div", "l5-set-r sd-row"); r.id = "sd-row";
      var tx = el("div", "l5-set-t"); tx.appendChild(el("b", null, "Duo sidebar")); tx.appendChild(el("p", "hint")); r.appendChild(tx);
      var b = el("button", "switch"); b.type = "button"; b.id = "sd-sw"; b.setAttribute("role", "switch"); b.setAttribute("aria-label", "Duo sidebar"); b.appendChild(el("span", "knob"));
      b.addEventListener("click", function () { if (!sdCan()) { toast("The Duo sidebar needs the newer iPhone app build"); return; } sdPick(!sdPref()); });
      r.appendChild(b); box.appendChild(r);
    }
    r.querySelector(".hint").textContent = sdCan()
      ? "Folded, or open sideways: Slate's buttons move into iOS's sidebar and pages sit beside it. Turn this off here, or from the sidebar's ••• menu, to go back to the current buttons."
      : "Slate's buttons in iOS's own sidebar on the iPhone Duo. Needs the next iPhone app build.";
    var sw = $("sd-sw"); sw.setAttribute("aria-checked", sdCan() && sdPref() ? "true" : "false");
  }
  window.addEventListener("storage", function (e) { if (e && e.key === "slate-labs-side") { sdSync(); if (state.view === "settings") sdRow(); } });
  sdSync();
