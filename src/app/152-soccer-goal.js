  // ---------- See the goal (Jan 1, 2027, DJ picked it first of five soccer ideas): the passes that led to a goal, drawn on the pitch in its Live feed card ----------
  // A "See the goal" button on the goal's last player line opens it. Every spot is ESPN's (its full feed, SCC in 151-soccer-detail.js): where each pass was played
  // from and where it went, where the shot was hit and where it crossed the line. Nothing later than the goal is read, so a delay holds. Penalties, direct
  // free kicks and matches without the full feed get no button. Shares the button, box and fact styles of 156-see-the-play.js. Notes: docs/pages/live-feed.md.
  // Check on real matches: node scripts/soccer_check.js --goals <full feed>.json
  var SCG = { open: {}, t0: {}, n: 0 };
  var SCG_BALL = /^(pass|cross|free kick|throw in|goal kick|shot .*)$/i, SCG_TOUCH = /^(take on|ball touch|tackle|interception|aerial|clear|blocked pass)$/i, SCG_SET = /^(free kick|throw in|goal kick)$/i;
  // the move: back from the goal to where the team last got the ball, or its last restart. Another team's pass, run, shot or restart ends the search; its tackles,
  // blocks and saves don't, and neither does a clearance or interception the attack got back within six seconds.
  function scgMove(ids, by, id) {
    var at = ids.indexOf(String(id)), G = by[String(id)]; if (at < 0 || !G || !/^(goal$|goal - |own goal)/i.test((G.type || {}).text || "") || /free-kick/i.test(G.type.text) || !G.team) return null;
    var tid = String(G.team.id || ""), sp = scSpot(G), out = [], t = function (p) { var w = Date.parse(p.wallclock || ""); return w ? w / 1000 : null; }, last = t(G), lost = false; if (!sp || last == null) return null;
    for (var i = at - 1; i >= 0 && at - i < 140; i--) {
      var p = by[ids[i]], ty = String((p.type || {}).text || ""), own = p.team && String(p.team.id || "") === tid, w = t(p); if (!p.team || w == null || String((p.period || {}).number) !== String((G.period || {}).number)) break;
      if (!own) { if (/^(clear|interception)$/i.test(ty)) { lost = true; continue; } if (/^(tackle|attempted tackle|ball touch|aerial|save|blocked pass|claim|punch|smother|keeper sweeper)$/i.test(ty)) continue; break; }
      if (/^(assist|assists shot|attempted tackle)$/i.test(ty)) continue; if (!SCG_BALL.test(ty) && !SCG_TOUCH.test(ty)) break;
      if (last - w > (lost ? 6 : 20) || last - w < -3) break; var s = scSpot(p), x2 = p.fieldPosition2X, y2 = p.fieldPosition2Y; if (!s) continue;
      var corner = /^(pass|cross)$/i.test(ty) && s.x > 98.5 && (s.y < 3 || s.y > 97), ball = SCG_BALL.test(ty);
      out.unshift({ ty: ty.toLowerCase(), ball: ball, x: s.x, y: s.y, yd: s.yd, x2: ball && typeof x2 === "number" ? x2 : null, y2: ball && typeof y2 === "number" ? y2 : null, who: String((((p.participants || [])[0] || {}).athlete || {}).id || ""), t: w, set: corner ? "corner" : SCG_SET.test(ty) ? ty.toLowerCase() : "" });
      last = w; lost = false; if (corner || SCG_SET.test(ty) || /^clear$/i.test(ty)) break;
    }
    while (out.length && /^(aerial|ball touch|clear)$/.test(out[0].ty)) out.shift();
    if (!out.some(function (e) { return e.ball; })) return null;
    return { ev: out, goal: { x: sp.x, y: sp.y, yd: sp.yd, gy: G.goalPositionY, gz: G.goalPositionZ, who: String((((G.participants || [])[0] || {}).athlete || {}).id || ""), own: /^own goal/i.test(G.type.text) }, passes: out.filter(function (e) { return /^(pass|cross|free kick|goal kick)$/.test(e.ty); }).length, sec: Math.round(t(G) - out[0].t) };
  }
  // up to three facts the card and the drawing don't spell out
  function scgFacts(m, nm) {
    var a = m.ev[0], out = [], who = {}, n; m.ev.forEach(function (e) { if (e.who) who[e.who] = 1; }); if (!m.goal.own) who[m.goal.who] = 1; n = Object.keys(who).length;
    var won = /^(tackle|interception|blocked pass)$/.test(a.ty), from = a.set ? "from the " + a.set.replace("throw in", "throw-in") + " to the goal" : won ? "from winning the ball to the goal" : "from first touch to goal";
    if (m.passes > 2) out.push({ n: String(m.passes), t: "passes in the move" });
    if (m.sec > 1) out.push({ n: [m.sec, "sec"], t: from });
    if (m.passes > 2 && n > 3) out.push({ n: String(n), t: "players on the ball" });
    else if (!a.set || a.set !== "corner") out.push({ n: [a.yd, "yds"], t: "from goal, where " + (won && nm[a.who] ? scLast(nm[a.who]) + " won it" : a.set ? "the " + a.set.replace("throw in", "throw-in") + " was" : "it started") });
    return out;
  }
  // the whole picture, looking toward the goal. Returns paint(T): T from 0 (the first touch) to 1 (in the net)
  function scgScene(box, m, c, W) {
    var S = stpEl, id = "scg" + (++SCG.n) + "_", clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, hw = 34;
    // ESPN's spot in meters: across from the middle (left is minus) and out from the goal line, set by the painted lines like scSpot
    var M = function (x, y) { x = clamp(x, 0, 100); y = clamp(y, 0, 100); var s = Math.abs(y - 50), up = x >= 83 ? (100 - x) * 16.5 / 17 : x >= 50 ? 16.5 + (83 - x) * 36 / 33 : x >= 17 ? 52.5 + (50 - x) * 36 / 33 : 88.5 + (17 - x) * 16.5 / 17, w = s < 4.8 ? s * 3.66 / 4.8 : s < 28.9 ? 3.66 + (s - 4.8) * 16.5 / 24.1 : 20.16 + (s - 28.9) * 13.84 / 21.1; return [y > 50 ? -w : w, up]; };
    var pts = []; m.ev.forEach(function (e) { pts.push(M(e.x, e.y)); if (e.x2 != null) pts.push(M(e.x2, e.y2)); }); pts.push(M(m.goal.x, m.goal.y));
    var deep = Math.max.apply(null, pts.map(function (q) { return q[1]; })), near = clamp(deep + 7, 32, 108), far = -4, L = near - far, Hh = Math.round(clamp(196 + L * 1.05, 226, 312)), sF = clamp(0.84 - L * 0.0034, 0.46, 0.74), k = (1 / sF - 1) / L, u = W * 0.97 / 68, v = (Hh - 26) / (L * sF);
    var pt = function (X, D, h) { var z = near - D, q = 1 / (1 + k * z); return [W / 2 + X * u * q, Hh - z * v * q - (h || 0) * u * q, q]; };
    var s = S(box, "svg", { viewBox: "0 0 " + W + " " + Hh, "class": "stp-svg", "aria-hidden": "true" }), defs = S(s, "defs", {}), f1 = function (n) { return n.toFixed(1); };
    var P = function (a) { return a.map(function (q) { var r = pt(q[0], q[1]); return f1(r[0]) + "," + f1(r[1]); }).join(" "); }, poly = function (a, fill) { S(s, "polygon", { points: P(a), fill: fill }); }, ln = function (a) { S(s, "polyline", { points: P(a), fill: "none", stroke: "#fff", "stroke-opacity": 0.5, "stroke-width": 1.3 }); };
    var sky = S(defs, "radialGradient", { id: id + "s", r: 0.9, cx: 0.5, cy: 0 }); [[0, "#24364d"], [0.55, "#0e1622"], [1, "#090d14"]].forEach(function (q) { S(sky, "stop", { offset: q[0], "stop-color": q[1] }); }); S(s, "rect", { width: W, height: Hh, fill: "url(#" + id + "s)" });
    poly([[-46, far], [46, far], [46, near], [-46, near]], "#124026");
    for (var d = 0, i = 0; d < near; d += 5.25, i++) poly([[-hw, d], [hw, d], [hw, Math.min(near, d + 5.25)], [-hw, Math.min(near, d + 5.25)]], i & 1 ? "#1a5c34" : "#1f6b3c");
    var arc = function (cy, r, a, b) { var o = []; for (var j = 0; j <= 24; j++) { var g = a + (b - a) * j / 24, D = cy + Math.sin(g) * r; if (D <= near) o.push([Math.cos(g) * r, D]); } if (o.length > 1) ln(o); }, bx = function (w, D) { ln([[-w, 0], [-w, D], [w, D], [w, 0]]); };
    ln([[-hw, near], [-hw, 0], [hw, 0], [hw, near]]); bx(20.16, 16.5); bx(9.16, 5.5); arc(11, 9.15, 0.645, Math.PI - 0.645); if (near > 52.5) ln([[-hw, 52.5], [hw, 52.5]]); arc(52.5, 9.15, 0, Math.PI * 2); if (near > 88.5) ln([[-20.16, near], [-20.16, 88.5], [20.16, 88.5], [20.16, near]]);
    // the goal stands up, with its net behind it
    var A = pt(-3.66, 0), B = pt(3.66, 0), A2 = pt(-3.66, 0, 2.44), B2 = pt(3.66, 0, 2.44), net = ""; for (i = 1; i < 8; i++) { var gx = A[0] + (B[0] - A[0]) * i / 8; net += "M" + f1(gx) + " " + f1(A2[1]) + "V" + f1(A[1]); } for (i = 1; i < 3; i++) net += "M" + f1(A[0]) + " " + f1(A2[1] + (A[1] - A2[1]) * i / 3) + "H" + f1(B[0]);
    S(s, "path", { d: net, stroke: "#fff", "stroke-opacity": 0.35, "stroke-width": 0.6, fill: "none" }); S(s, "path", { d: "M" + f1(A[0]) + " " + f1(A[1]) + "V" + f1(A2[1]) + "H" + f1(B2[0]) + "V" + f1(B[1]), stroke: "#fff", "stroke-width": 2.2, "stroke-linejoin": "round", fill: "none" });
    // the ball's way: each pass, and the ball between one touch and the next
    var seg = [], cur = null, dots = [], add = function (a, b, kind, e) { var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy); if (kind === "run" && l < 1) return; seg.push({ a: a, b: b, kind: kind, w: 5 + l, e: e }); };
    m.ev.forEach(function (e) { var a = M(e.x, e.y); if (cur) add(cur, a, "run"); cur = a; if (e.ball) { dots.push({ p: a, e: e, at: seg.length }); if (e.x2 != null) { var b = M(e.x2, e.y2); add(a, b, /^shot/.test(e.ty) ? "shot" : "pass", e); cur = b; } } });
    var g0 = M(m.goal.x, m.goal.y); add(cur, g0, "run"); var gy = typeof m.goal.gy === "number" ? m.goal.gy : 50, in0 = [M(100, clamp(gy, 45.4, 54.6))[0], 0], inh = typeof m.goal.gz === "number" ? clamp(m.goal.gz / 38, 0, 1) * 2.3 : 0.4; seg.push({ a: g0, b: in0, kind: "goal", w: 12 + g0[1], h: inh });
    var tot = seg.reduce(function (a, q) { return a + q.w; }, 0), early = Math.max(0, dots.length - 9), dy = S(s, "g", {}), top = S(s, "g", {}), ink = hlContrast(c.tint, "#111111") > 6 ? "#111" : "#fff";
    return function (T) {
      dy.textContent = ""; top.textContent = ""; var left = T * tot, ball = pt(seg[0].a[0], seg[0].a[1]), now = 0, firstSeg = early ? dots[early].at : 0;
      seg.forEach(function (q, j) {
        if (left <= 0 && j) return; var z = clamp(left / q.w, 0, 1); left -= q.w; now = j; var a = pt(q.a[0], q.a[1]), b = pt(q.a[0] + (q.b[0] - q.a[0]) * z, q.a[1] + (q.b[1] - q.a[1]) * z, q.h ? q.h * z : 0); ball = b;
        var run = q.kind === "run", win = q.kind === "goal", o = { d: "M" + f1(a[0]) + " " + f1(a[1]) + "L" + f1(b[0]) + " " + f1(b[1]), fill: "none", "stroke-linecap": "round", stroke: win ? "#FFD54A" : "#fff", "stroke-width": win ? 3.4 : run ? 1.8 : 2.4, "stroke-opacity": win ? 1 : j < firstSeg ? 0.3 : run ? 0.55 : 0.85 }; if (run) o["stroke-dasharray"] = "0.1 5"; S(dy, "path", o);
      });
      var used = [], done = T >= 1;
      dots.forEach(function (D, j) { if (D.at > now) return; var a = pt(D.p[0], D.p[1]); if (j < early) { S(dy, "circle", { cx: a[0], cy: a[1], r: 3, fill: c.tint, stroke: "#fff", "stroke-width": 0.8 }); return; }
        S(top, "circle", { cx: a[0], cy: a[1], r: 9, fill: c.tint, stroke: "#fff", "stroke-width": 1.4 }); S(top, "text", { x: a[0], y: a[1] + 3.9, "text-anchor": "middle", "font-size": 11, "class": "stp-pt", fill: ink }, String(j + 1)); used.push([a[0] - 10, a[1] - 10, a[0] + 10, a[1] + 10]); });
      if (!done) { S(top, "circle", { cx: ball[0], cy: ball[1], r: 4.6, fill: "#fff", stroke: "#0a0f17", "stroke-width": 1.4 }); return null; }
      var e = pt(g0[0], g0[1]), R = 17, fy = e[1] + R + 7; S(top, "circle", { cx: e[0], cy: e[1], r: 4, fill: "#FFD54A", stroke: "#0a0f17", "stroke-width": 1.2 }); S(top, "circle", { cx: ball[0], cy: ball[1], r: 3.6, fill: "#fff", stroke: "#0a0f17", "stroke-width": 1.2 });
      // the scorer's picture hangs just below the spot, so it never covers the goal; to the side when a dot is in the way
      var spot = [[0, 0], [R + 14, -8], [-R - 14, -8], [R + 20, 14], [-R - 20, 14]].map(function (o) { var x = clamp(e[0] + o[0], R + 4, W - R - 4), y = fy + o[1]; return { x: x, y: y, hit: used.filter(function (r) { return x + R > r[0] && x - R < r[2] && y + R > r[1] && y - R < r[3]; }).length }; }).sort(function (a, b) { return a.hit - b.hit; })[0];
      used.push([spot.x - R - 2, spot.y - R - 2, spot.x + R + 2, spot.y + R + 2], [A[0] - 4, A2[1] - 4, B[0] + 4, A[1] + 2], [Math.min(e[0], ball[0]) - 5, ball[1] - 4, Math.max(e[0], ball[0]) + 5, e[1] + 5]);
      // names: the scorer, who played the last ball and who started it, each where it covers nothing; the last two are left out when there's no room
      var name = function (x, y, r, tx, must) {
        var gr = S(top, "g", {}), te = S(gr, "text", { x: 0, y: 4.4, "font-size": must ? 13.5 : 12, "class": "stp-tag" }, tx), w = te.getBBox().width, h = 10, ok = null;
        [[r + 6, 0], [-r - 6 - w, 0], [-w / 2, r + 13], [-w / 2, -r - 13]].some(function (o, j2) { var X = x + o[0], Y = y + o[1], b = [X - 5, Y - h, X + w + 5, Y + h]; if (b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > Hh - 2) return false; if (used.some(function (q) { return b[2] > q[0] && b[0] < q[2] && b[3] > q[1] && b[1] < q[3]; })) return false; ok = [X, Y, b]; return true; });
        if (!ok && must) { var X0 = x > W / 2 ? x - r - 6 - w : x + r + 6; ok = [X0, y, [X0 - 5, y - h, X0 + w + 5, y + h]]; } if (!ok) { gr.remove(); return; }
        gr.insertBefore(S(gr, "rect", { x: -5, y: -h, width: w + 10, height: h * 2, rx: 4, fill: "#0a0f17", "fill-opacity": 0.84 }), te); gr.setAttribute("transform", "translate(" + f1(ok[0]) + " " + f1(ok[1]) + ")"); used.push(ok[2]); };
      name(spot.x, spot.y, R, c.last, true); var l = dots[dots.length - 1], f = dots[0], seen = {}; seen[m.goal.who] = 1;
      [l, f].forEach(function (D) { if (!D || !D.e.who || seen[D.e.who] || !c.nm[D.e.who]) return; seen[D.e.who] = 1; var a = pt(D.p[0], D.p[1]); name(a[0], a[1], D === f && early ? 3 : 9, scLast(c.nm[D.e.who])); });
      return { x: spot.x / W * 100, y: spot.y / Hh * 100 };
    };
  }
  function scgDraw(card, g, m, c, key) {
    var w = el("div", "stp"), box = el("div", "stp-f scg-f"), st = el("div", "stp-s"); w.appendChild(box); card.appendChild(w);
    var paint = scgScene(box, m, c, Math.min(430, Math.round(box.clientWidth) || 400));
    c.facts.forEach(function (x) { var d = el("div"), b = el("b", null, Array.isArray(x.n) ? String(x.n[0]) : x.n); if (Array.isArray(x.n)) b.appendChild(el("small", null, x.n[1])); d.appendChild(b); d.appendChild(el("span", null, x.t)); st.appendChild(d); });
    if (c.facts.length) w.appendChild(st);
    w.appendChild(el("p", "stp-n", "Solid lines are passes" + (m.ev.some(function (e) { return /^shot/.test(e.ty); }) ? " and shots" : "") + ", dots are the ball between touches. Every spot is ESPN\u2019s."));
    // it plays once when opened, two to four seconds, and carries on if an update redraws the page meanwhile
    var ms = Math.min(4200, 1500 + m.ev.length * 190), tick = function () {
      var t0 = SCG.t0[key], T = t0 ? Math.min(1, (Date.now() - t0) / ms) : 1, at = paint(T); if (T < 1 && box.isConnected) { requestAnimationFrame(tick); return; } delete SCG.t0[key];
      if (at) { var f = scFaceEl(g, c.side, c.P); f.classList.add("scg-me"); f.style.left = at.x + "%"; f.style.top = at.y + "%"; box.appendChild(f); scFaces(); } };
    tick();
  }
  // the button on every goal card this can draw (147-live-feed-soccer.js, after each time the cards are drawn)
  function scgCards(list, g, sum, ix) {
    var C = SCC[String(((sum || {}).header || {}).id || "")]; if (!C || !C.ids.length) return; var nm = scNames(sum), comp = (((sum.header || {}).competitions || [])[0] || {}).competitors || [];
    Array.prototype.forEach.call(list.querySelectorAll(".sc-play[data-id^=p]"), function (card) {
      var id = card.getAttribute("data-id").slice(1), G = C.by[id]; if (!G || !G.scoringPlay || card.querySelector(".stp-go")) return; var m = scgMove(C.ids, C.by, id), rows = card.querySelectorAll(".fd-pl"), row = rows[rows.length - 1]; if (!m || !row) return;
      var k = comp.filter(function (x) { return String((x.team || {}).id || "") === String(G.team.id); })[0]; if (!k || !nm[m.goal.who]) return; var sd = k.homeAway === "home" ? "home" : "away", key = g.id + " " + id, full = nm[m.goal.who];
      var c = { tint: stpTint(badgeColor(g, sd) || "#2a3442", g[sd + "Alt"]), nm: nm, last: scLast(full), side: m.goal.own ? (sd === "home" ? "away" : "home") : sd, P: ix[scNorm(full)] || { name: full }, facts: scgFacts(m, nm) };
      var b = el("button", "stp-go"), lab = el("span"); b.type = "button"; b.appendChild(lab); b.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>');
      var show = function () { var on = !!SCG.open[key], old = card.querySelector(".stp"); if (old) old.remove(); lab.textContent = on ? "Hide the goal" : "See the goal"; b.setAttribute("aria-expanded", on ? "true" : "false"); if (on) { try { scgDraw(card, g, m, c, key); } catch (e) { var bad = card.querySelector(".stp"); if (bad) bad.remove(); delete SCG.open[key]; b.remove(); } } };
      b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (SCG.open[key]) delete SCG.open[key]; else { SCG.open[key] = 1; if (!REDUCED) SCG.t0[key] = Date.now(); } show(); var w = card.querySelector(".stp"); if (w) w.scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" }); });
      row.classList.add("stp-row"); row.appendChild(b); show();
    });
  }
