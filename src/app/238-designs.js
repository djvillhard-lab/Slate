  // ---------- Designs (3.244.0): Settings > Look and text size > Design ----------
  // DJ (Dec 12, 2026): "build all of those redesign options and make them selectable in settings for users. Including
  // keeping the current design as an option." Four designs: Classic (the app as it was), Glass (Rundown until 3.246.0), Marquee, Press Box.
  // A design is ONE stylesheet (styles/131..133) that only applies while <html data-design="..."> names it; Classic
  // sets no attribute, so nothing changes for anyone who never picks. Kept on this phone (localStorage "slate-design").
  // Release 1 restyles Today's Slate and the bottom bar; other pages follow one release at a time (docs/pages/designs.md).
  var DESIGNS = {
    classic: ["Classic", "The Slate you know."],
    glass: ["Glass", "Frosted, rounded cards that glow with both teams' colors."],  // 3.246.0: replaced Rundown (DJ: "too similar to classic")
    marquee: ["Marquee", "Black, team-color bars and scoreboard numbers."],
    pressbox: ["Press Box", "A sports page: serif type, fine rules, box scores."]
  };
  var DESIGN_ORDER = ["classic", "glass", "marquee", "pressbox"], DESIGN = "classic";
  try { if (localStorage.getItem("slate-design") === "rundown") localStorage.setItem("slate-design", "glass"); } catch (e) {}  // anyone on Rundown moves to its replacement
  try { var savedDesign = localStorage.getItem("slate-design"); if (savedDesign && DESIGNS[savedDesign]) DESIGN = savedDesign; } catch (e) {}
  function applyDesign() {
    var root = document.documentElement;
    if (DESIGN === "classic") root.removeAttribute("data-design"); else root.setAttribute("data-design", DESIGN);
  }
  applyDesign();
  function designName() { return DESIGNS[DESIGN][0]; }
  function drawDesigns() {
    var box = $("design-list"); if (!box || !DESIGNS) return;
    if (!box.dataset.on) {
      box.dataset.on = "1";
      DESIGN_ORDER.forEach(function (k) {
        var d = DESIGNS[k], b = el("button", "dsopt ds-" + k); b.type = "button"; b.setAttribute("data-design-k", k);
        b.setAttribute("aria-label", d[0] + (k === "classic" ? " (default)" : "") + ". " + d[1]);
        var pv = el("span", "ds-pv"); pv.setAttribute("aria-hidden", "true");   // a tiny picture of a game in that design
        pv.appendChild(el("i", "ds-a")); pv.appendChild(el("i", "ds-b")); b.appendChild(pv);
        b.appendChild(el("b", null, d[0] + (k === "classic" ? " · default" : "")));
        b.appendChild(el("em", null, d[1]));
        b.addEventListener("click", function () {
          if (DESIGN === k) return;
          DESIGN = k; try { localStorage.setItem("slate-design", k); } catch (e) {}
          applyDesign(); render();
        });
        box.appendChild(b);
      });
    }
    Array.prototype.forEach.call(box.children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-design-k") === DESIGN ? "true" : "false"); });
  }
  // 3.248.0 (DJ, Dec 13): the design is also picked from the slate's View menu (170-slate-page.js), for everyone. That
  // replaced the admin-only test switch that sat beside Suggestions (3.244.3). designList gives the menu its four rows.
  function designList() { return DESIGN_ORDER.map(function (k) { return [k, DESIGNS[k][0], k === DESIGN]; }); }
  function designSet(k) {
    if (!DESIGNS[k] || k === DESIGN) return;
    DESIGN = k; try { localStorage.setItem("slate-design", k); } catch (e) {}
    applyDesign(); render();
  }
  // the open Duo's two pages (and the screen around them) are separate documents: a pick in one reaches the others here
  window.addEventListener("storage", function (e) {
    if (e.key !== "slate-design" || !e.newValue || !DESIGNS[e.newValue] || e.newValue === DESIGN) return;
    DESIGN = e.newValue; applyDesign(); render();
  });
  // 3.251.0 (DJ, Dec 15): "When current users open slate, I want a quick hint pointing to the view button saying there
  // are new designs to choose from. only show this popup once". One small bubble under the slate's View button, shown
  // the first time the slate draws on this phone ("slate-view-hint"), gone on any tap or after 30 seconds. Never during
  // the welcome, the tour or Simple mode. Everyone gets it once, whichever design they are on.
  var vhEl = null, vhTimer = 0;
  function vhSeen() { try { return localStorage.getItem("slate-view-hint") === "1"; } catch (e) { return true; } }
  function vhBtn() { var b = document.querySelector("#lineup-body .sl-sort"); if (!b) return null; var r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? b : null; }
  function vhPlace() {
    if (!vhEl) return;
    var b = vhBtn(); if (!b || state.view !== "lineup" || $("sl-menu")) { vhClose(); return; }
    var r = b.getBoundingClientRect(), w = vhEl.offsetWidth, vw = document.documentElement.clientWidth;
    var left = Math.max(8, Math.min(vw - w - 8, r.right - w));
    vhEl.style.left = left + "px"; vhEl.style.top = (r.bottom + 10) + "px";
    vhEl.style.setProperty("--vh-x", Math.max(14, Math.min(w - 14, r.left + r.width / 2 - left)) + "px");
    vhEl.style.visibility = r.bottom < 0 || r.top > window.innerHeight ? "hidden" : "";
  }
  function vhClose() {
    if (!vhEl) return;
    vhEl.remove(); vhEl = null; clearTimeout(vhTimer);
    document.removeEventListener("pointerdown", vhClose, true); document.removeEventListener("scroll", vhPlace, true); window.removeEventListener("resize", vhPlace);
  }
  function vhMaybe() {
    if (vhEl) { vhPlace(); return; }
    var root = document.documentElement.classList;
    if (vhSeen() || document.visibilityState !== "visible" || state.view !== "lineup" || root.contains("wl-on") || root.contains("tour-on") || root.contains("sm-on") || !vhBtn()) return;
    try { localStorage.setItem("slate-view-hint", "1"); } catch (e) { return; }  // can't remember it was shown: don't show it at all
    vhEl = el("div", "vh"); vhEl.setAttribute("role", "status");
    vhEl.appendChild(el("b", null, "New designs"));
    vhEl.appendChild(el("span", null, "Tap View to try Glass, Marquee or Press Box."));
    document.body.appendChild(vhEl); vhPlace();
    if (!vhEl) return;
    setTimeout(function () { if (vhEl) document.addEventListener("pointerdown", vhClose, true); }, 600);  // not the tap that opened the page
    document.addEventListener("scroll", vhPlace, true); window.addEventListener("resize", vhPlace);
    vhTimer = setTimeout(vhClose, 30000);
  }
  var renderLineupVh = renderLineup; renderLineup = function () { renderLineupVh.apply(this, arguments); try { setTimeout(vhMaybe, 400); } catch (e) {} };
