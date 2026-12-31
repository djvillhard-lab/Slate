  // ---------- Fireworks (4.31.0, DJ Dec 31, 2026) ----------
  // DJ: "For new years today and tomorrow, add a fireworks button to the app. Pressing makes fireworks. Can be just on slate page".
  // 4.31.1 (DJ: "Move fireworks button to be more accessible on slate page"): a round glass button floating bottom right, just above the
  // day arrows, instead of in the row at the top. New Year's Eve and New Year's Day only (fwDay); every press sends up five more rockets over a
  // dimmed page. Nothing takes a tap, so the slate still works under them, and nothing runs or stays once the last one is out.
  // fwShell and fwPaint draw one firework; the Game of the day's New Year's visual uses them too (scnYear, 292-scenes.js).
  function fwDay() { return /-(12-31|01-01)$/.test(todayInHome()); }
  function fwRnd(a, b) { return a + Math.random() * (b - a); }
  // at: when it bursts, in seconds; c: "r,g,b"; v: how far it spreads; fall: a gold willow that hangs and falls
  function fwShell(at, x, y, c, v, fall) {
    var s = { at: at, x: x, y: y, c: c, fall: fall, bits: [], sway: fwRnd(-26, 26) }, n = fall ? 54 : 76;
    for (var i = 0; i < n; i++) { var u = fwRnd(-1, 1), a = fwRnd(0, 6.283), q = Math.sqrt(1 - u * u), k = fwRnd(.88, 1.06) * v * (i % 4 ? 1 : .55); s.bits.push({ x: Math.cos(a) * q * k, y: Math.sin(a) * q * k, w: i % 4 ? 0 : 1, f: fwRnd(0, 6.283), l: fwRnd(.8, 1.1) }); }
    return s;
  }
  function fwLife(s) { return s.fall ? 2.2 : 1.6; }
  function fwPaint(x, s, t, base) {  // one firework at t seconds; its rocket climbs from base
    var up = (t - s.at + .7) / .7, d = t - s.at;
    if (up > 0 && up < 1) {  // the climb, with its tail
      for (var j = 0; j < 9; j++) { var e = Math.max(0, up - j * .028), h = 1 - Math.pow(1 - e, 2.2), px = s.x + s.sway * (1 - h), py = base + (s.y - base) * h; x.fillStyle = "rgba(255,226,170," + (.95 - j * .1) + ")"; x.beginPath(); x.arc(px, py, 1.9 - j * .16, 0, 7); x.fill(); }
      return;
    }
    var life = s.fall ? 2 : 1.45; if (d < 0 || d > life) return;
    if (d < .4) { var gr = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, 150), al = 1 - d / .4; gr.addColorStop(0, "rgba(255,255,255," + .85 * al + ")"); gr.addColorStop(.18, "rgba(" + s.c + "," + .5 * al + ")"); gr.addColorStop(1, "rgba(" + s.c + ",0)"); x.fillStyle = gr; x.fillRect(s.x - 150, s.y - 150, 300, 300); }
    var end = function (a, t) { return 1 - Math.exp(-a * t); }, drag = s.fall ? 2.6 : 3, g = s.fall ? 46 : 30, back = Math.max(0, d - (s.fall ? .34 : .13)), a1 = end(drag, d), a0 = end(drag, back);
    // lines of one color and nearly one brightness are drawn together: a few strokes a burst instead of 76
    var set = {}, tips = d < .7 ? new Path2D() : null;
    s.bits.forEach(function (b) {
      var q = d / (life * b.l); if (q >= 1) return;
      var al = Math.pow(1 - q, .8); if (q > .5) al *= .55 + .45 * Math.sin(t * 34 + b.f);
      var X = s.x + b.x * a1, Y = s.y + b.y * a1 + g * d * d, key = (b.w ? "255,255,255," : s.c + ",") + (Math.ceil(al * 6) / 6).toFixed(2), l = set[key] || (set[key] = new Path2D());
      l.moveTo(s.x + b.x * a0, s.y + b.y * a0 + g * back * back); l.lineTo(X, Y); if (tips) tips.rect(X - 1.3, Y - 1.3, 2.6, 2.6);
    });
    x.lineWidth = s.fall ? 1.3 : 1.9; for (var key in set) { x.strokeStyle = "rgba(" + key + ")"; x.stroke(set[key]); }
    if (tips) { x.fillStyle = "rgba(255,255,255," + (1 - d / .7).toFixed(2) + ")"; x.fill(tips); }
  }

  // ---- the button ----
  var FW = null, FW_HUES = ["255,92,92", "96,165,255", "88,226,140", "214,120,255", "255,140,60", "90,230,240", "255,110,190"];
  var FW_ART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5.5V2.5M15.2 6.3l2.1-2.1M8.8 6.3 6.7 4.2M16.5 9.5h3M7.5 9.5h-3M15.2 12.7l2.1 2.1M8.8 12.7l-2.1 2.1M12 9.5v12"/></svg>';
  // renderLineup calls this: the button is made once, and gone once the day is over. 139-fireworks.css places it and hides it off the slate
  function fwFab() {
    var b = $("fw-fab");
    if (!fwDay()) { if (b) b.remove(); return; }
    if (b) return;
    b = el("button"); b.id = "fw-fab"; b.type = "button"; b.innerHTML = FW_ART; b.setAttribute("aria-label", "Set off fireworks");
    b.addEventListener("click", function (e) { e.stopPropagation(); if (typeof slMenuClose === "function") slMenuClose(); fwGo(); });
    document.body.appendChild(b);
  }
  function fwGo() {
    var W = window.innerWidth, H = window.innerHeight, still = REDUCED;
    if (FW && (still || FW.W !== W || FW.H !== H)) { FW.box.remove(); FW = null; }
    if (!FW) {
      var box = el("div"), cv = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1); box.id = "fw"; box.setAttribute("aria-hidden", "true");
      cv.width = W * dpr; cv.height = H * dpr; box.appendChild(cv); document.body.appendChild(box);
      FW = { box: box, x: cv.getContext("2d"), dpr: dpr, W: W, H: H, t0: performance.now(), list: [], hue: Math.floor(Math.random() * 7) };
    }
    var me = FW, now = (performance.now() - me.t0) / 1000, size = Math.min(W, 620) * .3, side = Math.random() < .5 ? 0 : 1;
    clearTimeout(me.bye); me.box.classList.remove("out");
    // five a press, left and right by turns, the last one a big gold willow in the middle. Pressing fast is fine: 40 at most are up at once
    for (var i = 0; i < 5 && me.list.length < 40; i++) {
      var last = i === 4, fx = last ? fwRnd(.35, .65) : (i + side) % 2 ? fwRnd(.56, .92) : fwRnd(.08, .44);
      me.list.push(fwShell(still ? 0 : now + .7 + i * .24 + fwRnd(0, .1), fx * W, fwRnd(.1, last ? .28 : .52) * H, last ? "255,205,110" : FW_HUES[me.hue++ % 7], size * (last ? 1.25 : fwRnd(.8, 1.1)), last));
    }
    if (still) { fwFrame(me, .45); me.bye = setTimeout(function () { fwOut(me); }, 1200); return; }  // Reduce Motion: they show without moving, then fade
    if (!me.run) { me.run = true; requestAnimationFrame(function step() {
      if (FW !== me) return;
      if (state.view !== "lineup") { me.box.remove(); FW = null; return; }
      var t = (performance.now() - me.t0) / 1000; me.list = me.list.filter(function (s) { return t < s.at + fwLife(s); });
      fwFrame(me, t); if (me.list.length) requestAnimationFrame(step); else { me.run = false; fwOut(me); }
    }); }
  }
  function fwFrame(me, t) {
    var x = me.x; x.setTransform(me.dpr, 0, 0, me.dpr, 0, 0); x.clearRect(0, 0, me.W, me.H); x.globalCompositeOperation = "lighter"; x.lineCap = "round";
    me.list.forEach(function (s) { fwPaint(x, s, t, me.H + 6); });
  }
  function fwOut(me) { me.box.classList.add("out"); me.bye = setTimeout(function () { me.box.remove(); if (FW === me) FW = null; }, 450); }
