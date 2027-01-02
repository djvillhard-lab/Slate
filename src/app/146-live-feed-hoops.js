  // ---------- Live feed for basketball (3.37.0): NBA, WNBA and college, play by play ----------
  // Same page as football (145-live-feed.js: switcher, score bar, polling, swipe). This file draws what's below the score bar:
  // the court card (this period's shots from ESPN's shot locations, team fouls, scoring run, win probability) and the plays,
  // newest first under their quarter. Scores and big plays get a card; runs of minor plays (misses, rebounds, fouls, subs)
  // fold into one short row you can tap open. Everything comes from ESPN's game summary; nothing is estimated.
  function hpSecs(c) { var s = String(c || ""), m = /^(\d+):(\d+)/.exec(s); return m ? +m[1] * 60 + +m[2] : parseFloat(s) || 0; }
  function hpHalves(lg) { return lg === "ncaam"; }  // men's college plays two 20-minute halves; the rest play quarters
  function hpPerName(lg, n, long) {
    var reg = hpHalves(lg) ? 2 : 4;
    if (n > reg) { var k = n - reg; return (k > 1 ? k : "") + "OT"; }
    if (hpHalves(lg)) return long ? ordN(n) + " half" : (n === 1 ? "1H" : "2H");
    return long ? ordN(n) + " quarter" : "Q" + n;
  }
  // the players in the box score by ESPN id: name, jersey, position and their game so far
  function hpIndex(sum) {
    var ix = {};
    ((sum.boxscore || {}).players || []).forEach(function (t) { var tid = String((t.team || {}).id || "");
      (t.statistics || []).forEach(function (gr) { var lab = gr.labels || [];
        (gr.athletes || []).forEach(function (r) { var a = r.athlete || {}, id = String(a.id || ""); if (!id) return;
          var v = {}; lab.forEach(function (l, i) { v[l] = (r.stats || [])[i]; });
          ix[id] = { id: id, name: a.displayName || "", first: a.firstName || "", jer: a.jersey || "", tid: tid, pos: (a.position || {}).abbreviation || "", st: v }; }); }); });
    hpBump(ix, sum.plays);
    return ix;
  }
  // 3.284.1 (DJ: "made baskets and turnovers are showing the related player but not their updated stats until like 5 seconds after"):
  // plays from ESPN's fast feed arrive before ESPN's box score has them. For those plays only, the play's own facts are added to the
  // player's box line (a made three: +3 pts, +1 FG and 3PT; a turnover: +1 TO; the steal, assist, block, rebound, foul), so the line
  // is current the moment the play shows. The next box score from ESPN already counts them and replaces these numbers.
  function hpBump(ix, plays) {
    var fp = (plays || []).filter(function (p) { return p && p.fast; }); if (!fp.length) return;
    var own = {}, st = function (id) { var P = ix[String(id || "")]; if (!P || P.st.PTS == null) return null; if (!own[P.id]) { own[P.id] = 1; P.st = Object.assign({}, P.st); } return P.st; };
    var add = function (s, k, d) { if (s && s[k] != null && !isNaN(parseFloat(s[k]))) s[k] = String((parseFloat(s[k]) || 0) + d); };
    var ma = function (s, k, m) { if (!s || s[k] == null) return; var x = /^(\d+)-(\d+)$/.exec(String(s[k])); if (x) s[k] = (+x[1] + m) + "-" + (+x[2] + 1); };
    fp.forEach(function (p) {
      var ty = String((p.type || {}).text || ""), tx = String(p.text || ""), pa = p.participants || [];
      var who = function (t) { for (var i = 0; i < pa.length; i++) if (pa[i] && pa[i].type === t) return (pa[i].athlete || {}).id; return null; };
      if (p.shootingPlay) {
        var s = st(who("shooter")), made = p.scoringPlay ? 1 : 0; if (!s) return;
        if (/free throw/i.test(ty)) ma(s, "FT", made); else { ma(s, "FG", made); if (Number(p.pointsAttempted) === 3) ma(s, "3PT", made); }
        if (made) { add(s, "PTS", Number(p.scoreValue) || 0); add(st(who("assister")), "AST", 1); }
        else add(st(who("blocker")), "BLK", 1);
      } else if (/turnover/i.test(ty)) {
        add(st(who("offense") || (pa.length === 1 ? (pa[0].athlete || {}).id : null)), "TO", 1);
        if (/steals?\)/i.test(tx)) add(st(who("defender")), "STL", 1);
      } else if (/rebound/i.test(ty)) { var r = st(who("rebounder")); add(r, "REB", 1); add(r, /offensive/i.test(ty) ? "OREB" : "DREB", 1); }
      else if (/foul/i.test(ty) && !/technical/i.test(ty)) add(st(who("fouler")), "PF", 1);
    });
  }
  function hpLine(P, k) {
    var s = P.st || {}, n = function (v) { return parseFloat(v) || 0; }, out = [];
    if (s.PTS == null || k === "none") return "";
    // 3.67.3: the gray boxes lead with the number that play is about (shooting on a miss, boards on a rebound)
    if (k === "fg" || k === "fg3") { if (s.FG) out.push(s.FG + " FG"); if (k === "fg3" && s["3PT"]) out.push(s["3PT"] + " 3PT"); out.push(n(s.PTS) + " pts"); return out.join(", "); }
    if (k === "ft") { if (s.FT) out.push(s.FT + " FT"); out.push(n(s.PTS) + " pts"); return out.join(", "); }
    if (k === "reb") { out.push(n(s.REB) + " reb"); if (s.OREB != null && n(s.OREB)) out.push(n(s.OREB) + " offensive"); return out.join(", "); }
    if (k === "ast") return n(s.AST) + " ast, " + n(s.PTS) + " pts";
    var fouls = function () { return n(s.PF) + (n(s.PF) === 1 ? " foul" : " fouls"); };
    if (k === "foul") return fouls() + ", " + n(s.PTS) + " pts";
    // 3.68.1 (DJ): every line leads with the stat the play is about. A turnover shows turnovers; an offensive foul counts as both a turnover and a personal foul
    if (k === "to" || k === "tofoul") { if (s.TO != null) out.push(n(s.TO) + " TO"); if (k === "tofoul") out.push(fouls()); if (!out.length) out.push(n(s.PTS) + " pts"); return out.join(", "); }
    if (k === "stl") return n(s.STL) + " stl, " + n(s.PTS) + " pts";
    if (k === "blk") return n(s.BLK) + " blk, " + n(s.REB) + " reb";
    if (k === "pts" || k === "3") { out.push(n(s.PTS) + " pts"); if (s.FG) out.push(s.FG + " FG"); if (k === "3" && s["3PT"]) out.push(s["3PT"] + " 3PT"); return out.join(", "); }
    out.push(n(s.PTS) + " pts"); if (n(s.REB)) out.push(n(s.REB) + " reb"); if (n(s.AST)) out.push(n(s.AST) + " ast");
    if (k === "3" && s["3PT"]) out.push(s["3PT"] + " 3PT"); if ((k === "blk" && n(s.BLK)) || (k === "all" && n(s.BLK) >= 2)) out.push(n(s.BLK) + " blk"); if ((k === "stl" && n(s.STL)) || (k === "all" && n(s.STL) >= 2)) out.push(n(s.STL) + " stl");
    if (k === "foul" && n(s.PF)) out.push(n(s.PF) + " fouls");
    return out.join(", ");
  }
  // a free throw, however ESPN types it: the NBA says "Free Throw - 1 of 2", college says "MadeFreeThrow" with "makes free throw 1 of 2" in the text (3.67.3: those were headlined "Two-pointer")
  function hpFT(pl) { return /free ?throw/i.test(String((pl.type || {}).text || "") + " " + String(pl.text || "")); }
  function hpPid(pl) { return String(pl.id || pl.sequenceNumber || ""); }
  // one play in plain words: its title, whether it gets a card ("big") or folds into the minor row, and the player to show
  function hpRead(pl, ix) {
    var ty = String((pl.type || {}).text || "").replace(/\s+/g, " "), tx = String(pl.text || "").replace(/\s+/g, " "), parts = (pl.participants || []).map(function (p) { return ix[String((p.athlete || {}).id || "")] || null; });
    var dist = (/(\d+)-foot/.exec(tx) || [])[1], three = /three point/i.test(tx) || Number(pl.scoreValue) === 3 || Number(pl.pointsAttempted) === 3;
    var o = { title: ty || "Play", big: false, kind: "", P: parts[0] || null, k: "", minor: "Play" };
    // the kind of shot in plain words (3.39.3): ESPN's type first, then its text ("makes 1-foot shot" is a shot at the rim, not a jumper)
    var shot = function () { var a = ty + " " + tx, d = Number(dist) || 0; return /dunk/i.test(a) ? "Dunk" : three ? "Three-pointer" : /putback/i.test(a) ? "Putback" : /tip/i.test(a) ? "Tip-in" : /layup|finger roll/i.test(a) ? "Layup" : /hook/i.test(a) ? "Hook shot" : /heave/i.test(a) ? "Heave" : /float/i.test(a) ? "Floater" : d && d <= 4 ? "Shot at the rim" : /jump|fade|pull ?up|step ?back|jumper/i.test(a) ? "Jumper" : "Two-pointer"; };
    var name = function (P) { return P ? P.name : ""; };
    // 3.67.3 (DJ): every play is a box. Scores stay green, turnovers red-edged, timeouts red, everything else gray
    if (/^End (Period|Game)|End of/i.test(ty)) { o.big = true; o.kind = "end"; o.P = null; o.title = tx.replace(/ the /, " the ") || "End of period"; return o; }
    if (/timeout/i.test(ty)) { o.big = true; o.kind = "to"; o.P = null; o.title = /official|tv/i.test(ty + tx) ? "TV timeout" : "Timeout" + (/^(.+?)\s+(Full|20 Sec\.?|Short)?\s*timeout/i.test(tx) ? ", " + tx.replace(/\s*(Full|20 Sec\.?|Short)?\s*timeout.*$/i, "") : ""); return o; }
    if (hpFT(pl)) {
      var of = (/(\d) of (\d)/.exec(ty) || /(\d) of (\d)/.exec(tx) || []), lab = of[1] ? " (" + of[1] + " of " + of[2] + ")" : /technical/i.test(ty + tx) ? " (technical)" : /flagrant/i.test(ty + tx) ? " (flagrant)" : "";
      if (pl.scoringPlay) { o.big = true; o.kind = "score"; o.title = "Free throw good" + lab; } else { o.big = true; o.kind = "miss"; o.title = "Free throw missed" + lab; o.minor = "Missed FT"; }
      o.k = "ft";
      return o;
    }
    if (pl.shootingPlay) {
      if (pl.scoringPlay) { o.big = true; o.kind = "score"; o.title = shot() + (dist && shot() !== "Dunk" ? ", " + dist + " ft" : ""); o.k = three ? "3" : "pts"; if (parts[1] && /assist/i.test(tx)) { o.P2 = parts[1]; o.k2 = "ast"; o.l2 = "assist"; } return o; }
      if (/blocks/i.test(tx)) { o.big = true; o.kind = "miss"; o.title = "Blocked" + (parts[1] ? " by " + fdShort(parts[1]) : ""); o.P = parts[1] || parts[0]; o.k = "blk"; if (parts[1] && parts[0]) { o.P2 = parts[0]; o.k2 = three ? "fg3" : "fg"; o.l2 = "shot blocked"; } return o; }
      o.big = true; o.kind = "miss"; o.k = three ? "fg3" : "fg";
      o.title = "Missed " + (three ? "three" : shot() === "Jumper" ? "jumper" : shot().toLowerCase()) + (dist && !/dunk|layup|tip|rim/i.test(shot()) ? ", " + dist + " ft" : ""); o.minor = "Miss"; return o;
    }
    if (/turnover|traveling/i.test(ty) || /turnover/i.test(tx)) {
      o.big = true; o.kind = "turn";
      // what kind of turnover, from ESPN's type and text; a second player from the other team is the one ESPN credits with the steal
      var a2 = ty + " " + tx, sub = /bad pass/i.test(a2) ? "Bad pass" : /lost ball/i.test(a2) ? "Lost ball" : /travel/i.test(a2) ? "Traveling" : /offensive foul|charge/i.test(a2) ? "Offensive foul" : /double dribble/i.test(a2) ? "Double dribble" : /shot clock/i.test(a2) ? "Shot clock violation" : /step/i.test(a2) && /out of bounds/i.test(a2) ? "Stepped out of bounds" : /goaltend/i.test(a2) ? "Offensive goaltending" : /3.?second/i.test(a2) ? "3 seconds" : /5.?second/i.test(a2) ? "5 seconds" : /8.?second/i.test(a2) ? "8 seconds" : /back ?court/i.test(a2) ? "Backcourt" : /palming|discontinued|carry/i.test(a2) ? "Carrying" : /inbound/i.test(a2) ? "Inbound turnover" : /out of bounds/i.test(a2) ? "Out of bounds" : /kicked/i.test(a2) ? "Kicked ball" : /lane/i.test(a2) ? "Lane violation" : "";
      var P0 = parts[0], P1 = parts[1], stl = P1 && (/steal/i.test(tx) || (P0 && P1.tid !== P0.tid));
      if (stl) { o.title = "Steal by " + fdShort(P1); o.P = P1; o.k = "stl"; o.desc = (P0 ? name(P0) + " " + (sub ? sub.toLowerCase() : "turnover") + ", " : (sub ? sub + ", " : "")) + "stolen by " + name(P1); if (P0) { o.P2 = P0; o.k2 = "to"; o.l2 = "turnover"; } }
      else { o.k = sub === "Offensive foul" ? "tofoul" : "to"; o.title = sub ? "Turnover: " + sub.toLowerCase() : "Turnover"; o.desc = P0 ? name(P0) + ": " + (sub ? sub.toLowerCase() : "turnover") : (sub ? sub + " (team turnover)" : "Team turnover"); }
      return o;
    }
    if (/technical|flagrant|ejection/i.test(ty + tx)) { o.big = true; o.kind = "turn"; o.k = /flagrant/i.test(ty + tx) ? "foul" : "none";  // a technical isn't a personal foul in the NBA: no stat line
      var fl = /flagrant[^0-9]*(\d)/i.exec(ty + " " + tx), why = ty.replace(/\s*technical( foul)?\s*/i, "").replace(/-/g, " ").trim().toLowerCase();
      o.title = /ejection|ejected/i.test(ty + tx) ? "Ejected" : /flagrant/i.test(ty + tx) ? "Flagrant foul" + (fl ? " " + fl[1] : "") : "Technical foul" + (why && why !== "technical" ? ": " + why : "");
      return o; }
    if (/challenge|review/i.test(ty)) { o.big = true; o.P = null;
      var res = /overturned/i.test(ty + tx) ? "call overturned" : /stands|upheld|supports/i.test(ty + tx) ? "call stands" : "", tm3 = (/\[([^\]]+)\]/.exec(tx) || /^(.+?) Coach's Challenge/i.exec(tx) || [])[1] || "";
      o.title = (/challenge/i.test(ty) ? "Coach's challenge" : "Replay review") + (res ? ": " + res : "");
      o.desc = /challenge/i.test(ty) ? (tm3 ? tm3 + " challenged the call" : "Coach's challenge") + (res ? "; the " + res.replace("call overturned", "call was overturned") : "") + (/retain/i.test(tx) ? ", and they keep their timeout" : /charged with a timeout/i.test(tx) ? ", and they lose a timeout" : "") : "The officials reviewed the play" + (res ? "; the " + res.replace("call overturned", "call was overturned") : "");
      return o; }
    var cap1 = function (t) { t = String(t || "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
    if (/foul/i.test(ty)) { o.big = true; o.kind = "foul"; o.title = cap1(/foul/i.test(ty) && ty.length > 4 ? ty : "Foul") + (parts[0] ? " on " + fdShort(parts[0]) : ""); o.minor = "Foul"; o.k = "foul"; return o; }
    if (/rebound/i.test(ty)) { o.big = true; o.kind = "miss"; o.reb = true; o.off = /offensive/i.test(ty + " " + tx); o.k = "reb"; o.title = (parts[0] ? "" : "Team ") + (o.off ? (parts[0] ? "Offensive rebound" : "offensive rebound") : (parts[0] ? "Defensive rebound" : "rebound")); o.minor = "Rebound"; return o; }
    if (/substitution/i.test(ty)) { o.title = "Sub"; o.minor = "Sub"; return o; }
    if (/jump ?ball/i.test(ty)) { o.big = true; o.kind = "miss"; o.P = null; o.title = "Jump ball"; o.minor = "Jump ball"; return o; }
    if (/violation|delay|kicked|lane|goaltend/i.test(ty + tx)) { o.big = true; o.kind = "miss"; o.P = null; o.title = cap1(ty); o.minor = "Violation"; return o; }
    o.big = true; o.kind = "miss"; o.P = null; o.title = cap1(o.title); return o;
  }
  // 4.15.5 (DJ: a free throw that put a team up 1 said "Cuts it to 1"): ESPN's college feed can list plays of one stoppage out of order (the second
  // free throw before the first), so the score steps back and the next play seems to move both teams' scores. Plays at the same clock go in score
  // order, the basket that made a score before anything else at that score. hpSettled: this play moved only its own team's score, by its own points;
  // until ESPN's list says so, the page says nothing about a tie, a lead or a margin.
  function hpOrder(plays) {
    var out = [], grp = [], k0 = "", tot = function (p) { return (Number(p.awayScore) || 0) + (Number(p.homeScore) || 0); };
    var put = function () { out = out.concat(grp.map(function (p, i) { return { p: p, i: i, t: tot(p) }; }).sort(function (a, b) { return a.t - b.t || (b.p.scoringPlay ? 1 : 0) - (a.p.scoringPlay ? 1 : 0) || a.i - b.i; }).map(function (x) { return x.p; })); grp = []; };
    plays.forEach(function (p) { var k = ((p.period || {}).number) + "|" + ((p.clock || {}).displayValue); if (k !== k0) { put(); k0 = k; } grp.push(p); });
    put(); return out;
  }
  function hpSettled(pl, dA, dH, sd) {
    var v = Number(pl.scoreValue) || 0, d = dA + dH;
    return !!pl.scoringPlay && dA >= 0 && dH >= 0 && !(dA && dH) && d > 0 && (!v || d === v) && (!sd || sd === (dA ? "away" : "home"));
  }
  // 4.15.9 (DJ: "The big plays on basketball games don't show the players stats at time of play"): each player's line right after a play, counted from
  // ESPN's own plays, so it's there whenever the feed is opened. Checked against the box score stat by stat: a stat whose count doesn't add up to the
  // box score isn't used, and the line falls back to the one saved on this phone, or none. While a game is on the box score may trail by a few plays.
  // all = every play of the game (Step through shows only some of them). ESPN's NBA box scores leave out missed heaves, so they're left out here.
  var HP_USES = { fg: "PTS FG", fg3: "PTS FG 3PT", ft: "PTS FT", reb: "REB OREB", ast: "AST PTS", foul: "PF PTS", to: "TO", tofoul: "TO PF", stl: "STL PTS", blk: "BLK REB", pts: "PTS FG", "3": "PTS FG 3PT" };
  function hpThen(all, ix, lg, live) {
    var now = {}, at = {}, early = {}, n = all.length;
    var add = function (id, k, m, a) { if (!id) return; var o = now[id] = Object.assign({}, now[id]); o[k] = a == null ? (o[k] || 0) + m : [(o[k] || [0, 0])[0] + m, (o[k] || [0, 0])[1] + a]; };
    all.forEach(function (p, i) {
      if (i === n - 10) early = Object.assign({}, now);
      var ty = String((p.type || {}).text || "").replace(/\s+/g, " "), tx = String(p.text || "").replace(/\s+/g, " "), a = ty + " " + tx, q = (p.participants || []).map(function (x) { return String(((x || {}).athlete || {}).id || ""); }), md = p.scoringPlay ? 1 : 0;
      if (hpFT(p)) { add(q[0], "FT", md, 1); add(q[0], "PTS", md); }
      else if (/^Block Shot$/i.test(ty)) add(q[0], "BLK", 1);
      else if (/^Steal$/i.test(ty)) add(q[0], "STL", 1);
      else if (p.shootingPlay) {
        if (md || lg !== "nba" || !/heave/i.test(a)) {
          var three = /three point/i.test(tx) || Number(p.scoreValue) === 3 || Number(p.pointsAttempted) === 3;
          add(q[0], "FG", md, 1); if (three) add(q[0], "3PT", md, 1);
          if (md) { add(q[0], "PTS", three ? 3 : 2); if (/assists?\)/i.test(tx)) add(q[1], "AST", 1); }
        }
        if (!md && / blocks /i.test(tx)) add(q[1], "BLK", 1);
      }
      else if (/rebound/i.test(ty)) { add(q[0], "REB", 1); if (/offensive/i.test(ty)) add(q[0], "OREB", 1); }
      else if (/turnover|travel/i.test(a)) { add(q[0], "TO", 1); if (/steals?\)/i.test(tx)) add(q[1], "STL", 1); }
      else if (/foul|charge/i.test(ty) && !/technical/i.test(ty)) add(q[0], "PF", 1);
      var o = at[hpPid(p)] = {}; q.forEach(function (id) { if (id) o[id] = now[id]; });
    });
    var two = /^(FG|3PT|FT)$/, get = function (o, k) { var v = (o || {})[k]; return two.test(k) ? v || [0, 0] : [v || 0]; };
    var fits = function (id, k) {
      var b = String((((ix[id] || {}).st) || {})[k]), x = b.split("-").map(Number), hi = get(now[id], k), lo = live ? get(early[id], k) : hi;
      return x.length === hi.length && x.every(function (v, i) { return v >= lo[i] && v <= hi[i]; });
    };
    return function (pid, P, k) {
      var id = String(P.id || ""), o = (at[pid] || {})[id], ks = (HP_USES[k] || "").split(" "); if (!o || !HP_USES[k]) return "";
      if (!ks.every(function (x) { return fits(id, x); })) { if (ks[0] !== "PTS" || !fits(id, "PTS")) return ""; ks = ["PTS"]; }  // the shooting doesn't add up: points alone
      var st = { PTS: 0 }; ks.forEach(function (x) { st[x] = get(o, x).join("-"); }); return hpLine({ st: st }, k);
    };
  }
  // tags (right side of a card), all from ESPN's plays: lead change, tie, a scoring run, and-one, buzzer-beater, clutch, win probability swing
  function hpTags(plays, sum, g, sideOf, ix) {
    var out = {}, bigM = {}, PP = {}, wpBy = {}, prevWp = null, pa = 0, ph = 0, run = { sd: "", n: 0 }, reg = hpHalves(g.league) ? 2 : 4, ft1 = {}, down = { away: 0, home: 0 }, sc = [], ranAt = { away: -1e9, home: -1e9 }, cut = {}, up20 = {}, PQ = {}, mk = {}, solo = {}, len = hpHalves(g.league) ? 1200 : g.league === "nba" ? 720 : 600, lead1Of = function (a, h) { return a > h ? "away" : h > a ? "home" : ""; };
    (sum.winprobability || []).forEach(function (w) { if (w && w.playId != null && w.homeWinPercentage != null) wpBy[String(w.playId)] = w.homeWinPercentage; });
    plays.forEach(function (pl) { if (hpFT(pl) && /1 of 1/i.test(String((pl.type || {}).text || "") + " " + String(pl.text || "")) && !/technical|flagrant/i.test(String(pl.text || ""))) { var a = ((pl.participants || [])[0] || {}).athlete || {}; ft1[((pl.period || {}).number) + "|" + ((pl.clock || {}).displayValue) + "|" + a.id] = 1; } });
    plays.forEach(function (pl) {
      var pid = hpPid(pl), t = [], shId = String((((pl.participants || [])[0] || {}).athlete || {}).id || ""), shot = pl.shootingPlay && !hpFT(pl), add = function (p, x, c) { t.push({ p: p, t: x, c: c || "" }); };
      var aS = pl.awayScore != null ? Number(pl.awayScore) : pa, hS = pl.homeScore != null ? Number(pl.homeScore) : ph, sd = sideOf[String((pl.team || {}).id || "")] || "";
      var lead0 = pa > ph ? "away" : ph > pa ? "home" : "", lead1 = aS > hS ? "away" : hS > aS ? "home" : "", moved = aS !== pa || hS !== ph, pts = hpSettled(pl, aS - pa, hS - ph, sd) ? (aS - pa) + (hS - ph) : 0;
      if (!pts && (moved || pl.scoringPlay)) { run = { sd: "", n: 0 }; sc = []; solo = {}; if (pl.scoringPlay && shId) PP[shId] = (PP[shId] || 0) + (Number(pl.scoreValue) || 0); }  // not settled: start the counts over
      if (shot && shId) mk[shId] = pl.scoringPlay ? (mk[shId] || 0) + 1 : 0;
      if (pts > 0) {
        if (lead0 && lead1 && lead0 !== lead1) add(1, "Lead change", "hot"); else if (lead0 && !lead1) add(1, "Tie game", "hot");
        var who = aS !== pa ? "away" : "home", run0 = run.sd === who ? run.n : 0; if (run.sd === who) run.n += pts; else run = { sd: who, n: pts };
        if (run.n >= 8) add(2, abbr(g, who) + " " + run.n + "-0 run", "good");
        // 3.326.0 (DJ picked "Only plays that mattered" on a card): Big plays = a tie or go-ahead basket in the last 5 minutes or OT, a basket in the last
        // 2 minutes of a game within 3, the basket that makes a run 10-0, the one that erases a 10-point deficit, a buzzer-beater, a player reaching
        // 30, 40 or 50, a block or steal in the last 2 minutes within 4, and a miss for the tie or win in the last 10 seconds. Dunks and early lead
        // changes don't count by themselves. bigM holds the reason, which hpStory's banner says in words.
        var per0 = Number((pl.period || {}).number) || 0, s0 = hpSecs((pl.clock || {}).displayValue), late = per0 > reg || (per0 === reg && s0 <= 300), m0 = Math.abs(pa - ph), m1 = Math.abs(aS - hS);
        var sid = String((((pl.participants || [])[0] || {}).athlete || {}).id || ""); if (sid && pl.scoringPlay) { var q0 = PP[sid] || 0, q1 = q0 + (Number(pl.scoreValue) || pts); PP[sid] = q1; if ([30, 40, 50].some(function (n) { return q0 < n && q1 >= n; })) bigM[pid] = { k: "pts" }; }
        if (per0 >= reg && s0 <= 120 && Math.min(m0, m1) <= 3 && m1 <= 6) bigM[pid] = { k: "clutch" };
        // 3.327.1 (DJ: "No big plays for nuggets game right now??"): what counts all game long. A run is 10-0, or 12 or more points to 4 or fewer, inside
        // 5 minutes (each basket belongs to one run); a first 20-point lead before the last 5 minutes; a deficit of 12 or more cut to 3 or fewer; 12 points in a quarter (16 in a half)
        var t0 = per0 <= reg ? per0 * len - s0 : reg * len + (per0 - reg) * 300 - s0, f = 0, ag = 0, best = null, mine = who === "away" ? aS - hS : hS - aS;
        sc.push({ t: t0, w: who, x: pts });
        for (var ri = sc.length - 1; ri >= 0 && t0 - sc[ri].t <= 300 && sc[ri].t > ranAt[who]; ri--) { if (sc[ri].w === who) f += sc[ri].x; else ag += sc[ri].x; if (ag > 4) break; if (sc[ri].w === who && f - ag >= 10 && (!best || f - ag > best[0] - best[1])) best = [f, ag]; }
        var pk = sid + "|" + per0, pq0 = PQ[pk] || 0, qn = hpHalves(g.league) ? 16 : 12; if (sid) PQ[pk] = pq0 + pts;
        if (!bigM[pid]) {
          if (sid && pq0 < qn && PQ[pk] >= qn) bigM[pid] = { k: "hot", n: PQ[pk], per: per0 };
          if (mine >= 20 && !up20[who] && !late) bigM[pid] = { k: "up", n: mine };
          if (mine < 0 && mine >= -3 && down[who] >= 12 && !cut[who]) { bigM[pid] = { k: "cut", n: down[who], m: -mine }; cut[who] = 1; }
        }
        if (mine >= 20) up20[who] = 1; if (mine >= 0) cut[who] = 0;
        if (best) { ranAt[who] = t0; if (!bigM[pid] || !/^(pts|clutch|cut)$/.test(bigM[pid].k)) bigM[pid] = { k: "run", w: best[0] + "-" + best[1] }; }
        if (lead1 !== lead0) { if (down[who] >= 10) bigM[pid] = { k: "back", n: down[who] }; else if (late) bigM[pid] = { k: "lead" }; down[who] = 0; }
        // 4.0.4 (DJ: "this three ball could've been a big play", Mallory's tying three, UVA-CLEM): a second-half shot that ties it or takes the lead
        // before the last 5 minutes counts when two of these are true: a three, the shooter's 3rd straight make, his team's last 8 points, a 10% win-chance swing
        var L8 = solo[who], wN = wpBy[pid], wUp = wN != null && prevWp != null ? (who === "home" ? wN - prevWp : prevWp - wN) : 0; solo[who] = L8 && L8.id === shId ? { id: shId, n: L8.n + pts } : { id: shId, n: pts };
        if (!bigM[pid] && shot && shId && lead1 !== lead0 && per0 > reg / 2 && (pts >= 3) + (mk[shId] >= 3) + (solo[who].n >= 8) + (wUp >= 0.1) >= 2) bigM[pid] = { k: "lead" };
        if (lead1) { var beh = lead1 === "away" ? "home" : "away"; down[beh] = Math.max(down[beh], m1); }
        var a1 = ((pl.participants || [])[0] || {}).athlete || {};
        if (pl.shootingPlay && !hpFT(pl) && ft1[((pl.period || {}).number) + "|" + ((pl.clock || {}).displayValue) + "|" + a1.id]) add(3, "And-one", "hot");
        if (pl.shootingPlay && !hpFT(pl) && hpSecs((pl.clock || {}).displayValue) <= 1 && /\./.test(String((pl.clock || {}).displayValue || "")) ) { add(2, "Buzzer-beater", "hot"); bigM[pid] = { k: "buzz" }; }
      }
      pa = aS; ph = hS;
      if (!(pts > 0) && (Number((pl.period || {}).number) || 0) >= reg) {
        var sL = hpSecs((pl.clock || {}).displayValue), mL = Math.abs(aS - hS), txL = String(pl.text || "") + " " + String((pl.type || {}).text || "");
        if (sL <= 120 && mL <= 4 && /\bblocks\b|\bsteals?\)/i.test(txL)) bigM[pid] = { k: "stop" };
        else if (sL <= 10 && pl.shootingPlay && !pl.scoringPlay && !hpFT(pl) && lead1Of(aS, hS) && sd && lead1Of(aS, hS) !== sd) { var v3 = /three point|heave/i.test(txL) || Number(pl.pointsAttempted) === 3 ? 3 : 2; if (mL <= v3) bigM[pid] = { k: "miss", win: mL < v3 }; }
      }
      var per = Number((pl.period || {}).number) || 0, big = pts > 0 || /turnover|blocks|steals/i.test(String(pl.text || "") + String((pl.type || {}).text || ""));
      if (big && per >= reg && hpSecs((pl.clock || {}).displayValue) <= 300 && Math.abs(aS - hS) <= 5) add(4, "Clutch", "rz");
      var w = wpBy[pid]; if (w != null) { if (prevWp != null && Math.abs(w - prevWp) >= 0.08) { var up = w > prevWp ? "home" : "away"; add(5, "+" + Math.round(Math.abs(w - prevWp) * 100) + "% " + abbr(g, up), "swing"); } prevWp = w; }
      if (pid && t.length) out[pid] = t.sort(function (a, b) { return a.p - b.p; }).slice(0, 3);
    });
    return { tags: out, run: run, big: bigM };
  }
  // ---- the story of each play (DJ, Nov 26: "more creativity and flair to live plays ... more than the basic sentence") ----
  // Basketball first (DJ's pick). All of it is counted from ESPN's own plays, nothing estimated. Per play: a banner in the team's color on the
  // big moments (exactly the Big plays, each banner saying why it counts), a points stamp on made baskets, hot and cold streak tags, and one line
  // of what it means: "First CLEM points in 4:12", "Thompson has scored CLEM's last 8", "That's 20 for Thompson", "4th three of the game",
  // "First double-digit lead of the game", "One-possession game".
  function hpStory(plays, g, sideOf, ix, TG) {
    var out = {}, lg = g.league, pa = 0, ph = 0, PL = {}, TM = { away: { last: null, to: 0, max: 0, run: null }, home: { last: null, to: 0, max: 0, run: null } };
    var reg = hpHalves(lg) ? 2 : 4, len = hpHalves(lg) ? 1200 : lg === "nba" ? 720 : 600;
    var el0 = function (pl) { var n = Number((pl.period || {}).number) || 1, s = hpSecs((pl.clock || {}).displayValue); return n <= reg ? (n - 1) * len + (len - s) : reg * len + (n - reg - 1) * 300 + (300 - s); };
    var who = function (id) { return PL[id] || (PL[id] = { pts: 0, sh: [], t3: 0, blk: 0, stl: 0 }); };
    var last = function (P) { return P ? String(P.name).split(" ").slice(1).join(" ").replace(/\s+(Jr|Sr|II|III|IV|V)\.?$/, "") || P.name : ""; };
    var EV = null, LS = null;
    var mmss = function (s) { return Math.floor(s / 60) + ":" + ("0" + Math.round(s % 60)).slice(-2); };
    plays.forEach(function (pl) {
      var pid = hpPid(pl), tx = String(pl.text || ""), st = { lines: [] }, per = Number((pl.period || {}).number) || 0;
      var aS = pl.awayScore != null ? Number(pl.awayScore) : pa, hS = pl.homeScore != null ? Number(pl.homeScore) : ph, own = sideOf[String((pl.team || {}).id || "")] || "", pts = hpSettled(pl, aS - pa, hS - ph, own) ? (aS - pa) + (hS - ph) : 0;
      var sc = !pts ? "" : aS > pa ? "away" : "home", aid = String((((pl.participants || [])[0] || {}).athlete || {}).id || ""), A = ix[aid] || null, isFT = hpFT(pl), shot = !!pl.shootingPlay && !isFT;
      var l0 = pa > ph ? "away" : ph > pa ? "home" : "", l1 = aS > hS ? "away" : hS > aS ? "home" : "", m0 = Math.abs(pa - ph), m1 = Math.abs(aS - hS), t = el0(pl);
      if (!pts && pl.scoringPlay && aid) who(aid).pts += Number(pl.scoreValue) || 0;
      if (pts > 0 && sc) {
        var T = TM[sc];
        if (T.last != null && t - T.last >= 180) st.lines.push("First " + abbr(g, sc) + " points in " + mmss(t - T.last));
        T.last = t;
        if (aid) { if (T.run && T.run.id === aid) T.run.n += pts; else T.run = { id: aid, n: pts }; if (T.run.n >= 8 && A) st.lines.push(last(A) + " has scored " + fdPoss(abbr(g, sc)) + " last " + T.run.n); }
        if (aid && A) { var p0 = who(aid).pts, p1 = p0 + pts; who(aid).pts = p1;
          [50, 40, 30, 20].some(function (th) { if (p0 < th && p1 >= th) { if (th >= 30) st.ban = { sd: sc, word: th + " points", sub: fdShort(A), big: String(p1) }; else st.lines.push("That's " + th + " for " + last(A)); return true; } return false; }); }
        if (l1 === sc && m1 > T.max) { if (m1 >= 10 && T.max < 10) st.lines.push("First double-digit lead of the game"); else if (m1 >= 20 && T.max < 20) st.lines.push("The lead hits 20"); T.max = m1; }
        if (l1 && l1 !== sc && m0 >= 10 && m1 < 10) st.lines.push("Back within single digits");
        else if (l1 && l1 !== sc && m0 > 3 && m1 <= 3 && (per > reg || (per === reg && hpSecs((pl.clock || {}).displayValue) <= 300))) st.lines.push("One-possession game");  /* the last 5 minutes only: in a tight game it came up all night */
      }
      if (shot && aid) {
        var S = who(aid); S.sh.push(pl.scoringPlay ? 1 : 0);
        var three = /three point/i.test(tx) || Number(pl.scoreValue) === 3, k = 0; for (var i = S.sh.length - 1; i >= 0 && S.sh[i] === S.sh[S.sh.length - 1]; i--) k++;
        if (pl.scoringPlay && three) { S.t3++; if (S.t3 >= 3 && A) st.lines.push(fdPoss(last(A)) + " " + ordN(S.t3) + " three of the game"); }
        // 3.161.1 (DJ: "the dots are confusing"): the shooter's streak is said in a tag instead of drawn as dots
        // 3.162.3 (DJ: "Ice cold 5 straight misses, idk if that's team or player"): the tag names the player and counts the shots; the flame or ice says the rest
        if (A && pl.scoringPlay && k >= 3) st.tag = { t: last(A) + ": " + k + " straight makes", c: "hot" };
        else if (A && !pl.scoringPlay && k >= 4) st.tag = { t: last(A) + ": " + k + " straight misses", c: "" };
        if (pl.scoringPlay && sc) {
          if (EV && EV.k === "oreb" && EV.sd === sc && t - EV.t <= 12) st.lines.push("Second-chance points");
          else if (EV && EV.k === "to" && EV.sd !== sc && t - EV.t <= 8) st.lines.push("Points off the turnover");
          else if (LS && LS.sd !== sc && t - LS.t <= 10 && t > LS.t) st.lines.push("Answers right back"); }
      }
      var rd = null; if (/block|steal|turnover|travel/i.test(tx + " " + String((pl.type || {}).text || "")) && !isFT) rd = hpRead(pl, ix);
      if (rd && rd.k === "blk" && rd.P2 && rd.P) { var nb = ++who(rd.P.id).blk; if (nb >= 3) st.lines.push(fdPoss(last(rd.P)) + " " + ordN(nb) + " block of the game"); }
      if (rd && rd.k === "stl" && rd.P) { var ns = ++who(rd.P.id).stl; if (ns >= 3) st.lines.push(fdPoss(last(rd.P)) + " " + ordN(ns) + " steal of the game"); }
      if (rd && rd.kind === "turn" && /^(to|tofoul|stl)$/.test(rd.k)) { var tsd = sideOf[String((pl.team || {}).id || "")] || ""; if (tsd) { var nt = ++TM[tsd].to; if (nt % 5 === 0 && nt >= 10) st.lines.push(fdPoss(abbr(g, tsd)) + " " + ordN(nt) + " turnover"); } }
      // the banner: the Big plays moments, said in a word
      var psd0 = sideOf[String((pl.team || {}).id || "")] || "";
      if (TG.big[pid] && !st.ban) {
        var B = TG.big[pid], bw = hpRead(pl, ix), bsd = bw.P ? sideOf[String(bw.P.tid || "")] || "" : "", hi = Math.max(aS, hS) + "-" + Math.min(aS, hS);
        if (B.k === "buzz" && sc) st.ban = { sd: sc, word: "Buzzer-beater", big: "+" + pts };
        else if (B.k === "back" && sc) st.ban = { sd: sc, word: "Back from " + B.n + " down", big: hi };
        else if (B.k === "lead" && sc) st.ban = { sd: sc, word: l1 ? "Takes the lead" : "Ties it", big: hi };
        else if (B.k === "run" && sc) st.ban = { sd: sc, word: B.w + " run" };
        else if (B.k === "up" && sc) { st.ban = { sd: sc, word: "Up " + B.n, big: hi }; st.lines = st.lines.filter(function (l) { return l !== "The lead hits 20"; }); }
        else if (B.k === "cut" && sc) st.ban = { sd: sc, word: "Down " + B.n + ", now " + B.m, big: hi };
        else if (B.k === "hot" && sc && A) st.ban = { sd: sc, word: B.n + " in the " + hpPerName(lg, B.per, true), sub: fdShort(A) };
        else if (B.k === "clutch" && sc) st.ban = { sd: sc, word: l1 === sc ? "Goes up " + m1 : "Cuts it to " + m1, big: hi };
        else if (B.k === "stop" && bsd) st.ban = { sd: bsd, word: bw.k === "blk" ? "Late block" : "Late steal" };
        else if (B.k === "miss" && psd0) st.ban = { sd: psd0, word: B.win ? "Misses for the win" : "Misses for the tie" };
      }
      // football's steps (4.42.1), for basketball: a basket that ties it or takes the lead in the last 2 minutes or overtime stands out most (td), the
      // moments that built the game (a run, a big lead, a hot quarter) are a thin strip (big), everything else sits between (sc)
      if (st.ban) st.ban.lv = sc && l0 !== l1 && l1 !== (sc === "away" ? "home" : "away") && (per > reg || per === reg && hpSecs((pl.clock || {}).displayValue) <= 120) ? "td" : /^(run|up|cut|hot)$/.test((TG.big[pid] || {}).k) ? "big" : "sc";
      // what came just before, for the next basket: an offensive rebound (second chance) or a turnover (points off it)
      var ty0 = String((pl.type || {}).text || ""), psd = sideOf[String((pl.team || {}).id || "")] || "";
      if (/offensive.*rebound/i.test(ty0 + " " + tx) && psd) EV = { k: "oreb", sd: psd, t: t }; else if (rd && rd.kind === "turn" && /^(to|tofoul|stl)$/.test(rd.k) && psd) EV = { k: "to", sd: psd, t: t }; else if (shot || isFT || /rebound|timeout|foul/i.test(ty0)) { if (!(isFT && EV && EV.k === "oreb")) EV = null; }
      if (pts > 0 && sc) LS = { sd: sc, t: t };
      if (st.ban || st.tag || st.lines.length) out[pid] = st;
      pa = aS; ph = hS;
    });
    return out;
  }
  function hpFeed(body, g, sum, anchor, aTop, sc) {
    var comp = ((sum.header || {}).competitions || [])[0] || {}, cst = comp.status || {}, st = cst.type || {}, sideOf = {}, scoreOf = {}, recOf = {}, lines = {};
    (comp.competitors || []).forEach(function (k) { var id = String((k.team || {}).id || ""), sd = k.homeAway === "home" ? "home" : "away"; sideOf[id] = sd; scoreOf[sd] = k.score; recOf[sd] = ((k.record || [])[0] || {}).summary || ""; lines[sd] = (k.linescores || []).map(function (l) { return l.displayValue != null ? l.displayValue : l.value; }); });
    var plays = hwFold(hpOrder((sum.plays || []).filter(function (p) { return p && (p.id || p.sequenceNumber); }))), ix = hpIndex(sum), over = st.state === "post", lg = g.league;
    var TG = hpTags(plays, sum, g, sideOf, ix), story = {}; try { story = hpStory(plays, g, sideOf, ix, TG); } catch (e) { story = {}; }
    var tags = TG.tags, per = Number(cst.period) || 0, det = String(st.shortDetail || st.detail || "");
    var brk = /half|end of/i.test(det);
    // the score bar: badges, records, the score (held until the scoring play is in the feed) and the clock
    var shown = fdSumScore(g.id, sum); if (shown) { scoreOf.away = shown.a; scoreOf.home = shown.h; }
    var bug = el("div", "fd-bug"), aS = Number(scoreOf.away), hS = Number(scoreOf.home);
    ["away", "mid", "home"].forEach(function (sd) {
      if (sd === "mid") { var mid = el("div", "fd-mid");
        var ht = !over && fdIsHT(det, lg);  /* 3.70.0: a red dot and HT at halftime */
        var ck = el("span", "fd-ck");  /* 3.75.2 (DJ): the quarter sits on the clock's line, not under it */
        if (ht) mid.appendChild(fdHT("b")); else { if (!over && st.state !== "pre") ck.appendChild(el("i", null, per ? hpPerName(lg, per) : "")); /* 3.77.2 (DJ): the quarter reads first */ ck.appendChild(el("b", null, over ? "Final" : /^end/i.test(det) ? "End" : st.state === "pre" ? timeText(g.start) : (cst.displayClock || ""))); mid.appendChild(ck); }
        var mw = fdWatch(g, over); if (mw) mid.appendChild(mw);
        bug.appendChild(mid); return; }
      var tm = el("div", "fd-tm fd-tm-" + sd); tm.appendChild(badgeFor(abbr(g, sd), g[sd], g[sd + "Color"], g[sd + "Alt"]));
      var nm = el("b", null, recOf[sd] || ""); nm.setAttribute("aria-label", short(g, sd) + (recOf[sd] ? ", " + recOf[sd] : "")); tm.appendChild(nm); fdRkAdd(nm, g, sd);
      var scn = el("b", "fd-sc" + (over && (sd === "away" ? aS < hS : hS < aS) ? " trail" : ""), String(scoreOf[sd] != null ? scoreOf[sd] : "–"));
      if (sd === "away") { bug.appendChild(tm); bug.appendChild(scn); } else { bug.appendChild(scn); bug.appendChild(tm); }
    });
    body.appendChild(bug);
    var hdr = document.querySelector("#pane-r > header.top"); $("view-feed").style.setProperty("--fd-top", (hdr ? hdr.offsetHeight : 0) + "px");
    // the win probability gets a card of its own (the Top rated card came off in 3.161.1, DJ: Leaders covers it)
    var card = null;
    var wp = (sum.winprobability || [])[(sum.winprobability || []).length - 1];
    if (!over && wp && wp.homeWinPercentage != null) {
      if (!card) { card = el("div", "fd-field hp-top hp-wponly"); body.appendChild(card); }
      var host = card || body, hp = Math.round(wp.homeWinPercentage * 100), ap = 100 - hp, wr = el("div", "fd-wp");
      wr.appendChild(el("span", null, abbr(g, "away") + " " + ap + "%"));
      var bar = el("span", "fd-wpb"), ba = el("i"), bh = el("i"); ba.style.width = ap + "%"; ba.style.background = fdTint(g, "away"); bh.style.width = hp + "%"; bh.style.background = fdTint(g, "home"); bar.appendChild(ba); bar.appendChild(bh); wr.appendChild(bar);
      wr.appendChild(el("span", null, hp + "% " + abbr(g, "home")));
      wr.setAttribute("aria-label", "ESPN win probability: " + abbr(g, "away") + " " + ap + " percent, " + abbr(g, "home") + " " + hp + " percent");
      var wl = el("p", "fd-wpl", "Win probability (ESPN)"); if (card) { wr.classList.add("hp-wp1"); wl.className = "fd-wpl hp-wpl1"; wl.textContent = "Win prob. (ESPN)"; wr.insertBefore(wl, wr.firstChild); host.appendChild(wr); } else { host.appendChild(wl); host.appendChild(wr); }
    }
    // the plays, newest first: scores and big plays as cards, everything else (misses, rebounds, fouls) as one plain line; subs left out
    FD.hpOpen = FD.hpOpen || {};
    var bigOnly = !!FD.scOnly, nBig = 0, list = el("div", "fd-list"), items = 0, cap2 = bigOnly ? 1e9 : 12 * (1 + (+FD.more || 0)), fresh = FD.seen || null, seenNow = {}, total = 0;
    // a trip to the line (same shooter, same moment) shows as one card with the last free throw
    var trips = {}, tripOf = {};
    plays.forEach(function (p) { if (!hpFT(p)) return; var a = ((p.participants || [])[0] || {}).athlete || {}, k = ((p.period || {}).number) + "|" + ((p.clock || {}).displayValue) + "|" + a.id; (trips[k] = trips[k] || []).push(p); tripOf[hpPid(p)] = trips[k]; });
    // 3.67.3: a rebound right after a miss (or a block, or a missed last free throw) shares that play's box; and each player's
    // latest foul is marked when it puts them in foul trouble or out of the game (the box score's foul count is the game so far)
    var rebOf = {}, rebSkip = {}, lastFoul = {}, isReb = function (p) { return /rebound/i.test(String((p.type || {}).text || "")); };
    plays.forEach(function (p, i) { var pv = plays[i - 1], ty0 = String((p.type || {}).text || "");
      if (/foul/i.test(ty0) && !/technical/i.test(ty0)) { var fa = String((((p.participants || [])[0] || {}).athlete || {}).id || ""); if (fa) lastFoul[fa] = hpPid(p); }
      if (pv && /turnover/i.test(ty0) && /offensive foul|charge/i.test(ty0 + " " + p.text) && /foul/i.test(String((pv.type || {}).text || "")) && (p.clock || {}).displayValue === (pv.clock || {}).displayValue && (((p.participants || [])[0] || {}).athlete || {}).id === (((pv.participants || [])[0] || {}).athlete || {}).id) rebSkip[hpPid(pv)] = 1;  // ESPN lists an offensive foul twice, as the foul and as the turnover: one box
      if (!pv || !isReb(p) || ((p.period || {}).number) !== ((pv.period || {}).number)) return;
      var missed = !pv.scoringPlay && (pv.shootingPlay || hpFT(pv)); if (!missed) return;
      // the dead-ball "team rebound" ESPN logs between two free throws isn't a play: left out
      var Tp = tripOf[hpPid(pv)]; if (Tp && Tp.length > 1 && hpPid(Tp[Tp.length - 1]) !== hpPid(pv)) { if (!(p.participants || []).length) rebSkip[hpPid(p)] = 1; return; }
      rebOf[hpPid(pv)] = p; rebSkip[hpPid(p)] = 1; });
    var foulLimit = lg === "nba" || lg === "wnba" ? 6 : 5;
    var then = hpThen(hwFold(hpOrder((sum.allPlays || sum.plays || []).filter(function (p) { return p && (p.id || p.sequenceNumber); }))), ix, lg, !over);
    var plRow = function (P, k, sdF, lab, fzPid) { var psd = sideOf[P.tid] || sdF || "away", row = el("div", "fd-pl"); row.appendChild(hpJersey(g, psd, P)); var nmw = el("span", "fd-pn"); nmw.appendChild(el("b", null, fdShort(P))); nmw.appendChild(el("em", "fd-pos", lab || P.pos || abbr(g, psd))); var lnx = then(fzPid, P, k) || fdFzLine(fzPid, String(P.id || P.name || ""), hpLine(P, k)); if (lnx) nmw.appendChild(el("i", null, lnx)); row.appendChild(nmw); return row; };
    var byP = {}, order = []; plays.forEach(function (p) { var n = Number((p.period || {}).number) || 0; if (!byP[n]) { byP[n] = []; order.push(n); } byP[n].push(p); });
    fdFzStart(g);
    for (var oi = order.length - 1; oi >= 0 && items < cap2; oi--) {
      var pn = order[oi], ps = byP[pn].slice().reverse(), isCur = !over && pn === per && !brk;
      for (var pi = 0; pi < ps.length && items < cap2; pi++) {
        var pl = ps[pi], rd = hpRead(pl, ix), pid = hpPid(pl), isNew = !!(fresh && !fresh[pid]), ck = String((pl.clock || {}).displayValue || ""); seenNow[pid] = 1; total++;
        if (rd.P) fdFzMark(String(rd.P.id || rd.P.name || ""), pid); if (rd.P2) fdFzMark(String(rd.P2.id || rd.P2.name || ""), pid);
        var T = tripOf[pid], tg = tags[pid], raw = rd.desc || String(pl.text || "").replace(/\s+/g, " ").trim();
        if (T && T.length > 1) {
          if (hpPid(T[T.length - 1]) !== pid) continue;
          var made = T.filter(function (x) { return x.scoringPlay; }).length, n3 = T.length;
          rd.big = true; rd.kind = made ? "score" : "miss"; rd.k = "ft"; rd.minor = "Missed FTs";
          rd.title = made === n3 ? (n3 === 2 ? "Both free throws good" : "All " + n3 + " free throws good") : made ? "Makes " + made + " of " + n3 + " free throws" : "Misses " + n3 + " free throws";
          raw = T.map(function (x, i) { var t3 = String(x.text || "").replace(/\s+/g, " ").trim(), nm3 = rd.P && rd.P.name; return i && nm3 && t3.indexOf(nm3 + " ") === 0 ? t3.slice(nm3.length + 1) : t3; }).join(", ");
          var tm2 = [], tseen = {}; T.forEach(function (x) { (tags[hpPid(x)] || []).forEach(function (y) { if (!tseen[y.t]) { tseen[y.t] = 1; tm2.push(y); } }); }); var runs = tm2.filter(function (y) { return /-0 run$/.test(y.t); }); if (runs.length > 1) tm2 = tm2.filter(function (y) { return !/-0 run$/.test(y.t) || y === runs[runs.length - 1]; });  // one run tag per trip: the latest
          tg = tm2.length ? tm2.slice(0, 3) : null;
        }
        if (rd.minor === "Sub" || rebSkip[pid] || /^no violation/i.test(String((pl.type || {}).text || ""))) continue;  // subs are left out; a rebound that follows a miss is on the miss's box
        try { hwFix(rd, pl, ix, T, plays); } catch (e) {}  if (rd.say) raw = rd.say;  // the play in a full sentence (144-hoops-words.js)
        // 3.146.0 Big plays (football's Scoring, for basketball); only the moments hpTags marks big (its rules: 3.326.0)
        if (bigOnly && !(TG.big[pid] || (T && T.some(function (x) { return TG.big[hpPid(x)]; })))) continue;
        if (bigOnly) nBig++;
        items++;
        var gray = /^(miss|foul|to|end)$/.test(rd.kind), rb = rebOf[pid], rbR = rb ? hpRead(rb, ix) : null;
        if ((rd.kind === "foul" || rd.k === "tofoul") && rd.P && lastFoul[rd.P.id] === pid) { var pf = parseFloat((rd.P.st || {}).PF) || 0, ft0 = pf >= foulLimit ? "Fouled out" : pf === foulLimit - 1 ? "Foul trouble" : ""; if (ft0) tg = (tg || []).concat([{ t: ft0, c: "" }]); }
        var sd2 = sideOf[String((pl.team || {}).id || "")] || "";
        if ((rd.k === "stl" || (rd.k === "blk" && rd.P2)) && rd.P && sideOf[String(rd.P.tid || "")]) sd2 = sideOf[String(rd.P.tid)];  /* a block too (DJ said yes, Nov 17): with P2 set, P is the blocker */  /* DJ, Nov 17: ESPN files a steal under the team that lost the ball; the box is the stealer's, so it takes that team's color and label */
        // the play's story (hpStory): a trip to the line takes the banner and lines of any of its free throws
        var sty = story[pid] || null; if (T && T.length > 1) { sty = { lines: [], ban: null }; T.forEach(function (x) { var s0 = story[hpPid(x)]; if (!s0) return; if (s0.ban) sty.ban = s0.ban; s0.lines.forEach(function (l) { if (/has scored .* last \d+$/.test(l)) sty.lines = sty.lines.filter(function (o) { return !/has scored .* last \d+$/.test(o); }); if (sty.lines.indexOf(l) < 0) sty.lines.push(l); }); }); }
        if (sty && sty.tag) tg = (tg || []).concat([sty.tag]).slice(0, 3);
        if (sty && sty.ban && tg) { tg = tg.filter(function (x) { return !/Lead change|Tie game|-0 run$|Buzzer-beater/.test(x.t) && !(sty.ban.word === "Big swing" && /^\+\d+% /.test(x.t)); }); if (!tg.length) tg = null; }
        var c2 = el("div", "fd-play hp-play" + (rd.kind ? " fd-k-" + rd.kind : "") + (isNew ? " fd-new" : "") + (sty && sty.ban ? " fd-moment" + (sty.ban.lv ? " fd-lv-" + sty.ban.lv : "") : "")); c2.setAttribute("data-id", pid);
        if (sty && sty.ban) { c2.appendChild(fdBanner(g, sty.ban)); c2.style.setProperty("--fd-lv", fdTint(g, sty.ban.sd)); }
        if (sd2 && rd.kind !== "to" && rd.kind !== "end") { var tnt = fdTint(g, sd2); c2.style.setProperty("--hp-team", tnt); c2.style.setProperty("--fd-team", tnt); }  /* --fd-team: a made basket takes its team's color, like every other sport (DJ, Jan 1, 2027) */
        var ph = el("div", "fd-ph"); ph.appendChild(el("span", null, hpPerName(lg, pn) + " " + ck + (sd2 ? " · " + abbr(g, sd2) : "")));
        /* 3.161.1 (DJ: "the game score is somewhat repetitive"): a banner that already shows the score ("Takes the lead, 70-68") leaves it off the line under it */
        if (!(sty && sty.ban && /^\d+-\d+$/.test(String(sty.ban.big || "")))) ph.appendChild(el("span", "fd-psc", abbr(g, "away") + " " + (pl.awayScore != null ? pl.awayScore : "") + "  " + abbr(g, "home") + " " + (pl.homeScore != null ? pl.homeScore : ""))); c2.appendChild(ph);
        if (tg) { var tw = el("div", "fd-tags"); tg.forEach(function (x) { tw.appendChild(el("span", "fd-tag" + (x.c ? " " + x.c : ""), fdTagText(x.t))); }); if (ph.querySelector(".fd-psc")) c2.appendChild(tw); else c2.insertBefore(tw, ph); }  /* no score on the top line (the banner has it): the tags start there, beside the clock */
        var ttl = fdTitle(rd.title); c2.appendChild(ttl);
        // 3.161.2 (DJ: "I don't like the +2 and +3"): the points stamp beside a made basket's headline is gone
        // the gray and red boxes say it in the headline and the player's line; ESPN's sentence is kept where it adds something
        if (raw && raw !== rd.title && (!gray || (!rd.P && rd.kind === "miss" && !rd.reb))) c2.appendChild(el("p", "fd-px", raw));
        if (sty && sty.lines.length) c2.appendChild(el("p", "fd-story", sty.lines.join(" · ")));
        if (rd.P) c2.appendChild(plRow(rd.P, rd.k, sd2, "", pid));

        if (rd.P2) c2.appendChild(plRow(rd.P2, rd.k2, sd2, rd.l2, pid));
        if (rbR) { if (rbR.P) c2.appendChild(plRow(rbR.P, "reb", "", rbR.off ? "offensive rebound" : "rebound", hpPid(rb))); else { var rsd = sideOf[String((rb.team || {}).id || "")] || ""; c2.appendChild(el("p", "fd-px hp-treb", "Team rebound" + (rsd ? ", " + abbr(g, rsd) : ""))); } }
        list.appendChild(c2);
      }
    }
    if (!plays.length) list.appendChild(el("p", "pv-none", st.state === "pre" ? "Plays show up here once the game tips off." : "No plays yet."));
    if (bigOnly && plays.length && !nBig) list.appendChild(el("p", "pv-none", over ? "No big plays in this one." : "No big plays yet."));
    fdAgo(list, sum, st.state === "in", g);
    if (plays.length) { var fb = list.querySelector(".fd-bar"); if (!fb) { fb = el("div", "fd-bar"); fb.appendChild(el("p", "fd-ago", "")); list.insertBefore(fb, list.firstChild); }
      try { hrHook(list, g, plays, sideOf, ix, !over, function (id) { var t = tripOf[id]; return t ? hpPid(t[t.length - 1]) : id; }); } catch (e) {}
      fb.appendChild(fdScoringBtn("Big plays"));  // ffOrder (157-feed-filter.js) puts the row in order
      fdLdHook(list, g, sum); }
    body.appendChild(list);
    fdMoreRow(list, !bigOnly && plays.length > total, bigOnly);
    body.appendChild(el("p", "pv-at fd-at", over ? "Final" : "Updates every few seconds while this page is open"));
    fdFzEnd();
    FD.seen = Object.assign(FD.seen || {}, seenNow);
    fdSettle(body, g, anchor, aTop, sc);
  }
  // the feed's box score (3.40.3), from the same ESPN summary the feed already has. Since 3.162.0 it opens from the Box score button (fdLdHook in 145), not under the plays
  function feedBox(g, sum) {
    if (!boxShown(g)) return null;
    var b = null; try { b = bxNorm(g.league, sum.boxWas || sum, null); } catch (e) { b = null; }
    if (!b || !b.teams || !b.teams.length) return null;
    var w = el("div", "fd-box"); w.setAttribute("data-id", "box"); w.appendChild(el("h3", "fd-boxh", BX_SPORT[g.league] === "soccer" ? "Lineup" : "Box score"));
    var pl = null; try { pl = bxPlayers(g, b, true, false); } catch (e) { pl = null; } if (!pl) return null;
    w.appendChild(pl);
    w.addEventListener("click", function () { setTimeout(function () { if (state.view !== "feed") return;
      // 3.66.9: redrawing keeps your place (on the unfolded Duo the page jumped back to the top)
      var sc = isDuo ? $("pane-r") : null, y = sc ? sc.scrollTop : (window.scrollY || 0); renderFeed(); if (sc) sc.scrollTop = y; else window.scrollTo(0, y); }, 0); }, true);  // "Show all players" and the team switch redraw this page
    return w;
  }
  // a player's jersey (3.66.10, DJ): a basketball tank top in the team's color with the number on it, in place of the numbered circle
  function hpJersey(g, sd, P) { return fdFace(g, sd, P, hpJerseyOnly(g, sd, P)); }  /* 3.77.2: the headshot, with the jersey as the stand-in */
  function hpJerseyOnly(g, sd, P) {
    var c = badgeColor(g, sd) || "#555", ink = fdNumInk(c), j = el("span", "hp-jer");
    j.style.cssText = "position:relative;flex:none;width:26px;height:28px;display:grid;place-items:center";
    j.innerHTML = '<svg viewBox="0 0 24 26" width="26" height="28" style="position:absolute;inset:0" aria-hidden="true"><path d="M6.6 1H9.9Q12 5.6 14.1 1H17.4Q18 6.4 22 7.6V24.2Q22 25 21.2 25H2.8Q2 25 2 24.2V7.6Q6 6.4 6.6 1Z" fill="' + c + '" stroke="rgba(127,127,127,.7)" stroke-width="1"/></svg>';
    var nb = el("b", null, P.jer ? P.jer : ""); nb.style.cssText = "position:relative;margin-top:7px;font-size:" + (String(P.jer || "").length > 1 ? "10" : "11") + "px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;color:" + ink; j.appendChild(nb);
    j.setAttribute("aria-hidden", "true"); return j;
  }
  // one emoji in front of each big play's headline (3.66.8, DJ: "Where are the emojis?"): never inside the play text
  // 3.69.4 (DJ: a made field goal should not look like a touchdown or a hockey net, "goal posts would be great"): there is no goalpost emoji,
  // so this is Slate's own drawing, sized and placed like an emoji. Yellow uprights with a dark edge so they read on dark and on paper themes.
  function fdGoalposts() {
    var NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg"); sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("class", "fd-gp"); sv.setAttribute("aria-hidden", "true");
    [["#1b1f27", "5"], ["#F5C518", "2.8"]].forEach(function (c) { var pa = document.createElementNS(NS, "path"); pa.setAttribute("d", "M5 3.5V13H19V3.5M12 13V21"); pa.setAttribute("fill", "none"); pa.setAttribute("stroke", c[0]); pa.setAttribute("stroke-width", c[1]); pa.setAttribute("stroke-linecap", "round"); pa.setAttribute("stroke-linejoin", "round"); sv.appendChild(pa); });
    return sv;
  }
  function fdTitle(t) {
    var s = fdTitleText(t), p = el("p", "fd-pt");
    if (s.charAt(0) === "\uE0F0") { p.appendChild(fdGoalposts()); p.appendChild(document.createTextNode(s.slice(2))); } else p.textContent = s;
    return p;
  }
  function fdTitleText(t) {
    t = String(t || "");
    var e = /^three-pointer/i.test(t) ? "🎯" : /^(dunk|alley-oop)/i.test(t) ? "💥" : /^free throw good/i.test(t) ? "🏀" : /^(two-pointer|layup|jumper|hook|tip|floater|bank|fadeaway|putback|shot|jump shot|reverse|driving|turnaround|finger roll)/i.test(t) ? "🏀"
      : /^blocked/i.test(t) ? "🚫" : /^steal/i.test(t) ? "🖐️" : /^ejected/i.test(t) ? "🟥" : /^(technical|flagrant)/i.test(t) ? "⚠️" : /^(coach's challenge|replay review)/i.test(t) ? "📺"
      : /^(td:|pick six|fumble return touchdown|return touchdown|.*touchdown!?$)/i.test(t) ? "🏈" : /^field goal is good/i.test(t) ? "\uE0F0"  /* 3.69.4: stands for the goalposts drawing, see fdTitle */
      : /^field goal (missed|blocked)/i.test(t) ? "❌"
      : /^safety/i.test(t) ? "🛡️" : /^intercepted/i.test(t) ? "🧤" : /^fumble/i.test(t) ? "😬" : /sacked|^sack/i.test(t) ? "💥" : /^penalty/i.test(t) ? "🚩"
      // 3.69.0 (DJ): football's everyday plays too, where an emoji fits: a completion, a run, an incompletion, a punt, a kickoff, a good extra point
      : /^pass complete| to [A-Z][^,]*(?: for \d|, loss of|, no gain)/.test(t) ? "🎯" : /^incomplete/i.test(t) ? "❌" : / runs for | loses \d|^run\b|^[A-Z][^,]*, no gain$/.test(t) ? "🏃"
      : /^punt/i.test(t) ? "🦵" : /^kickoff/i.test(t) ? "🦶" : /^extra point.*good/i.test(t) && !/no good/i.test(t) ? "✅"
      : /timeout/i.test(t) ? "🚨" : /^(miss(ed|es) |free throw missed)/i.test(t) ? "❌" : /^(both free throws|all \d free throws|makes \d of)/i.test(t) ? "🏀" : /offensive rebound/i.test(t) ? "🔁" : /rebound/i.test(t) ? "🙌"
      : /^turnover/i.test(t) ? "↩️" : /foul/i.test(t) ? "✋" : /^end /i.test(t) ? "🔔" : /^jump ball/i.test(t) ? "⛹️" : "";
    return e ? e + " " + t : t;
  }
  // how long since the newest play came in (3.66.8, DJ: "a small timer since last live play appeared"), from ESPN's wall clock on each play;
  // shown while the game is live, ticking every second
  function fdLastAt(sum) {
    var ps = (sum.plays || []).slice(), dr = sum.drives || {}; (dr.previous || []).concat(dr.current ? [dr.current] : []).forEach(function (d) { (d && d.plays || []).forEach(function (p) { ps.push(p); }); }); (sum.commentary || []).forEach(function (c) { if (c && c.play) ps.push(c.play); });  /* soccer (3.87.0) */
    var best = 0; ps.forEach(function (p) { var t = Date.parse(p.wallclock || ""); if (t > best) best = t; });
    var lastP = ps[ps.length - 1], u = sum.scUp && sum.scUp.at > best ? sum.scUp : null;  /* soccer: a slim line newer than the last card */ return { t: u ? u.at : best, key: ps.length + "|" + (u ? "l" + u.line : lastP ? String(lastP.id || lastP.sequenceNumber || "") : "") };
  }
  // 3.68.9 (DJ: "I expect it to reset to zero after a new play arrives"): ESPN's feed runs about 40 seconds behind its own clock, so the
  // timer counts from the moment a new play shows up on this page. Only the first look at a game, before any new play, uses ESPN's time.
  var FD_AGO = {};
  function fdAgoText(t) { var s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? s + "s ago" : s < 3600 ? Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2) + " ago" : ""; }
  // 3.66.10 (DJ): it sits small at the top left, directly above the newest play, and starts again from 0 when a new play comes in
  // the buttons under the plays (3.69.1, DJ: "I should always be able to close it back"): "Show earlier plays" while there are more,
  // and "Show fewer plays" whenever the list has been opened up, which folds it back to where it started
  function fdMoreRow(list, more, scOnly) {
    if (!more && !(+FD.more > 0 && !scOnly)) return;
    var row = el("div", "fd-morerow");
    if (more) { var mb = el("button", "bets-more fd-more", "Show earlier plays"); mb.type = "button"; mb.addEventListener("click", function () { FD.more = (+FD.more || 0) + 1; renderFeed(); }); row.appendChild(mb); }
    if (+FD.more > 0 && !scOnly) { var fb = el("button", "bets-more fd-more fd-less", "Show fewer plays"); fb.type = "button"; fb.addEventListener("click", function () { FD.more = 0; renderFeed();
      var top = document.querySelector("#feed-body .fd-bar") || document.querySelector("#feed-body .fd-list"); if (top) top.scrollIntoView({ block: "center" }); }); row.appendChild(fb); }
    list.appendChild(row);
  }
  // football's Scoring button (3.69.2): on = only touchdowns, field goals and safeties. Not on basketball, where every other play scores
  function fdScoringBtn(name) {  // every sport's filter button. FD.scGoals: soccer and hockey start on goals only (157-feed-filter.js)
    var b = el("button", "fd-scf" + (FD.scOnly ? " on" : ""), name || "Scoring"); b.type = "button"; b.setAttribute("aria-pressed", FD.scOnly ? "true" : "false");
    b.addEventListener("click", function () { FD.scOnly = !FD.scOnly; FD.scGoals = FD.scOnly ? FD.id : ""; fdKeepY(renderFeed); });
    return b;
  }
  function fdAgo(list, sum, live, g) {
    var foot = BX_SPORT[g.league] === "football";
    if (!live) { if (foot && ((sum.drives || {}).previous || []).length) { var b0 = el("div", "fd-bar"); b0.appendChild(el("p", "fd-ago", "")); b0.appendChild(fdScoringBtn()); list.insertBefore(b0, list.firstChild); } return; }
    var gid = g.id, L = fdLastAt(sum), o = FD_AGO[gid];
    if (!o) o = FD_AGO[gid] = { key: L.key, t: L.t }; else if (o.key !== L.key) { o.key = L.key; o.t = Math.min(Date.now(), ((FD.keyAt || {})[gid] || {})[L.key] || Date.now()); }
    o.t = Math.min(o.t || 0, Date.now() - fdDelay(gid) * 1000);  // 4.65.6 (DJ: "it should start at 40 seconds in the timer no?"): on a delay, nothing on the page is newer than the delay  /* with a delay on, the play reached this page that long ago: the timer starts from there, not from 0 (DJ, Nov 17) */
    var t = o.t, bar = el("div", "fd-bar"), x = el("p", "fd-ago", t && Date.now() - t <= 3600000 ? "Last play " + fdAgoText(t) : ""); x.setAttribute("data-t", String(t || 0));
    bar.appendChild(x); if (foot) bar.appendChild(fdScoringBtn()); bar.appendChild(fdDelayCtl(g));  // 3.69.0: the delay control sits on the same line
    list.insertBefore(bar, list.firstChild);
    var dr = fdDelayRow(g); if (dr) list.insertBefore(dr, bar.nextSibling);
  }
  setInterval(function () { if (state.view !== "feed" || document.hidden) return; var xs = document.querySelectorAll("#feed-body .fd-ago"); for (var i = 0; i < xs.length; i++) { var t0 = +xs[i].getAttribute("data-t"); if (!t0) continue; var tx = "Last play " + fdAgoText(t0); if (xs[i].textContent !== tx) xs[i].textContent = tx; } }, 1000);
  // one emoji in front of each play tag (3.52.4, DJ's request, like News): never inside the play text
  function fdTagText(t) {
    t = String(t || "");
    var e = /^fake punt/i.test(t) ? "🎭" : /takes the lead|lead change/i.test(t) ? "🔄" : /ties it|tie game/i.test(t) ? "🤝" : /big play/i.test(t) ? "🔥" : /-0 run$/i.test(t) ? "🔥"
      : /^converted/i.test(t) ? "✅" : /^stopped/i.test(t) ? "🛑" : /^1st down/i.test(t) ? "⛓️" : /^\+\d+%/.test(t) ? "📈" : /^flag/i.test(t) ? "🚩"
      : /red zone/i.test(t) ? "🚨" : /two-minute|clutch/i.test(t) ? "⏱️" : /and-one/i.test(t) ? "💪" : /buzzer/i.test(t) ? "🚨" : /^(on fire|heating up)|straight makes$/i.test(t) ? "🔥" : /^ice cold|straight misses$/i.test(t) ? "🧊" : /^fouled out/i.test(t) ? "🚪" : /^foul trouble/i.test(t) ? "⚠️" : "";
    if (e === "🚩" && /^flag: /i.test(t)) t = t.replace(/^flag: /i, "");  // the flag says it (Dec 2026, DJ: the tag was too long)
    return e ? e + " " + t : t;
  }
