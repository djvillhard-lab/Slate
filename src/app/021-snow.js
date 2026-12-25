  // ---------- Falling snow on Today's Slate (3.300.0, DJ Dec 25, 2026) ----------
  // DJ: "with a button by the friends button to turn off the falling snow feature. Snow should only fall in dark mode, so
  // turning it off returns to the users previous design choices. But turning on makes it dark mode with snow fall. Only on
  // slate page." The snowflake button left of Friends turns it on and off, kept on this phone (localStorage "slate-snow").
  // While it's on, applyLook draws the dark look (lookKey, accentKey) but state.look and state.accent, which are what gets
  // saved, never change: off is simply the person's own choice again. Picking Light or Dark by hand ends the snow.
  // The flakes are CSS animations (styles/138-snow.css): no timer and no script while they fall, and they only exist to
  // the browser while the slate is on screen. SNOW itself is read in 020-look.js, before the first applyLook.
  function lookKey() { return SNOW ? "dark" : state.look; }
  function accentKey() { return SNOW && THEMES[state.look][1] === "light" && state.accent === THEMES[state.look][2] ? THEMES.dark[2] : state.accent; }
  function snowSave(on) { SNOW = on; try { localStorage.setItem("slate-snow", on ? "1" : ""); } catch (e) {} snowDraw(); }
  function snowStop() { if (SNOW) snowSave(false); }  // a look picked by hand: the caller draws it
  var SNOW_ART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5M3.9 11l3.4-.9-.9-3.4M20.1 13l-3.4.9.9 3.4M6.4 17.3l.9-3.4-3.4-.9M17.6 6.7l-.9 3.4 3.4.9"/></svg>';
  function snowBtn() {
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
  // the morning email is drawn in the person's own light or dark (235-morning-email.js reads the page's colors), so the
  // snow's dark look steps aside while they're read; nothing is painted in between
  var meLookSnow = meLook; meLook = function () {
    if (!SNOW) return meLookSnow();
    SNOW = false; applyLook();
    try { return meLookSnow(); } finally { SNOW = true; applyLook(); }
  };
  // the open Duo's two pages are separate documents: a tap in one reaches the other here
  window.addEventListener("storage", function (e) { if (e.key !== "slate-snow" || SNOW === (e.newValue !== "")) return; SNOW = e.newValue !== ""; snowDraw(); applyLook(); render(); });
