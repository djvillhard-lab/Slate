  // ---------- Fireworks (4.31.0, DJ Dec 31, 2026) ----------
  // DJ: "For new years today and tomorrow, add a fireworks button to the app. Pressing makes fireworks. Can be just on slate page".
  // 4.31.1 (DJ: "Move fireworks button to be more accessible on slate page"): a round glass button floating bottom right, just above the
  // day arrows, instead of in the row at the top. New Year's Eve and New Year's Day only (fwDay); every press sends up five more rockets over a
  // dimmed page. Nothing takes a tap, so the slate still works under them, and nothing runs or stays once the last one is out.
  // fwShell and fwPaint draw one firework; the Game of the day's New Year's visual uses them too (scnYear, 292-scenes.js).
  function fwDay() { return /-(12-31|01-01)$/.test(todayInHome()); }
  function fwYear() { var d = todayInHome(); return String(+d.slice(0, 4) + (d.slice(5, 7) === "12" ? 1 : 0)); }  // the year that's starting
  function fwRnd(a, b) { return a + Math.random() * (b - a); }
  // at: when it bursts, in seconds; c: "r,g,b"; v: how far it spreads; fall: a gold willow that hangs and falls
  function fwShell(at, x, y, c, v, fall) {
    var s = { at: at, x: x, y: y, c: c, fall: fall, bits: [], sway: fwRnd(-26, 26) }, n = fall ? 54 : 76;
    for (var i = 0; i < n; i++) { var u = fwRnd(-1, 1), a = fwRnd(0, 6.283), q = Math.sqrt(1 - u * u), k = fwRnd(.88, 1.06) * v * (i % 4 ? 1 : .55); s.bits.push({ x: Math.cos(a) * q * k, y: Math.sin(a) * q * k, w: i % 4 ? 0 : 1, f: fwRnd(0, 6.283), l: fwRnd(.8, 1.1) }); }
    return s;
  }
  // DJ, Dec 31: "include some sports balls or something in the fireworks every once in a while. And slate logo". A burst that opens
  // into a picture: the picture is drawn small once, and each dot of it becomes one spark in that dot's color; black is left out (seams)
  var FW_PIC = {}, FW_PICS = {
    basketball: '<circle cx="30" cy="30" r="29" fill="#ff8a30"/><path d="M30 0v60M0 30h60M9 7c13 13 13 33 0 46M51 7c-13 13-13 33 0 46" fill="none" stroke="#000" stroke-width="3.6"/>',
    football: '<g transform="rotate(-32 30 30)"><path d="M0 30C10 10 50 10 60 30 50 50 10 50 0 30z" fill="#d0713a"/><path d="M11 15v30M49 15v30" stroke="#fff" stroke-width="4"/><path d="M20 30h20M23.5 25v10M30 25v10M36.5 25v10" stroke="#fff" stroke-width="2.8"/></g>',
    baseball: '<circle cx="30" cy="30" r="29" fill="#f4f6ff"/><path d="M11 5c13 14 13 36 0 50M49 5c-13 14-13 36 0 50" fill="none" stroke="#ff3b3b" stroke-width="4"/>',
    soccer: '<circle cx="30" cy="30" r="29" fill="#eef3ff"/><path d="M30.0 20.5L39.0 27.1L35.6 37.7L24.4 37.7L21.0 27.1zM19.9 0.7L24.5 6.1L30.0 9.0L35.5 6.1L40.1 0.7zM54.8 11.3L51.0 17.4L50.0 23.5L54.4 27.9L61.0 30.5zM55.4 47.8L48.5 46.1L42.3 47.0L39.6 52.6L39.1 59.6zM20.9 59.6L20.4 52.6L17.7 47.0L11.5 46.1L4.6 47.8zM-1.0 30.5L5.6 27.9L10.0 23.5L9.0 17.4L5.2 11.3z" fill="#000"/><path d="M30.0 21.0L30.0 9.0M38.6 27.2L50.0 23.5M35.3 37.3L42.3 47.0M24.7 37.3L17.7 47.0M21.4 27.2L10.0 23.5" stroke="#000" stroke-width="2.4"/>'
  };
  function fwPics() {  // read once, when the button is made, so the first press doesn't wait
    var logo = $("brand-l"); if (logo) FW_PICS.logo = '<g transform="scale(2.5)" color="#8dffb0">' + logo.innerHTML.replace('opacity=".55"', 'opacity=".8"') + "</g>";
    Object.keys(FW_PICS).forEach(function (k) {
      var im = new Image();
      im.onload = function () {
        try {
          var n = 34, z = n * 3, c = document.createElement("canvas"), x = c.getContext("2d"), dots = []; c.width = c.height = z; x.drawImage(im, 0, 0, z, z);
          var px = x.getImageData(0, 0, z, z).data;
          for (var i = 0; i < n * n; i++) { var X = i % n, Y = Math.floor(i / n), o = ((Y * 3 + 1) * z + X * 3 + 1) * 4, a = px[o + 3] / 255, v = [0, 1, 2].map(function (j) { return Math.min(255, Math.round(px[o + j] * a / 24) * 24); }); if (a > .4 && v[0] + v[1] + v[2] > 130) dots.push({ x: (X + .5) / n * 2 - 1, y: (Y + .5) / n * 2 - 1, c: v.join(","), f: fwRnd(0, 6.283), l: fwRnd(.86, 1) }); }
          FW_PIC[k] = dots;
        } catch (e) {}
      };
      im.src = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="102" height="102" viewBox="0 0 60 60">' + FW_PICS[k] + "</svg>");
    });
  }
  function fwPicPaint(x, s, t, d) {
    var life = 2.5, a = 1 - Math.exp(-6 * d), g = 7 * d * d, sets = {}, r = s.r / 17 * .52;
    if (d < .45) { var gr = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 1.8), al = 1 - d / .45; gr.addColorStop(0, "rgba(255,255,255," + .8 * al + ")"); gr.addColorStop(.3, "rgba(" + s.c + "," + .4 * al + ")"); gr.addColorStop(1, "rgba(" + s.c + ",0)"); x.fillStyle = gr; x.fillRect(s.x - s.r * 1.8, s.y - s.r * 1.8, s.r * 3.6, s.r * 3.6); }
    s.pic.forEach(function (b) {
      var q = d / (life * b.l); if (q >= 1) return;
      var al = q < .55 ? 1 : (1 - (q - .55) / .45) * (.6 + .4 * Math.sin(t * 34 + b.f)), key = b.c + "," + (Math.ceil(al * 6) / 6).toFixed(2), l = sets[key] || (sets[key] = new Path2D());
      l.rect(s.x + b.x * s.r * a - r / 2, s.y + b.y * s.r * a + g - r / 2, r, r);
    });
    for (var key in sets) { x.fillStyle = "rgba(" + key + ")"; x.fill(sets[key]); }
  }
  function fwLife(s) { return s.pic ? 2.5 : s.fall ? 2.2 : 1.6; }
  function fwPaint(x, s, t, base) {  // one firework at t seconds; its rocket climbs from base
    var up = (t - s.at + .7) / .7, d = t - s.at;
    if (up > 0 && up < 1) {  // the climb, with its tail
      for (var j = 0; j < 9; j++) { var e = Math.max(0, up - j * .028), h = 1 - Math.pow(1 - e, 2.2), px = s.x + s.sway * (1 - h), py = base + (s.y - base) * h; x.fillStyle = "rgba(255,226,170," + (.95 - j * .1) + ")"; x.beginPath(); x.arc(px, py, 1.9 - j * .16, 0, 7); x.fill(); }
      return;
    }
    if (s.pic) { if (d >= 0) fwPicPaint(x, s, t, d); return; }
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
  var FW = null, FW_N = Math.floor(Math.random() * 6), FW_BALL = Math.floor(Math.random() * 4), FW_HUES = ["255,92,92", "96,165,255", "88,226,140", "214,120,255", "255,140,60", "90,230,240", "255,110,190"];
  var FW_ART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5.5V2.5M15.2 6.3l2.1-2.1M8.8 6.3 6.7 4.2M16.5 9.5h3M7.5 9.5h-3M15.2 12.7l2.1 2.1M8.8 12.7l-2.1 2.1M12 9.5v12"/></svg>';
  // renderLineup calls this: the button is made once, and gone once the day is over. 139-fireworks.css places it and hides it off the slate
  function fwFab() {
    var b = $("fw-fab");
    if (!fwDay()) { if (b) b.remove(); return; }
    if (b) return;
    b = el("button"); b.id = "fw-fab"; b.type = "button"; b.innerHTML = FW_ART; b.setAttribute("aria-label", "Set off fireworks");
    b.addEventListener("click", function (e) { e.stopPropagation(); if (typeof slMenuClose === "function") slMenuClose(); fwGo(); });
    document.body.appendChild(b); fwPics();
  }
  function fwGo() {
    var W = window.innerWidth, H = window.innerHeight, still = REDUCED;
    if (FW && (still || FW.W !== W || FW.H !== H)) { FW.box.remove(); FW = null; }
    if (!FW) {
      var box = el("div"), cv = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1); box.id = "fw"; box.setAttribute("aria-hidden", "true");
      cv.width = W * dpr; cv.height = H * dpr; box.appendChild(cv);
      // DJ, Dec 31: "also say happy new year 2027 on screen". Sized by the screen, not the text size, so it always fits on one line each
      var say = el("div", "fw-say"), u = Math.min(W, 560); say.appendChild(el("span", null, "Happy New Year")); say.appendChild(el("b", null, fwYear())); say.firstChild.style.fontSize = u * .098 + "px"; say.lastChild.style.fontSize = u * .27 + "px"; box.appendChild(say);
      document.body.appendChild(box);
      FW = { box: box, x: cv.getContext("2d"), dpr: dpr, W: W, H: H, t0: performance.now(), list: [], hue: Math.floor(Math.random() * 7) };
    }
    var me = FW, now = (performance.now() - me.t0) / 1000, size = Math.min(W, 620) * .3, side = Math.random() < .5 ? 0 : 1;
    clearTimeout(me.bye); me.box.classList.remove("out");
    // of every six presses, two end in a ball (a different one each time) and one in the Slate logo, clear of the words
    var turn = FW_N++ % 6, pic = turn === 5 ? "logo" : turn % 3 === 1 ? ["football", "basketball", "soccer", "baseball"][FW_BALL++ % 4] : "", dots = FW_PIC[pic];
    // five a press, left and right by turns, the last one a big gold willow in the middle. Pressing fast is fine: 40 at most are up at once
    for (var i = 0; i < 5 && me.list.length < 40; i++) {
      if (i === 4 && dots) {
        var U = Math.min(W, 560), free = H * .4 - U * .19, wide = W > H * 1.1, R = wide ? Math.min(W * .092, H * .16) : Math.min(W * (pic === "logo" ? .25 : .2), H * .16, (free - 14) / 2, 120), px = wide ? (side ? R + 12 : W - R - 12) : fwRnd(.32, .68) * W, py = wide ? H * .36 : Math.max(R + 6, Math.min(H * .19, free - R - 10));
        var sh = fwShell(still ? 0 : now + .7 + i * .24, px, py, { logo: "107,229,140", basketball: "255,138,48", football: "208,113,58" }[pic] || "230,236,255", R); sh.pic = dots; sh.r = R; sh.bits = []; me.list.push(sh); break;
      }
      var last = i === 4, fx = last ? fwRnd(.35, .65) : (i + side) % 2 ? fwRnd(.56, .92) : fwRnd(.08, .44);
      me.list.push(fwShell(still ? 0 : now + .7 + i * .24 + fwRnd(0, .1), fx * W, fwRnd(.1, last ? .28 : .52) * H, last ? "255,205,110" : FW_HUES[me.hue++ % 7], size * (last ? 1.25 : fwRnd(.8, 1.1)), last));
    }
    if (still) { fwFrame(me, .45); me.bye = setTimeout(function () { fwOut(me); }, 2200); return; }  // Reduce Motion: they show without moving, then fade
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
