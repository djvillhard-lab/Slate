  // ---------- Places on cards stay current (4.24.0) ----------
  // DJ (Dec 30, 2026): "Make sure the soccer and other sports standings are shown correctly and in real time on matchup
  // cards." A card's place ("7th", "5th East") was written when the day's list was built in the morning, so a team's record
  // moved at the final and its place didn't. Now the place comes from the same ESPN table the Standings page shows
  // (sdgLoad), soccer games in play included (slvCount). The morning's place is kept in Stand0 for the Slate rules
  // (standNo), so a game never leaves the slate because of a goal.
  var PLC = { now: {}, official: {}, due: {} };
  // which table a league's place is read from; a group's name, and college (no place on its cards), are left alone
  function plcLeague(lg) { return !!ESPN_URLS[lg] && !(LEAGUES[lg] || {}).college && lg !== "intl"; }
  // a result just came in: ESPN's table follows within minutes, so ask once a minute for the next 15
  function plcDue(lg) { if (plcLeague(lg)) PLC.due[lg] = Date.now() + 15 * 60000; }
  function plcFresh(lg) { return (PLC.due[lg] || 0) > Date.now() ? 55000 : 600000; }
  function plcMap(lg, groups) {
    var soc = BX_SPORT[lg] === "soccer", m = {};
    groups.forEach(function (gr) { gr.rows.forEach(function (r, i) {
      var n = soc ? i + 1 : parseInt(r.st.playoffSeed || r.st.rank, 10);   // the same number the morning build uses (slates.py)
      if (n > 0) m[recKey(lg, r.name)] = ordN(n);
    }); });
    return m;
  }
  // work the places out again from what's loaded; true when any changed
  function plcCheck() {
    var changed = false;
    Object.keys(SDG.cache).forEach(function (lg) {
      var d = SDG.cache[lg].data; if (lg.indexOf("|") !== -1 || !plcLeague(lg) || !d || !d.length) return;
      var off = plcMap(lg, d), now = BX_SPORT[lg] === "soccer" ? plcMap(lg, slvCount(lg, d).groups) : off;
      if (JSON.stringify(now) !== JSON.stringify(PLC.now[lg] || null)) changed = true;
      PLC.now[lg] = now; PLC.official[lg] = off;
    });
    return changed;
  }
  // put the newest place on a game (recApply calls this). Only a place the morning build gave is updated, and it keeps its
  // conference ("5th East"). An earlier day keeps the places it had
  function plcApply(g) {
    if (!plcLeague(g.league)) return;
    ["away", "home"].forEach(function (sd) {
      var k = sd + "Standing", k0 = sd + "Stand0"; g[k0] = g[k0] || g[k]; if (!g[k0]) return;
      var n = !isPastDay() && (PLC.now[g.league] || {})[recKey(g.league, g[sd])], m = /^\d+(?:st|nd|rd|th)\b(.*)$/.exec(g[k0]);
      g[k] = n && m ? n + m[1] : g[k0];
    });
  }
  // the place by finished games only, for what Claude is told: a place that hangs on a game in play isn't a fact yet
  function plcOfficial(g, sd) {
    var n = !isPastDay() && (PLC.official[g.league] || {})[recKey(g.league, g[sd])], m = /^\d+(?:st|nd|rd|th)\b(.*)$/.exec(String(g[sd + "Stand0"] || ""));
    return n && m ? n + m[1] : g[sd + "Stand0"] || g[sd + "Standing"] || "";
  }
  // runs with the score check: one small table a league that plays on the day shown. Every 10 minutes while that league has a
  // game on, once a minute for 15 minutes after a final, else every half hour
  function plcSweep() {
    if (document.hidden || !state.date || isPastDay()) return;
    var lgs = {}; games().forEach(function (g) {
      if (g.custom || !plcLeague(g.league) || !(g.awayStanding || g.homeStanding)) return;
      var s = scoreRaw(g.id); lgs[g.league] = lgs[g.league] || (s && s.state === "in" ? 1 : 0);
    });
    Object.keys(lgs).forEach(function (lg) {
      var c = SDG.cache[lg], v = SLV[lg];
      if (!c || (PLC.due[lg] || 0) > Date.now() || lgs[lg] || (v && v.live) || Date.now() - c.at > 1800000) sdgLoad(lg, false);
      if (BX_SPORT[lg] === "soccer" && (!v || v.live)) slvLoad(lg);   // another day's page, or the first look: today's games in play still count
    });
  }
