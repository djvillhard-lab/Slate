  // ---------- Shot map (Jan 1, 2027, the fourth of DJ's five soccer picks): every shot on one pitch, under the numbers the Stats button opens ----------
  // Spots are ESPN's, from the same events as the cards, so a delay holds. Each team's shots sit at its own side, under its column of numbers. Tap a shot to go
  // to its card. Own goals and shootout kicks aren't on it. Notes: docs/pages/live-feed.md.
  function scmEl(g, rows) {
    var W = 360, k = W / 105, H = Math.round(68 * k), S = stpEl, shots = [], n = { home: 0, away: 0 };
    rows.forEach(function (R) { var ty = R.rd.ty, p = R.c.play, sp = scSpot(p); if (!R.sd || !sp || !/^(goal$|goal - |shot|penalty - )/i.test(ty) || Number((p.period || {}).number) > 4) return;
      // meters from the goal line and across, set by the painted lines like scSpot
      var s = Math.abs(sp.y - 50), up = sp.x >= 83 ? (100 - sp.x) * 16.5 / 17 : 16.5 + (83 - sp.x) * 36 / 33, w = (s < 4.8 ? s * 3.66 / 4.8 : s < 28.9 ? 3.66 + (s - 4.8) * 16.5 / 24.1 : 20.16 + (s - 28.9) * 13.84 / 21.1) * (sp.y > 50 ? 1 : -1), home = R.sd === "home";
      n[R.sd]++; shots.push({ x: home ? up * k : W - up * k, y: (34 + (home ? w : -w)) * k, sd: R.sd, goal: !!R.rd.goal, on: /on target|saved/i.test(ty), pid: R.pid }); });
    if (!shots.length) return null;
    var box = el("div", "scm"), s = S(box, "svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Shots: " + short(g, "home") + " " + n.home + ", " + short(g, "away") + " " + n.away }), ln = function (t, a) { a.fill = "none"; a.stroke = "#fff"; a["stroke-opacity"] = 0.45; a["stroke-width"] = 1.2; S(s, t, a); };
    for (var i = 0; i < 20; i++) S(s, "rect", { x: i * W / 20, y: 0, width: W / 20 + 0.3, height: H, fill: i & 1 ? "#1a5c34" : "#1f6b3c" });
    ln("rect", { x: 1, y: 1, width: W - 2, height: H - 2 }); ln("path", { d: "M" + W / 2 + " 0V" + H }); ln("circle", { cx: W / 2, cy: H / 2, r: 9.15 * k });
    [[16.5, 40.32], [5.5, 18.32]].forEach(function (b) { [0, W - b[0] * k].forEach(function (x) { ln("rect", { x: x, y: (34 - b[1] / 2) * k, width: b[0] * k, height: b[1] * k }); }); });
    [1, W - 4].forEach(function (x) { S(s, "rect", { x: x, y: (34 - 3.66) * k, width: 3, height: 7.32 * k, fill: "#fff" }); });
    var tint = { home: stpTint(badgeColor(g, "home") || "#2a3442", g.homeAlt), away: stpTint(badgeColor(g, "away") || "#2a3442", g.awayAlt) };
    shots.sort(function (a, b) { return a.goal - b.goal || a.on - b.on; }).forEach(function (q) { var c = tint[q.sd];
      if (q.goal) { S(s, "circle", { cx: q.x, cy: q.y, r: 8, fill: "#0a0f17", stroke: c, "stroke-width": 2 }); S(s, "text", { x: q.x, y: q.y + 4, "font-size": 11, "text-anchor": "middle" }, "⚽"); }
      else S(s, "circle", { cx: q.x, cy: q.y, r: 4.6, fill: q.on ? c : "#0a0f17", "fill-opacity": q.on ? 1 : 0.35, stroke: q.on ? "#0a0f17" : c, "stroke-width": q.on ? 1 : 1.8 }); });
    // the shot nearest the finger, within a fingertip
    s.addEventListener("click", function (e) { var r = s.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * W / r.width, best = null, bd = 26; shots.forEach(function (q) { var d = Math.sqrt((q.x - x) * (q.x - x) + (q.y - y) * (q.y - y)) - (q.goal ? 3 : 0); if (d < bd) { bd = d; best = q; } }); if (best) { e.stopPropagation(); scmGo(best.pid); } });
    box.appendChild(el("p", "scm-n", "⚽ goal, filled on target, hollow missed or blocked. Tap a shot to see its play.")); return box;
  }
  // to the shot's card: earlier plays are opened first when it isn't on the page yet
  function scmGo(pid) {
    var find = function () { return document.querySelector('#feed-body .fd-list [data-id="' + pid + '"]'); }, c = find(); if (!c) { FD.scOnly = false; for (var i = 0; i < 12 && !c; i++) { FD.more = (+FD.more || 0) + 1; renderFeed(); c = find(); } }
    setTimeout(function () { var d = find(); if (!d) return; d.scrollIntoView({ block: "center", behavior: REDUCED ? "auto" : "smooth" }); d.classList.add("scm-hit"); setTimeout(function () { d.classList.remove("scm-hit"); }, 2600); }, 60);
  }
