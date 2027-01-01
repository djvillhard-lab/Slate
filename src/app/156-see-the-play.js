  // ---------- See the play (4.45.0, DJ, Dec 31, 2026): a football touchdown or big gain drawn on a tilted night field, in the Live feed ----------
  // A "See the play" button on the scorer's line opens it. Everything measured comes from ESPN's play text: the snap, the yards, shotgun, the
  // side of the field or the gap, and (college) where it was caught. The arc and the run's path are only drawn for looks, and the line under
  // the field says what ESPN doesn't give. Nothing is drawn for a formation or another receiver. A text this can't read gets no button.
  // Notes: docs/pages/see-the-play.md. Check on real games: node scripts/seeplay_check.js
  var STP = { open: {}, t0: {}, n: 0 };
  // one play's text in parts, or null when there isn't enough to draw: a touchdown throw or run, or (4.66.0, DJ: "Can we do see the play for big
  // plays as well?") a gain of 20+ that ended short of the end zone. y = where it was snapped, e = where it ended, both in yards from the goal line.
  // A short text, a lateral or fumble on the way, or a flag that changed the yards gets nothing
  // VER: the NFL's interceptions too. Its text gives the side, where it was picked off and the return; college's gives no side, so those get nothing.
  // e is then where the return ended, back toward the passer's goal line (100 = a pick six), and ESPN's own end spot has to agree with the text
  function stpPick(pl, y, goal) {
    var t = fdRev(pl.text).replace(/\s+/g, " "), m = /[A-Z][A-Za-z]{0,2}\.[A-Z][^.]*? pass (?:short|deep) (left|right|middle)\b.*? INTERCEPTED by ([^(\[]+?) (?:[(\[][^)\]]*[)\]] )*at (?:[A-Z]{2,3} )?(-?\d+)\. .*? for (?:(-?\d+) yards?|no gain)/.exec(t), r = m ? Number(m[4] || 0) : 0, e = 100 - Number((pl.end || {}).yardsToEndzone), c = e - r;
    if (!m || /fumble|lateral|muff|no play|nullified|penalty(?!.*declined)/i.test(t) || !(y >= 1 && e > 0 && e <= 100 && r >= 0 && c > -10) || c !== Number(m[3]) && 100 - c !== Number(m[3])) return null;
    return { kind: "pass", int: m[2].replace(/^.*?\./, ""), by: /^(\w+)\.(\S+)/.exec(m[0]), y: y, e: e, cy: c, n: Math.max(y, e) - c, dir: m[1], shot: /\bshotgun\b/i.test(t.slice(0, m.index + 1)), gain: goal };
  }
  function stpRead(pl) {
    var ty = String((pl.type || {}).text || ""), st = pl.start || {}, y = Number(st.yardsToEndzone), pass = /^Pass/i.test(ty), td = /^(Pass|Rush)ing Touchdown/i.test(ty), n = td ? y : Number(pl.statYardage);
    var goal = !/goal/i.test(st.downDistanceText || st.shortDownDistanceText || "") && Number(st.distance) < y ? Math.max(0, Number(st.distance)) : 0;
    if (/Interception/i.test(ty)) return stpPick(pl, y, goal);
    if (!td && (!/^(Rush|Pass Reception)$/i.test(ty) || !(n >= 20 && n < y)) || !(y >= 1 && y <= 99)) return null;
    var t = fdRev(pl.text).replace(/\s+/g, " "), cut = t.search(td ? /TOUCHDOWN/i : /PENALTY|The previous play|$/); if (cut < 0) return null;
    t = t.slice(0, cut); if (/fumble|lateral|muff|intercept|no play|nullified|sacked/i.test(t)) return null;
    var o = { kind: pass ? "pass" : "run", td: td, y: y, n: n, e: y - n, cy: null }, NM = "(?:#\\d+ )?[A-Z][A-Za-z]{0,2}\\.(?:St\\. ?)?[A-Z][A-Za-z'\\-. ]*?(?:, (?:Jr|Sr)\\.?)?", AT = "(?: (?:to|(?:pushed |ran )?(?:ob|out of bounds) at) (?:[A-Z]{2,3} )?\\d{1,2})?", m;
    if (pass) {
      if (!(m = new RegExp(NM + " pass (?:complete )?(?:short|deep) (left|right|middle) to " + NM + "(?: caught at ([A-Za-z& ]+?) ?(\\d{1,2}),?)?" + AT + " for (\\d+) yards?(?: gain)?(?: to the ([A-Za-z& ]+?) ?(\\d\\d)\\b)?").exec(t))) return null;
      o.dir = m[1].toLowerCase(); if (Number(m[4]) !== n) return null;
      // the catch spot counts from the goal line when it's on the defense's side: the same letters as the spot the play ended at, when that was on their side
      if (m[2] && m[5] && o.e !== 50) { var c = Number(m[3]), theirs = (m[2].toUpperCase() === m[5].toUpperCase()) === (Number(m[6]) === o.e); c = theirs ? c : 100 - c; if (c >= o.e) o.cy = c; }
    } else {
      if (!(m = new RegExp(NM + " (?:scrambles |rush |rushes )?(?:(left|right) (end|tackle|guard)|up the middle|(left|right|middle))" + AT + " for (\\d+) yards?").exec(t))) return null;
      o.dir = (m[1] || m[3] || "middle").toLowerCase(); o.gap = m[2] || ""; if (Number(m[4]) !== n) return null;
    }
    o.shot = /\bshotgun\b/i.test(t.slice(0, m.index + 1));
    o.gain = goal;
    return o;
  }
  function stpSpot(o, y) { return y === 50 ? "50" : y > 50 ? o.offA + " " + (100 - y) : o.defA + " " + y; }
  // 4.65.2 (DJ: "Find something better to show beneath the graphic"): what the card and the drawing don't already say, up to three. How far the
  // touchdown moved ESPN's win chance (its number for the play has the kick or two-point try in it), the biggest gain that set it up, then the
  // yards after the catch (college) or the third and fourth downs converted on the way. All from the summary the feed was drawn from, so a delay
  // holds here too. One that has nothing to say is left out.
  function stpFacts(o, g, sum, pl, sd, ix) {
    var out = [], pid = String(pl.id || ""), tid = String(((pl.start || {}).team || {}).id || ""), dr = sum.drives || {}, yd = function (n) { return [n, n === 1 ? "yd" : "yds"]; };
    var w = fxPer(pl) > 4 ? [] : fxWpPoints(sum), i = w.map(function (x) { return x.id; }).indexOf(pid), pc = function (h) { return Math.max(1, Math.min(99, Math.round((sd === "home" ? h : 1 - h) * 100))); };
    if (i > 0 && pc(w[i].h) > pc(w[i - 1].h)) { var two = /two-point|(?:rush|pass) attempt/i.test(String(pl.text || "")); out.push({ n: pc(w[i].h) + "%", t: abbr(g, sd) + " win chance" + (two ? " after the two-point try" : "") + ", up from " + pc(w[i - 1].h) + "%", hot: 1, wp: 1 }); }
    var d = (dr.previous || []).concat(dr.current ? [dr.current] : []).filter(function (x) { return x && (x.plays || []).some(function (p) { return String(p.id) === pid; }); })[0], seen = {};
    var ps = ((d && d.plays) || []).filter(function (p) { var k = String(p.id || ""); if (seen[k] || !((p.start || {}).down > 0) || /^Timeout/.test((p.type || {}).text) || String(((p.start || {}).team || {}).id || "") !== tid) return false; return (seen[k] = true); }), at = ps.map(function (p) { return String(p.id); }).indexOf(pid);
    var big = null, conv = 0;
    ps.slice(0, Math.max(0, at)).forEach(function (p, j) {
      if (/PENALTY|no play|nullified|fumble/i.test(String(p.text || ""))) return; var y = Number(p.statYardage) || 0;
      if (/^(Rush|Pass Reception)$/i.test(String((p.type || {}).text || "")) && y >= 10 && (!big || y > big.y)) big = { y: y, p: p };
      if (p.start.down > 2 && ps[j + 1].start.down === 1) conv++;
    });
    if (o.td && big && big.y >= o.n) {
      var who = {}; try { fdRead(big.p, ix).ps.forEach(function (x) { if (x.P && !who[x.k]) who[x.k] = fdShort(x.P).replace(/^\S+\s+/, ""); }); } catch (e) {}
      var t = who.passing && who.receiving ? who.passing + " to " + who.receiving : who.receiving ? who.receiving + " catch" : who.rushing ? who.rushing + " run" : who.passing ? who.passing + " pass" : "";
      out.push({ n: yd(big.y), t: t ? t + ", biggest play of the drive" : "Biggest play of the drive" }); }
    if (o.cy != null && o.cy - o.e >= 5) out.push({ n: yd(o.cy - o.e), t: o.last + " after the catch" });
    // a big gain: the score it set up on the same drive, once that's in the feed
    // an interception: the same for the other team's drive that follows, in the same half
    if (o.int) { var all = fxPlays(sum), a0 = all.map(function (p) { return String(p.id); }).indexOf(pid), off; ps = o.e === 100 || a0 < 0 ? [] : all.slice(a0 + 1).filter(function (p) { var k = String(p.id || ""); if (seen[k] || !((p.start || {}).down > 0) || /^Timeout/.test((p.type || {}).text)) return false; off = off || String((p.start.team || {}).id) === tid || fxPer(p) > 2 !== fxPer(pl) > 2; return !off && (seen[k] = true); }); at = -1; }
    if (!o.td) ps.slice(at + 1).some(function (p, j) { var sc = p.scoringPlay && /^(?:Pass|Rush)ing (T)ouch|^(F)ield Goal Good/i.exec(p.type.text); if (sc) out.push({ n: sc[1] ? "TD" : "FG", t: "Scored " + (j ? j + 1 + " plays later" : "on the next play") }); return sc; });
    else if (out.length < 3 && (conv > 1 || conv && out.length < 2)) out.push({ n: String(conv), t: (conv > 1 ? "conversions" : "conversion") + " on third or fourth down" });
    return out;
  }
  // a team color that stands out on the grass: its first color, its second, or the first lightened. Green teams never get plain green
  function stpTint(a, b) {
    var ok = function (c) { if (!hexOk(c)) return false; var n = parseInt(c.slice(1), 16), r = n >> 16, g = n >> 8 & 255, bl = n & 255; return lum(c) >= 0.3 && !(g > r * 1.15 && g > bl * 1.15); };
    if (ok(a)) return a; if (ok(b)) return b; if (!hexOk(a)) return "#ffffff";
    var n = parseInt(a.slice(1), 16), k = 0.55, mix = function (v) { return Math.round(v + (255 - v) * k); };
    return "#" + [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return ("0" + mix(v).toString(16)).slice(-2); }).join("");
  }
  function stpEl(p, t, a, tx) { var e = document.createElementNS("http://www.w3.org/2000/svg", t); for (var k in a) e.setAttribute(k, a[k]); if (tx != null) e.textContent = tx; p.appendChild(e); return e; }
  // the whole picture. Returns paint(T): T from 0 (the snap) to 1 (in the end zone)
  function stpScene(box, o, c, W) {
    var S = stpEl, id = "stp" + (++STP.n) + "_", Hh = Math.round(Math.max(186, Math.min(226, 178 + o.n * 0.62))), clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, lerp = function (a, b, t) { return a + (b - a) * t; };
    var s = S(box, "svg", { viewBox: "0 0 " + W + " " + Hh, "class": "stp-svg", "aria-hidden": "true" }), defs = S(s, "defs", {});
    var grad = function (into, n, a, stops) { a.id = id + n; var g = S(into, a.r ? "radialGradient" : "linearGradient", a); stops.forEach(function (q) { S(g, "stop", { offset: q[0], "stop-color": q[1], "stop-opacity": q[2] == null ? 1 : q[2] }); }); return "url(#" + id + n + ")"; };
    // the camera: a point on the field (yards across from the middle, yards to the goal line, yards up in the air) to a point on the screen
    var hw = 26.67, top = o.int ? o.cy : o.e, far = top > 12 ? top - 11 : -10, back = o.n > 45 ? 11 : 12, near = Math.min(o.e === 100 ? 110 : 112, Math.max(o.y, o.cy || 0, o.e) + back), L = near - far, sF = clamp(0.8 - L * 0.0032, 0.47, 0.74), k = (1 / sF - 1) / L, u = W * 0.985 / 53.33, v = (Hh - 20) / (L * sF);
    var pt = function (X, y, h) { var D = near - y, q = 1 / (1 + k * D); return [W / 2 + X * u * q, Hh - D * v * q - (h || 0) * u * 0.62 * q, q]; };
    var poly = function (a, f) { f.points = a.map(function (q) { var r = pt(q[0], q[1]); return r[0].toFixed(1) + "," + r[1].toFixed(1); }).join(" "); return S(s, "polygon", f); };
    var line = function (x1, y1, x2, y2, f) { var a = pt(x1, y1), b = pt(x2, y2); f.x1 = a[0]; f.y1 = a[1]; f.x2 = b[0]; f.y2 = b[1]; if (!f.stroke) f.stroke = "#fff"; return S(s, "line", f); };
    // a letter painted on the grass takes the field's own slant where it lies
    var paintOn = function (str, X, y, size, f) { var a = pt(X, y), dx = pt(X + 1, y), dy = pt(X, y + 1); f.transform = "matrix(" + [(dx[0] - a[0]) / 10, (dx[1] - a[1]) / 10, (dy[0] - a[0]) / 10, (dy[1] - a[1]) / 10, a[0], a[1]].join(" ") + ")"; f["font-size"] = size * 10; f["text-anchor"] = "middle"; f.y = size * 3.5; f["class"] = "stp-pt"; return S(s, "text", f, str); };
    S(s, "rect", { width: W, height: Hh, fill: grad(defs, "sky", { r: 0.9, cx: 0.5, cy: 0 }, [[0, "#24364d"], [0.55, "#0e1622"], [1, "#090d14"]]) });
    var lamp = grad(defs, "fl", { r: 0.5 }, [[0, "#dce9ff", 0.55], [1, "#dce9ff", 0]]); [0.1, 0.9].forEach(function (x) { S(s, "ellipse", { cx: W * x, cy: 0, rx: 70, ry: 26, fill: lamp }); });
    poly([[-30, far - 0.8], [30, far - 0.8], [30, near], [-30, near]], { fill: "#124026" });
    var y, i;
    var y0 = Math.max(0, far), y5 = Math.ceil((y0 + 0.01) / 5) * 5; for (y = y5 - 5; y < near; y += 5) { var b5 = Math.min(near, y + 5), a5 = Math.max(y0, y); poly([[-hw, a5], [hw, a5], [hw, b5], [-hw, b5]], { fill: (y / 5) & 1 ? "#1a5c34" : "#21703f" }); }
    if (o.e === 100) { poly([[-hw, 100], [hw, 100], [hw, near], [-hw, near]], { fill: c.off }); line(-hw, 100, hw, 100, { "stroke-width": 2.6 }); }  // a pick six ends in the passer's own
    // the end zone: the defense's color and name, painted away from where the scorer ends up
    var X = o.kind === "pass" ? { left: -17.78, middle: 0, right: 17.78 }[o.dir] : { left: -1, middle: 0, right: 1 }[o.dir] * (o.gap === "end" ? 12 : o.gap === "tackle" ? 4.8 : o.gap === "guard" ? 2.4 : 7.8), wide = Math.abs(X) > 11;
    if (far < 0) { poly([[-hw, -10], [hw, -10], [hw, 0], [-hw, 0]], { fill: c.def }); poly([[-hw, -10], [hw, -10], [hw, 0], [-hw, 0]], { fill: grad(defs, "ez", { x1: 0, x2: 0, y1: 0, y2: 1 }, [[0, "#000", 0.32], [1, "#000", 0.05]]) });
    var nm = String(c.name || "").toUpperCase().split(""), cv = null; try { cv = document.createElement("canvas").getContext("2d"); cv.font = "900 100px " + getComputedStyle(document.body).fontFamily; } catch (e) { cv = null; }
    var ww = nm.map(function (ch) { return cv ? cv.measureText(ch).width / 100 : 0.7; }), tot = ww.reduce(function (a, b) { return a + b; }, 0) + Math.max(0, nm.length - 1) * 0.12, sz = Math.min(7, (wide ? 33 : 20) / Math.max(1, tot)), xx = (X > 1 || !X ? -1 : 1) * (wide ? 6 : 15) - tot * sz / 2;
    var ink = hexOk(c.defAlt) && hlContrast(c.defAlt, c.def) > 3 ? c.defAlt : hlContrast("#ffffff", c.def) > 2.4 ? "#ffffff" : "#111111";
    nm.forEach(function (ch, j) { if (ch !== " ") paintOn(ch, xx + ww[j] * sz / 2, -5, sz, { fill: ink, "fill-opacity": 0.92 }); xx += (ww[j] + 0.12) * sz; }); }
    for (y = y5; y < near; y += 5) line(-hw, y, hw, y, { "stroke-opacity": y % 10 ? 0.28 : 0.6, "stroke-width": (y % 10 ? 0.9 : 1.3) * pt(0, y)[2] + 0.15 });
    // the hash marks, one path: the NFL's sit closer together than college's
    var hx = c.nfl ? 3.08 : 6.67, hd = ""; for (y = Math.ceil(y0) + 1; y < near; y++) if (y % 5) [-hx, hx, 0.9 - hw, hw - 0.9].forEach(function (x) { var a = pt(x - 0.45, y), b = pt(x + 0.45, y); hd += "M" + a[0].toFixed(1) + " " + a[1].toFixed(1) + "H" + b[0].toFixed(1); });
    S(s, "path", { d: hd, stroke: "#fff", "stroke-opacity": 0.34, "stroke-width": 0.8, fill: "none" });
    for (y = Math.ceil(Math.max(10, far + 4) / 10) * 10; y < near - 3 && y < 100; y += 10) [-12.4, 12.4].forEach(function (x) { paintOn(String(y > 50 ? 100 - y : y), x, y, 4.4, { fill: "#fff", "fill-opacity": 0.5 }); });
    [[-hw, far, -hw, near], [hw, far, hw, near]].concat(far < 0 ? [[-hw, -10, hw, -10]] : []).forEach(function (a) { line(a[0], a[1], a[2], a[3], { "stroke-opacity": 0.85, "stroke-width": 1.6 }); }); if (far < 0) line(-hw, 0, hw, 0, { "stroke-width": 2.6 });
    else S(s, "rect", { width: W, height: 62, fill: grad(defs, "fd", { x1: 0, x2: 0, y1: 0, y2: 1 }, [[0.3, "#111b2a"], [1, "#111b2a", 0]]) });  // the field goes on past the picture: it fades out
    S(s, "rect", { width: W, height: Hh, fill: grad(defs, "lt", { r: 0.75, cx: 0.5, cy: 0.38 }, [[0, "#fff", 0.1], [0.55, "#000", 0], [1, "#000", 0.34]]) });
    // the third of the field ESPN names, lit. With no catch spot it takes the team's color all the way in, so no one point looks like the catch
    var pass = o.kind === "pass", unk = pass && o.cy == null;
    if (pass) { var fr = Math.max(o.y, o.cy || 0); poly([[X - 8.6, top], [X + 8.6, top], [X + 8.6, fr], [X - 8.6, fr]], { fill: grad(defs, "ln", { gradientUnits: "userSpaceOnUse", x1: 0, x2: 0, y1: pt(X, fr)[1], y2: pt(X, top)[1] }, unk ? [[0, c.tint, 0.2], [1, c.tint, 0.72]] : [[0, "#fff", 0.2], [1, "#fff", 0.08]]) }); }
    line(-hw, o.y, hw, o.y, { stroke: "#4C9BF5", "stroke-width": 7, "stroke-opacity": 0.22 }); line(-hw, o.y, hw, o.y, { stroke: "#4C9BF5", "stroke-width": 2.6 });
    if (o.gain) line(-hw, o.y - o.gain, hw, o.y - o.gain, { stroke: "#F5C518", "stroke-width": 2.2 });
    var gl = S(defs, "filter", { id: id + "gl", x: "-50%", y: "-50%", width: "200%", height: "200%" }); S(gl, "feGaussianBlur", { stdDeviation: 4 });
    var ds = S(defs, "filter", { id: id + "ds", x: "-50%", y: "-50%", width: "200%", height: "200%" }); S(ds, "feDropShadow", { dx: 0, dy: 2, stdDeviation: 2.5, "flood-color": "#000", "flood-opacity": 0.55 });
    // what moves sits in its own layer; the two faces are made once and only moved, so their pictures never load twice
    var dy = S(s, "g", {}), faces = S(s, "g", {}), tags = S(s, "g", {}), qy = o.y + (o.shot ? 5.5 : 3.2), end = o.td ? -3.6 : o.e === 100 ? 103.6 : o.e, from = !pass ? qy + 1 : o.td || Math.abs(o.cy - o.e) >= 2 ? o.cy : null, drift = o.int && !X ? 10 : 0, tEnd = unk ? 0.55 : 0.5;
    var face = function (r, P, ring, w, fill) {
      var g = S(faces, "g", { filter: "url(#" + id + "ds)" }), n = id + "c" + (++STP.n); S(g, "circle", { r: r + w, fill: ring }); S(g, "circle", { r: r, fill: fill });
      var num = function () { S(g, "text", { "text-anchor": "middle", y: r * 0.38, "font-size": r * 1.05, "class": "stp-pt", fill: fdNumInk(fill) }, String(P && P.jer || "")); };
      if (!P || !P.id || FD_FACE[P.id] === 0) { num(); return g; }
      var cp = S(defs, "clipPath", { id: n }); S(cp, "circle", { r: r });
      var im = S(g, "image", { href: "https://a.espncdn.com/combiner/i?img=/i/headshots/" + c.dir + "/players/full/" + P.id + ".png&w=96&h=70", x: -r * 1.42, y: -r * 0.98, width: r * 2.84, height: r * 2.07, preserveAspectRatio: "xMidYMin slice", "clip-path": "url(#" + n + ")" });
      im.addEventListener("error", function () { FD_FACE[P.id] = 0; im.remove(); num(); }); return g; };
    var R = 20, qb = pass ? face(12, c.qb, "#fff", 1.5, c.off) : null, him = face(R, c.who, c.tint, 3, c.run);
    if (qb) { var q0 = pt(0, qy + 0.4); qb.setAttribute("transform", "translate(" + q0[0] + " " + q0[1] + ")"); }
    var pill = function (x, y0, t, left, big) { var g = S(tags, "g", {}), e = S(g, "text", { x: x, y: y0 + 4.6, "font-size": big ? 14 : 12.5, "class": "stp-tag", "text-anchor": left ? "end" : "start" }, t), b = e.getBBox(), bx0 = b.x - 7, bw = b.width + 14; g.insertBefore(S(g, "rect", { x: bx0, y: y0 - 11, width: bw, height: 22, rx: 4, fill: "#0a0f17", "fill-opacity": 0.84 }), e);
      var ov = bx0 < 4 ? 4 - bx0 : bx0 + bw > W - 4 ? W - 4 - bx0 - bw : 0; if (ov) g.setAttribute("transform", "translate(" + ov + " 0)"); };
    var ty = unk ? o.e + o.n * 0.45 : pass ? (o.cy === 0 ? -4 : o.cy) : 0, hm = clamp((qy - ty) * 0.2, 1.5, 12), gx = unk ? X * 0.8 : X, ground = function (t) { return pt(lerp(0, gx, t), lerp(qy, ty, t)); }, arc = function (t) { return pt(lerp(0, gx, t), lerp(qy, ty, t), 4 * hm * t * (1 - t) + 1.2 * (1 - t)); };
    var path = function (q) { return "M" + q.map(function (z) { return z[0].toFixed(1) + " " + z[1].toFixed(1); }).join("L"); }, bIn = hlContrast(c.tint, "#111111") > 6 ? "#111" : "#fff";
    return function (T) {
      dy.textContent = ""; tags.textContent = "";
      var thr = pass ? clamp(T / 0.5, 0, 1) : 1, run = pass ? clamp((T - 0.5) / 0.5, 0, 1) : clamp(T, 0, 1), head = null, j, n = 26, done = T >= 1;
      // the run: a ribbon in the team's color that brightens toward the scorer
      if (from && run > 0) {
        var pts = []; for (j = 0; j <= n; j++) { var yy = lerp(from, end, j / n * run), xr = X; if (!pass) { var e = clamp((from - yy) / (from - o.y + 2), 0, 1); xr = X * e * e * (3 - 2 * e); } pts.push([xr + drift * j / n * run, yy]); }
        var l1 = [], r1 = []; pts.forEach(function (q, i2) { var a = pt(q[0], q[1]), b = pt.apply(null, pts[Math.min(n, i2 + 1)]), z = pt.apply(null, pts[Math.max(0, i2 - 1)]), dx = b[0] - z[0], dy2 = b[1] - z[1], l = Math.sqrt(dx * dx + dy2 * dy2) || 1, w = 15 * a[2]; l1.push([a[0] + dy2 / l * w, a[1] - dx / l * w * 0.9]); r1.unshift([a[0] - dy2 / l * w, a[1] + dx / l * w * 0.9]); });
        var d = path(l1.concat(r1)) + "Z", fill = grad(dy, "rb", { gradientUnits: "userSpaceOnUse", x1: 0, x2: 0, y1: pt(X, from)[1], y2: pt(X, lerp(from, end, run))[1] + 0.1 }, pass ? [[0, c.tint, 0.55], [1, c.tint, 1]] : [[0, c.tint, 0], [0.22, c.tint, 0.75], [1, c.tint, 1]]);
        S(dy, "path", { d: d, fill: c.tint, opacity: pass ? 0.5 : 0.35, filter: "url(#" + id + "gl)" }); S(dy, "path", { d: d, fill: fill });
        for (var dn = o.int ? -1 : 1, k3 = 6.5, cy; k3 < Math.abs(end - from) * run - (o.int ? 5 : 2); k3 += o.n > 40 ? 9 : 5) { cy = from - dn * k3; if (!pass && cy > o.y - 1) continue; var a3 = pt(X + drift * k3 / Math.abs(end - from), cy), w3 = 8 * a3[2], h3 = w3 * dn; S(dy, "path", { d: "M" + (a3[0] - w3) + " " + (a3[1] + h3 * 0.55) + "L" + a3[0] + " " + (a3[1] - h3 * 0.25) + "L" + (a3[0] + w3) + " " + (a3[1] + h3 * 0.55), fill: "none", stroke: bIn, "stroke-opacity": 0.5, "stroke-width": 1 + 1.6 * a3[2], "stroke-linejoin": "round", "stroke-linecap": "round" }); }
        head = pts[n];
      }
      if (pass) {
        var ps = [], sh = []; for (j = 0; j <= 40; j++) { ps.push(arc(j / 40 * thr)); sh.push(ground(j / 40 * thr)); }
        var e0 = ground(0), e1 = arc(1), fd = unk ? grad(dy, "th", { gradientUnits: "userSpaceOnUse", x1: e0[0], y1: e0[1], x2: e1[0], y2: e1[1] + 0.1 }, [[0, "#fff"], [0.55, "#fff"], [1, "#fff", 0]]) : "#fff";
        S(dy, "path", { d: path(sh), fill: "none", stroke: "#000", "stroke-opacity": unk ? 0.18 : 0.32, "stroke-width": 4, "stroke-linecap": "round" });
        S(dy, "path", { d: path(ps), fill: "none", stroke: fd, "stroke-opacity": 0.3, "stroke-width": 8, "stroke-linecap": "round" }); S(dy, "path", { d: path(ps), fill: "none", stroke: fd, "stroke-width": 3, "stroke-linecap": "round" });
        if ((o.cy > 0 || o.int) && thr === 1) { var cp2 = pt(X, o.cy); S(dy, "ellipse", { cx: cp2[0], cy: cp2[1], rx: 9, ry: 5.5, fill: "#fff", "fill-opacity": 0.25, stroke: "#fff", "stroke-width": 2 }); S(dy, "circle", { cx: cp2[0], cy: cp2[1], r: 2.6, fill: "#fff" }); }
        var bt = thr < 1 ? thr : tEnd, ba = arc(bt), b2 = arc(Math.min(1, bt + 0.02)), z2 = arc(Math.max(0, bt - 0.02)), g = S(dy, "g", { transform: "translate(" + ba[0] + " " + ba[1] + ") rotate(" + Math.atan2(b2[1] - z2[1], b2[0] - z2[0]) * 180 / Math.PI + ")", filter: "url(#" + id + "ds)" });
        S(g, "path", { d: "M-11 0C-7 -6.6 7 -6.6 11 0C7 6.6 -7 6.6 -11 0Z", fill: "#94512a", stroke: "#3c1c08", "stroke-width": 0.8 }); S(g, "path", { d: "M-4 -1.2H4M-2.6 -3V.6M0 -3V.6M2.6 -3V.6M-7.4 -3.5Q-6.2 0 -7.4 3.5M7.4 -3.5Q6.2 0 7.4 3.5", stroke: "#fff", "stroke-width": 1.1, "stroke-linecap": "round", fill: "none" });
      }
      var sp = head || (thr === 1 ? [X, !o.td ? o.e : unk ? -2 : -4] : null); him.setAttribute("visibility", sp ? "visible" : "hidden"); if (!sp) return;
      var p = pt(sp[0], sp[1]); p[1] = Math.max(p[1], R + 5); him.setAttribute("transform", "translate(" + p[0] + " " + p[1] + ")");
      if (!done) return;
      // the names: the scorer's outside the field when there's room beside it, and where it was caught on the inner side
      if (wide) pill(p[0] + (X > 0 ? 1 : -1) * (R + 12), p[1], c.last, X < 0, true); else pill(p[0] + R + 12, Math.min(Hh - 15, p[1] + 27), c.last, false, true);
      if (pass && (o.int || o.cy > 0) && (o.td || Math.abs(o.cy - o.e) > 3)) { var c4 = pt(X, o.cy), inL = X > 0; pill(c4[0] + (inL ? -24 : 24), o.int ? c4[1] - (o.cy > o.y - 7 && o.cy < o.y + 9 ? 29 : 0) : Math.min(Hh - 15, Math.max(c4[1] - (o.cy > o.y - 7 ? 28 : 0), pt(0, end)[1] + (wide ? 36 : 62))), (o.int ? "Picked off " : "Caught ") + (o.cy > 0 ? "at the " + stpSpot(o, o.cy) : "in the end zone"), inL); }
    };
  }
  function stpDraw(card, g, o, c, key) {
    var w = el("div", "stp"), box = el("div", "stp-f"), st = el("div", "stp-s"); w.appendChild(box); card.appendChild(w);
    var paint = stpScene(box, o, c, Math.min(430, Math.round(box.clientWidth) || 400)), cells = o.facts;
    cells.forEach(function (x) { var d = el("div", x.hot ? "hot" : ""), b = el("b", null, Array.isArray(x.n) ? String(x.n[0]) : x.n); if (Array.isArray(x.n)) b.appendChild(el("small", null, x.n[1])); d.appendChild(b); d.appendChild(el("span", null, x.t)); st.appendChild(d); });
    if (cells.length) w.appendChild(st);
    w.appendChild(el("p", "stp-n", (o.kind === "run" ? "Drawn from ESPN\u2019s play call. The exact path isn\u2019t given." : o.cy == null ? "Drawn from ESPN\u2019s play call, which doesn\u2019t give the catch spot." : "Drawn from ESPN\u2019s play call. The side is given, not the exact spot.") + (cells.some(function (x) { return x.wp; }) ? " Win chance is ESPN\u2019s." : "")));
    // it plays once when opened, about two seconds, and carries on if an update redraws the page meanwhile
    var ms = o.kind === "run" ? 1200 : 1900, tick = function () { var t0 = STP.t0[key], T = t0 ? Math.min(1, (Date.now() - t0) / ms) : 1; paint(T); if (T < 1 && box.isConnected) requestAnimationFrame(tick); else if (T >= 1) delete STP.t0[key]; };
    tick();
  }
  // the button on every touchdown and big play card this can draw (fxDecorate, 153-feed-extras.js, after each time the page is drawn)
  function stpCards(body, g, sum) {
    if (BX_SPORT[g.league] !== "football") return;
    var byId = {}, dr = sum.drives || {}, comp = (((sum.header || {}).competitions || [])[0] || {}).competitors || [], ix = null;
    (dr.previous || []).concat(dr.current ? [dr.current] : []).forEach(function (d) { ((d && d.plays) || []).forEach(function (p) { byId[String(p.id || "")] = p; }); });
    Array.prototype.forEach.call(body.querySelectorAll(".fd-list :is(.fd-k-score, .fd-k-turn, .fd-lv-big)[data-id]"), function (card) {
      var pid = card.getAttribute("data-id"), pl = byId[pid], o = pl && stpRead(pl); if (!o || card.querySelector(".stp-go")) return;
      var rows = card.querySelectorAll(".fd-pls .fd-pl"), row = rows[rows.length - 1]; if (!row) return;
      ix = ix || fdIndex(sum); var rd = fdRead(pl, ix), who = rd.ps.filter(function (x) { return x.k === (o.int ? "interceptions" : o.kind === "pass" ? "receiving" : "rushing"); })[0], qb = rd.ps.filter(function (x) { return x.k === "passing"; })[0]; if (!who) return; if (!qb && o.by) qb = { P: fdFind(ix, o.by[1], o.by[2], rd.offTid) };
      var off = comp.filter(function (k) { return String((k.team || {}).id) === rd.offTid; })[0], def = comp.filter(function (k) { return k !== off; })[0]; if (!off || !def) return;
      var sd = off.homeAway === "home" ? "home" : "away", ds = sd === "home" ? "away" : "home", nfl = g.league === "nfl", key = g.id + " " + pid;
      o.offA = abbr(g, sd); o.defA = abbr(g, ds);
      var oc = badgeColor(g, sd) || "#2a3442", dc = badgeColor(g, ds), hs = o.int ? ds : sd, rc = o.int ? dc : oc, c = { off: oc, run: rc, tint: stpTint(rc, g[hs + "Alt"]), def: hexOk(dc) ? dc : "#2a3442", defAlt: g[ds + "Alt"], name: nfl ? def.team.name || "" : def.team.location || def.team.name || "", nfl: nfl, dir: BX_HEAD[g.league], who: who.P, qb: qb && qb.P, last: fdShort(who.P).replace(/^\S+\s+/, "") };
      o.last = c.last; o.facts = []; try { o.facts = stpFacts(o, g, sum, pl, hs, ix); } catch (e) {}
      var b = el("button", "stp-go"), lab = el("span"); b.type = "button"; b.appendChild(lab); b.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>');
      var show = function () { var on = !!STP.open[key], old = card.querySelector(".stp"); if (old) old.remove(); lab.textContent = on ? "Hide the play" : "See the play"; b.setAttribute("aria-expanded", on ? "true" : "false"); if (on) { try { stpDraw(card, g, o, c, key); } catch (e) { var bad = card.querySelector(".stp"); if (bad) bad.remove(); delete STP.open[key]; b.remove(); } } };
      b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (STP.open[key]) delete STP.open[key]; else { STP.open[key] = 1; if (!REDUCED) STP.t0[key] = Date.now(); } show(); var w = card.querySelector(".stp"); if (w) w.scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" }); });
      row.classList.add("stp-row"); row.appendChild(b); show();
    });
  }
