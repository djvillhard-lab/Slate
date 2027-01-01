  // ---------- darts: the PDC World Championship (4.29.0, DJ, Dec 31: "I want to add it to slate") ----------
  // ESPN has no darts, so worker/darts.js answers with the order of play and the results on Wikipedia's page. A match is drawn as
  // a TGL match is (tglCard, 166-golf-leagues.js): two players, their sets, and a quick look with each set's legs and the bracket.
  var DARTS_DAYS = ["2026-12-28", "2027-01-03"], DARTS = { at: 0, busy: false, ms: [] }, dartsT = null;
  var DARTS_RD = { r3: ["Third round", "Third round"], r4: ["Fourth round", "Fourth round"], qf: ["Quarter-final", "Quarter-finals"], sf: ["Semi-final", "Semi-finals"], f: ["Final", "Final"] };
  var DARTS_INK = { eng: "#C8102E", sco: "#005EB8", nir: "#00843D", ned: "#E8590C", ger: "#3A3A3A", hkg: "#C2185B" };
  // 4.53.10: today's matches are drawn from the phone's copy first. A score more than 5 minutes old isn't shown while the new one loads
  (function () { var k = keptGet("darts"); if (!k || !Array.isArray(k.v.ms)) return; if (Date.now() - k.at > 300000) k.v.ms.forEach(function (m) { if (!m.over) { ["sc", "sets", "legs", "avg", "lv", "at"].forEach(function (f) { delete m[f]; }); } }); DARTS.ms = k.v.ms; DARTS.field = k.v.field; })();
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
      var old = JSON.stringify(DARTS.ms); DARTS.busy = false; DARTS.at = Date.now(); if (d && d.ms && (d.live || !DARTS.good)) { DARTS.ms = d.ms; DARTS.good = d.live; if (d.field) DARTS.field = d.field; keptPut("darts", { ms: DARTS.ms, field: DARTS.field }); }
      if (JSON.stringify(DARTS.ms) !== old) { liveRender(); if (SDG.lg === "darts") sdgRedraw(); dartsPlDraw(true); dartsRedraw(); }
      clearTimeout(dartsT); if (dartsOn()) dartsT = setTimeout(function () { if (!document.hidden) dartsNeed(todayInHome()); }, 60000);
    });
  }
  function dartsLast(n) { return / or |^Winner/.test(n) ? n : n.split(" ").slice(1).join(" ").replace(/^Lok /, ""); }
  // ---- the players' photos (4.63.0, DJ: "Add headshots for darts players"): TheSportsDB's, through worker/photos.js, the way soccer's work
  // (090-box-data.js). Found by exact name among darts players only; the flag stays in the corner, and fills the spot when there's no photo
  // 4.65.8 (DJ: "The darts player headshots are glitching"): each face is cut out once and then painted, not loaded, every time a card is drawn again,
  // so it's there in the same frame (an <img> made again on each redraw comes up empty for a moment on iPhone). Small copies are kept on the phone
  var DP_CLUB = "PDC darts", DP_CV = {}, DP_GET = {}, DP_KEY = "slate-darts-pics", DP_KEPT = {}, dpT = null;
  function dpCanvas(px) { var c = document.createElement("canvas"); c.width = c.height = px; return c; }
  function dpPaint(to, from) { var x = to.getContext("2d"); x.clearRect(0, 0, to.width, to.height); x.imageSmoothingQuality = "high"; x.drawImage(from, 0, 0, to.width, to.height); return to; }
  function dpAll(n, f) { Array.prototype.forEach.call(document.querySelectorAll("[data-dface]"), function (b) { if (b.dataset.dface === n) f(b); }); }
  // the face as a square: framed by socFace; a cut-out it can't read starts at the top of the head; a plain photo is cut from near its top
  function dpCut(im) {
    var w = im.naturalWidth, h = im.naturalHeight, f = socFace(im), q = f && { x: f.x * w, y: f.y * h, w: f.s * w, h: f.s * h }, out = dpCanvas(252);
    if (!q) {
      var N = 96, t = dpCanvas(N), d, y = 0, a = 0, k = 0, m = Math.min(w, h); t.getContext("2d").drawImage(im, 0, 0, N, N); d = t.getContext("2d").getImageData(0, 0, N, N).data;
      if (d[3] < 110) { for (var z = 0; z < N * N && (!k || z < (y + 8) * N); z++) if (d[z * 4 + 3] > 110) { if (!k) y = z / N | 0; a += z % N; k++; } }
      if (k) { m *= 0.46; q = { x: Math.max(0, Math.min(w - m, a / k / N * w - m / 2)), y: y / N * h, w: m, h: m }; } else q = { x: (w - m) / 2, y: (h - m) * 0.08, w: m, h: m };
    }
    var g = out.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, q.x, q.y, q.w, q.h, 0, 0, 252, 252); return out;
  }
  try { DP_KEPT = JSON.parse(localStorage.getItem(DP_KEY) || "{}") || {}; } catch (e) { DP_KEPT = {}; }
  Object.keys(DP_KEPT).forEach(function (n) { if (!/^data:image\/png/.test(DP_KEPT[n])) return; var im = new Image(); im.onload = function () { if (!DP_CV[n]) { DP_CV[n] = dpPaint(dpCanvas(96), im); dpAll(n, dartsPicPut); } }; im.src = DP_KEPT[n]; });
  function dpKeep(n) {
    try { var o = {}; o[n] = dpPaint(dpCanvas(96), DP_CV[n]).toDataURL("image/png"); Object.keys(DP_KEPT).forEach(function (k) { if (k !== n && Object.keys(o).length < 10) o[k] = DP_KEPT[k]; }); DP_KEPT = o; localStorage.setItem(DP_KEY, JSON.stringify(o)); } catch (e) {}
  }
  function dpLoad(n, src) {
    if (DP_GET[n]) return; DP_GET[n] = 1;
    var im = new Image(), tries = 0;
    im.onload = function () { try { DP_CV[n] = dpCut(im); } catch (e) { return; } DP_GET[n] = 2; dpAll(n, dartsPicPut); dpKeep(n); };
    im.onerror = function () { if (++tries === 1) setTimeout(function () { im.src = src; }, 8000); else { DP_GET[n] = 3; dpAll(n, dartsPicPut); } };
    im.src = src.replace(/%2Fsmall$/, "%2Fmedium");
  }
  function dartsPic(b, n, color) { b.classList.add("dt-hs"); b.dataset.dface = n; if (color) b.style.setProperty("--dfc", color); dartsPicPut(b); if (!(n in (socPhotos[DP_CLUB] || {})) && !dpT) dpT = setTimeout(function () { dpT = null; dartsPics(); }, 60); }
  function dartsPicPut(b) {
    var n = b.dataset.dface, src = (socPhotos[DP_CLUB] || {})[n], cv = DP_CV[n], box = b.querySelector(".soc-ph"); if (!src) return;
    dpLoad(n, src); var on = !!cv || DP_GET[n] !== 3; b.classList.toggle("pic", on); if (!on) { if (box) box.remove(); return; }   // the flag goes to its corner once, not when the photo lands
    if (!box) { box = el("span", "soc-ph"); box.appendChild(dpCanvas(252)); b.appendChild(box); }
    if (cv) dpPaint(box.firstChild, cv);
  }
  function dartsPics() {
    var all = document.querySelectorAll("[data-dface]"), want = []; Array.prototype.forEach.call(all, function (b) { dartsPicPut(b); if (want.indexOf(b.dataset.dface) === -1) want.push(b.dataset.dface); });
    socPhotoGet(DP_CLUB, want, "darts", dartsPics, dartsPics);
  }
  function evDarts(day) {
    return DARTS.ms.filter(function (m) { return evDay(m.t) === day; }).map(function (m) {
      var sides = m.p.map(function (p, i) {
        var o = m.p[1 - i], c = DARTS_INK[p.c] || "#5B6470"; if (i && p.c === o.c) c = "#1D3C8F";
        return { id: p.n, name: p.n, face: p.c ? p.n : "", short: p.n, abbr: p.c ? dartsLast(p.n).replace(/^van /, "").slice(0, 3).toUpperCase() : "?", color: c, alt: "#FFFFFF",
          flags: p.c ? null : dartsCould(m, i).map(function (q) { return q.c; }).filter(function (c, j, a) { return a.indexOf(c) === j; }), logo: p.c ? "https://a.espncdn.com/i/teamlogos/countries/500/" + p.c + ".png" : "", score: m.sc ? String(m.sc[i]) : "", win: m.over && m.sc[i] > m.sc[1 - i], rec: "", seed: p.r };   // 4.47.0 (DJ: "Include world rankings by players"): the number by a name is the world ranking, as in Slate's other sports; a seed is only ever written out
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
  // 4.53.7 (DJ: "because darts is updated less constantly, maybe showing the time of last update somewhere"): when this live score was read
  function dartsUp(m) { return m.at && m.sc && !m.over && state.showScores ? "Score updated " + timeText(m.at) : ""; }
  function dartsLine(x, scored) {
    var m = x.m, n = function (i) { return dartsLast(m.p[i].n); }, both = m.p[0].c && m.p[1].c, rows;
    if (scored && x.kind === "live") {
      var top = m.legs ? [[null, "Set " + (m.sc[0] + m.sc[1] + 1) + ", legs " + m.legs.join("-")]] : [], k = m.need - 1, to = m.rd === "f" ? "the title" : m.rd === "sf" ? "the final" : m.rd === "qf" ? "the semi-finals" : "the next round", say = "";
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
    rows = both ? dartsRows(x, 2) : x.kind === "upcoming" ? dartsOpenLine(x) : [];
    return rows.length ? rows : [[null, dartsPlan(m)]];
  }
  // ---- a match whose players aren't known yet (4.42.0, DJ, Dec 31: "Find something better to show for darts matches like this where the matchup
  // is undecided"): who it could be, when it's decided and what it would mean for them. It fills in by itself as the results come in
  var DARTS_FEED = { s1: ["q1", "q2"], s2: ["q4", "q3"], f1: ["s2", "s1"] };
  function dartsBy(id) { return DARTS.ms.filter(function (z) { return z.id === id; })[0]; }
  function dartsFeed(m, i) { return dartsBy((DARTS_FEED[m.id] || [])[i]); }
  function dartsCould(m, i) { var p = m.p[i], f = dartsFeed(m, i); return p.c ? [p] : f ? dartsCould(f, 0).concat(dartsCould(f, 1)) : []; }
  function dartsAnd(a, w) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " " + w + " " + a[a.length - 1]; }
  function dartsOpenLine(x) {
    var m = x.m, fd = [0, 1].map(function (i) { return m.p[i].c ? null : dartsFeed(m, i); }), un = fd.filter(Boolean), last = function (p) { return dartsLast(p.n); };
    if (!un.length || un.some(function (f) { return dartsKind(f) === "over"; })) return [];
    var d = evDay(un[0].t), same = un.every(function (f) { return evDay(f.t) === d; });
    var rows = [[null, "Decided " + (same ? (d === todayInHome() ? "today" : fmtDate(d, { weekday: "long" })) + ": " : "by ") + dartsAnd(un.slice().sort(function (a, b) { return a.t < b.t ? -1 : 1; }).map(function (f) {
      return (f.p[0].c && f.p[1].c ? f.p.map(last).join(" vs ") : "semi-final " + f.id.slice(1)) + (dartsKind(f) === "live" ? " (on now)" : " at " + timeText(f.t)); }), "and").replace(" and ", ", ")]];
    x.sides.forEach(function (s, i) {
      if (m.p[i].c) { var k = dartsPast(m, i).slice(0, 2).join(" · "); if (k) rows.push([s, k]); return; }
      var c = dartsCould(m, i), w = c.filter(function (p) { return p.t && p.t.w; }), nw = c.filter(function (p) { return p.t && !p.t.w; }), o = [], sf = m.rd === "sf";
      if (!sf) o.push(dartsAnd(c.map(last), "or"));
      if (w.length === 1) o.push(last(w[0]) + " won it in " + dartsAnd(w[0].t.w, "and")); else if (w.length) o.push(dartsAnd(w.map(last), "and") + " have won it");
      if (sf && nw.length) o.push(nw.length === c.length ? "A first Worlds semi-final for either one" : "It would be " + last(nw[0]) + "'s first Worlds semi-final");
      rows.push([s, o.join(" · "), sf ? "" : "Semi-final " + (dartsFeed(m, i) || { id: " " }).id.slice(1)]);
    });
    return rows;
  }
  // its quick look: everyone who could play, side by side on the same numbers
  function dartsMaybe(x) {
    dartsAll(); dartsRkNeed();
    var ps = [0, 1].reduce(function (a, i) { return a.concat(dartsCould(x.m, i).map(function (p) { return [p, i]; })); }, []), load = function (c) { return c.busy || !c.at ? "…" : "–"; };
    var T = plrTable(["Could play", "Rank", "Average", "Sets"], ps.map(function (q) {
      var r = dartsRun(q[0].n, x.m.rd), k = dartsNo(q[0].n), a = dartsMean(r);
      return ["", k || q[0].r ? String(k ? k.r : q[0].r) : DARTS_RK.d ? "–" : load(DARTS_RK), a ? a.toFixed(2) : load(DPL.all), dartsSets(r) || load(DPL.all)];
    }));
    T.classList.add("dpl-t", "dt-may"); Array.prototype.forEach.call(T.querySelectorAll("tbody tr"), function (tr, i) { var s = el("span", null, dartsLast(ps[i][0].n)); tr.firstChild.textContent = ""; dartsTap(s, ps[i][0].n); tr.firstChild.appendChild(s); if (i && ps[i][1] !== ps[i - 1][1]) tr.classList.add("dt-2"); });
    return T;
  }
  // the match's length and, for a later match, what it follows: in the quick look, and on a card whose players aren't known yet
  function dartsPlan(m) {
    var b = m.after && DARTS.ms.filter(function (z) { return z.id === m.after; })[0];
    return "First to " + m.need + " sets" + (b && !b.over ? ". Starts after " + (b.p[0].c && b.p[1].c ? b.p.map(function (p) { return dartsLast(p.n); }).join(" vs ") : "the first match") : "");
  }
  // the quick look (4.42.0, DJ, Dec 31: "This isn't a good short matchup preview. This info can be added to the full matchup preview but not
  // short"): only this match. The two players compared, the same rows in the same order every time; over = the legs and averages first.
  // The bracket, every result and the rest are on Full matchup (dartsGame)
  function dartsBody(tray, x, scored) {
    var over = x.kind === "over" && scored, fm = el("button", "full-mu"), ft = el("span", "fm-t"), fr = el("div", "tray-fm"); fm.type = "button"; ft.appendChild(el("b", null, "Full matchup")); fm.appendChild(ft); fm.appendChild(icon("more"));
    fm.setAttribute("aria-label", "Full matchup: " + x.name); fm.addEventListener("click", function (e) { e.stopPropagation(); dartsOpen(x); }); fr.appendChild(fm);
    if (over) { fr.classList.add("tray-top"); tray.appendChild(fr); }
    // 4.42.5 (DJ: "When trying to open short match preview for darts, it's opening player pages"): the card's names open this, as on
    // every other card. The players' pages open from the two names here, and from Full matchup, the bracket and the rankings
    if (x.m.p[0].c && x.m.p[1].c) { var hd = el("div", "pd-row dt-hd"); x.m.p.forEach(function (p, i) { var c = el("div", i ? "r" : null), b = el("b", null, dartsLast(p.n)); b.appendChild(icon("more")); dartsTap(b, p.n); c.appendChild(b); if (i) hd.appendChild(el("div", "c", "vs")); hd.appendChild(c); }); tray.appendChild(hd); }
    if (scored) dartsLegs(tray, x);
    if (over) return;   // the averages are already in its one-liners
    if (x.m.p[0].c && x.m.p[1].c) tray.appendChild(dartsCmp(x, scored)); else if (x.kind === "upcoming") tray.appendChild(dartsMaybe(x));
    if (x.kind !== "over") tray.appendChild(el("p", "ev-none", dartsPlan(x.m) + "." + (x.m.p[0].c && x.m.p[1].c || x.kind === "upcoming" ? " Averages and sets are from this tournament." : "") + dartsOddsAt(x.m)));
    tray.appendChild(fr);
  }
  function dartsLegs(box, x) {
    var m = x.m; if (!m.sets) return;
    box.appendChild(el("div", "ev-of", "Legs won in each set"));
    var t = el("div", "tgl-h"); t.style.setProperty("--n", String(m.sets.length)); t.setAttribute("role", "table");
    var line = function (first, get, hd) { var l = el("div", "tgl-r" + (hd ? " hd" : "")); l.setAttribute("role", "row"); l.appendChild(el("b", null, first)); m.sets.forEach(function (s, i) { var v = get(s, i); l.appendChild(el("span", v[1] ? "on" : null, String(v[0]))); }); t.appendChild(l); };
    line("Set", function (s, i) { return [i + 1]; }, true);
    x.sides.forEach(function (sd, k) { line(sd.abbr, function (s) { return [s[k], s[k] > s[1 - k]]; }); });
    box.appendChild(t);
  }
  // reads for the comparison: every result this year, the rankings, past meetings (from the quarter-finals on). Once each, only when a match is opened
  var DMEET = {}, DODDS = {};
  function dartsGet(c, q, set) {
    if (c.busy || Date.now() - c.at < (c.ok ? 600000 : 30000)) return; c.busy = true;
    fetch("/api/darts?v=" + q).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) { c.busy = false; c.at = Date.now(); if (d && !d.why) { c.ok = true; set(d); } dartsPlDraw(true); dartsRedraw(); });
  }
  function dartsAll() { dartsGet(DPL.all, "all", function (d) { DPL.all.ms = d.ms || []; }); }
  function dartsRedraw() {
    if (state.view === "game" && /^ev-darts-/.test(state.gameId || "")) keepScroll(renderGame);
    if (/^ev-darts-/.test(state.openId || "")) liveRender();
    if (state.view === "news" && dv.lg === "darts") nwRedraw();
  }
  function dartsMeet(m) {
    if (!/^(qf|sf|f)$/.test(m.rd) || !m.p[0].c || !m.p[1].c) return null;
    var c = DMEET[m.id] = DMEET[m.id] || { at: 0, d: null }; dartsGet(c, "meet&id=" + m.id, function (d) { c.d = d; });
    return c.d && c.d.p && c.d.p[0] === m.p[0].n && c.d.p[1] === m.p[1].n ? c.d : null;
  }
  // 4.56.0 (DJ: "Add betting lines for darts"): one sportsbook's match winner prices (worker/darts.js oddsOf), written the American way
  function dartsOdds(m) {
    if (!/^(qf|sf|f)$/.test(m.rd) || !m.p[0].c || !m.p[1].c) return null;
    var c = DODDS[m.id] = DODDS[m.id] || { at: 0, d: null }; if (!c.d || dartsKind(m) === "upcoming") dartsGet(c, "odds&id=" + m.id, function (d) { c.d = d; });
    return c.d && c.d.p && c.d.n[0] === m.p[0].n && c.d.n[1] === m.p[1].n ? c.d : null;
  }
  function dartsOddsAt(m) { var o = dartsOdds(m); return o ? " Odds to win the match are from " + o.bk + ", updated " + fmtDate(evDay(o.up), { month: "short", day: "numeric" }) + ", " + timeText(o.up) + "." : ""; }
  function dartsUs(d) { var v = d >= 2 ? (d - 1) * 100 : -100 / (d - 1), k; return fmtOdds(Math.round(v / (k = Math.abs(v) >= 1000 ? 50 : Math.abs(v) >= 200 ? 5 : 1)) * k); }
  // a player's matches this year before this one, newest first: { rd, o: opponent, sc: [theirs, the other's], a: average }
  var DARTS_NO = { r3: 97, r4: 113, qf: 121, sf: 125, f: 127 };
  function dartsRd(no) { return no <= 64 ? "First round" : no <= 96 ? "Second round" : no <= 112 ? "Third round" : no <= 120 ? "Fourth round" : no <= 124 ? "Quarter-final" : "Semi-final"; }
  function dartsRun(n, rd) {
    return DPL.all.ms.filter(function (m) { return m.no && m.no < (DARTS_NO[rd] || 999) && m.p.indexOf(n) !== -1; }).sort(function (a, b) { return b.no - a.no; }).map(function (m) {
      var k = m.p.indexOf(n); return { rd: dartsRd(m.no), o: m.p[1 - k], sc: [m.sc[k], m.sc[1 - k]], a: m.avg ? m.avg[k] : 0, r: m.r ? m.r[1 - k] || 0 : 0 };
    });
  }
  function dartsMean(r) { r = r.filter(function (y) { return y.a; }); return r.length ? r.reduce(function (s, y) { return s + y.a; }, 0) / r.length : 0; }
  function dartsSets(r) { return r.length ? [0, 1].map(function (i) { return r.reduce(function (s, y) { return s + y.sc[i]; }, 0); }).join("-") : ""; }
  function dartsOpp(o) { return el("span", null, "vs " + o.o + (o.r ? " (" + o.r + ")" : "")); }   // "vs Cam Crabtree (50)": a beaten player with their world ranking
  function dartsNo(n) { return ((DARTS_RK.d || {}).rows || []).filter(function (r) { return r.n === n; })[0]; }
  // the two players side by side, drawn as the matchup page's tale of the tape (141-preview-deep.js); full = its longer list
  function dartsCmp(x, scored, full) {
    dartsAll(); dartsRkNeed();
    var m = x.m, box = el("div", "dt-cmp"), run = m.p.map(function (p) { return dartsRun(p.n, m.rd); }), rk = m.p.map(function (p) { return dartsNo(p.n); }), mt = dartsMeet(m);
    var wait = function (c, v) { return v || (c.busy || !c.at ? "…" : "–"); }, all = DPL.all;
    var row = function (label, v, best) {   // best = the higher number is brighter
      var r = el("div", "pd-row"), hi = best && best[0] !== best[1] ? (best[0] > best[1] ? 0 : 1) : -1;
      v.forEach(function (t, i) { var c = el("div", i ? "r" : null); c.appendChild(el("span", "v" + (hi === 1 - i ? " lo" : ""), t)); if (i) r.appendChild(el("div", "c", label)); r.appendChild(c); }); box.appendChild(r);
    };
    if (x.kind === "over" && scored && m.avg) row("This match", m.avg.map(function (a) { return a.toFixed(2); }), m.avg);
    row("World rank", rk.map(function (r, i) { return r ? "No. " + r.r : DARTS_RK.d ? m.p[i].r ? "No. " + m.p[i].r : "Outside top 128" : wait(DARTS_RK); }));
    if (full && (m.p[0].s || m.p[1].s)) row("Seed", m.p.map(function (p) { return p.s ? String(p.s) : "Unseeded"; }));
    var top = function (r) { return r.reduce(function (s, y) { return Math.max(s, y.a); }, 0); };
    var num = function (label, f) { var v = run.map(f); row(label, v.map(function (a) { return wait(all, a ? a.toFixed(2) : ""); }), v[0] && v[1] ? v : null); };
    num("Average", dartsMean); if (full) num("Best average", top);
    row("Sets", run.map(function (r) { return wait(all, dartsSets(r)); }));
    if (!full) row("Last match", run.map(function (r) { return wait(all, r[0] ? r[0].sc.join("-") + " vs " + dartsLast(r[0].o) + (r[0].r ? " (" + r[0].r + ")" : "") : ""); }));
    if (full) m.p.forEach(function (p) { var c = DPL.by[p.n] = DPL.by[p.n] || { at: 0, d: null }; dartsGet(c, "player&n=" + encodeURIComponent(p.n), function (d) { c.d = d; }); });
    if (full) {
      var pl = m.p.map(function (p) { return DPL.by[p.n]; }), fact = function (label, get) { var v = pl.map(function (c) { return c.d ? get(c.d) || "" : ""; }); if (v[0] || v[1]) row(label, v.map(function (t, i) { return wait(pl[i], t); })); };
      fact("Best Worlds", function (d) { var b = (d.best || []).filter(function (e) { return /^World Championship/.test(e[0]); })[0]; return b && b[1]; });
      fact("Age", function (d) { return (/\(age (\d+)/.exec(d.born || "") || [])[1]; }); fact("Throws", function (d) { return (d.hand || "").replace("-handed", ""); });
    }
    if (mt && mt.n) row("Recent meetings", mt.w.map(function (w) { return w + (w === 1 ? " win" : " wins"); }), mt.w);
    // last, so the rows people know stay where they are
    var od = dartsOdds(m); if (od) row(x.kind === "upcoming" ? od.bk + " odds" : od.bk + " pregame", od.p.map(dartsUs));
    return box;
  }

  // ---- the full matchup page (4.42.0): the matchup page every game uses (renderGame, 140-game.js), with a darts match in it ----
  function dartsOpen(x) { state.gameId = x.id; openSub("game"); }
  function dartsGame(body) {
    var id = state.gameId || ""; if (!/^ev-darts-/.test(id)) return false;
    dartsNeed(DARTS_DAYS[1]);
    var x = null; DARTS.ms.forEach(function (m) { if ("ev-darts-" + m.id === id) x = evDarts(evDay(m.t)).filter(function (y) { return y.id === id; })[0]; });
    if (!x) { body.appendChild(el("p", "notice", DARTS.at && !DARTS.busy ? "This match didn't load. Check the connection and open it again." : "Loading the match…")); return true; }
    var m = x.m, scored = state.showScores && x.kind !== "upcoming" && !!m.sc, both = m.p[0].c && m.p[1].c, hd = el("div", "gv-head gv-poster ev-tgl"), lg = el("span", "g-lg"), mt = el("div", "gv-match"), ts = el("div", "gv-teams");
    lg.appendChild(svgIcon(RL_DARTS, false)); lg.appendChild(el("span", "lgn", EV_SPORTS.darts.name)); lg.appendChild(el("span", "nt", DARTS_RD[m.rd][0])); hd.appendChild(lg);
    x.sides.forEach(function (s, i) {
      var t = el("span", "tm" + (x.kind === "over" && scored && !s.win ? " lose" : "")), b = tglBadge(s), w = el("span", "nmw");
      if (s.seed) w.appendChild(el("span", "rk", String(s.seed))); w.appendChild(el("span", "nm", s.name));
      if (evIsFav("darts", s.id)) { var f = starIcon(true); f.setAttribute("class", "fv"); w.appendChild(f); }
      if (s.logo) { dartsTap(b, s.name); dartsTap(w, s.name); }
      t.appendChild(b); t.appendChild(w); if (scored) t.appendChild(el("span", "sc", s.score)); ts.appendChild(t);
      if (!i) { var g = el("div", "gv-stat"), sd = el("span", "g-side"); sd.appendChild(el("span", x.kind === "live" ? "s-live" : x.kind === "over" ? "s-final" : "s-cd", x.kind === "live" ? "Live" : x.kind === "over" ? "Final" : timeText(x.start))); g.appendChild(sd); ts.appendChild(g); gvStatCss(); }
    });
    mt.appendChild(ts); hd.appendChild(mt);
    hd.appendChild(el("p", "ev-none dt-when", fmtDate(evDay(m.t), { weekday: "long", month: "short", day: "numeric" }) + " on " + x.nets[0] + ". " + (x.kind === "over" ? "First to " + m.need + " sets" : dartsPlan(m)) + "."));
    if (dartsUp(m)) hd.appendChild(el("p", "ev-none dt-when dt-up", dartsUp(m)));
    if (scored && x.kind === "live") dartsLine(x, true).forEach(function (t) { if (!t[0]) hd.appendChild(el("p", "ev-none dt-when", t[1])); });
    if (both) { var ch = dartsChips(m.p.map(function (p) { return p.n; })); ch.classList.add("dt-ch"); hd.appendChild(ch); }
    var on = evOnSlate(x), ac = el("div", "gv-acts");
    if (!isPastDay()) { var ab = el("button", "gv-act" + (on ? " on" : "")); ab.type = "button"; ab.appendChild(icon(on ? "check" : "plus")); ab.appendChild(document.createTextNode(on ? "On your slate" : "Add to slate")); ab.addEventListener("click", function () { evToggle(x); keepScroll(renderGame); }); ac.appendChild(ab); hd.appendChild(ac); }
    teamStripe(hd, { away: x.sides[0].name, home: x.sides[1].name, awayColor: x.sides[0].color, homeColor: x.sides[1].color, awayAlt: "#FFFFFF", homeAlt: "#FFFFFF" }, ["away", "home"]); body.appendChild(hd);
    var sec = function (t, sub) { var s = el("div", "gv-sec open gv-sec-flat"), h = el("div", "gv-sech"), c = el("div", "gv-card dt-sec"); h.appendChild(el("h2", null, t)); if (sub) h.appendChild(el("span", null, sub)); s.appendChild(h); s.appendChild(c); body.appendChild(s); return c; };
    if (scored && m.sets) dartsLegs(sec("How it went"), x);
    if (both) {
      sec("Tale of the tape", "World Championship numbers are from before this match").appendChild(dartsCmp(x, scored, true));
      var mg = dartsMeet(m);
      if (mg) { var mc = sec("Recent meetings"); if (!mg.n) mc.appendChild(el("p", "ev-none", "None in Bzzoiro's records.")); mg.last.forEach(function (r) {
        var l = el("div", "dt-mt"), t = el("span", null, r.t.replace(/^European Tour \d+ - /, "").replace(/ \d{4}$/, "")); t.appendChild(el("small", null, fmtDate(r.d, { month: "short", day: "numeric", year: "numeric" }) + (r.r ? " · " + r.r : ""))); l.appendChild(t);
        l.appendChild(el("b", null, dartsLast(m.p[r.sc[0] > r.sc[1] ? 0 : 1].n) + " " + Math.max(r.sc[0], r.sc[1]) + "-" + Math.min(r.sc[0], r.sc[1]))); mc.appendChild(l);
      }); }
      m.p.forEach(function (p) {
        var r = dartsRun(p.n, m.rd), c; if (!r.length) return; c = sec(dartsLast(p.n) + "'s road here"); c.className = "dt-road";
        var T = plrTable(["Match", "Sets", "Average"], r.map(function (y) { return ["", y.sc.join("-"), y.a ? y.a.toFixed(2) : ""]; })), tr = T.querySelectorAll("tbody tr");
        T.classList.add("dpl-t"); r.forEach(function (y, i) { var td = tr[i].firstChild, o = dartsOpp(y); td.textContent = ""; dartsTap(o, y.o); td.appendChild(o); td.appendChild(el("small", null, y.rd)); }); c.appendChild(T);
      });
    }
    else if (x.kind === "upcoming") { var wk = sec("Who it could be"); dartsLine(x, false).forEach(function (t) { wk.appendChild(el("p", "dt-f", (t[0] ? (t[2] || dartsLast(t[0].name)) + ": " : "") + t[1])); }); wk.appendChild(dartsMaybe(x)); }
    dartsBracket(sec("Bracket"));
    body.appendChild(el("p", "sdg-src", "A number with a name is the world ranking. Live scores, meetings and rankings from Bzzoiro. Player photos from TheSportsDB. Average is points per three darts." + dartsOddsAt(m)));
    return true;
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
  function dartsStars(redraw) {
    var w = el("div", "lopt rl-opt ev-golfers"), tx = el("div", "rtext");
    w.appendChild(tx);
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
    ((DARTS_RK.d || {}).rows || []).slice(0, 32).forEach(function (r) { add(top, r.n); });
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
    var c = DPL.by[n] = DPL.by[n] || { at: 0, d: null };
    dartsGet(c, "player&n=" + encodeURIComponent(n), function (d) { c.d = d; }); dartsAll();
    dartsNeed(todayInHome()); dartsRkNeed(); dartsPlDraw(); plrSheet().classList.add("open");
  }
  function dartsPlDraw(late) {
    var n = DPL.cur, bd = plrSheet(); if (!n || PLR.cur || late && !bd.classList.contains("open")) return;
    var c = DPL.by[n], d = c.d || {}, rk = dartsNo(n), mine = DARTS.ms.filter(function (m) { return m.p.some(function (p) { return p.n === n; }); }), cc = rk ? rk.c : "";
    mine.forEach(function (m) { m.p.forEach(function (p) { if (p.n === n) cc = p.c; }); });
    var sh = el("div", "sheet plr-sheet"), bar = el("div", "plr-bar"), xb = el("button", "plr-x"); xb.type = "button"; xb.setAttribute("aria-label", "Close"); xb.appendChild(svgIcon("M6 6l12 12M18 6L6 18", false)); xb.addEventListener("click", plrClose); bar.appendChild(xb);
    var on = evIsFav("darts", n), fb = el("button", "plr-fol"); fb.type = "button"; fb.setAttribute("aria-pressed", on ? "true" : "false"); fb.appendChild(icon(on ? "star" : "star-o")); fb.appendChild(document.createTextNode(on ? "Your player" : "Star"));
    fb.addEventListener("click", function () { dartsStar(n); render(); dartsPlDraw(); }); bar.appendChild(fb); sh.appendChild(bar);
    var head = el("div", "plr-head"), face = el("div", "plr-face dpl-face"), hm = el("div"), h = el("h3", null, n); h.id = "plr-title";
    if (cc) { var im = el("img"); im.alt = ""; im.src = "https://a.espncdn.com/i/teamlogos/countries/500/" + cc + ".png"; face.appendChild(im); } else face.appendChild(svgIcon(RL_DARTS, false)); dartsPic(face, n);
    hm.appendChild(h); if (d.nick) hm.appendChild(el("p", "plr-sub", "\u201c" + d.nick + "\u201d"));
    if (rk) hm.appendChild(el("p", "plr-bio", "No. " + rk.r + " in the world")); head.appendChild(face); head.appendChild(hm); sh.appendChild(head);
    // this year's World Championship: Slate's own list (with live scores) from the third round, the page's for the rounds before
    var rows = [], next = null, has = {};
    mine.forEach(function (m) {
      var k = m.p[0].n === n ? 0 : 1, o = m.p[1 - k], kd = dartsKind(m); has[o.n] = 1;
      if (kd === "upcoming") { if (!next) next = [m, o]; return; }
      rows.unshift({ rd: DARTS_RD[m.rd][0], o: o.n, r: o.r, ok: !!o.c, sc: m.sc ? [m.sc[k], m.sc[1 - k]] : null, live: kd === "live", up: kd === "live" ? dartsUp(m) : "", avg: m.avg ? m.avg[k] : 0 });
    });
    dartsRun(n).forEach(function (y) { if (!has[y.o]) rows.push({ rd: y.rd, o: y.o, r: y.r, ok: true, sc: y.sc, avg: y.a }); });
    if (next) { var nx = el("p", "plr-next"), os = el("span", null, next[1].n); nx.appendChild(el("b", null, "Next")); nx.appendChild(document.createTextNode(plrWhen(next[0].t) + ", " + DARTS_RD[next[0].rd][0].toLowerCase() + " vs ")); if (next[1].c) dartsTap(os, next[1].n); nx.appendChild(os); sh.appendChild(nx); }
    if (rows.length) {
      sh.appendChild(el("h4", "plr-h", "This World Championship"));
      var T = plrTable(["Match", "Sets", "Average"], rows.map(function (r) { var s = state.showScores && r.sc; return ["", s ? (r.live ? "Live " : r.sc[0] > r.sc[1] ? "W " : "L ") + r.sc.join("-") : r.live ? "Live" : "", s && r.avg ? r.avg.toFixed(2) : ""]; })), trs = T.querySelectorAll("tbody tr");
      T.classList.add("dpl-t"); rows.forEach(function (r, i) { var td = trs[i].firstChild, o = dartsOpp(r); td.textContent = ""; if (r.ok) dartsTap(o, r.o); td.appendChild(o); if (r.rd) td.appendChild(el("small", null, r.rd)); if (r.up) td.appendChild(el("small", null, r.up)); });
      sh.appendChild(T);
    } else if (DPL.all.busy) sh.appendChild(el("p", "plr-msg", "Loading this year's matches…"));
    else if (DPL.all.ok) sh.appendChild(el("p", "plr-msg", "No matches at this year's World Championship."));
    var list = function (t, fs) { if (!fs.length) return; sh.appendChild(el("h4", "plr-h", t)); var dl = el("dl", "dpl-f"); fs.forEach(function (f) { dl.appendChild(el("dt", null, f[0])); dl.appendChild(el("dd", null, f[1])); }); sh.appendChild(dl); };
    list("About", [["Born", d.born], ["Home town", d.home], ["Playing since", d.since], ["Throws", d.hand], ["Darts", d.darts], ["Walk-on music", d.music]].filter(function (f) { return f[1]; }));
    list("Best at the big events", d.best || []);
    if (c.busy && !c.d) sh.appendChild(el("p", "plr-msg", "Loading the profile…"));
    else if (!c.d) sh.appendChild(el("p", "plr-msg", "The profile didn't load. Close this and open it again in a minute."));
    else if (d.none) sh.appendChild(el("p", "plr-msg", "Wikipedia has no profile for this player."));
    if (d.page) { var src = el("p", "sdg-src", "Profile from "), a = el("a", null, "Wikipedia"); a.href = "https://en.wikipedia.org/wiki/" + encodeURIComponent(d.page.replace(/ /g, "_")); a.target = "_blank"; a.rel = "noopener"; src.appendChild(a); src.appendChild(document.createTextNode(". Photo from TheSportsDB. The average is points scored per three darts.")); sh.appendChild(src); }
    var top = (bd.firstChild || {}).scrollTop || 0; bd.textContent = ""; bd.appendChild(sh); if (late) sh.scrollTop = top;
  }

  // ---- Standings > Darts (4.30.0, DJ, Dec 31: "Pull in world darts (PDC) to standings page"): the bracket and the world rankings ----
  // the bracket from the last 16, top to bottom as the PDC draws it (match ids in worker/darts.js)
  var DARTS_DRAW = [["b6", "b5", "c5", "c2", "c3", "c4", "c1", "c6"], ["q4", "q3", "q2", "q1"], ["s2", "s1"], ["f1"]], DARTS_V = "bracket", DARTS_RK = { at: 0, busy: false, d: null }, dartsX = 0, DARTS_ALL = false;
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
        r.appendChild(el("small", null, p.r ? String(p.r) : "")); r.appendChild(el("span", "n", p.c ? dartsLast(p.n) : "Winner"));
        if (sn) r.appendChild(el("span", "s", String(m.sc[i]))); if (p.c) dartsTap(r, p.n); c.appendChild(r);
      });
      if (k === "live") c.appendChild(el("i", "lv"));
      var w = el("div"), d = evDay(m.t); w.appendChild(c); w.style.gridRow = "span " + n;
      w.appendChild(el("div", "cfp-w", k === "live" ? "Live" + (dartsUp(m) ? ", updated " + timeText(m.at) : "") : k === "over" ? "Final" : fmtDate(d, { weekday: "short" }) + " " + timeText(m.t))); g.appendChild(w);
    };
    DARTS_DRAW[0].forEach(function (id, i) { DARTS_DRAW.forEach(function (col, r) { var n = 1 << r; if (i % n === 0) box(by[col[i / n]], n); }); });
    sc.appendChild(g); body.appendChild(sc);
    sc.scrollLeft = dartsX; sc.addEventListener("scroll", function () { dartsX = sc.scrollLeft; }, { passive: true });
    body.appendChild(el("p", "sdg-src", "Results from Wikipedia. The number by a name is the world ranking. Your players are lit. Later matches in a session start when the one before ends, so their times are estimates."));
  }
  function dartsRkNeed() {
    var c = DARTS_RK;
    if (!c.busy && Date.now() - c.at > (c.d ? 1800000 : 60000)) {
      c.busy = true;
      fetch("/api/darts?v=rank").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) { c.busy = false; c.at = Date.now(); if (d && (d.rows || []).length) c.d = d; if (SDG.lg === "darts") sdgRedraw(); if (DARTS_MORE) liveRender(); dartsPlDraw(true); dartsRedraw(); });
    }
  }
  function dartsRanks(body) {
    var c = DARTS_RK; dartsRkNeed();
    if (!c.d) { body.appendChild(el("p", "notice", c.busy ? "Loading the rankings…" : "The rankings didn't load. Check the connection and open it again.")); return; }
    var p = c.d.asOf.split(" "), was = p.length === 3 ? p[1].slice(0, 3) + " " + p[0] : "the last official list", n = c.d.rows.length;
    body.appendChild(el("p", "std-sub", "PDC world rankings" + (c.d.live ? ", updated " + fmtDate(evDay(c.d.live), { month: "short", day: "numeric" }) : ", as of " + was)));
    var bx = el("div", "sdg-grp"); bx.appendChild(glfRow("hd dt-rk", ["", "", "Move", "Money", ""]));
    (DARTS_ALL ? c.d.rows : c.d.rows.slice(0, 32)).forEach(function (r) {
      var nm = el("span", "ev-nm"); if (r.c) { var im = el("img", "ev-flag"); im.src = "https://a.espncdn.com/combiner/i?img=/i/teamlogos/countries/500/" + r.c + ".png&w=48&h=48"; im.alt = ""; im.loading = "lazy"; nm.appendChild(im); }
      nm.appendChild(el("span", "ev-pn", r.n));
      var fav = evIsFav("darts", r.n), st = el("button", "ev-star" + (fav ? " on" : "")); st.type = "button"; st.appendChild(icon(fav ? "star" : "star-o")); st.setAttribute("aria-pressed", fav ? "true" : "false"); st.setAttribute("aria-label", "Star " + r.n);
      st.addEventListener("click", function (e) { e.stopPropagation(); dartsStar(r.n); sdgRedraw(); render(); });  // 4.34.0
      dartsTap(nm, r.n);
      var mv = el("span", r.m > 0 ? "up" : r.m < 0 ? "dn" : null, r.m > 0 ? "▲" + r.m : r.m < 0 ? "▼" + -r.m : r.e ? "–" : ""); mv.setAttribute("aria-label", r.m ? (r.m > 0 ? "up " : "down ") + Math.abs(r.m) : "no change");
      bx.appendChild(glfRow((fav ? "on " : "") + "dt-rk", [el("b", null, String(r.r)), nm, mv, el("b", null, r.e), st]));
    });
    body.appendChild(bx);
    if (n > 32) { var al = el("button", "outline quiet dt-more", DARTS_ALL ? "Show the top 32" : "Show all " + n); al.type = "button"; al.addEventListener("click", function () { DARTS_ALL = !DARTS_ALL; sdgRedraw(); }); body.appendChild(al); }
    body.appendChild(el("p", "sdg-src", "Players are ranked by prize money won over the last two years" + (c.d.live ? ", with this World Championship counted so far (from Bzzoiro). Move is since " + was + ", the last official list, and money is from that list (from Wikipedia)." : " (from Wikipedia).") + " Star a player to see their World Championship matches on your slate."));
  }
