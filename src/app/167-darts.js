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
      var old = JSON.stringify(DARTS.ms); DARTS.busy = false; DARTS.at = Date.now(); if (d && d.ms && (d.live || !DARTS.good)) { DARTS.ms = d.ms; DARTS.good = d.live; }
      if (JSON.stringify(DARTS.ms) !== old) liveRender();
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
    tray.appendChild(el("p", "ev-none", "Scores come from Wikipedia, so they can take a while to show. ESPN doesn't track darts."));
  }
  // your players (DJ, Dec 31: "would like to be able to favorite players and see their matches on my slate"): a starred player's
  // matches come onto the slate with the darts rules off too. In a match's quick look, its two players; in Slate rules, everyone
  // still in the tournament and anyone already starred
  function dartsStars(ps, redraw) {
    var inn = [], out = [], names = [];
    (ps || []).forEach(function (p) { if (p.c) names.push(p.n); });
    if (!ps) {
      dartsNeed(todayInHome());
      DARTS.ms.forEach(function (m) { m.p.forEach(function (p, i) { if (!p.c) return; if (inn.indexOf(p.n) === -1) inn.push(p.n); if (m.over && m.sc[i] < m.sc[1 - i]) out.push(p.n); }); });
      names = inn.filter(function (n) { return out.indexOf(n) === -1; });
      evGolfers().forEach(function (g) { if (g.sp === "darts" && names.indexOf(g.id) === -1) names.push(g.id); });
    }
    var w = el("div", ps ? "ev-dstar" : "lopt rl-opt ev-golfers"), tx = el("div", ps ? null : "rtext"), chips = el("div", "ev-gchips");
    if (ps) tx.appendChild(el("div", "ev-of", "Star a player to see their matches on your slate"));
    else { var tl = el("div", "rtitle"); tl.appendChild(el("b", null, "Your players")); tx.appendChild(tl); tx.appendChild(el("p", null, names.length ? "Star a player and their matches show on your slate, even with the rules above off." : "The players show here while the World Championship is on.")); }
    names.forEach(function (n) {
      var on = evIsFav("darts", n), c = el("button", "csp-c" + (on ? " on" : "")); c.type = "button"; c.appendChild(icon(on ? "star" : "star-o")); c.appendChild(document.createTextNode(n));
      c.setAttribute("aria-pressed", on ? "true" : "false");
      c.addEventListener("click", function (e) {
        e.stopPropagation(); evSetGolfer("darts", n, n, !on); if (redraw) redraw(); render();
        toast(on ? n + " is off your players." : n + " is one of your players. Their matches show on your slate.");
      });
      chips.appendChild(c);
    });
    tx.appendChild(chips); w.appendChild(tx); return w;
  }
