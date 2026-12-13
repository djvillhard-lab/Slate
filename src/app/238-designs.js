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
  // 3.244.3 (DJ, Dec 12: "Make a button next to the suggestions button that immediately switches the app design, just for
  // me for testing purposes"): admin only. It sits left of Suggestions and shows the current design's name (3.244.4),
  // and each tap moves to the next design (Classic, Glass, Marquee, Press Box, round again). Same saved choice as Settings.
  function dsQuickBtn() {
    var body = $("lineup-body"), row = body && body.querySelector(".sl-sort-row"); if (!row || row.querySelector(".ds-quick")) return;
    if (typeof isAdmin !== "function" || !isAdmin()) return;
    var sort = row.querySelector(".ssg-btn") || row.querySelector(".sl-sort"); if (!sort) return;  // 3.244.4 (DJ): left of Suggestions, name written out
    var b = el("button", "ssg-btn ds-quick", designName()); b.type = "button";
    b.setAttribute("aria-label", "Design: " + designName() + ". Tap for the next design");
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      DESIGN = DESIGN_ORDER[(DESIGN_ORDER.indexOf(DESIGN) + 1) % DESIGN_ORDER.length];
      try { localStorage.setItem("slate-design", DESIGN); } catch (e2) {}
      applyDesign(); render();
    });
    row.insertBefore(b, sort);
    if (typeof slSortPlace === "function") slSortPlace();
  }
  var renderLineupDs = renderLineup; renderLineup = function () { renderLineupDs.apply(this, arguments); try { dsQuickBtn(); } catch (e) {} };
