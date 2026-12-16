  // ---------- "Watching too" (Web 3.255.0, DJ, Dec 16, 2026: Olivia's idea, on by default) ----------
  // A line on a slate card when someone else in the family has the same game on their slate: "👀 Drew is watching too".
  // The server answers who (worker/cowatch.js, POST /api/cowatch): DJ and the people he added, never people who signed up
  // on their own or the test account. Asked once when the slate draws for today, then at most every 10 minutes while
  // the slate is being drawn again (no timer). Settings > My slate > Watching too turns it off both ways.
  var CW = { date: "", at: 0, busy: false, games: {}, off: false, family: false };
  try { CW.off = localStorage.getItem("slate-cw-off") === "1"; CW.family = localStorage.getItem("slate-cw-fam") !== "0"; } catch (e) {}
  var CW_EVERY = 10 * 60000;
  function cwAsk(body) {
    var pass = slatePass(); if (!pass) return;
    CW.busy = true; body.pass = pass;
    fetch("/api/cowatch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        CW.busy = false; if (!j || !j.ok) return;
        var before = JSON.stringify([CW.games, CW.off, CW.family]);
        CW.date = body.date; CW.at = Date.now(); CW.games = j.games || {}; CW.off = !!j.off; CW.family = !!j.family;
        try { localStorage.setItem("slate-cw-off", CW.off ? "1" : "0"); localStorage.setItem("slate-cw-fam", CW.family ? "1" : "0"); } catch (e) {}
        cwSeg();
        if (JSON.stringify([CW.games, CW.off, CW.family]) !== before) render();
      }, function () { CW.busy = false; });
  }
  function cwNeed() {
    if (CW.busy || CW.off || !CW.family || document.hidden || !slatePass() || state.date !== todayInHome()) return;
    if (CW.date === state.date && Date.now() - CW.at < CW_EVERY) return;
    CW.at = Date.now();   // a failed ask waits the same 10 minutes
    cwAsk({ date: state.date });
  }
  // the card's line, for an upcoming or live game on today's slate
  function cwNode(g) {
    if (!g || g.custom || CW.off) return null;
    cwNeed();
    if (CW.date !== state.date) return null;
    var who = CW.games[String(g.id)]; if (!who || !who.length) return null;
    var names = who.length === 1 ? who[0] : who.length === 2 ? who[0] + " and " + who[1] : who.slice(0, -1).join(", ") + " and " + who[who.length - 1];
    var p = el("p", "g-lu g-cw"); p.appendChild(el("b", null, "👀 " + names)); p.appendChild(document.createTextNode((who.length === 1 ? " is" : " are") + " watching too"));
    p.title = names + (who.length === 1 ? " has" : " have") + " this game on their slate";
    return p;
  }
  // Settings > My slate: the On / Off switch, shown only to the family
  function cwSeg() {
    var s = $("cw-seg"), row = $("cw-row"); if (!s || !row) return;
    row.hidden = !slatePass() || !CW.family;
    Array.prototype.forEach.call(s.children, function (b) { b.setAttribute("aria-pressed", (b.getAttribute("data-v") === "off") === CW.off ? "true" : "false"); });
  }
  if ($("cw-seg")) Array.prototype.forEach.call($("cw-seg").children, function (b) {
    b.addEventListener("click", function () {
      var off = b.getAttribute("data-v") === "off"; if (off === CW.off) return;
      CW.off = off; if (off) CW.games = {};
      try { localStorage.setItem("slate-cw-off", off ? "1" : "0"); } catch (e) {}
      cwSeg(); render();
      cwAsk({ date: todayInHome(), off: off });
    });
  });
  cwSeg();
