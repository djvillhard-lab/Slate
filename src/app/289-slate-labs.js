  // ---- Settings > Look and text size > Slate Labs (the admin account only) ----
  // The card for things only DJ sees until he says yes. The rows come from their own files: 292-scenes.js, 293-catch-up.js.
  var labsSettings0 = renderSettings;
  renderSettings = function () { labsSettings0(); labsCard(); };
  function labsCard() {
    var nav = $("nav-seg"), at = nav && nav.closest(".setcard"), box = $("labs-set"), hd = $("labs-h");
    if (!isAdmin()) { if (box) { hd.remove(); box.remove(); } return; }
    if (!at || box) return;
    hd = el("div", "sec"); hd.id = "labs-h"; hd.appendChild(el("h2", null, "Slate Labs"));
    box = el("div", "setcard"); box.id = "labs-set"; box.appendChild(el("p", "hint", "Things being tried out. Only your account sees them."));
    at.after(hd, box);
  }
  // 4.47.3: the New navigation bar and the Duo sidebar were removed (DJ, Dec 31, 2026). Their saved switches go too.
  ["nav", "tabs", "more", "side"].forEach(function (k) { try { localStorage.removeItem("slate-labs-" + k); } catch (e) {} });
