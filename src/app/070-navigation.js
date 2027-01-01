  // ---------- going back, one-handed: a Back button beside the menu in the bottom-right corner, or a sideways swipe ----------
  function paneY() { return isDuo ? $("pane-r").scrollTop : (window.scrollY || 0); }
  // ---- one Back for the whole app (4.41.2, DJ: "Ensure back button works the same at all times going back to the last page") ----
  // state.backTo is the place you left, and its .parent the place before that: the page, its day, the game, team or league
  // it showed, an open quick look, and how far down you were. Opening a page saves it (openSub); Back puts it back (bkPop).
  var bkAt = null, bkHold = null, bkTok = 0, bkWait = 0;
  function bkPlace() {
    var v = state.view;
    if (bkHold && bkHold.day === state.date && bkHold.p.view === v) return bkHold.p;   // Search opened another day to answer: Back goes to the day before it
    var p = { view: isDuo && v === "lineup" ? homeView() : v, y: paneY(), date: state.date, off: state.date !== todayInHome(), open: state.openId, parent: state.backTo };
    if (v === "game") p.id = state.gameId;
    else if (v === "feed") p.id = state.feedId;
    else if (v === "team") p.team = state.team;
    else if (v === "games") p.league = state.league;
    else if (v === "moments") p.mm = { date: mm.date, lg: mm.lg, picked: mm.picked, auto: mm.auto };
    else if (v === "standings") p.lg = [SDG.lg, SDG.tour];
    else if (v === "stats") p.lg = [LS.lg];
    else if (v === "news") p.lg = [dv.tab, dv.lg];
    else if (v === "settings") p.set = [state.setPage || "", setPageY];
    return p;
  }
  function bkKey(p) { return p.view + "|" + (p.view === "team" ? (p.team ? p.team.name + "|" + (p.team.lg || "") : "") : p.id || ""); }
  // run an opener that sets the new game or team before it calls openSub: the place is noted first
  function bkFrom(at, fn, me, args) { var was = bkAt; bkAt = bkAt || at || bkPlace(); try { return fn.apply(me, args); } finally { bkAt = was; } }
  var bkM0 = openMatchup; openMatchup = function () { return bkFrom(null, bkM0, this, arguments); };
  var bkT0 = openTeam; openTeam = function () { return bkFrom(null, bkT0, this, arguments); };
  // open a page that Back returns from (the menu's own pages don't keep a Back)
  function openSub(v) {
    var at = bkAt || bkPlace();
    if (state.view === v) {   // the same kind of page: another game from a game, another team from a team
      if (bkKey(at) === bkKey(bkPlace())) return;
      state.menuOpen = false; render(); if (isDuo) $("pane-r").scrollTop = 0; else window.scrollTo(0, 0); topAgain(v);
    } else setView(v);
    state.backTo = at; renderBack();
    var sec = $("view-" + v); if (sec && !REDUCED) { sec.classList.remove("push-in"); void sec.offsetWidth; sec.classList.add("push-in"); setTimeout(function () { sec.classList.remove("push-in"); }, 320); }
  }
  // back to the last place. Returns false when there is none.
  function bkPop() {
    var p = state.backTo, now = bkKey(bkPlace());
    while (p && (!$("view-" + p.view) || bkKey(p) === now)) p = p.parent;
    if (!p) return false;
    state.backTo = p.parent || null; state.view = p.view; state.menuOpen = false;
    if (p.view === "game") state.gameId = p.id;
    else if (p.view === "team" && p.team) { state.team = p.team; tmLoad(p.team); }
    else if (p.view === "games") state.league = p.league;
    else if (p.mm) { mm.date = p.mm.date; mm.lg = p.mm.lg; mm.picked = p.mm.picked; mm.auto = p.mm.auto; }
    else if (p.view === "standings") { SDG.lg = p.lg[0]; SDG.tour = p.lg[1]; }
    else if (p.view === "stats") LS.lg = p.lg[0];
    else if (p.view === "news") { dv.tab = p.lg[0]; dv.lg = p.lg[1]; nw.y = p.y || 0; }   // Explore: the whole page is laid out, so it can land there
    else if (p.set) { state.setPage = p.set[0]; setPageY = p.set[1]; }
    // the day you were on. "Today" stays today if the day turned over meanwhile
    var day = p.off ? p.date : todayInHome();
    if (day && day !== state.date) { state.date = day; slideDir = ""; if (db) subscribe(); }
    state.openId = p.open || null;
    if (p.view === "feed" && p.id !== state.feedId) bkFeed(p.id, 0);
    render(); repinDock(); renderBack(); bkLand(p.y || 0);
    return true;
  }
  // another game's Live feed: its day's games may still be loading
  function bkFeed(id, n) {
    var g = games().filter(function (x) { return x.id === id; })[0] || rgGame(id);
    if (g) openFeed(g); else if (n < 20) setTimeout(function () { if (state.view === "feed") bkFeed(id, n + 1); }, 300);
  }
  // land where you were. A page still loading is too short at first, so it tries again until it gets there or you touch the screen
  function bkLand(y) {
    var tok = ++bkTok, vt = ++viewTok, v = state.view, t0 = Date.now();
    [0, 60, 160, 320, 600, 1000, 1600, 2400, 3600, 5000].forEach(function (ms) { setTimeout(function () {
      if (tok !== bkTok || vt !== viewTok || state.view !== v || lastTouch > t0) return;
      var cur = paneY(); if (ms > 600 ? cur >= y - 1 : Math.abs(cur - y) <= 1) return;
      if (isDuo) $("pane-r").scrollTop = y; else window.scrollTo(0, y);
    }, ms); });
  }
  // a matchup whose day is still loading waits for it (it used to drop to the slate); a game that's gone goes back a page
  var bkG0 = renderGame;
  renderGame = function () {
    if (state.view === "game" && !isDuo && !/^ev-darts-/.test(state.gameId || "") && !rgGame(state.gameId) && !games().some(function (x) { return x.id === state.gameId; })) {
      if (state.slateStatus === "loading") { if (Date.now() > bkWait) setTimeout(function () { if (state.view === "game") render(); }, 8100); bkWait = Date.now() + 8000; }
      if (Date.now() < bkWait) { var b = $("game-body"); if (b) { b.textContent = ""; b.appendChild(el("div", "notice", "Loading this game…")); } return; }
      if (state.backTo) { setTimeout(function () { if (state.view === "game") bkPop(); }, 0); return; }
    }
    return bkG0.apply(null, arguments);
  };
  // day picker for Player rankings and All games: a vertical pill above Back, by the right thumb (later day on top)
  function renderDockDay() {
    var dn = $("dock-day"); if (!dn) return;
    var v = state.view, on = (v === "games" || v === "moments" || (v === "lineup" && !isDuo)) && !state.menuOpen;  // 3.144.2 (DJ): not News any more, it always shows now  // News too (3.113.14, DJ): back to earlier days' pages, up to today  // the slate too (3.49.0): the same picker under the thumb on every dated page
    var wasOn = !dn.hidden; dn.hidden = !on; if (!on) return;
    // grow in only when it appears (not every refresh, or when the page re-pins the dock while it bounces)
    if (!wasOn && !REDUCED) { dn.classList.remove("dd-in"); void dn.offsetWidth; dn.classList.add("dd-in"); clearTimeout(dn._t); dn._t = setTimeout(function () { dn.classList.remove("dd-in"); }, 300); }
    dn.textContent = "";
    var today = todayInHome(), mmMode = v === "moments", day = mmMode ? (mm.date || today) : state.date;
    var nwMode = v === "news", go = function (iso) { if (mmMode) mmSetDate(iso); else { if (nwMode) { if (iso > today) iso = today; nwx.past = iso < today ? iso : null; nw.opts = false; } slideDir = iso > state.date ? "l" : "r"; setDate(iso); } };
    var lastDay = today, atEnd = (mmMode || nwMode) && day >= lastDay;
    var nxt = el("button", "dd-arrow" + (atEnd ? " dd-end" : "")); nxt.type = "button"; nxt.setAttribute("aria-label", "Next day"); nxt.appendChild(icon("more"));
    nxt.addEventListener("click", function () { if (atEnd) { if (nwMode) toast("News goes up to today"); else if (!mmMode) toast("Rankings go up to today"); return; } go(shiftDate(day, 1)); });
    var lab = el("label", "dd-date");
    var dl = day === today ? "Today" : day === shiftDate(today, -1) ? "Yest." : day === shiftDate(today, 1) ? "Tmrw" : fmtDate(day, { weekday: "short" });
    lab.appendChild(el("b", null, fmtDate(day, { month: "short" }))); lab.appendChild(el("b", "dd-n", fmtDate(day, { day: "numeric" }))); lab.appendChild(el("em", null, dl));
    var inp = document.createElement("input"); inp.type = "date"; inp.className = "dd-input"; if (mmMode || nwMode) inp.max = lastDay; inp.value = day; inp.setAttribute("aria-label", "Pick a day");
    inp.addEventListener("change", function () { if (inp.value) go(inp.value); });
    lab.appendChild(inp);
    var prev = el("button", "dd-arrow dd-prev"); prev.type = "button"; prev.setAttribute("aria-label", "Previous day"); prev.appendChild(icon("more"));
    prev.addEventListener("click", function () { go(shiftDate(day, -1)); });
    dn.appendChild(nxt); dn.appendChild(lab); dn.appendChild(prev);
  }
  function homeView() { return isDuo ? "games" : "lineup"; }  // unfolded, the right side opens on All games
  // Back closes what's open on top first, then goes to the last place (bkPop). With none (a page from the menu) it goes to the
  // home page, on the day you were looking at. Only on the home page itself, on another day, does it mean Today.
  function goBack() {
    if (typeof plrBack === "function" && plrBack()) return true;  // 3.112.2: an open player page closes first
    if (typeof cmpBack === "function" && cmpBack()) return true;  // 4.57.0: then Compare players
    if (typeof findBack === "function" && findBack()) return true;  // 3.119.0: then an open search
    if (state.view === "news" && typeof nwCloseDeep === "function" && nwCloseDeep()) return true;  // a News breakdown: back to the News page
    if (typeof rulesBack === "function" && rulesBack()) return true;  // 3.136.0: Slate rules: the Add sheet, then a rule's page, back to the rules list
    if (typeof setPageBack === "function" && setPageBack()) return true;  // a Settings sub-page: back to the Settings main page
    if (bkPop()) return true;
    var home = homeView(), today = todayInHome(); if (state.view === home && state.date === today) return false;
    if (state.view !== home) setView(home);
    else { slideDir = state.date < today ? "l" : "r"; setDate(today); }
    if (isDuo) { $("pane-r").scrollTop = 0; $("pane-l").scrollTop = 0; } else window.scrollTo(0, 0);
    renderBack(); repinDock(); setTimeout(repinDock, 350);
    return true;
  }
  function renderBack() {
    if (typeof nativeSync === "function") setTimeout(nativeSync, 0);
    var bt = $("dock-back"); if (!bt) return;
    // also shown on another day's slate (after a swipe), as a quick way back to today
    var offDay = state.date && state.date !== todayInHome() && (state.view === "lineup" || isDuo);
    var show = state.view !== homeView() || offDay;
    bt.hidden = !show; renderDockDay(); renderDockSort();
    // on another day's slate the arrow points toward today: right from a past day, left from a future one
    bt.classList.toggle("fwd", !!(offDay && (state.view === "lineup" || state.view === homeView()) && state.date < todayInHome())); var dk = document.querySelector("nav.dock"); if (dk) dk.classList.toggle("menu-open", !!state.menuOpen);
    if (show) { var td = !state.backTo && (state.view === homeView() || (isDuo && state.view === "lineup")); $("dock-back-t").textContent = td ? "Today" : "Back"; bt.setAttribute("aria-label", td ? "Back to today" : "Back"); }
    document.documentElement.toggleAttribute("data-offday", state.date !== todayInHome());   // shell.html: coming back to the app doesn't reload it onto today
  }
  // Time | League for the slate, where the day picker sits on other pages
  function renderDockSort() {
    var ds = $("dock-sort"); if (!ds) return;
    var on = false;  // Time | League lives at the top of the slate now
    ds.hidden = !on; if (!on) return; ds.textContent = "";
    [["time", "Time"], ["league", "League"]].forEach(function (o) {
      var b0 = el("button", "ds-b", o[1]); b0.type = "button"; b0.setAttribute("aria-pressed", (state.slateSort || "time") === o[0] ? "true" : "false");
      b0.addEventListener("click", function () { if ((state.slateSort || "time") === o[0]) return; state.slateSort = o[0]; state.slOrderEdit = false; saveSettings(); keepScroll(renderLineup); renderDockSort(); });
      ds.appendChild(b0);
    });
  }
  // league order: a small icon beside League in the sort switch
  function slOrdBtn(cls) {
    var b = el("button", cls); b.type = "button"; b.setAttribute("aria-label", "Change league order"); b.setAttribute("aria-pressed", state.slOrderEdit ? "true" : "false");
    b.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/></svg><span>Reorder</span>';
    b.addEventListener("click", function () {
      if (state.slateSort !== "league") { state.slateSort = "league"; state.slOrderEdit = false; saveSettings(); }  // order is a League-view thing: switch to it
      state.slOrderEdit = !state.slOrderEdit; keepScroll(renderLineup); renderDockSort(); if (state.slOrderEdit) { if (isDuo) $("pane-l").scrollTop = 0; else window.scrollTo(0, 0); } });
    return b;
  }
  // after the final: a recap (written once, frozen an hour after the game ends) takes the quick read's place
  function recapOf(pv) { return pv && pv.recap && pv.recap.text ? pv.recap : null; }
  function recapShown(g) { return state.showScores || !!(state.recapOpen || {})[g.id]; }
  function recapGate(g) {
    var w = el("div", "pv-gate");
    w.appendChild(el("span", null, "Final. The recap has the score, and scores are hidden."));
    var b = el("button", "pv-get", "Show recap"); b.type = "button";
    b.addEventListener("click", function (e) { e.stopPropagation(); state.recapOpen = state.recapOpen || {}; state.recapOpen[g.id] = true; keepScroll(render); });
    w.appendChild(b); return w;
  }
  // the moment a game ends: a recap straight from the box score, until Claude's written one arrives
  function quickRecap(g) {
    if (!window.SLATE_SELF || status(g).kind !== "over") return null;
    var sc = scoreOf(g); if (!sc || sc.state !== "post") return null;
    var b = boxFor(g); if (!b || b.state !== "post") { bxNeed(g); }
    var a = Number(sc.a), h = Number(sc.h), an = short(g, "away"), hn = short(g, "home");
    var text = a === h ? "Final: " + (homeFirst(g) ? hn + " " + h + ", " + an + " " + a : an + " " + a + ", " + hn + " " + h) + " (tied)."
      : "Final: " + (a > h ? an + " " + a + ", " + hn + " " + h : hn + " " + h + ", " + an + " " + a) + ".";
    if (sc.detail && /OT|SO|\/\d|extra/i.test(sc.detail)) text = text.replace(/\.$/, " (" + sc.detail.replace(/^Final\/?/i, "") + ").").replace(" ().", ".");
    var stars = [];
    if (b && b.state === "post") {
      var sport = BX_SPORT[g.league] || "", win = a > h ? "away" : h > a ? "home" : "";
      b.teams.forEach(function (t) {
        var best = null;
        function ci(grp, l) { for (var i = 0; i < grp.cols.length; i++) if (String(grp.cols[i]).toUpperCase() === l) return i; return -1; }
        function n(r, i) { var v = i < 0 ? "" : String(r.s[i] || ""); return parseFloat(v) || 0; }
        function v(r, i) { return i < 0 ? "" : String(r.s[i] || ""); }
        t.groups.forEach(function (grp, gi) {
          (grp.rows || []).forEach(function (r) {
            if (r.dnp != null || !r.s || !r.s.length) return;
            var sc2 = 0, line = "";
            if (sport === "bball") {
              var P = ci(grp, "PTS"), R = ci(grp, "REB"), A = ci(grp, "AST"); if (P < 0) return;
              sc2 = n(r, P) + 0.5 * n(r, R) + 0.7 * n(r, A); line = v(r, P) + " pts" + (R >= 0 ? ", " + v(r, R) + " reb" : "") + (A >= 0 ? ", " + v(r, A) + " ast" : "");
            } else if (sport === "hockey") {
              var G = ci(grp, "G"), A2 = ci(grp, "A"), SV = ci(grp, "SV");
              if (G >= 0) { sc2 = n(r, G) * 2 + n(r, A2); if (!sc2) return; line = v(r, G) + " G, " + (A2 >= 0 ? v(r, A2) : "0") + " A"; }
              else if (SV >= 0) { sc2 = n(r, SV) / 12; line = v(r, SV) + " saves"; }
            } else if (sport === "football") {
              var Y = ci(grp, "YDS"), TD = ci(grp, "TD"), k = String(grp.k || "").toLowerCase(); if (Y < 0) return;
              var kind = k.indexOf("pass") === 0 ? "pass" : k.indexOf("rush") === 0 ? "rush" : k.indexOf("rec") === 0 ? "rec" : ""; if (!kind) return;
              sc2 = n(r, Y) / (kind === "pass" ? 2.5 : 1) + n(r, TD) * 20; line = v(r, Y) + " " + kind + " yds" + (n(r, TD) ? ", " + v(r, TD) + (kind === "pass" ? " TD" : " " + kind + " TD") : "");
            } else if (sport === "baseball") {
              var H = ci(grp, "H"), RBI = ci(grp, "RBI"), HR = ci(grp, "HR"), IP = ci(grp, "IP"), ER = ci(grp, "ER"), K = ci(grp, "K");
              if (IP >= 0) { sc2 = n(r, IP) * 1.2 + n(r, K) * 0.5 - n(r, ER); line = v(r, IP) + " IP, " + v(r, ER) + " ER, " + v(r, K) + " K"; }
              else if (RBI >= 0) { sc2 = n(r, H) + n(r, RBI) * 1.5 + n(r, HR) * 2; if (!sc2) return; line = v(r, H) + " H" + (n(r, HR) ? ", " + v(r, HR) + " HR" : "") + (n(r, RBI) ? ", " + v(r, RBI) + " RBI" : ""); }
            } else if (sport === "soccer") {
              var G3 = ci(grp, "G"), A3 = ci(grp, "A"); sc2 = n(r, G3) * 2 + n(r, A3); if (!sc2) return;
              line = (n(r, G3) ? v(r, G3) + (n(r, G3) > 1 ? " goals" : " goal") : "") + (n(r, A3) ? (n(r, G3) ? ", " : "") + v(r, A3) + (n(r, A3) > 1 ? " assists" : " assist") : "");
            }
            if (line && (!best || sc2 > best.sc)) best = { sc: sc2, name: r.n, team: t.abbr, line: line, win: t.side === win };
          });
        });
        if (best) stars.push(best);
      });
      stars.sort(function (x, y) { return (y.win ? 1 : 0) - (x.win ? 1 : 0) || y.sc - x.sc; });
    }
    return { text: text, stars: stars, quick: true };
  }
  // a quick read as a paragraph or as bullet points (Claude's own bullets when it wrote them, otherwise one per sentence);
  // the style is picked only in Settings > Slate and games > Quick reads (state.pvStyle)
  // quick reads and Claude's write-ups always show in full (no "More" link)
  function readNode(text, bullets, cls, plain) {
    if (state.pvStyle !== "bullets" || plain || !text) return el("p", cls, text || "");
    var items = Array.isArray(bullets) && bullets.length ? bullets
      : String(text).replace(/\b(St|Jr|Sr|Mr|Dr|No|vs|Mt|Ft|Ave|U\.S)\./g, "$1\u0001").replace(/([a-z0-9%)][.!?])\s+(?=[A-Z"\u201c])/g, "$1\n")
          .split("\n").map(function (x) { return x.replace(/\u0001/g, ".").trim(); }).filter(Boolean);
    if (items.length < 2) return el("p", cls, text);
    var ul = el("ul", cls + " pv-bul"); items.forEach(function (t) { ul.appendChild(el("li", null, t)); }); return ul;
  }

  // The day picker and Back step out of the way while you scroll down, and come back when you scroll up, reach the
  // bottom or change pages (3.49.0). The menu button stays. Works for the page and for the open Duo's right pane.
  (function () {
    var root = document.documentElement, lastY = 0, lastView = null;
    function away(on) { root.classList.toggle("dock-away", !!on); }
    function onScroll(y, max) {
      if (state.view !== lastView) { lastView = state.view; lastY = y; away(false); return; }
      if (state.menuOpen || y < 60 || y >= max - 24) away(false);
      else if (y > lastY + 8) away(true);
      else if (y < lastY - 8) away(false);
      else return;
      lastY = y;
    }
    window.addEventListener("scroll", function () { if (!isDuo) onScroll(window.scrollY || 0, document.documentElement.scrollHeight - window.innerHeight); }, { passive: true });
    var pr = $("pane-r"); if (pr) pr.addEventListener("scroll", function () { if (isDuo) onScroll(pr.scrollTop, pr.scrollHeight - pr.clientHeight); }, { passive: true });
    document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("#menu-fab")) away(false); }, true);
  })();
