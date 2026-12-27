  // ---- Team stats on a team page (3.269.0) ----
  // DJ (Dec 19): "Show team stats on team pages as well" (the matchup page already has them for the two teams in a game).
  // One card between Schedule and Player stats: the team's season numbers as tiles (the player page's tile look), a few
  // groups per sport. Every number is ESPN's own value as sent; nothing is added up or worked out here (DESIGN.md, Data).
  // Source: ESPN's team statistics (site API, one request, CORS open). Soccer's is empty there, so soccer reads ESPN's
  // core API for the season the site API names (a second request). Loaded with the rest of the team page (tmLoad), kept 5 minutes.
  // each sport: [group title, [[ESPN stat ("category.name" or "name"; "|" = first one ESPN has), our label, 1 = leave out a 0], ...]]
  var TS_SPEC = {
    bball: [["Per game", [["avgPoints", "Points"], ["avgRebounds", "Rebounds"], ["avgAssists", "Assists"], ["avgSteals", "Steals"], ["avgBlocks", "Blocks"], ["avgTurnovers", "Turnovers"]]],
            ["Shooting", [["fieldGoalPct", "Field goal %"], ["threePointFieldGoalPct|threePointPct", "3-point %"], ["freeThrowPct", "Free throw %"]]]],
    football: [["Per game", [["scoring.totalPointsPerGame|totalPointsPerGame", "Points"], ["yardsPerGame", "Yards"], ["netPassingYardsPerGame", "Pass yards"], ["rushingYardsPerGame", "Rush yards"]]],
               ["Season", [["thirdDownConvPct", "3rd down %"], ["redzoneTouchdownPct", "Red zone TD %", 1], ["turnOverDifferential", "Turnover +/-"], ["defensive.sacks", "Sacks"], ["defensiveInterceptions.interceptions", "Interceptions"], ["totalTakeaways", "Takeaways"]]]],
    hockey: [["Season", [["offensive.goals", "Goals"], ["defensive.goalsAgainst", "Goals against"], ["avgGoalsAgainst", "Against a game"], ["shotsTotal", "Shots"], ["shootingPct", "Shooting %"], ["savePct", "Save %"], ["powerPlayGoals", "Power play goals"], ["faceoffPercent", "Faceoff %"], ["penaltyMinutes", "Penalty minutes"]]]],
    baseball: [["Hitting", [["batting.avg", "Average"], ["batting.runs", "Runs"], ["batting.homeRuns", "Home runs"], ["batting.OPS", "OPS"], ["batting.stolenBases", "Stolen bases"], ["fielding.errors", "Errors"]]],
               ["Pitching", [["pitching.ERA", "ERA"], ["pitching.WHIP", "WHIP"], ["pitching.strikeouts", "Strikeouts"], ["pitching.saves", "Saves"], ["pitching.opponentAvg", "Opponents hit"], ["pitching.shutouts", "Shutouts"]]]],
    soccer: [["Season", [["offensive.totalGoals", "Goals"], ["goalKeeping.goalsConceded", "Goals against"], ["general.goalDifference", "Goal difference"], ["offensive.totalShots", "Shots"], ["offensive.shotsOnTarget", "On target"], ["goalKeeping.cleanSheet", "Clean sheets"]]],
             ["Per game", [["offensive.avgGoals", "Goals"], ["offensive.avgExpectedGoals", "xG"], ["goalKeeping.avgGoalsConceded", "Goals against"], ["goalKeeping.avgExpectedGoalsConceded", "xG against"], ["offensive.possessionPct", "Possession %"], ["offensive.wonCorners|general.wonCorners", "Corners"]]]]
  };
  // ESPN's categories → { "category.name": value, "name": value (first category that has it) }
  function tsFlat(cats) {
    var m = {};
    (cats || []).forEach(function (c) {
      (c.stats || []).forEach(function (x) {
        if (x.displayValue == null || x.displayValue === "") return;
        var v = String(x.displayValue), q = (c.name || "") + "." + x.name;
        if (!(q in m)) m[q] = v; if (!(x.name in m)) m[x.name] = v;
      });
    });
    return m;
  }
  function tsSeasonText(s) {
    var d = String((s || {}).displayName || ""), m = /^\d{4}(-\d{2})?/.exec(d);
    return m ? m[0] + " season" : "This season";
  }
  // 3.287.0 (DJ: "Include league ranking for these stats shown"): Slate's server ranks ESPN's numbers across the league
  // (worker/tranks.js; ESPN's own ranks are wrong). { r: { "category.name" (lower case): "3rd of 30" } }. 1st = best:
  // most points, fewest turnovers, goals against, ERA. College basketball: among Division I teams (3.312.1).
  var TS_RANK = { nba: 1, wnba: 1, ncaam: 1, ncaaw: 1, nfl: 1, ncaaf: 1, nhl: 1, mlb: 1, epl: 1, mls: 1, laliga: 1, seriea: 1, bundesliga: 1, ligue1: 1 };
  function tsRanks(lg, id) { return TS_RANK[lg] && location.protocol === "https:" ? rkFetch("/api/tranks?lg=" + lg + "&team=" + encodeURIComponent(id)).then(function (d) { return (d && d.r) || null; }) : Promise.resolve(null); }
  // → Promise of { season: "2026-27 season", m: {...}, rk: {...} } or null
  function tsFetch(lg, id) {
    return Promise.all([tsFetch1(lg, id), tsRanks(lg, id).catch(function () { return null; })]).then(function (two) { if (two[0]) two[0].rk = two[1] || {}; return two[0]; });
  }
  function tsFetch1(lg, id) {
    var sport = BX_SPORT[lg]; if (!TS_SPEC[sport] || !bxBase(lg)) return Promise.resolve(null);
    // seasontype=2: the regular season (out of season, ESPN's default is the playoffs or nothing)
    return rkFetch(bxApi(lg, "teams/" + id + "/statistics?seasontype=2")).then(function (d) {
      if (!d) return null;
      var season = tsSeasonText(d.season);
      if (sport !== "soccer") return { season: season, m: tsFlat((((d.results || {}).stats) || {}).categories) };
      var y = (d.season || {}).year, slug = bxBase(lg).split("/")[1]; if (!y || !slug) return null;
      return rkFetch("https://sports.core.api.espn.com/v2/sports/soccer/leagues/" + slug + "/seasons/" + y + "/types/1/teams/" + id + "/statistics").then(function (c) {
        return c ? { season: season, m: tsFlat((c.splits || {}).categories) } : null;
      });
    }).catch(function () { return null; });
  }
  // the card's insides, or null when ESPN has nothing for this team (no games yet, or a league ESPN doesn't cover)
  function tsBlock(lg, ts) {
    var spec = TS_SPEC[BX_SPORT[lg]]; if (!spec || !ts || !ts.m) return null;
    var m = ts.m, gp = m.gamesPlayed || m.teamGamesPlayed || m.games || m.appearances;
    if (gp != null && !(parseFloat(gp) > 0)) return null;
    var wrap = el("div", "ts-wrap");
    spec.forEach(function (gr) {
      var tiles = [];
      gr[1].forEach(function (s) {
        var ks = s[0].split("|"), v = null, rk = null;
        for (var i = 0; i < ks.length && v == null; i++) if (m[ks[i]] != null) v = m[ks[i]];
        for (var j = 0; j < ks.length && !rk; j++) rk = (ts.rk || {})[ks[j].toLowerCase()] || null;
        if (v != null && !(s[2] && parseFloat(v) === 0)) tiles.push([v, s[1], rk]);  // 3.269.2: [.., .., 1] = ESPN sends 0 when it has no data (college red zone)
      });
      if (!tiles.length) return;
      wrap.appendChild(el("b", "pv-h", gr[0]));
      var tw = el("div", "plr-tiles ts-tiles"); tw.style.setProperty("--n", tiles.length <= 4 ? tiles.length : 3);
      tiles.forEach(function (t) { var d = el("div", "plr-tile"); d.appendChild(el("b", null, t[0])); d.appendChild(el("span", null, t[1])); if (t[2]) d.appendChild(el("i", null, String(t[2]))); tw.appendChild(d); });
      wrap.appendChild(tw);
    });
    if (!wrap.childNodes.length) return null;
    wrap.appendChild(el("p", "pv-at", ts.season + ", from ESPN"));
    return wrap;
  }
  (function () {
    var st = document.createElement("style"); st.id = "ts-css";
    st.textContent = ".ts-wrap .pv-h { display: block; margin: 12px 0 8px; } .ts-wrap .pv-h:first-child { margin-top: 0; }" +
      ".ts-tiles .plr-tile b { font-stretch: 66%; font-size: 22px; } .ts-tiles .plr-tile span { line-height: 1.2; } .ts-wrap > .pv-at { margin-top: 10px; }";
    document.head.appendChild(st);
  })();
