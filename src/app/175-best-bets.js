
  // ---- betting lines from ESPN, for My bets (176-my-bets.js) ----
  // The Betting lines section on the slate (Best bets, 3.31.0 to 3.325) was removed for DJ on Dec 29, 2026; what's left is what My bets uses.
  // The lines are the sportsbook's own, from ESPN's free odds feed (DraftKings): player props for NFL, NBA, WNBA and NHL.
  var BET_PROPS = { nfl: 1, nba: 1, wnba: 1, nhl: 1 };  // leagues whose player lines the feed carries
  var BET_DEF = {
    football: [
      { k: "pyd", re: /^Total Passing Yards/, noun: "passing yards", has: ["passingYards"], val: function (v) { return betN(v.passingYards); } },
      { k: "ptd", re: /^Total Passing Touchdowns/, noun: "passing TDs", has: ["passingTouchdowns"], val: function (v) { return betN(v.passingTouchdowns); } },
      { k: "ryd", re: /^Total Rushing Yards/, noun: "rushing yards", has: ["rushingYards"], val: function (v) { return betN(v.rushingYards); } },
      { k: "cyd", re: /^Total Receiving Yards/, noun: "receiving yards", has: ["receivingYards"], val: function (v) { return betN(v.receivingYards); } },
      { k: "rec", re: /^Total Receptions/, noun: "catches", has: ["receptions"], val: function (v) { return betN(v.receptions); } }
    ],
    bball: [
      { k: "pts", re: /^Total Points$/, noun: "points", has: ["points"], val: function (v) { return betN(v.points); } },
      { k: "reb", re: /^Total Rebounds$/, noun: "rebounds", has: ["totalRebounds"], val: function (v) { return betN(v.totalRebounds); } },
      { k: "ast", re: /^Total Assists$/, noun: "assists", has: ["assists"], val: function (v) { return betN(v.assists); } },
      { k: "3pm", re: /^Total 3-Point Field Goals$/, noun: "threes", has: ["threePointFieldGoalsMade-threePointFieldGoalsAttempted"], val: function (v) { return betN(v["threePointFieldGoalsMade-threePointFieldGoalsAttempted"]); } }
    ],
    hockey: [
      { k: "pt", re: /^Total Points$/, noun: "points", has: ["points"], val: function (v) { return betN(v.points); } },
      { k: "hast", re: /^Total Assists$/, noun: "assists", has: ["assists"], val: function (v) { return betN(v.assists); } },
      { k: "sog", re: /^Total Shots on Goal$/, noun: "shots on goal", has: ["shotsTotal"], val: function (v) { return betN(v.shotsTotal); } }
    ]
  };
  var BET_TOT = { football: "points", bball: "points", hockey: "goals" };
  function betN(x) { var n = parseFloat(x); return isNaN(n) ? 0 : n; }
  function betHttps(u) { return String(u || "").replace(/^http:/, "https:"); }
  // the posted player lines for one game: [{ aid, k, line, open, ref }] plus the sportsbook's name (DraftKings when it's there)
  function betLines(lg, ev) {
    var pp = bxBase(lg).split("/"), base = "https://sports.core.api.espn.com/v2/sports/" + pp[0] + "/leagues/" + pp[1] + "/events/" + ev + "/competitions/" + ev + "/odds";
    return rkFetch(base).then(function (o) {
      var its = ((o && o.items) || []).filter(function (x) { return x.propBets && x.propBets.$ref; });
      var it = its.filter(function (x) { return String((x.provider || {}).id) === "100"; })[0] || its[0];
      if (!it) return null;
      var url = betHttps(it.propBets.$ref).split("?")[0] + "?limit=1000";
      return rkFetch(url + "&page=1").then(function (p1) {
        if (!p1) return null;
        var more = []; for (var i = 2; i <= Math.min(p1.pageCount || 1, 4); i++) more.push(rkFetch(url + "&page=" + i));
        return Promise.all(more).then(function (rest) {
          var items = (p1.items || []).concat.apply(p1.items || [], rest.map(function (r) { return (r && r.items) || []; })), seen = {}, out = [], defs = BET_DEF[BX_SPORT[lg]] || [];
          items.forEach(function (x) {
            var nm = (x.type || {}).name || "", d = defs.filter(function (d) { return d.re.test(nm); })[0], ref = (x.athlete || {}).$ref || "", m = /athletes\/(\d+)/.exec(ref);
            var line = parseFloat((((x.current || {}).target) || {}).value), open = parseFloat((((x.open || {}).target) || {}).value);
            if (!d || !m || isNaN(line) || seen[m[1] + "|" + d.k]) return;
            seen[m[1] + "|" + d.k] = 1;  // each line comes twice, once for the over and once for the under
            out.push({ aid: m[1], k: d.k, line: line, open: isNaN(open) ? null : open, ref: betHttps(ref) });
          });
          return { src: (it.provider || {}).name || "DraftKings", list: out };
        });
      });
    });
  }
  function betSurname(name) { var w = String(name || "").split(" ").filter(function (x) { return !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(x); }); return w.length > 1 ? w.slice(1).join(" ") : w[0] || ""; }
  // the player's line in a game's box score, keyed like the game logs
  function betBoxLine(sum, pid, sport) {
    var hit = null, dnp = false;
    ((sum.boxscore || {}).players || []).forEach(function (tp) { (tp.statistics || []).forEach(function (grp) {
      var keys = grp.keys || grp.names || [];
      (grp.athletes || []).forEach(function (a) {
        if (String((a.athlete || {}).id || "") !== String(pid)) return;
        if (a.didNotPlay || !(a.stats || []).length) { dnp = dnp || !!a.didNotPlay; return; }
        hit = hit || {}; keys.forEach(function (k, i) { if (!(k in hit)) hit[k] = a.stats[i]; });
      });
    }); });
    if (!hit) return dnp ? { dnp: 1 } : null;
    if (hit.totalRebounds == null && hit.rebounds != null) hit.totalRebounds = hit.rebounds;
    if (sport === "hockey" && hit.points == null) hit.points = betN(hit.goals) + betN(hit.assists);
    return hit;
  }
