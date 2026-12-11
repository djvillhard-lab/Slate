  var TICK = { t0: 0, dur: 0 };
  function crawl(items) {
    var box = el("div", "crawl" + (state.crawlPaused ? " paused" : "")), track = el("div", "crawl-track");
    box.setAttribute("role", "marquee"); box.setAttribute("aria-label", "Every game today, by league. Tap to pause.");
    for (var k = 0; k < 2; k++) items.forEach(function (it) { var c = k ? it.cloneNode(true) : it; if (k) c.setAttribute("aria-hidden", "true"); track.appendChild(c); });
    box.appendChild(track);
    box.addEventListener("click", function () { state.crawlPaused = !state.crawlPaused; box.classList.toggle("paused", state.crawlPaused); });
    // the page redraws often (new scores, previews…): pick the crawl up exactly where the last one was, at a steady reading speed
    function place(dur) { var now = performance.now(); track.style.setProperty("--dur", dur + "s"); track.style.animationDelay = (-(((now - TICK.t0) / 1000) % dur)) + "s"; }
    if (TICK.dur) place(TICK.dur); else track.style.visibility = "hidden";
    requestAnimationFrame(function () {
      var w = track.scrollWidth / 2; if (!w) return;
      var dur = Math.max(20, Math.round(w / 38)), now = performance.now();
      if (!TICK.dur) TICK.t0 = now;
      else if (Math.abs(dur - TICK.dur) >= 1) { var frac = (((now - TICK.t0) / 1000) % TICK.dur) / TICK.dur; TICK.t0 = now - frac * dur * 1000; }
      TICK.dur = dur; place(dur); track.style.visibility = "";
    });
    return box;
  }


  // All games filters: my teams, then the leagues playing today, then the quiet ones, then All, in DJ's order when he set one
  function filterOpts(gs) {
    var present = {}; gs.forEach(function (g) { present[g.league] = true; });
    var hid = state.hiddenLeagues || [];
    var keys = ORDER.filter(function (k) { return present[k]; });
    Object.keys(present).forEach(function (k) { if (keys.indexOf(k) === -1) keys.push(k); });
    var quiet = ORDER.filter(function (k) { return !present[k] && hid.indexOf(k) === -1; });
    var opts = [];
    if (gs.some(hasFav)) opts.push(["fav", "★"]);
    opts.push(["all", "ALL"]);
    keys.forEach(function (k) { var g0 = gs.filter(function (x) { return x.league === k; })[0]; opts.push([k, info(g0).tag]); });
    if (state.date) evTabs(state.date).forEach(function (t) { opts.push(t); });  // golf and F1 when they're on (3.116.0)
    quiet.forEach(function (k) { opts.push([k, LEAGUES[k].tag, true]); });
    var ord = state.gamesOrder || [];
    if (ord.length) {
      opts = opts.map(function (o, i) { var j = ord.indexOf(o[0]); return [o[2] ? 2e3 + i : j === -1 ? 1e3 + i : j, o]; })
        .sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
    }
    return opts;
  }
  // 3.197.3 (DJ: "I want all games page to default to All games with the league filter dropdowns collapsed"): the page
  // opens on ALL, not on the star tab or the first league. A tab you pick still stays picked while the app is open.
  function firstOpt(opts) { return "all"; }
  function pickFilter(k, dir) {
    if (state.league === k) return;
    state.league = k; state.conf = "all"; state.leagueAuto = false;
    if (dir) slideIn($("games-body"), dir);
    render();
    var on = document.querySelector("#strip [aria-pressed=true]"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "center", behavior: REDUCED ? "auto" : "smooth" });
    window.scrollTo(0, 0);
  }
  function swipeFilter(step) {
    var opts = filterOpts(visibleGames()).filter(function (o) { return !o[2]; }), i = -1;
    opts.forEach(function (o, j) { if (o[0] === state.league) i = j; });
    var n = opts[i + step]; if (n) pickFilter(n[0], step > 0 ? "l" : "r");
  }
  // filters inside a league: the same choices as that league's slate rules (Settings > Slate rules), in the same order,
  // always all of them (an empty one says so). Ids look like "r:ranked:both".
  function subOpts(lg, lgGames) {
    var o = [["all", "All"]];
    (LG_OPTS[lg] || []).forEach(function (key) {
      if (key === "all" || !MATCH[key]) return;
      (CHOICES[key] || [true]).forEach(function (v) {
        o.push(["r:" + key + ":" + v, optShort(lg, key, v)]);  // always listed, so the men's and women's college hoops strips match
      });
    });
    return o;
  }
  function subHit(g, id) { var p = String(id).split(":"), v = p[2] === "true" ? true : p[2]; return !!(MATCH[p[1]] && MATCH[p[1]](g, v)); }
  // "Best of each league": a few standout games per league (your teams, ranked matchups, national TV, top teams, winning teams)
  function bestScore(g) {
    var sc = 0;
    if (hasFav(g)) sc += 100;
    if (g.awayRank && g.homeRank) sc += 30 + (50 - g.awayRank - g.homeRank) / 5; else if (g.awayRank || g.homeRank) sc += 12;
    if (natFor(g)) sc += 15;
    if (!info(g).college && MATCH.top && MATCH.top(g)) sc += 15;
    if (winRec(g, "away") && winRec(g, "home")) sc += 8;
    if (g.note && /final|semifinal|championship|cup|derby|rivalry/i.test(g.note)) sc += 10;
    return sc;
  }
  function bestOfEach(gs) {
    var by = {}, keep = {};
    gs.forEach(function (g) { (by[g.league] = by[g.league] || []).push(g); });
    Object.keys(by).forEach(function (k) {
      var l = by[k].map(function (g) { return [bestScore(g), g]; }).sort(function (a, b) { return b[0] - a[0]; });
      var top = l.filter(function (x) { return x[0] > 0; }).slice(0, 3); if (!top.length) top = l.slice(0, 1);
      top.forEach(function (x) { keep[x[1].id] = 1; });
      l.forEach(function (x) { if (x[0] >= 100) keep[x[1].id] = 1; });  // your teams always make it
    });
    return keep;
  }
  function gamesFiltered() {
    if (!state.league) state.league = firstOpt(filterOpts(visibleGames()));
    var q = state.q.trim().toLowerCase(), best = state.league === "all" && state.conf === "best" ? bestOfEach(visibleGames()) : null;
    return visibleGames().filter(function (g) {
      if (best && !best[g.id]) return false;
      if (state.league === "all" && state.conf === "nat" && !natFor(g)) return false;
      if (state.league === "fav" && !hasFav(g)) return false;
      if (state.league === "live" && status(g).kind !== "live") return false;
      if (state.league !== "all" && state.league !== "fav" && state.league !== "live" && g.league !== state.league) return false;
      if (state.league === g.league && state.conf !== "all") {
        if (String(state.conf).indexOf("r:") === 0) { if (!subHit(g, state.conf)) return false; }
        else if (info(g).college && confOf(g, "away") !== state.conf && confOf(g, "home") !== state.conf) return false;  // a conference
      }
      if (q) {
        var hay = [g.away, g.home, g.awayShort, g.homeShort, abbr(g, "away"), abbr(g, "home"), confOf(g, "away"), confOf(g, "home"), info(g).name, (g.tv || []).join(" "), g.note].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function (a, b) { return (agRank(a) - agRank(b)) || byStart(a, b); });
  }
  // live games first, then the ones still to come, then the finished ones (the slate's order, 3.42.0)
  function agRank(g) { var k = status(g).kind; return k === "live" ? 0 : k === "over" ? 2 : 1; }
  // the slate's corner tags on every game: a slate game keeps its own reasons; any other game gets the tags your rules would give it,
  // checked against every test for its league (so an off-slate game still shows Ranked, Prime time, National TV…)
  function agTags(g) {
    if (inLineup(g.id)) return state.why[g.id] || [];
    var hits = [];
    if (hasFav(g)) hits.push(["Your team", 100]);
    (LG_OPTS[g.league] || []).forEach(function (key) {
      if (key === "all" || !MATCH[key]) return;
      var m = null; try { m = MATCH[key](g, "both") || MATCH[key](g, "top10") || MATCH[key](g, "any"); } catch (e) {}
      if (m) hits.push(m);
    });
    if (eventOn(g)) hits.push(["Event", 60]);
    hits.sort(function (a, c) { return c[1] - a[1]; });
    var seen = {}, why = []; hits.forEach(function (h) { if (!seen[h[0]]) { seen[h[0]] = 1; why.push(h[0]); } });
    return why;
  }
  // ---- One-liners on All games (3.39.0): the slate's own lines, from what's already on the phone ----
  // a missing or stale line is fetched only once its card has been on screen for a moment, so a long list costs nothing until you look at it
  var agIO = null, agFn = new WeakMap(), agT = null;
  function agSeen(row, fn) {
    if (!("IntersectionObserver" in window)) { fn(); return; }
    if (!agIO) agIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var r = e.target; clearTimeout(r._agT);
        if (e.isIntersecting) r._agT = setTimeout(function () { var f = agFn.get(r); if (f && r.isConnected) { agIO.unobserve(r); agFn.delete(r); f(); } }, 300);
      });
    }, { rootMargin: "120px 0px" });
    agFn.set(row, fn); agIO.observe(row);
  }
  function agLine(g, kind, row) {
    var n = null;
    if (kind === "live" || kind === "over") {
      n = hlNode(g);
      if (n) { if (kind === "live") { n.classList.add("hl-live"); hlTeamInk(g, n); } return n; }  // 3.71.2: in the team's color, like the slate (3.71.0)
      if (!(kind === "over" && HLC[g.id])) agSeen(row, function () { bxNeed(g); });
      // live with a score but no line yet: the game's standout so far, from the scoreboard
      var ll = kind === "live" ? liveLeadLine(g) : "";
      if (ll) { var lk = hlLine(g, ll, teamOfText(g, ll), "hl hl-live"); if (lk) hlTeamInk(g, lk); return lk; }
      var pv0 = PV[g.id]; if (kind === "live" && pv0 && !pv0.busy && Date.now() - pv0.at > 30 * 60000) agSeen(row, function () { pvNeed(g); });  // an old preview (3.71.3: last week's rank) gets redone
      return kind === "live" && PV[g.id] && PV[g.id].text ? hlLine(g, PV[g.id].text, PV[g.id].tm, "hl hl-pre") : null;
    }
    if (kind === "upcoming") {
      var p = PV[g.id];
      if (!p || (!p.busy && Date.now() - p.at > 30 * 60000)) agSeen(row, function () { pvNeed(g); });
      if (p && p.text) n = hlLine(g, p.text, p.tm, "hl hl-pre");
    }
    return n;
  }
  // a new line arrived: redraw All games once, a moment later (several lines landing together make one redraw)
  function agRedraw() { if (state.view !== "games" && !isDuo) return; clearTimeout(agT); agT = setTimeout(function () { if ($("games-body") && $("games-body").offsetParent) keepScroll(renderGames); }, 400); }
  // 3.134.5 (DJ: "provide very short one-liners for completed games ... a shortened stat line of the best player"): the line
  // under a finished game's small card in two columns. Only numbers ESPN's scoreboard gives for the game's leaders
  // (scoreRaw().ld, the same list the live lines use); a game without them gets no line.
  function agShortName(L) { return String(L.n || L.full || "").trim().replace(/^[A-Z][a-z]?\.\s*/, "").replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "") || String(L.full || "").split(" ").slice(-1)[0]; }
  var AGS = (function () { try { return JSON.parse(localStorage.getItem("slate-ags") || "{}") || {}; } catch (e) { return {}; } })(), agsT = null, agsTried = {};
  function agsPut(id, n, t) {
    if (AGS[id] && AGS[id].n === n && AGS[id].t === t) return;
    AGS[id] = { n: n, t: t, at: Date.now() };
    var ks = Object.keys(AGS); if (ks.length > 400) ks.sort(function (a, b) { return AGS[a].at - AGS[b].at; }).slice(0, ks.length - 300).forEach(function (k) { delete AGS[k]; });
    try { localStorage.setItem("slate-ags", JSON.stringify(AGS)); } catch (e) {}
  }
  // the box score, when the phone has it: every player's line, so the best one is the game's, not just a category leader
  function agShortBox(g, sp) {
    var b = boxFor(g); if (!b || b.state !== "post" || !Array.isArray(b.teams)) return null;
    var best = null, take = function (w, n, bits) { if (n && (!best || w > best.w)) best = { w: w, n: n, bits: bits }; };
    b.teams.forEach(function (t) { (t.groups || []).forEach(function (gr) {
      var ix = function (c) { return (gr.cols || []).indexOf(c); }, k = String(gr.k || "").toLowerCase();
      (gr.rows || []).forEach(function (r) {
        if (r.dnp != null || !r.s) return;
        var val = function (c) { var i = ix(c); return i < 0 ? 0 : Number(r.s[i]) || 0; };
        if (sp === "bball") { var pts = val("PTS"), rb = val("REB"), as = val("AST"); if (pts) take(pts + 0.4 * (rb + as), r.n, [pts + " pts"].concat(rb || as ? [rb >= as ? rb + " reb" : as + " ast"] : [])); }
        else if (sp === "football" && /^(passing|rushing|receiving)$/.test(k)) { var y = val("YDS"), td = val("TD"); if (y > 0) take(y * (k === "passing" ? 0.5 : 1) + td * 25, r.n, [y + (k === "passing" ? " pass" : k === "rushing" ? " rush" : " rec") + " yds"].concat(td ? [td + " TD"] : [])); }
        else if (sp === "hockey" && !/goal/.test(k)) { var gl = val("G"), a = val("A"); if (gl + a) take(gl * 2 + a, r.n, (gl ? [gl + " G"] : []).concat(a ? [a + " A"] : [])); }
      });
    }); });
    return best;
  }
  function agShortLd(g, sp) {
    var v = scoreRaw(g.id), ld = ((v && v.ld) || []).filter(function (L) { return (L.full || L.n) && !/own goal/i.test(L.full || L.n); }); if (!ld.length) return null;
    var by = function (rx) { return ld.filter(function (L) { return rx.test(L.c); }).sort(function (a, b) { return (b.v || 0) - (a.v || 0); })[0]; };
    var num = function (d, rx) { var m = rx.exec(String(d || "")); return m ? Number(m[1]) : 0; };
    if (sp === "bball") {
      var pt = by(/^points$/), n = pt ? pt.v || Number(pt.d) || 0 : 0; if (!n) return null;
      var bits = [n + " pts"], rt = ld.filter(function (L) { return L.c === "rating" && (L.full || L.n) === (pt.full || pt.n); })[0];  // ESPN's "rating" leader carries a line ("34 PTS, 8 AST, 5 REB")
      if (rt) { var rb = num(rt.d, /(\d+)\s*REB/i), as = num(rt.d, /(\d+)\s*AST/i); if (rb || as) bits.push(rb >= as ? rb + " reb" : as + " ast"); }
      return { n: agShortName(pt), bits: bits };
    }
    if (sp === "football") {
      var c = ld.filter(function (L) { return /^(passing|rushing|receiving)Yards$/.test(L.c); }).map(function (L) { var y = num(L.d, /(\d+) YDS/) || L.v || 0, td = num(L.d, /(\d+) TD/); return { L: L, y: y, td: td, w: y * (L.c === "passingYards" ? 0.5 : 1) + td * 25 }; }).sort(function (a, b) { return b.w - a.w; })[0];
      return c && c.y ? { n: agShortName(c.L), bits: [c.y + (c.L.c === "passingYards" ? " pass" : c.L.c === "rushingYards" ? " rush" : " rec") + " yds"].concat(c.td ? [c.td + " TD"] : []) } : null;
    }
    if (sp === "hockey" || sp === "soccer") { var gl = by(/^goals$/), k = gl ? Number(gl.v || gl.d) || 0 : 0; return k ? { n: agShortName(gl), bits: [k > 1 ? k + " goals" : "1 goal"] } : null; }
    return null;
  }
  function agShort(g, row) {
    if (!state.showScores || g.custom) return null;
    var sp = BX_SPORT[g.league], x = null; if (!sp) return null;
    try { x = agShortBox(g, sp) || agShortLd(g, sp); } catch (e) {}
    if (x && x.n && x.bits.length) agsPut(g.id, String(x.n).trim().replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, "").split(/\s+/).slice(-1)[0], x.bits.join(", "));  // last name only
    var c = AGS[g.id];
    // nothing to go on yet: in two columns, read this game's box score once its card has been on screen a moment
    // (the same free ESPN read the full card's closing line uses), then draw the line
    if (!c && agTwo() && row && sp !== "soccer" && !boxFor(g) && !agsTried[g.id]) agSeen(row, function () { agsTried[g.id] = 1; bxNeed(g);  // once per game: never a loop of redraws
      clearTimeout(agsT); agsT = setTimeout(function () { agRedraw(); }, 2500); });
    if (!c) return null;
    // 3.151.1 (DJ: "trying to fit too much ... one liner ... optimized for the small matchup card"): the line is the small
    // card's whole bottom row. No "yds" ("126 rush, 2 TD"), and the second number only shows when the card has room for it.
    // The F at its end stands in for the Final row, which the small card no longer has ("F/OT" after overtime)
    var bits = String(c.t).replace(/ yds/g, "").split(", ");
    var p = el("p", "ag2s"), tx = el("span", "ag2t"), a = el("span", "ag2a"); a.appendChild(el("b", null, c.n)); a.appendChild(document.createTextNode(" " + bits[0])); tx.appendChild(a);
    if (bits[1]) tx.appendChild(el("span", "ag2b", ", " + bits[1]));  // the second number shows only when the card has room for it (CSS: it wraps out of sight)
    p.appendChild(tx);
    var v = scoreRaw(g.id), d = v && v.detail && /OT|SO|\//.test(v.detail) ? String(v.detail).replace(/^Final/i, "F") : "F";
    p.appendChild(el("i", "ag2f", d));
    return p;
  }
  // two columns of small cards (3.132.0), remembered on this phone
  var AG_TWO = null;
  var agTwoWas = false;
  function agTwo() { if (AG_TWO == null) { try { AG_TWO = localStorage.getItem("slate-ag-two") === "1"; } catch (e) { AG_TWO = false; } } return AG_TWO; }
  function agSetTwo(v) { AG_TWO = !!v; try { localStorage.setItem("slate-ag-two", v ? "1" : "0"); } catch (e) {} }
  function renderGames() {
    var body = $("games-body"); body.textContent = "";
    if (agIO) agIO.disconnect();
    $("search").hidden = !state.showSearch && !state.q;
    // 3.223.0: no league tabs any more (every league is on one page, each with its own filters). Anything that asks for
    // a league (a link, an old setting) opens that league's section on the page instead.
    if (state.league !== "all") { if (LEAGUES[state.league]) COLLAPSED[LEAGUES[state.league].name] = 0; state.league = "all"; state.conf = "all"; state.leagueAuto = false; }
    // 3.174.0 (DJ): the Standings button flips All games to the standings (132-standings.js)
    if (sdgShowing()) { sdgGames(body); return; }
    // a golf or F1 tab (3.116.0): that sport's events only
    if (EV_SPORTS[state.league]) { if (!evGamesSections(body, state.league)) body.appendChild(el("div", "notice", "No " + EV_SPORTS[state.league].name.toLowerCase() + " on this day. Pick another day above.")); return; }
    if (!games().length && state.league === "all" && evList(state.date).length) { evGamesSections(body); return; }
    if (!games().length) { var lo0 = el("div", "lo-row gm-live"); lo0.appendChild(sdgBtn()); body.appendChild(lo0); if (isDuo) body.appendChild(el("div", "notice", noticeText() || "No games found for this day.")); else emptyDay(body); return; }
    var list = gamesFiltered();
    // 3.223.0 (DJ, Dec 11: "make it obvious these are games on today ... easy way to filter for each sport/league"; he
    // picked concept A): the All / Best / National TV words and the Live button became one slim row of words for the
    // whole day: All, Live, Final (Next dropped in 3.223.2), with counts (small words, not pills: DJ "too big and taking up too much space").
    // The 2 columns button sits at its right end. Standings moved into each league's own filter row.
    var two = agTwo(); body.classList.toggle("ag2", two);
    var isToday = state.date === todayInHome();
    var stOf = function (g) { var k = status(g).kind; return k === "live" ? "live" : k === "over" ? "final" : "next"; };
    var cnt = { all: list.length, live: 0, next: 0, final: 0 }; list.forEach(function (g) { cnt[stOf(g)]++; });
    var st = state.agSt || "all"; if (st !== "all" && !cnt[st]) st = "all"; state.agSt = st; state.gamesLive = st === "live";
    var top = el("div", "ag-top"), words = el("div", "substrip ag-st");
    // 3.223.2 (DJ didn't follow "Next" and picked removing it): All, Live, Final; the row shows when one of those cuts the day
    if (st === "next") st = state.agSt = "all";
    var useful = ["live", "final"].some(function (k) { return cnt[k] && cnt[k] < cnt.all; });
    if (useful) [["all", "All"], ["live", "Live"], ["final", "Completed"]].forEach(function (o) {
      if (!cnt[o[0]] && o[0] !== "all") return;
      var b = el("button", "cf-tab" + (o[0] === "live" ? " ag-st-live" : "")); b.type = "button";
      if (o[0] === "live") b.appendChild(el("i", "ag-dot"));
      b.appendChild(document.createTextNode(o[1])); b.appendChild(el("b", null, String(cnt[o[0]])));
      b.setAttribute("aria-pressed", st === o[0] ? "true" : "false");
      b.setAttribute("aria-label", o[0] === "all" ? "Every game, " + cnt.all : o[1] + ", " + cnt[o[0]] + (cnt[o[0]] === 1 ? " game" : " games"));
      b.addEventListener("click", function () { state.agSt = o[0]; state.gamesLive = o[0] === "live"; window.scrollTo(0, 0); keepScroll(renderGames); });
      words.appendChild(b);
    });
    top.appendChild(words);
    var tb = el("button", "lo-btn ag2-btn" + (two ? " on" : "")); tb.type = "button";
    tb.setAttribute("aria-pressed", two ? "true" : "false"); tb.setAttribute("aria-label", "Show games in two columns");
    tb.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="1.5" y="2" width="5.5" height="5" rx="1"/><rect x="9" y="2" width="5.5" height="5" rx="1"/><rect x="1.5" y="9" width="5.5" height="5" rx="1"/><rect x="9" y="9" width="5.5" height="5" rx="1"/></svg>';
    tb.addEventListener("click", function () { agSetTwo(!agTwo()); keepScroll(renderGames); });
    if (list.length) top.appendChild(tb);
    body.appendChild(top);
    if (st !== "all") list = list.filter(function (g) { return stOf(g) === st; });
    void isToday;
    if (!list.length) {
      var lgName = LEAGUES[state.league] ? LEAGUES[state.league].name : "";
      var none = lgName && !state.q && !games().some(function (g) { return g.league === state.league; });
      var dw = dayLabel(state.date), when = /^(today|yesterday|tomorrow)$/.test(dw) ? dw : dw ? "on " + dw : "on " + fmtDate(state.date, { month: "short", day: "numeric" });
      body.appendChild(el("div", "notice", none ? "No " + lgName + " games " + when + ". Pick another day above." : "No games match."));
      return;
    }
    // 3.101.2 (DJ): no "My teams" section on the tabs; favorites live on their own tab and the star on each card
    var groups = {}; list.forEach(function (g) { (groups[g.league] = groups[g.league] || []).push(g); });
    // sections follow your All games tab order (else the app's usual order)
    var tabOrd = (state.gamesOrder || []).length ? state.gamesOrder.concat(ORDER) : ORDER;
    var order = tabOrd.filter(function (k, i) { return groups[k] && tabOrd.indexOf(k) === i; });
    Object.keys(groups).forEach(function (k) { if (order.indexOf(k) === -1) order.push(k); });
    order.forEach(function (k) { section(body, info(groups[k][0]).name, groups[k]); });
    if (state.league === "all" && (state.conf || "all") === "all" && st === "all") evGamesSections(body);  // golf and F1 under the leagues
    // 3.223.0: the league tabs (and their Edit button) are gone, so the order of the leagues is changed from here
    var ed = el("button", "ag-edit", "Change the order of leagues"); ed.type = "button";
    ed.addEventListener("click", function () { openSub("tabs"); }); body.appendChild(ed);
  }
  // league sections open and close (remembered on this phone); a single-league view is always open
  // which page of games is showing (3.97.0); starts over for a new day, tab, filter, Live or search
  var AG_PAGE = 16, AG_LIVE = 10, AG_PG = { key: "", starts: [0] };
  function agPageKey() { return [state.date, state.league, state.agSt || "all", JSON.stringify(AG_LF), state.q || "", typeof state.gamesFilter === "string" ? state.gamesFilter : ""].join("|"); }
  var COLLAPSED = (function () { try { return JSON.parse(localStorage.getItem("slate-collapsed") || "{}") || {}; } catch (e) { return {}; } })();
  // 3.197.3 (DJ): every league on ALL is folded each time the app opens. A league you open stays open only until then
  // (0 = "opened by hand", the only way a league section is open on ALL; On TV and Box Office use their own keys and only store 1)
  Object.keys(COLLAPSED).forEach(function (k) { if (!COLLAPSED[k] && !/^(rk|tv):/.test(k)) delete COLLAPSED[k]; });
  // ---- 3.223.0 (DJ, Dec 11: "I want it obvious that these are games on today"): the page is named for its day ----
  // "Today", "Tomorrow", "Yesterday", the weekday within a week, else the date; the line under it says the date and how many
  // games are live (red), or how many there are when none is
  function agDayTitle() {
    var dl = dayLabel(state.date);
    if (/^(today|yesterday|tomorrow)$/.test(dl)) return dl.charAt(0).toUpperCase() + dl.slice(1);
    var away = Math.round((new Date(state.date + "T12:00:00") - new Date(todayInHome() + "T12:00:00")) / 86400000);
    return Math.abs(away) < 7 ? fmtDate(state.date, { weekday: "long" }) : fmtDate(state.date, { month: "short", day: "numeric" });
  }
  function agDaySub(sub) {
    var gs = visibleGames(), lv = gs.filter(function (g) { return status(g).kind === "live"; }).length;
    sub.textContent = fmtDate(state.date, { weekday: "short" }) + ", " + fmtDate(state.date, { month: "short", day: "numeric" });
    if (lv) { sub.appendChild(document.createTextNode(" · ")); var l = el("span", "ag-sub-lv"); l.appendChild(el("i")); l.appendChild(document.createTextNode(lv + " live")); sub.appendChild(l); }
    else if (gs.length) sub.appendChild(document.createTextNode(" · " + gs.length + (gs.length === 1 ? " game" : " games")));  // the count is on "All" too, so it only shows when nothing is live (the line has to fit beside the buttons)
  }
  // ---- 3.223.0 (DJ, Dec 11, concept A): each league's own filters, inside its section ----
  // The filters a league's games can be cut by, as small words over its games: All, then the slate-rule tests that
  // match at least one game today (Any ranked team, Top-10 team, Power conference…), National TV, the college
  // conferences playing, and Standings at the end. The pick is kept per league on this phone ("slate-ag-lf").
  var AG_LF = (function () { try { return JSON.parse(localStorage.getItem("slate-ag-lf") || "{}") || {}; } catch (e) { return {}; } })();
  function agLfSet(lg, id) { if (id === "all") delete AG_LF[lg]; else AG_LF[lg] = id; try { localStorage.setItem("slate-ag-lf", JSON.stringify(AG_LF)); } catch (e) {} }
  function agLfHit(g, id) {
    if (id === "nat") return !!natFor(g);
    if (String(id).indexOf("r:") === 0) return subHit(g, id);
    if (String(id).indexOf("c:") === 0) { var c = id.slice(2); return confOf(g, "away") === c || confOf(g, "home") === c; }
    return true;
  }
  function agLfOpts(lg, gs) {
    var o = [], seen = {}, add = function (id, label) {
      if (seen[label]) return; var n = gs.filter(function (g) { return agLfHit(g, id); }).length;
      if (n && n < gs.length) { seen[label] = 1; o.push([id, label, n]); }
    };
    subOpts(lg, gs).forEach(function (x) { if (x[0] !== "all") add(x[0], x[1]); });
    add("nat", "National TV");
    if (LEAGUES[lg] && LEAGUES[lg].college) {
      var cc = {}; gs.forEach(function (g) { [confOf(g, "away"), confOf(g, "home")].forEach(function (c) { if (c) cc[c] = (cc[c] || 0) + 1; }); });
      Object.keys(cc).sort(function (a, b) { return cc[b] - cc[a] || a.localeCompare(b); }).forEach(function (c) { add("c:" + c, c); });
    }
    return o;
  }
  // the league's day in one line: "● 11 live · next 8:30 PM · 2 final" (every game of the league that day, not only
  // the ones a filter shows)
  function agLgLine(lg) {
    var gs = visibleGames().filter(function (g) { return g.league === lg; }), lv = 0, fin = 0, nx = null;
    gs.forEach(function (g) { var k = status(g).kind; if (k === "live") lv++; else if (k === "over") fin++; else if (!nx || new Date(g.start) < new Date(nx.start)) nx = g; });
    var p = el("p", "sec-s");
    // 3.223.1 (DJ: 'Under each dropdown say "games starting at" and the time of the first game'): before anything starts
    // "Starting at 6:00 PM" (every league, 3.223.4). DJ: "I like the current live but remove when the next
    // game starts": with games on it's only the red "● 2 live"; between games "Next game at 7:00 PM · 2 final"
    if (lv) { var l = el("span", "sec-lv"); l.appendChild(el("i")); l.appendChild(document.createTextNode(lv + " live")); p.appendChild(l); return p; }
    var bits = [];
    if (nx) bits.push(fin ? "Next game at " + timeText(nx.start) : "Starting at " + timeText(nx.start)  /* 3.223.4 (DJ: "Why does nhl say games and the others don't?"): the same words for every league; the count is on the right */);
    // 3.226.6 (DJ: "Instead of final, say all games completed today or something like that")
    if (fin) bits.push(fin === gs.length ? "All games completed" /* every league the same, even one game (DJ) */ + (state.date === todayInHome() ? " today" : "") : fin + " completed");  // DJ: "Completed", not "final"
    bits.forEach(function (t) { if (p.childNodes.length) p.appendChild(document.createTextNode(" · ")); p.appendChild(document.createTextNode(t)); });
    return p;
  }
  // the league's logo from ESPN beside its name; a logo that doesn't load just goes away
  var AG_LOGO = { nfl: "teamlogos/leagues/500/nfl", nba: "teamlogos/leagues/500/nba", nhl: "teamlogos/leagues/500/nhl", mlb: "teamlogos/leagues/500/mlb",
    wnba: "teamlogos/leagues/500/wnba", mls: "teamlogos/leagues/500/mls", ncaaf: "espn/misc_logos/500/ncaa", ncaam: "espn/misc_logos/500/ncaa", ncaaw: "espn/misc_logos/500/ncaa",
    epl: "leaguelogos/soccer/500/23", ucl: "leaguelogos/soccer/500/2", uel: "leaguelogos/soccer/500/2310", facup: "leaguelogos/soccer/500/40",
    laliga: "leaguelogos/soccer/500/15", seriea: "leaguelogos/soccer/500/12", bundesliga: "leaguelogos/soccer/500/10", ligue1: "leaguelogos/soccer/500/9" };
  function agLogo(lg) {
    var w = el("span", "sec-logo"); if (!AG_LOGO[lg]) return w;
    var im = document.createElement("img"); im.alt = ""; im.decoding = "async"; im.loading = "lazy";
    im.addEventListener("error", function () { im.remove(); });
    im.src = "https://a.espncdn.com/combiner/i?img=/i/" + AG_LOGO[lg] + ".png&w=64&h=64"; w.appendChild(im); return w;
  }
  function section(body, title, list) {
    var many = state.league === "all" || state.league === "live" || (state.league !== "fav" && title === "My teams");
    var lg = list[0] && list[0].league, stAll = (state.agSt || "all") === "all";
    // 3.100.1 (DJ): on the ALL tab every league starts folded; a section you open or fold stays that way on this phone.
    // 3.223.3 (DJ: "I don't like that live filter in all games expands all leagues"): Live and Final keep the leagues
    // folded too; only leagues with such games show, each with its count, and you open the ones you want
    var dflt = state.league === "all" && title !== "My teams" ? 1 : 0, ck = title; void stAll;
    var shut = many && !!(ck in COLLAPSED ? COLLAPSED[ck] : dflt);
    // this league's own filter (3.223.0)
    var opts = lg ? agLfOpts(lg, list) : [], lf = AG_LF[lg] || "all";
    if (lf !== "all" && !opts.some(function (o) { return o[0] === lf; })) lf = "all";
    var shown = lf === "all" ? list : list.filter(function (g) { return agLfHit(g, lf); });
    var sec = el(many ? "button" : "div", "sec ag-sec" + (many ? " sec-tg" : "") + (shut ? " shut" : ""));
    if (many) { sec.type = "button"; sec.setAttribute("aria-expanded", shut ? "false" : "true"); }
    sec.appendChild(agLogo(lg));
    var tt = el("span", "sec-t"); tt.appendChild(el("h2", null, title));
    // 3.229.1 (DJ picked "Red live dot by the name"): a small red dot after the name while any of its games is on
    if (lg && visibleGames().some(function (g) { return g.league === lg && status(g).kind === "live"; })) { var dt = el("i", "ag-lgdot"); dt.setAttribute("aria-label", "Live now"); tt.appendChild(dt); }
    sec.appendChild(tt);  // 3.227.1 (DJ: "I don't want any text beneath the league name"): one line; agLgLine kept, unused
    var cn = el("span", "count");
    if (shown.length !== list.length) { cn.appendChild(el("em", null, String(shown.length))); cn.appendChild(document.createTextNode(" of " + list.length)); }
    else cn.textContent = list.length + (list.length === 1 ? " game" : " games");
    sec.appendChild(cn);
    if (many) sec.appendChild(icon("more"));
    body.appendChild(sec);
    var box = el("div", "glist"), extra = [];
    if (!shut && (opts.length || (typeof SDG_LGS !== "undefined" && SDG_LGS.indexOf(lg) !== -1))) {
      var fr = el("div", "substrip ag-lf");
      if (opts.length) [["all", "All", list.length]].concat(opts).forEach(function (o) {
        var b = el("button", "cf-tab", o[1]); b.type = "button"; b.appendChild(el("b", null, String(o[2])));
        b.setAttribute("aria-pressed", lf === o[0] ? "true" : "false"); b.setAttribute("aria-label", title + ": " + o[1] + ", " + o[2] + (o[2] === 1 ? " game" : " games"));
        b.addEventListener("click", function () { agLfSet(lg, o[0]); keepScroll(renderGames); });
        fr.appendChild(b);
      });
      if (typeof SDG_LGS !== "undefined" && SDG_LGS.indexOf(lg) !== -1) {
        var sb = el("button", "cf-tab ag-sdg", "Standings"); sb.type = "button"; sb.setAttribute("aria-label", title + " standings");
        sb.addEventListener("click", function () { state.agStand = true; SDG.lg = lg; SDG.agLg = state.league; window.scrollTo(0, 0); keepScroll(renderGames); });
        fr.appendChild(sb);
      }
      body.appendChild(fr); extra.push(fr);
    }
    // 3.97.0 (DJ: "not more than 10 live games ... can't be any more than about 15 or 20"): every game of an open section
    // is queued here (live first, then your slate's, then the rest in the usual order); renderGames then puts at most
    // AG_PAGE cards on the page, and at most AG_LIVE live ones, with Next and Previous to move through the rest
    // 3.100.3 (DJ): finished games always last. 3.121.14 (DJ): your teams' and slate games are no longer pulled to the top; the star shows them
    var rank = function (g) { var k = status(g).kind; return k === "live" ? 0 : k === "over" ? 2 : 1; };
    var order = shown.map(function (g, i) { return { g: g, i: i }; }).sort(function (a, b) { return rank(a.g) - rank(b.g) || a.i - b.i; });
    if (!shut) order.forEach(function (x) { agQ.push({ box: box, sec: sec, g: x.g, mine: title === "My teams", live: status(x.g).kind === "live" }); });
    body.appendChild(box);
    // the rest of the league, one tap away
    if (!shut && shown.length < list.length) {
      var mr = el("div", "ag-more"), left = list.length - shown.length;
      mr.appendChild(el("span", null, shown.length ? left + " more " + (left === 1 ? "game" : "games") : "None of the " + list.length + " games right now"));
      var sa = el("button", "ag-all", "Show all " + list.length); sa.type = "button";
      sa.addEventListener("click", function () { agLfSet(lg, "all"); keepScroll(renderGames); });
      mr.appendChild(sa); body.appendChild(mr); extra.push(mr);
    }
    box._agExtra = extra;
    if (many) sec.addEventListener("click", function () {
      COLLAPSED[ck] = shut ? 0 : 1;
      try { localStorage.setItem("slate-collapsed", JSON.stringify(COLLAPSED)); } catch (e) {}
      keepScroll(renderGames);
    });
  }

  // smooth open and close for anything that drops down (respects Reduce Motion)
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function slideOpen(node) {
    if (REDUCED || !node) return;
    var h = node.scrollHeight; node.style.overflow = "hidden"; node.style.height = "0px"; node.style.opacity = "0";
    node.getBoundingClientRect();
    node.style.transition = "height .24s cubic-bezier(.2,.8,.2,1), opacity .2s ease"; node.style.height = h + "px"; node.style.opacity = "1";
    setTimeout(function () { node.style.height = ""; node.style.overflow = ""; node.style.transition = ""; node.style.opacity = ""; }, 260);
  }
  function slideClose(node, done) {
    if (REDUCED || !node) { done(); return; }
    node.style.overflow = "hidden"; node.style.height = node.scrollHeight + "px"; node.getBoundingClientRect();
    node.style.transition = "height .2s cubic-bezier(.4,0,.2,1), opacity .15s ease"; node.style.height = "0px"; node.style.opacity = "0";
    setTimeout(done, 210);
  }
  function liveOnly() { if (state.liveOnly == null) { try { state.liveOnly = localStorage.getItem("slate-live-only") === "1"; } catch (e) { state.liveOnly = false; } } return !!state.liveOnly; }
  function setLiveOnly(v) { state.liveOnly = !!v; try { localStorage.setItem("slate-live-only", v ? "1" : "0"); } catch (e) {} }
  // the slate's games under time headings (the default view, and inside each league in the league view)
  // the slate opens at the top of the page; each time slot folds shut with a tap on its time, remembered for that day
  try { history.scrollRestoration = "manual"; } catch (e) {}
  var lastTouch = 0;
  ["touchstart", "wheel", "keydown"].forEach(function (ev) { window.addEventListener(ev, function () { lastTouch = Date.now(); }, { passive: true, capture: true }); });
  // ---- team names never cut short (3.68.7) ----
  // In a narrow card (the open Duo's right pane) a name like "Chargers" was cut to "Char…". After each draw, a card whose name doesn't fit
  // drops both teams' records first, and if a name still doesn't fit, both rows show the team's abbreviation instead (the record stays hidden).
  function agFitNames(only) {
    var box = $("games-body"); if (!box || !box.offsetParent) return;
    // 3.95.1 (speed): every card is reset first, then all are measured, then changed, so the phone lays the page out
    // three times in all instead of two or three times per card (143 cards froze taps for a moment)
    var cards = Array.prototype.map.call(only || box.querySelectorAll(".g.panel"), function (p) {
      var rows = Array.prototype.slice.call(p.querySelectorAll(".tm"));
      return { rows: rows, nms: rows.map(function (r) { return r.querySelector(".nm"); }).filter(Boolean), recs: rows.map(function (r) { return r.querySelector(".rec"); }).filter(Boolean) };
    }).filter(function (c) { return c.rows.length; });
    var cut = function (c) { return c.nms.some(function (n) { return n.clientWidth && n.scrollWidth > n.clientWidth; }); };  // 3.80.1: even a 1px clip shows the ellipsis
    var tps = function (c) { return c.recs.map(function (rc) { return rc.querySelector(".tp"); }).filter(Boolean); };
    cards.forEach(function (c) { c.recs.forEach(function (rc) { rc.style.display = ""; }); tps(c).forEach(function (t) { t.style.display = ""; }); c.nms.forEach(function (n) { if (n.dataset.full) { n.textContent = n.dataset.full; delete n.dataset.full; } }); });
    // 3.121.11: a soccer card that's too tight drops the table place first, then the records
    var tight = cards.filter(cut), tpd = tight.filter(function (c) { return tps(c).length; });
    tpd.forEach(function (c) { tps(c).forEach(function (t) { t.style.display = "none"; }); });
    if (tpd.length) tight = tight.filter(cut);
    tight.forEach(function (c) { c.recs.forEach(function (rc) { rc.style.display = "none"; }); });
    var still = tight.filter(cut);
    still.forEach(function (c) {
      c.rows.forEach(function (r) {
        var n = r.querySelector(".nm"), b = r.querySelector(".badge"), t = b && Array.prototype.filter.call(b.childNodes, function (x) { return x.nodeType === 3 && x.nodeValue.trim(); })[0];
        if (n && t) { n.dataset.full = n.textContent; n.textContent = t.nodeValue.trim(); n.setAttribute("title", n.dataset.full); }
      });
    });
  }
  var renderGames0 = renderGames;
  // 3.95.2 (speed, DJ: All games still froze): the cards are drawn in small batches. The ones on screen (and down to
  // where you've scrolled) come first, then the rest about 12 at a time with gaps between, so a tap or a swipe is
  // never stuck behind 143 cards. A card that looks exactly the same as before is kept as it is instead of being
  // replaced, so a score update only lays out the cards that changed. The right column only widens between full
  // redraws (a new day, league or filter starts it over).
  var agQ = [], agGen = 0, agOld = {}, agBatchT = null;
  function agDraw(n) {
    var made = [];
    while (agQ.length && n-- > 0) {
      var j = agQ.shift(), row = gameRow(j.g, "games", { league: j.mine }), id = j.g.id + (j.mine ? ":mine" : "");
      if (status(j.g).kind === "over" && !row.querySelector(".tray")) { try { var sl = agShort(j.g, row); if (sl) row.appendChild(sl); } catch (e) {} }  // shown only in two columns (CSS)
      var html = row.outerHTML;
      var old = agOld[id];
      if (old && old._agHtml === html && !row.querySelector(".tray") && !old.querySelector(".tray")) {
        if (agFn.has(row)) { agFn.set(old, agFn.get(row)); agFn.delete(row); if (agIO) agIO.observe(old); }
        if (agIO) agIO.unobserve(row);
        row = old;
      } else { row._agHtml = html; row.dataset.gid = id; made.push(row); }
      delete agOld[id];
      j.box.appendChild(row);
    }
    return made;
  }
  // keep only this page's games: at most AG_PAGE cards and AG_LIVE live ones; sections with none on this page are left
  // out (folded ones stay); Next and Previous at the bottom
  function agWindow(body) {
    var k = agPageKey(); if (k !== AG_PG.key) AG_PG = { key: k, starts: [0] };
    var all = agQ, start = AG_PG.starts[AG_PG.starts.length - 1];
    if (start >= all.length) { AG_PG.starts = [0]; start = 0; }
    var pick = [], live = 0, i = start;
    for (; i < all.length && pick.length < AG_PAGE; i++) { if (all[i].live) { if (live >= AG_LIVE) break; live++; } pick.push(all[i]); }
    var end = i;
    agQ = pick;
    var keep = new Set(pick.map(function (j) { return j.box; }));
    all.forEach(function (j) { if (!keep.has(j.box)) { if (j.box.parentNode) j.box.parentNode.removeChild(j.box); if (j.sec.parentNode) j.sec.parentNode.removeChild(j.sec); (j.box._agExtra || []).forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); }); } });
    if (start > 0 || end < all.length) {
      var row = el("div", "ag-pager"); row.style.cssText = "display:flex;gap:12px;justify-content:space-between;margin:12px 0 96px";  // clear of the date and menu buttons at the bottom
      if (start > 0) {
        var pv = el("button", "outline", "‹ Previous"); pv.style.padding = "0 16px"; pv.type = "button";
        pv.addEventListener("click", function () { AG_PG.starts.pop(); window.scrollTo(0, 0); renderGames(); });
        row.appendChild(pv);
      } else row.appendChild(el("span"));
      if (end < all.length) {
        var left = all.length - end;
        var nx = el("button", "outline", "Next games (" + left + " more) ›"); nx.style.cssText = "padding:0 16px;color:var(--accent)"; nx.type = "button";
        nx.addEventListener("click", function () { AG_PG.starts.push(end); window.scrollTo(0, 0); renderGames(); });
        row.appendChild(nx);
      }
      body.appendChild(row);
    }
  }
  function agWiden(rows) {  // measure only these cards' right column; widen the page's column if one needs more
    if (agTwo()) return false;
    var box = $("games-body"), sides = rows.map(function (r) { return r.querySelector(".g-side"); }).filter(function (x) { return x && x.parentNode.classList.contains("g"); });
    if (!sides.length || !box.offsetParent) return false;
    var cur = parseFloat(box.style.getPropertyValue("--side-w")) || 0;
    sides.forEach(function (x) { x.style.width = "auto"; });
    var max = 0; sides.forEach(function (x) { var w = x.getBoundingClientRect().width; Array.prototype.forEach.call(x.querySelectorAll(".net, .s-cd, .s-live, .s-final"), function (n) { w = Math.max(w, n.scrollWidth + 18); }); max = Math.max(max, w); });
    sides.forEach(function (x) { x.style.width = ""; });
    var v = max ? Math.ceil(Math.min(max, Math.max(108, box.clientWidth * 0.32))) : 0;
    if (v > cur) { box.style.setProperty("--side-w", v + "px"); return true; }
    return false;
  }
  // 3.96.0: never redraw under a finger. A redraw replaces the Live button, the headers and changed cards; if that
  // happens between touching one and letting go, the tap is lost (DJ: "can't select games or hit the live button").
  // A redraw asked for while a finger is down waits until it lifts.
  var agDown = false, agPending = false, agUpAt = 0, agHoldT = null;
  // 3.96.3 (DJ's phone log: five taps on Live, none went through, while All games redrew about 2.5 times a second):
  // iPhone drops a tap when the page changes under it, also just after the finger lifts, before the tap is delivered.
  // So nothing on All games changes from the moment a finger touches until 0.4s after it lifts; then it catches up.
  // 3.121.13 (DJ: "swiping pages has a slight delay"): the 0.4s after lifting is only for taps. A lift that ends a page
  // swipe (agSwipeAt, set in 280-ios-bridge.js) can't drop a tap, so the next page draws right away instead of 0.4s later.
  var agSwipeAt = 0;
  function agBusy() { return agDown || (Date.now() - agUpAt < 400 && Math.abs(agUpAt - agSwipeAt) > 150); }
  function agAfter(fn) { clearTimeout(agHoldT); agHoldT = setTimeout(function () { if (agBusy()) agAfter(fn); else fn(); }, Math.max(30, 420 - (Date.now() - agUpAt))); }
  ["pointerdown", "touchstart"].forEach(function (t) { window.addEventListener(t, function () { agDown = true; }, { capture: true, passive: true }); });
  ["pointerup", "pointercancel", "touchend", "touchcancel"].forEach(function (t) { window.addEventListener(t, function () {
    agDown = false; agUpAt = Date.now();
    if (agPending) agAfter(function () { if (!agPending) return; agPending = false; if ($("games-body") && $("games-body").offsetParent) keepScroll(renderGames); });
  }, { capture: true, passive: true }); });
  var agTapping = false;  // a redraw the tap itself asked for (the Live button, Show more, a header) runs at once
  window.addEventListener("click", function () { agTapping = true; setTimeout(function () { agTapping = false; }, 0); }, true);
  renderGames = function () {
    if (!agTapping && agBusy() && $("games-body") && $("games-body").childNodes.length) { agPending = true; if (!agDown) agAfter(function () { if (!agPending) return; agPending = false; if ($("games-body") && $("games-body").offsetParent) keepScroll(renderGames); }); return; }
    agPending = false; if (window.slateDiagRender) window.slateDiagRender(new Error().stack);
    var body = $("games-body"), gen = ++agGen; clearTimeout(agBatchT);
    agOld = {}; if (body) Array.prototype.forEach.call(body.querySelectorAll(".g.panel[data-gid]"), function (r) { agOld[r.dataset.gid] = r; });
    var had = Object.keys(agOld).length;
    agQ = [];
    renderGames0.apply(this, arguments);
    agWindow(body);
    var y = window.scrollY || 0, made = agDraw(Math.max(16, Math.ceil((y + 2 * (window.innerHeight || 800)) / 90)));
    var kept = body ? body.querySelectorAll(".g.panel").length - made.length : 0;
    try {
      // 3.134.3: in two columns the time and channel sit in their own row, so there is no right column to size (measuring
      // it there left the one-column cards with a column that was too wide after switching back)
      var two = agTwo(), flip = two !== agTwoWas; agTwoWas = two;
      if (two) { body.style.removeProperty("--side-w"); agFitNames(); }
      else if (!had || !kept || flip) { alignSides(body); agFitNames(); }  // a fresh page: size the column from what's drawn
      else if (agWiden(made)) agFitNames(); else agFitNames(made);
    } catch (e) {}
    var more = function () {
      if (gen !== agGen) return;
      if (agBusy()) { agBatchT = setTimeout(more, 150); return; }  // not while a finger is on the page
      var m = agDraw(12);
      try { if (agWiden(m)) agFitNames(); else agFitNames(m); } catch (e) {}
      if (agQ.length) agBatchT = setTimeout(more, 24);
    };
    if (agQ.length) agBatchT = setTimeout(more, 24);
    if (!had) agFitLater();  // the late re-fit is only for a fresh page (fonts and watch links settling)
  };
  // and once more after the page settles (3.80.1: the watch links and the fonts can widen the right column after the first fit)
  var agFitT2 = null;
  function agFitLater() { clearTimeout(agFitT2); agFitT2 = setTimeout(function () { try { agFitNames(); } catch (e) {} }, 120); }
  try { document.fonts && document.fonts.ready.then(agFitLater); } catch (e) {}
  var agFitT = null;
  window.addEventListener("resize", function () { clearTimeout(agFitT); agFitT = setTimeout(function () { try { agFitNames(); } catch (e) {} }, 300); });
