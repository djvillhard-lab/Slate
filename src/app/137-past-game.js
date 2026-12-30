  // ---------- Open any game from a team's schedule or a matchup's Recent results (3.229.0) ----------
  // DJ (Dec 11, 2026): "I need to easily be able to look at a teams recent games, and click directly into those matchups to
  // see team and player stats", then on the team page's Schedule: "I can't see more past games or click into any of these".
  // A past game usually isn't in the day's games, so the matchup page gets a game made from ESPN's event (`rgFromEvent`,
  // `rgFromTile`). Its ESPN event id is known, so the box score, team stats and post-game block load straight from ESPN
  // (the bxFindEvent wrapper below), and its final score comes from the event (the scoreRaw wrapper). These games are
  // read-only: no Add to slate, no sharing, no bets, no Claude button (Claude's write-ups are kept per day's games).
  var RG = { games: {}, stack: [] };
  function rgGame(id) { return (id && RG.games[id]) || null; }
  var rgScore0 = scoreRaw;
  scoreRaw = function (id) { var g = RG.games[id]; return g && g.rgSc ? g.rgSc : rgScore0(id); };
  var rgFind0 = bxFindEvent;
  bxFindEvent = function (g) { return g && g.rgEv ? Promise.resolve(g.rgEv) : rgFind0(g); };
  var rgCl0 = gameClaudeCtl; gameClaudeCtl = function (g) { return g && g.rg ? null : rgCl0.apply(null, arguments); };
  var rgMc0 = mybChip; mybChip = function (g) { return g && g.rg ? null : rgMc0.apply(null, arguments); };
  var rgMb0 = mybCard; mybCard = function (g) { return g && g.rg ? null : rgMb0.apply(null, arguments); };
  // Back from a game opened from another game's Recent results goes to that game first
  var rgBack0 = goBack;
  goBack = function () {
    if (state.view === "game" && RG.stack.length) {
      if (typeof plrBack === "function" && plrBack()) return true;   // an open player page closes first, as in goBack
      if (typeof findBack === "function" && findBack()) return true;
      var p = RG.stack.pop(); state.gameId = p.id; render(); setTimeout(function () { if (isDuo) $("pane-r").scrollTop = p.y; else window.scrollTo(0, p.y); }, 0); return true;
    }
    return rgBack0.apply(null, arguments);
  };
  var rgNorm = function (x) { return String(x || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  // the same game in the day's games, when it's there (it has the preview, recap and live scores)
  function rgReal(lg, t, sides) {
    return games().filter(function (g) {
      if (g.league !== lg || g.custom || Math.abs(new Date(g.start) - t) > 3 * 3600000) return false;
      var hit = function (sd) { return [sides.away, sides.home].some(function (s) { return s && ((s.name && rgNorm(s.name) === rgNorm(g[sd])) || (s.abbr && rgNorm(s.abbr) === rgNorm(g[sd + "Abbr"]))); }); };
      return hit("away") && hit("home");
    })[0] || null;
  }
  function rgDay(t) { return new Date(t).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: new Date(t).getFullYear() !== new Date().getFullYear() ? "numeric" : undefined }); }
  // a team's schedule event (ESPN teams/<id>/schedule) -> a game
  function rgFromEvent(lg, ev) {
    // a soccer club's schedule mixes competitions: the game's own league (a Champions League night says so)
    var comp = socComp(lg, ev.league); lg = (comp && socCompLg(ev.league.slug)) || lg;
    var c = (ev.competitions || [])[0] || {}, t = new Date(ev.date).getTime(), sides = {}, g = { id: "rg-" + lg + "-" + ev.id, rg: true, rgEv: String(ev.id), league: lg, start: ev.date };
    if (comp) g.leagueLabel = comp;   // a cup Slate has no tab for (Carabao Cup) still says its own name
    var sv = function (x) { return x.score && typeof x.score === "object" ? x.score.displayValue : x.score; };
    (c.competitors || []).forEach(function (k) {
      var sd = k.homeAway === "home" ? "home" : "away", tm = k.team || {}; sides[sd] = { name: tm.displayName, abbr: tm.abbreviation };
      g[sd] = tm.displayName || tm.name || ""; g[sd + "Abbr"] = tm.abbreviation || ""; g[sd + "Short"] = tm.shortDisplayName || tm.name || "";
      var lo = ((tm.logos || [])[0] || {}).href || tm.logo; if (lo) g[sd + "Logo"] = lo;
      if (/^[0-9a-f]{6}$/i.test(tm.color || "")) g[sd + "Color"] = "#" + tm.color;
      if (/^[0-9a-f]{6}$/i.test(tm.alternateColor || "")) g[sd + "Alt"] = "#" + tm.alternateColor;
      fixGameColors(g);
      if (k.curatedRank && k.curatedRank.current && k.curatedRank.current <= 25) g[sd + "Rank"] = k.curatedRank.current;
      g[sd + "Sc"] = sv(k);
    });
    var real = rgReal(lg, t, sides); if (real) return real;
    var st = (((c.status || {}).type) || {});
    if (st.state === "post" && g.awaySc != null && g.homeSc != null) g.rgSc = { a: g.awaySc, h: g.homeSc, state: "post", detail: st.shortDetail || st.detail || "Final" };
    g.note = rgDay(t);
    return g;
  }
  // one Recent results tile on a matchup page (ESPN lastFiveGames, parsed in pdParse) -> a game
  var RG_COMP = { "uefa champions league": "ucl", "champions league": "ucl", "uefa europa league": "uel", "europa league": "uel", "english fa cup": "facup", "fa cup": "facup",
    "english premier league": "epl", "premier league": "epl", "spanish laliga": "laliga", "laliga": "laliga", "italian serie a": "seriea", "serie a": "seriea",
    "german bundesliga": "bundesliga", "bundesliga": "bundesliga", "french ligue 1": "ligue1", "ligue 1": "ligue1", "mls": "mls", "major league soccer": "mls" };
  function rgFromTile(g, sd, x) {
    var lg = g.league; if (BX_SPORT[lg] === "soccer" && x.comp) { var k = RG_COMP[String(x.comp).toLowerCase().replace(/^\d{4}(-\d\d)?\s+/, "")]; if (k) lg = k; }
    var meSd = x.at ? "away" : "home", opSd = meSd === "away" ? "home" : "away", t = new Date(x.date).getTime();
    var sides = {}; sides[meSd] = { name: g[sd], abbr: abbr(g, sd) }; sides[opSd] = { name: x.oppName, abbr: x.opp };
    var real = rgReal(lg, t, sides); if (real) return real;
    var n = { id: "rg-" + lg + "-" + x.id, rg: true, rgEv: String(x.id), league: lg, start: x.date };
    n[meSd] = g[sd]; n[meSd + "Abbr"] = abbr(g, sd); n[meSd + "Short"] = short(g, sd); ["Logo", "Color", "Alt"].forEach(function (f) { if (g[sd + f]) n[meSd + f] = g[sd + f]; });
    n[opSd] = x.oppName || x.opp; n[opSd + "Abbr"] = x.opp;
    var ot = typeof teamByName === "function" ? teamByName(x.oppName) : null; if (ot && ot.color) n[opSd + "Color"] = ot.color;
    var m = /^(\d+)-(\d+)/.exec(String(x.score || ""));
    if (m) n.rgSc = { a: meSd === "away" ? m[1] : m[2], h: meSd === "home" ? m[1] : m[2], state: "post", detail: "Final" };
    n.note = rgDay(t);
    return n;
  }
  // open it: today's real game the usual way; a made one in this pane (the other pane of an unfolded Duo doesn't have it)
  function rgOpen(g) {
    if (!g) return;
    if (state.view === "game" && state.gameId && state.gameId !== g.id) RG.stack.push({ id: state.gameId, y: isDuo ? $("pane-r").scrollTop : window.scrollY });
    else if (state.view !== "game") RG.stack = [];
    if (!g.rg && state.view !== "game") { openMatchup(g); return; }
    if (g.rg) RG.games[g.id] = g;
    if (state.view === "game") { state.gameId = g.id; render(); }
    else (typeof pnOpenM0 === "function" ? pnOpenM0 : openMatchup)(g);
    if (isDuo) $("pane-r").scrollTop = 0; else window.scrollTo(0, 0);
  }
  // a row or tile that opens a game: a button for screen readers and the keyboard too
  function rgTap(node, label, go) {
    node.classList.add("rg-tap"); node.setAttribute("role", "button"); node.tabIndex = 0; node.setAttribute("aria-label", label);
    node.addEventListener("click", function (e) { e.stopPropagation(); go(); });
    node.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  }
  (function () {
    var st = document.createElement("style"); st.id = "rg-css";
    st.textContent = ".tm-row.rg-tap{grid-template-columns:56px 1fr auto 14px;min-height:44px;align-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
      ".tm-row.rg-tap:active{background:var(--raise)}.tm-row .rg-go{width:14px;height:14px;color:var(--dim);transform:rotate(180deg)}" +
      ".tm-comp{display:block;margin-top:1px;white-space:normal;font-size:12px;font-weight:700;color:var(--muted);overflow:hidden;text-overflow:ellipsis}" +   // the competition, under the opponent
      "html.bigtext .tm-sched .tm-r{max-width:104px;text-align:right}" +   // large text: the channel drops to a second line, so the opponent's name fits
      ".tm-sched .rg-more{display:block;margin:6px 0 0}" +
      ".tm-rk{font-size:13px;font-weight:800;font-stretch:80%;color:var(--muted);margin-right:4px}" +   // DJ's ranking style (.tm .rk)
      ".pd-tile.rg-tap{cursor:pointer;min-height:44px;-webkit-tap-highlight-color:transparent}.pd-tile.rg-tap:active{background:var(--raise)}";
    document.head.appendChild(st);
  })();
