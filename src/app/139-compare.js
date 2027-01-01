  // ---------- Compare players (4.57.0) ----------
  // DJ (Jan 1, 2027): "a player comparison feature in the app when looking at stats. Button at top, select league, and search for
  // player names. Also include list of players beneath with a smart dynamic suggestions". A sheet over the Stats page: leagues,
  // two places to fill, the two players' season numbers side by side, a search box, and a list that changes with what's picked.
  // One file a league (/api/leaders?lg=&p=all, made by scripts/cmpstats.py), asked for only when shown and kept an hour.
  // 4.61.0 (DJ, Jan 1: "Not enough stats, not valuable, and these qbs are live against each other right now too"): every stat ESPN keeps
  // that says who's better, league ranks, and both players' numbers from a game being played. The list's file has the stats that are
  // ranked; the two picked players' full numbers are read straight from ESPN (d.one), so they're also fresher than the file.
  var CMP = { lg: "", a: null, b: null, q: "", more: 0, c: {}, one: {} };
  (function () {
    var st = document.createElement("style"); st.id = "cmp-css"; st.textContent = "" +
      ".cmp-go:not(#_) { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 44px; margin: 4px 0 8px; border-radius: 999px; background: var(--lg-fill); border: 1px solid var(--lg-edge); box-shadow: var(--lg-hi); color: var(--ink); font: 800 15px var(--font); }" +
      ".cmp-go svg, .cmp-x svg { width: 18px; height: 18px; flex: none; }" +
      "#sheet-cmp { z-index: 19; }" +
      ".cmp-sheet { height: 88%; max-height: 88%; align-content: start; grid-template-rows: auto auto auto minmax(0, 1fr); gap: 8px; } .cmp-sheet .find-top h3 { font-size: 20px; font-stretch: 96%; white-space: nowrap; }" +
      ".cmp-sc { overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; min-height: 0; margin: 0 -16px; padding: 0 16px 24px; }" +
      ".cmp-lgs { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; margin: 0 -16px; padding: 4px 16px; } .cmp-lgs::-webkit-scrollbar { display: none; }" +
      ".cmp-lg:not(#_) { flex: none; min-height: 36px; padding: 0 14px; border-radius: 999px; background: var(--lg-fill); border: 1px solid var(--lg-edge); box-shadow: var(--lg-hi); color: var(--muted); font: 700 13px var(--font); position: relative; }" +
      ".cmp-lg::after { content: ''; position: absolute; inset: -4px 0; }" +
      ".cmp-lg[aria-pressed=true]:not(#_) { background: var(--lg-lit); color: var(--ink); font-weight: 800; }" +
      ".cmp-two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; margin: 4px 0 0; }" +
      ".cmp-p { position: relative; min-width: 0; min-height: 112px; box-sizing: border-box; display: grid; justify-items: center; align-content: start; gap: 2px; padding: 12px 8px; border-radius: 8px; background: var(--raise); text-align: center; }" +
      ".cmp-p.no { align-content: center; background: none; border: 1.5px dashed var(--line); color: var(--dim); font-size: 13px; font-weight: 700; }" +
      ".cmp-p .rk-fw { width: 48px; height: 48px; margin-bottom: 4px; } .cmp-p .rk-face > img { width: 68px; }" +
      ".cmp-p b { font-size: 15px; font-weight: 800; line-height: 1.2; overflow-wrap: anywhere; } .cmp-p small { font-size: 12px; color: var(--muted); }" +
      ".cmp-x:not(#_) { position: absolute; top: 0; right: 0; width: 44px; height: 44px; display: grid; place-items: center; padding: 0; border: 0; background: none; box-shadow: none; color: var(--muted); }" +
      ".cmp-h { display: flex; align-items: baseline; gap: 8px; margin: 16px 0 4px; font: 800 15px var(--font); color: var(--head); }" +
      ".cmp-t { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr) minmax(0, 1fr); align-items: center; gap: 8px; min-height: 36px; padding: 2px 0; border-top: 1px solid var(--hair); text-align: center; }" +
      ".cmp-t i { display: block; font-style: normal; font-size: 12px; font-weight: 700; color: var(--muted); } .cmp-t div.up i { color: var(--ink); }" +
      ".cmp-nm { position: sticky; top: 0; z-index: 2; margin: 8px 0 0; padding: 4px 0; border: 0; border-radius: 8px; background: linear-gradient(var(--raise), var(--raise)), var(--card); } .cmp-nm b:not(#_) { font-size: 15px; font-weight: 800; font-stretch: 90%; line-height: 1.2; color: var(--ink); overflow-wrap: anywhere; }" +
      ".cmp-h small { font-size: 12px; font-weight: 600; color: var(--muted); } .cmp-on { color: var(--live); } .cmp-on::before { content: ''; align-self: center; width: 8px; height: 8px; border-radius: 50%; background: currentColor; }" +
      ".cmp-sc:not(#_) { padding-top: 0; } .cmp-g { margin: 0 0 4px; font-size: 15px; font-weight: 700; color: var(--ink); } .cmp-g small { font-size: 13px; font-weight: 600; color: var(--muted); }" +
      ".cmp-t span { font-size: 13px; color: var(--muted); } .cmp-t b { font-size: 20px; font-weight: 700; font-stretch: 66%; color: var(--muted); } .cmp-t b.up { font-weight: 800; color: var(--ink); } .cmp-t b.up::after { content: ''; display: block; width: 20px; height: 3px; margin: 1px auto 0; border-radius: 2px; background: var(--accent-fill); }" +
      ".cmp-sheet > .field { width: 100%; box-sizing: border-box; min-height: 44px; font-size: 17px; border-radius: 8px; }" +
      ".cmp-r.ls-r:not(#_) { grid-template-columns: 42px minmax(0, 1fr) auto; min-height: 52px; } .cmp-h + .cmp-r.ls-r:not(#_) { border-top: 0; }" +
      ".cmp-r .vl small { margin-left: 4px; font-size: 12px; font-weight: 700; font-stretch: 100%; color: var(--dim); }";
    document.head.appendChild(st);
  })();
  var CMP_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg>';
  var CMP_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
  function cmpButton() {
    var b = el("button", "cmp-go"); b.type = "button"; b.id = "cmp-go"; b.innerHTML = CMP_ICON; b.appendChild(el("span", null, "Compare players"));
    b.addEventListener("click", openCompare); return b;
  }
  function cmpOpen() { var bd = $("sheet-cmp"); return !!bd && bd.classList.contains("open"); }
  function cmpClose() { var bd = $("sheet-cmp"); if (bd) bd.classList.remove("open"); clearTimeout(CMP.tm); if ($("cmp-in")) $("cmp-in").blur(); }
  function cmpBack() { if (!cmpOpen()) return false; var p = CMP.from; cmpClose(); CMP.from = null; if (p) openPlayer(p); return true; }   // opened from a player's page: back to it
  // from a player's page (4.58.0): he's the first pick. Already over Compare (his picture there was tapped): just back to it
  function compareWith(p) {
    plrClose(); if (cmpOpen()) return;
    CMP.a = CMP.b = null; CMP.want = p; cmpShow(p.lg); CMP.from = p;
  }
  function cmpWanted(d) { var w = CMP.want; if (!w || !d) return; CMP.want = null; CMP.a = d.rows.filter(function (r) { return r.id === String(w.id); })[0] || null; CMP.miss = CMP.a ? "" : w.name; }
  function cmpLoad(lg) {
    var c = CMP.c[lg];
    if (c && (c.busy || Date.now() - c.at < (c.d ? 3600000 : 30000))) return c;
    c = CMP.c[lg] = { busy: true, at: Date.now(), d: c ? c.d : null };
    fetch("/api/leaders?lg=" + encodeURIComponent(lg) + "&p=all&v=2").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
      var d = j && j.data; c.busy = false; c.at = Date.now();
      if (d && Array.isArray(d.rows) && Array.isArray(d.sec)) {
        c.d = { season: String(d.season || ""), one: /^https:\/\/sports\.core\.api\.espn\.com\//.test(d.one) ? d.one : "", live: Array.isArray(d.live) ? d.live : [], sec: d.sec, rows: d.rows.map(function (x) {
          var t = (d.teams || {})[x[3]] || ["", "", ""]; return { id: String(x[0]), n: String(x[1]), pos: x[2], tid: x[3], t: t[0], tn: t[1], c: t[2], g: x[4], m: x[5], s: x[6] };
        }) };
        ["a", "b"].forEach(function (k) { if (CMP.lg === lg && CMP[k]) CMP[k] = c.d.rows.filter(function (r) { return r.id === CMP[k].id; })[0] || null; });
      }
      if (cmpOpen() && CMP.lg === lg) cmpDraw();
    });
    return c;
  }
  function cmpNum(x) { var n = parseFloat(String(x == null ? "" : x).replace(/[,+%]/g, "").replace(":", ".")); return isNaN(n) ? null : n; }
  // ---- who to suggest
  // how far apart two players' numbers are, over the stats that say most about the first one; a different position counts against it
  function cmpFar(d, a, r) {
    var S = a.s[a.m], T = r.s[a.m], sec = d.sec[a.m], n = 0, sum = 0; if (!S || !T) return 9;
    if (!sec.max) sec.max = sec.c.map(function (_, i) { var hi = 0; d.rows.forEach(function (x) { if (x.s[a.m]) hi = Math.max(hi, Math.abs(cmpNum(x.s[a.m][i]) || 0)); }); return hi || 1; });
    sec.c.forEach(function (c, i) { var x = cmpNum(S[i]), y = cmpNum(T[i]); if (x === null || y === null || c[1] === ".") return; var w = i === sec.k ? 3 : 1; n += w; sum += w * Math.pow((x - y) / sec.max[i], 2); });
    return n ? Math.sqrt(sum / n) + (a.pos === r.pos ? 0 : .12) : 9;
  }
  function cmpLists(d) {
    var a = CMP.a || CMP.b, lg = CMP.lg, used = {}, out = [];
    [CMP.a, CMP.b].forEach(function (p) { if (p) used[p.id] = 1; });
    var pool = a ? d.rows.filter(function (r) { return r.s[a.m] && r.m === a.m; }) : d.rows;
    var add = function (t, rows, n) { rows = rows.filter(function (r) { return !used[r.id]; }).slice(0, n); if (!rows.length) return; rows.forEach(function (r) { used[r.id] = 1; }); out.push({ t: t, rows: rows }); };
    var low = function (x) { return String(x || "").toLowerCase(); };
    add("You follow", pool.filter(function (r) { return isFavPlayer(r.id, lg); }), 6);
    // the day's games: whoever his team plays, or with nobody picked the leaders in every game
    var day = state.date === todayInHome() ? "today" : fmtDate(state.date, { weekday: "long" }), play = {};
    visibleGames().forEach(function (g) { if (g.league === lg) { play[low(g.away)] = g.homeShort || g.home; play[low(g.home)] = g.awayShort || g.away; } });
    if (a) {
      var vs = play[low(a.tn)];
      if (vs) add("Opponent " + day + ": " + vs, pool.filter(function (r) { return play[low(r.tn)] && low(r.tn) !== low(a.tn) && (low(r.tn) === low(vs) || low(r.tn).indexOf(low(vs)) !== -1); }), 3);
      add("Numbers like " + a.n + "'s", pool.map(function (r) { return [cmpFar(d, a, r), r]; }).sort(function (x, y) { return x[0] - y[0]; }).slice(0, 12).map(function (x) { return x[1]; }), 6);
      add("Same team", pool.filter(function (r) { return r.tid === a.tid; }), 3);
    } else {
      add("Playing " + day, pool.filter(function (r) { return play[low(r.tn)]; }), 5);
      add("On your teams", pool.filter(function (r) { return lsMine(r.tn, lg); }), 5);
    }
    add("Season leaders", pool, 10 + CMP.more);
    return out;
  }
  function cmpFind(d) {
    var q = normT(CMP.q), qw = q.split(" "), a = CMP.a || CMP.b;
    return d.rows.filter(function (r) {
      if (!r.q) r.q = (normT(r.n) + " " + normT(r.n.replace(/[.'’-]/g, "")) + " " + normT(r.tn) + " " + low1(r.t)).split(" ");
      return qw.every(function (w) { return r.q.some(function (x) { return x.indexOf(w) === 0; }); });
    }).map(function (r, i) { return [(normT(r.n).indexOf(q) === 0 || r.q.indexOf(q) !== -1 ? 0 : 1) + (a && r.m !== a.m ? 2 : 0), i, r]; })
      .sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }).map(function (x) { return x[2]; });
    function low1(x) { return String(x || "").toLowerCase(); }
  }
  // ---- drawing
  function cmpSheet() {
    var bd = $("sheet-cmp"); if (bd) return bd;
    bd = el("div", "sheet-backdrop"); bd.id = "sheet-cmp"; bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "cmp-title");
    var sh = el("div", "sheet cmp-sheet"), top = el("div", "find-top"), h = el("h3", null, "Compare players"); h.id = "cmp-title";
    var x = el("button", "find-x", "Close"); x.type = "button"; x.addEventListener("click", cmpClose); top.appendChild(h); top.appendChild(x); sh.appendChild(top);
    var lgs = el("div", "cmp-lgs"); lgs.id = "cmp-lgs"; lgs.setAttribute("role", "group"); lgs.setAttribute("aria-label", "Leagues"); sh.appendChild(lgs);
    var inp = el("input", "field"); inp.id = "cmp-in"; inp.type = "search";
    ["autocomplete", "autocorrect", "autocapitalize"].forEach(function (k) { inp.setAttribute(k, "off"); }); inp.setAttribute("spellcheck", "false"); inp.setAttribute("enterkeyhint", "search");
    inp.addEventListener("input", function () { CMP.q = inp.value; cmpList(); sc.scrollTop = 0; });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") inp.blur(); });
    sh.appendChild(inp);
    var sc = el("div", "cmp-sc"), two = el("div"); sc.id = "cmp-sc"; two.id = "cmp-top"; sc.appendChild(two);
    var ls = el("div"); ls.id = "cmp-list"; ls.setAttribute("aria-live", "polite"); sc.appendChild(ls);
    sc.addEventListener("touchmove", function () { if (document.activeElement === inp) inp.blur(); }, { passive: true });
    sh.appendChild(sc); bd.appendChild(sh);
    bd.addEventListener("click", function (e) { if (e.target === bd) cmpClose(); });
    document.body.appendChild(bd); return bd;
  }
  function cmpLeague(k) { if (CMP.lg !== k) { CMP.lg = k; CMP.a = CMP.b = null; CMP.miss = ""; } CMP.q = ""; CMP.more = 0; }
  function openCompare() { CMP.want = null; cmpShow(LS.lg || sdgDefaultLg()); }
  function cmpShow(lg) {
    var bd = cmpSheet(); document.body.appendChild(bd); cmpLeague(lg); CMP.from = null; CMP.miss = ""; bd.classList.add("open"); cmpDraw();   // last in the page, so it covers an open search $("cmp-sc").scrollTop = 0;
    var on = $("cmp-lgs").querySelector("[aria-pressed=true]"); if (on) $("cmp-lgs").scrollLeft = on.offsetLeft - 60;
  }
  function cmpPick(r) {
    if (!CMP.a) CMP.a = r; else CMP.b = r; CMP.miss = "";
    CMP.q = ""; CMP.more = 0; $("cmp-in").blur(); cmpDraw(); $("cmp-sc").scrollTop = 0;
  }
  function cmpSub(r) { return [r.pos, r.t].filter(Boolean).join(" · "); }
  function cmpSlot(k) {
    var r = CMP[k]; if (!r) return el("div", "cmp-p no", CMP.a || CMP.b ? "Pick another player" : k === "a" ? "Pick a player" : "and another");
    var w = el("div", "cmp-p"), f = lsFace(r, CMP.lg); plrTap(f, { id: r.id, lg: CMP.lg, name: r.n }); w.appendChild(f);
    w.appendChild(el("b", null, r.n)); w.appendChild(el("small", null, cmpSub(r) + " · " + r.g + (r.g === 1 ? " game" : " games")));
    var x = el("button", "cmp-x"); x.type = "button"; x.innerHTML = CMP_X; x.setAttribute("aria-label", "Take " + r.n + " off");
    x.addEventListener("click", function () { CMP[k] = null; if (k === "a") { CMP.a = CMP.b; CMP.b = null; } cmpDraw(); }); w.appendChild(x);
    return w;
  }
  // ---- a picked player's full season numbers, straight from ESPN and kept 20 minutes: { "passing.qbrating": [text, number] }
  function cmpOne(d, r) {
    var k = CMP.lg + r.id, o = CMP.one[k]; if (!d.one || !/^\d+$/.test(r.id)) return null;
    if (o && (o.busy || Date.now() - o.at < (o.v ? 1200000 : 30000))) return o.v;
    o = CMP.one[k] = { busy: true, at: Date.now(), v: o ? o.v : null };
    rkFetch(d.one + r.id + "/statistics/0").then(function (j) {
      var v = {}; (((j || {}).splits || {}).categories || []).forEach(function (c) { (c.stats || []).forEach(function (s) { var x = [String(s.displayValue), Number(s.value)], n = String(s.name).toLowerCase(); v[String(c.name).toLowerCase() + "." + n] = x; if (!v[n]) v[n] = x; }); });
      o.v = Object.keys(v).length ? v : null;
    }, function () {}).then(function () { o.busy = false; if (cmpOpen() && (CMP.a === r || CMP.b === r)) cmpNums(); });
    return o.v;
  }
  function cmpVal(r, one, i, j, c) {
    var x = one && c[2] && one[c[2].toLowerCase()], t = (r.s[i] || [])[j];
    if (!x) return t == null ? "–" : t;
    return c[3] === "x100" ? Math.round(x[1] * 100) + "%" : c[3] === "+" && x[1] > 0 && x[0].charAt(0) !== "+" ? "+" + x[0] : x[0] + (c[3] === "%" ? "%" : "");
  }
  // where he stands in the league, counted from everyone in the file. c[4] = [fewest games, which stat, at least that much of it]; past 100th isn't shown
  function cmpRank(d, r, i, j, c) {
    var R = c[4], me = r.s[i] && cmpNum(r.s[i][j]); if (!R || !me) return "";
    var ok = function (x) { return x.s[i] && x.g >= R[0] && (R[1] < 0 || (cmpNum(x.s[i][R[1]]) || 0) >= R[2]); }; if (!ok(r)) return "";
    var n = 1, tie = 0; d.rows.forEach(function (x) { if (x === r || !ok(x)) return; var v = cmpNum(x.s[i][j]); if (v === null) return; if (v === me) tie = 1; else if ((v > me) === (c[1] !== "-")) n++; });
    return n > 100 ? "" : (tie ? "T-" : "") + ordinal(n);
  }
  // one line: value, what it is, value. The better one is bold with a mark under it; minutes, tries and the like have no better side
  function cmpLine(box, t, f, x, y, rx, ry) {
    var m = cmpNum(x), n = cmpNum(y), by = m === null || n === null || f === "." ? 0 : (m - n) * (f === "-" ? -1 : 1), r = el("div", "cmp-t");
    var side = function (v, rk, up) { var w = el("div", up ? "up" : null); w.appendChild(el("b", up ? "up" : null, v)); if (rk) w.appendChild(el("i", null, rk)); return w; };
    r.appendChild(side(x, rx, by > 0)); r.appendChild(el("span", null, t)); r.appendChild(side(y, ry, by < 0));
    r.setAttribute("role", "group"); r.setAttribute("aria-label", t + ": " + CMP.a.n + " " + x + (rx ? " (" + rx + ")" : "") + ", " + CMP.b.n + " " + y + (ry ? " (" + ry + ")" : "") + (by ? ". Better: " + (by > 0 ? CMP.a.n : CMP.b.n) : "")); box.appendChild(r);
    return by;
  }
  function cmpTable(box, d) {
    var a = CMP.a, b = CMP.b, A = cmpOne(d, a), B = cmpOne(d, b), won = [0, 0], first = true;
    var nm = el("div", "cmp-t cmp-nm"), mid = el("span"); nm.appendChild(el("b", null, a.n)); nm.appendChild(mid); nm.appendChild(el("b", null, b.n)); box.appendChild(nm);
    var lv = el("div"); lv.id = "cmp-live"; box.appendChild(lv); cmpLive();
    d.sec.forEach(function (sec, i) {
      var S = a.s[i], T = b.s[i], own = !d.rows.some(function (r) { return r.s[i]; });   // own = a section the file doesn't fill (soccer passing and defending)
      if (own ? !A && !B || a.pos === "G" || b.pos === "G" : !S && !T || sec.main && a.m !== i && b.m !== i) return;
      var none = function (r, one) { var x = one && sec.c[sec.k][2] && one[sec.c[sec.k][2].toLowerCase()]; return !own && !r.s[i] && !(x && x[1]); }, na = none(a, A), nb = none(b, B), h = null;
      sec.c.forEach(function (c, j) {
        var x = na ? "–" : cmpVal(a, A, i, j, c), y = nb ? "–" : cmpVal(b, B, i, j, c), m = cmpNum(x), n = cmpNum(y); if (!m && !n && (c[1] !== "-" || m === null && n === null)) return;
        if (!h) { h = el("h4", "cmp-h", sec.t); if (first) h.appendChild(el("small", null, d.season)); first = false; box.appendChild(h); }
        var by = cmpLine(box, c[0], c[1], x, y, cmpRank(d, a, i, j, c), cmpRank(d, b, i, j, c)); if (by) won[by > 0 ? 0 : 1]++;
      });
    });
    if (a.m === b.m && won[0] + won[1]) mid.textContent = won[0] + " · stats won · " + won[1];   // two kinds of player aren't counted up
  }
  // ---- a game being played (or just finished) today: each player's line from ESPN's box score, asked for again every 20 seconds
  // while it's live and this is open
  function cmpGame(r) {
    if (state.date !== todayInHome()) return null; var t = String(r.tn).toLowerCase();
    return games().filter(function (g) { return g.league === CMP.lg && (String(g.home).toLowerCase() === t || String(g.away).toLowerCase() === t) && /^(live|over)$/.test(status(g).kind); })[0] || null;
  }
  function cmpBox(sum, r) {
    var v = null, put = function (k, x) { if (x != null) (v = v || {})[k] = String(x); };
    (((sum || {}).boxscore || {}).players || []).forEach(function (t) { (t.statistics || []).forEach(function (c) { (c.athletes || []).forEach(function (p) {
      if (String((p.athlete || {}).id) === r.id) (c.keys || []).forEach(function (k, i) { var x = (p.stats || [])[i]; put((c.name || c.type) + "." + k, x); if (!v || v[k] == null) put(k, x); });
    }); }); });
    ((sum || {}).rosters || []).forEach(function (t) { (t.roster || []).forEach(function (p) { if (String((p.athlete || {}).id) === r.id) (p.stats || []).forEach(function (s) { put(s.name, s.displayValue); }); }); });
    return v;
  }
  function cmpLive() {
    clearTimeout(CMP.tm); var box = $("cmp-live"), d = (CMP.c[CMP.lg] || {}).d; if (!box || !d || !CMP.a || !CMP.b || !cmpOpen() || document.hidden) return;
    var A = cmpGame(CMP.a), B = cmpGame(CMP.b), gs = [A, B].filter(function (g, i, l) { return g && !scHeld(g.id) && l.map(function (x) { return x && x.id; }).indexOf(g.id) === i; }); if (!gs.length) { box.textContent = ""; return; }
    var on = false, wait = false, sum = function (g) { return g && (bx.live[g.id] || {}).sum; };
    gs.forEach(function (g) { var c = bx.live[g.id] || {}, live = status(g).kind === "live"; on = on || live; if (!c.busy && (c.sum ? live && Date.now() - c.sumAt > 18000 : Date.now() - (c.at || 0) > 18000)) bxFetch(g); if (!sum(g)) wait = true; });
    CMP.tm = on || wait ? setTimeout(cmpLive, wait || gs.some(function (g) { return (bx.live[g.id] || {}).busy; }) ? 1500 : 20000) : 0;
    if (typeof renderHeld === "function" && renderHeld()) return;
    var va = cmpBox(sum(A), CMP.a), vb = cmpBox(sum(B), CMP.b), key = JSON.stringify([va, vb, gs.map(function (g) { return cmpScore(g, sum(g)); })]); if (key === box.getAttribute("data-k")) return;
    box.setAttribute("data-k", key); box.textContent = ""; if (!va && !vb) return;
    box.appendChild(el("h4", "cmp-h" + (on ? " cmp-on" : ""), on ? "Live now" : "Today's game" + (gs.length > 1 ? "s" : "")));
    gs.forEach(function (g) { var s = cmpScore(g, sum(g)), p = el("p", "cmp-g", s[0] + " "); p.appendChild(el("small", null, s[1])); box.appendChild(p); });
    var gk = CMP.a.pos === "G" || CMP.b.pos === "G";
    d.live.forEach(function (c) {
      var x = va && va[c[0]], y = vb && vb[c[0]], z = function (q) { return q == null || !/[1-9]/.test(q); }; if (z(x) && z(y) || !gk && /^(saves|goalsConceded)$/.test(c[0])) return;
      cmpLine(box, c[1], c[2], x == null || x === "" ? "–" : x, y == null || y === "" ? "–" : y);
    });
  }
  function cmpScore(g, sum) {
    var c = (((sum || {}).header || {}).competitions || [])[0] || {}, t = (c.competitors || []).slice().sort(function (x, y) { return (x.homeAway === "home" ? 1 : 0) - (y.homeAway === "home" ? 1 : 0); });
    if (BX_HEAD[g.league] === "soccer") t.reverse();
    return [t.map(function (k) { return ((k.team || {}).location || (k.team || {}).displayName || "") + " " + (k.score || "0"); }).join(", "), String(((c.status || {}).type || {}).shortDetail || "")];
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && cmpOpen()) cmpLive(); });
  function cmpNums() { var t = $("cmp-nums"), d = (CMP.c[CMP.lg] || {}).d; if (!t) return; t.textContent = ""; if (d && CMP.a && CMP.b) cmpTable(t, d); }
  function cmpDraw() {
    var lgs = $("cmp-lgs"), ks = lsLeagues(), c = cmpLoad(CMP.lg), d = c.d, top = $("cmp-top"), inp = $("cmp-in");
    if (lgs.childNodes.length !== ks.length) { lgs.textContent = ""; ks.forEach(function (k) {
      var L = LEAGUES[k], b = el("button", "cmp-lg", L.college ? L.tag : L.name); b.type = "button"; b.setAttribute("data-k", k);
      b.addEventListener("click", function () { CMP.want = null; cmpLeague(k); cmpDraw(); }); lgs.appendChild(b);
    }); }
    Array.prototype.forEach.call(lgs.childNodes, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-k") === CMP.lg ? "true" : "false"); });
    top.textContent = ""; cmpWanted(d);
    if (CMP.miss) top.appendChild(el("p", "find-note", CMP.miss + " has no season numbers to compare" + (LEAGUES[CMP.lg].college ? ", or little playing time." : ".")));
    var two = el("div", "cmp-two"); two.appendChild(cmpSlot("a")); two.appendChild(cmpSlot("b")); top.appendChild(two);
    var nums = el("div"); nums.id = "cmp-nums"; top.appendChild(nums); cmpNums();
    inp.placeholder = CMP.a && CMP.b ? "Swap in another player" : "Search players"; inp.setAttribute("aria-label", inp.placeholder); if (inp.value !== CMP.q) inp.value = CMP.q;
    cmpList();
  }
  function cmpList() {
    var box = $("cmp-list"), c = cmpLoad(CMP.lg), d = c.d; box.textContent = ""; $("cmp-top").hidden = !!normT(CMP.q);   // while you type, only the names found
    if (!d) { box.appendChild(el("p", "find-note", c.busy ? "Loading players…" : "No player numbers for this league right now. Try again in a few minutes.")); return; }
    var q = normT(CMP.q), faces = true, row = function (r) {
      var b = el("button", "ls-r cmp-r"); b.type = "button"; var f = el("span", "fc"), fc = lsFace(r, CMP.lg); if (!faces) fc.firstChild.removeAttribute("data-full"); f.appendChild(fc); b.appendChild(f);
      var n = el("span", "nm"); n.appendChild(el("b", null, r.n)); n.appendChild(el("small", null, cmpSub(r))); b.appendChild(n);
      var sec = d.sec[r.m], v = el("span", "vl", (r.s[r.m] || [])[sec.k]); v.appendChild(el("small", null, sec.u)); b.appendChild(v);
      b.setAttribute("aria-label", "Compare " + r.n + ", " + cmpSub(r)); b.addEventListener("click", function () { cmpPick(r); }); box.appendChild(b);
    };
    if (q) {
      var all = cmpFind(d), hit = all.filter(function (r) { return !(CMP.a && CMP.a.id === r.id) && !(CMP.b && CMP.b.id === r.id); });
      faces = hit.length <= 8;   // soccer pictures are looked up a few at a time: not for every letter typed
      hit.slice(0, 30).forEach(row);
      if (!hit.length) box.appendChild(el("p", "find-note", all.length ? all[0].n + " is already picked." : "Nobody by that name in " + LEAGUES[CMP.lg].name + " numbers. Check the league above." + (LEAGUES[CMP.lg].college ? " College lists leave out players with little playing time." : "")));
    } else {
      var ls = cmpLists(d); ls.forEach(function (g) { box.appendChild(el("h4", "cmp-h", g.t)); g.rows.forEach(row); });
      if (ls.length && ls[ls.length - 1].rows.length >= 10 + CMP.more) { var m = el("button", "ls-more", "Show more"); m.type = "button"; m.addEventListener("click", function () { CMP.more += 20; cmpList(); }); box.appendChild(m); }
    }
    box.appendChild(el("p", "find-src", d.season + ". Numbers from ESPN, updated through the day. " + (CMP.a && CMP.b ? "Ranks are in the whole league, among players with enough games or tries. " : "") + "Tap a picked player's picture for their page."));
    if (BX_HEAD[CMP.lg] === "soccer") plFaces(function () { return cmpOpen() ? $("sheet-cmp") : null; }, "cmp");
  }
