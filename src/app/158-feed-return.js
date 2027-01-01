  // ---------- a new version reaches a phone that stays on the Live feed (Web 4.65.6) ----------
  // DJ (Jan 1, 2027): "Still issues coming back to the live feed and no plays loading". A new version only took over while today's slate was showing, so a phone
  // that sat on the Live feed all game kept running the old one, through every fix shipped that day. Now it takes over when you leave the app from a live
  // game's feed too (swap in shell.html), and Slate opens again on that game, at the same spot. Nothing reloads while the page is being looked at.
  var FB_KEY = "slate-feed-back";
  // asked by shell.html as the app goes away: may this page be swapped, and can it come back here? true = the way back is noted
  window.slateKeep = function () {
    if (state.view !== "feed" || window.SLATE_PANE || FX.step) return false; var g = feedGame(); if (!g || !feedOk(g) || !games().some(function (x) { return x.id === g.id; })) return false;
    var vs = document.querySelectorAll("video"); for (var i = 0; i < vs.length; i++) if (!vs[i].paused) return false;  // a clip still playing in the corner
    try { sessionStorage.setItem(FB_KEY, JSON.stringify({ id: g.id, scope: FD.scope || "", y: isDuo ? $("pane-r").scrollTop : window.scrollY || 0, day: state.date, at: Date.now() })); } catch (e) { return false; }
    return true;
  };
  setTimeout(function () {
    var b = null; try { b = JSON.parse(sessionStorage.getItem(FB_KEY) || "null"); sessionStorage.removeItem(FB_KEY); } catch (e) {} if (!b || !b.id || Date.now() - b.at > 3 * 3600000) return;
    var t0 = Date.now(), used = false, stop = function () { used = true; }; ["touchstart", "pointerdown", "keydown"].forEach(function (t) { window.addEventListener(t, stop, { once: true, passive: true, capture: true }); });
    (function go() {
      if (used || state.view !== "lineup" || document.querySelector("#lineup-body .tray") || Date.now() - t0 > 15000) return;  // you moved on yourself
      var g = state.date === b.day && games().filter(function (x) { return x.id === b.id; })[0]; if (!g || !feedOk(g)) { setTimeout(go, 120); return; }
      openFeed(g); if (b.scope) FD.scope = b.scope; if (b.y > 0) { var n = 0, y = function () { if (used || state.view !== "feed" || n++ > 40) return; var sc = isDuo ? $("pane-r") : document.scrollingElement; if (sc.scrollHeight - sc.clientHeight >= b.y && FD.sum) { sc.scrollTop = b.y; return; } setTimeout(y, 150); }; y(); }
    })();
  }, 0);
