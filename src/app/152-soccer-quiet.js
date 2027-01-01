  // ---------- Quiet lines between plays (Jan 1, 2027, the third of DJ's five soccer picks): "Leeds: 14 passes in a row", "Third tackle by Garner" ----------
  // At most one slim line between two cards, in the stoppage lines' look (fsLine, 159-feed-stops.js), from the events ESPN's full feed has there (SCC,
  // 151-soccer-detail.js). Long passing runs, and a player's 3rd, 5th, 7th... tackle or interception or 5th, 8th... clearance. Notes: docs/pages/live-feed.md.
  var SCQ = { run: 12, tackle: 3, interception: 3, clear: 5 }, SCQ_ORD = ["", "", "", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "11th", "12th", "13th", "14th", "15th", "16th", "17th", "18th", "19th", "20th"];
  // everything worth a line, in match order: { i: where it is in the feed, min, t: team id, w: how much it stands out, n + kind, who }
  function scqFind(C) {
    var out = [], cnt = {}, run = null, done = function () { if (run && run.n >= SCQ.run) out.push({ i: run.i, min: run.min, t: run.t, w: run.n / SCQ.run, n: run.n, kind: "run" }); run = null; };
    C.ids.forEach(function (id, i) {
      var p = C.by[id], ty = String((p.type || {}).text || ""), t = String((p.team || {}).id || ""), min = (p.clock || {}).displayValue || "", m; if (!t) { done(); return; }
      if (/^(assist|assists shot)$/i.test(ty)) return;
      if ((m = /^(tackle|interception|clear)$/i.exec(ty))) {
        var k = m[1].toLowerCase(), who = String((((p.participants || [])[0] || {}).athlete || {}).id || ""), key = k + who, c = who ? (cnt[key] = (cnt[key] || 0) + 1) : 0, a = SCQ[k];
        if (c >= a && (c - a) % (k === "clear" ? 3 : 2) === 0 && SCQ_ORD[c]) out.push({ i: i, min: min, t: t, w: c / a, n: c, kind: k, who: who }); }
      // a pass counts once the same team has the ball next, so one that went astray ends the run without being in it
      if (run && run.t !== t) { if (/^attempted tackle$/i.test(ty)) return; done(); }
      if (run && run.wait && /^(pass|cross|take on|ball touch|shot .*|goal.*)$/i.test(ty)) { run.n++; run.wait = false; run.i = i; run.min = min; }
      if (/^pass$/i.test(ty)) { if (!run) run = { t: t, n: 0, i: i, min: min }; run.wait = true; }
      else if (!/^(take on|ball touch|cross)$/i.test(ty)) done();
    });
    done(); return out;
  }
  function scqLines(list, g, sum, live) {
    var C = SCC[String(((sum || {}).header || {}).id || "")]; if (!C || !C.all || FX.pl) return; var nm = scNames(sum), side = {}, at = {}, cards = [];
    ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (k) { side[String((k.team || {}).id || "")] = k.homeAway === "home" ? "home" : "away"; }); C.ids.forEach(function (id, i) { at[id] = i; });
    Array.prototype.forEach.call(list.querySelectorAll(".fd-play[data-id^=p]"), function (c) { var i = at[c.getAttribute("data-id").slice(1)]; if (i != null) cards.push({ i: i, el: c }); }); if (!cards.length) return;
    // newest card first. A delay holds the cards, so nothing newer than the top one is told while it's on
    var finds = scqFind(C), held = live && fdDelay(g.id) > 0;
    cards.forEach(function (c, j) {
      var to = j ? cards[j - 1].i : held ? c.i : 1e9, best = finds.filter(function (f) { return f.i > c.i && f.i < to; }).sort(function (a, b) { return b.w - a.w; })[0]; if (!best || !side[best.t]) return;
      var who = best.who && nm[best.who] ? scLast(nm[best.who]) : "", tx = best.kind === "run" ? short(g, side[best.t]) + ": " + best.n + " passes in a row" : who ? SCQ_ORD[best.n] + " " + (best.kind === "clear" ? "clearance" : best.kind) + " by " + who : ""; if (!tx) return;
      var l = fsLine("", tx, best.min); l.firstChild.remove(); l.classList.add("sc-quiet"); list.insertBefore(l, c.el);
    });
  }
