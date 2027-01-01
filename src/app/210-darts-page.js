  // ---------- Explore's World Darts page (4.47.0, DJ, Dec 31: "Build a world darts page for explore and add a recap of the world championship
  // so far that I can prep with before matches tomorrow, include clips where possible as I recap") ----------
  // The recap's words and clips come from worker/darts-recap.js (/api/darts?v=recap); every number beside a name, average and result is read
  // from the same answers as the cards. Opened from the league row (dvLgBar, 204-discover.js) as the "darts" league
  var DREC = { at: 0, d: null };
  function dartsLate() { return todayInHome() > shiftDate(DARTS_DAYS[1], 7); }   // a week after the final it leaves the row; it stays under More
  function dartsClip(v, kind, sub) {
    var b = el("button", "lp-vr dt-clip"), ph = el("span", "lp-vth"), im = document.createElement("img"), m = el("span", "lp-vm"), len = Math.floor(v[2] / 60) + ":" + ("0" + v[2] % 60).slice(-2); b.type = "button";
    im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.src = lpYtThumb(v[0]); im.addEventListener("error", function () { im.remove(); });
    ph.appendChild(im); ph.appendChild(el("i", "lp-play")); ph.appendChild(el("em", null, len)); b.appendChild(ph);
    m.appendChild(el("b", null, v[1])); m.appendChild(el("span", null, sub || (v[2] > 600 ? "Session highlights" : "Clip") + " · PDC")); b.appendChild(m);
    b.setAttribute("aria-label", "Play: " + v[1]); b.addEventListener("click", function (e) { e.stopPropagation(); lpPlay({ v: { v: v[0], ch: "PDC", k: kind || (v[2] > 600 ? "Session highlights" : "Clip") }, t: v[1], lg: "darts" }); });
    return b;
  }
  function dartsClips(box, vs) { var g = el("div", "dt-clips" + (vs.length > 1 ? " two" : "")); vs.forEach(function (v) { g.appendChild(dartsClip(v)); }); box.appendChild(g); }
  function dartsNm(y, sc) { var s = el("span"); if (y.r) s.appendChild(el("i", "rk", String(y.r))); s.appendChild(document.createTextNode(y.o)); if (sc) s.appendChild(el("span", "dt-nb", " " + sc)); return dartsTap(s, y.o); }
  // who a player beat to get here, first round to last, each with their world ranking
  function dartsRoad(p, rd) {
    var r = dartsRun(p.n, rd).reverse(), d = el("div", "dt-rd"), h = el("b", null, p.n), a = dartsMean(r), t = el("p"); dartsTap(h, p.n);
    if (p.r) d.appendChild(el("i", "rk", String(p.r))); d.appendChild(h); d.appendChild(el("span", null, [dartsSets(r) + " in sets", a ? a.toFixed(2) + " average" : ""].filter(Boolean).join(" · ")));
    t.appendChild(document.createTextNode("Beat ")); r.forEach(function (y, i) { t.appendChild(dartsNm(y, y.sc.join("-"))); if (i < r.length - 1) t.appendChild(document.createTextNode(", ")); });
    d.appendChild(t); return r.length ? d : null;
  }
  // a paragraph whose scores never break in two at the end of a line
  function dartsP(t) { var p = el("p"); String(t).split(/(\d+-\d+)/).forEach(function (x, i) { if (i % 2) { var s = el("span", "dt-nb", x); p.appendChild(s); } else if (x) p.appendChild(document.createTextNode(x)); }); return p; }
  function dartsPage(wrap) {
    dartsNeed(DARTS_DAYS[1]); dartsAll(); dartsGet(DREC, "recap", function (d) { DREC.d = d; });
    var today = todayInHome(), R = DREC.d, ms = DARTS.ms, left = ms.filter(function (m) { return dartsKind(m) !== "over"; }), day = left.length ? evDay(left[0].t) : "", xs = day ? evDarts(day) : [];
    var when = day === today ? "today" : day === shiftDate(today, 1) ? "tomorrow" : day ? "on " + fmtDate(day, { weekday: "long" }) : "", fin = ms.filter(function (m) { return m.id === "f1" && m.over && m.sc; })[0];
    var rn = xs.length ? (xs.length > 1 ? DARTS_RD[xs[0].m.rd][1] : DARTS_RD[xs[0].m.rd][0]) : "", on = xs.filter(function (x) { return x.kind === "live"; }).length, nx = xs.filter(function (x) { return x.kind === "upcoming"; })[0];
    var hd = el("div", "dv-lgh"), lo = el("span", "sec-logo dt-lo"), tt = el("div"); lo.appendChild(svgIcon(RL_DARTS, false)); hd.appendChild(lo); tt.appendChild(el("h2", null, "World Darts"));
    tt.appendChild(el("span", null, xs.length ? rn + " " + when + (on ? " · on now" : nx ? " · " + (nx === xs[0] ? "first" : "next") + " at " + timeText(nx.start) : "") : fin && state.showScores ? fin.p[fin.sc[0] > fin.sc[1] ? 0 : 1].n + " is the world champion" : ms.length ? "This year's tournament is over" : "Loading the matches…"));
    if (on) hd.classList.add("lv"); hd.appendChild(tt); wrap.appendChild(hd);
    var jump = el("div", "dv-lgrow end dt-jump"), sec = function (short, t, sub) { dvSec(wrap, t, sub); var h = wrap.lastChild; h.classList.add("dt-to"); var b = el("button", "csp-c dv-lgc"); b.type = "button"; b.appendChild(el("span", null, short)); b.addEventListener("click", function () { h.scrollIntoView({ block: "start", behavior: "smooth" }); }); jump.appendChild(b); };
    wrap.appendChild(jump);
    if (on) { dvSec(wrap, "Live now", ""); xs.filter(function (x) { return x.kind === "live"; }).forEach(function (x) { wrap.appendChild(tglCard(x, "explore")); }); }
    // 1. the story so far
    if (R && R.ch) {
      sec("Recap", "The story so far", "Through " + fmtDate(R.through, { month: "short", day: "numeric" }));
      var lc = dvCard("dt-ch1"); lc.appendChild(dartsP(R.lead)); wrap.appendChild(lc);
      dvGrid(wrap, R.ch.map(function (c) { var k = dvCard("dt-chp"); k.appendChild(el("h4", null, c.h)); k.appendChild(dartsP(c.p)); if (c.v && c.v.length) dartsClips(k, c.v); return k; }));
    } else wrap.appendChild(el("p", "pv-none", DREC.busy || !DREC.at ? "Loading the recap…" : "The recap didn't load. Check the connection and open this page again."));
    // 2. the next day's matches, each with what to watch and how both got here
    if (xs.length) {
      sec("Matches", when === "today" ? "Today's matches" : when === "tomorrow" ? "Tomorrow's matches" : fmtDate(day, { weekday: "long" }) + "'s matches", rn);
      xs.forEach(function (x) {
        if (x.kind !== "live") wrap.appendChild(tglCard(x, "explore"));
        var n = R && R.m && R.m[x.m.id], rs = x.kind === "upcoming" && x.m.p[0].c && x.m.p[1].c ? x.m.p.map(function (p) { return dartsRoad(p, x.m.rd); }).filter(Boolean) : []; if (x.kind !== "upcoming" || !n && !rs.length) return;
        var c = dvCard("dt-prep"); if (n) { c.appendChild(el("h4", null, "What to watch")); c.appendChild(dartsP(n.p)); }
        rs.forEach(function (r) { c.appendChild(r); });
        if (n && n.v) dartsClips(c, [n.v]);
        var b = dvRow(); b.appendChild(dvBtn("Full matchup", "", true, function () { dartsOpen(x); })); c.appendChild(b); wrap.appendChild(c);
      });
    }
    // 3. every session's highlights, four at a time, sideways
    if (R && R.days) {
      sec("Clips", "Session highlights", "From the PDC");
      lpWheel(wrap, "darts", R.days.map(function (d) { return dartsClip([d[0], fmtDate(d[1], { weekday: "short", month: "short", day: "numeric" }), d[3]], "Session highlights", d[2] + " session"); }));
    }
    // 4. the numbers: the last eight side by side
    var q = ms.filter(function (m) { return m.rd === "qf" && m.p[0].c && m.p[1].c; }).reduce(function (a, m) { return a.concat(m.p); }, []).map(function (p) { var r = dartsRun(p.n); return { o: p.n, r: p.r, a: dartsMean(r), s: dartsSets(r) }; }).filter(function (p) { return p.a; }).sort(function (a, b) { return b.a - a.a; });
    if (q.length) {
      dvSec(wrap, "The last eight", "By average"); var k = el("div", "dt-road"), T = plrTable(["Player", "Average", "Sets"], q.map(function (p) { return ["", p.a.toFixed(2), p.s]; })); T.classList.add("dpl-t");
      Array.prototype.forEach.call(T.querySelectorAll("tbody tr"), function (tr, i) { tr.firstChild.textContent = ""; tr.firstChild.appendChild(dartsNm(q[i])); }); k.appendChild(T); wrap.appendChild(k);
    }
    // 5. the bracket
    sec("Bracket", "Bracket", ""); var bk = el("div", "dt-bk"); dartsBracket(bk); wrap.appendChild(bk);
    wrap.appendChild(el("p", "sdg-src", "Average is points per three darts. World rankings from Bzzoiro, with this tournament counted so far."));
  }
