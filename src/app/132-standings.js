  // Standings and playoff picture (3.102.0): a tab on Teams, then on All games (3.174.0), and since 3.234.0 their own page
  // under the hammer (DJ, Dec 12, 2026; 135-standings-page.js draws the page, this file the tables). Every number is ESPN's own standings feed;
  // nothing is worked out here except the order (ESPN's seed or rank) and where the playoff line falls.
  var SDG = { cache: {}, lg: "", div: {}, conf: {} };
  var SDG_LGS = ["nfl", "nba", "nhl", "mlb", "ncaaf", "ncaam", "ncaaw", "epl", "mls", "wnba", "laliga", "seriea", "bundesliga", "ligue1"];
  // 3.232.2 (DJ, Dec 12): standings left All games. Links to them (team page, matchup) stay hidden until the new
  // standings and tournaments page is built; it turns this on.
  var SDG_HOME = true;  // 3.234.0: the Standings page exists (135-standings-page.js), so the links are back
  var SDG_DIV = { nfl: 1, nba: 1, nhl: 1, mlb: 1 };  // leagues with divisions inside each conference
  // how many teams per conference reach the playoffs (league rules, not a stat): [after seed, label]
  var SDG_LINES = { nfl: [[7, "Playoff line"]], nba: [[6, "Playoff line"], [10, "Play-in line"]], wnba: [[8, "Playoff line"]], nhl: [[8, "Playoff line"]], mlb: [[6, "Playoff line"]] };
  var SDG_CSS = "" +
    "" +
    ".sdg-grp { margin: 16px 0 0; }" +
    ".sdg-grp h3 { font-size: 15px; font-weight: 800; color: var(--head); margin: 0 0 6px; }" +
    ".sdg-row { display: grid; grid-template-columns: 22px minmax(0, 1fr) repeat(var(--sdg-n, 3), minmax(38px, auto)); gap: 8px; align-items: center; width: 100%; min-height: 44px; padding: 4px 8px; border: 0; border-radius: 8px; background: none; color: var(--head); font: inherit; font-size: 13px; font-variant-numeric: tabular-nums; text-align: left; }" +
    ".sdg-row + .sdg-row { border-top: 1px solid var(--hair); border-radius: 0; }" +
    ".sdg-row.on { background: color-mix(in srgb, var(--accent-fill) 16%, transparent); color: var(--ink); border-radius: 8px; border-top-color: transparent; }" +
    ".sdg-row.on + .sdg-row { border-top-color: transparent; }" +
    ".sdg-hd { min-height: 0; padding-top: 0; padding-bottom: 4px; color: var(--dim); font-size: 11px; font-weight: 700; }" +
    ".sdg-rk { color: var(--dim); font-weight: 700; }" +
    ".sdg-tm { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 15px; font-weight: 700; color: var(--ink); }" +
    ".sdg-tm .badge { flex: none; width: 28px; height: 28px; min-width: 0; }" +  // the usual 42px box left a gap and cut "Commanders" short on an iPhone
    ".sdg-tm .n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }" +
    ".sdg-nm { display: grid; min-width: 0; line-height: 1.2; } .sdg-cl { font-size: 11px; font-weight: 700; color: var(--dim); white-space: nowrap; }" +
    ".sdg-c { text-align: right; white-space: nowrap; }" +
    ".sdg-c.b { font-weight: 800; color: var(--ink); }" +
    ".sdg-line { display: flex; align-items: center; gap: 8px; margin: 2px 0; font-size: 11px; font-weight: 700; color: var(--dim); }" +
    ".sdg-line::before, .sdg-line::after { content: ''; flex: 1; border-top: 1px dashed var(--line); }" +
    ".sdg-conf { margin: 22px 0 0; font-size: 17px; font-weight: 900; color: var(--ink); }" +
    ".sdg-zone { margin: 8px 0 2px 8px; font-size: 11px; font-weight: 700; color: var(--dim); }" +
    ".tm-stl { display: block; text-align: left; padding: 4px 0; min-height: 28px; }" +
    ".sdg-src { margin: 16px 0 0; font-size: 12px; color: var(--dim); }" +
    // 3.235.1: the full soccer table (7 columns, like FotMob): tighter number columns, and the place's color bar on the left
    ".sdg-soc .sdg-row { grid-template-columns: 18px minmax(0, 1fr) 22px 18px 18px 18px 42px 30px 26px; gap: 5px; padding-left: 10px; }" +
    ".sdg-soc .sdg-c { min-width: 0; } .sdg-soc .sdg-tm { gap: 6px; font-size: 14px; } .sdg-soc .sdg-tm .badge, .sdg-soc .sdg-tm img { flex: none; }" +
    "@media (max-width: 420px) { .sdg-soc .sdg-row { grid-template-columns: 15px minmax(0, 1fr) 17px 15px 15px 15px 36px 26px 22px; gap: 4px; padding-left: 7px; padding-right: 4px; font-size: 12px; } .sdg-soc .sdg-tm { font-size: 13px; } .sdg-soc .sdg-tm .badge { width: 22px; height: 22px; min-width: 0; } .sdg-soc .sdg-tm .badge img { width: 22px; height: 22px; } }" +
    ".sdg-row.zb { box-shadow: inset 3px 0 0 var(--zc); }" +
    ".sdg-key { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 12px 0 0; font-size: 12px; color: var(--muted); }" +
    ".sdg-key span { display: inline-flex; align-items: center; gap: 6px; } .sdg-key i { width: 3px; height: 14px; border-radius: 2px; }";
  (function () { var st = document.createElement("style"); st.id = "sdg-css"; st.textContent = SDG_CSS; document.head.appendChild(st); })();

  function sdgUrl(lg, div) { return "https://site.api.espn.com/apis/v2/sports/" + bxBase(lg) + "/standings" + (div ? "?level=3" : ""); }
  function sdgLoad(lg, div) {
    var key = lg + (div ? "|d" : ""), c = SDG.cache[key];
    if (c && (c.data || c.busy) && Date.now() - c.at < plcFresh(lg)) return c;
    if (c && c.failed && Date.now() - c.at < 30000) return c;  // a failed read waits 30 seconds, so the redraw it causes doesn't ask again at once
    c = SDG.cache[key] = { at: Date.now(), busy: true, data: c ? c.data : null };
    fetch(sdgUrl(lg, div), plcFresh(lg) < 600000 ? { cache: "no-store" } : {}).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) {
      c.busy = false; c.at = Date.now(); if (d) c.data = sdgParse(d); else c.failed = !c.data;
      if (plcCheck()) liveRender();   // the places on the cards come from this table too
      sdgPageRedraw();
    });
    return c;
  }
  // 4.25.5 (DJ, Dec 31: "Use SEC for conference name instead of southeastern. Do that convention for all"): the one short name for
  // every conference, the same ones the games carry (CONF in scripts/slates.py). Takes ESPN's full or short name, and gives back
  // anything that isn't a conference (a pro division, a soccer league) as it was
  var CONF_SHORT = { "american": "AAC", "atlantic 10": "A-10", "a10": "A-10", "atlantic coast": "ACC", "atlantic sun": "ASUN", "am. east": "America East", "coastal athletic association": "CAA",
    "conference usa": "CUSA", "fbs independents": "Independents", "fcs independents": "Independents", "fbs indep.": "Independents", "fcs indep.": "Independents", "horizon league": "Horizon", "ivy league": "Ivy",
    "metro atlantic athletic": "MAAC", "metro": "MAAC", "mid-american": "MAC", "mid-eastern athletic": "MEAC", "missouri valley": "MVC", "missouri valley football": "MVFC", "mountain west": "MWC", "northeast": "NEC",
    "ohio valley": "OVC", "patriot league": "Patriot", "pioneer football league": "Pioneer", "southeastern": "SEC", "southern": "SoCon", "southwestern athletic": "SWAC", "summit league": "Summit",
    "united athletic": "UAC", "west coast": "WCC", "western athletic": "WAC", "american football": "AFC", "national football": "NFC", "american league": "AL", "national league": "NL", "eastern": "East", "western": "West" };
  function confShort(name) {
    var s = String(name || ""), n = s.replace(/ Conference$/, ""), m = /^(American|National) League (East|Central|West)$/.exec(s) || /^(.+?) - (East|West)$/.exec(s);
    if (m) return m[1] === "American" ? "AL " + m[2] : m[1] === "National" ? "NL " + m[2] : confShort(m[1]) + " " + m[2];
    return CONF_SHORT[n.toLowerCase()] || n;
  }
  // a team's place in words, from ESPN: "11th in Eastern Conference" reads "11th in East"
  function standShort(s) { return String(s || "").replace(/ in (.+)$/, function (_, c) { return " in " + confShort(c); }); }
  function sdgParse(d) {
    var groups = [];
    (function walk(n, up) {
      (n.children || []).forEach(function (c) { walk(c, n.name && n !== d ? n.name : ""); });
      var es = (n.standings || {}).entries; if (!es || !es.length) return;
      var rows = es.map(function (e) {
        var st = {}; (e.stats || []).forEach(function (x) { if (x && x.name && !(x.name in st)) st[x.name] = x.displayValue != null ? String(x.displayValue) : ""; });
        var t = e.team || {};
        return { id: String(t.id || ""), name: t.displayName || t.name || "", short: t.shortDisplayName || t.displayName || "", abbr: t.abbreviation || "", st: st, note: (e.note || {}).description || "", zc: (String((e.note || {}).color || "").match(/[0-9a-f]{6}/i) || [""])[0] };
      });
      var num = function (r, k) { var v = parseFloat(r.st[k]); return isFinite(v) && v > 0 ? v : null; };
      var key = rows.every(function (r) { return num(r, "rank") != null; }) ? "rank" : rows.every(function (r) { return num(r, "playoffSeed") != null; }) ? "playoffSeed" : "";
      if (key) rows.sort(function (a, b) { return num(a, key) - num(b, key); });
      var full = String(n.name || "").replace(/^\d{4}(-\d{2})? /, "");
      groups.push({ name: confShort(full), full: full, seeded: key === "playoffSeed", rows: rows });
    })(d, "");
    return groups;
  }
  // the NHL's playoff format (league rules, not a stat): per conference, each division's top 3 in ESPN's order, then every other
  // team as the wild card race, in ESPN's conference order. The division with the conference's top seed goes first. null when
  // ESPN's two tables don't match up (a team missing), so the page shows the plain tables instead of a wrong picture
  function sdgNhlWild(confs, divs) {
    var out = [], ok = true;
    confs.forEach(function (cf) {
      var ids = {}; cf.rows.forEach(function (r, i) { ids[r.id] = i; });
      var ds = divs.filter(function (d) { return d.rows.length && d.rows.every(function (r) { return r.id in ids; }); });
      if (ds.length !== 2 || ds[0].rows.length + ds[1].rows.length !== cf.rows.length) { ok = false; return; }
      var top = {}, parts = ds.map(function (d) { var rows = d.rows.slice().sort(function (a, b) { return ids[a.id] - ids[b.id]; }).slice(0, 3); rows.forEach(function (r) { top[r.id] = 1; }); return { name: d.name, rows: rows, seeded: true, first: ids[rows[0].id] }; });
      parts.sort(function (a, b) { return a.first - b.first; });
      parts.push({ name: "Wild card", rows: cf.rows.filter(function (r) { return !top[r.id]; }), seeded: true, wild: true });
      out.push({ name: cf.name, parts: parts });
    });
    return ok && out.length ? out : null;
  }
  // the columns each sport's table shows: [label, value(row), bold]
  function sdgCols(lg, full) {
    var sp = BX_SPORT[lg], S = function (k) { return function (r) { return r.st[k] || ""; }; };
    var rec = function (r) { var o = (r.st.overall || "").split(",")[0]; return o || (r.st.wins != null && r.st.losses != null ? r.st.wins + "-" + r.st.losses : ""); };
    // 3.235.1 (DJ, Dec 12: "I want the full table like the screenshot", FotMob's): PL, W, D, L, goals, GD, Pts on the
    // Standings page; Box Office's short Premier League table keeps the three columns
    if (sp === "soccer" && full) return [["PL", S("gamesPlayed")], ["W", S("wins")], ["D", S("ties")], ["L", S("losses")], ["+/-", function (r) { return r.st.pointsFor != null && r.st.pointsAgainst != null ? r.st.pointsFor + "-" + r.st.pointsAgainst : ""; }], ["GD", S("pointDifferential")], ["Pts", S("points"), 1]];
    if (sp === "soccer") return [["W-D-L", rec], ["GD", S("pointDifferential")], ["Pts", S("points"), 1]];  // no games-played column: W-D-L adds up to it, and it cut club names short on a phone
    if (sp === "hockey") return [["GP", S("gamesPlayed")], ["W-L-OTL", rec], ["Pts", S("points"), 1], ["Strk", S("streak")]];
    if ((LEAGUES[lg] || {}).college) return [["Overall", rec, 1], ["Conf", S("vs. Conf.")], ["Strk", S("streak")]];
    if (sp === "football") return [["W-L", rec, 1], ["Diff", S("pointDifferential")], ["Strk", S("streak")]];
    return [["W-L", rec, 1], ["GB", S("gamesBehind")], ["Strk", S("streak")]];
  }
  function sdgZone(s) { s = String(s || ""); s = s.charAt(0).toUpperCase() + s.slice(1); return s.replace(/^Qualifies for /, "").replace(/ Best-of-\d+ series$/i, "").replace(/ Matches$/, "").replace(" - ", ": "); }
  function sdgDefaultLg() {
    var mine = myTeamList().map(function (t) { return t.lg; }).filter(function (l) { return SDG_LGS.indexOf(l) !== -1; });
    var today = {}; games().forEach(function (g) { today[g.league] = 1; });
    return mine.filter(function (l) { return today[l]; })[0] || mine[0] || SDG_LGS.filter(function (l) { return today[l]; })[0] || "nfl";
  }
  // 3.234.0 (DJ, Dec 12, picked concept A): standings have their own page under the hammer (135-standings-page.js).
  // A "Standings" link on a team page or a matchup opens it at that league; Back returns there.
  function openStandings(lg) {
    if (lg && (SDG_LGS.indexOf(lg) !== -1 || glfHas(lg) || lg === "darts")) { SDG.lg = lg; SDG.tour = (LEAGUES[lg] || {}).college ? "conf" : ""; }  // from a team page: its conference table
    if (state.view === "standings") sdgRedraw(); else { openSub("standings"); renderTop(); }  // renderTop: the bar gives way to Back now that there is a page to go back to
    if (isDuo) { var pr = $("pane-r"); if (pr) pr.scrollTop = 0; } else window.scrollTo(0, 0);
  }
  // 3.285.1 (DJ, Dec 20: "From a team page, should see their standings in their league"): a Standings card on the team
  // page with the team's own table (its division where the league has them, its conference in college), the team lit,
  // and "Full standings" to the Standings page
  function sdgTeamCard(t, espnId) {
    if (!SDG_HOME || SDG_LGS.indexOf(t.lg) === -1) return null;
    var lg = t.lg, c = sdgLoad(lg, !!SDG_DIV[lg] && lg !== "nba"), groups = c.data;  // NBA: the conference race; NFL, NHL, MLB: the division
    var card = gvCard("Standings", "tm-std");
    if (!groups) { card.appendChild(el("p", "pv-none", c.failed ? "Standings didn't load." : "Loading standings…")); return card; }
    if (typeof sdgLive === "function" && BX_SPORT[lg] === "soccer") groups = sdgLive(lg, groups, card);
    var me = function (r) { return espnId && r.id === String(espnId) || teamMatch(r.name, t.name, lg) || teamMatch(r.short, t.name, lg); };
    var gr = groups.filter(function (g) { return g.rows.some(me); })[0];
    if (!gr) return null;  // ESPN doesn't list this team (e.g. a lower-division side): no card
    var zones = [];
    card.appendChild(sdgBox(gr, lg, me, [], zones));
    if (zones.length) card.appendChild(sdgKey(zones));
    var go = el("button", "rlink tm-stl", "Full standings ›"); go.type = "button"; go.addEventListener("click", function () { openStandings(lg); });
    card.appendChild(go);
    return card;
  }
  // DJ (Dec 24, 2026: "Standings here should show full table and highlight the teams in it"): the matchup page's Standings
  // card. Both teams' full tables, each team lit: one table when they share it, else one each, in the order the page
  // shows the teams. Same tables as a team page (division, conference or league). Returns null when ESPN's table can't be
  // used for this league or these teams, and the matchup page falls back to one row a team (standFill, 140-game.js).
  function sdgGameCard(g) {
    var lg = g.league; if (SDG_LGS.indexOf(lg) === -1 && lg !== "ucl") return null;
    var c = sdgLoad(lg, !!SDG_DIV[lg] && lg !== "nba"), groups = c.data;
    if (!groups && c.failed) return null;
    var card = gvCard("Standings", "gv-stand");
    if (!groups) { card.appendChild(el("p", "pv-none", "Loading standings…")); return card; }
    var live = el("div"); groups = sdgLive(lg, groups, live);
    var ids = {}, shown = [];
    sideOrder(g).forEach(function (sd) {
      var nm = String(g[sd] || "").toLowerCase(), ab = String(abbr(g, sd) || "").toUpperCase(), hit = null;
      // the full name first, then the abbreviation, then a loose name match, so Miami never lights Miami (OH)
      [function (r) { return r.name.toLowerCase() === nm; }, function (r) { return r.abbr.toUpperCase() === ab; }, function (r) { return teamMatch(r.name, g[sd], lg); }].some(function (is) {
        return groups.some(function (gr) { var r = gr.rows.filter(is)[0]; if (r) hit = { gr: gr, id: r.id }; return !!r; });
      });
      if (!hit) return;
      ids[hit.id] = 1; if (shown.indexOf(hit.gr) === -1) shown.push(hit.gr);
    });
    if (!shown.length) return null;
    if (shown.some(function (gr) { return gr.rows.some(function (r) { return r.lv; }); })) card.appendChild(live);
    var zones = [];
    shown.forEach(function (gr) { card.appendChild(sdgBox(gr, lg, function (r) { return !!ids[r.id]; }, [], zones)); });
    if (zones.length) card.appendChild(sdgKey(zones));
    return card;
  }
  // what the colored bars down a soccer table mean
  function sdgKey(zones) {
    var k = el("div", "sdg-key");
    zones.forEach(function (z) { var s = el("span"), b = el("i"); b.style.background = "#" + z[1]; s.appendChild(b); s.appendChild(document.createTextNode(sdgZone(z[0]))); k.appendChild(s); });
    return k;
  }
  // new standings or live scores came in: redraw whichever page shows a table (never while a finger is on the screen)
  function sdgPageRedraw() {
    if (sdgShowing()) sdgRedraw();
    else if (state.view === "team" && typeof renderTeam === "function") keepScroll(renderTeam);
    else if (state.view === "game" && !renderHeld()) keepScroll(renderGame);
  }
  function sdgShowing() { return state.view === "standings"; }
  function sdgRedraw() { if (sdgShowing() && typeof renderStandings === "function") keepScroll(renderStandings); }
  // ESPN's clinch marks in words: * the bye, z the division, x or y a playoff spot, e eliminated. "" while nothing is settled
  function sdgClinch(c) { c = String(c || ""); return /\*/.test(c) ? "Clinched bye" : /z/.test(c) ? "Won division" : /[xy]/.test(c) ? "In playoffs" : /e/.test(c) ? "Out" : ""; }
  // one table (a division, conference or league), shared by the Standings page and a team page's Standings card
  function sdgBox(gr, lg, isMine, lines, zones) {
    var soc = BX_SPORT[lg] === "soccer", cols = sdgCols(lg, true);
    var box = el("div", "sdg-grp" + (soc ? " sdg-soc" : "")); box.style.setProperty("--sdg-n", String(cols.length));
    box.appendChild(el("h3", null, gr.name));
    var hd = el("div", "sdg-row sdg-hd"); hd.appendChild(el("span")); hd.appendChild(el("span"));
    cols.forEach(function (cdef) { hd.appendChild(el("span", "sdg-c", cdef[0])); });
    box.appendChild(hd);
    var zone = "";
    gr.rows.forEach(function (r, i) {
      // soccer: a colored bar down the left of each place that qualifies or goes down (ESPN's colors), named once under the table
      if (soc) { if (r.note && r.zc && !zones.some(function (z) { return z[0] === r.note; })) zones.push([r.note, r.zc]); }
      else if (r.note !== zone) { zone = r.note; if (zone) box.appendChild(el("div", "sdg-zone", sdgZone(zone))); }
      var row = el("button", "sdg-row" + (isMine(r) ? " on" : ""));
      if (soc && r.zc) { row.classList.add("zb"); row.style.setProperty("--zc", "#" + r.zc); } row.type = "button"; row.setAttribute("aria-label", r.name + ", " + (i + 1));
      row.appendChild(el("span", "sdg-rk", String(i + 1)));
      var tm = el("span", "sdg-tm"); tm.appendChild(badgeFor(r.abbr, r.name));
      // 4.39.0: what an NFL team has settled, from ESPN's clinch mark, in small words under its name
      var cw = lg === "nfl" ? sdgClinch(r.st.clincher) : "", nn = el("span", "n", r.short);
      if (cw) { var sk = el("span", "sdg-nm"); sk.appendChild(nn); sk.appendChild(el("span", "sdg-cl", cw)); tm.appendChild(sk); row.setAttribute("aria-label", r.name + ", " + (i + 1) + ", " + cw); } else tm.appendChild(nn);
      if (r.lv) { var dt = el("i", "sdg-lv " + r.lv); dt.setAttribute("aria-label", r.lv === "w" ? "winning now" : r.lv === "l" ? "losing now" : "level now"); tm.appendChild(dt); } row.appendChild(tm);
      cols.forEach(function (cdef) { row.appendChild(el("span", "sdg-c" + (cdef[2] ? " b" : ""), cdef[1](r) || "–")); });
      row.addEventListener("click", function () { openTeam(r.name, lg); });
      box.appendChild(row);
      if (gr.seeded) lines.forEach(function (ln) { if (i + 1 === ln[0] && gr.rows.length > ln[0]) box.appendChild(el("div", "sdg-line", ln[1])); });
    });
    return box;
  }
  function sdgRender(body) {
    var lg = SDG.lg && (SDG_LGS.indexOf(SDG.lg) !== -1 || SDG.lg === "ucl") ? SDG.lg : (SDG.lg = sdgDefaultLg());
    if (brkSeg(body, lg)) return;  // a league with playoffs going gets Table / Bracket (133-brackets.js)
    var hasDiv = !!SDG_DIV[lg], div = hasDiv && !!SDG.div[lg];
    if (hasDiv) {
      var sg = el("div", "seg segw2");
      [[0, "Playoff picture"], [1, "Divisions"]].forEach(function (o) {
        var b = el("button", null, o[1]); b.type = "button"; b.setAttribute("aria-pressed", !!o[0] === div ? "true" : "false");
        b.addEventListener("click", function () { SDG.div[lg] = !!o[0]; sdgRedraw(); });
        sg.appendChild(b);
      });
      body.appendChild(sg);
    }
    var c = sdgLoad(lg, div), groups = c.data;
    if (groups && typeof sdgLive === "function") groups = sdgLive(lg, groups, body);  // 3.235.0: soccer tables count games in play (135-standings-page.js)
    if (!groups) { body.appendChild(el("p", "notice", c.failed ? "Standings didn't load. Check the connection and open Standings again." : "Loading standings…")); if (!c.failed) ldSign(body, "standings"); return; }
    if (!groups.length) { body.appendChild(el("p", "notice", "ESPN has no " + LEAGUES[lg].name + " standings right now.")); return; }
    var mine = myTeamList().filter(function (t) { return t.lg === lg; });
    var isMine = function (r) { return mine.some(function (t) { return teamMatch(r.name, t.name, lg) || teamMatch(r.short, t.name, lg); }); };
    // college: one conference at a time, the person's conferences first
    if ((LEAGUES[lg] || {}).college && groups.length > 1) {
      var ord = groups.map(function (g, i) { return [g.rows.some(isMine) ? 0 : 1, i, g]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
      var pick = ord.filter(function (g) { return g.name === SDG.conf[lg]; })[0] || ord[0];
      var cs = el("div", "substrip");
      ord.forEach(function (g) {
        var b = el("button", "cf-tab", g.name); b.type = "button"; b.setAttribute("aria-pressed", g === pick ? "true" : "false");
        b.addEventListener("click", function () { SDG.conf[lg] = g.name; sdgRedraw(); });
        cs.appendChild(b);
      });
      body.appendChild(cs);
      groups = [pick];
    }
    var soc = BX_SPORT[lg] === "soccer", lines = !div && SDG_LINES[lg] || [], zones = [];
    // 3.331.3 (Nate's feedback, Dec 29: "it's actually the top 3 teams in each division, plus 2 wildcards"): the NHL playoff
    // picture is each division's top 3, then the conference's wild card race with the line after the second team, like ESPN's.
    // ESPN's conference seed ranks by points only, so the 8th by points is not always in. Until the divisions load, no line.
    if (lg === "nhl" && !div) {
      var wd = sdgLoad(lg, true).data, wg = wd && sdgNhlWild(groups, wd);
      if (!wg) groups.forEach(function (gr) { body.appendChild(sdgBox(gr, lg, isMine, [], zones)); });
      else wg.forEach(function (cf) { body.appendChild(el("h2", "sdg-conf", cf.name)); cf.parts.forEach(function (gr) { body.appendChild(sdgBox(gr, lg, isMine, gr.wild ? [[2, "Playoff line"]] : [], zones)); }); });
      body.appendChild(el("p", "sdg-src", "The top 3 in each division make the playoffs, plus 2 wild cards in each conference. Standings from ESPN. Tap a team for its page."));
      return;
    }
    groups.forEach(function (gr) { body.appendChild(sdgBox(gr, lg, isMine, lines, zones)); });
    if (zones.length) body.appendChild(sdgKey(zones));
    body.appendChild(el("p", "sdg-src", "Standings from ESPN. Tap a team for its page."));
  }
