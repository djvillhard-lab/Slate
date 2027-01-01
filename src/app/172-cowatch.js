  // ---------- "Watching too" (Web 3.255.0, DJ, Dec 16, 2026: Olivia's idea, on by default) ----------
  // A line on a slate card when a friend has the same game on their slate: "👀 Drew is watching too".
  // The server answers who (worker/cowatch.js, POST /api/cowatch): your accepted friends (DJ, Dec 29:
  // "All are users, there can be friends in the app"; it was a family list before). Four or more names shorten to two and a
  // count, and a tap on the line shows everyone. Asked once when the slate draws for today, then at most every 10 minutes while
  // the slate is being drawn again (no timer). Settings > My slate > Watching too turns it off both ways.
  var CW = { date: "", at: 0, busy: false, games: {}, off: false, friends: true, ids: null, open: {} };
  try { CW.off = localStorage.getItem("slate-cw-off") === "1"; CW.friends = localStorage.getItem("slate-cw-friends") !== "0"; } catch (e) {}
  (function () { var k = keptGet("cw"), u = ""; try { u = localStorage.getItem("slate-user") || ""; } catch (e) {} if (k && k.v.u === u) { CW.date = k.v.d; CW.games = k.v.g || {}; } })();  // 4.53.10: the line is there on opening
  var CW_EVERY = 10 * 60000;
  function cwAsk(body) {
    var pass = slatePass(); if (!pass) return;
    CW.busy = true; body.pass = pass;
    fetch("/api/cowatch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        CW.busy = false; if (!j || !j.ok) return;
        var before = JSON.stringify([CW.games, CW.off, CW.friends]);
        CW.date = body.date; CW.at = Date.now(); CW.games = j.games || {}; CW.off = !!j.off; CW.friends = !!j.friends;
        try { localStorage.setItem("slate-cw-off", CW.off ? "1" : "0"); localStorage.setItem("slate-cw-friends", CW.friends ? "1" : "0"); } catch (e) {}
        cwSeg(); try { keptPut("cw", { u: localStorage.getItem("slate-user") || "", d: CW.date, g: CW.games }); } catch (e) {}
        if (JSON.stringify([CW.games, CW.off, CW.friends]) !== before) render();
      }, function () { CW.busy = false; });
  }
  function cwNeed() {
    if (CW.busy || CW.off || !CW.friends || document.hidden || !slatePass() || state.date !== todayInHome()) return;
    if (CW.date === state.date && Date.now() - CW.at < CW_EVERY) return;
    CW.at = Date.now();   // a failed ask waits the same 10 minutes
    cwAsk({ date: state.date });
  }
  // the Friends list came in (174-friends.js): a new or removed friend is asked about right away, not in 10 minutes
  function cwFriends(list) {
    var ids = list.map(function (f) { return f.id; }).sort().join(","), had = CW.ids; CW.ids = ids;
    if (had === ids || (had == null && (CW.friends || !ids))) return;
    CW.friends = !!ids || CW.friends; CW.at = 0; cwSeg(); cwNeed();
  }
  function cwJoin(who) { return who.length === 1 ? who[0] : who.slice(0, -1).join(", ") + " and " + who[who.length - 1]; }
  // the card's line, for an upcoming or live game on today's slate
  function cwNode(g) {
    if (!g || g.custom || CW.off) return null;
    cwNeed();
    if (CW.date !== state.date) return null;
    var who = CW.games[String(g.id)]; if (!who || !who.length) return null;
    var names = cwJoin(who), many = who.length > 3, p = el("p", "g-lu g-cw"), box = p;
    if (many) {
      box = el("button", "cw-more"); box.type = "button"; p.appendChild(box);
      box.addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); CW.open[g.id] = !CW.open[g.id]; fill(); });
    }
    var fill = function () {
      var all = !many || CW.open[g.id];
      box.textContent = ""; box.appendChild(el("b", null, "👀 " + (all ? names : who[0] + ", " + who[1] + " and " + (who.length - 2) + " others")));
      box.appendChild(document.createTextNode((who.length === 1 ? " is" : " are") + " watching too"));
      if (many) box.setAttribute("aria-expanded", all ? "true" : "false");
    };
    fill();
    p.title = names + (who.length === 1 ? " has" : " have") + " this game on their slate";
    return p;
  }
  // Settings > My slate: the On / Off switch, shown once you have a friend
  function cwSeg() {
    var s = $("cw-seg"), row = $("cw-row"); if (!s || !row) return;
    row.hidden = !slatePass() || !CW.friends;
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
