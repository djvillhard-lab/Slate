  // ---------- darts: the PDC World Championship (4.29.0, DJ, Dec 31: "I want to add it to slate") ----------
  // ESPN has no darts, so worker/darts.js answers with the order of play and the results on Wikipedia's page. A match is drawn as
  // a TGL match is (tglCard, 166-golf-leagues.js): two players, their sets, and a quick look with each set's legs and the bracket.
  var DARTS_DAYS = ["2026-12-28", "2027-01-03"], DARTS = { at: 0, busy: false, ms: [] }, dartsT = null;
  var DARTS_RD = { r3: ["Third round", "Third round"], r4: ["Fourth round", "Fourth round"], qf: ["Quarter-final", "Quarter-finals"], sf: ["Semi-final", "Semi-finals"], f: ["Final", "Final"] };
  var DARTS_INK = { eng: "#C8102E", sco: "#005EB8", nir: "#00843D", ned: "#E8590C", ger: "#3A3A3A", hkg: "#C2185B" };
  // live = past its start with no final result, once the match before it is over (only a session's first start is a set time).
  // After 5 hours with no result it's called done, with no score shown
  function dartsKind(m) {
    var t = Date.parse(m.t), now = Date.now(), b = m.after && DARTS.ms.filter(function (x) { return x.id === m.after; })[0];
    if (m.over || now > t + 5 * 3600000) return "over";
    if (m.sc) return "live";
    return now >= t && (!b || dartsKind(b) === "over") ? "live" : "upcoming";
  }
  function dartsOn() { return DARTS.ms.some(function (m) { return dartsKind(m) === "live"; }); }
  // read on the tournament's days only: every minute while a match is on, else every 15; the timer stops with the page in the background
  function dartsNeed(day) {
    if (day < DARTS_DAYS[0] || day > DARTS_DAYS[1] || DARTS.busy || Date.now() - DARTS.at < (dartsOn() || !DARTS.ms.length ? 55000 : 900000)) return;
    DARTS.busy = true;
    fetch("/api/darts").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) {
      var old = JSON.stringify(DARTS.ms); DARTS.busy = false; DARTS.at = Date.now(); if (d && d.ms && (d.live || !DARTS.good)) { DARTS.ms = d.ms; DARTS.good = d.live; DARTS.sat = d.scoresAt || ""; if (d.field) DARTS.field = d.field; }
      if (JSON.stringify(DARTS.ms) !== old) { liveRender(); if (SDG.lg === "darts") sdgRedraw(); }
      clearTimeout(dartsT); if (dartsOn()) dartsT = setTimeout(function () { if (!document.hidden) dartsNeed(todayInHome()); }, 60000);
    });
  }
  function dartsLast(n) { return / or |^Winner/.test(n) ? n : n.split(" ").slice(1).join(" ").replace(/^Lok /, ""); }
  function evDarts(day) {
    return DARTS.ms.filter(function (m) { return evDay(m.t) === day; }).map(function (m) {
      var sides = m.p.map(function (p, i) {
        var o = m.p[1 - i], c = DARTS_INK[p.c] || "#5B6470"; if (i && p.c === o.c) c = "#1D3C8F";
        return { id: p.n, name: p.n, short: p.n, abbr: p.c ? dartsLast(p.n).replace(/^van /, "").slice(0, 3).toUpperCase() : "?", color: c, alt: "#FFFFFF",
          logo: p.c ? "https://a.espncdn.com/i/teamlogos/countries/500/" + p.c + ".png" : "", score: m.sc ? String(m.sc[i]) : "", win: m.over && m.sc[i] > m.sc[1 - i], rec: "", seed: p.s };
      });
      return { id: "ev-darts-" + m.id, sport: "darts", match: true, tour: "PDC", name: m.p[0].n + " vs " + m.p[1].n, kind: dartsKind(m), detail: "", start: m.t, startsToday: true, nets: ["ESPN+"], link: "",
        rows: [], sides: sides, post: /^(qf|sf|f)$/.test(m.rd), m: m, find: "world darts championship " + DARTS_RD[m.rd][0] };
    });
  }
  // its line: both averages once the page has them, else the round's length and, for a later match, what it follows
  function dartsLine(x, scored) {
    if (scored && x.kind === "live" && x.m.legs) return [[null, "Set " + (x.m.sc[0] + x.m.sc[1] + 1) + ", legs " + x.m.legs.join("-") + (DARTS.sat ? ", as of " + timeText(DARTS.sat) : "")]];  // 4.35.0
    var m = x.m, n = function (i) { return dartsLast(m.p[i].n); }, b = x.kind === "upcoming" && m.after && DARTS.ms.filter(function (z) { return z.id === m.after; })[0];
    if (scored && m.avg) return [[null, "3-dart average: " + n(0) + " " + m.avg[0].toFixed(2) + ", " + n(1) + " " + m.avg[1].toFixed(2)]];
    if (x.kind === "over" && !m.sc) return [[null, "The result isn't in yet"]];
    return [[null, "First to " + m.need + " sets" + (b ? ". Starts after " + (b.p[0].c && b.p[1].c ? b.p.map(function (p) { return dartsLast(p.n); }).join(" vs ") : "the first match") : "")]];
  }
  // the quick look: each set's legs, then the bracket (from the quarter-finals) or the round's other matches
  function dartsBody(tray, x, scored) {
    var m = x.m;
    if (scored && m.sets) {
      tray.appendChild(el("div", "ev-of", "Legs won in each set"));
      var t = el("div", "tgl-h"); t.style.setProperty("--n", String(m.sets.length)); t.setAttribute("role", "table");
      var line = function (first, get, hd) { var l = el("div", "tgl-r" + (hd ? " hd" : "")); l.setAttribute("role", "row"); l.appendChild(el("b", null, first)); m.sets.forEach(function (s, i) { var v = get(s, i); l.appendChild(el("span", v[1] ? "on" : null, String(v[0]))); }); t.appendChild(l); };
      line("Set", function (s, i) { return [i + 1]; }, true);
      x.sides.forEach(function (sd, k) { line(sd.abbr, function (s) { return [s[k], s[k] > s[1 - k]]; }); });
      tray.appendChild(t);
    }
    if (m.p.some(function (p) { return p.c; })) tray.appendChild(dartsStars(m.p));
    (x.post ? ["qf", "sf", "f"] : [m.rd]).forEach(function (rd) {
      tray.appendChild(el("div", "ev-of", DARTS_RD[rd][1]));
      DARTS.ms.filter(function (z) { return z.rd === rd; }).forEach(function (z) {
        var l = el("div", "tgl-p"), on = state.showScores && z.sc;
        l.appendChild(el("span", null, dartsLast(z.p[0].n))); l.appendChild(el("b", null, on ? z.sc[0] + "-" + z.sc[1] : "vs")); l.appendChild(el("span", null, dartsLast(z.p[1].n))); tray.appendChild(l);
      });
    });
    tray.appendChild(el("p", "ev-none", "Live scores come from Bzzoiro and update every few minutes. Averages and past results come from Wikipedia."));
  }
  // your players (DJ, Dec 31: "would like to be able to favorite players and see their matches on my slate"): a starred player's
  // matches come onto the slate with the darts rules off too. In a match's quick look, its two players; in Slate rules, everyone
  // still in the tournament and your stars, then More players (4.34.0, "add more players to favorite"): the world's top 32 and everyone else who played
  var DARTS_MORE = false, DARTS_Q = "";
  function dartsIn() { var o = []; DARTS.ms.forEach(function (m) { if (dartsKind(m) !== "over") m.p.forEach(function (p) { if (p.c && o.indexOf(p.n) === -1) o.push(p.n); }); }); return o; }
  function dartsStar(n) {
    var on = !evIsFav("darts", n); evSetGolfer("darts", n, n, on);
    toast(!on ? n + " is off your players." : n + " is one of your players. " + (DARTS.ms.length && dartsIn().indexOf(n) === -1 ? "They have no matches left at this World Championship, so nothing shows until they play in the next one." : "Their matches show on your slate."));
  }
  function dartsChips(names, redraw) {
    var chips = el("div", "ev-gchips");
    names.forEach(function (n) {
      var on = evIsFav("darts", n), c = el("button", "csp-c" + (on ? " on" : "")); c.type = "button"; c.appendChild(icon(on ? "star" : "star-o")); c.appendChild(document.createTextNode(n));
      c.setAttribute("aria-pressed", on ? "true" : "false");
      c.addEventListener("click", function (e) { e.stopPropagation(); dartsStar(n); if (redraw) redraw(); render(); });
      chips.appendChild(c);
    });
    return chips;
  }
  function dartsStars(ps, redraw) {
    var w = el("div", ps ? "ev-dstar" : "lopt rl-opt ev-golfers"), tx = el("div", ps ? null : "rtext");
    w.appendChild(tx);
    if (ps) { tx.appendChild(el("div", "ev-of", "Star a player to see their matches on your slate")); tx.appendChild(dartsChips(ps.filter(function (p) { return p.c; }).map(function (p) { return p.n; }))); return w; }
    dartsNeed(todayInHome());
    var inn = dartsIn(), names = inn.slice(), mine = evGolfers().filter(function (g) { return g.sp === "darts"; }).map(function (g) { return g.id; });
    var add = function (list, n) { if (inn.indexOf(n) === -1 && list.indexOf(n) === -1) list.push(n); };
    if (!DARTS_MORE) mine.forEach(function (n) { add(names, n); });
    var tl = el("div", "rtitle"); tl.appendChild(el("b", null, "Your players")); tx.appendChild(tl);
    tx.appendChild(el("p", null, "Star a player and their World Championship matches show on your slate, even with the rules above off."));
    tx.appendChild(dartsChips(names, redraw));
    var mb = el("button", "outline quiet dt-more", DARTS_MORE ? "Fewer players" : "More players"); mb.type = "button"; mb.setAttribute("aria-expanded", DARTS_MORE ? "true" : "false");
    mb.addEventListener("click", function () { DARTS_MORE = !DARTS_MORE; DARTS_Q = ""; redraw(); }); tx.appendChild(mb);
    if (!DARTS_MORE) return w;
    dartsRkNeed();
    var top = [], rest = [];
    ((DARTS_RK.d || {}).rows || []).forEach(function (r) { add(top, r.n); });
    (DARTS.field || []).concat(mine).forEach(function (n) { if (top.indexOf(n) === -1) add(rest, n); });
    rest.sort(function (a, b) { return a.localeCompare(b); });
    tx.appendChild(el("p", "dt-hint", inn.length ? "These players have no matches left this year. Star one now and they show when they play in the next World Championship." : "Star one now and they show when they play in the next World Championship."));
    var q = el("input", "gp-in"), groups = [], none = el("p", "dt-hint", "No player by that name."); q.type = "search"; q.id = "dt-q"; q.placeholder = "Find a player"; q.setAttribute("aria-label", "Find a player"); q.value = DARTS_Q; tx.appendChild(q);
    [["World's top 32", top], ["Also played this year", rest]].forEach(function (g) {
      if (!g[1].length) return;
      var d = el("div"); d.appendChild(el("div", "ev-of", g[0])); d.appendChild(dartsChips(g[1], redraw)); tx.appendChild(d); groups.push(d);
    });
    if (!groups.length) none.textContent = DARTS_RK.busy ? "Loading the players…" : "The players didn't load. Check the connection and open this again.";
    tx.appendChild(none);
    var fold = function (s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };
    var filter = function () {
      var any = false, f = fold(DARTS_Q.trim());
      groups.forEach(function (d) { var hit = false; Array.prototype.forEach.call(d.querySelectorAll(".csp-c"), function (c) { c.hidden = fold(c.textContent).indexOf(f) === -1; if (!c.hidden) hit = true; }); d.hidden = !hit; any = any || hit; });
      none.hidden = any;
    };
    q.addEventListener("input", function () { DARTS_Q = q.value; filter(); }); filter();
    return w;
  }

  // ---- Standings > Darts (4.30.0, DJ, Dec 31: "Pull in world darts (PDC) to standings page"): the bracket and the world rankings ----
  // the bracket from the last 16, top to bottom as the PDC draws it (match ids in worker/darts.js)
  var DARTS_DRAW = [["b6", "b5", "c5", "c2", "c3", "c4", "c1", "c6"], ["q4", "q3", "q2", "q1"], ["s2", "s1"], ["f1"]], DARTS_V = "bracket", DARTS_RK = { at: 0, busy: false, d: null }, dartsX = 0;
  function dartsLink() {
    var b = el("button", "qa-cap", "Bracket"); b.type = "button"; b.setAttribute("aria-label", "World Championship bracket and rankings");
    b.addEventListener("click", function (e) { e.stopPropagation(); DARTS_V = "bracket"; openStandings("darts"); }); return b;
  }
  function dartsStd(body) {
    body.appendChild(el("h2", "std-h", "PDC darts"));
    var sg = el("div", "seg segw2");
    [["bracket", "Bracket"], ["rank", "Rankings"]].forEach(function (o) {
      var b = el("button", null, o[1]); b.type = "button"; b.setAttribute("aria-pressed", o[0] === DARTS_V ? "true" : "false");
      b.addEventListener("click", function () { DARTS_V = o[0]; sdgRedraw(); }); sg.appendChild(b);
    });
    body.appendChild(sg);
    if (DARTS_V === "rank") dartsRanks(body); else dartsBracket(body);
  }
  function dartsBracket(body) {
    dartsNeed(DARTS_DAYS[1]);
    body.appendChild(el("p", "std-sub", "World Championship, through " + fmtDate(DARTS_DAYS[1], { month: "short", day: "numeric" })));
    if (!DARTS.ms.length) { body.appendChild(el("p", "notice", DARTS.at && !DARTS.busy ? "The bracket didn't load. Check the connection and open it again." : "Loading the bracket…")); return; }
    var by = {}; DARTS.ms.forEach(function (m) { by[m.id] = m; });
    var sc = el("div", "cfp-sc"), g = el("div", "cfp-g dt-g");
    ["Last 16", "Quarter-finals", "Semi-finals", "Final"].forEach(function (t) { g.appendChild(el("span", null, t)); });
    var box = function (m, n) {
      var k = dartsKind(m), sn = state.showScores && m.sc, both = m.p[0].c && m.p[1].c, c = el("div", "cfp-m" + (both ? "" : " tbd"));
      m.p.forEach(function (p, i) {
        var r = el("div", "cfp-t" + (p.c ? "" : " tbd") + (sn && m.over && m.sc[i] < m.sc[1 - i] ? " out" : "") + (p.c && evIsFav("darts", p.n) ? " mine" : ""));
        r.appendChild(el("small", null, p.s ? String(p.s) : "")); r.appendChild(el("span", "n", p.c ? dartsLast(p.n) : "Winner"));
        if (sn) r.appendChild(el("span", "s", String(m.sc[i]))); c.appendChild(r);
      });
      if (k === "live") c.appendChild(el("i", "lv"));
      var w = el("div"), d = evDay(m.t); w.appendChild(c); w.style.gridRow = "span " + n;
      w.appendChild(el("div", "cfp-w", k === "live" ? "Live" : k === "over" ? "Final" : fmtDate(d, { weekday: "short" }) + " " + timeText(m.t))); g.appendChild(w);
    };
    DARTS_DRAW[0].forEach(function (id, i) { DARTS_DRAW.forEach(function (col, r) { var n = 1 << r; if (i % n === 0) box(by[col[i / n]], n); }); });
    sc.appendChild(g); body.appendChild(sc);
    sc.scrollLeft = dartsX; sc.addEventListener("scroll", function () { dartsX = sc.scrollLeft; }, { passive: true });
    body.appendChild(el("p", "sdg-src", "Results from Wikipedia. The number by a name is the seed. Your players are lit. Later matches in a session start when the one before ends, so their times are estimates."));
  }
  function dartsRkNeed() {
    var c = DARTS_RK;
    if (!c.busy && Date.now() - c.at > (c.d ? 1800000 : 60000)) {
      c.busy = true;
      fetch("/api/darts?v=rank").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) { c.busy = false; c.at = Date.now(); if (d && (d.rows || []).length) c.d = d; if (SDG.lg === "darts") sdgRedraw(); if (DARTS_MORE) liveRender(); });
    }
  }
  function dartsRanks(body) {
    var c = DARTS_RK; dartsRkNeed();
    if (!c.d) { body.appendChild(el("p", "notice", c.busy ? "Loading the rankings…" : "The rankings didn't load. Check the connection and open it again.")); return; }
    var p = c.d.asOf.split(" "); body.appendChild(el("p", "std-sub", "PDC Order of Merit" + (p.length === 3 ? ", as of " + p[1].slice(0, 3) + " " + p[0] + ", " + p[2] : "")));
    var bx = el("div", "sdg-grp"); bx.appendChild(glfRow("hd dt-rk", ["", "", "Move", "Money", ""]));
    c.d.rows.forEach(function (r) {
      var nm = el("span", "ev-nm"); if (r.c) { var im = el("img", "ev-flag"); im.src = "https://a.espncdn.com/combiner/i?img=/i/teamlogos/countries/500/" + r.c + ".png&w=48&h=48"; im.alt = ""; im.loading = "lazy"; nm.appendChild(im); }
      nm.appendChild(el("span", "ev-pn", r.n));
      var fav = evIsFav("darts", r.n), st = el("button", "ev-star" + (fav ? " on" : "")); st.type = "button"; st.appendChild(icon(fav ? "star" : "star-o")); st.setAttribute("aria-pressed", fav ? "true" : "false"); st.setAttribute("aria-label", "Star " + r.n);
      st.addEventListener("click", function (e) { e.stopPropagation(); dartsStar(r.n); sdgRedraw(); render(); });  // 4.34.0
      var mv = el("span", r.m > 0 ? "up" : r.m < 0 ? "dn" : null, r.m > 0 ? "▲" + r.m : r.m < 0 ? "▼" + -r.m : "–"); mv.setAttribute("aria-label", r.m ? (r.m > 0 ? "up " : "down ") + Math.abs(r.m) : "no change");
      bx.appendChild(glfRow((fav ? "on " : "") + "dt-rk", [el("b", null, String(r.r)), nm, mv, el("b", null, r.e), st]));
    });
    body.appendChild(bx);
    body.appendChild(el("p", "sdg-src", "From Wikipedia. Players are ranked by prize money won over the last two years. Star a player to see their World Championship matches on your slate."));
  }
