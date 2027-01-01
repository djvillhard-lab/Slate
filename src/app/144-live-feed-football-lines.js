  // ---------- Live feed: football player lines as of the play (4.15.12, DJ: "Hockey, then the rest") ----------
  // Every player's line right after each play, counted from the play descriptions, so a past play has its stats however late the feed is opened
  // (basketball's is hpThen, hockey's hkThen). Two ways of writing: the NFL's "D.Jones pass short middle to A.Dulin ... for 25 yards" and college's
  // "#13 B.Hart pass complete short right to #1 M.Craver ... for 6 yards". College counts a sack as a carry for the quarterback and gives kneel-downs
  // and spikes to the team; the NFL does neither. A flag on the offense during a run or catch cuts the gain to where it was enforced. Checked on 200 finals: docs/pages/live-feed.md.
  function fdThen(all, ix, live, college) {
    var now = {}, at = {}, early = {}, n = all.length, tids = {}, N = "(?:#(\\d+) ?)?([A-Z][A-Za-z]{0,2})\\.((?:(?:St\\.|Van|Von|Der|De|Del|La|Le|El) ?)*[A-Z][A-Za-z'\\-]+)(?: (?:Jr|Sr|II|III|IV|V)\\b\\.?)?";
    Object.keys(ix.byLast).forEach(function (k) { ix.byLast[k].forEach(function (P) { if (P.tid) tids[P.tid] = 1; }); }); tids = Object.keys(tids);
    var byJer = {}; Object.keys(ix.byLast).forEach(function (k) { ix.byLast[k].forEach(function (P) { var j = P.tid + "#" + P.jer; (byJer[j] = byJer[j] || []).push(P); }); });
    var who = function (m, i, tid) {
      if (!m) return null; var T = (ix.byLast[fdKey(m[i + 2])] || []).filter(function (P) { return P.tid === tid; }), J = m[i] ? (byJer[tid + "#" + m[i]] || []).filter(function (P) { return T.indexOf(P) >= 0 || (String(P.name).charAt(0) + String(P.first).charAt(0)).toLowerCase().indexOf(m[i + 1].charAt(0).toLowerCase()) >= 0; }) : [];
      var L = T.filter(function (P) { return String(P.first).toLowerCase().indexOf(m[i + 1].toLowerCase()) === 0 || String(P.name).toLowerCase().indexOf(m[i + 1].toLowerCase()) === 0; });
      return J[0] || (L.length === 1 ? L[0] : !L.length && T.length === 1 ? T[0] : null);
    }, full = function (nm, tid) {  // "Cam Coleman", "J. Williams"
      var w = String(nm || "").trim().replace(/\s+(Jr|Sr|II|III|IV|V)\.?$/, "").split(" "); return w.length < 2 ? null : who([0, "", w[0].replace(/\.$/, ""), w.slice(1).join(" ")], 1, tid);
    };
    all.forEach(function (pl, i) {
      if (i === n - 8) early = Object.assign({}, now);
      var pid = String(pl.id || pl.sequenceNumber || ""), ty = String((pl.type || {}).text || ""), off = String(((pl.start || {}).team || {}).id || ""), def = tids.filter(function (t) { return t !== off; })[0] || "";
      if (!pid || at[pid]) return;
      var add = function (P, c, o) { if (!P) return; if (o.td) o.sure = pl.scoringPlay && /Touchdown/i.test(ty) ? o.td : 0; var v = Object.assign({}, (now[P.id] || {})[c]); Object.keys(o).forEach(function (k) { v[k] = (v[k] || 0) + o[k]; }); now[P.id] = Object.assign({}, now[P.id]); now[P.id][c] = v; };
      var tx = fdPre(fdJoin(ix, pl.text).replace(/\s*\*\* Injury Update:.*?returned to the game\./g, " ").replace(/\(Original Play:.*$/i, "")).replace(/^\s*\(\d{1,2}:\d\d\)\s*/, "").replace(/\s+/g, " ").replace(/^ ?(\([^)]*\) ?)+/, "");
      if (!/no play|nullified|^Kneel down|pass incomplete, Spike/i.test(tx) && !/^(Timeout|Official|End|Two-min)/i.test(ty)) {
        var main = tx.split(/\bPENALTY\b|TWO-POINT|\bkick attempt\b|(?:#\d+ \S+ )?(?:pass|rush) attempt\b/)[0], yd = function (s) { var y = /\bfor (?:(loss of )?(-?\d+) yards?( loss)?|no gain)/.exec(s); return y ? (+y[2] || 0) * (y[1] || y[3] ? -1 : 1) : null; };
        var S0 = pl.start || {}, em = college ? null : /PENALTY on ([A-Z]{2,4}).*?, enforced at ([A-Z]{2,4}) (\d+)|PENALTY on ([A-Z]{2,4}).*?, enforced at (50)/.exec(tx), yd0 = yd;
        if (em) { var LS = /^([A-Z]{2,4}) (\d+)$/.exec(String(S0.possessionText || "")), y0 = Number(S0.yardsToEndzone), own = LS && (+LS[2] === y0 && y0 !== 50 ? 0 : 1), e = em[5] ? 50 : LS ? (fdAb(em[2]) === fdAb(LS[1])) === !!own ? 100 - em[3] : +em[3] : null;
          if (e != null && LS) yd = function (s) { var y = yd0(s); return y == null ? y : Math.min(y, y0 - e); }; }
        var td = /TOUCHDOWN/.test(main) && !/INTERCEPTED|RECOVERED by|intercepted|recovered by/.test(main), m;
        // ESPN sometimes files a sack or an interception under the defense: the passer says whose play it was
        if ((m = new RegExp(N + " (?:pass|sacked|spiked)\\b").exec(main)) && !who(m, 1, off) && who(m, 1, def)) { var sw = off; off = def; def = sw; }
        if ((m = /^(.+?) (-?\d+) Yds? pass from (.+?)(?: \(|$)/i.exec(tx)) || (m = /^(.+?) pass (?:complete )?to (.+?) for (-?\d+) yds?(.*)$/i.exec(tx)) && !/#/.test(m[0].split("(")[0]) && (m = [0, m[2], m[3], m[1], m[4]])) {  // ESPN's own short form of a touchdown
          add(full(m[3], off), "passing", { att: 1, cmp: 1, yds: +m[2], td: m[4] && !/TD/i.test(m[4]) ? 0 : 1 }); add(full(m[1], off), "receiving", { tgt: 1, rec: 1, yds: +m[2], td: m[4] && !/TD/i.test(m[4]) ? 0 : 1 });
        } else if ((m = /^(.+?) (-?\d+) Yds? (?:run|rush)\b/i.exec(tx) || /^(.+?) run for (-?\d+) yds?,? for a TD/i.exec(tx))) add(full(m[1], off), "rushing", { car: 1, yds: +m[2], td: 1 });
        else if ((m = /^([^#(]+?) pass intercepted\b/i.exec(tx)) && full(m[1], off)) add(full(m[1], off), "passing", { att: 1, cmp: 0, int: 1 });
        else if ((m = /^(.+?) (\d+) Yds? (?:Field Goal|FG GOOD)/i.exec(tx))) add(full(m[1], off), "kicking", { fga: 1, fgm: 1 });
        else if (/kicks|punts?\b|kickoff|field goal/.test(main)) {
          if ((m = new RegExp(N + " (?:\\d+ yard )?field goal").exec(main))) add(who(m, 1, off), "kicking", { fga: 1, fgm: /is GOOD|yards GOOD/.test(main) ? 1 : 0 });
        } else if (college && /Intentional Grounding/.test(tx) && /Sack/i.test(ty) && (m = new RegExp(N + " pass").exec(main))) add(who(m, 1, off), "rushing", { car: 1, yds: -Math.abs(Number(pl.statYardage) || 0) });  // grounding: a sack in the box score
        else if (/ pass\b/.test(main) && (m = new RegExp(N + " pass").exec(main)) || (m = new RegExp(N + " spiked").exec(main))) {
          var Q = who(m, 1, off), inc = /pass incomplete|spiked/.test(main), int = /intercepted/i.test(main), r = new RegExp("(?: to|intended for) " + N).exec(main.slice(m.index)), R = r ? who(r, 1, off) : null, y = inc || int ? 0 : yd(main) || 0;
          add(Q, "passing", { att: 1, cmp: inc || int ? 0 : 1, yds: y, td: td && !int ? 1 : 0, int: int ? 1 : 0 });
          if (R) add(R, "receiving", { tgt: 1, rec: inc || int ? 0 : 1, yds: y, td: td && !int && !inc ? 1 : 0 });
          if (int && (r = new RegExp("intercepted by " + N, "i").exec(main))) add(who([0, r[1], r[2], r[3]], 1, def), "interceptions", { int: 1 });
        } else if (/sacked/.test(main)) {
          var sp = /\(([^)]*)\)/.exec(main.slice(main.indexOf("sacked"))), S = sp ? sp[1].replace(/sack split by /, "").split(/;| and |,/) : [];
          if (college && (m = new RegExp(N + " sacked").exec(main))) add(who(m, 1, off), "rushing", { car: 1, yds: -Math.abs(+(/loss of (\d+) yard/.exec(main) || [])[1] || 0) });
          S.forEach(function (s) { add(who(new RegExp(N).exec(s), 1, def), "sacks", { n: 1 / S.length }); });
        } else if ((m = new RegExp("^[^#]{0,25}?" + N).exec(main)) && yd(main) != null) add(who(m, 1, off), "rushing", { car: 1, yds: yd(main), td: td ? 1 : 0 });
        else if (m && /FUMBLES \(Aborted\)/.test(main)) add(who(m, 1, off), "rushing", { car: 1, yds: 0, td: 0 });
        if ((m = new RegExp(N + " (?:extra point is|kick attempt) (GOOD|good)?").exec(tx))) { var KP = who(m, 1, off) || who(m, 1, def); add(KP, "kicking", { xpa: 1, xpm: m[4] ? 1 : 0 }); }
        else if ((m = /\(([^()]+?) (kick|PAT)( failed| blocked| no good| missed)?\)/i.exec(tx)) && pl.scoringPlay) add(full(m[1], off) || full(m[1], def), "kicking", { xpa: 1, xpm: m[3] ? 0 : 1 });
      }
      at[pid] = Object.assign({}, now);
    });
    // One number is used only if its count matches the box score (live: the box may trail the last 8 plays). Yards that don't add up are left out of
    // the line; a wrong count of throws, carries, catches, touchdowns or kicks leaves that whole part out.
    var fit = function (P, c, k, v) { var g = function (o) { return ((o[P.id] || {})[c] || {})[k] || 0; }, hi = g(now), lo = live ? g(early) : hi, b = parseFloat(v) || 0; return b >= Math.min(lo, hi) - 0.01 && b <= Math.max(lo, hi) + 0.01; };
    // 4.61.6 (DJ: Carr and Flanagan lost their lines): ESPN's box score can miss a passing touchdown its own plays have ("1 rec, 3 yds, 0 TD" on a
    // touchdown catch). When every touchdown counted is one ESPN scored as a touchdown, the plays win over a box score with fewer.
    var fitTd = function (P, c, v) { var x = (now[P.id] || {})[c] || {}; return fit(P, c, "td", v) || !!x.td && x.sure === x.td && (parseFloat(v) || 0) < x.td; };
    var line = function (pid, P, first) {
      var o = (at[pid] || {})[P.id], b = P.st || {}, st = {}; if (!at[pid] || !P.id) return ""; o = o || {};
      var pair = function (v) { return String(v || "0/0").split("/"); }, x, y, n0 = function (v) { return v || 0; };
      x = o.passing || {}; y = b.passing || {}; var ca = pair(y["C/ATT"]);
      if (fit(P, "passing", "cmp", ca[0]) && fit(P, "passing", "att", ca[1]) && fitTd(P, "passing", y.TD) && fit(P, "passing", "int", y.INT)) st.passing = { "C/ATT": n0(x.cmp) + "/" + n0(x.att), YDS: fit(P, "passing", "yds", y.YDS) ? n0(x.yds) : null, TD: n0(x.td), INT: n0(x.int) };
      x = o.rushing || {}; y = b.rushing || {};
      if (fit(P, "rushing", "car", y.CAR) && fitTd(P, "rushing", y.TD)) st.rushing = { CAR: n0(x.car), YDS: fit(P, "rushing", "yds", y.YDS) ? n0(x.yds) : null, TD: n0(x.td) };
      x = o.receiving || {}; y = b.receiving || {};
      if (fit(P, "receiving", "rec", y.REC) && fitTd(P, "receiving", y.TD)) { st.receiving = { REC: n0(x.rec), YDS: fit(P, "receiving", "yds", y.YDS) ? n0(x.yds) : null, TD: n0(x.td) }; if (y.TGTS != null && fit(P, "receiving", "tgt", y.TGTS)) st.receiving.TGTS = n0(x.tgt); }
      if (fit(P, "sacks", "n", (b.defensive || {}).SACKS)) st.defensive = { SACKS: n0((o.sacks || {}).n) };
      if (fit(P, "interceptions", "int", (b.interceptions || {}).INT)) st.interceptions = { INT: n0((o.interceptions || {}).int) };
      x = o.kicking || {}; y = b.kicking || {}; var fg = pair(y.FG), xp = pair(y.XP);
      if (fit(P, "kicking", "fgm", fg[0]) && fit(P, "kicking", "fga", fg[1])) { st.kicking = { FG: n0(x.fgm) + "/" + n0(x.fga) }; if (x.xpa && fit(P, "kicking", "xpm", xp[0]) && fit(P, "kicking", "xpa", xp[1])) st.kicking.XP = n0(x.xpm) + "/" + n0(x.xpa); }
      if (!st[first] || (first === "defensive" && !st.defensive.SACKS)) return "";
      if (!o.kicking) delete st.kicking; return fdLine({ st: st }, first);
    };
    line.at = at; line.now = now; return line;
  }
  // 4.61.7 (DJ: "This was a punter pass on a fake punt"): ESPN's play text can name the wrong passer, runner or receiver while its box score already has the
  // right one (Iowa's fake punt: the text said the quarterback, the box score gave the punter 1/1, 32 yds). The name is changed only when the two add up
  // exactly: one player in the box score is short exactly one play, a teammate is over by that same play, and only one play fits.
  function fdCredit(sum, ds, live) {
    var all = [], copies = {}; ds.forEach(function (d) { (d.plays || []).forEach(function (p) { var id = String(p.id || p.sequenceNumber || ""); if (!id) return; if (copies[id]) { copies[id].push(p); return; } copies[id] = [p]; all.push(p); }); });
    var lg = (((sum.header || {}).league) || {}).slug, ix = fdIndex(sum), T = fdThen(all, ix, live, lg === "college-football"), ids = all.map(function (p) { return String(p.id || p.sequenceNumber); }), Ps = [], n = all.length;
    Object.keys(ix.byLast).forEach(function (k) { Ps = Ps.concat(ix.byLast[k]); });
    var num = function (v) { return parseFloat(v) || 0; }, G = {
      passing: { k: ["att", "cmp", "yds", "int"], box: function (b) { var c = String(b["C/ATT"] || "0/0").split("/"); return [num(c[1]), num(c[0]), num(b.YDS), num(b.INT)]; }, at: "(?= pass\\b)" },
      rushing: { k: ["car", "yds"], box: function (b) { return [num(b.CAR), num(b.YDS)]; }, at: "(?= (?:rush|run|scramble|left|right|up the middle)\\b)" },
      receiving: { k: ["rec", "yds"], box: function (b) { return [num(b.REC), num(b.YDS)]; }, pre: "( to )" } };
    var got = function (o, P, c) { var x = ((o || {})[P.id] || {})[c] || {}; return G[c].k.map(function (k) { return x[k] || 0; }); }, same = function (a, b) { return a.every(function (v, i) { return Math.abs(v - b[i]) < 0.01; }); }, less = function (a, b) { return a.map(function (v, i) { return v - b[i]; }); };
    Object.keys(G).forEach(function (c) {
      Ps.forEach(function (B) {
        if (!B.st[c]) return; var miss = less(G[c].box(B.st[c]), got(T.now, B, c)); if (miss[0] !== 1) return;
        var hit = [];
        Ps.forEach(function (A) {
          if (A === B || A.tid !== B.tid || !(T.now[A.id] || {})[c]) return; var box = G[c].box(A.st[c] || {}), mine = [];
          ids.forEach(function (id, i) { if (same(less(got(T.at[id], A, c), i ? got(T.at[ids[i - 1]], A, c) : miss.map(function () { return 0; })), miss)) mine.push(i); });
          mine.forEach(function (i) { for (var k = 0; k <= (live ? 8 : 0) && n - 1 - k >= i; k++) if (same(less(got(T.at[ids[n - 1 - k]], A, c), miss), box)) { hit.push([A, i]); return; } });  // live: the box score may trail the newest plays
        });
        if (hit.length !== 1) return;
        var A = hit[0][0], p = all[hit[0][1]], tx = String(p.text || ""), esc = function (s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }, last = function (P) { return String(P.name).split(" ").slice(1).join(" ").replace(/\s+(Jr|Sr|II|III|IV|V)\.?$/, ""); };
        var tok = function (P) { return "(?:#(\\d+) ?)?" + esc(String(P.name).charAt(0)) + "[A-Za-z]{0,2}\\. ?" + esc(last(P)) + "(?: (?:Jr|Sr|II|III|IV|V)\\b\\.?)?"; }, jer = B.jer, r = new RegExp((G[c].pre || "()") + tok(A) + (G[c].at || ""));
        if (!jer) all.some(function (q) { var m = new RegExp(tok(B)).exec(String(q.text || "")); return m && m[1] && (jer = m[1]); });
        var nt = r.test(tx) ? tx.replace(r, function (m, a, j) { return a + (j && jer ? "#" + jer + " " : "") + B.name.charAt(0) + "." + last(B); }) : tx.split(A.name).length === 2 ? tx.replace(A.name, function () { return B.name; }) : tx;
        if (nt !== tx) copies[ids[hit[0][1]]].forEach(function (q) { q.textWas = tx; q.text = nt; });
      });
    });
  }
  // 4.63.1 (DJ: "Fix the count and label TDs"): ESPN's box score can leave out a touchdown its own plays have (Carr to Flanagan, Jan 1, 2027: 1 rec, 3 yds, 0 TD).
  // Done once to each summary as it arrives, so the table, top performers, ratings and highlights all read the same number. Counted fresh each time and only ever
  // raised to what the plays add up to: once ESPN has it, nothing is added. The box score must already have the play itself (his throws, carries or catches match),
  // and every touchdown counted for him must be one ESPN scored as a touchdown.
  function fdBoxTd(sum) {
    try {
      var dr = (sum || {}).drives, teams = ((sum || {}).boxscore || {}).players; if (!dr || !teams || !teams.length) return sum;
      fdTrue(sum);  // a touchdown a flag or a replay took away is off the plays first (4.76.1), so it isn't counted here
      var seen = {}, all = []; (dr.previous || []).concat(dr.current ? [dr.current] : []).forEach(function (d) { ((d || {}).plays || []).forEach(function (p) { var id = String(p.id || p.sequenceNumber || ""); if (id && !seen[id]) { seen[id] = 1; all.push(p); } }); });
      var off = all.filter(function (p) { return p.gone; });
      if (!off.length && !all.some(function (p) { return p.scoringPlay && /(Pass|Rush)ing Touchdown/i.test((p.type || {}).text || ""); })) return sum;
      var head = ((sum.header || {}).competitions || [])[0] || {}, live = (((head.status || {}).type) || {}).state !== "post", T = fdThen(all, fdIndex(sum), live, ((sum.header || {}).league || {}).slug === "college-football"), n = all.length;
      teams.forEach(function (t) { (t.statistics || []).forEach(function (gr) {
        var c = gr.name, k = { passing: "att", rushing: "car", receiving: "rec" }[c], L = gr.labels || [], iT = L.indexOf("TD"), iN = L.indexOf({ passing: "C/ATT", rushing: "CAR", receiving: "REC" }[c]), up = 0; if (!k || iT < 0 || iN < 0) return;
        (gr.athletes || []).forEach(function (r) {
          var s = r.stats || [], id = String((r.athlete || {}).id || ""), cnt = parseFloat(String(s[iN]).split("/").pop()), box = parseFloat(s[iT]) || 0, x = null;
          for (var b = 0; b <= (live ? 8 : 0) && b < n && !x; b++) { var y = ((T.at[String(all[n - 1 - b].id || all[n - 1 - b].sequenceNumber)] || {})[id] || {})[c]; if (y && y[k] === cnt) x = y; }  // live: the box score may trail the newest plays
          // ...and off the line of the players in it, when ESPN's box score still has it
          var z = off.length ? (T.now[id] || {})[c] : null, zl = String((r.athlete || {}).displayName || "").replace(/ (?:Jr|Sr|II|III|IV|V)\.?$/, "").split(" ").pop();
          if (z && zl && box === (z.td || 0) + 1 && (z.sure || 0) === (z.td || 0) && off.some(function (p) { return String(p.text || "").indexOf(zl) >= 0; })) { s[iT] = String(z.td || 0); up--; }
          if (x && x.td > box && x.sure === x.td) { s[iT] = String(x.td); up += x.td - box; }
        });
        if (up && (gr.totals || [])[iT] != null) gr.totals[iT] = String((parseFloat(gr.totals[iT]) || 0) + up);
      }); });
    } catch (e) {}
    return sum;
  }
  // 4.65.4 (DJ: "This play says no gain even though it was for 5 yards"): ESPN sends a run, catch or sack with its yards number still at 0, or wrong for good (a split
  // sack carries half the loss), while its text has the real gain. On 200 finals the ball's own spots sided with the text every time the two differed, so the text's
  // yards go into the play and the title, field, tags and sentence all read one number. Flags, fumbles, laterals and reversed plays keep ESPN's. When the play's
  // end spot is part of the same mistake, the next down and spot follow (4th & 8 at ND 28 was really 4th & 6 at ND 30).
  function fdYards(ds) {
    ds.forEach(function (d) { (d.plays || []).forEach(function (p) {
      if (!/^(Rush|Pass Reception|Sack)$/i.test(String((p.type || {}).text || ""))) return;
      var tx = String(p.text || "").replace(/\.?\s*PENALTY (?:(?!PENALTY).)*?\bdeclined\b.*$/i, ""); if (/penalty|no play|revers|overturn|original play|fumble|lateral|kneel/i.test(tx)) return;
      var m = /\bfor (?:(loss of )?(-?\d+) yards?( loss)?|no gain)/.exec(tx), was = Number(p.statYardage) || 0; if (!m) return;
      var y = (Number(m[2]) || 0) * (m[1] || m[3] ? -1 : 1), S = p.start || {}, E = p.end || {}; if (y === was) return;
      p.statYardage = y;
      var a = Number(S.yardsToEndzone), b = Number(E.yardsToEndzone), e = a - y, dist = Number(S.distance) - y, pt = /^([A-Z&]{1,6}) (\d{1,2})$/.exec(String(E.possessionText || ""));
      if (!(a > 0) || !(b > 0) || b === e || e < 1 || e > 99 || e === 50 || (b > 50) !== (e > 50) || !pt || !(Number(S.down) > 0) || Number(E.down) !== Number(S.down) + 1 || dist < 1 || String((E.team || {}).id || "") !== String((S.team || {}).id || "")) return;
      var spot = pt[1] + " " + (e > 50 ? 100 - e : e), dn = ordN(Number(E.down)) + " & " + dist;
      p.end = Object.assign({}, E, { yardsToEndzone: e, distance: dist, possessionText: spot, shortDownDistanceText: dn, downDistanceText: dn + " at " + spot }); delete p.end.yardLine;
    }); });
  }
