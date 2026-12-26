  // ---------- Falling snow on Today's Slate (3.300.0, DJ Dec 25, 2026) ----------
  // DJ: "with a button by the friends button to turn off the falling snow feature. Snow should only fall in dark mode, so
  // turning it off returns to the users previous design choices. But turning on makes it dark mode with snow fall. Only on
  // slate page." The snowflake button left of Friends turns it on and off, kept on this phone (localStorage "slate-snow").
  // 3.302.0 (DJ, Dec 25: "I want the snow to only show in slate if the weather of the user is actually snowing irl"): no snow
  // and no button unless it is snowing there now. Slate's server answers yes or no from the rough location Cloudflare sees
  // with every request (/api/snowing, worker/snowing.js); the phone keeps only that yes or no (localStorage "slate-snowing").
  // While it's on, applyLook draws the dark look (lookKey, accentKey) but state.look and state.accent, which are what gets
  // saved, never change: off is simply the person's own choice again. Picking Light or Dark by hand ends the snow.
  // The flakes are CSS animations (styles/138-snow.css): no timer and no script while they fall, and they only exist to
  // the browser while the slate is on screen. SNOW itself is read in 020-look.js, before the first applyLook.
  function lookKey() { return SNOW ? "dark" : state.look; }
  function accentKey() { return SNOW && THEMES[state.look][1] === "light" && state.accent === THEMES[state.look][2] ? THEMES.dark[2] : state.accent; }
  function snowSave(on) { SNOW = on; SNOW_AT = Date.now(); try { localStorage.setItem("slate-snow", on ? "1" : ""); } catch (e) {} snowDraw(); }
  function snowStop() { if (SNOW) snowSave(false); }  // a look picked by hand: the caller draws it
  var SNOW_ART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5M3.9 11l3.4-.9-.9-3.4M20.1 13l-3.4.9.9 3.4M6.4 17.3l.9-3.4-3.4-.9M17.6 6.7l-.9 3.4 3.4.9"/></svg>';
  function snowBtn() {
    if (!SNOWING) return null;
    var b = el("button", "ssg-btn snow-btn"); b.type = "button"; b.innerHTML = SNOW_ART;
    b.setAttribute("aria-label", "Falling snow"); b.setAttribute("aria-pressed", SNOW ? "true" : "false");
    b.addEventListener("click", function (e) {
      e.stopPropagation(); if (typeof slMenuClose === "function") slMenuClose();
      snowSave(!SNOW); applyLook(); render();
    });
    return b;
  }
  function snowDraw() {
    var box = $("snow");
    if (!SNOW) { if (box) box.remove(); return; }
    if (box) return;
    box = el("div"); box.id = "snow"; box.setAttribute("aria-hidden", "true");
    var n = Math.max(40, Math.min(70, Math.round(window.innerWidth / 9))), rnd = function (a, b) { return a + Math.random() * (b - a); };
    for (var i = 0; i < n; i++) {
      var f = el("i"), near = Math.random(), d = rnd(9, 13) + (1 - near) * 9;  // near flakes are bigger, brighter and faster
      if (i % 8 === 0) { f.className = "fl"; f.innerHTML = SNOW_ART; near = rnd(.5, 1); }
      var v = { x: rnd(-4, 100) + "%", y: rnd(0, 100) + "vh", s: (i % 8 ? 2.5 + near * 4.5 : 9 + near * 6) + "px", o: .35 + near * .5, d: d + "s", w: -rnd(0, d) + "s", dx: rnd(-30, 50) + "px", sw: rnd(6, 20) + "px", sd: rnd(2.5, 5) + "s" };
      for (var k in v) f.style.setProperty("--" + k, String(v[k]));
      box.appendChild(f);
    }
    document.body.appendChild(box);
  }
  snowDraw();
  // Snow collects on the game cards (DJ, Dec 25: "slowly collect on top of matchup cards on slate. Have a maximum amount ...
  // Each open of the app should reset the collecting snow"). Each card gets one drift from a few shapes made once, and a CSS
  // animation grows it to that card's own limit (6 to 9 points high, reached 3 to 5 minutes in). The growth is timed from
  // SNOW_AT, when the app was opened, so a redraw with new scores carries on where it was. No timer.
  var SNOW_AT = Date.now(), SNOW_CAPS = [];
  function snowCaps() {
    if (!SNOW) return;
    if (!SNOW_CAPS.length) for (var n = 0; n < 5; n++) {
      var w = 360, d = "M0 12", top = [], x, a = Math.random() * 6, b = Math.random() * 6;
      for (x = 0; x <= w; x += 12) top.push([x, 12 - 11 * Math.pow(Math.min(1, Math.min(x, w - x) / 40), .5) * (.68 + .2 * Math.sin(x / 34 + a) + .12 * Math.sin(x / 13 + b))]);
      for (x = 1; x < top.length; x++) d += "Q" + top[x - 1].map(function (v) { return v.toFixed(1); }).join(" ") + " " + ((top[x - 1][0] + top[x][0]) / 2) + " " + ((top[x - 1][1] + top[x][1]) / 2).toFixed(1);
      d += "L360 12Z";
      SNOW_CAPS.push('url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 12" preserveAspectRatio="none"><linearGradient id="g" x2="0" y2="1"><stop offset=".4" stop-color="#fff"/><stop offset="1" stop-color="#c3d3e8"/></linearGradient><path fill="url(#g)" d="' + d + '"/></svg>') + '")');
    }
    document.querySelectorAll("#lineup-body .g.panel").forEach(function (c, i) {
      var host = DESIGN === "marquee" ? c.querySelector(".tm") || c : c;  // Marquee's cards have no box: the snow lies on the top team's bar
      if (host.querySelector(":scope > .snowcap")) return;
      var s = el("i", "snowcap"); s.setAttribute("aria-hidden", "true");
      s.style.backgroundImage = SNOW_CAPS[i % 5]; s.style.height = 6 + i * 7 % 4 + "px";
      s.style.animationDuration = 180 + i * 37 % 120 + "s"; s.style.animationDelay = (SNOW_AT - Date.now()) / 1000 + "s";
      host.appendChild(s);
    });
  }
  var renderLineupSnow = renderLineup; renderLineup = function () { var o = renderLineupSnow.apply(this, arguments); snowCaps(); snowAsk(); return o; };
  // back in the app after leaving it: a new open, so the cards start clean
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    SNOW_AT = Date.now(); document.querySelectorAll(".snowcap").forEach(function (s) { s.remove(); }); snowCaps(); snowAsk();
  });
  // the morning email is drawn in the person's own light or dark (235-morning-email.js reads the page's colors), so the
  // snow's dark look steps aside while they're read; nothing is painted in between
  var meLookSnow = meLook; meLook = function () {
    if (!SNOW) return meLookSnow();
    SNOW = false; applyLook();
    try { return meLookSnow(); } finally { SNOW = true; applyLook(); }
  };
  // asked when the slate is drawn and when the app comes back, at most every 15 minutes; no timer. A failed ask keeps the
  // last answer until it is 45 minutes old
  var snowAsked = 0;
  function snowAsk() {
    var w = null; try { w = JSON.parse(localStorage.getItem("slate-snowing") || "null"); } catch (e) {}
    if (state.view !== "lineup" || document.hidden || Date.now() - Math.max(snowAsked, (w && w.at) || 0) < 15 * 60000 || smOn()) return;
    snowAsked = Date.now();
    fetch("/api/snowing").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.ok) try { localStorage.setItem("slate-snowing", JSON.stringify({ at: Date.now(), on: j.snow ? 1 : 0 })); } catch (e) {}
      snowSync();
    }, snowSync);
  }
  function snowSync() {
    var a = SNOWING, b = SNOW; snowRead(); if (a === SNOWING && b === SNOW) return;
    if (SNOW && !b) SNOW_AT = Date.now();
    snowDraw(); applyLook(); render();
  }
  // the open Duo's two pages are separate documents: an answer or a tap in one reaches the other here
  window.addEventListener("storage", function (e) { if (e.key === "slate-snow" || e.key === "slate-snowing") snowSync(); });
