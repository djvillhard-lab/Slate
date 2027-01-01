  // ---------- The slim lines between soccer cards (Jan 1, 2027; 4.77: DJ, "I expected more plays to come through now") ----------
  // Goals, shots, fouls, cards and subs keep their full cards. Everything else worth knowing is one slim line, from the events ESPN's full feed has (SCC,
  // 151-soccer-detail.js): dribbles past a defender, tackles, interceptions, crosses and who dealt with them, passes and runs into the box, switches, headers
  // in the box, the keeper coming out, throw-ins near the box, and a passing run as one line: how many, from where to where, and who was in it.
  // The best one in each `SCQ.every` seconds of play shows. Checked against ESPN's own player totals; notes: docs/pages/live-feed.md. Count: node scripts/soccer_check.js --lines <full feed>.json
  var SCQ = { every: 20, run: 8, min: 2, seen: {} }, SCQ_ORD = ["", "", "", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "11th", "12th", "13th", "14th", "15th", "16th", "17th", "18th", "19th", "20th"];
  // how far into the full feed this page may look: all of it, or with a delay on up to what had come in when the summary on show did (sum.scUp), or to its newest card
  function scUpto(C, sum, held) {
    if (!held) return C.ids.length; var u = sum.scUp && C.by[sum.scUp.id] ? C.ids.lastIndexOf(sum.scUp.id) : -1; if (u >= 0) return u + 1;
    var at = {}, end = C.ids.length; (sum.commentary || []).forEach(function (c) { if (c.play && c.play.id) at[String(c.play.id)] = 1; }); for (; end > 0 && !at[C.ids[end - 1]]; end--); return end;
  }
  function scqZone(x, y) { var w = y >= 79 ? "left wing" : y <= 21 ? "right wing" : ""; return x < 17 && !w ? "their own box" : x < 50 ? "their own half" : x >= 83 && !w ? "the box" : w ? "the " + w : x < 66.7 ? "midfield" : "the edge of the box"; }
  // every line the feed could have, in match order: { i: its place, id, t: team, w: how much it matters, at: ESPN's time, min, tx: [words, { b: name }, ...] }
  function scqFind(C, end, nm) {
    var out = [], ev = [], cnt = {}, used = {}, run = null, i, N = function (id) { return { b: scLast(nm[id] || "") }; };
    for (i = 0; i < end; i++) { var p = C.by[C.ids[i]], ty = String((p.type || {}).text || "").toLowerCase(); if (/^(assist|assists shot|attempted tackle|corner awarded|shield ball opp)$/.test(ty)) continue;
      var n = function (k) { return typeof p[k] === "number" ? p[k] : null; }; ev.push({ i: i, id: C.ids[i], ty: ty, t: String((p.team || {}).id || ""), who: String((((p.participants || [])[0] || {}).athlete || {}).id || ""), x: n("fieldPositionX"), y: n("fieldPositionY"), x2: n("fieldPosition2X"), y2: n("fieldPosition2Y"), at: Date.parse(p.wallclock || "") || 0, per: (p.period || {}).number, min: (p.clock || {}).displayValue || "" }); }
    var add = function (e, w, tx) { if (tx.some(function (x) { return x.b === ""; })) return; out.push({ i: e.i, id: e.id, t: e.t, w: w, at: e.at, min: e.min, per: e.per, tx: tx }); };
    var box = function (x, y) { return x >= 83 && y > 21 && y < 79; }, wing = function (e) { return e.y >= 79 ? " on the left" : e.y <= 21 ? " on the right" : ""; }, shot = function (e) { return e && /^(shot |goal$|goal - |own goal)/.test(e.ty); };
    var nth = function (k, e) { var c = cnt[k + e.who] = (cnt[k + e.who] || 0) + 1; return c > 2 && SCQ_ORD[c] ? ", " + SCQ_ORD[c] + " " + k : ""; };
    var done = function () { if (run && run.n >= SCQ.run) { var who = Object.keys(run.who).filter(function (k) { return nm[k]; }).sort(function (a, b) { return run.who[b] - run.who[a]; }).slice(0, 3), a = scqZone(run.a.x, run.a.y), b = scqZone(run.z.x, run.z.y), tx = [{ team: run.t }, " " + run.n + " passes in a row" + (a === b ? " around " + a : " from " + a + " to " + b)]; if (who.length > 1) { tx.push(", mostly "); who.forEach(function (k, j) { if (j) tx.push(j === who.length - 1 ? " and " : ", "); tx.push(N(k)); }); } add(Object.assign({}, run.last, { id: run.a.id }), 2.6 + run.n / 8, tx); } run = null; };
    ev.forEach(function (e, j) {
      var q = ev[j + 1], pr = ev[j - 1], own = q && q.t === e.t && q.t, opp = q && q.t && q.t !== e.t, near = function (o) { return o && o.t && o.t !== e.t && Math.abs(o.at - e.at) <= 2000; };
      if (!e.t || e.x == null) { done(); return; }
      // a pass counts in a run once its own side has the ball next, so one that went astray ends the run without being in it
      if (run && run.t !== e.t) done();
      if (run && run.wait && !/^(foul|offside|out|dispossessed|yellow card|red card|substitution)$/.test(e.ty)) { run.n++; run.wait = false; run.last = e; run.z = e; if (e.who) run.who[e.who] = (run.who[e.who] || 0) + 1; }
      if (e.ty === "pass") { if (!run) { run = { t: e.t, n: 0, a: e, z: e, last: e, who: {} }; if (e.who) run.who[e.who] = 1; } run.wait = true; } else if (!/^(take on|ball touch|cross)$/.test(e.ty)) done();
      if (e.ty === "take on") { if (!near(pr) && !near(q) && own || own && !(pr && pr.ty === "tackle" && near(pr)) && q.ty !== "tackle") add(e, box(e.x, e.y) ? 6 : e.x > 66.7 ? 5 : 3, [N(e.who), " beats a defender" + (box(e.x, e.y) ? " in the box" : wing(e))]); }
      else if (e.ty === "tackle") { var L = [pr, q].filter(function (o) { return near(o) && /^(take on|dispossessed)$/.test(o.ty) && nm[o.who]; })[0], k = nth("tackle", e); add(e, (e.x > 66.7 || e.x < 17 ? 5 : 3) + (k ? 0.5 : 0), L ? [N(e.who), " tackles ", N(L.who), (e.x > 66.7 ? ", high up the pitch" : e.x < 17 && box(100 - e.x, 100 - e.y) ? ", in the box" : "") + k] : [N(e.who), " makes a tackle" + (e.x > 66.7 ? ", high up the pitch" : "") + k]); }
      else if (e.ty === "interception") { var k2 = nth("interception", e); add(e, (e.x > 66.7 ? 5 : 2.6) + (k2 ? 0.5 : 0), [N(e.who), " cuts out a pass" + (e.x > 66.7 ? ", high up the pitch" : "") + k2]); }
      else if (e.ty === "aerial") { if (box(e.x, e.y)) add(e, 3, [N(e.who), " wins a header in the box"]); else if (e.x < 17 && box(100 - e.x, 100 - e.y)) add(e, 2.4, [N(e.who), " wins a header in defense"]); }
      else if (/^(claim|punch|smother|keeper sweeper)$/.test(e.ty)) { if (!used[e.id]) add(e, 4, [N(e.who), { claim: " comes out and claims it", punch: " punches it away", smother: " smothers the ball", "keeper sweeper": " comes off the line to sweep up" }[e.ty]]); }
      else if (e.ty === "clear") { var k3 = nth("clearance", e); if (!used[e.id]) add(e, 2 + (k3 ? 0.5 : 0), [N(e.who), " clears" + k3]); }
      else if (e.ty === "blocked pass") add(e, 2, [N(e.who), " blocks a pass"]);
      else if (e.ty === "throw in" && e.x > 82 && !shot(q)) add(e, 2.5, ["Throw-in by ", N(e.who), " near the box"]);
      if (!/^(pass|cross|free kick)$/.test(e.ty) || e.x2 == null || e.y2 == null || !q || q.per !== e.per) return;
      var corner = e.x > 98.5 && (e.y < 3 || e.y > 97), up = (e.x2 - e.x) * 1.05, ac = Math.abs(e.y2 - e.y) * 0.68, rx = ev[j + 2];
      if (shot(q) && own || shot(rx) && own && rx.t === e.t && q.ty === "aerial") return;  // the shot's own card has it
      if (e.ty === "cross" || corner) {
        var tx = corner ? ["Corner by ", N(e.who)] : ["Cross by ", N(e.who), e.y > 50 ? " from the left" : " from the right"], w = 3.6;
        if (opp && q.at - e.at < 6000) { var v = { clear: ", cleared by ", claim: ", claimed by ", punch: ", punched away by ", smother: ", claimed by ", aerial: ", headed away by ", interception: ", cut out by ", save: ", stopped by " }[q.ty]; if (v && nm[q.who]) { tx.push(v, N(q.who)); used[q.id] = 1; } }
        else if (own && q.who !== e.who && nm[q.who] && q.ty !== "out" && q.ty !== "foul") { tx.push(", finds ", N(q.who)); w = 4.6; }
        add(e, w, tx); return; }
      if (!own || /^(foul|offside|out|dispossessed)$/.test(q.ty) || !nm[q.who] || q.who === e.who) return;
      var fk = e.ty === "free kick" ? "Free kick by " : "";
      if (box(e.x2, e.y2) && !box(e.x, e.y)) add(e, 4.4, fk ? [fk, N(e.who), " finds ", N(q.who), " in the box"] : [N(e.who), " finds ", N(q.who), " in the box"]);
      else if (!box(e.x2, e.y2) && q.x != null && box(q.x, q.y) && (q.x - e.x2) * 1.05 > 8 && /^(pass|cross|take on|ball touch|dispossessed)$/.test(q.ty)) add(q, 4.5, [N(q.who), " runs into the box with the ball"]);
      else if (ac > 35 && e.x2 > 33) add(e, 3.1, [N(e.who), " switches play to ", N(q.who) , e.y2 > 50 ? " on the left" : " on the right"]);
      else if (up > 35) add(e, 2.7, ["Long ball from ", N(e.who), " finds ", N(q.who)]);
    });
    done(); return out;
  }
  // the best line in each stretch of play. The stretches are fixed on ESPN's clock, so a line that's up doesn't go when later ones come in
  function scqPick(C, end, nm) {
    var best = {}; scqFind(C, end, nm).forEach(function (f) { if (f.w < SCQ.min || !f.at) return; var k = f.per + "|" + Math.floor(f.at / 1000 / SCQ.every); if (!best[k] || f.w > best[k].w) best[k] = f; });
    return Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return a.i - b.i; });
  }
  // when a summary comes in live (scCoreMerge, 151): what the full feed had by then, and its newest line, for the delay, the redraw check and the "Last play" timer
  function scqStamp(sum, C) { var l = scqPick(C, C.ids.length, scNames(sum)), z = l[l.length - 1]; sum.scUp = { id: C.ids[C.ids.length - 1], line: z ? z.id + z.tx.length : "", at: z ? z.at : 0 }; }
  function scqLines(list, g, sum, live) {
    var C = SCC[String(((sum || {}).header || {}).id || "")]; if (!C || !C.all || FX.pl) return; var side = {}, at = {}, cards = [], end = scUpto(C, sum, live && fdDelay(g.id) > 0);
    ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (k) { side[String((k.team || {}).id || "")] = k.homeAway === "home" ? "home" : "away"; }); var h2 = -1; C.ids.forEach(function (id, i) { at[id] = i; var p = C.by[id]; if (/^start 2nd half/i.test((p.type || {}).text || "")) at[id] = h2 >= 0 ? h2 : i; else if (h2 < 0 && Number((p.period || {}).number) === 2) h2 = i - 0.5; });  // ESPN can list "Start 2nd Half" after its first passes
    Array.prototype.forEach.call(list.querySelectorAll(".fd-play[data-id^=p]"), function (c) { var i = at[c.getAttribute("data-id").slice(1)]; if (i != null) cards.push({ i: i, el: c }); }); if (!cards.length) return;
    var was = SCQ.seen[g.id], now = SCQ.seen[g.id] = {}, j = 0;  // newest first: each line goes above the first card that's older than it
    scqPick(C, end, scNames(sum)).reverse().forEach(function (f) {
      now[f.id] = 1; if (!side[f.t]) return; while (j < cards.length && cards[j].i > f.i) j++; if (j >= cards.length) return;
      var l = el("div", "sc-ln" + (was && !was[f.id] && live ? " fd-new" : "")), t = el("p"); l.style.setProperty("--fd-team", fdTint(g, side[f.t])); l.appendChild(el("span", "sc-lm", f.min));
      f.tx.forEach(function (x) { if (x.team) t.appendChild(el("b", null, short(g, side[x.team]) + ":")); else if (x.b != null) t.appendChild(el("b", null, x.b)); else t.appendChild(document.createTextNode(x)); });
      l.appendChild(t); list.insertBefore(l, cards[j].el);
    });
  }
