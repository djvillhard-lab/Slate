  // ---------- Who's on top (Jan 1, 2027, the second of DJ's five soccer picks): which team has been attacking, every five minutes, under the scorers ----------
  // A bar for each team in each five minutes: how many passes, crosses, dribbles, shots and restarts it played in the final third, counted from ESPN's full feed
  // (SCC, 151-soccer-detail.js). Home goes up, away goes down. Tap a bar to read its numbers. Nothing shows for a league without the full feed.
  // With a delay on, only what came before the newest play shown is counted. Notes: docs/pages/live-feed.md.
  var SCT = { pick: {} }, SCT_TY = /^(pass|cross|take on|free kick|throw in|corner awarded|goal$|goal - .*|penalty - .*|shot .*)$/i;
  function sctCount(C, sum, held) {
    var end = C.ids.length; if (held) { var at = {}; (sum.commentary || []).forEach(function (c) { if (c.play && c.play.id) at[String(c.play.id)] = 1; }); for (end = C.ids.length; end > 0 && !at[C.ids[end - 1]]; end--); }
    var o = { b: {}, goals: [], all: {}, late: {}, max: 0, last: -1, per: 0, n: 0, mins: 0 }, seq = [];
    for (var i = 0; i < end; i++) {
      var p = C.by[C.ids[i]], ty = String((p.type || {}).text || ""), per = Number((p.period || {}).number) || 0, v = Number((p.clock || {}).value), t = String((p.team || {}).id || ""); if (!t || !(per >= 1 && per <= 4) || isNaN(v)) continue;
      var lo = [0, 0, 9, 18, 21][per], hi = [0, 8, 17, 20, 23][per], k = Math.max(lo, Math.min(hi, Math.floor(v / 300))), w = Date.parse(p.wallclock || "") || 0; if (k >= o.last) { o.last = k; o.per = per; }
      if (p.scoringPlay) o.goals.push({ k: k, t: t, f: (v - k * 300) / 300 }); seq.push({ w: w, per: per, t: 0 });
      if (!SCT_TY.test(ty) || !(p.fieldPositionX > 66.7)) continue;
      var b = o.b[k] || (o.b[k] = {}); b[t] = (b[t] || 0) + 1; o.max = Math.max(o.max, b[t]); o.all[t] = (o.all[t] || 0) + 1; o.n++; seq[seq.length - 1].t = t;
    }
    // the last ten minutes by the real clock (the match clock stands still in added time), within the same half
    var top = seq.reduce(function (a, s) { return Math.max(a, s.w); }, 0), from = seq.filter(function (s) { return s.per === o.per; }).reduce(function (a, s) { return s.w ? Math.min(a, s.w) : a; }, top); o.mins = (top - from) / 60000;
    seq.forEach(function (s) { if (s.t && s.per === o.per && s.w > top - 600000) o.late[s.t] = (o.late[s.t] || 0) + 1; }); return o;
  }
  function sctMin(k) { var hi = (k + 1) * 5; return k * 5 + 1 + "–" + hi + (k === 8 || k === 17 || k === 20 || k === 23 ? "+" : "") + "'"; }
  function sctEl(g, sum, comp, on) {
    var C = SCC[String(((sum || {}).header || {}).id || "")]; if (!C || !C.all) return null; var id = {}; (comp.competitors || []).forEach(function (k) { id[k.homeAway] = String((k.team || {}).id || ""); });
    var o = sctCount(C, sum, on.live && !!fdDelay(g.id)); if (o.n < 6 || !id.home || !id.away) return null;
    var n = o.last > 20 ? 24 : o.last > 17 ? 21 : 18, W = 360, L = 34, bw = (W - L - 8) / n, H = 30, S = stpEl, max = Math.max(8, o.max), room = function (sd) { var r = 12; for (var q in o.b) r = Math.max(r, (o.b[q][id[sd]] || 0) / max * H + 2); o.goals.forEach(function (q) { if (q.t === id[sd]) r = Math.max(r, ((o.b[q.k] || {})[q.t] || 0) / max * H + 13); }); return Math.ceil(r); }, mid = room("home"), all = mid + room("away"), box = el("div", "sct"), x = function (k) { return L + k * bw + (k > 8 ? 8 : 0); };
    var hd = el("div", "sct-h"), say = el("span"); hd.appendChild(el("b", null, "Who’s on top")); hd.appendChild(say); box.appendChild(hd);
    var s = S(box, "svg", { viewBox: "0 0 " + W + " " + all, role: "img" }), marks = S(s, "g", {});
    [["home", mid - 3], ["away", mid + 11]].forEach(function (a) { S(s, "text", { x: 0, y: a[1], "class": "sct-t" }, abbr(g, a[0])); }); S(s, "path", { d: "M" + L + " " + mid + "H" + W, "class": "sct-l" });
    var hit = S(s, "g", {}), bars = {};
    for (var k = 0; k < n; k++) { var b = o.b[k] || {}, gr = S(marks, "g", {}); bars[k] = gr;
      ["home", "away"].forEach(function (sd) { var c = b[id[sd]] || 0, h = c / max * H; if (!c) return; h = Math.max(2, h); S(gr, "rect", { x: x(k) + 1, y: sd === "home" ? mid - 1 - h : mid + 1, width: bw - 2, height: h, rx: Math.min(2, h / 2), fill: fdTint(g, sd) }); });
      if (k <= o.last) S(hit, "rect", { x: x(k), y: 0, width: bw, height: all, fill: "transparent", "data-k": k }); }
    // a ball over the five minutes a goal came in, on the side of the team that got it
    var at = {}; o.goals.forEach(function (q) { var sd = q.t === id.home ? "home" : "away", key = q.k + sd, c = (o.b[q.k] || {})[q.t] || 0, h = c / max * H, j = at[key] = (at[key] || 0) + 1; if (j > 1) return; S(marks, "text", { x: x(q.k) + bw / 2, y: sd === "home" ? mid - h - 3.5 : mid + h + 11, "class": "sct-g", "text-anchor": "middle" }, "⚽"); });
    var pair = function (m) { return abbr(g, "home") + " " + (m[id.home] || 0) + ", " + abbr(g, "away") + " " + (m[id.away] || 0); }, key2 = g.id;
    var show = function () { var p = SCT.pick[key2]; if (p != null && p > o.last) p = null; say.textContent = (p != null ? sctMin(p) + ": " + pair(o.b[p] || {}) : on.live && !on.ht && o.mins >= 10 ? "Last 10 min: " + pair(o.late) : (on.over ? "Match: " : "So far: ") + pair(o.all)); for (var q in bars) bars[q].setAttribute("opacity", p == null || String(p) === q ? 1 : 0.35); };
    hit.addEventListener("click", function (e) { var q = e.target.getAttribute("data-k"); if (q == null) return; e.stopPropagation(); SCT.pick[key2] = SCT.pick[key2] === Number(q) ? null : Number(q); show(); });
    s.setAttribute("aria-label", "Plays in the final third, every five minutes. Match so far: " + pair(o.all)); box.appendChild(el("p", "sct-n", "Plays in the final third, every 5 minutes")); show(); return box;
  }
