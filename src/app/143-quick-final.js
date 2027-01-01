  // ---------- the quick look for a finished game (3.192.0) ----------
  // DJ (Nov 28, 2026): the old quick look ("Recap", "Top performers", "Match summary" drop-downs) was "too much within a short
  // game preview" and repeated the full matchup page. A finished game's quick look is now one line on how it was won, the
  // betting result, and a small snapshot that depends on the sport. DJ picked each sport's snapshot from mockups:
  //   football: "Player of the game" (one big card, two small ones), soccer: goal scorers with minutes plus possession,
  //   shots and shots on target. The other sports keep the old drop-downs until DJ picks theirs.
  // Everything comes from ESPN's game summary the quick look already loads (bx.live[id].sum); nothing is estimated.
  var QL_CSS =
    ".qlf{display:block}.qlf .ql-line{font-size:15px;line-height:1.38;color:var(--ink);margin:2px 0 8px}" +
    ".ql-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}" +
    ".ql-chip{font-size:13px;font-weight:800;line-height:1;padding:7px 9px;border-radius:6px;background:var(--raise);color:var(--ink)}" +
    ".ql-chip.ok{background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent)}" +
    ".ql-hero{display:flex;align-items:center;gap:12px;padding:10px;border-radius:8px;border:1px solid var(--hair);background:linear-gradient(90deg,color-mix(in srgb,var(--qc) 55%,transparent),var(--bg))}" +
    ".ql-hero .pd-face{width:60px;height:60px}.ql-hero .pd-face i{font-size:18px}" +
    ".ql-hero .k{display:block;font-size:11px;font-weight:800;color:var(--accent);letter-spacing:.08em;text-transform:uppercase;font-stretch:85%}" +
    ".ql-hero b{display:block;font-size:19px;font-weight:800;line-height:1.15}.ql-hero p{margin:2px 0 0;font-size:14px;color:var(--head)}" +
    ".ql-mini{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin-top:8px}" +
    ".ql-mini>div{display:flex;align-items:center;gap:8px;min-width:0;padding:6px 8px;border-radius:8px;border:1px solid var(--hair);background:var(--bg)}" +
    ".ql-mini .pd-face{width:32px;height:32px}.ql-mini span{min-width:0}" +
    ".ql-mini>div,.ql-hero{flex-wrap:wrap}.ql-mini>div>.pd-face{flex:none}.ql-mini>div>span:not(.pd-face){flex:1 1 118px}.ql-hero>div:not(.ql-cells):not(.pd-face){flex:1 1 60%}" +
    ".ql-cells{display:grid;grid-template-columns:2.9em 2.3em 2.4em 2.4em;gap:0 4px;margin-left:auto;font-size:14px}.ql-cells.five{grid-template-columns:repeat(3,2.5em) 1.8em 1.8em}.ql-cells i{font-style:normal;text-align:center}" +
    ".ql-hero .ql-cells{flex:1 1 100%;margin:0;grid-template-columns:repeat(4,3.6em)}.ql-hero .ql-cells.five{grid-template-columns:repeat(5,3.2em)}" +
    ".ql-mini{container-type:inline-size;font-size:14px}@container (max-width:24em){.ql-mini .ql-cells{flex:1 1 100%;margin:0;padding-left:34px;grid-template-columns:repeat(4,3.4em)}.ql-mini .ql-cells.five{grid-template-columns:repeat(5,2.9em)}}" +   // no room beside the name: one row under it, lined up with it
    ".ql-mini .ql-cells b,.ql-hero .ql-cells b{display:block;font-size:14px;font-weight:800;line-height:1.2;white-space:nowrap}.ql-mini .ql-cells small,.ql-hero .ql-cells small{display:block;font-size:11px;font-weight:700;color:var(--muted);white-space:nowrap}" +
    ".ql-mini em{display:block;font-style:normal;font-size:10.5px;font-weight:800;color:var(--dim);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}" +
    ".ql-mini b{display:block;font-size:14.5px;font-weight:800;line-height:1.2;overflow-wrap:anywhere}.ql-mini small{display:block;font-size:13px;color:var(--muted)}" +
    ".ql-gs{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair)}" +
    ".ql-gt{display:flex;align-items:center;gap:6px;margin:0 0 2px!important;font-size:12px!important;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}.ql-gs .r .ql-gt{flex-direction:row-reverse}" +
    ".ql-gt .badge,.ql-gt img,.ql-gt>span:first-child{width:20px!important;height:20px!important;font-size:9px}.ql-gt b{font-weight:800}.ql-ng{color:var(--dim)!important;font-weight:700!important}" +
    ".ql-gs>*{min-width:0}.ql-gs p{margin:0;font-size:14px;line-height:1.5;font-weight:800;overflow-wrap:anywhere}.ql-gs p span{color:var(--muted);font-weight:700}.ql-gs .r{text-align:right}" +
    ".qlf .pg-st{padding:5px 0 6px;border-top:0;grid-template-columns:44px 1fr 44px}.qlf .pg-st.none .pg-bar{height:2px;background:var(--hair)}";
  (function () { var st = document.createElement("style"); st.id = "ql-css"; st.textContent = QL_CSS; document.head.appendChild(st); })();

  var QL_SPORTS = { football: 1, soccer: 1, bball: 1, hockey: 1 };   // the sports DJ has picked a design for so far
  function qlFinal(g, b) {
    var sport = BX_SPORT[g.league] || "", cur = bx.live[g.id], sum = cur && cur.sum;
    if (!QL_SPORTS[sport] || !b || b.state !== "post" || !sum) return null;
    var d; try { d = pdParse(g, sum); } catch (e) { return null; }
    var sa = parseFloat(d.score.away), sh = parseFloat(d.score.home); if (isNaN(sa) || isNaN(sh)) return null;
    var win = sa === sh ? "" : sa > sh ? "away" : "home";
    var snap = sport === "football" ? qlPotg(g, b, sum, win) : sport === "bball" ? qlBbPotg(g, b, sum, win) : sport === "hockey" ? qlHockey(g, b, sum, d) : qlSoccer(g, b, d);
    if (!snap) return null;
    var wrap = el("div", "qlf");
    var line = qlLine(g, d, b, win, sport); if (line) wrap.appendChild(el("p", "ql-line", line));
    var chips = qlBets(g, b, sa, sh); if (chips) wrap.appendChild(chips);
    wrap.appendChild(snap);
    return wrap;
  }
  // the one line: Claude's recap headline when someone has had Claude write it, else a line from the score by period
  function qlLine(g, d, b, win, sport) {
    var rc = ((state.previews || {})[g.id] || {}).recap, hd = rc && rc.deep && rc.deep.question;
    if (hd) return String(hd);
    if (!win) return "";
    if (sport === "hockey") return qlHkLine(g, d, b, win);
    var lose = win === "home" ? "away" : "home", W = short(g, win), L = short(g, lose);
    if (sport === "soccer") {
      var ids = {}; (b.teams || []).forEach(function (t) { ids[t.side] = t.id; });
      var sc = { away: 0, home: 0 }, first = null, trailed = false, mine = {};
      (b.ev || []).forEach(function (e) {
        if (e.k !== "goal" && e.k !== "pen" && e.k !== "og") return;
        var sd = e.tid === ids.home ? "home" : e.tid === ids.away ? "away" : ""; if (!sd) return;
        sc[sd]++; if (!first) first = { sd: sd, m: e.m };
        if (sc[lose] > sc[win]) trailed = true;
        if (sd === win && e.k !== "og" && e.a) { mine[e.a] = (mine[e.a] || 0) + 1; }
      });
      if (!first) return "";
      // 3.193.2 (DJ: the 4-0 at United read "scored in the 19th minute and kept a clean sheet"): a big win, or a player
      // with two or more, leads with that
      var fs = sc[win] + "-" + sc[lose], away = win === "away" && !g.neutral ? " away" : "", multi = Object.keys(mine).filter(function (k) { return mine[k] >= 2; })[0];
      var times = function (n) { return n === 2 ? "twice" : n === 3 ? "a hat trick" : n + " times"; };
      if (trailed) return W + " came from behind to win " + fs + away + (multi ? ", with " + multi + " scoring " + times(mine[multi]) : "") + ".";
      if (multi) return multi + " scored " + times(mine[multi]) + " as " + W + " won " + fs + away + ".";
      if (sc[win] - sc[lose] >= 3) return W + " won " + fs + away + (sc[lose] === 0 ? " and kept a clean sheet." : ".");
      if (first.sd === win && sc[lose] === 0) return W + " scored in the " + qlOrd(parseInt(first.m, 10)) + " minute and kept a clean sheet.";
      if (first.sd === win) return W + " scored in the " + qlOrd(parseInt(first.m, 10)) + " minute and never trailed.";
      return "";
    }
    var la = d.lines[win].map(Number), lb = d.lines[lose].map(Number), reg = g.league === "ncaam" ? 2 : 4, hf = reg / 2;   // men's college hoops plays two halves
    if (la.length < 2 || la.some(isNaN) || lb.some(isNaN)) return "";
    if (la.length > reg) return W + " won in overtime.";
    var sumTo = function (a, i, j) { var s = 0; for (var k = i; k < j; k++) s += a[k] || 0; return s; };
    var hW = sumTo(la, 0, hf), hL = sumTo(lb, 0, hf), sW = sumTo(la, hf, la.length), sL = sumTo(lb, hf, lb.length);
    if (hW < hL) return W + " scored " + sW + " second-half points after trailing " + hL + "-" + hW + " at the break.";
    if (hW === hL) return W + " broke a " + hW + "-" + hL + " halftime tie, outscoring " + L + " " + sW + "-" + sL + " after the break.";
    return W + " led " + hW + "-" + hL + " at the half and " + (sW >= sL ? "pulled away." : "held on.");
  }
  function qlOrd(n) { var s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  // the betting result: which side covered the pregame spread, and whether the total went over or under
  function qlBets(g, b, sa, sh) {
    var pv = (state.previews || {})[g.id] || {}, o = (pv.odds && (pv.odds.spread || pv.odds.total)) ? pv.odds : (b.odds && (b.odds.spread || b.odds.total)) ? b.odds : null;
    if (!o) return null;
    var w = el("div", "ql-chips"), chip = function (t, ok) { w.appendChild(el("span", "ql-chip" + (ok ? " ok" : ""), t)); };
    var m = /^([A-Z0-9&]{2,6})\s*([-+]?\d+(?:\.\d+)?)$/.exec(String(o.spread || "").trim());
    if (m) {
      var fav = ["away", "home"].filter(function (sd) { return String(abbr(g, sd)).toUpperCase() === m[1] || String(g[sd + "Abbr"] || "").toUpperCase() === m[1]; })[0];
      if (fav && Math.abs(parseFloat(m[2])) < 50) {
        var dog = fav === "home" ? "away" : "home", ln = parseFloat(m[2]), sc = { away: sa, home: sh }, net = sc[fav] - sc[dog] + ln;
        var fmt = function (x) { return (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x); };
        if (net > 0) chip("✓ " + abbr(g, fav) + " " + fmt(ln) + " covered", true);
        else if (net < 0) chip("✓ " + abbr(g, dog) + " " + fmt(-ln) + " covered", true);
        else chip(abbr(g, fav) + " " + fmt(ln) + " push");
      }
    } else if (/^(even|pk|pick)/i.test(String(o.spread || ""))) chip("Pick'em");
    var tot = parseFloat(o.total);
    if (!isNaN(tot)) { var t = sa + sh; chip(t > tot ? "✓ Over " + tot : t < tot ? "✓ Under " + tot : "Total " + tot + " push", t !== tot); }
    return w.childNodes.length ? w : null;
  }
  // 3.227.0 (DJ, Dec 11: "players to watch doesn't use space well"): before the game, the players to watch are slim rows in
  // one box: headshot, "F · SA" over the full name (wraps to a second line, never cut off), the stat on the right
  function qlSlim(g, list) {
    var box = el("div", "ql-slim ql-watch");
    list.forEach(function (it) {
      var p = it.p, r = el("div"); r.appendChild(pdFace({ name: p.full || p.n, head: p.head || qlHead(g, p.id) }, p.sd, g));
      var s = el("span", "ql-sn"); s.appendChild(el("em", null, [p.pos, abbr(g, p.sd)].filter(Boolean).join(" · "))); s.appendChild(el("b", null, p.full || p.n)); r.appendChild(s);
      var m = /^([\d.,]+%?)\s+(.*)$/.exec(String(it.stat || "")), st = el("span", "ql-st");
      if (m) { st.appendChild(el("b", null, m[1])); st.appendChild(el("small", null, m[2] === "pts a game" ? "PPG" : m[2])); } else st.appendChild(el("small", null, it.stat || ""));
      r.appendChild(st); box.appendChild(r);
    });
    return box;
  }
  // 4.12.3 (DJ, Dec 29, on Celtics 134, Cavaliers 120: "Payton Pritchard had the best game by far ... Should definitely line up with
  // box office and how those ratings are determined"): the quick look's players are ranked by Box Office itself (rkGameRows,
  // 120-box-office.js, the same code and ESPN box score), so the two can't disagree. The quick look's own score counted steals,
  // assists and rebounds heavily and ignored shooting. A player Box Office leaves off (too small a line) comes after everyone it rates.
  // 4.12.4: boRows is the one door to those ratings: the quick look, the matchup page's Top performers (boxStars, 140-game.js) and
  // All games' small cards (agShortBox, 160) and the cards' one-liners (hlCompute, 100) all use it. DJ (Dec 29): "box office should always
  // be honored when listed a teams 'best' player": anything new that names a best player starts here too. Every rated player of one game, best first, each with its side (sd).
  function boRows(g, sum) {
    var c = (((sum && sum.header) || {}).competitions || [])[0]; if (!c || !(RK_KIND[g.league] || plOn(g.league))) return [];
    // Box Office reads the scoreboard's game; the summary's header is the same game. conferenceId only tells it to skip non-Division I teams
    var cs = (c.competitors || []).map(function (k) { return { homeAway: k.homeAway, score: k.score, team: Object.assign({ conferenceId: "1" }, k.team || {}, { id: String((k.team || {}).id || k.id || "") }) }; });
    var ev = { id: g.id, competitions: [{ status: c.status, competitors: cs }] }, rows = [], side = {}; cs.forEach(function (k) { side[k.team.id] = k.homeAway; });
    try { rows = plOn(g.league) ? plRows(ev, sum, plResult(ev, sum)) : rkGameRows(g.league, ev, sum); } catch (e) { rows = []; }
    rows.forEach(function (x) { x.sd = side[String(x.tid)] || ""; });
    return rows.sort(function (a, b) { return b.score - a.score; });
  }
  // a saved recap's own list of stars gives way to Box Office's top four, as { name, team, line } (null when it doesn't rate the game)
  function boStars(g) { var r = boRows(g, (bx.live[g.id] || {}).sum).slice(0, 4); return r.length ? r.map(function (x) { return { name: x.name, team: x.sd ? abbr(g, x.sd) : x.team, line: x.line }; }) : null; }
  function qlByBo(g, list, sum) {
    var rows = boRows(g, sum); if (!rows.length) return list;
    var by = {}; rows.forEach(function (x) { by[String(x.id)] = x; });
    list.forEach(function (p) { var x = by[String(p.id)]; p.score = x ? x.score : -1000 + p.score; if (x) { if (!p.pos) p.pos = x.pos; delete by[String(p.id)]; } });
    // rated for defense alone (sacks, tackles, interceptions): not in the football list above, so Box Office's own words
    if (RK_KIND[g.league] === "football") Object.keys(by).forEach(function (id) { var x = by[id]; if (x.sd) list.push({ sd: x.sd, id: id, n: x.name, full: x.name, pos: x.pos, score: x.score, bo: x.line.split(" · ") }); });
    return list.sort(function (a, b) { return b.score - a.score; });
  }
  // football players' day from the box score: one entry per player, passing, rushing and receiving added up, best first
  function qlFbList(g, b, sum) {
    if (!b || !b.teams) return [];
    var full = {}; ((sum && sum.boxscore || {}).players || []).forEach(function (t) { (t.statistics || []).forEach(function (gr) { (gr.athletes || []).forEach(function (r) { var a = r.athlete || {}; if (a.id) full[String(a.id)] = a.displayName || ""; }); }); });
    // positions: ESPN's box score has none, its game leaders do (passing, rushing, receiving and defense)
    var pos = {}; ((sum && sum.leaders) || []).forEach(function (t) { (t.leaders || []).forEach(function (c) { (c.leaders || []).forEach(function (l) { var a = l.athlete || {}; if (a.id && a.position && a.position.abbreviation) pos[String(a.id)] = a.position.abbreviation; }); }); });
    var all = {}, list = [];
    b.teams.forEach(function (t) {
      (t.groups || []).forEach(function (gr) {
        if (["passing", "rushing", "receiving"].indexOf(gr.k) === -1) return;
        var cols = gr.cols || [];
        (gr.rows || []).forEach(function (r) {
          if ("dnp" in r) return;
          var v = {}; cols.forEach(function (c, i) { v[c] = r.s[i]; });
          var n = function (k) { var x = parseFloat(String(v[k] == null ? "" : v[k]).replace(/,/g, "")); return isNaN(x) ? 0 : x; };
          var key = t.side + "|" + (r.id || r.n), p = all[key];
          if (!p) { p = all[key] = { sd: t.side, id: r.id, n: r.n, pos: r.p || pos[r.id] || "", full: full[r.id] || r.n, py: 0, ptd: 0, int: 0, ry: 0, rtd: 0, cy: 0, ctd: 0, score: 0 }; list.push(p); }
          if (!p.pos && r.p) p.pos = r.p;
          (p.gv = p.gv || {})[gr.k] = v;
          if (gr.k === "passing") { p.py += n("YDS"); p.ptd += n("TD"); p.int += n("INT"); } else if (gr.k === "rushing") { p.ry += n("YDS"); p.rtd += n("TD"); } else { p.cy += n("YDS"); p.ctd += n("TD"); }
          p.score += n("YDS") / 10 + n("TD") * 6 - n("INT") * 4;
        });
      });
    });
    list.sort(function (a, c) { return c.score - a.score; });
    return qlByBo(g, list, sum);
  }
  function qlHead(g, id) { var dir = BX_HEAD[g.league]; return dir && id ? "https://a.espncdn.com/i/headshots/" + dir + "/players/full/" + id + ".png" : ""; }
  // a small player card: headshot in the team's color, "QB · OU" over the name (DJ, Nov 28: "include player positions"), one stat
  // 4.15.1 (DJ, Dec 29, on Sengun and Doncic: "Show more stats here for the players maybe, otherwise it's duplicative of the one
  // liners"), then DJ on the first try: "better showing fg percentage and 3 point fg percentage. This is not a standard set of stats".
  // So: one fixed set, the same for every player at that job, in the same order, in columns that line up from card to card.
  // Basketball: FG%, 3P%, FT%, STL, BLK ("–" with no attempts). QB: C/ATT, AVG, INT, RUSH. RB: CAR, AVG, LONG, REC. WR and TE: REC,
  // TGT, AVG, LONG (college has no targets: REC, AVG, LONG, TD). Defense: TKL, SACK, TFL, PD. Never plus/minus
  function qlCells(g, p) {
    var c, v = p.v || {}, or = function (x, d) { return x == null || x === "" || x === "--" ? d : String(x); };
    if (BX_SPORT[g.league] === "bball") {
      var pct = function (x) { var m = /^(\d+)-(\d+)$/.exec(String(x || "")); return m && +m[2] ? Math.round(100 * m[1] / m[2]) + "%" : "–"; };
      c = [[pct(v.FG), "FG%"], [pct(v["3PT"]), "3P%"], [pct(v.FT), "FT%"], [or(v.STL, "0"), "STL"], [or(v.BLK, "0"), "BLK"]];
    } else if (p.bo) {
      var d = qlDef(g, p.id); if (!d) return null;
      c = [[or(d.TOT, "0"), "TKL"], [or(d.SACKS, "0"), "SACK"], [or(d.TFL, "0"), "TFL"], [or(d.PD, "0"), "PD"]];
    } else {
      var P = (p.gv || {}).passing || {}, R = (p.gv || {}).rushing || {}, C = (p.gv || {}).receiving || {}, y = Math.max(p.py, p.ry, p.cy);
      var job = p.py && y === p.py || p.pos === "QB" ? "QB" : /^(RB|FB|HB|TB)$/.test(p.pos) ? "RB" : /^(WR|TE)$/.test(p.pos) ? "WR" : y === p.ry ? "RB" : "WR";
      c = job === "QB" ? [[or(P["C/ATT"], "–"), "C/ATT"], [or(P.AVG, "–"), "AVG"], [or(P.INT, "0"), "INT"], [or(R.YDS, "0"), "RUSH"]] :
        job === "RB" ? [[or(R.CAR, "0"), "CAR"], [or(R.AVG, "–"), "AVG"], [or(R.LONG, "–"), "LONG"], [or(C.REC, "0"), "REC"]] :
        g.league === "nfl" ? [[or(C.REC, "0"), "REC"], [or(C.TGTS, "–"), "TGT"], [or(C.AVG, "–"), "AVG"], [or(C.LONG, "–"), "LONG"]] :
        [[or(C.REC, "0"), "REC"], [or(C.AVG, "–"), "AVG"], [or(C.LONG, "–"), "LONG"], [or(C.TD, "0"), "TD"]];
    }
    var w = el("div", "ql-cells" + (c.length === 5 ? " five" : "")); c.forEach(function (x) { var k = el("i"); k.appendChild(el("b", null, x[0])); k.appendChild(el("small", null, x[1])); w.appendChild(k); });
    return w;
  }
  // a defender's row in ESPN's box score, by its column names
  function qlDef(g, id) {
    var out = null; ((((bx.live[g.id] || {}).sum || {}).boxscore || {}).players || []).forEach(function (t) { (t.statistics || []).forEach(function (gr) { if (gr.name !== "defensive") return;
      (gr.athletes || []).forEach(function (r) { if (String((r.athlete || {}).id) !== String(id)) return; out = {}; (gr.labels || []).forEach(function (l, i) { out[l] = (r.stats || [])[i]; }); }); }); });
    return out;
  }
  function qlMini(g, p, stat) {
    var c = el("div"); c.appendChild(pdFace({ name: p.full || p.n, head: p.head || qlHead(g, p.id) }, p.sd, g));
    var s = el("span"); s.appendChild(el("em", null, [p.pos, abbr(g, p.sd)].filter(Boolean).join(" · ")));
    s.appendChild(el("b", null, p.full || p.n)); s.appendChild(el("small", null, stat)); c.appendChild(s);
    var x = qlCells(g, p); if (x) c.appendChild(x); return c;
  }
  // football: the player of the game (Box Office's top-rated player in the game, either team), then the next two
  function qlPotg(g, b, sum, win) {
    var list = qlFbList(g, b, sum); if (!list.length) return null;
    var star = list[0], rest = list.slice(1, 3);
    var tc = pdColors(g);
    var box = el("div"), hero = el("div", "ql-hero"); hero.style.setProperty("--qc", hexOk(tc[star.sd]) ? tc[star.sd] : "var(--raise)");
    hero.appendChild(pdFace({ name: star.full, head: qlHead(g, star.id) }, star.sd, g)); var tx = el("div");
    tx.appendChild(el("span", "k", "⭐ Player of the game")); tx.appendChild(el("b", null, star.full));
    tx.appendChild(el("p", null, [star.pos].concat(qlFbLine(star) ? [qlFbLine(star)] : []).filter(Boolean).join(" · "))); hero.appendChild(tx); var hx = qlCells(g, star); if (hx) hero.appendChild(hx); box.appendChild(hero);
    if (rest.length) { var mini = el("div", "ql-mini"); rest.forEach(function (p) { mini.appendChild(qlMini(g, p, qlFbShort(p))); }); box.appendChild(mini); }
    return box;
  }
  function qlFbLine(p) {
    if (p.bo) return p.bo.slice(0, 3).join(" · ");
    var bits = [], td = p.ptd + p.rtd + p.ctd;
    if (p.py) bits.push(p.py + " pass yds");
    if (p.ry >= 30 || (p.ry && !p.py && p.ry >= p.cy)) bits.push(p.ry + " rush yds");
    if (p.cy >= 30 || (p.cy && !p.py && p.cy > p.ry)) bits.push(p.cy + " rec yds");
    bits = bits.slice(0, 2);
    if (td) bits.push(p.ptd && (p.rtd || p.ctd) ? td + " total TDs" : p.ptd ? (p.ptd === 1 ? "1 TD pass" : p.ptd + " TD passes") : td + (p.rtd && p.ctd ? " TDs" : p.rtd ? " rush TD" : " rec TD"));
    if (p.int >= 2) bits.push(p.int + " INT");
    return bits.join(" · ");
  }
  function qlFbShort(p) {
    if (p.bo) return p.bo.slice(0, 2).join(", ");
    var td = p.ptd + p.rtd + p.ctd, y = [[p.py, " pass yds"], [p.ry, " rush yds"], [p.cy, " rec yds"]].sort(function (a, c) { return c[0] - a[0]; })[0];
    return y[0] + y[1] + (td ? ", " + td + ([p.ptd, p.rtd, p.ctd].filter(Boolean).length > 1 ? " TDs" : p.rtd ? " rush TD" : p.ctd ? " rec TD" : td === 1 ? " TD" : " TDs") : "");
  }
  // soccer: who scored and when, under each team's side, then possession, shots and shots on target
  var QL_SOC = [["possessionPct", "Possession", "%"], ["totalShots", "Shots"], ["shotsOnTarget", "On target"]];
  function qlSoccer(g, b, d) {
    var so = sideOrder(g), ids = {}; (b.teams || []).forEach(function (t) { ids[t.id] = t.side; });
    var goals = { away: [], home: [] }, by = { away: {}, home: {} };
    (b.ev || []).forEach(function (e) {
      if (e.k !== "goal" && e.k !== "pen" && e.k !== "og") return;
      var sd = ids[e.tid]; if (!sd) return;
      var who = e.k === "og" ? (e.a ? e.a + " (OG)" : "Own goal") : (e.a || "Goal"), mn = e.m + "'" + (e.k === "pen" ? " (P)" : "");
      if (!by[sd][who]) { by[sd][who] = []; goals[sd].push(who); }
      by[sd][who].push(mn);
    });
    var box = el("div");
    if (goals.away.length || goals.home.length) {
      // 3.193.2 (DJ: "not obvious what team the goal scorers are for"): each column is headed by its team's badge and name
      var gs = el("div", "ql-gs");
      so.forEach(function (sd, i) {
        var col = el("div", i ? "r" : null), hd = el("p", "ql-gt"); hd.appendChild(pdBadge(g, sd)); hd.appendChild(el("b", null, short(g, sd)));
        col.appendChild(hd);
        if (!goals[sd].length) col.appendChild(el("p", "ql-ng", "No goals"));
        goals[sd].forEach(function (who) {
          var p = el("p"), mins = el("span", null, by[sd][who].join(", "));
          if (i) { p.appendChild(mins); p.appendChild(document.createTextNode(" " + who + " ⚽")); }
          else { p.appendChild(document.createTextNode("⚽ " + who + " ")); p.appendChild(mins); }
          col.appendChild(p);
        });
        gs.appendChild(col);
      });
      box.appendChild(gs);
    }
    var tc = pdColors(g), rows = 0, ms = el("div"); ms.style.marginTop = "6px";
    QL_SOC.forEach(function (st) {
      var A = d.stats[so[0]][st[0]], B = d.stats[so[1]][st[0]]; if (!A || !B) return;
      var na = parseFloat(A.v), nb = parseFloat(B.v); if (isNaN(na) || isNaN(nb)) return;
      var fa = st[2] ? Math.round(na) + st[2] : A.v, fb = st[2] ? Math.round(nb) + st[2] : B.v;
      var row = el("div", "pg-st" + (!na || !nb ? " none" : "")); row.appendChild(el("span", "c", st[1]));
      row.appendChild(el("b", nb > na ? "lo" : null, fa));
      var bar = el("div", "pg-bar");
      if (na && nb) [[na, qlBarC(g, so[0], tc)], [nb, qlBarC(g, so[1], tc)]].forEach(function (p) { var i3 = el("i"); i3.style.flex = String(p[0]); i3.style.background = p[1]; bar.appendChild(i3); });
      row.appendChild(bar); row.appendChild(el("b", "r" + (na > nb ? " lo" : ""), fb)); ms.appendChild(row); rows++;
    });
    if (rows) box.appendChild(ms);
    return box.childNodes.length ? box : null;
  }

  // ---------- football before and during the game (3.193.0) ----------
  // DJ (Nov 28) picked "A · Faces" for the whole day: before kickoff, one player to watch from each team (headshot, position,
  // season stat) between the line and Claude's quick read; during the game, who has the ball and where, the last play, and
  // the two players having the best day so far. The longer lists (players to watch, injuries, headlines) stay on the full
  // matchup page.
  var QL_PRE = { football: 1, bball: 1, soccer: 1, hockey: 1 };   // sports with the new before and during quick look
  var QLW = {};   // game id -> { at, busy, data: { away, home } } season leaders from ESPN's game summary
  // 4.0.7: what the quick look shows before the start (the stadium and the players to watch) is taken from every game summary the
  // slate already reads for its one-liners, and kept on the phone for two days, so it's there the moment a card opens
  var QLK = {}; try { QLK = JSON.parse(localStorage.getItem("slate-ql") || "{}") || {}; } catch (e) {}
  Object.keys(QLK).forEach(function (id) { var k = QLK[id]; if (!k || !(Date.now() - k.at < 1728e5)) { delete QLK[id]; return; } if (k.v) (bx.live[id] || (bx.live[id] = {})).venue = k.v; if (k.w) QLW[id] = { at: k.at, data: k.w }; });
  function qlKeep(g, sum) {
    var cur = bx.live[g.id] || (bx.live[g.id] = {}), vn = (sum.gameInfo || {}).venue, ad = (vn && vn.address) || {}, st = (((((sum.header || {}).competitions || [])[0] || {}).status || {}).type || {}).state;
    if (vn && vn.fullName) cur.venue = { name: vn.fullName, place: [ad.city, ad.state || ad.country].filter(Boolean).join(", ") };
    if (st !== "pre") return;
    var w = null; if (QL_PRE[BX_SPORT[g.league]]) { try { w = qlWatchParse(g, sum); } catch (e) {} QLW[g.id] = { at: Date.now(), data: w }; }
    QLK[g.id] = { at: Date.now(), v: cur.venue, w: w }; clearTimeout(qlKeep.t);
    qlKeep.t = setTimeout(function () { try { localStorage.setItem("slate-ql", JSON.stringify(QLK)); } catch (e) {} }, 500);
  }
  // 4.3.1 (DJ, Dec 29: "still taking a second to load the betting lines and top player info"): every scoreboard Slate reads (live
  // scores, and one light check per league and day right after opening) already carries each upcoming game's stadium, line and
  // season leaders. Keep them for every game, in memory and on the phone, so the quick look has them before the tap, with no
  // extra request. The game's own summary still comes after the tap and fills in what a scoreboard doesn't have.
  var QLS = {}; try { QLS = JSON.parse(localStorage.getItem("slate-qs") || "{}") || {}; } catch (e) {}
  var QLS_NM = { passingLeader: "passingYards", rushingLeader: "rushingYards", receivingLeader: "receivingYards" };
  function qlNorm(x) { return String(x || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function qlLearn(lg, evs) {
    var now = Date.now(), n = 0;
    (evs || []).forEach(function (e) {
      var cp = (e.competitions || [])[0], key = lg + "|" + e.id, was = QLS[key]; if (!cp || (was && now - was.at < 300000)) return;
      if (((((cp.status || e.status || {}).type) || {}).state) !== "pre") return;
      var tm = {}; (cp.competitors || []).forEach(function (k) { tm[k.homeAway === "home" ? "home" : "away"] = k; }); if (!tm.home || !tm.away) return;
      var j = { header: { competitions: [{ date: e.date, competitors: cp.competitors }] }, leaders: [], lastFiveGames: [] };
      cp.competitors.forEach(function (k) {
        j.leaders.push({ team: k.team, leaders: (k.leaders || []).map(function (c) {
          var l = (c.leaders || [])[0]; if (!l || !l.athlete || (lg === "ncaaf" && (c.name === "passingLeader" || BX_SAT[String(l.athlete.id)]))) return { name: c.name };   // 4.33.0: college's season passing leader may not be the starter, so its QB waits for the game's own data
          var a = l.athlete, dv = String(l.displayValue || ""), hd = a.headshot;
          if (BX_SPORT[lg] === "football") dv = dv.replace(/\b(\d{4,})(?= YDS)/, function (m) { return Number(m).toLocaleString("en-US"); });
          return { name: QLS_NM[c.name] || c.name, leaders: [{ displayValue: dv, value: l.value, athlete: { id: a.id, displayName: a.displayName, position: a.position, headshot: typeof hd === "string" ? { href: hd } : hd } }] };
        }) });
      });
      var w = null; try { w = QL_PRE[BX_SPORT[lg]] ? qlWatchParse({ league: lg, start: e.date }, j) : null; } catch (x) {}
      if (BX_SPORT[lg] === "soccer") cp.competitors.forEach(function (k) {
        var sd = k.homeAway === "home" ? "home" : "away", o, l = ((k.leaders || []).filter(function (c) { return c.name === "goalsLeaders" || c.name === "goals"; })[0] || {}).leaders, a = l && l[0] && l[0].athlete, v = a && parseInt(l[0].displayValue, 10);
        if (!v) return;   // not ESPN's "form" letters here: they can differ from the last five in the game's own data (Fulham, Dec 30)
        w = w || {}; o = w[sd] = { sd: sd, form: [] };
        o.id = String(a.id || ""); o.full = a.displayName; o.pos = (a.position || {}).abbreviation || ""; o.head = typeof a.headshot === "string" ? a.headshot : ((a.headshot || {}).href) || ""; o.stat = v + (v === 1 ? " goal" : " goals");
      });
      var vn = cp.venue, ad = (vn && vn.address) || {}, ln = null; try { ln = sbLine(cp); } catch (x) {}
      var nm = function (k) { return [qlNorm((k.team || {}).displayName), qlNorm((k.team || {}).abbreviation)]; };
      QLS[key] = { at: now, t: new Date(e.date).getTime(), h: nm(tm.home), a: nm(tm.away), v: vn && vn.fullName ? { name: vn.fullName, place: [ad.city, ad.state || ad.country].filter(Boolean).join(", ") } : null, o: ln, w: w }; n++;
    });
    if (!n) return;
    clearTimeout(qlLearn.t); qlLearn.t = setTimeout(function () {
      Object.keys(QLS).forEach(function (k) { if (!(QLS[k].t > Date.now() - 6 * 3600000)) delete QLS[k]; });
      try { localStorage.setItem("slate-qs", JSON.stringify(QLS)); } catch (e) {}
      // the slate's own games (8 at most): their players' photos too, a few KB each, so a card opens with faces instead of initials
      if (!document.hidden) games().filter(function (g) { return (state.slateSet || {})[g.id] && status(g).kind === "upcoming"; }).slice(0, 8).forEach(function (g) {
        var w = (QLW[g.id] || {}).data || (qlSb(g) || {}).w; if (!w) return;
        Object.keys(w).forEach(function (k) { var u = pdFaceUrl(w[k] && w[k].head); if (!u || PD_FACE_OK[u] != null) return; PD_FACE_OK[u] = 0; var im = new Image(); im.onload = function () { PD_FACE_OK[u] = 1; }; im.src = u; });
      });
    }, 3000);
    var og = state.openId && games().filter(function (g) { return g.id === state.openId; })[0];
    if (og && og.league === lg && status(og).kind === "upcoming" && !(bx.live[og.id] || {}).at) trayFresh(og);   // opened before the scoreboard was in
  }
  // what the scoreboard said about one game, in the game's own home and away order
  function qlSb(g) {
    if (!g || g.custom) return null;
    var t = new Date(g.moved || g.start).getTime(), hit = null, flip = false, nh = qlNorm(g.home), na = qlNorm(g.away), ah = qlNorm(g.homeAbbr), aa = qlNorm(g.awayAbbr), pre = g.league + "|";
    var is = function (x, n, ab) { return (!!n && x[0] === n) || (!!ab && x[1] === ab); };
    Object.keys(QLS).some(function (k) {
      var x = QLS[k]; if (k.indexOf(pre) !== 0 || !(Math.abs(x.t - t) <= 3 * 3600000)) return false;
      if (is(x.h, nh, ah) && is(x.a, na, aa)) hit = x; else if (is(x.a, nh, ah) && is(x.h, na, aa)) { hit = x; flip = true; }
      return !!hit;
    });
    if (!hit || !flip) return hit;
    var sw = function (o) { if (!o) return o; var r = {}; Object.keys(o).forEach(function (k) { var n = k.replace(/^(home|away)/, function (s) { return s === "home" ? "away" : "home"; }), v = o[k]; if (v && v.sd) { v = Object.assign({}, v); v.sd = v.sd === "home" ? "away" : "home"; } r[n] = v; }); return r; };
    var o = hit.o && Object.assign({}, hit.o, { ml: hit.o.ml && { away: hit.o.ml.home, home: hit.o.ml.away } });
    return { at: hit.at, t: hit.t, v: hit.v, o: o, w: sw(hit.w) };
  }
  function qlWatchData(g) {
    var c = QLW[g.id];
    if (c && (c.busy || Date.now() - c.at < 1800000)) return c.data;
    c = QLW[g.id] = { at: Date.now(), busy: true, data: c ? c.data : null };
    bxFindEvent(g).then(function (ev) { return ev ? rkFetch(bxSummaryUrl(g.league, ev)) : null; }).then(null, function () { return null; }).then(function (j) {
      c.busy = false; c.at = Date.now();
      if (j) qlKeep(g, j);
      trayFresh(g);   // one redraw when it arrives, for the open quick look
    });
    return c.data;
  }
  // each team's player to watch: the biggest of its passing (counted at a third), rushing and receiving leaders
  function qlWatchParse(g, j) {
    if (BX_SPORT[g.league] === "bball") return qlBbWatch(g, j);
    if (BX_SPORT[g.league] === "soccer" || BX_SPORT[g.league] === "hockey") return qlSocWatch(g, j);
    var out = {}, W = { passingYards: [1 / 3, " pass yds"], rushingYards: [1, " rush yds"], receivingYards: [1, " rec yds"] };
    (j.leaders || []).forEach(function (t) {
      var sd = pdSide(g, j, t.team); if (!sd) return; var best = null, qb = null;
      (t.leaders || []).forEach(function (c) {
        var w = W[c.name], l = (c.leaders || [])[0]; if (!w || !l) return;
        var a = l.athlete || {}, m = /([\d,]+) YDS/.exec(String(l.displayValue || "")); if (!m || !a.displayName) return;
        var y = Number(m[1].replace(/,/g, "")), sc = y * w[0];
        var row = { sc: sc, sd: sd, id: String(a.id || ""), full: a.displayName, pos: ((a.position || {}).abbreviation) || "", head: ((a.headshot || {}).href) || "", stat: m[1] + w[1] };
        if (c.name === "passingYards" && c.starter) qb = row;
        if (!best || sc > best.sc) best = row;
      });
      if (best) out[sd] = best;
      // 3.249.1 (DJ: "I don't see Rudolph shown on the card still"): the expected starting QB (bxStarterQB) always shows, above the
      // team's player to watch when that's someone else
      if (qb && best && qb.id !== best.id) out[sd + "Qb"] = qb;
    });
    return out.away || out.home ? out : null;
  }
  function qlWatch(g) {
    if (!QL_PRE[BX_SPORT[g.league]] || g.custom) return null;
    var d = qlWatchData(g), qs = d ? null : qlSb(g), soc = BX_SPORT[g.league] === "soccer" || BX_SPORT[g.league] === "hockey";
    if (!d && qs && (QLW[g.id] || {}).busy) { d = qs.w; if (!d && !soc) return null; }   // from the scoreboard, until the game's own data is in
    if (!d) { if (!(QLW[g.id] || {}).busy) return null; var hw = el("div", "ql-slim ql-watch ql-hold"); hw.appendChild(el("div")); hw.appendChild(el("div")); return hw; }   // on its way: two empty rows keep its place
    if (BX_SPORT[g.league] === "soccer" || BX_SPORT[g.league] === "hockey") return qlSocWatchBox(g, d);
    var list = []; sideOrder(g).forEach(function (sd) { if (d[sd + "Qb"]) list.push({ p: d[sd + "Qb"], stat: d[sd + "Qb"].stat }); if (d[sd]) list.push({ p: d[sd], stat: d[sd].stat }); });
    return list.length ? qlSlim(g, list) : null;
  }
  // before kickoff: slim the preview block down (the quick read keeps three lines) and put the two players in
  function qlPre(g, pvb) {
    if (!QL_PRE[BX_SPORT[g.league]] || !pvb) return;
    pvb.querySelectorAll(":scope > .pv-watch, :scope > .pv-inj, :scope > .pv-hl").forEach(function (n) { n.remove(); });
    // 3.227.0 (DJ, Dec 11: "the quick read is cut off"): the whole read shows again (the three-line clamp from 3.193.0 is gone),
    // without its "The quick read" heading; the "Generated by Claude" line under it says what it is
    pvb.classList.add("ql-pre");
    var w = qlWatch(g); if (w) pvb.appendChild(w);   // trayBlock puts it right under the line
  }
  // during the game
  function qlLive(g, b) {
    if (BX_SPORT[g.league] === "bball") return qlBbLive(g, b);
    if (BX_SPORT[g.league] === "soccer") return qlSocLive(g, b);
    if (BX_SPORT[g.league] === "hockey") return qlHkLive(g, b);
    if (BX_SPORT[g.league] !== "football" || !b || b.state !== "in") return null;
    var cur = bx.live[g.id], sum = cur && cur.sum, wrap = el("div", "qlf");
    var sit = String((scoreRaw(g.id) || {}).sit || "").replace(/^(\S+ ball), /, "$1 · ");
    if (sit) { var s = el("div", "ql-sit"); s.appendChild(el("i")); s.appendChild(el("b", null, sit)); wrap.appendChild(s); }
    var dr = sum && sum.drives || {}, pl = ((dr.current || {}).plays || []).concat([]);
    if (!pl.length && Array.isArray(dr.previous) && dr.previous.length) pl = (dr.previous[dr.previous.length - 1].plays || []);
    var last = null; for (var i = pl.length - 1; i >= 0 && !last; i--) if (pl[i] && pl[i].text && !/^(End of|Start of|Timeout|Official timeout|Two-minute)/i.test(String(pl[i].text).trim())) last = pl[i];   // a real play, not "End of 1st quarter"
    var tx = last ? String(last.text || "") : "";
    try { tx = fdClean(tx); } catch (e) {}
    tx = tx.replace(/^\s*(?:No Huddle-)?Shotgun\s+/i, "").replace(/#\d+\s*/g, "").trim();
    if (tx) { var lp = el("p", "ql-lp"); lp.appendChild(el("b", null, "Last play: ")); lp.appendChild(document.createTextNode(tx)); wrap.appendChild(lp); }
    var list = qlFbList(g, b, sum).slice(0, 2);
    if (list.length) { var mini = el("div", "ql-mini"); list.forEach(function (p) { mini.appendChild(qlMini(g, p, qlFbShort(p))); }); wrap.appendChild(mini); }
    return wrap.childNodes.length ? wrap : null;
  }
  (function () {
    var st = document.createElement("style"); st.id = "ql-css2";
    st.textContent = ".ql-watch{margin:8px 0}.ql-hold{opacity:.6}.ql-hodds{height:41px}.ql-hbox{height:120px;border-radius:8px;background:var(--bg);margin-top:8px}" +
      ".ql-sit{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--live) 12%,transparent);font-size:15px}" +
      ".ql-sit i{width:8px;height:8px;border-radius:50%;background:var(--live);flex:none}.ql-sit b{font-weight:800}" +
      ".ql-lp{margin:6px 0 0;font-size:14px;line-height:1.35;color:var(--muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ql-lp b{color:var(--head)}";
    document.head.appendChild(st);
  })();
  // 3.227.0 (DJ, Dec 11, mockup A "Slim rows"): the players to watch as slim rows, the whole quick read, and the tray's
  // buttons in the one button kit (docs/DESIGN.md): a 44-point Full matchup line with Remove beside it on the slate, then one
  // row of 32-point capsules (Alerts, Lock Screen, the team stars). :not(#_) beats the older tray button rules in 050/070/100.
  (function () {
    var X = ":not(#_):not(#_):not(#_)", st = document.createElement("style"); st.id = "ql-css3";
    st.textContent =
      ".ql-slim{border:1px solid var(--hair);border-radius:8px;background:var(--bg);margin:8px 0 10px}" +
      ".ql-slim>div{display:flex;align-items:center;gap:10px;min-height:44px;padding:6px 10px;box-sizing:border-box}.ql-slim>div+div{border-top:1px solid var(--hair)}" +
      ".ql-slim .pd-face{width:32px;height:32px;flex:none}.ql-slim .pd-face i{font-size:11px}" +
      ".ql-sn{flex:1 1 auto;min-width:0;line-height:1.2}.ql-sn em{display:block;font-style:normal;font-size:10.5px;font-weight:800;color:var(--dim);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}" +
      ".ql-sn b{display:block;font-size:15px;font-weight:800}" +
      ".ql-st{flex:0 1 auto;max-width:45%;text-align:right;line-height:1.2}.ql-st b{font-size:15px;font-weight:800;white-space:nowrap}.ql-st small{font-size:12px;font-weight:700;color:var(--muted);margin-left:3px}" +
      ".ql-watch .ql-slim{margin:8px 0 0}" +
      ".tray .pv.ql-pre>.pv-hrow{display:none}.tray .pv.ql-pre>.pv-sum{margin-top:0}.tray .pv.ql-pre>.cl-foot{margin-top:6px}" +
      ".tray-fm{display:flex;align-items:center;gap:8px;width:100%;margin:2px 0 0}" +
      "html .tray-fm .full-mu" + X + "{flex:1 1 auto;width:auto;min-width:0;min-height:44px!important;height:44px!important;padding:0 16px!important;margin:0!important}" +
      "html .tray .feed-go ~ .tray-fm .full-mu" + X + "{background:var(--lg-fill)!important;border:1px solid var(--lg-edge)!important;color:var(--ink)!important}" +
      "html .tray .feed-go ~ .tray-fm .full-mu" + X + " b,html .tray .feed-go ~ .tray-fm .full-mu" + X + " svg{color:var(--ink)!important}" +
      "html .tray .qa-x" + X + "{flex:none;width:44px;height:44px;min-width:0;min-height:0;padding:0;border-radius:8px!important;display:inline-flex;align-items:center;justify-content:center;background:var(--lg-fill)!important;border:1px solid var(--lg-edge)!important;box-shadow:var(--lg-hi)!important;color:var(--muted)}" +
      "html .tray .qa-x" + X + " svg{width:16px;height:16px;color:var(--muted)}" +
      ".tray-fm.confirm .full-mu,.tray-ff.confirm .feed-go{display:none!important}.tray-fm.confirm,.tray-ff.confirm{justify-content:flex-end}" +
      // 4.12.2: a finished game's Full matchup near the top, and its Game feed as one 44-point line in the bottom row
      ".tray-fm.tray-top{margin:4px 0 12px}.tray-ff{display:flex;align-items:center;gap:8px;width:100%;margin:8px 0 0}" +
      "html .tray .tray-ff .feed-go" + X + "{flex:1 1 auto;width:auto;min-width:0;min-height:44px!important;height:44px!important;padding:0 16px!important;margin:0!important}.tray-ff .feed-go em{display:none}" +
      ".qa-row{display:flex;align-items:center;flex-wrap:wrap;column-gap:4px;row-gap:12px;width:100%;margin-top:4px}.qa-row .qa-sp{flex:1 1 0;min-width:0;width:0;margin:0 -2px}" +
      "html .tray .qa-cap" + X + "{position:relative;flex:none;height:calc(32px / var(--z, 1))!important;min-height:0!important;min-width:0!important;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;" +
        "padding:0 9px!important;margin:0;border-radius:999px!important;border:1px solid var(--lg-edge)!important;background:var(--lg-fill)!important;box-shadow:var(--lg-hi)!important;color:var(--ink)!important;font-size:13px!important;font-weight:800;line-height:1;white-space:nowrap}" +
      "html .tray .qa-cap" + X + " svg{width:15px;height:15px;flex:none;color:var(--muted)}" +
      "html .tray .qa-cap.on" + X + "{background:var(--lg-lit)!important}html .tray .qa-cap.on" + X + " svg{color:var(--accent)}" +
      "html .tray .qa-fav" + X + "{padding:0 8px!important}" +
      ".tray .qa-cap::after,.tray .qa-x::after{content:\"\";position:absolute;left:-2px;right:-2px;top:50%;height:44px;transform:translateY(-50%)}" +
      ".tray .qa-keep{display:none!important}.tray .confirm>.qa-keep{display:inline-flex!important}" +
      "html .tray .qa-confirm" + X + "{color:var(--live)!important;padding:0 12px!important}html .tray .qa-confirm" + X + " svg{color:var(--live)}" +
      ".qa-row.confirm .qa-fav,.qa-row.confirm .qa-nt{display:none!important}";
    document.head.appendChild(st);
  })();

  // ---------- basketball, all day (3.199.0) ----------
  // DJ (Nov 30) picked "A · Faces": before tip, each team's leading scorer (points a game); during, who leads and by how
  // much, the last play and each team's best player so far; after, the one line, bet results, Player of the game and the
  // next two. Each player gets a full-width line so long names never cut off (DJ, Nov 30).
  function qlBbWatch(g, j) {
    var out = {};
    (j.leaders || []).forEach(function (t) {
      var sd = pdSide(g, j, t.team); if (!sd) return;
      var c = (t.leaders || []).filter(function (x) { return x.name === "pointsPerGame"; })[0], l = c && (c.leaders || [])[0], a = l && l.athlete || {};
      var v = l && parseFloat(l.displayValue); if (!a.displayName || isNaN(v)) return;
      out[sd] = { sd: sd, id: String(a.id || ""), full: a.displayName, pos: ((a.position || {}).abbreviation) || "", head: ((a.headshot || {}).href) || "", stat: v.toFixed(1) + " pts a game" };
    });
    return out.away || out.home ? out : null;
  }
  // every player's line from the box score, best game first (points, plus rebounds, assists, steals and blocks, less turnovers)
  function qlBbList(g, b, sum) {
    if (!b || !b.teams) return [];
    var full = {}; ((sum && sum.boxscore || {}).players || []).forEach(function (t) { (t.statistics || []).forEach(function (gr) { (gr.athletes || []).forEach(function (r) { var a = r.athlete || {}; if (a.id) full[String(a.id)] = a.displayName || ""; }); }); });
    var list = [];
    b.teams.forEach(function (t) {
      var gr = (t.groups || [])[0]; if (!gr) return; var cols = gr.cols || [];
      (gr.rows || []).forEach(function (r) {
        if ("dnp" in r) return;
        var v = {}; cols.forEach(function (c, i) { v[c] = r.s[i]; });
        var n = function (k) { var x = parseFloat(String(v[k] == null ? "" : v[k])); return isNaN(x) ? 0 : x; };
        var tp = String(v["3PT"] || "").split("-"), fg = String(v.FG || "");
        var p = { sd: t.side, id: r.id, n: r.n, pos: r.p || "", full: full[r.id] || r.n, pts: n("PTS"), reb: n("REB"), ast: n("AST"), stl: n("STL"), blk: n("BLK"), tpm: Number(tp[0]) || 0, tp: v["3PT"] || "", fg: /^\d+-\d+$/.test(fg) ? fg : "", v: v };
        p.score = p.pts + p.reb * 1.2 + p.ast * 1.5 + (p.stl + p.blk) * 2 - n("TO");
        if (p.pts || p.reb || p.ast) list.push(p);
      });
    });
    list.sort(function (a, c) { return c.score - a.score; });
    return qlByBo(g, list, sum);
  }
  function qlBbLine(p) {
    var bits = [p.pts + " pts"];
    if (p.reb >= 3) bits.push(p.reb + " reb"); if (p.ast >= 3) bits.push(p.ast + " ast");
    return bits.join(" · ");
  }
  function qlBbShort(p) {
    return [p.pts + " pts"].concat(p.reb >= 3 ? [p.reb + " reb"] : [], p.ast >= 3 ? [p.ast + " ast"] : []).join(", ");   // shooting and the rest are the numbers beside it (qlCells)
  }
  function qlBbPotg(g, b, sum, win) {
    var list = qlBbList(g, b, sum); if (!list.length) return null;
    var star = list[0], rest = list.slice(1, 3);
    var tc = pdColors(g), box = el("div"), hero = el("div", "ql-hero"); hero.style.setProperty("--qc", hexOk(tc[star.sd]) ? tc[star.sd] : "var(--raise)");
    hero.appendChild(pdFace({ name: star.full, head: qlHead(g, star.id) }, star.sd, g)); var tx = el("div");
    tx.appendChild(el("span", "k", "⭐ Player of the game")); tx.appendChild(el("b", null, star.full));
    tx.appendChild(el("p", null, [star.pos ? star.pos + " · " + abbr(g, star.sd) : abbr(g, star.sd), qlBbLine(star)].join(" · "))); hero.appendChild(tx); var hx = qlCells(g, star); if (hx) hero.appendChild(hx); box.appendChild(hero);
    if (rest.length) { var mini = el("div", "ql-mini"); rest.forEach(function (p) { mini.appendChild(qlMini(g, p, qlBbShort(p))); }); box.appendChild(mini); }
    return box;
  }
  function qlBbLive(g, b) {
    if (!b || b.state !== "in") return null;
    var cur = bx.live[g.id], sum = cur && cur.sum, wrap = el("div", "qlf"), r = scoreRaw(g.id) || {};
    var a = Number(r.a), h = Number(r.h);
    if (!isNaN(a) && !isNaN(h) && (a || h)) {
      var lead = a === h ? "Tied " + a + "-" + h : abbr(g, a > h ? "away" : "home") + " up " + Math.abs(a - h);
      var dt = String(r.detail || "").replace(/\s+-\s+/, " · ");
      var s = el("div", "ql-sit"); s.appendChild(el("i")); s.appendChild(el("b", null, lead)); if (dt) s.appendChild(el("span", null, "· " + dt)); wrap.appendChild(s);
    }
    var pl = (sum && sum.plays) || [], last = null;
    for (var i = pl.length - 1; i >= 0 && !last; i--) if (pl[i] && pl[i].text && !/^(End of|Start of|.*timeout|Jump ball)/i.test(String(pl[i].text).trim())) last = pl[i];
    if (last) { var lp = el("p", "ql-lp"); lp.appendChild(el("b", null, "Last play: ")); lp.appendChild(document.createTextNode(String(last.text).trim())); wrap.appendChild(lp); }
    var list = qlBbList(g, b, sum), mini = el("div", "ql-mini");
    sideOrder(g).forEach(function (sd) { var p = list.filter(function (x) { return x.sd === sd; })[0]; if (p) mini.appendChild(qlMini(g, p, qlBbShort(p))); });
    if (mini.childNodes.length) wrap.appendChild(mini);
    return wrap.childNodes.length ? wrap : null;
  }

  // ---------- soccer before and during (3.200.0) ----------
  // DJ (Nov 30) picked A for both. Before: the line, each team's last five results (oldest to newest), then each team's
  // top league scorer on a full-width line. During: the score situation and the last goal or card, then the goal scorers
  // under each team's name and the possession, shots and on-target bars, the same block the finished match shows.
  function qlSocWatch(g, j) {
    var out = {}, gd = Date.parse((((j.header || {}).competitions || [])[0] || {}).date || g.start) || Date.now();
    var get = function (sd) { return out[sd] || (out[sd] = { sd: sd, form: [] }); };
    (j.lastFiveGames || []).forEach(function (t) {
      var sd = pdSide(g, j, t.team); if (!sd) return;
      get(sd).form = (t.events || []).filter(function (e) { var d = Date.parse(e.gameDate); return !d || d < gd; }).map(function (e) { return String(e.gameResult || ""); }).filter(function (r) { return /^[WDL]$/.test(r); }).slice(-5);
    });
    if (BX_SPORT[g.league] === "hockey") { qlHkLeaders(g, j, get); return out.away || out.home ? out : null; }
    (j.leaders || []).forEach(function (t) {
      var sd = pdSide(g, j, t.team); if (!sd) return;
      var c = (t.leaders || []).filter(function (x) { return x.name === "goalsLeaders"; })[0], l = c && (c.leaders || [])[0], a = l && l.athlete || {};
      var m = /Matches:\s*(\d+),\s*Goals:\s*(\d+)/.exec(String(l && l.displayValue || "")); if (!a.displayName || !m || m[2] === "0") return;
      var o = get(sd); o.id = String(a.id || ""); o.full = a.displayName; o.pos = ((a.position || {}).abbreviation) || ""; o.head = ((a.headshot || {}).href) || "";
      o.stat = m[2] + (m[2] === "1" ? " goal" : " goals") + " in " + m[1] + (m[1] === "1" ? " game" : " games");
    });
    return out.away || out.home ? out : null;
  }
  function qlSocWatchBox(g, d) {
    var box = el("div", "ql-watch"), so = sideOrder(g), fm = el("div", "ql-form");
    so.forEach(function (sd) {
      var f = d[sd] && d[sd].form; if (!f || !f.length) { if ((QLW[g.id] || {}).busy && d[sd]) { var hr = el("div", "ql-fr ql-hold"); hr.appendChild(pdBadge(g, sd)); hr.appendChild(el("span", null, abbr(g, sd) + " last 5")); fm.appendChild(hr); } return; }   // the last five come with the game's own data
      var row = el("div", "ql-fr"); row.appendChild(pdBadge(g, sd)); row.appendChild(el("span", null, abbr(g, sd) + " last " + f.length));
      var dots = el("span", "ql-dots"); f.forEach(function (r) { dots.appendChild(el("i", "ql-" + r, r)); }); row.appendChild(dots); fm.appendChild(row);
    });
    if (fm.childNodes.length) box.appendChild(fm);
    var list = []; so.forEach(function (sd) { var p = d[sd]; if (p && p.full) list.push({ p: p, stat: p.stat }); });
    if (list.length) { var sl = qlSlim(g, list); sl.classList.remove("ql-watch"); box.appendChild(sl); }
    return box.childNodes.length ? box : null;
  }
  function qlSocLive(g, b) {
    if (!b || b.state !== "in") return null;
    var cur = bx.live[g.id], sum = cur && cur.sum, wrap = el("div", "qlf"), r = scoreRaw(g.id) || {}, so = sideOrder(g);
    var sc = { away: Number(r.a), home: Number(r.h) }, dt = String(r.detail || "").trim();
    if (!isNaN(sc.away) && !isNaN(sc.home)) {
      var hi = sc.home >= sc.away ? "home" : "away", lo = hi === "home" ? "away" : "home";
      var lead = sc.home === sc.away ? "Level at " + sc.home + "-" + sc.away : abbr(g, hi) + " lead " + sc[hi] + "-" + sc[lo];
      var s = el("div", "ql-sit"); s.appendChild(el("i")); s.appendChild(el("b", null, lead)); if (dt) s.appendChild(el("span", null, "· " + dt)); wrap.appendChild(s);
    }
    var ids = {}; (b.teams || []).forEach(function (t) { ids[t.id] = t.side; });
    var KN = { goal: "Goal", pen: "Penalty goal", og: "Own goal", yc: "Yellow card", rc: "Red card" };
    var ev = (b.ev || []).filter(function (e) { return KN[e.k]; }), last = ev[ev.length - 1];
    if (last) {
      var lp = el("p", "ql-lp"); lp.appendChild(el("b", null, "Last: "));
      lp.appendChild(document.createTextNode(last.m + "' " + KN[last.k] + (last.a ? ", " + last.a : "") + (ids[last.tid] ? " (" + abbr(g, ids[last.tid]) + ")" : ""))); wrap.appendChild(lp);
    }
    var d = null; try { d = sum ? pdParse(g, sum) : null; } catch (e) { d = null; }
    var snap = d && d.stats ? qlSoccer(g, b, d) : null; if (snap) wrap.appendChild(snap);
    return wrap.childNodes.length ? wrap : null;
  }
  (function () {
    var st = document.createElement("style"); st.id = "ql-css3";
    st.textContent = ".ql-form{display:grid;gap:6px;margin-bottom:6px}.ql-fr{display:grid;grid-template-columns:24px 1fr auto;gap:8px;align-items:center;font-size:13px;color:var(--muted)}" +
      ".ql-fr>:first-child{width:24px!important;height:24px!important}.ql-dots{display:flex;gap:4px}" +
      ".ql-dots i{width:22px;height:22px;border-radius:5px;display:grid;place-items:center;font-style:normal;font-size:11px;font-weight:800}" +
      ".ql-W{background:var(--accent);color:#06210f}.ql-D{background:var(--muted);color:var(--bg)}.ql-L{background:var(--live);color:#fff}";
    document.head.appendChild(st);
  })();

  // ---------- hockey, all day (3.201.0) ----------
  // DJ (Nov 30) picked "B · Goals + stats": before, the line, last five and each team's points leader (as soccer); during
  // and after, every goal in order on its own line (period and time, team badge, scorer, PP or SH tag, running score),
  // then shots, power play and faceoff bars.
  function qlHkLeaders(g, j, get) {
    (j.leaders || []).forEach(function (t) {
      var sd = pdSide(g, j, t.team); if (!sd) return;
      var cat = {}; (t.leaders || []).forEach(function (c) { var l = (c.leaders || [])[0]; if (l && l.athlete) cat[c.name] = l; });
      var p = cat.points, a = p && p.athlete || {}, pts = p && parseInt(p.displayValue, 10); if (!a.displayName || isNaN(pts) || !pts) return;
      var same = function (k) { return cat[k] && String((cat[k].athlete || {}).id) === String(a.id) ? parseInt(cat[k].displayValue, 10) : NaN; };
      var G = same("goals"), A = same("assists"); if (isNaN(G) && !isNaN(A)) G = pts - A; if (isNaN(A) && !isNaN(G)) A = pts - G;
      var o = get(sd); o.id = String(a.id || ""); o.full = a.displayName; o.pos = ((a.position || {}).abbreviation) || ""; o.head = ((a.headshot || {}).href) || "";
      o.stat = pts + " pts" + (!isNaN(G) && !isNaN(A) && G >= 0 && A >= 0 ? " (" + G + " G, " + A + " A)" : "");
    });
  }
  function qlHkPer(n) { return n <= 3 ? qlOrd(n) : n === 4 ? "OT" : n === 5 ? "SO" : (n - 3) + "OT"; }
  // the goals in order, from ESPN's play by play (shootout attempts are left out: the score line already says SO)
  function qlHkGoals(g, b, sum) {
    var ids = {}; (b.teams || []).forEach(function (t) { ids[t.id] = t.side; });
    var sc = { away: 0, home: 0 }, out = [];
    ((sum && sum.plays) || []).forEach(function (p) {
      if (!p || !p.scoringPlay) return; var per = Number((p.period || {}).number) || 0; if (per >= 5 && g.league === "nhl") return;
      var sd = ids[String((p.team || {}).id || "")]; if (!sd) return;
      sc[sd]++;
      var who = (/^(.+?) Goal\b/.exec(String(p.text || "")) || [])[1] || "Goal", str = String(((p.strength || {}).text) || "");
      var lead = sc.home === sc.away ? sc.home + "-" + sc.away : Math.max(sc.home, sc.away) + "-" + Math.min(sc.home, sc.away) + " " + abbr(g, sc.home > sc.away ? "home" : "away");
      out.push({ t: qlHkPer(per) + " " + String((p.clock || {}).displayValue || ""), sd: sd, who: who, tag: /power/i.test(str) ? "PP" : /short/i.test(str) ? "SH" : /empty/i.test(String(p.text || "")) ? "EN" : "", sc: lead });
    });
    return out;
  }
  var QL_HK = [["shotsTotal", "Shots"], ["pp", "Power play"], ["faceoffPercent", "Faceoffs", "%"]];
  function qlHkBody(g, b, sum, d) {
    var box = el("div"), goals = qlHkGoals(g, b, sum);
    if (goals.length) {
      var gl = el("div", "ql-gl");
      goals.forEach(function (x) {
        var r = el("div"); r.appendChild(el("span", "t", x.t)); r.appendChild(pdBadge(g, x.sd)); r.appendChild(el("b", null, x.who));
        r.appendChild(x.tag ? el("i", "ql-tag", x.tag) : el("span")); r.appendChild(el("span", "sc", x.sc)); gl.appendChild(r);
      });
      box.appendChild(gl);
    }
    var so = sideOrder(g), tc = pdColors(g), ms = el("div"), rows = 0; ms.style.marginTop = "6px";
    QL_HK.forEach(function (st) {
      var va = {}, ok = true;
      so.forEach(function (sd) {
        var S = d.stats[sd] || {};
        if (st[0] === "pp") { var gg = parseFloat((S.powerPlayGoals || {}).v), op = parseFloat((S.powerPlayOpportunities || {}).v); if (isNaN(gg) || isNaN(op)) ok = false; else va[sd] = { n: gg, f: gg + " of " + op }; }
        else { var x = parseFloat((S[st[0]] || {}).v); if (isNaN(x)) ok = false; else va[sd] = { n: x, f: st[2] ? Math.round(x) + st[2] : String(x) }; }
      });
      if (!ok) return;
      var na = va[so[0]].n, nb = va[so[1]].n, row = el("div", "pg-st" + (!na || !nb ? " none" : "")); row.appendChild(el("span", "c", st[1]));
      row.appendChild(el("b", nb > na ? "lo" : null, va[so[0]].f));
      var bar = el("div", "pg-bar");
      if (na && nb) [[na, qlBarC(g, so[0], tc)], [nb, qlBarC(g, so[1], tc)]].forEach(function (p) { var i3 = el("i"); i3.style.flex = String(p[0]); i3.style.background = p[1]; bar.appendChild(i3); });
      row.appendChild(bar); row.appendChild(el("b", "r" + (na > nb ? " lo" : ""), va[so[1]].f)); ms.appendChild(row); rows++;
    });
    if (rows) box.appendChild(ms);
    return box.childNodes.length ? box : null;
  }
  function qlLum(h) { if (!hexOk(h)) return 1; var v = [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
  function qlBarC(g, sd, tc) { var c = tc[sd]; if (qlLum(c) >= 0.22) return c; var a = g[sd + "Alt"]; if (a && a.charAt(0) !== "#") a = "#" + a; return hexOk(a) && qlLum(a) >= 0.22 ? a : "var(--muted)"; }
  function qlHockey(g, b, sum, d) { return qlHkBody(g, b, sum, d); }
  function qlHkLine(g, d, b, win) {
    var lose = win === "home" ? "away" : "home", W = short(g, win), la = d.lines[win].map(Number), lb = d.lines[lose].map(Number);
    if (la.some(isNaN) || lb.some(isNaN) || la.length < 3) return "";
    if (la.length >= 5) return W + " won in a shootout.";
    if (la.length === 4) {
      var cur = bx.live[g.id], gs = qlHkGoals(g, b, cur && cur.sum), ot = gs.filter(function (x) { return /^OT /.test(x.t); }).pop();
      if (!ot) return W + " won in overtime.";
      var into = (/^OT (\d+:\d\d)$/.exec(ot.t) || [])[1] || "";   // ESPN's hockey play clock is time elapsed in the period
      return ot.who + " scored" + (ot.tag === "PP" ? " on the power play" : "") + (into ? " " + into + " into overtime." : " in overtime.");
    }
    var two = function (a) { return (a[0] || 0) + (a[1] || 0); }, aW = two(la), aL = two(lb);
    if (aW < aL) return W + " came back from " + aL + "-" + aW + " down after two periods with " + la[2] + " in the 3rd.";
    if (aW === aL) return W + " broke a " + aW + "-" + aL + " tie in the 3rd.";
    return W + " led " + aW + "-" + aL + " after two periods and " + (la[2] >= lb[2] ? "pulled away." : "held on.");
  }
  function qlHkLive(g, b) {
    if (!b || b.state !== "in") return null;
    var cur = bx.live[g.id], sum = cur && cur.sum, wrap = el("div", "qlf"), r = scoreRaw(g.id) || {};
    var a = Number(r.a), h = Number(r.h);
    if (!isNaN(a) && !isNaN(h)) {
      var lead = a === h ? "Tied " + a + "-" + h : abbr(g, a > h ? "away" : "home") + " lead " + Math.max(a, h) + "-" + Math.min(a, h);
      var dt = String(r.detail || "").replace(/\s+-\s+/, " · ");
      var s = el("div", "ql-sit"); s.appendChild(el("i")); s.appendChild(el("b", null, lead)); if (dt) s.appendChild(el("span", null, "· " + dt)); wrap.appendChild(s);
    }
    var d = null; try { d = sum ? pdParse(g, sum) : null; } catch (e) { d = null; }
    var body = d ? qlHkBody(g, b, sum, d) : null; if (body) wrap.appendChild(body);
    return wrap.childNodes.length ? wrap : null;
  }
  (function () {
    var st = document.createElement("style"); st.id = "ql-css4";
    st.textContent = ".ql-gl{margin-top:8px;padding:4px 0;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair)}" +
      ".ql-gl>div{display:grid;grid-template-columns:auto 20px minmax(0,1fr) auto auto;gap:8px;align-items:center;padding:4px 0;font-size:14px}" +
      ".ql-gl>div>:nth-child(2){width:20px!important;height:20px!important;font-size:8px}.ql-gl .t{color:var(--muted);font-size:12.5px;min-width:64px}" +
      ".ql-gl b{font-weight:800;overflow-wrap:anywhere}.ql-gl .sc{color:var(--muted);font-size:12.5px;text-align:right;white-space:nowrap}" +
      ".ql-tag{font-style:normal;font-size:10px;font-weight:800;padding:1px 5px;border-radius:3px;background:color-mix(in srgb,var(--ink) 12%,transparent);color:var(--ink)}";
    document.head.appendChild(st);
  })();
