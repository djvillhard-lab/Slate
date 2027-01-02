  // ---------- See the shot (DJ, Jan 1, 2027): a big basket drawn on a tilted court, basketball's version of See the play ----------
  // A button on the shooter's line of every made three and every basket with a banner. The spot is ESPN's own (hwXY, 144-hoops-words.js; its distance
  // agrees with ESPN's text within 2 feet on every shot of 88 games). The ball's arc is for looks. ESPN doesn't say where a pass came from, so none is
  // drawn. Uses See the play's drawing helpers, button and styles (156-see-the-play.js, 149-see-the-play.css). Notes: docs/pages/see-the-play.md.
  function shtFacts(g, sum, all, pl, sd, k, P, by, ix) {
    var out = [], pid = hpPid(pl), at = all.map(hpPid).indexOf(pid), tid = String((pl.team || {}).id || ""), id = function (p, i) { return String((((p.participants || [])[i] || {}).athlete || {}).id || ""); }, last = function (x) { return fdShort(x).replace(/^\S+\s+/, ""); };
    var w = fxWpPoints(sum), i = w.map(function (x) { return x.id; }).indexOf(pid), pc = function (h) { return Math.max(1, Math.min(99, Math.round((sd === "home" ? h : 1 - h) * 100))); };
    if (i > 0 && pc(w[i].h) - pc(w[i - 1].h) >= 2) out.push({ n: pc(w[i].h) + "%", t: abbr(g, sd) + " win chance, up from " + pc(w[i - 1].h) + "%", hot: 1, wp: 1 });
    var was = all.slice(0, at + 1).filter(function (p) { return p.shootingPlay && !hpFT(p); }), zone = hwSpot(pl, k.three), here = was.filter(function (p) { var q = hwShot(p); return id(p, 0) === P.id && q && q.three === k.three && hwSpot(p, k.three) === zone; }), hit = function (a) { return a.filter(function (p) { return p.scoringPlay; }).length; };
    if (zone && zone !== "way out" && here.length > 1) out.push({ n: [hit(here), "of " + here.length], t: last(P) + " from " + zone });
    if (by) { var two = was.filter(function (p) { return p.scoringPlay && id(p, 0) === P.id && id(p, 1) === by.id; }).length; if (two > 1) out.push({ n: String(two), t: "baskets by " + last(P) + " off " + fdPoss(last(by)) + " passes" }); }
    if (k.three) { var tm = was.filter(function (p) { var q = hwShot(p); return q && q.three && (id(p, 0) ? (ix[id(p, 0)] || {}).tid : "") === tid; }); if (tm.length > 1) out.push({ n: [hit(tm), "of " + tm.length], t: abbr(g, sd) + " on threes" }); }
    return out.slice(0, 3);
  }
  // the picture. Feet across from the middle, feet out from the basket, feet up. Returns paint(T), T from 0 (the release) to 1 (through the net)
  function shtScene(box, s, c, W) {
    var S = stpEl, id = "stp" + (++STP.n) + "_", Hh = Math.round(W * 0.6), svg = S(box, "svg", { viewBox: "0 0 " + W + " " + Hh, "class": "stp-svg", "aria-hidden": "true" }), defs = S(svg, "defs", {});
    var grad = function (n, a, stops) { a.id = id + n; var g = S(defs, a.r ? "radialGradient" : "linearGradient", a); stops.forEach(function (q) { S(g, "stop", { offset: q[0], "stop-color": q[1], "stop-opacity": q[2] == null ? 1 : q[2] }); }); return "url(#" + id + n + ")"; };
    var far = -5.25, near = Math.max(31, s.y + 7), L = near - far, sF = 0.66, k = (1 / sF - 1) / L, u = W * 0.97 / 50, topY = 66, v = (Hh - topY) / (L * sF);
    var pt = function (X, y, h) { var D = near - y, q = 1 / (1 + k * D); return [W / 2 + X * u * q, Hh - D * v * q - (h || 0) * u * 0.56 * q, q]; };
    var path = function (a) { return "M" + a.map(function (q) { var r = pt(q[0], q[1], q[2]); return r[0].toFixed(1) + " " + r[1].toFixed(1); }).join("L"); };
    var ring = function (cx, cy, r, a0, a1, h) { var o = []; for (var i = 0; i <= 40; i++) { var t = (a0 + (a1 - a0) * i / 40) * Math.PI / 180; o.push([cx + r * Math.cos(t), cy + r * Math.sin(t), h]); } return o; };
    var ln = function (a, f) { f.d = path(a); f.fill = f.fill || "none"; f.stroke = f.stroke || "#fff"; f["stroke-width"] = f["stroke-width"] || 1.7; f["stroke-opacity"] = f["stroke-opacity"] || 0.85; f["stroke-linejoin"] = "round"; return S(svg, "path", f); };
    S(svg, "rect", { width: W, height: Hh, fill: grad("bg", { r: 0.95, cx: 0.5, cy: 0 }, [[0, "#2a3a52"], [0.55, "#111a27"], [1, "#090d14"]]) });
    // the floor: wood with boards running to the basket, the paint in the shooting team's color
    S(svg, "path", { d: path([[-32, far - 4], [32, far - 4], [32, near], [-32, near]]) + "Z", fill: c.off }); S(svg, "path", { d: path([[-32, far - 4], [32, far - 4], [32, near], [-32, near]]) + "Z", fill: "#000", "fill-opacity": 0.35 });
    S(svg, "path", { d: path([[-25, far], [25, far], [25, near], [-25, near]]) + "Z", fill: grad("wd", { x1: 0, x2: 0, y1: 0, y2: 1 }, [[0, "#9a6a3c"], [1, "#c48d55"]]) });
    for (var X = -22.5; X < 25; X += 2.5) ln([[X, far], [X, near]], { stroke: "#5d3b1c", "stroke-width": 0.8, "stroke-opacity": 0.28 });
    var lane = c.nba ? 8 : 6, ft = 13.75, cx = c.nba ? 22 : 21.65, r3 = c.nba ? 23.75 : 22.15, yb = Math.sqrt(r3 * r3 - cx * cx), a3 = Math.asin(yb / r3) * 180 / Math.PI;
    S(svg, "path", { d: path([[-lane, far], [lane, far], [lane, ft], [-lane, ft]]) + "Z", fill: c.off, "fill-opacity": 0.82 });
    ln([[-lane, far], [-lane, ft], [lane, ft], [lane, far]], {}); ln(ring(0, ft, 6, 0, 180), {}); ln(ring(0, ft, 6, 180, 360), { "stroke-opacity": 0.4, "stroke-dasharray": "5 5" }); ln(ring(0, 0, 4, 0, 180), {});
    ln([[cx, far]].concat(ring(0, 0, r3, a3, 180 - a3), [[-cx, far]]), { "stroke-width": 2.2, "stroke-opacity": 0.95 });
    ln([[-25, near], [-25, far], [25, far], [25, near]], { "stroke-width": 2.2 });
    S(svg, "rect", { width: W, height: Hh, fill: grad("lt", { r: 0.75, cx: 0.5, cy: 0.42 }, [[0, "#fff", 0.1], [0.55, "#000", 0], [1, "#000", 0.38]]) });
    // the backboard and rim
    var gl = S(defs, "filter", { id: id + "ds", x: "-50%", y: "-50%", width: "200%", height: "200%" }); S(gl, "feDropShadow", { dx: 0, dy: 2, stdDeviation: 2.5, "flood-color": "#000", "flood-opacity": 0.55 });
    var rim = function (to, front) { var a = ring(0, 0, 0.95, front ? 0 : 180, front ? 180 : 360, 10); S(to, "path", { d: path(a), fill: "none", stroke: "#ff6a2b", "stroke-width": 2.6, "stroke-linecap": "round" }); };
    S(svg, "path", { d: path([[0, -5, 0], [0, -4, 9.5]]), stroke: "#64748b", "stroke-width": 4, fill: "none" });
    S(svg, "path", { d: path([[-3.4, -1.25, 9.2], [3.4, -1.25, 9.2], [3.4, -1.25, 13], [-3.4, -1.25, 13]]) + "Z", fill: "#dbe7f5", "fill-opacity": 0.24, stroke: "#fff", "stroke-width": 1.8 });
    S(svg, "path", { d: path([[-1, -1.25, 10.1], [1, -1.25, 10.1], [1, -1.25, 11.6], [-1, -1.25, 11.6]]) + "Z", fill: "none", stroke: "#fff", "stroke-width": 1.3 }); rim(svg, false);
    var mid = S(svg, "g", {}), net = S(svg, "g", {}), nd = ""; [-0.95, -0.5, 0, 0.5, 0.95].forEach(function (x) { var a = pt(x, 0.3, 10), b = pt(x * 0.55, 0.3, 8.3); nd += "M" + a[0] + " " + a[1] + "L" + b[0] + " " + b[1]; }); S(net, "path", { d: nd, stroke: "#fff", "stroke-opacity": 0.75, "stroke-width": 1, fill: "none" }); rim(net, true);
    // the shooter on the spot
    var p0 = pt(s.x, s.y), R = 19, g = S(svg, "g", { filter: "url(#" + id + "ds)" });
    var fx = Math.max(R + 6, Math.min(W - R - 6, p0[0])), fy = Math.min(Hh - R - 6, p0[1] + R + 7), P = c.who;
    S(mid, "ellipse", { cx: p0[0], cy: p0[1], rx: 15, ry: 7.5, fill: c.tint, "fill-opacity": 0.35, stroke: c.tint, "stroke-width": 2.2 });
    g.setAttribute("transform", "translate(" + fx + " " + fy + ")"); S(g, "circle", { r: R + 3, fill: c.tint }); S(g, "circle", { r: R, fill: c.off });
    var num = function () { S(g, "text", { "text-anchor": "middle", y: R * 0.38, "font-size": R, "class": "stp-pt", fill: fdNumInk(c.off) }, String(P.jer || "")); };
    if (!P.id || FD_FACE[P.id] === 0) num(); else { var cp = S(defs, "clipPath", { id: id + "c" }); S(cp, "circle", { r: R }); var im = S(g, "image", { href: "https://a.espncdn.com/combiner/i?img=/i/headshots/" + c.dir + "/players/full/" + P.id + ".png&w=96&h=70", x: -R * 1.42, y: -R * 0.98, width: R * 2.84, height: R * 2.07, preserveAspectRatio: "xMidYMin slice", "clip-path": "url(#" + id + "c)" }); im.addEventListener("error", function () { FD_FACE[P.id] = 0; im.remove(); num(); }); }
    var right = fx < W * 0.62, tg = S(svg, "g", {}), tx = S(tg, "text", { x: fx + (right ? 1 : -1) * (R + 13), y: fy + 4.5, "font-size": 13.5, "class": "stp-tag", "text-anchor": right ? "start" : "end" }, c.label), bb = tx.getBBox(); tg.insertBefore(S(tg, "rect", { x: bb.x - 7, y: fy - 11, width: bb.width + 14, height: 22, rx: 4, fill: "#0a0f17", "fill-opacity": 0.84 }), tx);
    // the ball: out of the hands at 7 feet, over the rim's front, through the net
    var rel = s.d < 3 ? 9 : 7, pk = 15 + Math.min(5, s.d * 0.14), arc = function (t) { var h = rel + (10 - rel) * t + 4 * (pk - (rel + 10) / 2) * t * (1 - t); return [s.x * (1 - t), s.y * (1 - t), h]; }, over = S(svg, "g", {});
    svg.insertBefore(over, net);
    return function (T) {
      over.textContent = ""; var t = Math.min(1, T / 0.85), a = [], sh = []; for (var j = 0; j <= 30; j++) { var q = arc(j / 30 * t); a.push(q); sh.push([q[0], q[1], 0]); }
      S(over, "path", { d: path(sh), fill: "none", stroke: "#000", "stroke-opacity": 0.26, "stroke-width": 4, "stroke-linecap": "round" });
      S(over, "path", { d: path(a), fill: "none", stroke: c.tint, "stroke-opacity": 0.4, "stroke-width": 8, "stroke-linecap": "round" }); S(over, "path", { d: path(a), fill: "none", stroke: "#fff", "stroke-width": 2.8, "stroke-linecap": "round" });
      var b = arc(t); if (T > 0.85) b = [0, 0.2, 10 - (T - 0.85) / 0.15 * 1.6]; var z = pt(b[0], b[1], b[2]), bg = S(over, "g", { transform: "translate(" + z[0] + " " + z[1] + ")" });
      S(bg, "circle", { r: 6.4, fill: "#e8772e", stroke: "#4a2108", "stroke-width": 1 }); S(bg, "path", { d: "M-6.4 0H6.4M0 -6.4V6.4M-4.6 -4.4Q-1.6 0 -4.6 4.4M4.6 -4.4Q1.6 0 4.6 4.4", fill: "none", stroke: "#4a2108", "stroke-width": 0.9 });
    };
  }
  function shtCards(body, g, sum) {
    if (BX_SPORT[g.league] !== "bball") return;
    var all = null, by = null, ix = null, side = {};
    Array.prototype.forEach.call(body.querySelectorAll(".fd-list .hp-play.fd-k-score[data-id]"), function (card) {
      if (card.querySelector(".stp-go")) return;
      if (!all) { all = hwFold(hpOrder((sum.allPlays || sum.plays || []).filter(function (p) { return p && (p.id || p.sequenceNumber); }))); by = {}; all.forEach(function (p) { by[hpPid(p)] = p; }); ix = hpIndex(sum); (((((sum.header || {}).competitions || [])[0] || {}).competitors) || []).forEach(function (k) { side[String((k.team || {}).id || "")] = k.homeAway === "home" ? "home" : "away"; }); }
      var pid = card.getAttribute("data-id"), pl = by[pid], s = pl && pl.scoringPlay && !hpFT(pl) && hwXY(pl), k = s && hwShot(pl), rd = k && hpRead(pl, ix), row = card.querySelector(".fd-pl"), sd = side[String(((pl || {}).team || {}).id || "")];
      if (!rd || !rd.P || !row || !sd || !(k.three || card.querySelector(".fd-ban")) || s.d > 60) return;
      var oc = badgeColor(g, sd) || "#2a3442", key = g.id + " " + pid, c = { off: oc, tint: stpTint(oc, g[sd + "Alt"]), nba: g.league === "nba" || g.league === "wnba", dir: BX_HEAD[g.league], who: rd.P, label: fdShort(rd.P).replace(/^\S+\s+/, "") + ", " + Math.round(s.d) + " ft" }, facts = []; try { facts = shtFacts(g, sum, all, pl, sd, k, rd.P, rd.P2, ix); } catch (e) {}
      var b = el("button", "stp-go"), lab = el("span"); b.type = "button"; b.appendChild(lab); b.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>');
      var draw = function () {
        var w = el("div", "stp"), box = el("div", "stp-f"), st = el("div", "stp-s"); w.appendChild(box); card.appendChild(w);
        var paint = shtScene(box, s, c, Math.min(430, Math.round(box.clientWidth) || 400));
        facts.forEach(function (x) { var d = el("div", x.hot ? "hot" : ""), n = el("b", null, Array.isArray(x.n) ? String(x.n[0]) : x.n); if (Array.isArray(x.n)) n.appendChild(el("small", null, x.n[1])); d.appendChild(n); d.appendChild(el("span", null, x.t)); st.appendChild(d); }); if (facts.length) w.appendChild(st);
        w.appendChild(el("p", "stp-n", "The spot is ESPN\u2019s. The ball\u2019s path is drawn for looks." + (facts.some(function (x) { return x.wp; }) ? " Win chance is ESPN\u2019s." : "")));
        var tick = function () { var t0 = STP.t0[key], T = t0 ? Math.min(1, (Date.now() - t0) / 1300) : 1; paint(T); if (T < 1 && box.isConnected) requestAnimationFrame(tick); else if (T >= 1) delete STP.t0[key]; }; tick();
      };
      var show = function () { var on = !!STP.open[key], old = card.querySelector(".stp"); if (old) old.remove(); lab.textContent = on ? "Hide the shot" : "See the shot"; b.setAttribute("aria-expanded", on ? "true" : "false"); if (on) { try { draw(); } catch (e) { var bad = card.querySelector(".stp"); if (bad) bad.remove(); delete STP.open[key]; b.remove(); } } };
      b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (STP.open[key]) delete STP.open[key]; else { STP.open[key] = 1; if (!REDUCED) STP.t0[key] = Date.now(); } show(); var w = card.querySelector(".stp"); if (w) w.scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" }); });
      row.classList.add("stp-row"); row.appendChild(b); show();
    });
  }
