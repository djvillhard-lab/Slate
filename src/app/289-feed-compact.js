  // ---- Focus view of the Live feed (DJ, Nov 26, 2026; first shipped as "compact" in 3.168.0) ----
  // One round button beside Back, on every sport and every phone shape (folded, unfolded upright and sideways, iPhone):
  // the page header, the league pills and the extra cards above the plays go away, the score becomes one slim line and
  // (football) the field stays pinned above the newest plays (styles/108-feed-compact.css). No game switcher in this
  // view (DJ tried a row of live games beside the score in 3.171.0 and took it back); a sideways swipe still changes game.
  // It also turns on by itself when the app only has a short, wide space: Picture in Picture on the top half of the
  // unfolded Duo held upright. The choice is remembered apart for that short space and for normal screens.
  // Nothing in the Live feed's own files is touched: this only sets html.fd-cmp.
  (function () {
    var KEY = "slate-feed-compact", root = document.documentElement, btn = null, probe = null;
    // the room the page really has: iOS may shrink the window for Picture in Picture, or keep it full size and grow the
    // safe area at the top instead (3.168.0 only looked at the window, and did not switch on for DJ)
    function room() {
      var h = window.innerHeight, vv = window.visualViewport; if (vv && vv.height && vv.height < h) h = vv.height;
      if (!probe) { probe = document.createElement("div"); probe.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)"; document.body.appendChild(probe); }
      var cs = getComputedStyle(probe), z = parseFloat(getComputedStyle(root).getPropertyValue("--z")) || 1;
      var pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      return { w: window.innerWidth, h: h - (pad > 120 ? pad : 0), z: z };  // a normal notch or home bar does not count
    }
    // (the unfolded Duo sideways is short and wide too: never by itself there, on the two-page screen or inside a page of it)
    function shortWide() { if (PANE || root.classList.contains("panes")) return false; var r = room(); return r.h <= 540 && r.w >= 430 && r.w > r.h; }
    function prefs() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
    function want() { var s = shortWide(), p = prefs()[s ? "short" : "tall"]; return p === "on" || (p !== "off" && s); }
    function apply() {
      var on = want() && !root.classList.contains("panes");  // the two-page screen itself never changes; its pages do
      if (root.classList.contains("fd-cmp") !== on) root.classList.toggle("fd-cmp", on);
      if (btn && btn.getAttribute("aria-pressed") !== (on ? "true" : "false")) { btn.setAttribute("aria-pressed", on ? "true" : "false"); btn.setAttribute("aria-label", on ? "Focus view is on. Tap for the full Live feed" : "Focus on this game: score and plays only"); }
    }
    function build() {
      btn = document.createElement("button"); btn.type = "button"; btn.className = "fdc-btn"; btn.id = "fdc-btn";
      // arrows pointing in = focus; arrows pointing out = back to the full feed
      btn.innerHTML = '<svg class="fdc-in" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v6M9 6.5l3 3 3-3M12 21v-6M9 17.5l3-3 3 3M4 12h16"/></svg>'
        + '<svg class="fdc-out" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 10V4M9 6.5l3-3 3 3M12 14v6M9 17.5l3 3 3-3M4 12h16"/></svg>';
      btn.addEventListener("click", function () {
        var p = prefs(); p[shortWide() ? "short" : "tall"] = root.classList.contains("fd-cmp") ? "off" : "on";
        try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {}
        apply();
      });
      document.body.appendChild(btn);
    }
    // 3.171.2 (DJ: "Match up the collapse button with the back button"): the button sits level with Back, 8 points to its
    // left, wherever Back is on this phone shape. Measured only while Back is on screen and standing still.
    function place() {
      var bk = document.getElementById("dock-back"), dk = document.querySelector("nav.dock");
      if (!bk || !btn.offsetWidth || !bk.offsetWidth || root.classList.contains("dock-away") || (dk && (dk.classList.contains("n3-away") || dk.style.transform))) return;
      var r = bk.getBoundingClientRect(), m = btn.getBoundingClientRect(), k = m.width ? btn.offsetWidth / m.width : 1;  // k: page zoom, if any
      if (r.width < 20 || r.bottom > window.innerHeight + 1) return;
      // the left page of two (288-panes.js): Back is in the bottom LEFT corner there, so the button goes on its other side, past the layout button
      var railL = root.classList.contains("pn-rail") && root.classList.contains("pn-left");
      // anywhere else on the open Duo the layout button stands beside Back, so this one goes past it (4.44.7: it sat under it)
      var lay = document.getElementById("n3-lay2"), lr = lay && !lay.hidden && lay.offsetWidth ? lay.getBoundingClientRect() : null, edge = lr && lr.width && lr.left < r.left ? lr.left : r.left;
      var rr = Math.round((railL ? window.innerWidth - r.right - 8 - 64 - m.width : window.innerWidth - edge + 8) * k) + "px", bb = Math.round((window.innerHeight - r.bottom) * k) + "px";
      if (btn.style.getPropertyValue("--fdc-r") !== rr) btn.style.setProperty("--fdc-r", rr);
      if (btn.style.getPropertyValue("--fdc-b") !== bb) btn.style.setProperty("--fdc-b", bb);
    }
    function placeSoon() { requestAnimationFrame(place); setTimeout(place, 350); }
    build(); apply(); placeSoon();
    new MutationObserver(function () { apply(); /* the two-page screen gets its "panes" class after load */ if (root.getAttribute("data-view") === "feed") placeSoon(); }).observe(root, { attributes: true, attributeFilter: ["data-view", "class"] });
    window.addEventListener("resize", placeSoon);
    // reading down hides the button with the others (DJ's rule for every floating button); any scroll up brings it back
    var y0 = 0;
    window.addEventListener("scroll", function () {
      var y = window.scrollY || 0, dy = y - y0; y0 = y;
      // 4.61.6: the bounce at the end of the page isn't a scroll up (the same rule as the bar and Back, 283): it came back alone, on top of See the play
      var end = y + window.innerHeight >= document.documentElement.scrollHeight - 2, dk = document.querySelector("nav.dock"); if (dk && dk.classList.contains("n3-away")) end = true;
      if (y < 24 || (dy < -1 && !end)) btn.classList.remove("fdc-away"); else if (dy > 0 && y > 40) btn.classList.add("fdc-away");
    }, { passive: true });
    window.addEventListener("resize", apply);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", apply);
    window.addEventListener("orientationchange", function () { setTimeout(apply, 250); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) setTimeout(apply, 300); });
    // docking Picture in Picture may only change the safe area, which fires no event: look again every 2 seconds while the
    // Live feed is open, never with a finger down (apply() changes nothing unless the answer changed)
    var down = false;
    document.addEventListener("touchstart", function () { down = true; }, { passive: true, capture: true });
    ["touchend", "touchcancel"].forEach(function (n) { document.addEventListener(n, function () { down = false; }, { passive: true, capture: true }); });
    setInterval(function () { if (!PANE && !down && !document.hidden && state.view === "feed") apply(); }, 2000);
    // the same choice in both pages of the unfolded Duo, and in the phone's other windows
    window.addEventListener("storage", function (e) { if (e.key === KEY) apply(); });
  })();
