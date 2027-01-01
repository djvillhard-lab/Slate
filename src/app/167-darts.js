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
      if (JSON.stringify(DARTS.ms) !== old) { liveRender(); if (SDG.lg === "darts") sdgRedraw(); dartsPlDraw(true); }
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
  // ---- its one-liners (4.37.0, DJ, Dec 31: "Can you create real one liners for PDC matches?"): a line for each player, like every other card ----
  // before: titles, a first quarter-final, a seed they knocked out, sets lost, their best average (p.f and p.t from worker/darts.js).
  // live: the legs, then what the score means. over: how it was won and both averages. Every one is counted from the results, never written by hand
  var DARTS_NUM = ["no", "one", "two", "three", "four", "five", "six", "seven"];
  function dartsNum(n) { return DARTS_NUM[n] || String(n); }
  function dartsPast(m, i) {
    var p = m.p[i], f = p.f || {}, o = [], t = p.t, rd = { qf: "quarter-final", sf: "semi-final", f: "final" }[m.rd];
    if (f.solo) o.push("The only unseeded player left");
    if (t && t.w) o.push((t.w.length > 1 && t.w[t.w.length - 1] - t.w[0] === t.w.length - 1 && t.now - t.w[t.w.length - 1] === 1 ? "Won the last " + dartsNum(t.w.length) + " world titles" : "World champion in " + t.w.join(" and ")));
    else if (t && rd) o.push(t.was && m.rd === "qf" ? "Also reached the quarter-finals in " + t.was : "First Worlds " + rd);
    if (f.up && f.up[0] <= 16) o.push("Beat No. " + f.up[0] + " seed " + dartsLast(f.up[1]));
    if (f.av && f.top) o.push(f.av[0].toFixed(2) + " average vs " + dartsLast(f.av[1]) + ", the best by anyone left");
    if (f.n > 2 && f.l <= 1) o.push((f.l ? "Lost one set" : "Hasn't lost a set") + " in " + dartsNum(f.n) + " matches");
    if (f.av && !f.top) o.push((f.av[0] >= 100 ? "" : "Best average so far: ") + f.av[0].toFixed(2) + (f.av[0] >= 100 ? " average" : "") + " vs " + dartsLast(f.av[1]));
    return o;
  }
  function dartsRows(x, n) { return x.sides.map(function (s, i) { return [s, dartsPast(x.m, i).slice(0, n).join(" · ")]; }).filter(function (r) { return r[1]; }); }
  function dartsWon(m, w) {
    var l = 1 - w, sc = m.sc, sets = m.sets, t = m.p[w].t, o = "", a = 0, b = 0, down = null, run = 0;
    if (sets) {
      sets.forEach(function (s) { if (s[w] > s[l]) { a++; run++; } else { b++; run = 0; } if (b - a > 0 && (!down || b - a >= down[0] - down[1])) down = [b, a]; });
      var last = sets[sets.length - 1];
      if (down && down[0] - down[1] > 1) o = "Came from " + down.join("-") + " down";
      else if (sc[l] === m.need - 1) o = "Won the deciding set " + last[w] + "-" + last[l];
      else if (sc[l] && run > 2) o = "Won the last " + dartsNum(run) + " sets";
    } else if (sc[l] === m.need - 1) o = "Won the deciding set";
    if (!o && !sc[l]) o = "Won every set";
    if (m.rd === "f") { var k = t && t.w ? t.w.length + 1 : 1; return (k === 1 ? "World champion for the first time" : "World champion for the " + (["", "", "second", "third", "fourth"][k] || k + "th") + " time") + (o ? " · " + o : ""); }
    if (t && !t.w && (m.rd === "qf" || m.rd === "sf")) return "Into a first Worlds " + (m.rd === "qf" ? "semi-final" : "final") + (o ? " · " + o : "");
    return o || { qf: "Into the semi-finals", sf: "Into the final" }[m.rd] || "";
  }
  function dartsLine(x, scored) {
    var m = x.m, n = function (i) { return dartsLast(m.p[i].n); }, both = m.p[0].c && m.p[1].c, rows;
    if (scored && x.kind === "live") {
      var top = m.legs ? [[null, "Set " + (m.sc[0] + m.sc[1] + 1) + ", legs " + m.legs.join("-") + (DARTS.sat ? ", as of " + timeText(DARTS.sat) : "")]] : [], k = m.need - 1, to = m.rd === "f" ? "the title" : m.rd === "sf" ? "the final" : m.rd === "qf" ? "the semi-finals" : "the next round", say = "";
      if (m.sc[0] === k && m.sc[1] === k) say = "This set decides it";
      else if (m.sc[0] === k || m.sc[1] === k) say = n(m.sc[0] === k ? 0 : 1) + " is one set from " + to;
      else [0, 1].forEach(function (i) { var f = m.p[i].f; if (!say && f && f.n > 2 && f.l < 3 && m.sc[1 - i] > f.l) say = n(i) + " has dropped " + dartsNum(m.sc[1 - i]) + " sets, after losing " + (f.l ? "only " + dartsNum(f.l) : "none") + " in the first " + dartsNum(f.n) + " matches"; });
      return top.concat(say ? [[null, say]] : dartsRows(x, 1));
    }
    if (x.kind === "over") {
      if (!m.sc) return [[null, "The result isn't in yet"]];
      if (scored) {
        var w = m.sc[0] > m.sc[1] ? 0 : 1, av = m.avg, won = dartsWon(m, w);
        rows = x.sides.map(function (s, i) {
          var a = av ? av[i].toFixed(2) + " average" + (i !== w && av[i] > av[w] ? ", higher than " + n(w) + "'s" : "") : "";
          return [s, [i === w ? won : m.rd !== "f" && (m.p[i].t || {}).w ? "The " + m.p[i].t.w.slice(-1)[0] + " world champion is out" : "", a].filter(Boolean).join(" · ")];
        }).filter(function (r) { return r[1]; });
        if (rows.length) return rows;
      }
    }
    rows = both ? dartsRows(x, 2) : [];
    return rows.length ? rows : [[null, dartsPlan(m)]];
  }
  // the match's length and, for a later match, what it follows: in the quick look, and on a card whose players aren't known yet
  function dartsPlan(m) {
    var b = m.after && DARTS.ms.filter(function (z) { return z.id === m.after; })[0];
    return "First to " + m.need + " sets" + (b && !b.over ? ". Starts after " + (b.p[0].c && b.p[1].c ? b.p.map(function (p) { return dartsLast(p.n); }).join(" vs ") : "the first match") : "");
  }
  // the quick look: each set's legs, then the bracket (from the quarter-finals) or the round's other matches
  function dartsBody(tray, x, scored) {
    var m = x.m;
    if (x.kind !== "over") tray.appendChild(el("p", "ev-none", dartsPlan(m) + "."));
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
        var nm = function (p) { var s = el("span", null, dartsLast(p.n)); return p.c ? dartsTap(s, p.n) : s; }; l.appendChild(nm(z.p[0])); l.appendChild(el("b", null, on ? z.sc[0] + "-" + z.sc[1] : "vs")); l.appendChild(nm(z.p[1])); tray.appendChild(l);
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

  // ---- a player's page (4.36.0, DJ, Dec 31: "Allow selecting players names and seeing their player page, anywhere where the player is listed") ----
  // the same sheet every sport's player page uses (134-player.js): ranking, next match, this year's matches, then Wikipedia's facts
  var DPL = { cur: null, by: {}, all: { at: 0, ms: [] } };
  function dartsTap(node, n) {
    node.classList.add("plr-tap"); node.setAttribute("role", "button"); node.tabIndex = 0; node.setAttribute("aria-label", n + ", player page");
    var go = function (e) { e.stopPropagation(); e.preventDefault(); dartsPlayer(n); };
    node.addEventListener("click", go); node.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") go(e); });
    return node;
  }
  function dartsPlayer(n) {
    PLR.cur = null; DPL.cur = n;
    var get = function (c, q, set) {
      if (c.busy || Date.now() - c.at < (c.ok ? 600000 : 30000)) return; c.busy = true;
      fetch("/api/darts?v=" + q).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) { c.busy = false; c.at = Date.now(); if (d && !d.why) { c.ok = true; set(d); } dartsPlDraw(true); });
    };
    var c = DPL.by[n] = DPL.by[n] || { at: 0, d: null };
    get(c, "player&n=" + encodeURIComponent(n), function (d) { c.d = d; }); get(DPL.all, "all", function (d) { DPL.all.ms = d.ms || []; });
    dartsNeed(todayInHome()); dartsRkNeed(); dartsPlDraw(); plrSheet().classList.add("open");
  }
  function dartsPlDraw(late) {
    var n = DPL.cur, bd = plrSheet(); if (!n || PLR.cur || late && !bd.classList.contains("open")) return;
    var c = DPL.by[n], d = c.d || {}, rk = ((DARTS_RK.d || {}).rows || []).filter(function (r) { return r.n === n; })[0], mine = DARTS.ms.filter(function (m) { return m.p.some(function (p) { return p.n === n; }); }), cc = rk ? rk.c : "";
    mine.forEach(function (m) { m.p.forEach(function (p) { if (p.n === n) cc = p.c; }); });
    var sh = el("div", "sheet plr-sheet"), bar = el("div", "plr-bar"), xb = el("button", "plr-x"); xb.type = "button"; xb.setAttribute("aria-label", "Close"); xb.appendChild(svgIcon("M6 6l12 12M18 6L6 18", false)); xb.addEventListener("click", plrClose); bar.appendChild(xb);
    var on = evIsFav("darts", n), fb = el("button", "plr-fol"); fb.type = "button"; fb.setAttribute("aria-pressed", on ? "true" : "false"); fb.appendChild(icon(on ? "star" : "star-o")); fb.appendChild(document.createTextNode(on ? "Your player" : "Star"));
    fb.addEventListener("click", function () { dartsStar(n); render(); dartsPlDraw(); }); bar.appendChild(fb); sh.appendChild(bar);
    var head = el("div", "plr-head"), face = el("div", "plr-face dpl-face"), hm = el("div"), h = el("h3", null, n); h.id = "plr-title";
    if (cc) { var im = el("img"); im.alt = ""; im.src = "https://a.espncdn.com/i/teamlogos/countries/500/" + cc + ".png"; face.appendChild(im); } else face.appendChild(svgIcon(RL_DARTS, false));
    hm.appendChild(h); if (d.nick) hm.appendChild(el("p", "plr-sub", "\u201c" + d.nick + "\u201d"));
    if (rk) hm.appendChild(el("p", "plr-bio", "No. " + rk.r + " in the world, " + rk.e + " over two years")); head.appendChild(face); head.appendChild(hm); sh.appendChild(head);
    // this year's World Championship: Slate's own list (with live scores) from the third round, the page's for the rounds before
    var rows = [], next = null, has = {};
    mine.forEach(function (m) {
      var k = m.p[0].n === n ? 0 : 1, o = m.p[1 - k], kd = dartsKind(m); has[o.n] = 1;
      if (kd === "upcoming") { if (!next) next = [m, o]; return; }
      rows.unshift({ rd: DARTS_RD[m.rd][0], o: o.n, ok: !!o.c, sc: m.sc ? [m.sc[k], m.sc[1 - k]] : null, live: kd === "live", avg: m.avg ? m.avg[k] : 0 });
    });
    DPL.all.ms.slice().sort(function (a, b) { return b.no - a.no; }).forEach(function (m) {
      var k = m.p.indexOf(n); if (k === -1 || has[m.p[1 - k]]) return;
      rows.push({ rd: !m.no ? "" : m.no <= 64 ? "First round" : m.no <= 96 ? "Second round" : m.no <= 112 ? "Third round" : m.no <= 120 ? "Fourth round" : "", o: m.p[1 - k], ok: true, sc: [m.sc[k], m.sc[1 - k]], avg: m.avg ? m.avg[k] : 0 });
    });
    if (next) { var nx = el("p", "plr-next"), os = el("span", null, next[1].n); nx.appendChild(el("b", null, "Next")); nx.appendChild(document.createTextNode(plrWhen(next[0].t) + ", " + DARTS_RD[next[0].rd][0].toLowerCase() + " vs ")); if (next[1].c) dartsTap(os, next[1].n); nx.appendChild(os); sh.appendChild(nx); }
    if (rows.length) {
      sh.appendChild(el("h4", "plr-h", "This World Championship"));
      var T = plrTable(["Match", "Sets", "Average"], rows.map(function (r) { var s = state.showScores && r.sc; return ["", s ? (r.live ? "Live " : r.sc[0] > r.sc[1] ? "W " : "L ") + r.sc.join("-") : r.live ? "Live" : "", s && r.avg ? r.avg.toFixed(2) : ""]; })), trs = T.querySelectorAll("tbody tr");
      T.classList.add("dpl-t"); rows.forEach(function (r, i) { var td = trs[i].firstChild, o = el("span", null, "vs " + r.o); td.textContent = ""; if (r.ok) dartsTap(o, r.o); td.appendChild(o); if (r.rd) td.appendChild(el("small", null, r.rd)); });
      sh.appendChild(T);
    } else if (DPL.all.busy) sh.appendChild(el("p", "plr-msg", "Loading this year's matches…"));
    else if (DPL.all.ok) sh.appendChild(el("p", "plr-msg", "No matches at this year's World Championship."));
    var list = function (t, fs) { if (!fs.length) return; sh.appendChild(el("h4", "plr-h", t)); var dl = el("dl", "dpl-f"); fs.forEach(function (f) { dl.appendChild(el("dt", null, f[0])); dl.appendChild(el("dd", null, f[1])); }); sh.appendChild(dl); };
    list("About", [["Born", d.born], ["Home town", d.home], ["Playing since", d.since], ["Throws", d.hand], ["Darts", d.darts], ["Walk-on music", d.music]].filter(function (f) { return f[1]; }));
    list("Best at the big events", d.best || []);
    if (c.busy && !c.d) sh.appendChild(el("p", "plr-msg", "Loading the profile…"));
    else if (!c.d) sh.appendChild(el("p", "plr-msg", "The profile didn't load. Close this and open it again in a minute."));
    else if (d.none) sh.appendChild(el("p", "plr-msg", "Wikipedia has no profile for this player."));
    if (d.page) { var src = el("p", "sdg-src", "Profile from "), a = el("a", null, "Wikipedia"); a.href = "https://en.wikipedia.org/wiki/" + encodeURIComponent(d.page.replace(/ /g, "_")); a.target = "_blank"; a.rel = "noopener"; src.appendChild(a); src.appendChild(document.createTextNode(". The average is points scored per three darts.")); sh.appendChild(src); }
    var top = (bd.firstChild || {}).scrollTop || 0; bd.textContent = ""; bd.appendChild(sh); if (late) sh.scrollTop = top;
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
        if (sn) r.appendChild(el("span", "s", String(m.sc[i]))); if (p.c) dartsTap(r, p.n); c.appendChild(r);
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
      fetch("/api/darts?v=rank").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) { c.busy = false; c.at = Date.now(); if (d && (d.rows || []).length) c.d = d; if (SDG.lg === "darts") sdgRedraw(); if (DARTS_MORE) liveRender(); dartsPlDraw(true); });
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
      dartsTap(nm, r.n);
      var mv = el("span", r.m > 0 ? "up" : r.m < 0 ? "dn" : null, r.m > 0 ? "▲" + r.m : r.m < 0 ? "▼" + -r.m : "–"); mv.setAttribute("aria-label", r.m ? (r.m > 0 ? "up " : "down ") + Math.abs(r.m) : "no change");
      bx.appendChild(glfRow((fav ? "on " : "") + "dt-rk", [el("b", null, String(r.r)), nm, mv, el("b", null, r.e), st]));
    });
    body.appendChild(bx);
    body.appendChild(el("p", "sdg-src", "From Wikipedia. Players are ranked by prize money won over the last two years. Star a player to see their World Championship matches on your slate."));
  }
