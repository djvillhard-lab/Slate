  // ---------- Explore's darts page (4.48.0, DJ, Dec 31: "Build a world darts page for explore and add a recap of the world championship
  // so far that I can prep with before matches tomorrow, include clips where possible as I recap") ----------
  // 4.51.0 (DJ): the World Championship is a headed section, so another event can sit beside it later; the recap is a timeline, a day at a time; no jump buttons (4.51.1, DJ);
  // a world ranking in running text goes in parentheses after the name, "Stephen Bunting (15)".
  // The recap's words and videos come from worker/darts-recap.js (/api/darts?v=recap); every ranking, average and result is read
  // from the same answers as the cards. Opened from the league row (dvLgBar, 204-discover.js) as the "darts" league
  var DREC = { at: 0, d: null, open: {} };
  function dartsLate() { return todayInHome() > shiftDate(DARTS_DAYS[1], 7); }   // a week after the final it leaves the row; it stays under More
  function dartsClip(v) {
    var b = el("button", "lp-vr dt-clip"), ph = el("span", "lp-vth"), im = document.createElement("img"), m = el("span", "lp-vm"), k = v[2] > 600 ? "Match highlights" : "Clip"; b.type = "button";
    im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.src = lpYtThumb(v[0]); im.addEventListener("error", function () { im.remove(); });
    ph.appendChild(im); ph.appendChild(el("i", "lp-play")); ph.appendChild(el("em", null, Math.floor(v[2] / 60) + ":" + ("0" + v[2] % 60).slice(-2))); b.appendChild(ph);
    m.appendChild(el("b", null, v[1])); m.appendChild(el("span", null, v[3] || k)); b.appendChild(m);
    b.setAttribute("aria-label", "Play: " + v[1]); b.addEventListener("click", function (e) { e.stopPropagation(); lpPlay({ v: { v: v[0], ch: "PDC", k: v[3] || k }, t: v[1], lg: "darts" }); });
    return b;
  }
  function dartsClips(box, vs) { vs = vs.filter(function (v) { return Array.isArray(v) && v[2] > 0; }); if (!vs.length) return; var g = el("div", "dt-clips" + (vs.length > 1 ? " two" : "")); vs.forEach(function (v) { g.appendChild(dartsClip(v)); }); box.appendChild(g); }
  // a name with its world ranking, tapped for the player's page; sc = a score after it
  function dartsNm(y, sc) { var s = el("span", null, y.o + (y.r ? " (" + y.r + ")" : "")); if (sc) s.appendChild(el("span", "dt-nb", " " + sc)); return dartsTap(s, y.o); }
  // text from the recap: [Name] becomes the name with its ranking, and a score never breaks in two at the end of a line
  function dartsP(t, rk) {
    var p = el("p"); String(t).split(/(\[[^\]]+\]|\d+-\d+)/).forEach(function (x, i) { var n = x.slice(1, -1); if (x) p.appendChild(!(i % 2) ? document.createTextNode(x) : x[0] === "[" ? dartsNm({ o: n, r: rk[n] }) : el("span", "dt-nb", x)); });
    return p;
  }
  // who a player beat to get here, first round to last
  function dartsRoad(p, rd) {
    var r = dartsRun(p.n, rd).reverse(), d = el("div", "dt-rd"), h = el("b"), a = dartsMean(r), t = el("p");
    h.appendChild(dartsNm({ o: p.n, r: p.r })); d.appendChild(h); d.appendChild(el("span", null, [dartsSets(r) + " in sets", a ? a.toFixed(2) + " average" : ""].filter(Boolean).join(" · ")));
    t.appendChild(document.createTextNode("Beat ")); r.forEach(function (y, i) { t.appendChild(dartsNm(y, y.sc.join("-"))); if (i < r.length - 1) t.appendChild(document.createTextNode(", ")); });
    d.appendChild(t); return r.length ? d : null;
  }
  // one day of the timeline: what mattered, a clip for a real moment, each session's highlights, and every result behind a tap
  function dartsDay(k, d, rk) {
    var on = !!DREC.open[d.d + "r"], ms = DPL.all.ms.filter(function (m) { return m.no >= d.no[0] && m.no <= d.no[1]; }).sort(function (a, b) { return a.no - b.no; });
    k.appendChild(dartsP(d.p, rk));
    dartsClips(k, d.c || []); dartsClips(k, d.s.map(function (s) { return [s[0], s[1] + " matches", s[2], "Match highlights"]; }));
    if (ms.length) {
      var b = el("button", "dt-res", on ? "Hide results" : "All " + ms.length + " results"); b.type = "button"; b.setAttribute("aria-expanded", on ? "true" : "false"); b.addEventListener("click", function () { DREC.open[d.d + "r"] = !on; keepScroll(renderNews); }); k.appendChild(b);
      if (on) ms.forEach(function (m) { var w = m.sc[0] > m.sc[1] ? 0 : 1, l = el("p", "dt-rl"); [w, 1 - w].forEach(function (i, j) { if (j) { l.appendChild(el("b", "dt-nb", " " + m.sc[w] + "-" + m.sc[i] + " ")); } l.appendChild(dartsNm({ o: m.p[i], r: m.r && m.r[i] })); }); k.appendChild(l); });
    }
  }
  // 4.52.4 (DJ: "Darts recap page is too long. Need some collapsible sections"): a row that opens in place. Folded, its second line says what's
  // inside; note = small text on the right. What someone opened or closed stays that way; first = open until they touch it
  function dartsFold(box, key, title, line, note, first, fill) {
    var st = DREC.open, on = st[key] === undefined ? first : st[key], b = el("button", "dt-fo"), t = el("span", "dt-ft"), bd = el("div", "dt-fb"), set = function () { b.setAttribute("aria-expanded", on ? "true" : "false"); bd.hidden = !on; if (on && !bd.firstChild) fill(bd); };
    b.type = "button"; t.appendChild(el("b", null, title)); if (line) t.appendChild(el("span", null, line)); b.appendChild(t); if (note) b.appendChild(el("em", null, note)); b.appendChild(el("i", "dv-chev"));
    b.addEventListener("click", function () { on = !on; st[key] = on; set(); }); set(); box.appendChild(b); box.appendChild(bd);
  }
  function dartsPage(wrap) {
    dartsNeed(DARTS_DAYS[1]); dartsAll(); dartsGet(DREC, "recap&b=" + SLATE_VERSION, function (d) { if (d.parts) DREC.d = d; });   // the version in the address: a phone that kept the last release's recap read its videos a letter at a time (4.51.1)
    var today = todayInHome(), R = DREC.d, ms = DARTS.ms, rk = {}, left = ms.filter(function (m) { return dartsKind(m) !== "over"; }), day = left.length ? evDay(left[0].t) : "", xs = day ? evDarts(day) : [];
    DPL.all.ms.forEach(function (m) { if (m.r) m.p.forEach(function (n, i) { rk[n] = m.r[i]; }); });
    var when = day === today ? "today" : day === shiftDate(today, 1) ? "tomorrow" : day ? "on " + fmtDate(day, { weekday: "long" }) : "", fin = ms.filter(function (m) { return m.id === "f1" && m.over && m.sc; })[0];
    var rn = xs.length ? DARTS_RD[xs[0].m.rd][xs.length > 1 ? 1 : 0] : "", on = xs.filter(function (x) { return x.kind === "live"; }).length, nx = xs.filter(function (x) { return x.kind === "upcoming"; })[0];
    var hd = el("div", "dv-lgh"), lo = el("span", "sec-logo dt-lo"); lo.appendChild(svgIcon(RL_DARTS, false)); hd.appendChild(lo); hd.appendChild(el("h2", null, "Darts")); wrap.appendChild(hd);
    // the World Championship's own header
    var wc = dvCard("dt-wc"); wc.appendChild(el("h3", null, "World Championship"));
    wc.appendChild(el("p", null, xs.length ? rn + " " + when + (on ? ", on now" : nx ? ", " + (nx === xs[0] ? "first" : "next") + " at " + timeText(nx.start) : "") : fin && state.showScores ? fin.p[fin.sc[0] > fin.sc[1] ? 0 : 1].n + " is the world champion" : ms.length ? "This year's tournament is over" : "Loading the matches…"));
    wc.appendChild(el("span", null, "PDC · Dec 11 to " + fmtDate(DARTS_DAYS[1], { month: "short", day: "numeric" }) + " · Alexandra Palace, London")); wc.appendChild(el("span", null, "A number after a name is the world ranking, like Luke Littler (1).")); wrap.appendChild(wc);
    // 1. the next day's matches, each with what to watch and how both got here
    if (xs.length) {
      dvSec(wrap, when === "today" ? "Today's matches" : when === "tomorrow" ? "Tomorrow's matches" : fmtDate(day, { weekday: "long" }) + "'s matches", rn);
      xs.forEach(function (x) {
        wrap.appendChild(tglCard(x, "explore"));
        var n = R && R.m && R.m[x.m.id], rs = x.kind === "upcoming" && x.m.p[0].c && x.m.p[1].c ? x.m.p.map(function (p) { return dartsRoad(p, x.m.rd); }).filter(Boolean) : []; if (x.kind !== "upcoming" || !n && !rs.length) return;
        var c = dvCard("dt-prep"); dartsFold(c, x.id, "What to watch", n && n.h, "", x === nx, function (bd) {
          if (n) bd.appendChild(dartsP(n.p, rk)); rs.forEach(function (r) { bd.appendChild(r); }); if (n && n.v) dartsClips(bd, n.v);
          var b = dvRow(); b.appendChild(dvBtn("Full matchup", "", true, function () { dartsOpen(x); })); bd.appendChild(b);
        }); wrap.appendChild(c);
      });
    }
    // 2. the last eight side by side
    var q = ms.filter(function (m) { return m.rd === "qf" && m.p[0].c && m.p[1].c; }).reduce(function (a, m) { return a.concat(m.p); }, []).map(function (p) { var r = dartsRun(p.n); return { o: p.n, r: p.r, a: dartsMean(r), s: dartsSets(r) }; }).filter(function (p) { return p.a; }).sort(function (a, b) { return b.a - a.a; });
    if (q.length) {
      var c8 = dvCard("dt-day"); dartsFold(c8, "q8", "The last eight compared", "Best average: " + q[0].o + ", " + q[0].a.toFixed(2), "", false, function (bd) {
        var T = plrTable(["Player", "Average", "Sets"], q.map(function (p) { return ["", p.a.toFixed(2), p.s]; })); T.classList.add("dpl-t");
        Array.prototype.forEach.call(T.querySelectorAll("tbody tr"), function (tr, i) { tr.firstChild.textContent = ""; tr.firstChild.appendChild(dartsNm(q[i])); }); bd.appendChild(T);
      }); wrap.appendChild(c8);
    }
    // 3. the tournament day by day, from the start
    if (R && R.parts) {
      dvSec(wrap, "Day by day", "Through " + fmtDate(R.through, { month: "short", day: "numeric" }));
      var D = function (d, wd) { return fmtDate(d, wd ? { weekday: "short", month: "short", day: "numeric" } : { month: "short", day: "numeric" }); }, lead = dartsP(R.lead, rk); lead.className = "dt-lead"; wrap.appendChild(lead);
      R.parts.forEach(function (pt, i) {
        var nxt = R.parts[i + 1], ds = R.days.filter(function (d) { return d.d >= pt[1] && (!nxt || d.d < nxt[1]); }), c = dvCard("dt-day"), end = ds[ds.length - 1].d;
        dartsFold(c, "p" + i, pt[0], pt[2], D(ds[0].d) + " to " + (ds[0].d.slice(0, 7) === end.slice(0, 7) ? String(+end.slice(8)) : D(end)), !nxt, function (bd) {
          ds.forEach(function (d) { dartsFold(bd, d.d, D(d.d, 1), d.h, "", d === R.days[R.days.length - 1], function (b) { dartsDay(b, d, rk); }); });
        }); wrap.appendChild(c);
      });
    } else wrap.appendChild(el("p", "pv-none", DREC.busy || !DREC.at ? "Loading the recap…" : "The recap didn't load. Check the connection and open this page again."));
    // 4. the bracket
    var cb = dvCard("dt-day"); dartsFold(cb, "br", "Bracket", "From the last 16 to the final", "", false, function (bd) { var bk = el("div", "dt-bk"); dartsBracket(bk); bd.appendChild(bk); }); wrap.appendChild(cb);
    wrap.appendChild(el("p", "sdg-src", "Videos from the PDC. Average is points per three darts. World rankings from Bzzoiro, with this tournament counted so far."));
  }
