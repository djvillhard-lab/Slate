  // ---------- Designs (3.244.0): Settings > Look and text size > Design ----------
  // DJ (Dec 12, 2026): "build all of those redesign options and make them selectable in settings for users. Including
  // keeping the current design as an option." Three designs: Classic (the app as it was), Glass (Rundown until 3.246.0), Marquee.
  // Press Box was a fourth until DJ had it deleted (Dec 27, 2026).
  // A design is ONE stylesheet (styles/131, 132) that only applies while <html data-design="..."> names it; Classic
  // sets no attribute, so nothing changes for anyone who never picks. Kept on this phone (localStorage "slate-design").
  // Release 1 restyles Today's Slate and the bottom bar; other pages follow one release at a time (docs/pages/designs.md).
  var DESIGNS = {
    classic: ["Classic", "The Slate you know."],
    glass: ["Glass", "Frosted, rounded cards that glow with both teams' colors."],  // 3.246.0: replaced Rundown (DJ: "too similar to classic")
    marquee: ["Marquee", "Black, team-color bars and scoreboard numbers."]
  };
  var DESIGN_ORDER = ["classic", "glass", "marquee"], DESIGN = "classic";
  try { if (localStorage.getItem("slate-design") === "rundown") localStorage.setItem("slate-design", "glass"); } catch (e) {}  // anyone on Rundown moves to its replacement
  try { if (localStorage.getItem("slate-design") === "pressbox") localStorage.setItem("slate-design", "classic"); } catch (e) {}  // anyone on Press Box moves to Classic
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
          applyDesign(); applyLook(); render();
        });
        box.appendChild(b);
      });
    }
    Array.prototype.forEach.call(box.children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-design-k") === DESIGN ? "true" : "false"); });
  }
  // 3.252.0 (DJ, Dec 15: "Add a light version for marquee. And make a light and dark version selector in the view menu").
  // Light or dark IS the app's look (state.look: "dark" Midnight, "paper" Sunday Paper), saved with the person's
  // settings as before. Classic shows those two themes; Marquee has a light palette of its own keyed on data-look
  // (132-design-marquee.css). A design not in DESIGN_LIGHT is told it is dark whatever
  // the saved look says, so logos and team colors are picked for the dark page it really draws.
  var DESIGN_LIGHT = { classic: 1, marquee: 1, glass: 1 };  // 3.253.0: every design (DJ picked "All four designs get Light")
  function designHasLight() { return !!DESIGN_LIGHT[DESIGN]; }
  var applyLookDs = applyLook; applyLook = function () {
    var o = applyLookDs.apply(this, arguments);
    if (!designHasLight()) document.documentElement.setAttribute("data-look", "dark");
    return o;
  };
  var themeIsDarkDs = themeIsDark; themeIsDark = function () { return !designHasLight() || themeIsDarkDs(); };
  // the View menu's row: [key, label, is it the current one]; none for a design with no light version
  function lookList() { if (!designHasLight()) return []; var lt = THEMES[lookKey()] && THEMES[lookKey()][1] === "light"; return [["dark", "Dark", !lt], ["paper", "Light", lt]]; }
  function lookSet(k) { if (!THEMES[k] || lookKey() === k) return; snowStop(); state.look = k; state.accent = THEMES[k][2]; applyLook(); saveLook(); render(); }
  // 3.248.0 (DJ, Dec 13): the design is also picked from the slate's View menu (170-slate-page.js), for everyone. That
  // replaced the admin-only test switch that sat beside Suggestions (3.244.3). designList gives the menu its choices.
  function designList() { return DESIGN_ORDER.map(function (k) { return [k, DESIGNS[k][0], k === DESIGN]; }); }
  function designSet(k) {
    if (!DESIGNS[k] || k === DESIGN) return;
    DESIGN = k; try { localStorage.setItem("slate-design", k); } catch (e) {}
    applyDesign(); applyLook(); render();
  }
  // the open Duo's two pages (and the screen around them) are separate documents: a pick in one reaches the others here
  window.addEventListener("storage", function (e) {
    if (e.key !== "slate-design" || !e.newValue || !DESIGNS[e.newValue] || e.newValue === DESIGN) return;
    DESIGN = e.newValue; applyDesign(); applyLook(); render();
  });
  // the same for light or dark and text size on a phone that isn't logged in (logged in, they come with the settings)
  window.addEventListener("storage", function (e) {
    if (e.key !== "lineup.look" || !e.newValue || slatePass()) return; var n = null, ch = false; try { n = JSON.parse(e.newValue); } catch (x) {}
    ["look", "accent", "textSize", "textSizeWide"].forEach(function (k) { if (n && typeof n[k] === "string" && n[k] !== (state[k] || "")) { state[k] = n[k]; ch = true; } });
    if (ch) { applyLook(); render(); }
  });
  // 3.251.0 (DJ, Dec 15): "When current users open slate, I want a quick hint pointing to the view button saying there
  // are new designs to choose from. only show this popup once". One small bubble under the slate's View button, shown
  // on the slate until View is tapped (see 3.251.1 below). Never during
  // the welcome, the tour or Simple mode. Everyone gets it once, whichever design they are on.
  var vhEl = null;
  // To show both notes to everyone again (DJ asked twice on Dec 15: "reset it for all users"), change this value.
  var VH_DONE = "done-2";
  function vhSeen() { try { return localStorage.getItem("slate-view-hint") === VH_DONE; } catch (e) { return true; } }
  function vhBtn() { var b = !slBan() && document.querySelector("#lineup-body .sl-sort"); if (!b) return null; var r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? b : null; }
  function vhPlace() {
    if (!vhEl) return;
    if ($("sl-menu")) { vhDone(); return; }
    var b = vhBtn(), rc = document.documentElement.classList;
    // 3.253.6 (app review, change 3): the welcome, the tour or Simple mode opening after the bubble showed put it on top of them
    // (a brand-new phone: "New designs" sat over the welcome). It steps aside, not done, and comes back with the slate
    if (!b || state.view !== "lineup" || vhSeen() || rc.contains("wl-on") || rc.contains("tour-on") || rc.contains("sm-on") || vhNew()) { vhClose(); return; }  // off the slate it steps aside, and comes back with the slate
    var r = b.getBoundingClientRect(), w = vhEl.offsetWidth, vw = document.documentElement.clientWidth;
    var left = Math.max(8, Math.min(vw - w - 8, r.right - w));
    vhEl.style.left = left + "px"; vhEl.style.top = (r.bottom + 10) + "px";
    vhEl.style.setProperty("--vh-x", Math.max(14, Math.min(w - 14, r.left + r.width / 2 - left)) + "px");
    vhEl.style.visibility = r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > vw ? "hidden" : "";
    vhGap(r.bottom);
  }
  // 3.254.6 (HQ review, Dec 16: the bubble sat over the first game card until View was tapped): the first thing that
  // starts below the View button is moved down by the bubble's height, so the games move down and nothing is covered.
  // It looks inside a block that straddles the button's row (on a phone the first time heading shares that row).
  var vhSp = null, vhM = 0;
  function vhGap(below) {
    var h = vhEl ? vhEl.offsetHeight + 16 : 0;
    if (vhSp && vhSp.isConnected) { vhSp.style.marginTop = (h + vhM) + "px"; return; }
    vhSp = null;
    var box = $("lineup-body"), at = null;
    for (var depth = 0; box && !at && depth < 4; depth++) {
      var next = null;
      Array.prototype.forEach.call(box.children, function (c) {
        if (at || next || !c.offsetHeight || c.classList.contains("sl-sort-row")) return;
        var r = c.getBoundingClientRect(); if (r.bottom <= below + 8) return;   // above the button's bottom, or just past it (a time heading)
        if (r.top >= below - 2) at = c; else next = c;
      });
      box = next;
    }
    if (!at) return;
    vhSp = at; vhM = parseFloat(getComputedStyle(at).marginTop) || 0; vhSp.style.marginTop = (h + vhM) + "px";
  }
  // a new person: the welcome still to finish, or finished under three days ago. "New designs" is news only to people who knew Slate before
  function vhNew() { try { var j = Number(localStorage.getItem("slate-joined") || 0); return !!localStorage.getItem("slate-welcome") || (j > 0 && Date.now() - j < 3 * 864e5); } catch (e) { return false; } }
  function vhClose() {
    if (vhSp) { vhSp.style.marginTop = ""; vhSp = null; }
    if (!vhEl) return;
    vhEl.remove(); vhEl = null;
    document.removeEventListener("scroll", vhPlace, true); window.removeEventListener("resize", vhPlace);
  }
  // 3.251.1 (DJ, Dec 15: "make the popup message stick until the view button is clicked"): no timer and no tap-anywhere.
  // Only a tap on View marks it done ("slate-view-hint" = "done"); until then it is back every time the slate shows.
  function vhDone() { try { localStorage.setItem("slate-view-hint", VH_DONE); } catch (e) {} vhClose(); }
  // DJ, same day: "once clicked, another message pointed to the design choices, always showing until that view menu is
  // closed". That first tap on View sets vhTip; slMenu calls vhMenu each time it draws the menu (a design or text size
  // pick draws it again), and the note sits over the Design buttons until the menu is really closed.
  var vhTip = false;
  document.addEventListener("click", function (e) { var t = e.target; if (t && t.closest && slatePass() && t.closest("#lineup-body .sl-sort")) { if (!vhSeen()) vhTip = true; vhDone(); } }, true);
  // DJ, later the same day: "make that appear to the left of the dropdown menu and point at the 4 new designs". The
  // note is its own bubble (.vh-side) left of the menu, level with the Design buttons, its arrow pointing right at
  // them. Only when there is under 72 points beside the menu does it go inside, in the Design heading's place.
  var vhSide = null, vhObs = null;
  function vhSideOff() { if (vhSide) { vhSide.remove(); vhSide = null; } }
  function vhNote(cls) { var n = el("p", cls); n.setAttribute("role", "status"); n.appendChild(el("b", null, "New designs")); n.appendChild(el("span", null, "Pick one to try it.")); return n; }
  function vhMenu(m) {
    vhSideOff(); if (!vhTip) return;
    var h = null; Array.prototype.forEach.call(m.querySelectorAll(".sl-menu-h"), function (x) { if (x.textContent === "Design") h = x; });
    var g = h && h.nextElementSibling; if (!g) return;
    if (!vhObs && window.MutationObserver) {   // the menu is a child of <body>: when it is gone (and not just being redrawn) the note goes too
      vhObs = new MutationObserver(function () { if (!$("sl-menu")) { vhTip = false; vhSideOff(); vhObs.disconnect(); vhObs = null; } });
      vhObs.observe(document.body, { childList: true });
    }
    setTimeout(function () {   // after slMenu has put the menu on the page and placed it
      if (!vhTip || !m.parentNode) return;
      // the menu is still easing in (scaled), so its drawn box is a little off: use where it was placed
      var ml = m.offsetLeft, gt = m.offsetTop + g.offsetTop - m.scrollTop, room = ml - 8 - 12;
      if (room < 72) { if (!m.querySelector(".vh-in")) { m.insertBefore(vhNote("vh-in"), g); h.style.display = "none"; } return; }
      vhSideOff(); vhSide = vhNote("vh-side"); vhSide.style.width = Math.min(132, room) + "px"; document.body.appendChild(vhSide);
      vhSide.style.left = (ml - 12 - vhSide.offsetWidth) + "px";
      vhSide.style.top = Math.max(8, Math.min(window.innerHeight - vhSide.offsetHeight - 8, gt + g.offsetHeight / 2 - vhSide.offsetHeight / 2)) + "px";
    }, 0);
  }

  function vhMaybe() {
    // never for someone just looking around, and never over the log-in page (Dec 21 review)
    if (!slatePass() || $("gate")) { vhClose(); return; }
    if (vhEl) { vhPlace(); return; }
    var root = document.documentElement.classList;
    if (vhSeen() || document.visibilityState !== "visible" || state.view !== "lineup" || root.contains("wl-on") || root.contains("tour-on") || root.contains("sm-on") || !vhBtn()) return;
    try { localStorage.getItem("slate-view-hint"); } catch (e) { return; }  // can't remember it was tapped: don't show it at all
    if (vhNew()) return;
    vhEl = el("div", "vh"); vhEl.setAttribute("role", "status");
    vhEl.appendChild(el("b", null, "New designs"));
    vhEl.appendChild(el("span", null, "Tap View to try Glass or Marquee."));
    document.body.appendChild(vhEl); vhPlace();
    if (!vhEl) return;
    document.addEventListener("scroll", vhPlace, true); window.addEventListener("resize", vhPlace);
  }
  var renderLineupVh = renderLineup; renderLineup = function () { renderLineupVh.apply(this, arguments); try { if (vhEl) vhPlace(); setTimeout(vhMaybe, 400); } catch (e) {} };  // 4.53.10: a redraw keeps the room under the bubble; the games jumped up and back
  var renderVh = render; render = function () { var out = renderVh.apply(this, arguments); try { if (vhEl) setTimeout(vhPlace, 50); else if (!vhSeen()) setTimeout(vhMaybe, 400); dsFitSoon(); } catch (e) {} return out; };
  // 3.251.4 (DJ, Dec 15: "Feels like the word series could fit here"): Marquee puts the channel and clock on
  // the league line's own row, at the right, and the league line was simply capped at about half the card, so an event
  // name was cut with room to spare. Here each league line is given all the room up to the first thing on its right.
  function dsFitLeague() {
    if (DESIGN !== "marquee") {   // back in a design that sizes the line itself: take the width off again
      Array.prototype.forEach.call(document.querySelectorAll("#lineup-body .g-lg, #games-body .g-lg"), function (l) { if (l.style.maxWidth) l.style.maxWidth = ""; });
      return;
    }
    var jobs = [];
    Array.prototype.forEach.call(document.querySelectorAll("#lineup-body .g.panel, #games-body .g.panel"), function (p) {
      var l = p.querySelector(".g-main > .g-lg"), sd = null; if (!l || !l.offsetWidth) return;
      Array.prototype.forEach.call(p.children, function (c) { if (c.classList.contains("g-side")) sd = c; });
      if (!sd || !sd.offsetWidth || getComputedStyle(sd).position !== "absolute") { if (l.style.maxWidth) jobs.push([l, ""]); return; }  // small cards and others stack: the stylesheet's cap stands
      var lr = l.getBoundingClientRect(), sr = sd.getBoundingClientRect(), k = lr.width ? l.offsetWidth / lr.width : 1;
      if (sr.bottom <= lr.top || sr.top >= lr.bottom) { if (l.style.maxWidth) jobs.push([l, ""]); return; }
      var w = Math.floor((sr.left - lr.left) * k - 12); if (w < 60) return;
      if (l.style.maxWidth !== w + "px") jobs.push([l, w + "px"]);
    });
    jobs.forEach(function (j) { j[0].style.maxWidth = j[1]; });  // all the measuring first, then the writing
  }
  var dsFitT = 0; function dsFitSoon() { clearTimeout(dsFitT); dsFitT = setTimeout(dsFitLeague, 80); }
  var renderLineupFit = renderLineup; renderLineup = function () { var o = renderLineupFit.apply(this, arguments); dsFitSoon(); return o; };
  var renderGamesFit = renderGames; renderGames = function () { var o = renderGamesFit.apply(this, arguments); dsFitSoon(); return o; };
  if (typeof agDraw === "function") { var agDrawFit = agDraw; agDraw = function () { var o = agDrawFit.apply(this, arguments); dsFitSoon(); return o; }; }
  window.addEventListener("resize", dsFitSoon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(dsFitSoon);
