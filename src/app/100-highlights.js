  // ---- Live highlight: the one thing worth knowing about a live game right now.
  // The app scores candidates from ESPN's live summary (hot shooting, big lines and paces, runs, comebacks);
  // free rules only (no Claude): the line is worked out right here on the phone.
  var HL = {};
  function hlNum(x) { var n = parseFloat(String(x == null ? "" : x).replace("+", "")); return isNaN(n) ? 0 : n; }
  function hlMA(x) { var p = String(x || "").split("-"); return p.length === 2 ? [hlNum(p[0]), hlNum(p[1])] : [0, 0]; }
  // a finished game's closing line: past tense, nothing that only makes sense mid-game, the winner's story first
  function hlFinal(c, teams) {
    var win = null; Object.keys(teams).forEach(function (k) { if (!win || teams[k].score > win.score) win = teams[k]; });
    var out = [];
    c.forEach(function (x) {
      var k = x.key.split("|")[0], t = x.text, sc = x.score;
      if (k === "hot" || k === "run" || k === "lead") return;
      if (k === "td") {
        var m = /^(.*) has (\d+)-(\d+)-(\d+), (a triple-double|triple-double watch)$/.exec(t); if (!m) return;
        if (/watch/.test(m[5])) { t = m[1] + " finished with " + m[2] + " pts, " + m[3] + " reb and " + m[4] + " ast"; sc -= 12; }
        else t = m[1] + " finished with a triple-double: " + m[2] + " pts, " + m[3] + " reb, " + m[4] + " ast";
      }
      t = t.replace(/ are (\d+)-of-(\d+) from three/, " went $1-of-$2 from three").replace(/ are shooting /, " shot ")
        .replace(/, on pace for \d+/, "").replace(/ has (\d+) pts( in \d+ min)?/, " scored $1").replace(/ has (\d+) rebounds/, " grabbed $1 rebounds")
        .replace(/ is (\d+-\d+) from the field/, " went $1 from the field").replace(/ has thrown /, " threw ").replace(/ has a hat trick/, " had a hat trick")
        .replace(/ has two goals/, " scored twice").replace(/ has (\d+) saves and a shutout going/, " made $1 saves for the shutout").replace(/ has (\d+) saves/, " made $1 saves")
        .replace(/ leads all scorers with /, " led all scorers with ").replace(/ erased a (\d+)-point deficit/, " came back from $1 down to win");
      var f = x.facts || {};
      if (win && (f.team === win.abbr || f.team === win.name)) sc += 8;
      out.push({ key: x.key, score: sc, tone: x.tone, text: t, facts: x.facts, tm: x.tm });
    });
    return out;
  }
  // the finish: the go-ahead-for-good score, if it came in the last moments or overtime
  function hlWinner(sum, sport, lg, teams) {
    var list = (sum.scoringPlays || []).length ? sum.scoringPlays : (sum.plays || []).filter(function (p) { return p.scoringPlay; });
    var ids = Object.keys(teams), A = ids.filter(function (i) { return teams[i].side === "away"; })[0], H = ids.filter(function (i) { return teams[i].side === "home"; })[0];
    if (!list.length || !A || !H || teams[A].score === teams[H].score) return null;
    var W = teams[A].score > teams[H].score ? A : H, lead = function (p) { var a = Number(p.awayScore), h = Number(p.homeScore); return W === A ? a > h : h > a; };
    var go = null, prev = false; list.forEach(function (p) { var l = lead(p); if (l && !prev) go = p; prev = l; });
    if (!go || !prev) return null;
    var per = Number((go.period || {}).number) || 0, cdv = String((go.clock || {}).displayValue || ""), clk = Number((go.clock || {}).value);
    if (!isFinite(clk)) { var cm = /^(\d+):(\d+)/.exec(cdv); clk = cm ? Number(cm[1]) * 60 + Number(cm[2]) : /^\d+(\.\d+)?$/.test(cdv) ? Number(cdv) : NaN; }
    var coll = (LEAGUES[lg] || {}).college && lg !== "ncaaw", reg = sport === "bball" ? (coll ? 2 : 4) : sport === "football" ? 4 : sport === "hockey" ? 3 : sport === "baseball" ? 9 : 2;
    var ot = per > reg, mins = parseInt(cdv, 10) || 0;
    var lastSec = sport === "bball" ? per >= reg && clk <= 10 : sport === "football" ? per === reg && clk <= 30 : sport === "hockey" ? per === reg && clk <= 60 : false;
    var late = sport === "bball" ? per >= reg && clk <= 60 : sport === "football" ? per === reg && clk <= 120 : sport === "hockey" ? per === reg && clk <= 180 : sport === "baseball" ? per >= reg && teams[W].side === "home" : sport === "soccer" ? mins >= 85 : false;
    if (!ot && !late) return null;
    // 3.113.4 (DJ: Notre Dame "won it on Smith's 26-foot three in overtime" in a 110-100 game): a score only "won it" when the game
    // stayed close enough for it to decide it. Basketball by one possession (3 points), football by one score (8). Otherwise the
    // last lead change is just where the winner went ahead, and the line goes to the next fact (top performer and the rest)
    var margin = Math.abs(Number(teams[A].score) - Number(teams[H].score));
    if (sport === "bball" && margin > 3 || sport === "football" && margin > 8) return null;
    var nm = function (x) { return String(x || "").trim().replace(/^[A-Z]\.\s*/, ""); };
    var tx = String(go.text || ""), what;
    if (sport === "football") {
      var m1 = /^(.+?) pass to (.+?) for (\d+) yds?/i.exec(tx), m2 = /^(.+?) run for (\d+) yds?/i.exec(tx), m3 = /^(.+?) (\d+) (?:yd|yard) (?:FG|field goal)/i.exec(tx);
      what = m1 ? nm(m1[1]) + "'s " + m1[3] + "-yd TD pass to " + nm(m1[2]) : m2 ? nm(m2[1]) + "'s " + m2[2] + "-yd TD run" : m3 ? nm(m3[1]) + "'s " + m3[2] + "-yd field goal" : "";
      var ln = function (x) { return nm(String(x || "").replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "").split(" ").slice(-1)[0]); };
      var f1 = /^(.+?) (\d+) Yd pass from (.+?)(?:\s*\(|$)/i.exec(tx), f2 = /^(.+?) (\d+) Yd (?:Run|Rush)/i.exec(tx), f3 = /^(.+?) (\d+) Yd Field Goal/i.exec(tx), f4 = /^(.+?) (\d+) Yd (Fumble|Interception|Punt|Kickoff) Return/i.exec(tx);
      if (!what) what = f1 ? ln(f1[3]) + "'s " + f1[2] + "-yd TD pass to " + ln(f1[1]) : f2 ? ln(f2[1]) + "'s " + f2[2] + "-yd TD run" : f3 ? ln(f3[1]) + "'s " + f3[2] + "-yd field goal" : f4 ? ln(f4[1]) + "'s " + f4[2] + "-yd " + f4[3].toLowerCase() + " return TD" : "";
    } else if (sport === "bball") {
      var mb = /^(.+?) makes (.+)$/i.exec(tx);
      if (mb) { var sh = mb[2].toLowerCase(), ft = (/(\d+)-foot/.exec(sh) || [])[1], shot = /free throw/.test(sh) ? "free throw" + (/(\d) of (\d)/.test(sh) ? "s" : "") : /three point/.test(sh) ? "three" : /dunk/.test(sh) ? "dunk" : /layup/.test(sh) ? "layup" : /tip/.test(sh) ? "tip-in" : /hook/.test(sh) ? "hook shot" : "jumper";
        what = nm(mb[1].replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "").split(" ").slice(-1)[0]) + "'s " + (ft && shot !== "dunk" && shot !== "layup" && shot.indexOf("free") < 0 ? ft + "-foot " : "") + shot; }
    } else if (sport === "hockey") {
      var sc0 = (go.participants || []).filter(function (x) { return x.type === "scorer"; })[0] || (go.participants || [])[0];
      what = sc0 ? nm(((sc0.athlete || {}).shortName) || ((sc0.athlete || {}).displayName)) + "'s goal" : "";
    } else if (sport === "soccer") {
      var ath = (((go.participants || [])[0] || {}).athlete || {}); what = ath.displayName ? nm(ath.lastName || ath.displayName) + "'s goal" : "";
    }
    if (!what) { what = tx.replace(/\s*\(.*?\)\s*/g, " ").replace(/,?\s*for a TD/i, "").trim(); if (what.length > 70) what = what.slice(0, 68) + "…"; what = what ? "this: " + what : ""; }
    var tn = teams[W].short || teams[W].name, when = ot ? (sport === "soccer" ? " in extra time" : " in overtime") : sport === "baseball" ? " in the bottom of the " + per + (per === 9 ? "th" : "th") : sport === "soccer" ? " in the " + mins + "th minute" : " with " + cdv + " left";
    var text = what ? tn + " won it on " + what + when : tn + " won it" + when;
    if (sport === "baseball") text = tn + " walked it off" + (what ? " on " + what.replace(/^this: /, "") : "") + when;
    return { k: W + "|" + per, team: tn, text: text, sc: lastSec ? 80 : ot ? 72 : 66 };
  }
  function hlCompute(lg, sum) {
    var sport = BX_SPORT[lg], head = ((sum.header || {}).competitions || [])[0] || {}, st = ((head.status || {}).type || {});
    var done = st.state === "post";
    if (st.state !== "in" && !done) return null;
    var period = (head.status || {}).period || 0, teams = {}, c = [], lead1 = null, ctxP = {}, ctxT = {};
    (head.competitors || []).forEach(function (k) { var tm = k.team || {}; teams[String(tm.id)] = { abbr: tm.abbreviation || "", full: tm.displayName || "", name: tm.shortDisplayName || tm.displayName || "", short: tm.location || tm.shortDisplayName || "", nick: tm.nickname || tm.name || "", side: k.homeAway, score: hlNum(k.score) }; });
    var tid = Object.keys(teams);
    // tm: the one team a line is about (a player's team, or the team it names), shown in front of it on the slate
    var curTm = "", tmOf = function (f) { if (curTm) return curTm; var n = f && f.team; if (!n) return ""; for (var i in teams) if (teams[i].name === n || teams[i].abbr === n || teams[i].short === n || i === String(n)) return teams[i].abbr; return ""; };
    function add(key, score, tone, text, facts) { c.push({ key: key, score: score, tone: tone, text: text, facts: facts, tm: tmOf(facts) }); }
    var box = sum.boxscore || {}, hkP = {}, liveSc = null, bestP = {}, plStory = null;
    // 3.139.1: "Suárez (2)" -> "Suárez has scored twice"; "Barkov and Reinhart" -> "Barkov and Reinhart have scored" (past tense once it's over)
    var scoredTx = function (names) { if (/,| and /.test(names)) return names + (done ? " scored" : " have scored");
      var m0 = /^(.*) \((\d)\)$/.exec(names), n0 = m0 ? +m0[2] : 1, nm0 = m0 ? m0[1] : names;
      return nm0 + (n0 >= 3 ? (done ? " had a hat trick" : " has a hat trick") : n0 === 2 ? (done ? " scored twice" : " has scored twice") : (done ? " scored" : " has scored")); };
    // 3.139.1 (DJ: "Basketball games should show best player and stats from each team"): each team's best player so far, by sport
    // 4.12.4 (DJ, Dec 29: "box office should always be honored when listed a teams 'best' player"): who that is comes from Box Office's
    // ratings (boRows, 143-quick-final.js). sc only picks between one player's own lines (a back's rushing or receiving), orders
    // players Box Office leaves off, and tells when the line changed
    var boBy = {}, boTop = {}; boRows({ league: lg }, sum).forEach(function (x) { if (!boBy[x.id]) boBy[x.id] = x; if (!boTop[x.tid]) boTop[x.tid] = x; });
    var best = function (k, sc, tx, id) { var r = boBy[String(id)], rk = r ? r.score : -1e6, b0 = bestP[k]; if (!b0 || rk > b0.rk || rk === b0.rk && sc > b0.sc) bestP[k] = { sc: sc, rk: rk, tx: tx, id: String(id || "") }; };
    // team shooting (basketball)
    var tsAll = {};   // each team's box-score totals by team id (3.144.2, for how a finished game went)
    (box.teams || []).forEach(function (bt) {
      var t = teams[String((bt.team || {}).id)]; if (t) { var m0 = {}; (bt.statistics || []).forEach(function (x) { m0[x.name] = x.displayValue; }); tsAll[String((bt.team || {}).id)] = m0; }
      if (!t || sport !== "bball") return;
      var m = {}; (bt.statistics || []).forEach(function (x) { m[x.name] = x.displayValue; });
      var three = hlMA(m["threePointFieldGoalsMade-threePointFieldGoalsAttempted"]), fg = hlMA(m["fieldGoalsMade-fieldGoalsAttempted"]);
      ctxT[t.abbr] = "FG " + fg.join("-") + ", 3PT " + three.join("-") + (m.turnovers ? ", TO " + m.turnovers : "") + (m.totalRebounds ? ", REB " + m.totalRebounds : "");
      if (three[1] >= 6 && three[0] / three[1] >= 0.6) add("3hot|" + t.abbr + "|" + three[0], 30 + three[0] * 3 + (three[0] / three[1]) * 20, 1, t.name + " are " + three[0] + "-of-" + three[1] + " from three", { team: t.name, threes: three.join("-") });
      if (three[1] >= 14 && three[0] / three[1] <= 0.2) add("3cold|" + t.abbr + "|" + Math.floor(three[1] / 4), 28 + three[1], -1, t.name + " are " + three[0] + "-of-" + three[1] + " from three", { team: t.name, threes: three.join("-") });
      if (fg[1] >= 30 && fg[0] / fg[1] <= 0.34) add("fgcold|" + t.abbr + "|" + Math.floor(fg[1] / 10), 30, -1, t.name + " are shooting " + Math.round(100 * fg[0] / fg[1]) + "% (" + fg.join("-") + ")", { team: t.name, fg: fg.join("-") });
      if (fg[1] >= 25 && fg[0] / fg[1] >= 0.62) add("fghot|" + t.abbr + "|" + Math.floor(fg[1] / 10), 32, 1, t.name + " are shooting " + Math.round(100 * fg[0] / fg[1]) + "% (" + fg.join("-") + ")", { team: t.name, fg: fg.join("-") });
    });
    // players
    (box.players || []).forEach(function (tp) {
      var tkey = String((tp.team || {}).id), t = teams[tkey] || { abbr: "" }, tFor = teams[tkey] ? " for " + teams[tkey].abbr : "";   // 3.141.1: by abbreviation, so the slate always finds the team (hlRows)
      curTm = t.abbr || "";
      (tp.statistics || []).forEach(function (grp) {
        var lab = grp.labels || [], gname = String(grp.name || "").toLowerCase();
        (grp.athletes || []).forEach(function (a) {
          var s2 = {}; lab.forEach(function (l, i) { s2[l] = (a.stats || [])[i]; });
          var nm = (a.athlete || {}).displayName || "", sh = (a.athlete || {}).shortName || nm, id = (a.athlete || {}).id || nm;
          if (sport === "bball") {
            var pts = hlNum(s2.PTS), min = hlNum(String(s2.MIN || "0").split(":")[0]), reb = hlNum(s2.REB), ast = hlNum(s2.AST), fg = hlMA(s2.FG), th = hlMA(s2["3PT"]);
            if (pts > 0 && tFor) { var xs = [pts + " pts"]; if (reb >= 5) xs.push(reb + " reb"); if (ast >= 5) xs.push(ast + " ast");
              best(tkey, pts + (reb + ast) / 100, nm + (done ? " had " : " has ") + (xs.length > 1 ? xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1] : xs[0]) + " (" + fg.join("-") + " FG)" + tFor, id); }
            (ctxP[t.abbr] = ctxP[t.abbr] || []).push({ n: sh, pts: pts, l: pts + "p " + reb + "r " + ast + "a " + fg.join("-") + " FG " + th.join("-") + " 3PT " + min + "m" });
            if (pts >= 8 && (!lead1 || pts > lead1.pts)) lead1 = { pts: pts, nm: nm, id: id, abbr: t.abbr, line: pts + " pts, " + reb + " reb, " + ast + " ast, " + fg.join("-") + " FG" };
            // a hot start: lots of points in few minutes (catches a college scorer going off early)
            if (pts >= 10 && min > 0 && pts / min >= 0.85 && pts < 20) add("hot|" + id + "|" + Math.floor(pts / 4), 30 + pts * 1.4 + (pts / min) * 10, 1, nm + " has " + pts + " pts in " + min + " min (" + fg.join("-") + " FG" + (th[0] >= 2 ? ", " + th.join("-") + " 3PT" : "") + ")", { player: nm, team: t.abbr, line: pts + " pts in " + min + " min, " + fg.join("-") + " FG, " + th.join("-") + " 3PT" });
            if (pts >= 20) {
              var pace = min >= 8 ? Math.round(pts / min * 36) : 0, txt = nm + " has " + pts + " pts" + (min ? " in " + min + " min" : "") + " (" + fg.join("-") + " FG" + (th[0] >= 3 ? ", " + th[0] + " threes" : "") + ")";
              if (pace >= 45 && pts < 45) txt += ", on pace for " + pace;
              add("pts|" + id + "|" + Math.floor(pts / 5), pts * 1.6 + Math.max(0, pace - 35) * 0.8 + (pts >= 50 ? 40 : pts >= 40 ? 15 : 0), 1, txt, { player: nm, team: t.abbr, line: pts + " pts, " + reb + " reb, " + ast + " ast, " + min + " min, " + fg.join("-") + " FG, " + th.join("-") + " 3PT" });
            }
            var dbl = [pts, reb, ast].filter(function (v) { return v >= 10; }).length, near = [pts, reb, ast].filter(function (v) { return v >= 7; }).length;
            if (near === 3) add("td|" + id + "|" + dbl, 34 + dbl * 8, 1, nm + " has " + pts + "-" + reb + "-" + ast + (dbl === 3 ? ", a triple-double" : ", triple-double watch"), { player: nm, team: t.abbr, line: pts + " pts, " + reb + " reb, " + ast + " ast" });
            if (reb >= 15) add("reb|" + id + "|" + Math.floor(reb / 3), reb * 2, 1, nm + " has " + reb + " rebounds", { player: nm, line: reb + " reb" });
            if (fg[1] >= 9 && fg[0] / fg[1] <= 0.2) add("cold|" + id + "|" + Math.floor(fg[1] / 3), 24 + fg[1], -1, nm + " is " + fg.join("-") + " from the field", { player: nm, team: t.abbr, line: pts + " pts, " + fg.join("-") + " FG" });
          } else if (sport === "football") {
            var yds = hlNum(s2.YDS), td = hlNum(s2.TD);
            if (tFor && yds > 0 && /^(passing|rushing|receiving)$/.test(gname)) { var tdT = td ? " and " + (td === 1 ? "a TD" : td + " TD") : "";
              best(tkey, gname === "passing" ? yds * 0.5 + td * 20 - hlNum(s2.INT) * 10 : yds + td * 20, nm + (done ? " had " : " has ") + yds + " " + gname + " yds" + tdT + tFor, id); }
            if (gname === "passing" && (yds >= 275 || td >= 3)) add("pass|" + id + "|" + Math.floor(yds / 50) + td, yds / 8 + td * 8, 1, nm + " " + yds + " passing yds, " + td + " TD", { player: nm, line: (s2["C/ATT"] || "") + ", " + yds + " yds, " + td + " TD, " + (s2.INT || 0) + " INT" });
            if (gname === "passing" && hlNum(s2.INT) >= 3) add("int|" + id + "|" + s2.INT, 40, -1, nm + " has thrown " + s2.INT + " interceptions", { player: nm, line: s2.INT + " INT" });
            if ((gname === "rushing" || gname === "receiving") && (yds >= 125 || td >= 2)) add(gname + "|" + id + "|" + Math.floor(yds / 25) + td, yds / 5 + td * 8, 1, nm + " " + yds + " " + (gname === "rushing" ? "rushing" : "receiving") + " yds" + (td ? ", " + td + " TD" : ""), { player: nm, line: yds + " yds, " + td + " TD" });
          } else if (sport === "baseball") {
            if (tFor && (gname || String(grp.type || "").toLowerCase()) === "batting") { var hh = hlNum(s2.H), ab = hlNum(s2.AB), hr = hlNum(s2.HR), rbi = hlNum(s2.RBI);
              if (hh >= 1) best(tkey, hh * 10 + hr * 25 + rbi * 8, nm + (done ? " went " : " is ") + hh + "-for-" + ab + (hr ? ", " + (hr === 1 ? "a HR" : hr + " HR") : "") + (rbi ? ", " + rbi + " RBI" : "") + tFor, id); }
            if (tFor && (gname || String(grp.type || "").toLowerCase()) === "pitching") { var ip = parseFloat(s2.IP) || 0, kk = hlNum(s2.K), er = hlNum(s2.ER);
              if (ip >= 5) best(tkey, ip * 8 + kk * 4 - er * 10, nm + (done ? " had " : " has ") + kk + " K in " + s2.IP + " IP (" + er + " ER)" + tFor, id); }
          } else if (sport === "hockey") {
            var g2 = hlNum(s2.G), sv = hlNum(s2.SV), a2 = hlNum(s2.A), ln = (a.athlete || {}).lastName || String(nm).split(" ").slice(-1)[0];
            if (g2 || a2) (hkP[t.abbr] = hkP[t.abbr] || []).push({ n: ln, g: g2, a: a2, id: id });
            if (sv >= 15 && hlNum(s2.GA) === 0 && sv < 30 && !done) add("so|" + id + "|" + Math.floor(sv / 5), 26 + sv, 1, ln + " has " + sv + " saves and a shutout going", { player: nm, line: sv + " saves, 0 GA" });
            if (g2 >= 2) add("g|" + id + "|" + g2, g2 * 22, 1, nm + (g2 >= 3 ? " has a hat trick" : " has two goals"), { player: nm, line: g2 + " goals" });
            if (sv >= 30) add("sv|" + id + "|" + Math.floor(sv / 5), sv, 1, nm + " has " + sv + " saves" + (hlNum(s2.GA) === 0 ? " and a shutout going" : ""), { player: nm, line: sv + " saves, " + s2.GA + " GA" });
          }
        });
      });
    });
    curTm = "";
    // football: a team's best by Box Office can be a defender (sacks, tackles, interceptions), who has no yards line above
    if (sport === "football") Object.keys(boTop).forEach(function (i) {
      var x = boTop[i], T = teams[i], s3 = x.st || {}; if (!T || bestP[i] && bestP[i].id === String(x.id)) return;
      var tk = hlNum(s3["defensive.TOT"]), sk = hlNum(s3["defensive.SACKS"]), it = hlNum(s3["interceptions.INT"]), bt = [];
      if (it) bt.push(it + " INT"); if (sk) bt.push(sk + (sk === 1 ? " sack" : " sacks")); if (tk) bt.push(tk + " tackles");
      if (bt.length) bestP[i] = { sc: x.score, rk: x.score, id: String(x.id), tx: x.name + (done ? " had " : " has ") + (bt.length > 1 ? bt.slice(0, -1).join(", ") + " and " + bt[bt.length - 1] : bt[0]) + " for " + T.abbr };
    });
    // Dec 22, 2026 (Omaha-Howard, Dec 21, had no line): a final can reach the phone before ESPN's player box does. The same
    // answer already names each team's leader with his numbers from this game, so the line is built from those until it comes
    if (done && /^(bball|football)$/.test(sport)) (sum.leaders || []).forEach(function (tl) {
      var i = String((tl.team || {}).id), T = teams[i]; if (!T || bestP[i]) return;
      (tl.leaders || []).forEach(function (l) {
        var x = (l.leaders || [])[0] || {}, n = (x.athlete || {}).displayName, d = String(x.displayValue || ""), v = hlNum(d), m = /^(passing|rushing|receiving)Yards$/.exec(l.name || ""); if (!n) return;
        if (sport === "bball" && l.name === "points" && v > 0 && v <= T.score) { var f = /(\d+)\/(\d+) FG/.exec(x.summary || ""); best(i, v, n + " had " + v + " pts" + (f ? " (" + f[1] + "-" + f[2] + " FG)" : "") + " for " + T.abbr); }
        if (sport === "football" && m) { var y = hlNum((/(\d+) YDS/.exec(d) || [])[1]), td = hlNum((/(\d+) TD/.exec(d) || [])[1]);
          if (y > 0) best(i, (m[1] === "passing" ? y * 0.5 : y) + td * 20, n + " had " + y + " " + m[1] + " yds" + (td ? " and " + (td === 1 ? "a TD" : td + " TD") : "") + " for " + T.abbr); }
      });
    });
    // hockey: who scored, multi-point nights, the shots and the power play (no score or clock in the line)
    if (sport === "hockey" && tid.length === 2) {
      var hT = function (i) { return "the " + teams[i].name; }, abbrId = {}; tid.forEach(function (i) { abbrId[teams[i].abbr] = i; });
      var andL = function (xs) { return xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]; };
      tid.forEach(function (i) {
        var ps = (hkP[teams[i].abbr] || []), sc0 = ps.filter(function (x) { return x.g; }).sort(function (x, y) { return y.g - x.g; });
        if (sc0.length) { var ng = sc0.reduce(function (n, x) { return n + x.g; }, 0), names = sc0.map(function (x) { return x.n + (x.g >= 2 ? " (" + x.g + ")" : ""); });
          add("hksc|" + i + "|" + ng, 36 + ng * 6, 1, andL(names) + (done ? " scored for " : (sc0.length === 1 && sc0[0].g === 1 ? " has scored for " : " have scored for ")) + hT(i), { team: teams[i].name }); }
        ps.forEach(function (x) { var pts = x.g + x.a; if (pts >= 3) add("hkpts|" + x.id + "|" + pts, 40 + pts * 8, 1, x.n + (done ? " had " : " has ") + pts + " points (" + x.g + " G, " + x.a + " A)", { player: x.n, team: teams[i].name });
          else if (x.a >= 2 && !x.g) add("hka|" + x.id + "|" + x.a, 34, 1, x.n + (done ? " set up two goals" : " has two assists"), { player: x.n }); });
      });
      // 3.134.6 (DJ: "In games like soccer and hockey, I want the live one-liners to always show the teams' goal scorers"):
      // every scorer for each team (away first, as on the card), used below as the live line
      var hkL = []; [tid.filter(function (i) { return teams[i].side !== "home"; })[0], tid.filter(function (i) { return teams[i].side === "home"; })[0]].forEach(function (i) {
        if (!i) return; var s1 = (hkP[teams[i].abbr] || []).filter(function (x) { return x.g; }).sort(function (x, y) { return y.g - x.g; });
        if (s1.length) hkL.push({ i: i, ng: s1.reduce(function (n, x) { return n + x.g; }, 0), names: andL(s1.map(function (x) { return x.n + (x.g >= 2 ? " (" + x.g + ")" : ""); })), one: s1.length === 1 ? s1[0] : null }); });
      if (hkL.length) liveSc = { n: hkL.reduce(function (n, x) { return n + x.ng; }, 0), tm: hkL.length === 1 ? teams[hkL[0].i].abbr : "",
        text: hkL.map(function (x) { return scoredTx(x.names) + " for " + teams[x.i].abbr; }).join("; ") };
      var hm = {}; (box.teams || []).forEach(function (bt) { var i = String((bt.team || {}).id); if (!teams[i]) return; var m = {}; (bt.statistics || []).forEach(function (x) { m[x.name] = x.displayValue; }); hm[i] = m; });
      if (hm[tid[0]] && hm[tid[1]]) {
        var sh = function (i) { return hlNum(hm[i].shotsTotal || hm[i].shots); }, hi = sh(tid[0]) >= sh(tid[1]) ? tid[0] : tid[1], lo = hi === tid[0] ? tid[1] : tid[0], s1 = sh(hi), s0 = sh(lo);
        var tot = teams[tid[0]].score + teams[tid[1]].score;
        // 3.208.1 (DJ: a live game at 0-0 still showed its pre-game line, so it didn't look live): a scoreless live game always gets the
        // shots line, ranked low under 10 shots so anything real beats it
        if (!tot && !done) add("hknil|" + hi + "|" + period, s1 + s0 >= 10 ? 30 : 14, 0, teams[tid[0]].abbr + ": " + sh(tid[0]) + " shots on goal; " + teams[tid[1]].abbr + ": " + sh(tid[1]) + " shots on goal");   // 3.208.3: one row per team
        else if (!tot && s1 + s0 >= 10) add("hknil|" + hi + "|" + period, 30, 0, done ? "Scoreless, though " + hT(hi) + " outshot " + hT(lo) + " " + s1 + " to " + s0 : (s1 > s0 ? "Still scoreless; " + hT(hi) + " lead the shots " + s1 + " to " + s0 : "Still scoreless, " + s1 + " shots apiece"), { team: teams[hi].name });
        else if (s1 >= 10 && s1 - s0 >= 7) add("hksh|" + hi + "|" + Math.floor(s1 / 5), 26 + (s1 - s0), 0, "The " + teams[hi].name + (done ? " outshot " : " are outshooting ") + hT(lo) + " " + s1 + " to " + s0, { team: teams[hi].name });
        tid.forEach(function (i) { var ppg = hlNum(hm[i].powerPlayGoals), ppo = hlNum(hm[i].powerPlayOpportunities);
          if (ppg >= 2) add("hkpp|" + i + "|" + ppg, 34 + ppg * 4, 1, "The " + teams[i].name + (done ? " went " : " are ") + ppg + "-for-" + ppo + " on the power play", { team: teams[i].name });
          else if (ppo >= 4 && !ppg) add("hkpp0|" + i + "|" + ppo, 24 + ppo, -1, "The " + teams[i].name + (done ? " went " : " are ") + "0-for-" + ppo + " on the power play", { team: teams[i].name }); });
      }
    }
    // soccer: the story of the match — who scored, comebacks and late winners, penalties, red cards, who's running the game
    if (sport === "soccer" && tid.length === 2) {
      var HID = tid.filter(function (i) { return teams[i].side === "home"; })[0], AID = tid.filter(function (i) { return teams[i].side !== "home"; })[0];
      var other = function (i) { return i === HID ? AID : HID; };
      var lnm = {}; (sum.rosters || []).forEach(function (ro) { (ro.roster || []).forEach(function (p) { var a0 = p.athlete || {}; if (a0.id) lnm[String(a0.id)] = a0.lastName || a0.displayName; }); });
      var shortN = function (p) { var a0 = (p && p.athlete) || {}; return lnm[String(a0.id || "")] || a0.lastName || a0.displayName || ""; };
      var minOf = function (k) { return parseInt(String((k.clock || {}).displayValue || "0"), 10) || 0; };
      var NUMW = ["", "one", "two", "three", "four", "five"], ORD = function (n) { var v = n % 100; return n + (v >= 11 && v <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"); };
      var listAnd = function (xs) { return xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]; };
      var goals = [], reds = [], sh0 = 0, sa0 = 0, worst = {}, scorers = {}, gl = {}, as = {};
      worst[HID] = 0; worst[AID] = 0; scorers[HID] = []; scorers[AID] = [];
      socKeyEv(sum).forEach(function (k) {
        var tt = String((k.type || {}).text || ""), ps = k.participants || [], mn = minOf(k), og = /own goal/i.test(tt);
        if (og || k.scoringPlay || /^goal|penalty - scored/i.test(tt)) {
          var m = /(\d+), .*? (\d+)\./.exec(String(k.text || "")), h = m ? +m[1] : sh0, aw = m ? +m[2] : sa0, by;
          if (m && h > sh0) by = HID; else if (m && aw > sa0) by = AID; else { by = String((k.team || {}).id || ""); if (!m) { if (by === HID) h++; else aw++; } }
          if (by !== HID && by !== AID) return;
          var before = by === HID ? sh0 - sa0 : sa0 - sh0, nm = og ? "" : shortN(ps[0]), an = og ? "" : shortN(ps[1]), ogBy = og ? shortN(ps[0]) : "";
          goals.push({ by: by, mn: mn, mt: String((k.clock || {}).displayValue || "").trim(), nm: nm, as: an, og: og, ogBy: ogBy, before: before, pen: /penalty/i.test(tt), how: /header/i.test(String(k.text)) ? "header" : /free kick|free-kick/i.test(String(k.text) + tt) ? "free kick" : "" });
          sh0 = h; sa0 = aw;
          worst[HID] = Math.min(worst[HID], sh0 - sa0); worst[AID] = Math.min(worst[AID], sa0 - sh0);
          // 3.62.2: an own goal reads "an own goal by Chelsea's Smith" and is never the subject of "has scored"; a goal with no name from ESPN is left out of the lists
          if (og) scorers[by].push("an own goal" + (ogBy ? " by " + teams[by === HID ? AID : HID].name + "'s " + ogBy : "")); else if (nm) { if (!gl[nm]) scorers[by].push(nm); gl[nm] = (gl[nm] || 0) + 1; }
          if (an) as[an] = (as[an] || 0) + 1;
        } else if (/red card|second yellow/i.test(tt)) { var rt = String((k.team || {}).id || ""); if (teams[rt]) reds.push({ nm: shortN(ps[0]), t: rt, mn: mn }); }
      });
      var nameOf = function (i) { return teams[i].name; }, diff = teams[HID].score - teams[AID].score, leader = diff > 0 ? HID : diff < 0 ? AID : null, total = teams[HID].score + teams[AID].score;
      var tag = function (i) { return { team: nameOf(i) }; };
      var scorerList = function (i) { var seen = {}, out = []; scorers[i].forEach(function (n) { if (/^an own goal/.test(n)) { out.push(n); return; } if (seen[n]) return; seen[n] = 1; out.push(n + (gl[n] >= 3 ? " (3)" : gl[n] === 2 ? " (2)" : "")); }); return out; };
      // who scored: every scorer, not just the latest
      [HID, AID].forEach(function (i) {
        var goalsI = teams[i].score, ls = scorerList(i); if (!goalsI || !ls.length) return;
        // players are the ones who "scored"; own goals are added after them ("Saka scored for Arsenal, plus an own goal by Smith")
        var pl = ls.filter(function (x) { return !/^an own goal/.test(x); }), ogs = ls.filter(function (x) { return /^an own goal/.test(x); });
        if (goalsI >= 2) add("scorers|" + i + "|" + goalsI, 44 + goalsI * 7 + (i === leader ? 6 : 0), 1, pl.length
          ? listAnd(pl) + (done ? " scored for " : (pl.length === 1 ? " has scored for " : " have scored for ")) + nameOf(i) + (ogs.length ? ", plus " + listAnd(ogs) : "")
          : nameOf(i) + (done ? "'s goals came from " : "'s goals have come from ") + (ogs.length === 2 ? "two own goals" : listAnd(ogs)), tag(i));
        else if (i === leader && diff === 1) add("solo|" + i, 42, 1, /^an own goal/.test(ls[0]) ? "A" + ls[0].slice(1) + (done ? " decided it for " : " has ") + nameOf(i) + (done ? "" : " in front") : ls[0] + (done ? "'s goal won it for " : "'s goal has ") + nameOf(i) + (done ? "" : " in front"), tag(i));
      });
      var plFirst = function (i) { var l = scorerList(i); return listAnd(l.filter(function (x) { return !/^an own goal/.test(x); }).concat(l.filter(function (x) { return /^an own goal/.test(x); }))); }, allT = plFirst(HID) + " for " + nameOf(HID) + "; " + plFirst(AID) + " for " + nameOf(AID);
      if (scorers[HID].length && scorers[AID].length && total >= 3) add("allsc|" + total, 46 + total * 3, 0, allT.charAt(0).toUpperCase() + allT.slice(1), {});
      // 3.134.6 (DJ): the line always names every scorer (live and, since 3.139.1, finished), home team first (soccer order, 3.130.5)
      var scP = function (i) { var l = scorerList(i), pl = l.filter(function (x) { return !/^an own goal/.test(x); }), ogs = l.filter(function (x) { return /^an own goal/.test(x); }); return { pl: pl, ogs: ogs }; };
      // 3.141.1 (DJ: "Include minute that the goal was scored as well. Like how they normally would for soccer"): one entry per scorer
      // with every minute, in the order they scored: "Suárez 33' (pen), 80'", an own goal as "Pavlovic 12' (OG)". Each scorer's
      // clause ends "for <abbreviation>" so the slate puts it in that team's row (hlRows), home team first
      var scT = [HID, AID].filter(function (i) { return goals.some(function (q) { return q.by === i && (q.nm || q.ogBy); }); });
      if (scT.length) liveSc = { n: total, tm: scT.length === 1 ? teams[scT[0]].abbr : "", text: scT.map(function (i) {
        var who = [], mins = {}; goals.forEach(function (q) { if (q.by !== i) return; var n = q.og ? q.ogBy : q.nm; if (!n) return; var key = (q.og ? "og|" : "") + n;
          if (!mins[key]) { mins[key] = []; who.push(key); } mins[key].push((q.mt || (q.mn ? q.mn + "'" : "")) + (q.og ? " (OG)" : q.pen ? " (pen)" : "")); });
        return who.map(function (key) { return key.replace(/^og\|/, "") + " " + mins[key].filter(Boolean).join(", ") + " for " + teams[i].abbr; }).join("; "); }).join("; ") };
      // braces, hat tricks, playmakers
      Object.keys(gl).forEach(function (n) { var x = gl[n]; if (x < 2) return; var g0 = goals.filter(function (q) { return q.nm === n; })[0];
        add("brace|" + n + "|" + x, 50 + x * 14, 1, x >= 3 ? n + (done ? " scored a hat trick for " : " has a hat trick for ") + nameOf(g0.by) : n + (done ? " scored twice for " : " has scored twice for ") + nameOf(g0.by), { player: n, team: nameOf(g0.by) }); });
      Object.keys(as).forEach(function (n) { if (as[n] < 2) return; var at = (goals.filter(function (q) { return q.as === n; })[0] || {}).by; add("ast2|" + n + "|" + as[n], 48, 1, n + (done ? " set up " : " has set up ") + NUMW[Math.min(as[n], 5)] + " goals" + (at ? " for " + nameOf(at) : ""), at ? { player: n, team: nameOf(at) } : { player: n }); });
      // comebacks, late winners and equalizers, quick doubles
      [HID, AID].forEach(function (i) { var w = -worst[i], now = i === HID ? diff : -diff; if (w < 1 || now < 0) return;
        var from = w === 1 ? "behind" : NUMW[Math.min(w, 5)] + " goals down";
        var thru = scorerList(i).filter(function (x) { return !/^an own goal/.test(x); }), via = thru.length && thru.length <= 3 ? " through " + listAnd(thru) : "";
        if (now > 0) add("cb|" + i + "|" + w, 62 + w * 12, 1, nameOf(i) + (done ? " came from " + from + " to win" : " have come from " + from + " to lead") + via, tag(i));
        else add("cbd|" + i + "|" + w, 48 + w * 12, 1, nameOf(i) + (done ? " fought back from " + from + " for a draw" : " have fought back from " + from + " to level it"), tag(i)); });
      var lastG = goals[goals.length - 1];
      if (lastG && lastG.mn >= 80 && !lastG.og && lastG.nm) {
        if (lastG.before === 0 && diff !== 0) add("late|" + lastG.nm + "|" + lastG.mn, done ? 92 : 70, 1, done ? lastG.nm + " won it in the " + ORD(lastG.mn) + " minute for " + nameOf(lastG.by) : lastG.nm + " put " + nameOf(lastG.by) + " ahead in the " + ORD(lastG.mn) + " minute", { player: lastG.nm, team: nameOf(lastG.by) });
        if (lastG.before === -1 && diff === 0) add("lateq|" + lastG.nm + "|" + lastG.mn, done ? 86 : 72, 1, done ? lastG.nm + "'s " + ORD(lastG.mn) + "-minute equalizer rescued a point for " + nameOf(lastG.by) : lastG.nm + " levelled it in the " + ORD(lastG.mn) + " minute for " + nameOf(lastG.by), { player: lastG.nm, team: nameOf(lastG.by) });
      }
      for (var gi = 1; gi < goals.length; gi++) { var g1 = goals[gi - 1], g2 = goals[gi];
        if (g1.by === g2.by && g2.mn - g1.mn <= 5) add("quick|" + g2.by + "|" + g2.mn, 54, 1, nameOf(g2.by) + " scored twice in " + Math.max(1, g2.mn - g1.mn) + " minutes", tag(g2.by)); }
      if (total >= 5) add("fest|" + total, 50 + total * 4, 0, (NUMW[total] ? NUMW[total].charAt(0).toUpperCase() + NUMW[total].slice(1) : total) + (done ? " goals in a wild one" : " goals and counting"), {});
      if (!done && lastG && !lastG.og && lastG.nm) add("goal|" + lastG.nm + "|" + lastG.mn, 30, 1, lastG.nm + " scored" + (lastG.pen ? " from the spot" : lastG.how ? " with a " + lastG.how : "") + (lastG.as ? ", set up by " + lastG.as : "") + " for " + nameOf(lastG.by), { player: lastG.nm, team: nameOf(lastG.by) });
      // penalties: one waiting to be taken, one missed or saved
      var pens = socPens(sum, teams);
      pens.forEach(function (p, pi) {
        if (p.k === "pm") add("pm|" + p.a + "|" + p.m, 64, -1, (p.a ? nameOf(p.tid) + "'s " + p.a : nameOf(p.tid)) + (p.x === "saved" ? (done ? " had a penalty saved" : (p.a ? " has" : " have") + " had a penalty saved") : (done ? " missed a penalty" : (p.a ? " has" : " have") + " missed a penalty")), p.a ? { player: p.a, team: nameOf(p.tid) } : tag(p.tid));
        if (p.k === "pa" && !done && pi === pens.length - 1) { var after = goals.some(function (g) { return g.mn >= p.mi; }); if (!after) add("pa|" + p.m, 96, 0, "Penalty to " + nameOf(p.tid) + (p.a ? " — " + p.a + " was brought down" : ""), tag(p.tid)); }
      });
      // red cards
      reds.forEach(function (r) { if (!r.nm) { add("red|" + r.t + "|" + r.mn, 52, -1, nameOf(r.t) + (done ? " played with 10 men from the " : " have been down to 10 men since the ") + ORD(r.mn) + " minute", tag(r.t)); return; } add("red|" + r.nm, 52, -1, r.nm + (done ? "'s red card left " : " was sent off, leaving ") + nameOf(r.t) + " with 10 men from the " + ORD(r.mn) + " minute", { player: r.nm, team: nameOf(r.t) }); });
      // who's running the game: possession, shots, shots on target, and winning without the ball
      var tsm = {}; (box.teams || []).forEach(function (bt) { var i = String((bt.team || {}).id); if (!teams[i]) return; var m = {}; (bt.statistics || []).forEach(function (x) { m[x.name] = Number(String(x.displayValue).replace("%", "")) || 0; }); tsm[i] = m; });
      if (tsm[HID] && tsm[AID]) {
        var big = tsm[HID].possessionPct >= tsm[AID].possessionPct ? HID : AID, sml = other(big), pos = Math.round(tsm[big].possessionPct || 0);
        var shB = tsm[big].totalShots || 0, shS = tsm[sml].totalShots || 0, onB = tsm[big].shotsOnTarget || 0, onS = tsm[sml].shotsOnTarget || 0;
        if (pos >= 58 && shB - shS >= 5) add("dom|" + big + "|" + Math.floor(pos / 5), 34 + (pos - 55) + (shB - shS), 0, nameOf(big) + (done ? " ran the game: " : " are running the game: ") + pos + "% of the ball and " + shB + " shots to " + shS, tag(big));
        else if (pos >= 62) add("pos|" + big + "|" + Math.floor(pos / 5), 22 + (pos - 60), 0, nameOf(big) + (done ? " had " : " have ") + pos + "% of the ball", tag(big));
        if (leader && leader === sml && pos >= 58) add("smash|" + sml, 58 + (pos - 58), 1, nameOf(sml) + (done ? " won with just " : " lead with just ") + (100 - pos) + "% of the ball", tag(sml));
        var hiS = (tsm[HID].totalShots || 0) >= (tsm[AID].totalShots || 0) ? HID : AID, loS = other(hiS), a1 = tsm[hiS].totalShots || 0, b1 = tsm[loS].totalShots || 0;
        if (!(pos >= 58 && shB - shS >= 5) && a1 >= 8 && a1 - b1 >= 6) add("shots|" + hiS + "|" + Math.floor(a1 / 4), 26 + (a1 - b1), 0, nameOf(hiS) + (done ? " outshot " : " are outshooting ") + nameOf(loS) + " " + a1 + " to " + b1, tag(hiS));
        var hiT = (tsm[HID].shotsOnTarget || 0) >= (tsm[AID].shotsOnTarget || 0) ? HID : AID, loT = other(hiT), t1 = tsm[hiT].shotsOnTarget || 0, t2 = tsm[loT].shotsOnTarget || 0;
        if (t1 >= 5 && t2 <= 1) add("ot|" + loT + "|" + t2, 30 + t1 * 2, -1, nameOf(loT) + (done ? " managed " : " have managed ") + (t2 ? "one shot" : "no shots") + " on target to " + nameOf(hiT) + "'s " + t1, tag(loT));
        // 3.183.2 (DJ: "Live soccer games shouldn't say still goalless for a team without a goal"): no "Still goalless" line while live
        // (it was labeled as one team's line, and "lead the shots 4 to 4" when level); a final says it only when one side really outshot the other
        if (!total && done && a1 - b1 >= 3) add("nil|" + hiS, 32, 0, "Goalless, though " + nameOf(hiS) + " outshot " + nameOf(loS) + " " + a1 + " to " + b1, tag(hiS));
        // 3.208.1 (DJ: "the Bournemouth Brighton game doesn't seem like it's live… Need something else there when the game is live but no
        // goals yet"): a live 0-0 always has a line about both sides (home first), ranked low so anything real beats it
        // 3.208.3 (DJ: "doesn't make sense. should be split between Bournemouth and Brighton"): each side's numbers on its own row
        if (!total && !done) { var sx = function (i) { var n0 = tsm[i].totalShots || 0;   // who has the ball is on the italic line above
            return teams[i].abbr + ": " + (n0 ? n0 + (n0 === 1 ? " shot, " : " shots, ") + (tsm[i].shotsOnTarget || 0) + " on target" : "No shots yet"); };
          add("live00", 14, 0, sx(HID) + "; " + sx(AID)); }
        // 4.13.1 (DJ, on Everton 0-0 Man City: "No one liner?"): a final 0-0 with close shots and no busy keeper had nothing to say.
        // Same two rows as live, ranked below everything else
        if (!total && done && a1 + b1 > 0) { var sf = function (i) { var n0 = tsm[i].totalShots || 0, o0 = tsm[i].shotsOnTarget || 0;
            return teams[i].abbr + ": " + (n0 ? n0 + (n0 === 1 ? " shot, " : " shots, ") + (o0 || "none") + " on target" : "No shots"); };
          add("nil00", 13, 0, sf(HID) + "; " + sf(AID)); }
      }
      // keepers: lots of saves, and a clean sheet if it holds
      (sum.rosters || []).forEach(function (ro) { var i = String((ro.team || {}).id); if (!teams[i]) return; (ro.roster || []).forEach(function (p) {
        if (!/^G/.test((p.position || {}).abbreviation || "")) return; var sv = 0; (p.stats || []).forEach(function (x) { if (x.name === "saves") sv = Number(x.value || x.displayValue) || 0; });
        var nm = lnm[String((p.athlete || {}).id || "")] || ((p.athlete || {}).displayName) || "", cs = !teams[other(i)].score;
        if (sv >= 4 && nm) add("sv|" + nm + "|" + sv, 28 + sv * 3 + (cs ? 10 : 0), 1, (cs ? nameOf(i) + "'s " : "") + nm + (done ? " made " : " has made ") + sv + " saves" + (cs ? (done ? " for the clean sheet" : " to keep " + nameOf(other(i)) + " out") : " for " + nameOf(i)), { player: nm, team: nameOf(i) }); }); });
    }
    curTm = "";
    // runs and comebacks from the scoring plays
    var plays = (sum.plays || sum.scoringPlays || []).filter(function (x) { return x.scoringPlay !== false && x.awayScore != null; });
    if (plays.length && tid.length === 2) {
      var A = tid.filter(function (i) { return teams[i].side === "away"; })[0], H = tid.filter(function (i) { return teams[i].side === "home"; })[0];
      var worstA = 0, worstH = 0, run = 0, runTeam = null, pa = 0, ph = 0, lchg = 0, lsg = 0;
      // 3.134.9: ESPN sometimes lists a neutral-site game's plays with home and away the other way round from the header
      // (Michigan "came back from 50 down" in a 102-56 win over Toledo). When the last play's score is the header's score
      // swapped, the plays are read swapped
      var lp = plays[plays.length - 1], swp = lp && teams[A].score !== teams[H].score && hlNum(lp.awayScore) === teams[H].score && hlNum(lp.homeScore) === teams[A].score;
      plays.forEach(function (x) {
        var a = hlNum(swp ? x.homeScore : x.awayScore), h = hlNum(swp ? x.awayScore : x.homeScore);
        worstA = Math.min(worstA, a - h); worstH = Math.min(worstH, h - a);
        var sg0 = a > h ? 1 : a < h ? -1 : 0; if (sg0 && lsg && sg0 !== lsg) lchg++; if (sg0) lsg = sg0;
        var who = a > pa ? A : h > ph ? H : null, pts = (a - pa) + (h - ph);
        if (who) { if (who === runTeam && !(a > pa && h > ph)) run += pts; else { runTeam = who; run = pts; } }
        pa = a; ph = h;
      });
      var lead = teams[A].score - teams[H].score;
      plStory = { lc: lchg, maxA: -worstH, maxH: -worstA, A: A, H: H };   // the most each side led by: away led by -worstH, home by -worstA
      if (sport === "bball" && run >= 10) add("run|" + teams[runTeam].abbr + "|" + Math.floor(run / 4), 26 + run * 1.5, 0, teams[runTeam].name + " are on a " + run + "-0 run", { team: teams[runTeam].name, run: run });
      var big = sport === "bball" ? 15 : sport === "football" ? 14 : 3;
      if (lead > 0 && -worstA >= big) add("cb|" + A + "|" + Math.floor(-worstA / 5), 45 + (-worstA), 1, teams[A].name + " erased a " + (-worstA) + "-point deficit", { team: teams[A].name, deficit: -worstA });
      if (lead < 0 && -worstH >= big) add("cb|" + H + "|" + Math.floor(-worstH / 5), 45 + (-worstH), 1, teams[H].name + " erased a " + (-worstH) + "-point deficit", { team: teams[H].name, deficit: -worstH });
    }
    // how it ended: the score that put the winner ahead for good, when it came at the very end or in overtime.
    // This leads the line ("Texas won it on Manning's 4-yd TD pass to Brown with 0:02 left").
    if (done && tid.length === 2) { try { var wl = hlWinner(sum, sport, lg, teams); if (wl) add("win|" + wl.k, wl.sc, 1, wl.text, { team: wl.team }); } catch (e) {} }
    // a quiet game still gets a line: the margin if it's lopsided, else the top scorer
    if (tid.length === 2) { var d = teams[tid[0]].score - teams[tid[1]].score, up = d > 0 ? teams[tid[0]] : teams[tid[1]], m = Math.abs(d);
      }
    if (lead1) add("top|" + lead1.id + "|" + Math.floor(lead1.pts / 5), 10 + lead1.pts / 2, 0, lead1.nm + " leads all scorers with " + lead1.pts, { player: lead1.nm, team: lead1.abbr, line: lead1.line });
    if (done) c = hlFinal(c, teams);
    // 3.134.6 / 3.139.1 (DJ: "always show the teams' goal scorers. If there's only been one, can provide a second featured line in addition
    // to the goalscorer"): a soccer or hockey game with a named scorer leads with every scorer, live or finished; after a single goal the
    // best other fact (not another take on that goal) follows it
    // 3.144.2 (DJ: "The post game one liners don't have to only include the top performers… Something more to give the user an idea of
    // how the game went… only if valuable"; DJ picked every idea on the cards): after a game, up to two facts about how it went join the
    // line, each only when the number stands out. Basketball: lead changes, wire to wire, a big or awful night from three, the paint,
    // comebacks. Football: turnovers, yardage, comebacks. Soccer: late winners and equalizers, penalties and red cards, who ran the game.
    // Hockey: the power play, a lopsided shots gap, a big night in goal. Each is written "ABBR: …" so it lands in that team's row
    var story = [];
    if (done && tid.length === 2) {
      var ab = function (i) { return teams[i].abbr; }, oth2 = function (i) { return i === tid[0] ? tid[1] : tid[0]; }, W2 = teams[tid[0]].score > teams[tid[1]].score ? tid[0] : teams[tid[1]].score > teams[tid[0]].score ? tid[1] : null;
      var st2 = function (i, k) { return (tsAll[i] || {})[k]; };
      if (sport === "bball") {
        if (plStory && plStory.lc >= 10) story.push({ tm: "", sc: 40 + plStory.lc, text: plStory.lc + " lead changes" });
        if (plStory && W2) { var wl2 = W2 === plStory.A ? plStory.maxH : plStory.maxA, wmax = W2 === plStory.A ? plStory.maxA : plStory.maxH;
          if (wl2 <= 0 && wmax >= 15) story.push({ tm: ab(W2), sc: 42 + wmax / 2, text: "Never trailed and led by as many as " + wmax }); }
        tid.forEach(function (i) { var t3 = hlMA(st2(i, "threePointFieldGoalsMade-threePointFieldGoalsAttempted")); if (t3[1] < 25) return;
          if (t3[0] / t3[1] >= 0.45 && t3[0] >= 14) story.push({ tm: ab(i), sc: 36 + t3[0], text: "Made " + t3[0] + " of " + t3[1] + " threes" });
          else if (t3[0] / t3[1] <= 0.2) story.push({ tm: ab(i), sc: 50 - t3[0] * 2, text: "Went " + t3[0] + "-of-" + t3[1] + " from three" }); });
        var pp = tid.map(function (i) { return hlNum(st2(i, "pointsInPaint")); }); if (pp[0] && pp[1] && Math.abs(pp[0] - pp[1]) >= 16) { var pw2 = pp[0] > pp[1] ? 0 : 1;
          story.push({ tm: ab(tid[pw2]), sc: 34 + Math.abs(pp[0] - pp[1]) / 2, text: "Outscored " + ab(tid[1 - pw2]) + " " + pp[pw2] + "-" + pp[1 - pw2] + " in the paint" }); }
      }
      if (sport === "football") {
        var to2 = tid.map(function (i) { return st2(i, "turnovers"); }); if (to2[0] != null && to2[1] != null) { var t0 = hlNum(to2[0]), t1 = hlNum(to2[1]); if (Math.abs(t0 - t1) >= 2) { var tw = t0 < t1 ? 0 : 1;
          // DJ (Nov 26): not "won the turnover battle", just each team's turnovers, on its own row
          var toTx = function (n) { return n ? n + " turnover" + (n === 1 ? "" : "s") : "No turnovers"; }, tc = [t0, t1];
          story.push({ tm: ab(tid[tw]), sc: 38 + Math.abs(t0 - t1) * 3, text: toTx(tc[tw]), pair: { tm: ab(tid[1 - tw]), text: toTx(tc[1 - tw]) } }); } }
        var yd = tid.map(function (i) { return hlNum(st2(i, "totalYards")); }); if (yd[0] && yd[1] && Math.abs(yd[0] - yd[1]) >= 120) { var yw = yd[0] > yd[1] ? 0 : 1;
          story.push({ tm: ab(tid[yw]), sc: 34 + Math.abs(yd[0] - yd[1]) / 15, text: "Outgained " + ab(tid[1 - yw]) + " " + yd[yw] + "-" + yd[1 - yw] + " in total yards" }); }
      }
      if (sport === "bball" || sport === "football") c.forEach(function (x) { if (x.key.split("|")[0] === "cb") story.push({ tm: x.tm || "", sc: x.score, text: x.text }); });
      if (sport === "soccer") c.forEach(function (x) { var k = x.key.split("|")[0];
        if (/^(late|lateq|pm|red|cb|cbd|smash)$/.test(k) || /^(dom|ot|shots)$/.test(k) && x.score >= 40) story.push({ tm: x.tm || "", sc: x.score, text: x.text, k: k }); });
      if (sport === "hockey") c.forEach(function (x) { var k = x.key.split("|")[0], n0 = +(/(\d+) saves/.exec(x.text) || [])[1] || 0, sh2 = /(\d+) to (\d+)/.exec(x.text);
        if (/^(hkpp|hkpp0)$/.test(k) || k === "sv" && n0 >= 35 || k === "hksh" && sh2 && sh2[1] - sh2[2] >= 12) story.push({ tm: x.tm || "", sc: x.score + (k === "sv" ? 10 : 0), text: x.text }); });
      story.sort(function (a, b) { return b.sc - a.sc; });
      // the row already starts "LILL:", so "Lille came from behind" reads "Came from behind"
      story.forEach(function (x) { var t0 = tid.filter(function (i) { return teams[i].abbr === x.tm; })[0]; if (!t0) return;
        [teams[t0].full, teams[t0].name, teams[t0].short, teams[t0].nick].filter(Boolean).sort(function (a, b) { return b.length - a.length; }).some(function (nm) {
          var m1 = new RegExp("^(The )?" + nm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "('s?)? ").exec(x.text); if (!m1 || m1[2]) return false;
          x.orig = x.text; x.text = x.text.slice(m1[0].length); x.text = x.text.charAt(0).toUpperCase() + x.text.slice(1); return true; }); });
      story = story.filter(function (x) { return x.sc >= 36; }); if (story.length > 1 && story[1].tm && story[1].tm === story[0].tm && story.length > 2) story.splice(1, 1); story = story.slice(0, 2);
    }
    // a fact about both teams (lead changes) goes first as its own row; a team's fact joins that team's row
    // 3.178.5 (DJ: "Steelers have 2 defensive TDs. The live one liner should include that"): touchdowns the offense didn't score
    // (pick-sixes, fumble returns, punt and kick returns, blocked kicks), live and final, on the scoring team's row
    var bigTx = "";
    if (sport === "football" && tid.length === 2) { var bp = {};
      (sum.scoringPlays || []).forEach(function (p) { var ty = String((p.type || {}).text || ""), tx = String(p.text || ""), ti = String((p.team || {}).id || "");
        if (!teams[ti] || !/touchdown|end zone/i.test(ty + " " + tx) || !/interception|fumble|punt|kickoff|blocked|return/i.test(ty) && !/fumble recovery in end zone/i.test(tx)) return;
        var nm = (/^(.+?)\s+(?:\d+\s+Yd|Fumble|Blocked)/.exec(tx) || [])[1] || "", yd = +((/(\d+)\s+Yd/.exec(tx) || [])[1]) || 0, st = /punt|kickoff|kick return|blocked (?:punt|field goal|fg)/i.test(ty + " " + tx);
        var what = /interception/i.test(ty + tx) ? (yd ? yd + "-yard " : "") + "pick-six" : /fumble/i.test(ty + tx) ? (/end zone/i.test(tx) ? "fumble recovery in the end zone" : (yd ? yd + "-yard " : "") + "fumble return") :
          /punt/i.test(ty + tx) ? (yd ? yd + "-yard " : "") + "punt return" : /kickoff|kick return/i.test(ty + tx) ? (yd ? yd + "-yard " : "") + "kickoff return" : "blocked-kick return";
        if (nm) (bp[ti] = bp[ti] || []).push({ nm: nm, what: what, st: st }); });
      var ordB = tid.slice().sort(function (a, b) { return (teams[a].side === "home") - (teams[b].side === "home"); });
      ordB.forEach(function (i) { var L = bp[i]; if (!L) return; var allD = L.every(function (x) { return !x.st; }), allS = L.every(function (x) { return x.st; });
        // 3.179.1 (DJ: "Too much detail… makes it too long"): just the count and kind
        bigTx += "; " + teams[i].abbr + ": " + (L.length === 1 ? (/pick-six/.test(L[0].what) ? "Pick-six" : (allD ? "Defensive" : "Special-teams") + " TD") :
          L.length + (allD ? " defensive" : allS ? " special-teams" : " defense and special-teams") + " TDs"); }); }
    var storyTx = function (skip) { return story.filter(function (x) { return x.tm && (!skip || x.text !== skip && x.orig !== skip); }).map(function (x) { return "; " + x.tm + ": " + x.text + (x.pair ? "; " + x.pair.tm + ": " + x.pair.text : ""); }).join(""); };
    var storyLead = function () { return story.filter(function (x) { return !x.tm; }).map(function (x) { return x.text + "; "; }).join(""); };
    var SCK = /^(scorers|solo|allsc|brace|goal|late|lateq|quick|cb|cbd|fest|hksc|g|hkpts|hka|top)$/;
    if (liveSc && liveSc.text) {
      var more = "", nx = null; if (liveSc.n === 1) { nx = c.filter(function (x) { return !SCK.test(x.key.split("|")[0]); }).sort(function (a, b) { return b.score - a.score; })[0];
        if (nx && nx.text) more = "; " + (/^(The|A|An) /.test(nx.text) ? nx.text.charAt(0).toLowerCase() + nx.text.slice(1) : nx.text); }
      if (liveSc.n === 1) story = story.filter(function (x) { return !/^(late|lateq)$/.test(x.k || ""); });   // one goal: its minute already says it came late
      var add2 = done ? storyTx(nx && nx.text) : "";
      c.push({ key: "livesc|" + liveSc.n + (more ? "|" + nx.key : ""), score: 999, tone: 1, text: (done ? storyLead() : "") + liveSc.text + more + add2, facts: {}, tm: more || add2 ? "" : liveSc.tm });
    }
    // 3.139.1 (DJ: "Basketball games should show best player and stats from each team, unless there is some other one liner that should
    // show that trumps showing best player from each team. Apply our new one liner rules to all sports"): basketball, football and
    // baseball lead with each team's best player (away team first, as on the card). What still beats it: how it was won late or in
    // overtime, a big comeback, a finished triple-double, a 40-point game, a 15-0 run
    if (/^(bball|football|baseball)$/.test(sport) && tid.length === 2) {
      var ord = tid.slice().sort(function (a, b) { return (teams[a].side === "home") - (teams[b].side === "home"); }), bl = ord.filter(function (i) { return bestP[i]; });
      var trump = c.filter(function (x) { var k = x.key.split("|"); return k[0] === "win" || k[0] === "td" && /triple-double(:|$)/.test(x.text) && !/watch/.test(x.text) || k[0] === "pts" && +k[2] >= 8 || k[0] === "run" && /\b(1[5-9]|[2-9]\d)-0 run/.test(x.text); })[0];
      if (bl.length && !trump) c.push({ key: "best|" + bl.map(function (i) { return bestP[i].tx.split(" ")[0] + Math.floor(bestP[i].sc / 5); }).join("|") + (bigTx ? "|big" + bigTx.split("; ").length : ""), score: 998, tone: 0, text: (done ? storyLead() : "") + bl.map(function (i) { return bestP[i].tx; }).join("; ") + bigTx + (done ? storyTx() : ""), facts: {}, tm: bl.length === 1 && !(done && story.length) && !bigTx ? teams[bl[0]].abbr : "" });
    }
    if (!c.length) return null;
    c.sort(function (a, b) { return b.score - a.score; });
    var top = c[0]; top.when = ((head.status || {}).type || {}).shortDetail || ""; top.period = period;
    // what Claude sees: the best few angles plus the game around them
    top.cands = c.slice(0, 6).map(function (x) { return x.text; });
    var sc = tid.map(function (i) { return teams[i].abbr + " " + teams[i].score; }).join(", ");
    top.ctx = { teams: ctxT, players: Object.keys(ctxP).reduce(function (o, k) { o[k] = ctxP[k].sort(function (a, b) { return b.pts - a.pts; }).slice(0, 3).map(function (x) { return x.n + ": " + x.l; }); return o; }, {}) };
    // ask again when the lead story changes or a new period starts
    if (tid.length === 2) { var o2 = tid.slice().sort(function (a, b) { return ((teams[a].side === "home") - (teams[b].side === "home")) * (sport === "soccer" ? -1 : 1); });
      top.mu = hlVs(sport, tsAll, { id: o2[0], abbr: teams[o2[0]].abbr }, { id: o2[1], abbr: teams[o2[1]].abbr }, top.text); }
    top.ask = done ? "final" : top.key + "|p" + period; top.final = done;
    return top;
  }
  function hlWatch() {
    if (!db || HL.sub === state.date) return;
    if (HL.unsub) { try { HL.unsub(); } catch (e) {} }
    HL.sub = state.date; HL.doc = null;
    HL.unsub = db.doc("live/" + state.date).onSnapshot(function (sn) { HL.doc = sn.exists ? sn.data() : null; if (state.view === "lineup" || isDuo) keepScroll(renderLineup); }, function () {});
  }
  // the highlight line under a live game on the slate
  // highlights never carry the score or the clock
  function hlScorey(t) { return /\b\d{1,2}:\d{2}\b/.test(t) || /\b\d{2,3}\s*[-–]\s*\d{2,3}\b(?!\s*(FG|3PT|from|shooting))/.test(t) && !/\b(FG|3PT|three|shooting|of)\b/i.test(t) || /\b(lead(s|ing)? by|trail(s|ing)? by|at the half|halftime|quarter|left in)\b/i.test(t); }
  // a finished game's line is kept on this phone, so reopening Slate doesn't refetch every final's game data
  // 3.134.6 (DJ: "Please reset all the one liners so I can test the new ones"): once per phone, the one-liners saved on it (finals'
  // lines and preview lines) are dropped, so every line is worked out again with the current rules. Change the stamp to reset again
  (function () { try { if (localStorage.getItem("slate-lines-reset") !== "3.232.1") { localStorage.removeItem("slate-hlc"); localStorage.removeItem("slate-pv"); localStorage.setItem("slate-lines-reset", "3.232.1"); }
    // 4.33.0: preview lines and quick look players kept from before the college QB check, so nobody keeps seeing a QB who left
    if (localStorage.getItem("slate-bowl-reset") !== "4.33.0") { ["slate-pv", "slate-ql", "slate-qs"].forEach(function (k) { localStorage.removeItem(k); }); localStorage.setItem("slate-bowl-reset", "4.33.0"); }
    // 4.12.4: finals' lines once more, so the ones already on the phone name Box Office's best players too
    if (localStorage.getItem("slate-lines-bo") !== "1") { localStorage.removeItem("slate-hlc"); localStorage.setItem("slate-lines-bo", "1"); } } catch (e) {} })();
  var HLC = (function () { try { var m = JSON.parse(localStorage.getItem("slate-hlc") || "{}") || {}, cut = Date.now() - 3 * 864e5; Object.keys(m).forEach(function (k) { if (!(m[k].at > cut) || !m[k].t || !("mu" in m[k]) || /^[^:]{3,40}: \d+ (passing|rushing|receiving) yds/.test(m[k].t || "")) delete m[k]; }); return m; } catch (e) { return {}; } })();
  // Dec 22, 2026: only a real line is kept. A blank one used to be saved too, and it told the card never to ask again
  function hlcPut(id, text, tm, mu) { if (!text) return; mu = mu || ""; if (HLC[id] && HLC[id].t === text && HLC[id].tm === tm && HLC[id].mu === mu) return; HLC[id] = { t: text, tm: tm || "", mu: mu, at: Date.now() }; try { localStorage.setItem("slate-hlc", JSON.stringify(HLC)); } catch (e) {} }
  // a line about one team gets that team's abbreviation in front ("TEX: Manning threw 3 interceptions"),
  // unless the line already names the team
  // 3.217.4 (DJ: "This is not a group stage game for the Celtics. Not accurate"): ESPN's preview headline was written days ahead
  // ("…meet Saturday in NBA Cup group stage") for a game that became the quarterfinal. A line naming a round or stage the card's own
  // header doesn't is wrong: the stage a text names (group, round of N, quarterfinal, semifinal, final), or ""
  function hlStage(t) { t = String(t || "").toLowerCase();
    return /group (stage|play|phase)|league phase|pool play/.test(t) ? "group" : /quarter-?final/.test(t) ? "qf" : /semi-?final/.test(t) ? "sf" : /round of (\d+)/.test(t) ? "r" + /round of (\d+)/.exec(t)[1]
      : /championship game|\bfinals?\b|title game/.test(t) && !/final four|final (score|minutes|seconds|stretch|quarter|period|round|day)|finals? mvp/.test(t) ? "f" : ""; }
  function hlStageOff(g, text) { var cs = hlStage(g && g.note), ts = hlStage(text); return !!(cs && ts && cs !== ts); }
  // the words of a line, with shooting figures such as "(9-19 FG)" kept on one row of text
  function hlText(box, t) { t.split(/(\(\d+-\d+ [A-Z0-9]+\)|\b\d+-\d+\b)/).forEach(function (x, i) { if (x) box.appendChild(i % 2 ? el("span", "hl-nb", x) : document.createTextNode(x)); }); }
  function hlLine(g, text, tm, cls) {
    var p = el("p", cls || "hl");
    // 3.197.2 (DJ): the card already shows each team's ranking, so a line never repeats it ("No. 10 UConn" -> "UConn")
    text = String(text || "").replace(/\bNo\. \d{1,2} (?=[A-Z])/g, "");
    // a clause naming a different round from the card's header is left out (lines saved before this fix too)
    if (hlStage(g && g.note)) text = text.split("; ").filter(function (x) { return !hlStageOff(g, x); }).join("; ");
    // lines saved on this phone before abbreviations (or written by Claude) don't carry a team: work it out from the names in them
    if (!tm) { try { tm = teamOfText(g, text); } catch (e) {} }
    tm = String(tm || "").toUpperCase();
    var side = ["away", "home"].filter(function (sd) { return String(abbr(g, sd) || "").toUpperCase() === tm; })[0];
    if (tm && !side) { var raw = ["away", "home"].filter(function (sd) { return String(g[sd + "Abbr"] || "").toUpperCase() === tm; })[0]; side = raw; }
    // 3.134.9 (DJ: "I want all one liners to follow the same format of team name, colon, then one liner"): every line reads
    // "Blues: Holloway and McTavish have scored". A line about both teams becomes one row per team
    var rows = hlRows(g, text, side);
    if (rows.length === 1 && rows[0].side) p.dataset.side = rows[0].side;  // 3.71.0: which team the line is about, for its team color
    rows.forEach(function (r, i) {
      // 3.194.2 (DJ: "separate the matchup one liner from the team one-liners… feels crowded"): the line about both teams is set apart
      var box = rows.length > 1 ? el("span", "hl-row" + (r.side ? "" : " hl-mu")) : p;
      if (rows.length > 1 && r.side) box.dataset.side = r.side;
      if (r.side) box.appendChild(el("b", "hl-tm", String(abbr(g, r.side) || short(g, r.side)).toUpperCase() + ": "));   // 3.139.1 (DJ: "One liners should show team names as abbreviations")
      // 3.221.7 (DJ: "SA: Wembanyama is a question mark; Lead the Southwest…"): two facts on one team's row are set apart with a dot
      hlText(box, r.side ? r.text.split("; ").join(" · ") : r.text);
      if (box !== p) p.appendChild(box);
    });
    if (rows.length > 1) p.classList.add("hl-rows");
    return p;
  }
  // the line about both teams, in italics on top of the team rows with a thin divider under it (DJ, Dec 27, 2026: "All matchups
  // should show one liners in that format"). Every live and finished game gets one when there is something true to say:
  // live football: who has the ball and where, from ESPN's scoreboard ("SYR ball · 1st & 10 at SYR 37", 3.195.5)
  // other live games, and football at halftime: how the two teams compare (hlVs, ESPN's box score)
  // finished: how it went ("5 lead changes", 152-watch-back.js), else how the two teams compared
  function hlTopText(g, row, lazy) {
    if (scHeld(g.id)) return "";  // behind a delay (040-live.js)
    var k = status(g).kind, v = scoreRaw(g.id) || {}, m = k === "live" && BX_SPORT[g.league] === "football" && v.pos && /^(\S+) ball(?:, (.*))?$/.exec(String(v.sit || ""));
    if (m) return abbr(g, v.pos) + " ball" + (m[2] ? " · " + m[2].replace(/ \(red zone\)$/, " · red zone") : "");
    return k === "over" && wwbText(g, row, lazy) || ((bx.live[g.id] || {}).hl || k === "over" && HLC[g.id] || {}).mu || "";
  }
  function hlTop(g, row, lazy) {
    var p = row.querySelector(":scope > p.hl"), tx = hlTopText(g, row, lazy); if (!tx) return;
    if (!p) { p = el("p", "hl"); row.appendChild(p); }
    if (!p.classList.contains("hl-rows")) {   // a one-team line becomes a row of its own under it
      if (p.childNodes.length) { var one = el("span", "hl-row"); if (p.dataset.side) { one.dataset.side = p.dataset.side; delete p.dataset.side; }
        one.style.color = p.style.color; while (p.firstChild) one.appendChild(p.firstChild); p.appendChild(one); }
      p.classList.add("hl-rows"); }
    var mu = p.querySelector(".hl-mu");
    if (mu && status(g).kind === "over") { if (WWB[g.id] && WWB[g.id].t.indexOf(tx) >= 0) mu.textContent += " · " + tx; return; }   // "12 lead changes" is already there
    if (mu) mu.remove();
    p.insertBefore(el("span", "hl-row hl-mu", tx), p.firstChild);
  }
  // how the two teams compare, from ESPN's box score: the first pair of numbers the team rows (said) don't already have
  function hlVs(sport, ts, a, h, said) {
    var A = ts[a.id], H = ts[h.id]; if (!A || !H) return "";
    var pair = function (label, k, skip) { return A[k] == null || H[k] == null || !(hlNum(A[k]) + hlNum(H[k])) || skip.test(said) ? "" : label + ": " + a.abbr + " " + A[k] + ", " + h.abbr + " " + H[k]; };
    if (sport === "football") return pair("Total yards", "totalYards", /total yards/) || pair("Time of possession", "possessionTime", /^$/);
    if (sport === "hockey") return pair("Shots on goal", A.shotsTotal != null ? "shotsTotal" : "shots", /shots|outsho/i) || pair("Hits", "hits", /^$/);
    if (sport === "bball") { var f = [A, H].map(function (t) { var x = hlMA(t["fieldGoalsMade-fieldGoalsAttempted"]); return x[1] >= 5 ? Math.round(100 * x[0] / x[1]) : -1; });
      return f[0] < 0 || f[1] < 0 ? "" : "Shooting: " + a.abbr + " " + f[0] + "%, " + h.abbr + " " + f[1] + "%"; }
    if (sport !== "soccer") return "";
    var pa = Math.round(hlNum(A.possessionPct)), up = pa >= 50 ? a : h, ball = pa && pa !== 50 && !/of the ball/.test(said) ? up.abbr + " " + Math.max(pa, 100 - pa) + "% of the ball" : "";
    return [pair("Shots", "totalShots", /shots?\b|outsho/i), ball].filter(Boolean).join(" · ") || pair("Corners", "wonCorners", /^$/);
  }
  // the names a line can call a team by ("No. 13 Notre Dame", "the Blues", "Man City"), longest first
  var HL_GENERIC = /^(State|City|United|FC|Club|University|College|Town|County|Athletic|Real|Sporting|The)$/i;
  function hlNames(g, sd) {
    var full = String(g[sd] || "").trim(), w = full.split(" "), out = [full, short(g, sd), String(g[sd + "Short"] || ""), String(g[sd + "Abbr"] || ""), w.slice(0, -1).join(" "), w.length > 1 ? w[w.length - 1] : "", w.length > 2 ? w.slice(-2).join(" ") : "", abbr(g, sd)];
    out = out.map(function (x) { return String(x || "").trim(); }).filter(function (x, i, a) { return x.length >= 2 && !HL_GENERIC.test(x) && a.indexOf(x) === i; });
    return out.sort(function (a, b) { return b.length - a.length; });
  }
  function hlEsc(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  // a line split into rows by team: each clause ("; ") goes to the team it names first, with that team's name taken out of the
  // sentence ("Oregon has won four straight" -> Oregon: "Won four straight"; "Buchanan has scored for Villarreal" -> "Buchanan has scored")
  function hlRows(g, text, tmSide) {
    var nm = { away: hlNames(g, "away"), home: hlNames(g, "home") }, rx = {};
    ["away", "home"].forEach(function (sd) { rx[sd] = nm[sd].length ? "(?:No\\. \\d+ )?(?:the |The )?(?:" + nm[sd].map(hlEsc).join("|") + ")" : null; });
    var find = function (cl, sd) { if (!rx[sd]) return -1; var m = new RegExp("(^|[^A-Za-z])" + rx[sd] + "(?![A-Za-z])").exec(cl); return m ? m.index + m[1].length : -1; };
    var parts = String(text || "").split(/; /), rows = [];
    parts.forEach(function (cl, ci) {
      // 3.144.2: a clause written "ABBR: …" (how a finished game went) names its team outright
      var pre = /^([A-Z0-9&]{2,6}): (.+)$/.exec(cl), ps = pre && ["away", "home"].filter(function (sd0) { return String(abbr(g, sd0) || "").toUpperCase() === pre[1] || String(g[sd0 + "Abbr"] || "").toUpperCase() === pre[1]; })[0];
      if (ps) cl = pre[2];
      var a = find(cl, "away"), h = find(cl, "home"), sd = ps || (a < 0 && h < 0 ? null : a < 0 ? "home" : h < 0 ? "away" : a <= h ? "away" : "home");
      if (!sd && parts.length === 1) sd = tmSide || null;
      if (!sd && rows.length) { rows[rows.length - 1].text += "; " + cl; return; }
      var t = cl;
      // a matchup line ("Jacksonville State and Pacific play in Las Vegas", "Iowa vs Ohio State") keeps its sentence and gets no label
      if (sd && a >= 0 && h >= 0 && new RegExp("^" + rx[sd] + " (?:and|vs\\.?|at|v) ").test(cl)) sd = null;
      // 3.148.1 (DJ: "Bills chiefs tomorrow should have the line about the qbs above the individual team lines"): in a line of
      // several clauses, a first one that names both teams is about the matchup: it gets no label and sits on top
      if (!ps && ci === 0 && parts.length > 1 && a >= 0 && h >= 0) sd = null;
      if (sd && rx[sd]) { var R = rx[sd];
        t = t.replace(new RegExp("^" + R + "(?:'s?|’s?)? (?:(?:has|have|is|are) )?"), "");
        t = t.replace(new RegExp(" (?:for|to keep) " + R + "(?=$|[,.])"), "");
        t = t.replace(new RegExp("\\bgives " + R + " a "), "gives them a ");
        t = t.replace(/^\s+/, "");
        t = t.charAt(0).toUpperCase() + t.slice(1); }
      // 3.182.4 (DJ: "Columbus crew one liner has a duplicate line"): the same fact never shows twice on a card
      var norm = function (x) { return String(x).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };
      if (rows.some(function (r) { return r.text.split("; ").some(function (y) { return norm(y) === norm(t); }); })) return;
      var same = rows.filter(function (r) { return r.side === sd; })[0];   // one row per team, in the order the line names them
      if (same) same.text += "; " + t; else rows.push({ side: sd, text: t });
    });
    // 3.176.1 (DJ: "team related ones should come first, then best player stats"): in a team's row, a player's numbers go last
    var PSTAT = /^[A-Z][^;]*? (?:had|has|averages) [\d.]+ (?:pts|points|reb|ast|passing|rushing|receiving|TD|goals?|ppg|rebounds|assists|saves|hits?|H\b|K\b)|\(\d+-\d+ FG\)/;
    rows.forEach(function (r) { if (!r.side) return; var cs = r.text.split("; "); if (cs.length < 2) return;
      var tm = cs.filter(function (x) { return !PSTAT.test(x); }), pl = cs.filter(function (x) { return PSTAT.test(x); });
      if (tm.length && pl.length) { tm[0] = tm[0].charAt(0).toUpperCase() + tm[0].slice(1); r.text = tm.concat(pl).join("; "); } });
    // 3.191.4 (DJ: "make the player stat one liners shorter without filler words"): "Umari Hatcher has 1,257 receiving yds and 9 TD"
    // reads "Umari Hatcher 1,257 rec yds, 9 TD"; "had 24 pts and 5 reb (8-15 FG)" reads "24 pts, 5 reb (8-15 FG)"; "averages 14.1 points" "14.1 ppg"
    var pcomp = function (x) { var m = /^([A-Z][^;]*?) (?:had|has) (\d[^;]*)$/.exec(x) || /^([A-Z][^;]*?) averages ([\d.]+ (?:points|rebounds|assists)(?: and [\d.]+ (?:rebounds|assists))?)$/.exec(x); if (!m) return x;
      // 3.292.0: "averages 17.8 points and 8.7 rebounds" reads "17.8 ppg, 8.7 rpg"
      var st = m[2].replace(/ points\b/, " ppg").replace(/ rebounds$/, " rpg").replace(/ assists$/, " apg").replace(/\bpassing yds\b/g, "pass yds").replace(/\brushing yds\b/g, "rush yds").replace(/\breceiving yds\b/g, "rec yds")
        .replace(/\b(\d+) TD passes\b/g, "$1 pass TD").replace(/\ba TD\b/g, "1 TD").replace(/,? and /g, ", ");
      return m[1] + " " + st; };
    // 3.298.1 (DJ: "Would like one liners to stick to one line as much as possible"): in a team's row a player goes by his last name
    // ("GTWN: Iwuchukwu 15 pts, 5 reb (4-8 FG)", "UTSA: QB McCown 2,735 pass yds…"); the row's label already says whose he is
    var lastN = function (x) { return x.split(" · ").map(function (y) { return y.replace(/^((?:QB )?)(?!QB )[A-Z][^\s;·]* ([A-Z][^\s;·]*(?: (?:Jr\.|Sr\.|II|III|IV))?)(?= [\d(]|$)/, function (m0, q, l) { return q || /\d[\d,.]* (pts|reb|ast|ppg|rpg|apg|stl|blk|pass|rush|rec|goals?|assists?|saves|SOG|hits?|HR|RBI|K)\b/.test(y) ? q + l : m0; }); }).join(" · "); };
    rows.forEach(function (r) { r.text = r.text.split("; ").map(pcomp).map(function (x) { return r.side ? lastN(x) : x; }).join("; "); });
    // the line about both teams, then the teams in the order the card lists them
    var od = [null].concat(sideOrder(g)); rows.sort(function (a, b) { return od.indexOf(a.side || null) - od.indexOf(b.side || null); });
    return rows.length ? rows : [{ side: tmSide || null, text: String(text || "") }];
  }
  // which team a free-text line is about: the players it names, matched to the game's leaders and box score (one team only)
  function teamOfText(g, text) {
    text = String(text || ""); if (!text) return "";
    var found = {}, hit = function (n, tm) { n = String(n || ""); if (tm && n.length >= 4 && text.indexOf(n) !== -1) found[String(tm).toUpperCase()] = 1; };
    var v = scoreRaw(g.id) || {}; (v.ld || []).forEach(function (L) { hit(L.full, L.t); hit(L.n, L.t); hit(String(L.full || L.n || "").split(" ").slice(1).join(" "), L.t); });
    var b = boxFor(g); ((b && b.teams) || []).forEach(function (t) { (t.groups || []).forEach(function (gr) { (gr.rows || []).forEach(function (r) { hit(r.n, t.abbr); }); }); (t.xi || []).forEach(function (r) { hit(r.n, t.abbr); }); });
    var ks = Object.keys(found); return ks.length === 1 ? ks[0] : "";
  }
  // 3.113.6 (DJ: Rutgers–Notre Dame still read "won it on Smith's 26-foot three in overtime" after 3.113.4): a line saved before
  // that fix (this phone's copy, the day's shared lines) gets the same test: "won it on" only when the final margin was one possession
  // in basketball (3) or one score in football (8). Otherwise the saved line is skipped and the card's line is worked out again
  function hlStaleWin(g, t) {
    if (!/\bwon it\b/.test(String(t || ""))) return false;
    var v = scoreRaw(g.id) || {}, sp = BX_SPORT[g.league], a = Number(v.a), h = Number(v.h); if (isNaN(a) || isNaN(h) || v.a === "" || v.h === "") return false;
    var m = Math.abs(a - h); return sp === "bball" && m > 3 || sp === "football" && m > 8;
  }
  // 3.268.5: a saved soccer final line with fewer goal minutes than the score is redone once
  var HL_GCHK = {};
  function hlShortGoals(g, t) {
    if (BX_SPORT[g.league] !== "soccer" || HL_GCHK[g.id]) return false;
    var v = scoreRaw(g.id) || {}, n = Number(v.a) + Number(v.h), mins = (String(t || "").match(/\b\d{1,3}'(?:\+\d{1,2}')?/g) || []).length;
    if (!mins || isNaN(n) || mins >= n) return false;
    HL_GCHK[g.id] = 1; return true;
  }
  function hlNode(g) {
    if (scHeld(g.id)) return null;  // behind a delay (040-live.js)
    hlWatch();
    // lines come from the app's own rules (free); a closing line Claude wrote earlier is kept for that game
    var cur = bx.live[g.id], h = cur && cur.hl, sv0 = ((HL.doc || {}).games || {})[g.id];
    if (sv0 && sv0.final && sv0.text && !hlScorey(sv0.text) && !hlStaleWin(g, sv0.text)) return hlLine(g, sv0.text, "");
    if (h && h.text && !hlStaleWin(g, h.text)) { pvShare(); return hlLine(g, h.text, h.tm); }
    var kc = HLC[g.id];
    if (kc && kc.t && (hlStaleWin(g, kc.t) || hlShortGoals(g, kc.t))) { delete HLC[g.id]; try { localStorage.setItem("slate-hlc", JSON.stringify(HLC)); } catch (e) {} if (cur) cur.hl = null; bxNeed(g); return null; }
    return kc && kc.t && status(g).kind === "over" ? hlLine(g, kc.t, kc.tm) : null;
  }
  // ---- Preview line: one free line under an upcoming game, from ESPN's pre-game summary ----
  // streaks, injuries to a team's leaders, the betting line, ESPN's predictor, table clashes, head-to-head, ESPN's preview headline
  // 3.113.10: a home or road record that is the whole record ("Florida State is 5-0 at home" on a 5-0 team) adds nothing
  function pvAllHome(t, W, L) { var r = String((t.rec || {}).total || "").split("-").map(Number); return r.length >= 2 && r[0] === W && r.slice(1).reduce(function (a, b) { return a + (b || 0); }, 0) === L; }
  function pvCompute(lg, sum, qbx, g) {
    // 3.156.1 (DJ: "The player positions in one-liners are sometimes confusing. And not obvious that they are player positions"),
    // 3.157.1 (DJ didn't like them spelled out: "I liked the abbreviations just need a new format"; picked on a card): the full name
    // with the position after it in brackets, as box scores and injury reports write it: "Chuck Clark (S)", "Jalen Hurts (QB)"
    function pvPosWord(pos, name) { pos = String(pos || "").toUpperCase(); return pos ? name + " (" + pos + ")" : name; }
    pvCompute.fb = false; pvCompute.tm = ""; pvCompute.sc = 0; pvCompute.f = ""; pvCompute.recs = null;
    var sport = BX_SPORT[lg], comp = ((sum.header || {}).competitions || [])[0] || {}, c = [], T = {}, ids = [];
    (comp.competitors || []).forEach(function (k) { var tm = k.team || {}, id = String(tm.id || ""); ids.push(id);
      var rec = {}; (k.record || []).forEach(function (r) { rec[r.type] = r.summary || r.displayValue || ""; });
      var rk = (k.curatedRank || {}).current; T[id] = { id: id, name: String((sport === "soccer" ? tm.shortDisplayName : tm.nickname || tm.name) || tm.shortDisplayName || tm.displayName || "").replace(/\s+/g, " ").trim(), full: tm.displayName || "", abbr: tm.abbreviation || "", side: k.homeAway, rec: rec, rank: rk && rk <= 25 ? rk : (k.rank && k.rank <= 25 ? k.rank : 0) }; });
    if (ids.length !== 2) return null;
    // 3.71.0: the card's own ranks win. ESPN's game summary can still carry last week's poll (UCLA "No. 7" on a card that
    // says 9 the Monday a new poll came out), so when the card has ranks, the line uses the same ones
    // 3.201.2: a college card's ranks always win, even when neither team is ranked: ESPN's summary carries college football's
    // poll of the day it was fetched, and the cards are the ones kept current (DJ, Dec 1, 2026)
    if (g && (Number(g.awayRank) > 0 || Number(g.homeRank) > 0 || (LEAGUES[g.league] || {}).college)) ids.forEach(function (i) { var r = Number(g[T[i].side + "Rank"]); T[i].rank = r > 0 && r <= 25 ? r : 0; });
    // 3.89.6 (DJ: "Michigan St"): the card's own name for each team ("Michigan State", "Central Michigan", "Pistons")
    if (g) ids.forEach(function (i) { var cn = String(g[T[i].side + "Short"] || "").trim(); if (cn && cn.length <= 22) T[i].name = cn; });
    // 3.197.2 (DJ: "I know UConn is number 10 so I don't want to be told that again in the one-liner"): the card shows the ranking,
    // so the line never repeats it (names stay plain; T[i].rank still drives the ranked comparisons)
    var H = ids.filter(function (i) { return T[i].side === "home"; })[0] || ids[1], A = ids[0] === H ? ids[1] : ids[0], oth = function (i) { return i === H ? A : H; };
    // 3.120.x (DJ: "SIU Edwardsville is 4-0 at home" on a card that said 2-1 — "NEED these to be accurate always"): the records the line
    // was built from, so the card can refuse a line it can't check against its own record (pvRecOff); and a home or road record
    // bigger than the team's whole record is bad data and never used
    pvCompute.recs = { away: T[A].rec.total || "", home: T[H].rec.total || "" };
    ids.forEach(function (i) { var tt = String(T[i].rec.total || "").split("-").map(Number); ["home", "road"].forEach(function (k) { var x = String(T[i].rec[k] || "").split("-").map(Number);
      if (x.length >= 2 && tt.length >= 2 && (x[0] > tt[0] || x[x.length - 1] > tt[tt.length - 1])) delete T[i].rec[k]; }); });
    var nm = function (i) { return (T[i].rank ? "No. " + T[i].rank + " " : "") + T[i].name; };
    var NW = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], ORD = function (n) { var v = n % 100; return n + (v >= 11 && v <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"); };
    // 3.88.3: American grammar. A college team or a soccer side is one place ("Florida is", "USA has"); pro nicknames stay plural ("Spurs have")
    var sing = sport === "soccer" || /^ncaa/.test(lg), esc = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
    var conj = function (tx) { if (!sing) return tx; ids.forEach(function (i) { if (!T[i].name) return; tx = tx.replace(new RegExp("(^|[:;,] |and )" + esc(T[i].name) + " (have|are|lead)\\b", "g"), function (m0, pre, v) { return pre + T[i].name + " " + { have: "has", are: "is", lead: "leads" }[v]; }); });
      return tx.replace(/\bis (only )?([\d.]+)-point favorites/g, function (m0, o, n) { return "is " + (o || "") + (/^(8|11|18)(\.|$)/.test(n) ? "an " : "a ") + n + "-point favorite"; }).replace(/ their last five/g, " its last five"); };
    var add = function (k, sc, tx) { c.push({ k: k, sc: sc, tx: conj(tx) }); };
    var byAbbr = {}; ids.forEach(function (i) { byAbbr[T[i].abbr] = i; });
    // form: streaks from the last five
    var form = {}, formEv = {}; (sum.lastFiveGames || []).forEach(function (t) { var i = String((t.team || {}).id || ""); if (T[i]) form[i] = l5Season(t.events, comp.date).filter(function (e) {
      // soccer (Nov 20, 2026): only games in this competition, so a streak can be checked against the record on the card (Bournemouth's
      // "won five in a row" counted a Carabao Cup and a Europa League win on a 4-3-3 league record)
      var ln = String(e.leagueName || e.leagueAbbreviation || ""), gl = String(((sum.header || {}).league || {}).name || ""), ga = String(((sum.header || {}).league || {}).abbreviation || "");
      return sport !== "soccer" || !ln || !gl || ln === gl || ln === ga || String(e.leagueAbbreviation || "") === ga; }); formEv[i] = form[i]; form[i] = form[i].map(function (e) { return e.gameResult; }); });  // this season only (3.91.3)
    // 3.232.1 (DJ wants true lines that differ game to game, not one table template): goals in this competition's last five games,
    // counted from ESPN's results. A matchup line only when the two sides' numbers make a contrast or a shared story
    if (sport === "soccer") { var g5 = {}; ids.forEach(function (i) { var ev = formEv[i] || []; if (ev.length < 5) return; var f0 = 0, a0 = 0;
        ev.forEach(function (e) { var hs = +e.homeTeamScore || 0, as = +e.awayTeamScore || 0, home = String(e.homeTeamId) === i; f0 += home ? hs : as; a0 += home ? as : hs; }); g5[i] = { f: f0, a: a0 }; });
      if (g5[A] && g5[H]) { var gw = function (n) { return n === 1 ? "one goal" : (NW[n] || n) + " goals"; }, sc0 = null;
        ids.forEach(function (i) { var o = oth(i); if (g5[i].f >= 9 && g5[o].a >= 7 && !sc0) sc0 = [44, T[i].name + " have scored " + g5[i].f + " in their last five league games, " + T[o].name + " have conceded " + g5[o].a, i]; });
        if (!sc0 && g5[A].a <= 2 && g5[H].a <= 2) sc0 = [42, "Two tight defences: " + T[H].name + " have let in " + gw(g5[H].a) + " in their last five league games, " + T[A].name + " " + gw(g5[A].a)];
        if (!sc0 && g5[A].f >= 9 && g5[H].f >= 9) sc0 = [40, "Goals likely: " + T[H].name + " have " + g5[H].f + " in their last five league games, " + T[A].name + " " + g5[A].f];
        if (!sc0) ids.forEach(function (i) { var o = oth(i); if (g5[i].f <= 2 && g5[o].a <= 3 && !sc0) sc0 = [38, T[i].name + " have scored " + gw(g5[i].f) + " in their last five league games, against a " + T[o].name + " side that has let in " + gw(g5[o].a)]; });
        if (sc0) add("g5", sc0[0], sc0[1]); var g5t = sc0 && sc0[2];
        // one side's own run of goals, when the pair makes no contrast: "Ipswich have conceded 10 in their last five league games"
        ids.forEach(function (i) { if (g5t) return; if (g5[i].a >= 10) add("g5a|" + i, 34, T[i].name + " have conceded " + g5[i].a + " in their last five league games");
          else if (g5[i].f >= 10) add("g5f|" + i, 32, T[i].name + " have scored " + g5[i].f + " in their last five league games"); }); } }
    // Nov 20, 2026 (DJ: "I'd like to know who Murray State lost to"): the one game that broke a four-of-five run, by name
    var oppNm = function (o) { var dn = String((o || {}).displayName || ""), row = ((typeof window !== "undefined" && window.TEAM_LIST) || []).filter(function (r) { return r[0] === dn; })[0]; return row && row[5] && row[5].length <= 18 ? row[5] : dn; };
    var odd = function (i, res) { var ev = formEv[i] || [], k = -1, n = 0; ev.forEach(function (e, j) { if (e.gameResult !== "W" && res === "W" || e.gameResult === "W" && res !== "W") { n++; k = j; } }); if (n !== 1 || !(ev[k].opponent || {}).displayName) return "";
      var o = (sing ? "" : "the ") + oppNm(ev[k].opponent), lt = k === ev.length - 1 ? " last time out" : "", r0 = ev[k].gameResult;
      return res === "W" ? (r0 === "L" ? ", losing only to " + o + lt : r0 === "D" ? ", with a draw against " + o + lt : "") : ", beating only " + o + lt; };
    // 3.100.9 (DJ: "Houston has won four straight" on a 4-0 team just repeats the record): early in a season, when the last five
    // are the whole season, or a win streak covers every game (no losses yet), the streak lines say nothing new and are left out
    var wl = function (i) { var r = String(T[i].rec.total || "").split("-").map(Number); return r.length === 3 ? { w: r[0], l: r[2], gp: r[0] + r[1] + r[2] } : r.length === 2 ? { w: r[0], l: r[1], gp: r[0] + r[1] } : null; };
    ids.forEach(function (i) { var R = wl(i); if (R && R.gp && R.gp <= (form[i] || []).length) form[i] = []; T[i].wl = R; });
    // Dec 21, 2026 (DJ picked all 8 changes from the one-liner review): each team's season numbers from ESPN's own game summary
    // (boxscore.teams: streak, points for and against, goals for and against), the same download, no new request
    var TS = {}; (((sum.boxscore || {}).teams) || []).forEach(function (bt0) { var i = String((bt0.team || {}).id || ""); if (!T[i]) return; var o = TS[i] = {};
      (bt0.statistics || []).forEach(function (x) { if (x.name && o[x.name] == null) o[x.name] = String(x.displayValue == null ? "" : x.displayValue); }); });
    ids.forEach(function (i) { var f = form[i] || []; if (f.length < 4) return; var last = f[f.length - 1], n = 0; for (var j = f.length - 1; j >= 0 && f[j] === last; j--) n++;
      // change 1 (the review: "Bucks have lost five in a row" while ESPN said L7): the last five can't count past five, so a streak that
      // fills them takes its true length from ESPN's streak stat ("L7"), when that agrees on the result
      var sk = /^([WL])(\d+)$/.exec(String((TS[i] || {}).streak || "")); if (sport !== "soccer" && sk && n === f.length && sk[1] === last && +sk[2] > n) n = +sk[2];
      if (T[i].wl && (last === "W" && T[i].wl.l === 0 || last === "L" && T[i].wl.w === 0)) return;   // 7-0 already says "won seven straight"
      var all = n === f.length && f.length >= 5 ? " in a row" : " straight", nwd = NW[n] || String(n);
      if (last === "W" && n >= 4) T[i].hot = n, add("won|" + i, 36 + Math.min(n, 8) * 5, T[i].name + " have won " + nwd + all);
      if (last === "L" && n >= 4) T[i].cold = n, add("lost|" + i, 34 + Math.min(n, 8) * 5, T[i].name + " have lost " + nwd + all);
      if (sport === "soccer" && f.indexOf("L") < 0 && f.length >= 5) add("unb|" + i, 40, T[i].name + " are unbeaten in their last five");
      if (sport === "soccer" && f.indexOf("W") < 0 && f.length >= 5 && last !== "L") add("winl|" + i, 40, T[i].name + " are winless in their last five"); });
    if (T[A].hot && T[H].cold || T[H].hot && T[A].cold) { var ho = T[A].hot ? A : H; add("form", 64, T[ho].name + " have won " + (NW[T[ho].hot] || T[ho].hot) + " straight; " + T[oth(ho)].name + " have lost " + (NW[T[oth(ho)].cold] || T[oth(ho)].cold)); }
    if (T[A].hot && T[H].hot) add("bothhot", 60, T[A].hot === T[H].hot ? "Both teams have won " + (NW[T[A].hot] || T[A].hot) + " in a row" : "Both on a roll: " + T[A].name + " have won " + (NW[T[A].hot] || T[A].hot) + " straight, " + T[H].name + " " + (NW[T[H].hot] || T[H].hot));
    // a two-legged tie's second leg (3.88.3): the aggregate score is the story ("USA leads 6-0 on aggregate going into the second leg")
    var ser = (comp.series || [])[0] || comp.series; if (sport === "soccer" && ser && +ser.leg === 2 && ser.competitors && ser.competitors.length === 2) {
      var ag = {}; ser.competitors.forEach(function (x) { var i = String(x.id || ""); if (T[i] && x.aggregateScore != null) ag[i] = +x.aggregateScore; });
      if (ag[A] != null && ag[H] != null) { var gA = ag[A], gH = ag[H], up = gA > gH ? A : H, d = Math.abs(gA - gH), hi = Math.max(gA, gH), lo = Math.min(gA, gH);
        if (!d) add("agg", 70, "Level at " + gA + "-" + gH + " on aggregate going into the second leg");
        else if (d === 1) add("agg|" + up, 70, T[up].name + " lead " + T[oth(up)].name + " " + hi + "-" + lo + " on aggregate going into the second leg");
        else add("agg|" + up, 70, T[up].name + " lead " + hi + "-" + lo + " on aggregate going into the second leg"); } }
    // playoff series (NBA, NHL, MLB, MLS Round One): "Thunder lead the series 2-1" (3.92.0)
    var hs0 = (sum.header || {}).season || {}, post = !!(g && g.post) || hs0.type === 3 || /playoff|post-?season/i.test(String(hs0.name || ""));
    if (post && ser && !ser.leg && ser.summary) { var sx = String(ser.summary).replace(/^([A-Z]{2,5}) (leads?|wins?|won)\b/, function (m0, ab, v) { return byAbbr[ab] ? T[byAbbr[ab]].name + " " + v.replace(/s$/, "") : m0; });
      if (/series/i.test(sx) && !/^\s*series starts/i.test(sx)) add("pser", 72, sx.charAt(0).toUpperCase() + sx.slice(1)); }
    // the team's leaders who won't play
    var lead = {}; (sum.leaders || []).forEach(function (L) { var i = String((L.team || {}).id || ""); (L.leaders || []).forEach(function (cat) { (cat.leaders || []).slice(0, 1).forEach(function (x) { var a = x.athlete || {}; if (a.displayName) (lead[i] = lead[i] || {})[a.displayName] = { pos: (a.position || {}).abbreviation || "", cat: cat.displayName || cat.name, v: x.displayValue }; }); }); });
    var keyOut = {};
    (sum.injuries || []).forEach(function (t) { var i = String((t.team || {}).id || ""); if (!T[i]) return; var outs = [], q = [];
      (t.injuries || []).forEach(function (x) { var n = ((x.athlete || {}).displayName) || "", stt = String(x.status || ""); if (!(lead[i] || {})[n]) return; var ln = n;   // change 3 (the review: "Bulls are without Smith"): the full name
        // with the position in front ("QB Wilson"), from the injury report or the team's leaders (3.29.2)
        var pos = ((x.athlete || {}).position || {}).abbreviation || ((lead[i] || {})[n] || {}).pos || ""; if (pos && sport === "football") ln = pvPosWord(pos, n);  // football only (3.46.1): "QB Wilson" reads; "G Curry" in the NBA doesn't
        if (/out|reserve|suspen/i.test(stt)) outs.push(ln); else if (/question|doubt|day-to-day/i.test(stt)) q.push(ln); });
      // 3.153.2: who might explain a big line move: a quarterback or one of the team's leaders who is out
      (t.injuries || []).forEach(function (x) { var a0 = x.athlete || {}, n = a0.displayName || "", ps0 = (a0.position || {}).abbreviation || "";
        if (!/out|reserve|suspen/i.test(String(x.status || "")) || !(ps0 === "QB" && sport === "football" || (lead[i] || {})[n])) return;
        (keyOut[i] = keyOut[i] || []).push(sport === "football" && ps0 ? pvPosWord(ps0, n) : n); });
      if (outs.length) add("out|" + i, 58 + outs.length * 4, T[i].name + " are without " + outs.slice(0, 2).join(" and "));
      else if (q.length) add("q|" + i, 40, q[0] + " is " + (/doubt/i.test(JSON.stringify(t.injuries)) ? "doubtful" : "a question mark") + " for " + T[i].name); });
    // a quarterback's first start of the season (3.31.0): the depth chart's QB1 isn't the team's passing leader and hasn't had a starter's game yet (see pvQB)
    (qbx || []).forEach(function (q) { if (T[q.team] && q.name && q.first) add("qb1|" + q.team, 66, T[q.team].name + " QB " + q.name + " makes his first start of the season"); });
    // the betting line and ESPN's predictor. 3.113.2: ESPN's win chance is shown at 99% at most (its 99.6% rounded to "a 100% chance")
    var pk = (sum.pickcenter || [])[0], m = pk && /^([A-Z]{2,5})\s+(-[\d.]+)$/.exec(String(pk.details || "").trim());
    // 3.101.4: only a real point spread. Without one ESPN's "details" can be the moneyline ("HOU -137"), which read as a 137-point favorite
    if (m && !(pk.spread != null && pk.spread !== "" && Math.abs(Math.abs(parseFloat(pk.spread)) - Math.abs(parseFloat(m[2]))) < 0.01 && Math.abs(parseFloat(m[2])) <= 45)) m = null;
    if (m && byAbbr[m[1]] && (sport === "football" || sport === "bball")) { var sp = Math.abs(parseFloat(m[2])), fav = byAbbr[m[1]];
      // 3.195.0 (DJ: "a matchup one-liner or 'headline' for each matchup… All should provide value"): the spread is the matchup's
      // headline (it names both teams, so it gets its own italic row): a tight one, a big one, or anything in between
      var dog0 = T[fav === A ? H : A].name, the0 = /^(nfl|nba|wnba|nhl|mlb)$/.test(lg) ? "the " : "";
      // 3.195.5 (DJ: "No. 17 Oklahoma favored by just 1.5 over No. 23 Missouri" doesn't "provide a ton of value"): a plain spread
      // is left out. Only a lopsided one, or the books favoring the lower-ranked side or the side with the worse record
      var dg = oth(fav), rkF = +T[fav].rank || 99, rkD = +T[dg].rank || 99, wl = function (i) { var r = String(T[i].rec.total || "").split("-"); return (+r[0] || 0) - (+r[1] || 0); };
      // 3.197.2 (DJ: "I'm one-click away from seeing the line, so not really helpful… unless there is something more to it"): a big
      // spread alone is gone too; only the surprising favorite stays
      if (rkF > rkD && rkD < 99) add("line", 40, T[fav].name + " favored by " + sp + " over higher-ranked " + dog0);
      else if (wl(dg) - wl(fav) >= 4) add("line", 38, T[fav].name + " favored by " + sp + " over " + the0 + dog0 + " despite the worse record"); }   // 3.232.1 (DJ: "shouldn't mention their records, I can see the record on the card already")
    // 3.144.1 (DJ: "I expect more with the one liners"): how the betting line has moved since it opened (DraftKings, in ESPN's pick center)
    var psp = (pk && pk.pointSpread) || {}, oH = parseFloat(((psp.home || {}).open || {}).line), cH = parseFloat(((psp.home || {}).close || {}).line);
    // never at a neutral site, where ESPN's opening line is sometimes from the other side (Kansas State "opened 12.5-point favorites"
    // over Alabama, now 15.5-point underdogs); a flip only when the line moved 6 points or less
    if (!comp.neutralSite && !isNaN(oH) && !isNaN(cH) && oH !== cH && Math.abs(cH) <= 45) {
      // 3.153.2 (DJ: "Become the favorite" read badly; "more valuable to say WHY the line moved"): the line now, then where it opened
      // (DraftKings' first line, often posted a week or more ahead). Shown only with a reason: a QB or one of the team's leaders
      // out for the side the line moved against, or that side's QB making his first start. A move with no reason is left out
      var thT = /^(nfl|nba|wnba|nhl|mlb)$/.test(lg) ? "the " : "";
      var why = function (fv0) { var o0 = oth(fv0), k1 = keyOut[o0] || [], k0 = k1.filter(function (n) { return /\(QB\)$/.test(n); }).concat(k1.filter(function (n) { return !/\(QB\)$/.test(n); })).slice(0, 1);
        if (k0.length) c = c.filter(function (x) { return x.k !== "out|" + o0; });  // the injury is in the line-move sentence instead
        var q0 = (qbx || []).filter(function (q) { return q.team === o0 && q.name && q.first; })[0];
        return k0.length ? ", with " + k0.join(" and ") + " out for " + thT + T[o0].name : q0 ? ", with " + q0.name + " (QB) making his first start for " + thT + T[o0].name : ""; };
      if (oH * cH < 0 && Math.abs(oH - cH) <= 6) { var nf = cH < 0 ? H : A, wy = why(nf); if (wy) add("flip|" + nf, 54, T[nf].name + " are now " + Math.abs(cH) + "-point favorites after opening as " + Math.abs(oH) + "-point underdogs" + wy); }
      else if (oH * cH > 0 && Math.abs(cH - oH) >= 2) { var fv = cH < 0 ? H : A, o1 = Math.abs(oH), c1 = Math.abs(cH), wy2 = why(c1 > o1 ? fv : oth(fv));
        if (wy2) add("move|" + fv, 46, T[fv].name + " are now " + c1 + "-point favorites, " + (c1 > o1 ? "up" : "down") + " from " + o1 + " when the line opened" + wy2); } }
    var pr = sum.predictor; if (pr && pr.homeTeam && pr.awayTeam) { var ph = parseFloat(pr.homeTeam.gameProjection), pa = parseFloat(pr.awayTeam.gameProjection);
      if (!isNaN(ph) && !isNaN(pa)) { if (Math.abs(ph - pa) <= 8) {} /* 3.195.5: a coin flip says no more than a close spread (DJ: low value) */ else { var pf = ph > pa ? H : A, pp = Math.min(99, Math.round(Math.max(ph, pa))); var pdx = "ESPN's predictor picks underdog " + T[pf].name + " over " + T[oth(pf)].name + ", " + pp + "%";   // 3.298.1: shorter, to fit one line
        // 3.195.5: only when it says something; 3.197.2 (DJ: a 44.5-point favorite isn't news): only ESPN picking the books' underdog
        var bf = m && byAbbr[m[1]]; if (bf && bf !== pf) add("pred", bf && bf !== pf ? 40 : 26 + (pp - 85), pdx); } } }   // 3.195.0: names both teams, so it's the matchup headline
    // the table: leaders, top-of-table and relegation clashes
    var pos = {}, grp = (((sum.standings || {}).groups || [])[0] || {}), ent = ((grp.standings || {}).entries || []);
    if (sport === "soccer" && ent.length >= 10) { var PT = [], GPn = 0; ent.forEach(function (e, n) { var id = String(e.id || ""), sv = {}; (e.stats || []).forEach(function (x) { sv[x.abbreviation] = x.displayValue; });
        PT[n] = parseInt(sv.P, 10); GPn = Math.max(GPn, parseInt(sv.GP, 10) || 0); if (T[id]) pos[id] = n + 1; });
      // 3.121.11 (DJ: "These one-liners don't provide a ton of value for soccer"): the card shows each team's place now, so the line
      // says what the place means in points (ESPN's own table): the lead at the top, the gap to the leaders, the gap to the drop zone,
      // or how close two sides are. Never just the two places again
      var N = ent.length, ptsOf = function (i) { return PT[pos[i] - 1]; }, pw = function (n) { return n === 1 ? "a point" : NW[n] && n <= 6 ? NW[n] + " points" : n + " points"; };
      var DZ = { epl: 3, laliga: 3, seriea: 3, bundesliga: 2, ligue1: 2 }[lg] || 0, drop = DZ && N >= 18 ? N - DZ + 1 : 0;   // the first place in the drop zone (direct relegation; no relegation in MLS or Europe)
      if (pos[A] && pos[H] && GPn >= 5 && PT.every(function (x) { return !isNaN(x); })) {
        // 3.195.5 (DJ: the Arsenal and Man City lines "are kind of the same thing"): when the leaders play a side chasing them, the gap
        // is one matchup headline (it names both teams) instead of "six points clear" on one row and "six points behind" on the other
        var ld0 = pos[A] === 1 ? A : pos[H] === 1 ? H : "", ch0 = ld0 ? oth(ld0) : "", lead2 = ld0 && pos[ch0] <= 3 && PT[0] - ptsOf(ch0) <= 6;
        if (lead2) { var gp = PT[0] - ptsOf(ch0), Ln = T[ld0].name, Cn = T[ch0].name;
          add("lead2", 56, gp === 0 ? Ln + " and " + Cn + " are level on points at the top, " + Ln + " ahead on goal difference"
            : Ln + " lead " + Cn + " by " + pw(gp) + " at the top, and " + (gp > 3 ? "a " + Cn + " win would cut it to " + pw(gp - 3) : gp === 3 ? "a " + Cn + " win would bring them level on points" : "a " + Cn + " win would take them past " + Ln)); }
        ids.forEach(function (i) { var p0 = pos[i], me = ptsOf(i);
          if (lead2 && (i === ld0 || i === ch0)) {}
          else if (p0 === 1) { var g1 = me - PT[1]; if (g1 > 0) add("top|" + i, 50 + Math.min(g1, 6), T[i].name + " are " + pw(g1) + " clear at the top"); else add("top|" + i, 50, T[i].name + " lead the table on goal difference"); }
          else if (p0 <= 3) { var gb = PT[0] - me; if (gb <= 6) add("chase|" + i, 46 - gb, T[i].name + " are " + (gb ? pw(gb) + " behind" : "level on points with") + " the leaders"); }
          if (drop && p0 >= drop) { var safe = PT[drop - 2] - me; add("drop|" + i, 48, T[i].name + (safe > 0 ? " are " + pw(safe) + " from safety" : " are in the drop zone on goal difference")); }
          else if (drop && p0 >= drop - 3) { var ab = me - PT[drop - 1]; if (ab >= 0 && ab <= 3) add("drop|" + i, 44, T[i].name + (ab ? " are only " + pw(ab) + " above the drop zone" : " are level on points with the drop zone")); } });
        // 3.204.1 (DJ: "I don't like 'only a point between them in the table', I'd rather have something about a significant jump in
        // the table with a result"): what a win here would do. ESPN's table now, the winner +3; "as high as" because goal difference and
        // the other games decide ties
      } }
    // 3.100.9: "still unbeaten" / "looking for a first win" are on the card's record already, so these two stay off
    // records: perfect or awful at home and on the road, unbeaten seasons. 3.195.5 (DJ: "the team might've been considered the 'home'
    // team but it was really a neutral site, like these CBB tournaments"): never at a neutral site, where neither record is tonight's
    // (ESPN's own home and road records already leave neutral-site games out: Dayton 2-3 at home, 1-1 neutral, checked Nov 28)
    // change 6 (the review: 108 of 284 facts on Dec 21 were home or road records): a split shows only when it is far from the team's
    // whole record (20 points of winning percentage or more); "San Diego is 5-2 at home" for a 9-3 team says nothing new
    var spNew = function (i, W, Lw) { var R = T[i].wl; if (!R || !R.gp || !(W + Lw)) return true; return Math.abs(W / (W + Lw) - R.w / R.gp) >= 0.2; };
    ids.forEach(function (i) { var w = String(T[i].rec[comp.neutralSite ? "-" : i === H ? "home" : "road"] || "").split("-"), W = +w[0], Lw = +w[1];
      if (sport !== "soccer" && w.length >= 2 && W + Lw >= 4 && !pvAllHome(T[i], W, Lw) && spNew(i, W, Lw)) { if (!Lw) add("perf|" + i, 40, T[i].name + " are " + W + "-0 " + (i === H ? "at home" : "on the road")); else if (!W || W / (W + Lw) <= 0.2) add("bad|" + i, 32, T[i].name + " are " + W + "-" + Lw + " " + (i === H ? "at home" : "on the road")); }
      });
    // (no "ranked showdown" line: the ranks are already on the matchup)
    // head to head
    var ss = (sum.seasonseries || [])[0];
    if (ss) { var sm = /^(\w+) leads? (?:series|season) (\d+)-(\d+)/i.exec(String(ss.summary || "")), who = sm && byAbbr[sm[1]];
      if (sm && who && ss.type === "head-to-head" && +sm[3] === 0 && +sm[2] >= 3) add("h2h", sport === "soccer" ? 30 + 2 * +sm[2] : 50, T[who].name + " have won the last " + NW[+sm[2]] + " meetings");
      else if (sm && who && ss.type === "head-to-head" && +sm[2] >= 3) add("h2h", sport === "soccer" ? 18 : 34, T[who].name + " have won " + NW[+sm[2]] + " of the last " + NW[+sm[2] + +sm[3]] + " meetings");
      else if (sm && who && ss.type !== "head-to-head" && +sm[2] >= 2) add("ser", 30, T[who].name + " lead the season series " + sm[2] + "-" + sm[3]); }
    // 3.221.7: this season's earlier meetings when ESPN sends no season series (pvMeet): "Spurs beat the Celtics 126-105 in their only meeting this season"
    var pm = sum.pvMeet || []; if (!ss && pm.length && pm.every(function (x) { return T[x.w] && T[x.l]; })) { var w0 = pm[0].w, all0 = pm.every(function (x) { return x.w === w0; });
      if (pm.length === 1) add("ser", pm[0].ws - pm[0].ls >= 10 ? 42 : 34, T[w0].name + " beat " + (/^(nba|wnba|nhl|nfl|mlb)$/.test(lg) ? "the " : "") + T[pm[0].l].name + " " + pm[0].ws + "-" + pm[0].ls + " in their only meeting this season");
      else if (all0) add("ser", 40 + pm.length, T[w0].name + " beat " + (/^(nba|wnba|nhl|nfl|mlb)$/.test(lg) ? "the " : "") + T[oth(w0)].name + " in all " + NW[pm.length] + " meetings this season"); }
    // quieter form: four wins from the last five without a current streak. 3.113.2 (DJ: accuracy review): never "five of its last five"
    // (High Point at 6-0: the streak line is left out on an unbeaten record, and this one stepped in with it)
    // 3.91.2 (DJ: "Pistons (8-4) at Pelicans (5-10)" is not informative): quieter facts that only win when nothing above stands out
    // a slump: one or no wins in the last five, without a current four-game skid
    // the division race (pro leagues; ESPN's summary carries each team's division): first place by how much, or last place
    if (/^(nba|wnba|nhl|nfl|mlb)$/.test(lg)) (((sum.standings || {}).groups) || []).forEach(function (gr) {
      var es = ((gr.standings || {}).entries || []), dv = String(gr.header || "").replace(/^\d{4}(-\d{2,4})?\s+/, "").replace(/\s+Standings$/i, "").replace(/^American League/, "AL").replace(/^National League/, "NL").trim();
      if (es.length < 4 || !dv || dv.length > 20) return;
      var st = function (e, ab) { var s = (e.stats || []).filter(function (x) { return x.abbreviation === ab; })[0]; return s ? s.displayValue : ""; };
      var gp = function (e) { return (+st(e, "W") || 0) + (+st(e, "L") || 0); };
      es.forEach(function (e, n) { var i = String(e.id || ""); if (!T[i] || gp(e) < 8) return;
        // hockey standings have no games-behind: the lead is in points (Nov 20, 2026)
        var pts = lg === "nhl", gap0 = pts ? (+st(e, "PTS") || 0) - (+st(es[1], "PTS") || 0) : 0, back = pts ? (+st(es[0], "PTS") || 0) - (+st(e, "PTS") || 0) : parseFloat(st(e, "GB"));
        if (n === 0) { var gb2 = pts ? gap0 : parseFloat(st(es[1], "GB")); if (!(gb2 > 0)) return;
          add("div|" + i, 38, T[i].name + " lead the " + dv + " by " + (pts ? (gb2 === 1 ? "a point" : gb2 + " points") : gb2 === 1 ? "a game" : gb2 === 0.5 ? "half a game" : gb2 + " games")); }
        else if (n === es.length - 1 && back >= (pts ? 5 : 3)) add("divlast|" + i, 30, T[i].name + " are last in the " + dv);
        // Nov 20, 2026 (DJ: a line on every slate game): the place in the division, a real fact the card doesn't show
        else add("place|" + i, 16 - n / 10, T[i].name + " are " + ORD(n + 1) + " in the " + dv); });
      // 3.204.1 (DJ: "more matchup one-liners"; a result that moves a team in the table): both teams in this division, and a win
      // here would lift the one behind level with or past the other, for a top-three place. Games behind (points in hockey: a win is worth 2)
      var ea = es.filter(function (e) { return String(e.id) === A; })[0], eh = es.filter(function (e) { return String(e.id) === H; })[0];
      if (ea && eh && gp(ea) >= 8 && gp(eh) >= 8) { var na = es.indexOf(ea), nh = es.indexOf(eh), up = na > nh ? A : H, dn = oth(up), eu = up === A ? ea : eh, ed = up === A ? eh : ea;
        var pts = lg === "nhl", d = pts ? (+st(ed, "PTS") || 0) - (+st(eu, "PTS") || 0) : parseFloat(st(eu, "GB")) - parseFloat(st(ed, "GB")), win = pts ? 2 : 1, top = es.indexOf(ed) === 0;
        // hockey: an overtime loss still gives the loser a point, so it "could" (Dec 2, 2026)
        var wd = pts ? " could " : " would ", plc = top ? "first" : ORD(es.indexOf(ed) + 1);
        if (!isNaN(d) && d >= 0 && d <= win && es.indexOf(ed) <= 2) add("divswap", 50, d < win ? "A win over the " + T[dn].name + wd + "lift the " + T[up].name + " past them into " + plc + " in the " + dv
          : "A win over the " + T[dn].name + wd + "pull the " + T[up].name + " level with them for " + plc + " in the " + dv); } });
    // a strong home or road record that the perfect-record line above doesn't cover
    ids.forEach(function (i) { var w = String(T[i].rec[comp.neutralSite ? "-" : i === H ? "home" : "road"] || "").split("-"), W = +w[0], Lw = +w[1];
      if (sport !== "soccer" && w.length >= 2 && Lw > 0 && W + Lw >= 6 && !pvAllHome(T[i], W, Lw) && spNew(i, W, Lw) && W / (W + Lw) >= 0.7) add("good|" + i, 30, T[i].name + " are " + W + "-" + Lw + " " + (i === H ? "at home" : "on the road")); });
    // 3.144.1: each team's season leader, so every team can carry a real fact of its own (the card has one row per team)
    var fbCats = {};
    (sum.leaders || []).forEach(function (L) { var i = String((L.team || {}).id || ""); if (!T[i]) return; var cats = {};
      (L.leaders || []).forEach(function (cat) { var x = (cat.leaders || [])[0]; if (x && x.athlete && x.athlete.displayName) cats[cat.name || ""] = { n: x.athlete.displayName, v: String(x.displayValue || ""), id: String(x.athlete.id || "") }; });
      fbCats[i] = cats;
      var num = function (v, rx) { var m0 = rx.exec(v); return m0 ? parseFloat(m0[1].replace(/,/g, "")) : NaN; };
      if (sport === "football") { var ps = cats.passingYards, ru = cats.rushingYards, re = cats.receivingYards, pick = null;
        if (ru && num(ru.v, /([\d,]+) YDS/) >= 900) pick = ru.n + " has " + num(ru.v, /([\d,]+) YDS/).toLocaleString("en-US") + " rushing yds" + (num(ru.v, /(\d+) TD/) ? " and " + num(ru.v, /(\d+) TD/) + " TD" : "");
        else if (re && num(re.v, /([\d,]+) YDS/) >= 900) pick = re.n + " has " + num(re.v, /([\d,]+) YDS/).toLocaleString("en-US") + " receiving yds" + (num(re.v, /(\d+) TD/) ? " and " + num(re.v, /(\d+) TD/) + " TD" : "");
        else if (ps && num(ps.v, /(\d+) TD/) >= 8) pick = ps.n + " has " + num(ps.v, /(\d+) TD/) + " TD passes and " + (num(ps.v, /(\d+) INT/) || 0) + " INT";
        if (pick) add("lead|" + i, 22, pick + " for " + T[i].abbr); }
      if (sport === "bball" && !c.some(function (x) { return x.k === "scorer|" + i; })) { var pt = cats.points || cats.pointsPerGame; var pv0 = pt ? parseFloat(pt.v) : NaN;
        if (pt && pv0 >= 12) add("scorer|" + i, 20, pt.n + " averages " + pv0 + " points for " + T[i].abbr); }
      if ((sport === "hockey" || sport === "soccer") && !c.some(function (x) { return x.k === "goals|" + i; })) { var gq = cats.goals || cats.goalsLeaders; var gv = gq ? (/Goals:\s*(\d+)/i.test(gq.v) ? +/Goals:\s*(\d+)/i.exec(gq.v)[1] : parseInt(gq.v, 10)) : NaN;
        if (gq && gv >= 3) add("goals|" + i, 18, gq.n + " has " + gv + " goals for " + T[i].abbr); }
    });
    var nf1 = function (v) { var x = parseFloat(String(v == null ? "" : v).replace(/,/g, "")); return isNaN(x) ? NaN : x; }, d1 = function (x) { return String(Math.round(x * 10) / 10); };
    var vb = function (pl, sg) { return sing ? sg : pl; }, thN = function (i) { return (sing ? "" : "the ") + T[i].name; };
    // change 4 (the review: always points, even when a player's rebounds or assists stand out more): basketball's standout player stat.
    // A double-double, a big rebounder or passer, or a big scorer, each from ESPN's season leaders
    if (sport === "bball") { var BIG = /^(nba|wnba)$/.test(lg) ? { pts: 25, reb: 10, ast: 8 } : { pts: 19, reb: 9, ast: 6 };
      ids.forEach(function (i) { var cs = fbCats[i] || {}, P = cs.pointsPerGame || cs.points, Rb = cs.reboundsPerGame || cs.rebounds, As = cs.assistsPerGame || cs.assists;
        var pv = P ? nf1(P.v) : NaN, rv = Rb ? nf1(Rb.v) : NaN, av = As ? nf1(As.v) : NaN;
        if (P && Rb && P.n === Rb.n && pv >= 10 && rv >= 8) add("dd|" + i, 30, P.n + " averages " + d1(pv) + " points and " + d1(rv) + " rebounds for " + T[i].abbr);
        else if (P && As && P.n === As.n && pv >= 10 && av >= 7) add("dd|" + i, 30, P.n + " averages " + d1(pv) + " points and " + d1(av) + " assists for " + T[i].abbr);
        else { if (Rb && rv >= BIG.reb) add("reb|" + i, 23, Rb.n + " averages " + d1(rv) + " rebounds for " + T[i].abbr);
          if (As && av >= BIG.ast) add("ast|" + i, 23, As.n + " averages " + d1(av) + " assists for " + T[i].abbr);
          if (P && pv >= BIG.pts) c.forEach(function (x) { if (/^scorer\|/.test(x.k) && x.k.split("|")[1] === i) x.sc = 25; }); } });
      c = c.filter(function (x) { return !(/^scorer\|/.test(x.k) && c.some(function (y) { return y.k === "dd|" + x.k.split("|")[1]; })); });
      // change 5: what the two teams' season scoring says about the game, from ESPN's points for and against (one decimal, as ESPN gives them)
      var LV = { nba: [120, 108, 8], wnba: [88, 76, 8], ncaam: [85, 63, 15], ncaaw: [80, 56, 18] }[lg];
      if (LV && TS[A] && TS[H]) { var pf = function (i) { return nf1(TS[i].avgPoints); }, pa = function (i) { return nf1(TS[i].avgPointsAgainst); };
        if (ids.every(function (i) { return !isNaN(pf(i)) && !isNaN(pa(i)); })) { var mx = null;
          ids.forEach(function (i) { var o = oth(i); if (!mx && pf(i) >= LV[0] && pa(o) <= LV[1]) mx = ["ovd", 40, "Strength on strength: " + T[i].name + " " + vb("score ", "scores ") + d1(pf(i)) + " points a game, " + thN(o) + " " + vb("allow ", "allows ") + d1(pa(o))]; });
          if (!mx && pa(A) <= LV[1] && pa(H) <= LV[1]) mx = ["def2", 36, "Two stingy defenses: " + T[A].name + " " + vb("allow ", "allows ") + d1(pa(A)) + " points a game, " + T[H].name + " " + d1(pa(H))];
          if (!mx && pf(A) >= LV[0] && pf(H) >= LV[0]) mx = ["off2", 36, "Points likely: " + T[A].name + " " + vb("score ", "scores ") + d1(pf(A)) + " a game, " + T[H].name + " " + d1(pf(H))];
          if (!mx) ids.forEach(function (i) { var o = oth(i), mi = pf(i) - pa(i), mo = pf(o) - pa(o); if (!mx && mi >= LV[2] && mo <= -LV[2] / 2)
            mx = ["mgap", 30, T[i].name + " " + vb("win ", "wins ") + "by " + d1(mi) + " points a game on average, " + thN(o) + " " + vb("lose ", "loses ") + "by " + d1(-mo)]; });
          if (mx) add(mx[0], mx[1], mx[2]); } } }
    // Dec 30, 2026 (DJ, on the Game of the day's "CFP quarterfinals kick off with a Fiesta Bowl between Utah and Miami and a host of
    // star players": "Repeat of information already on the card"): football lines about both teams, from ESPN's own numbers.
    // An opponent both played in their last five games, with each score; then one team's strength against the other's
    if (sport === "football") { var co = null, eA = formEv[A] || [], eH = formEv[H] || [];
      eA.forEach(function (x) { eH.forEach(function (y) { var o = (x.opponent || {}).displayName; if (o && o === (y.opponent || {}).displayName) co = {}, co[A] = x, co[H] = y; }); });
      if (co) { var cg = function (i) { var e = co[i], a0 = +e.homeTeamScore || 0, b0 = +e.awayTeamScore || 0, ot = /\b(\d?)OT\b/.exec(String(e.score || ""));
          return { w: e.gameResult === "W", l: e.gameResult === "L", m: ot ? 0 : Math.abs(a0 - b0), s: Math.max(a0, b0) + "-" + Math.min(a0, b0) + (ot ? " in " + ({ 2: "double ", 3: "triple " }[ot[1]] || "") + "overtime" : "") }; };
        var gA = cg(A), gH = cg(H), on = (lg === "nfl" ? "the " : "") + oppNm(co[A].opponent), nA = T[A].name, nH = T[H].name, two = nA + " " + gA.s + ", " + nH + " " + gH.s;
        if (gA.w && gH.w) { var cl2 = gA.m <= 3 && gH.m <= 3; add("common", cl2 ? 58 : 38, (cl2 ? "Both barely got past " : "Both beat ") + on + " this season: " + two); }
        else if (gA.l && gH.l) add("common", 36, "Both lost to " + on + " this season: " + two);
        else if (gA.w && gH.l || gA.l && gH.w) { var cw = gA.w ? A : H, cw1 = cw === A; add("common", 45, T[cw].name + " beat " + on + " " + (cw1 ? gA : gH).s + ", " + T[oth(cw)].name + " lost to them " + (cw1 ? gH : gA).s); } }
      // [ESPN's stat, what counts as strong, what counts as stingy], college and NFL
      var FL = { ncaaf: { totalPointsPerGame: [36, 17], rushingYardsPerGame: [190, 100], passingYardsPerGame: [285, 180] }, nfl: { totalPointsPerGame: [27, 19], rushingYardsPerGame: [140, 95], passingYardsPerGame: [250, 190] } }[lg], fx = null;
      if (FL && TS[A] && TS[H]) { Object.keys(FL).forEach(function (k) { ids.forEach(function (i) { var o = oth(i), f = nf1(TS[i][k]), v = nf1(TS[o][k + "Allowed"]), q = FL[k]; if (!(f >= q[0] && v > 0 && v <= q[1])) return;
            var z = f / q[0] + q[1] / v; if (fx && fx.z >= z) return;
            var kd = k.charAt(0); fx = { z: z, tx: "Strength on strength: " + T[i].name + (kd === "t" ? vb(" score ", " scores ") + d1(f) + " points" : vb(" average ", " averages ") + d1(f) + (kd === "r" ? " rushing" : " passing") + " yards") + " a game, " + thN(o) + vb(" allow ", " allows ") + d1(v) }; }); });
        if (fx) add("ovd", 42, fx.tx); } }
    // change 7: the last game, only when it stood out (overtime, or a blowout either way), and only when it was in the last eight days
    if (sport === "bball" || sport === "hockey") ids.forEach(function (i) { var ev = formEv[i] || [], e = ev[ev.length - 1]; if (!e || !(e.opponent || {}).displayName) return;
      var ago = (new Date(comp.date).getTime() - new Date(e.gameDate).getTime()) / 864e5; if (!(ago > 0 && ago <= 8)) return;
      var hs = +e.homeTeamScore || 0, as0 = +e.awayTeamScore || 0, mg = Math.abs(hs - as0), won = e.gameResult === "W", o = (/^(nba|wnba|nhl)$/.test(lg) ? "the " : "") + oppNm(e.opponent), sx = String(e.score || "");
      var ot = /\b(\d)OT\b/.exec(sx), so = /\bSO\b/.test(sx);
      // hockey: a quarter of games go past regulation, so only its blowouts count
      if (sport === "hockey" && (so || ot || /\bOT\b/.test(sx))) {}
      else if (so) add("last|" + i, 24, T[i].name + " " + (won ? vb("won a shootout against ", "won a shootout against ") : vb("lost a shootout to ", "lost a shootout to ")) + o + " last time out");
      else if (ot || /\bOT\b/.test(sx)) add("last|" + i, 24, T[i].name + " " + (won ? "won in " : "lost in ") + (ot && +ot[1] === 2 ? "double " : ot && +ot[1] === 3 ? "triple " : "") + "overtime " + (won ? "against " : "to ") + o + " last time out");
      // a blowout only against a team Slate knows (college: never "beat Lyon Scots by 90", a small-college exhibition)
      else if (mg >= (sport === "hockey" ? 5 : /^ncaa/.test(lg) ? 35 : 25) && (!/^ncaa/.test(lg) || ((typeof window !== "undefined" && window.TEAM_LIST) || []).some(function (r) { return r[0] === e.opponent.displayName; }))) add("last|" + i, 22, T[i].name + " " + (won ? "beat " + o + " by " + mg : "lost by " + mg + " to " + o) + " last time out"); });
    // change 8 (soccer): the season's goals for and against, from ESPN's summary (checked against the table's goal difference so a cup
    // total never passes as a league one), and the league's best goal difference
    if (sport === "soccer" && /^(epl|laliga|seriea|bundesliga|ligue1|mls)$/.test(lg) && ent.length >= 10) { var GD = {}, GPt = {};
      ent.forEach(function (e) { var sv = {}; (e.stats || []).forEach(function (x) { sv[x.abbreviation] = x.displayValue; }); GD[String(e.id || "")] = parseInt(String(sv.GD || "").replace("+", ""), 10); GPt[String(e.id || "")] = parseInt(sv.GP, 10); });
      var gdv = Object.keys(GD).map(function (k) { return GD[k]; }).filter(function (x) { return !isNaN(x); }).sort(function (a, b) { return b - a; });
      ids.forEach(function (i) { var t0 = TS[i] || {}, gf = nf1(t0.totalGoals), ga = nf1(t0.goalsConceded), gp = GPt[i];
        if (isNaN(gf) || isNaN(ga) || !(gp >= 8) || gf - ga !== GD[i] || c.some(function (x) { return x.k === "g5a|" + i || x.k === "g5f|" + i || x.k === "g5" && x.tx.indexOf(T[i].name) >= 0; })) return;
        if (ga / gp <= 0.8) add("def|" + i, 38, T[i].name + " have conceded only " + ga + " in " + gp + " league games");
        else if (ga / gp >= 2) add("leak|" + i, 34, T[i].name + " have conceded " + ga + " in " + gp + " league games");
        if (gf / gp >= 2.2) add("att|" + i, 36, T[i].name + " have scored " + gf + " in " + gp + " league games");
        if (pos[i] !== 1 && GD[i] > 0 && GD[i] === gdv[0] && gdv[1] < gdv[0]) add("gd|" + i, 40, T[i].name + " have the league's best goal difference (+" + GD[i] + ")"); }); }
    // Dec 21, 2026 (DJ, on "Patriots and Chiefs understand the playoff stakes…": "doesn't help me understand what the playoff stakes actually
    // are. Find a way to show that"): the NFL playoff picture from ESPN's conference standings (pvRace): each team's seed, what it has
    // clinched or how far it is from the last spot, and how far behind its division leader. It replaces a headline that only says "playoff"
    if (lg === "nfl" && sum.pvRace && ids.every(function (i) { return sum.pvRace[i] && sum.pvRace[i].seed > 0; })) { var RC = sum.pvRace;
      // 4.39.0: what each team can still win comes from nflRace (below), so a clinched team still fighting for its division says so
      var x1 = RC[A], x2 = RC[H], one = function (i) { return nflStake(RC[i], "the " + T[i].name, i === H && x1.conf === x2.conf && !x1.out, ORD, comp.id); };
      var top = x1.div === x2.div && x1.divOpen ? [x1, x2].filter(function (x) { return x.leads; })[0] : null, chs = top === x1 ? x2 : x1;
      if (x1.out && x2.out) add("race", 30, "Both teams are out of the playoff race");
      // two rivals playing for the division: that is the game's stake, whatever each has clinched
      else if (top && chs.divGap != null) { var nT = T[top === x1 ? A : H].name, nC = T[top === x1 ? H : A].name, both = [x1, x2].every(function (x) { return x.win === "division" && x.winEv === String(comp.id); });
        add("race", 64, (both ? "The winner clinches the " + top.div : "First place in the " + top.div + " is on the line") + ": the " + nT + " (" + nflRec(top) + ") are " + (chs.divGap ? nflGames(chs.divGap) + " ahead of" : "level with") + " the " + nC + " (" + nflRec(chs) + ")" + (top.cl && chs.cl ? ", and both already have a playoff spot" : "")); }
      else add("race", 62, "Playoff race: " + one(A) + ", and " + one(H));
      c = c.filter(function (x) { return !(x.k === "art" && /playoff|postseason|wild.?card|seed/i.test(x.tx)); }); }
    // Nov 20, 2026 (DJ: "We need some one-liner text to show for every slate game"): last real facts before the plain records line
    // the soccer table, both places
    // (no "Bournemouth (7th) host Forest (16th)": the card shows each team's place, 3.121.11)
    // a home or road record the lines above didn't use, whatever it is (the card shows only the overall record)
    ids.forEach(function (i) { var r0 = String(T[i].rec[comp.neutralSite ? "-" : i === H ? "home" : "road"] || ""), w = r0.split("-").map(Number);
      if (sport !== "soccer" && w.length >= 2 && !w.some(isNaN) && w[0] + w[1] >= 3 && !pvAllHome(T[i], w[0], w[1]) && spNew(i, w[0], w[1]) && !c.some(function (x) { return x.k === "perf|" + i || x.k === "bad|" + i || x.k === "good|" + i; }))
        add("split|" + i, 12 + Math.abs(w[0] / (w[0] + w[1]) - 0.5) * 6, T[i].name + " are " + r0 + " " + (i === H ? "at home" : "on the road")); });
    // ESPN's preview headline: a solid fallback
    var hd = String(((sum.article || {}).headline) || "").trim().replace(/\s+(?=[,;:])/g, "");   // ESPN's own typo: "Derkack , Dayton"
    // 3.183.3 (DJ: "One liner for ND says they're ranked 3 while the matchup shows 4"): ESPN's headline carries its own ranking
    // (here the playoff committee's); its "No. N Team" is rewritten to the card's ranking, or dropped when the card shows none
    ids.forEach(function (i) { var w = String(T[i].full || "").split(" "), nms = [w.slice(0, -1).join(" "), w.slice(0, -2).join(" "), T[i].full, w[0]].filter(function (x) { return x && x.length >= 3; });
      nms.sort(function (a, b) { return b.length - a.length; }).some(function (nm0) { var re = new RegExp("\\bNo\\. \\d+ (?=" + nm0.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b)"); if (!re.test(hd)) return false;
        hd = hd.replace(re, ""); return true; }); });
    // 3.195.5 (DJ: "the Indiana one is confusing 'bucket'"): a headline quoting a nickname or trophy it doesn't explain ("winning 'Bucket'") is left out
    if (/(^|\s)['‘"“][A-Z][^'’"”]{0,24}['’"”](\s|$|[.,!?])/.test(hd)) hd = "";
    // 3.197.2 (DJ: "'Dallas Takes on Boston' is extremely repetitive"): a headline that opens with the matchup ("Rockets face the
    // Lakers…", "Dallas takes on Boston, aims…") is left out; the streak or stake it mentions comes from the facts below instead
    if (hd && pvMatchOpen(hd, ids.reduce(function (a, i) { var w = String(T[i].full || "").split(" "); return a.concat([T[i].name, T[i].full, T[i].abbr, w.length > 1 ? w[w.length - 1] : "", w.length > 1 ? w.slice(0, -1).join(" ") : ""]); }, []))) hd = "";
    if (hd && g && hlStageOff(g, hd)) hd = "";
    // 3.221.7 (DJ: "I don't really understand the matchup one liner": "Wemby doesn't see Spurs making Friday's NBA Cup final vs. Celtics
    // as start of revenge tour"): a news story's headline, not a fact about the game. Left out: what someone says, sees or thinks, and
    // any name the game's own data doesn't use (a nickname like "Wemby"; the teams, players, places and event names are known)
    if (hd && pvHeadNews(hd, sum)) hd = "";   // 3.217.4: the headline's round isn't this game's (written before the group stage ended)
    if (hd && hd.length <= 120 && !pvBlandHead(hd, ids.reduce(function (a, i) { var w = String(T[i].full || "").split(" "); return a.concat([T[i].name, T[i].full, T[i].abbr, w.length > 1 ? w[w.length - 1] : "", w.length > 2 ? w.slice(-2).join(" ") : "", w.length > 1 ? w.slice(0, -1).join(" ") : ""]); }, []))) add("art", 44, hd);   // 3.144.1: ESPN's preview headline is the storyline (rivalry, holiday, what's at stake)
    // a playoff game (3.92.0): the regular-season table, division race and season series no longer decide anything
    if (post) c = c.filter(function (x) { return !/^(div|divlast|topclash|relclash|leader|gap|unbs|winless|unb0|ser|top|chase|drop|close)(\||$)/.test(x.k); });
    // Dec 21, 2026 (DJ: "I don't think any game should never have any one liner. There can always show team leaders"): when nothing
    // else reaches the bar, each team's season leader from ESPN, whatever the number (football's rows come from the same leaders below)
    if (!c.some(function (x) { return x.sc >= 18; })) ids.forEach(function (i) { var cs = fbCats[i] || {}, n0 = function (v) { var m0 = /(?:Goals|Assists):\s*(\d+)/i.exec(v); return m0 ? +m0[1] : parseFloat(String(v).replace(/,/g, "")); };
      var pick = [["pointsPerGame", " averages ", " points"], ["points", sport === "bball" ? " averages " : " has ", " points"], ["goalsLeaders", " has ", " goals"], ["goals", " has ", " goals"], ["assistsLeaders", " has ", " assists"], ["passingYards", "", ""]].filter(function (k) { return cs[k[0]] && n0(cs[k[0]].v) > 0; })[0];
      if (!pick) return; var x = cs[pick[0]], v = n0(x.v);
      add("ldr|" + i, 18, pick[0] === "passingYards" ? x.n + " leads " + T[i].abbr + " with " + x.v : x.n + pick[1] + v + (v === 1 ? pick[2].replace(/s$/, "") : pick[2]) + " for " + T[i].abbr); });
    if (!c.length) {  // nothing stands out (or the game has started and ESPN dropped the pre-game notes): records, plainly
      var rc = function (x) { return T[x].rec.total ? " (" + T[x].rec.total + ")" : ""; };
      pvCompute.fb = true;
      return T[A].name && T[H].name ? T[A].name + rc(A) + (comp.neutralSite ? " vs " : " at ") + T[H].name + rc(H) : null;
    }
    // "Both on a roll" (or a hot team against a cold one) already says each team's streak: drop the single-team streak lines
    if (c.some(function (x) { return x.k === "bothhot" || x.k === "form"; })) c = c.filter(function (x) { return !/^(won|lost|unb)\|/.test(x.k); });
    // 3.206.1 (DJ: "I don't want rules like one one-liner a day… multiple one-liners written for each game and the one that provides the
    // most value is selected"): no caps across games; each candidate's score is its value, and the best one leads
    c.sort(function (x, y) { return y.sc - x.sc; });
    var idIn = function (k) { return String(k || "").split("|").filter(function (x) { return T[x]; })[0] || ""; };
    pvCompute.tm = idIn(c[0].k) ? T[idIn(c[0].k)].abbr : "";
    pvCompute.sc = c[0].sc; pvCompute.f = c[0].k === "art" ? "" : c[0].tx;   // for pvBlend (105-pv-notes.js): how strong the line is, and its best fact alone
    // 3.144.1 (DJ: "I expect more with the one liners for my slate tomorrow"): the card shows one "ABBR: fact" row per team, so the
    // line gives each team its own facts: a storyline or matchup fact first (ESPN's preview headline, both streaks, a coin flip, the
    // spread or the over/under moving), then each team's best fact, plus its second best when it's strong and short
    var STREAK = /^(form|bothhot|won|lost|unb|form5|slump)$/, k0 = function (x) { return x.k.split("|")[0]; };
    var mu = c.filter(function (x) { return !idIn(x.k) && x.sc >= 28; })[0], streaky = mu && /^(form|bothhot)$/.test(mu.k);
    pvCompute.mu = mu ? mu.tx : "";
    // change 2 (the review: "Maple Leafs bring 4-game losing streak into matchup…; Maple Leafs have lost four straight"): a team's own fact
    // goes when ESPN's headline already says it: its streak, its home or road run, or the player the headline names
    if (mu && mu.k === "art") { var hdL = mu.tx.toLowerCase();
      ids.forEach(function (i) { var w0 = String(T[i].full || "").split(" "); if (![T[i].name, T[i].full, w0[w0.length - 1], w0.slice(0, -1).join(" ")].some(function (n) { return n && n.length >= 3 && mu.tx.indexOf(n) >= 0; })) return;
        c = c.filter(function (x) { if (idIn(x.k) !== i) return true; var kk = k0(x);
          if (/streak|straight|in a row/.test(hdL) && /^(won|lost)$/.test(kk)) return false;
          if ((/\bhome\b/.test(hdL) && i === H || /\broad\b/.test(hdL) && i === A) && /^(perf|good|bad|split)$/.test(kk)) return false;
          return true; }); });
      c = c.filter(function (x) { if (!/^(scorer|dd|reb|ast|lead|goals|ldr)$/.test(k0(x))) return true; var pn = /^(.+?) (averages|has|leads)\b/.exec(x.tx), ln0 = pn ? pn[1].split(" ").pop() : "";
        return !(ln0.length >= 3 && new RegExp("\\b" + esc(ln0) + "\\b").test(mu.tx)); }); }
    // "…would lift Sunderland out of the drop zone" already says where they are: that team's drop-zone line goes
    var dz = mu && /^jump\|dz/.test(mu.k) ? mu.k.split("|dz")[1] : ""; if (dz) c = c.filter(function (x) { return x.k !== "drop|" + dz; });
    var used = mu ? [mu] : [], order = sport === "soccer" ? [H, A] : [A, H], parts = mu ? [mu.tx] : [];
    // 3.220.0 (DJ: "Football games should show team one-liners for each team always stating the team's starting qb, and then the
    // team's best player's stats… which can be the qb if they are considered the team's best"): one row per team, "QB <name> · <best>".
    // The starter is the depth chart's (pvQB), else the season passing leader if he isn't hurt. The best player: the most productive
    // of the passing, rushing and receiving leaders (pass yds count 0.4, every TD 6 more yards)
    var fbRow = {};
    if (sport === "football") { var hurt0 = {}; (sum.injuries || []).forEach(function (t) { (t.injuries || []).forEach(function (x) { if (/out|reserve|suspen|doubt/i.test(String(x.status || ""))) hurt0[String((x.athlete || {}).id || "")] = 1; }); });
      ids.forEach(function (i) { var cs = fbCats[i] || {}, nm0 = function (v, rx) { var m0 = rx.exec(v || ""); return m0 ? parseFloat(m0[1].replace(/,/g, "")) : 0; };
        var q = (qbx || []).filter(function (x) { return x.team === i && x.name; })[0], ps = cs.passingYards;
        var qn = q ? q.name : ps && !hurt0[ps.id] ? ps.n : "", qid = q ? q.id : ps ? ps.id : "";
        var opts = [];
        if (ps && nm0(ps.v, /([\d,]+) YDS/)) opts.push({ id: ps.id, n: ps.n, w: nm0(ps.v, /([\d,]+) YDS/) * 0.4 + nm0(ps.v, /(\d+) TD/) * 6, tx: nm0(ps.v, /([\d,]+) YDS/).toLocaleString("en-US") + " pass yds, " + nm0(ps.v, /(\d+) TD/) + " TD, " + nm0(ps.v, /(\d+) INT/) + " INT" });
        [["rushingYards", "rush"], ["receivingYards", "rec"]].forEach(function (kk) { var x = cs[kk[0]], y = x ? nm0(x.v, /([\d,]+) YDS/) : 0; if (!y) return;
          opts.push({ id: x.id, n: x.n, w: y + nm0(x.v, /(\d+) TD/) * 6, tx: y.toLocaleString("en-US") + " " + kk[1] + " yds" + (nm0(x.v, /(\d+) TD/) ? ", " + nm0(x.v, /(\d+) TD/) + " TD" : "") }); });
        opts = opts.filter(function (o) { return !hurt0[o.id]; }).sort(function (a, b) { return b.w - a.w; });
        var best = opts[0], qbPart = qn ? "QB " + qn + (q && q.first ? " (first start)" : "") : "";
        if (best && qn && best.id && best.id === qid) qbPart += " " + best.tx;
        else if (best && qn && best.n === qn) qbPart += " " + best.tx;
        var row = qbPart && best && (best.id !== qid && best.n !== qn) ? qbPart + " · " + best.n + " " + best.tx : qbPart || (best ? best.n + " " + best.tx : "");
        if (row) fbRow[i] = T[i].abbr + ": " + row; });
      c = c.filter(function (x) { return !/^qb1\|/.test(x.k); }); }
    order.forEach(function (i) {
      if (fbRow[i]) { parts.push(fbRow[i]); return; }
      var mine = c.filter(function (x) { return idIn(x.k) === i && x.k !== "art" && used.indexOf(x) < 0 && !(streaky && STREAK.test(k0(x))) && !(mu && /^(tight|big)$/.test(mu.k) && /^(pred|coin)$/.test(k0(x))); });
      // 3.206.1 (DJ: "If none provide value, then none are shown"): a team's place in its division or a plain home/road split isn't enough
      var f1 = mine[0]; if (!f1 || f1.sc < 18) return; used.push(f1); parts.push(f1.tx);
      var f2 = mine.filter(function (x) { return k0(x) !== k0(f1) && !(STREAK.test(k0(x)) && STREAK.test(k0(f1))) && !(/^(qb1)$/.test(k0(f1))); })[0];
      if (f2 && f2.sc >= 28 && f1.tx.length + f2.tx.length <= 110) { used.push(f2); parts.push(f2.tx); } });
    var t = parts.length ? parts.join("; ") : c[0].sc >= 18 ? c[0].tx : "";
    if (parts.length > 1) pvCompute.tm = "";
    return t;
  }
  // football, before kickoff: is either team starting a quarterback for the first time this season? The depth chart's QB1 against the team's season
  // passing leader; when they differ, QB1's game log says whether he's had a starter's game (15+ pass attempts) this season. Depth charts are cached for the session.
  // a team's offense from its ESPN depth chart, first name at each spot: { qb, rb, wr1, wr2, wr3, te } (each { id, name, pos })
  // 3.249.0: shared with the starting-QB step (bxDepth, 110-box-score.js), kept 20 minutes so a change on ESPN shows
  function depthOf(lg, id) { return bxDepth(bxBase(lg), id); }
  // 3.221.7 (DJ: "Didn't the Spurs beat the Celtics when they played this season?"): ESPN leaves the season series off some games (the
  // NBA Cup final, other neutral-site games). Then the away team's schedule gives this season's earlier meetings: sum.pvMeet = [{ w, l, ws, ls }]
  function pvMeet(lg, sum) {
    var comp = ((sum && sum.header || {}).competitions || [])[0] || {}, ks = comp.competitors || [];
    if ((sum.seasonseries || []).length || !/^(nba|wnba|nhl|nfl|mlb)$/.test(lg) || ks.length !== 2 || ((comp.status || {}).type || {}).state !== "pre") return Promise.resolve();
    var a = String((ks[0].team || {}).id || ""), b = String((ks[1].team || {}).id || ""); if (!a || !b) return Promise.resolve();
    var yr = String(((sum.header || {}).season || {}).year || "");
    return rkFetch(bxApi(lg, "teams/" + a + "/schedule")).then(function (d) { var out = [];
      if (!d || !yr || String((d.season || {}).year || "") !== yr) return;   // this season's games only, never last season's
      ((d && d.events) || []).forEach(function (e) { var c = (e.competitions || [])[0] || {}, cs = c.competitors || [];
        if (!((c.status || {}).type || {}).completed || String(e.id) === String(comp.id) || !cs.some(function (k) { return String((k.team || {}).id) === b; })) return;
        var sc = function (k) { return Number(((k.score || {}).value != null ? k.score.value : (k.score || {}).displayValue)) || 0; }, w = cs.filter(function (k) { return k.winner; })[0], l = cs.filter(function (k) { return k !== w; })[0];
        if (w && l) out.push({ w: String((w.team || {}).id), l: String((l.team || {}).id), ws: sc(w), ls: sc(l) }); });
      sum.pvMeet = out; });
  }
  // 4.39.0 (DJ, Dec 31, 2026: "ensure accuracy in showing nfl playoffs stakes and standings"): the NFL playoff picture, worked out
  // once from ESPN's standings by division (?level=3) for the one-liners, the morning email and the write-ups (worker/stakes.js).
  // ESPN's seed, clinch mark (x playoffs, y wild card, z division, * bye, e out) and tiebreaks are used as they are. What is added
  // is only what the records alone prove, never a tiebreak guess:
  //   divOpen   nobody has won the division yet            leads     first in it now
  //   divGap    games behind first, only when the team can still pass it on record alone (level or not); rival = who
  //   onlyDiv   no wild card left: three teams that can't win this team's way in will finish ahead of it whatever happens
  //   byeGap    games behind the No. 1 seed, by the same test     cutGap    games from the last playoff spot (or from the first team out)
  // { team id: {...} }
  //   win       what a win in game winEv clinches whatever else happens: bye, division or playoffs (scripts/nflclinch.py proves it;
  //             wins = its saved list). Left out once the team's record moved on or ESPN already marks it clinched
  function nflRace(d, wins) {
    var all = [], out = {};
    ((d && d.children) || []).forEach(function (cf) { (cf.children || []).forEach(function (dv) { (((dv.standings || {}).entries) || []).forEach(function (e) {
      var sv = {}; (e.stats || []).forEach(function (x) { sv[x.name] = x; }); var n = function (k) { return +((sv[k] || {}).value) || 0; }, tm = e.team || {};
      var x = { id: String(tm.id || ""), name: tm.displayName || "", nick: tm.shortDisplayName || tm.name || "", abbr: tm.abbreviation || "", conf: cf.abbreviation || "", div: dv.name || "", seed: n("playoffSeed"), w: n("wins"), l: n("losses"), t: n("ties"),
        cl: String((sv.clincher || {}).displayValue || "").trim() };
      x.pts = x.w + x.t / 2; x.left = Math.max(0, 17 - x.w - x.l - x.t); x.out = /e/.test(x.cl); all.push(x); }); }); });
    var gb = function (a, b) { return ((b.w - a.w) + (a.l - b.l)) / 2; };
    all.forEach(function (x) {
      var mates = all.filter(function (y) { return y.conf === x.conf; }).sort(function (a, b) { return a.seed - b.seed; }), dv = mates.filter(function (y) { return y.div === x.div; }), max = x.pts + x.left;
      var at = function (n) { return mates.filter(function (y) { return y.seed === n; })[0]; };
      x.leads = dv[0] === x; x.divOpen = !dv.some(function (y) { return /[z*]/.test(y.cl); });
      var lead = x.leads ? dv[1] : dv[0];
      if (!x.out && x.divOpen && lead && !/y/.test(x.cl)) { if (x.leads) { x.rival = lead; x.divLead = gb(lead, x); } else { x.divBack = gb(x, lead); x.rival = lead; if (max > lead.pts) x.divGap = x.divBack; } }
      if (!x.out && !x.cl) {
        // sure to finish ahead: at most one of them per division can be a division winner, and there are three wild cards
        var sure = mates.filter(function (y) { return y !== x && y.pts > max; }), dvs = {}; sure.forEach(function (y) { dvs[y.div] = 1; });
        x.onlyDiv = sure.length - Object.keys(dvs).length >= 3;
        var cut = at(x.seed > 7 ? 7 : 8); if (cut) { x.cut = cut; x.cutGap = x.seed > 7 ? gb(x, cut) : gb(cut, x); }
      }
      var s1 = at(1); if (!x.out && x !== s1 && s1 && !/\*/.test(s1.cl) && max > s1.pts && (/[z*]/.test(x.cl) || x.divOpen && (x.leads || x.divGap != null))) { x.byeGap = gb(x, s1); x.byeTo = s1; }
      var wn = ((wins || {}).teams || {})[x.abbr];
      if (wn && !x.out && wn.rec === nflRec(x) && !(/\*/.test(x.cl) || wn.win === "division" && /z/.test(x.cl) || wn.win === "playoffs" && x.cl)) { x.win = wn.win; x.winEv = String(wn.ev); x.winVs = wn.vs; }
      if (x.id) out[x.id] = x;
    });
    return all.length === 32 ? out : null;   // a table with a team missing proves nothing
  }
  function nflRec(x) { return x.w + "-" + x.l + (x.t ? "-" + x.t : ""); }
  function nflWin(x) { return x.win === "bye" ? "the first-round bye" : x.win === "division" ? "the " + x.div : "a playoff spot"; }
  function nflGames(n) { return n === 0.5 ? "half a game" : n === 1 ? "a game" : n + " games"; }
  // one team's place and what it is playing for, in words: nm = "the Lions", same = the conference was just named
  function nflStake(x, nm, same, ORD, ev) {
    if (!x.win || x.winEv !== String(ev || "")) return nflPlace(x, nm, same, ORD);
    return nm + ", " + (x.seed > 7 ? ORD(x.seed) + (same ? "" : " in the " + x.conf) : "the " + (same ? "" : x.conf + "'s ") + "No. " + x.seed + " seed") + ", clinch " + nflWin(x) + " with a win";
  }
  function nflPlace(x, nm, same, ORD) {
    var cf = same ? "" : x.conf + "'s ", dn = x.div.replace(x.conf + " ", ""), rv = x.rival ? "the " + x.rival.nick : "", togo = x.left ? " with " + (["", "one", "two", "three", "four"][x.left] || x.left) + " to play" : "";
    if (x.out) return nm + " are out of the playoff race";
    var tx = nm + " are the " + cf + "No. " + x.seed + " seed", and = [];
    if (/\*/.test(x.cl)) return tx + " and have clinched the first-round bye";
    if (x.cl) {
      tx += " and have clinched " + (/z/.test(x.cl) ? "the division" : "a playoff spot");
      if (x.divOpen && x.leads && x.rival) and.push(x.divLead ? nflGames(x.divLead) + " ahead of " + rv + " in the " + dn : "level with " + rv + " in the " + dn);
      else if (x.divGap != null) and.push(x.divGap ? nflGames(x.divGap) + " behind " + rv + " in the " + dn : "level with " + rv + " in the " + dn);
      if (x.seed === 1) and.push("but not the first-round bye yet");
      else if (x.byeGap != null && !and.length) and.push(x.byeGap ? nflGames(x.byeGap) + " behind " + "the " + x.byeTo.nick + " for the bye" : "level with the " + x.byeTo.nick + " for the bye");
      return tx + (and.length ? ", " + and[0] : "");
    }
    if (x.leads) return tx + (x.rival ? ", " + (x.divLead ? nflGames(x.divLead) + " ahead of " + rv + " in the " + dn : "level with " + rv + " in the " + dn) : "");
    if (x.onlyDiv) return nm + " can only get in by winning the " + x.div + (x.divBack ? ", where they're " + nflGames(x.divBack) + " behind " + rv + togo : ", where they're level with " + rv);
    if (x.seed > 7) return nm + " are " + ORD(x.seed) + (same ? "" : " in the " + x.conf) + (x.cut ? ", " + (x.cutGap > 0 ? nflGames(x.cutGap) + " behind the " + x.cut.nick + " for the last playoff spot" + togo : "level with the " + x.cut.nick + ", who hold the last playoff spot on a tiebreaker") : "");
    if (x.divGap != null) return tx + ", " + (x.divGap ? nflGames(x.divGap) + " behind " + rv + " in the " + dn : "level with " + rv + " in the " + dn);
    return tx + (x.cut ? ", " + (x.cutGap > 0 ? nflGames(x.cutGap) + " ahead of the first team out" : "level with the " + x.cut.nick + " but ahead on a tiebreaker") : "");
  }
  // the saved list of what a win clinches (live/nfl-clinch), read at most once per 10 minutes; none = the line goes without it
  var NFLW = { at: 0, p: null };
  function nflWins() {
    if (typeof db === "undefined" || !db) return Promise.resolve(null);
    if (!NFLW.p || Date.now() - NFLW.at > 600000) { NFLW.at = Date.now(); NFLW.p = db.doc("live/nfl-clinch").get().then(function (sn) { return sn.exists ? sn.data() : null; }, function () { NFLW.at = 0; return null; }); }
    return NFLW.p;
  }
  // read once per 10 minutes, for games still to come in December and January's regular season: sum.pvRace = nflRace's answer
  var pvRaceC = {};
  function pvRace(lg, sum) {
    var comp = ((sum && sum.header || {}).competitions || [])[0] || {}, mo = new Date(comp.date || Date.now()).getMonth();
    if (lg !== "nfl" || ((sum.header || {}).season || {}).type !== 2 || !(mo === 11 || mo === 0) || ((comp.status || {}).type || {}).state !== "pre") return Promise.resolve();
    var c0 = pvRaceC[lg]; if (!c0 || Date.now() - c0.at > 10 * 60000) c0 = pvRaceC[lg] = { at: Date.now(), p: rkFetch("https://site.api.espn.com/apis/v2/sports/football/nfl/standings?level=3") };
    return Promise.all([c0.p, nflWins()]).then(function (r) { if (!r[0]) { delete pvRaceC[lg]; return; } sum.pvRace = nflRace(r[0], r[1]); });
  }
  function pvQB(lg, sum) {
    var comp = ((sum && sum.header || {}).competitions || [])[0] || {}, yr = String(((sum.header || {}).season || {}).year || "");
    if (BX_SPORT[lg] !== "football" || ((comp.status || {}).type || {}).state !== "pre") return Promise.resolve([]);
    var lead = {}, hurt = {};  // 3.249.0: lead = the real season passing leader (seasonLeader), not the starter bxStarterQB put in his place
    (sum.leaders || []).forEach(function (L) { var i = String((L.team || {}).id || ""); (L.leaders || []).forEach(function (cat) { if (cat.name === "passingYards") lead[i] = cat.starter && cat.seasonLeader != null ? cat.seasonLeader : String((((cat.leaders || [])[0] || {}).athlete || {}).id || ""); }); });
    (sum.injuries || []).forEach(function (t) { (t.injuries || []).forEach(function (x) { if (/out|reserve|suspen|doubt/i.test(String(x.status || ""))) hurt[String((x.athlete || {}).id || "")] = 1; }); });
    return Promise.all((comp.competitors || []).map(function (k) {
      // 3.220.0 (DJ: football team lines "always stating the team's starting QB"): every team's starter from its depth chart (the
      // backup when QB1 is out), with first: true when he hasn't had a starter's game this season
      var id = String((k.team || {}).id || ""); if (!id) return null;
      return depthOf(lg, id).then(function (dc) { var qb = dc && dc.qb; if (qb && hurt[qb.id]) qb = dc.qb2 && !hurt[dc.qb2.id] ? dc.qb2 : null;
        if (!qb) return null; var st0 = { team: id, name: qb.name, id: qb.id };
        if (!lead[id] || qb.id === lead[id]) return st0;
        return rkFetch("https://site.api.espn.com/apis/common/v3/sports/" + bxBase(lg) + "/athletes/" + qb.id + "/gamelog").then(function (gl) {
          if (!gl) return st0;
          var ai = (gl.names || []).indexOf("passingAttempts"), st = (gl.seasonTypes || []).filter(function (x) { return !/pre|post|bowl/i.test(x.displayName || ""); })[0];
          if (st && ai < 0) return st0;  // not a passer's log: no first-start claim
          var thisYr = st && yr && String(st.displayName || "").indexOf(yr) !== -1, most = 0;
          if (thisYr) (st.categories || []).forEach(function (c) { (c.events || []).forEach(function (e) { most = Math.max(most, parseFloat((e.stats || [])[ai]) || 0); }); });
          if (most < 15) st0.first = true; return st0;
        });
      });
    })).then(function (r) { return r.filter(Boolean); }, function () { return []; });
  }
  var PV = (function () { try { var m = JSON.parse(localStorage.getItem("slate-pv") || "{}"); Object.keys(m).forEach(function (k) { if (/^A ranked showdown/.test((m[k] || {}).text || "") || (/^(nfl|ncaaf)-/.test(k) ? / are without [A-Z][a-z]|^[A-Z][a-z][^ ]* is (a question mark|doubtful) for / : /(without |^|and )(G|F|C|PG|SG|SF|PF|G-F|F-G|F-C|C-F|LW|RW|D) [A-Z]/).test((m[k] || {}).text || "") || /Both on a roll: .*; .*(straight|in a row)|(straight|in a row).*; Both on a roll|^Both on a roll: \S+ have won (\w+) straight, \S+ \1$/.test((m[k] || {}).text || "") || !("tm" in (m[k] || {})) || !(m[k] || {}).g7 || (m[k] || {}).fb) delete m[k]; }); return m; } catch (e) { return {}; } })(), pvQ = [], pvRun = 0, pvT = null;
  // the phone shares today's preview lines with Slate's server (prefs/pvlines), so live notifications and Starting now
  // alerts can carry the same line as the slate (3.58.0). Only on a phone signed in with a passcode; only when it changed.
  var pvShareT = null, pvShared = "", pvSharedAt = 0;
  function pvShare() {
    if (pvShareT) return;  // one write at most every 8 seconds, however often the slate redraws
    pvShareT = setTimeout(function () {
      pvShareT = null;
      if (!db || !uid || !state.isOwner || state.date !== todayInHome()) return;
      var lines = {}, live = {}, tags = {}; games().forEach(function (g) {
        var p = PV[g.id]; if (p && p.text) lines[g.id] = String(p.text).slice(0, 140);   // notifications keep the plain stats line (DJ, 3.89.1)
        // 3.68.0: the card's tag for the live notification's header ("Upset watch", "Rivalry"), not "Your team" or "Added"
        try { var wst = status(g).kind === "live" ? walSlateTag(g) : null, tg = (wst ? [wst.tag] : []).concat(state.why[g.id] || []).filter(function (t) { return t && t !== "Your team" && t !== "Your player" && t !== "Added"; })[0]; if (tg && status(g).kind !== "over") tags[g.id] = String(tg).slice(0, 24); } catch (e) {}
        // 3.61.1: the red live one-liner too, as the card shows it ("GER: Wirtz has scored twice"), for the live notification
        var h = (bx.live[g.id] || {}).hl; if (h && h.text && status(g).kind === "live") { try { var n = hlLine(g, h.text, h.tm); var rws = n ? n.querySelectorAll(".hl-row") : [], txt = rws.length ? [].map.call(rws, function (x) { return x.textContent.trim(); }).join(" · ") : n && n.textContent;   // DJ (Nov 28): one row per team ran together ("1 TDSYR:")
            if (txt) live[g.id] = String(txt).slice(0, 140); } catch (e) {} }
      });
      var js = JSON.stringify([lines, live, tags]); if (js === "[{},{},{}]" || js === pvShared && (!Object.keys(live).length || Date.now() - pvSharedAt < 5 * 60000)) return;
      pvShared = js; pvSharedAt = Date.now();  // live lines are re-sent every 5 minutes while Slate is open, so the server knows they're current
      db.doc("prefs/pvlines").set({ date: state.date, lines: lines, live: live, tags: tags, liveAt: Date.now(), updatedAt: new Date().toISOString() }).then(null, function () { pvShared = ""; });
    }, 8000);
  }
  function pvSave() { pvShare(); try { var keep = {}, cut = Date.now() - 2 * 864e5; Object.keys(PV).forEach(function (k) { if (PV[k].at > cut && PV[k].text != null) keep[k] = { at: PV[k].at, text: PV[k].text, tm: PV[k].tm || "", sc: PV[k].sc || 0, f: PV[k].f || "", fb: PV[k].fb ? 1 : 0, recs: PV[k].recs || null, g7: 1 }; }); localStorage.setItem("slate-pv", JSON.stringify(keep)); } catch (e) {} }
  // 3.113.10 (DJ: "some of these one-liners provide no value"): a line that only restates the matchup. ESPN's preview headline
  // "Notre Dame Fighting Irish take on the Auburn Tigers", "Penguins take on the Blues, look to end home slide": it starts with a team
  // and take on / host / visit / face…, and past the team names it has no number and no other name (a player, a coach)
  function pvHeadNews(hd, sum) {
    if (/\b(says?|said|sees?|doesn't see|believes?|thinks?|feels?|admits?|insists?|vows?|wants?|hopes?|expects?|calls?|claims?|reveals?|explains?|reflects?|addresses|talks?|opens up|weighs in|not worried|revenge tour|statement|message|tells?)\b/i.test(hd)) return true;
    var known = {}; try { var src = JSON.stringify({ h: sum.header, l: sum.leaders, i: sum.injuries, b: sum.boxscore, s: sum.standings, g: sum.gameInfo, r: sum.rosters });
      (src.match(/[A-Z][a-zA-Z.'-]+/g) || []).forEach(function (w) { known[w.replace(/['.]s?$/, "")] = 1; }); } catch (e) { return false; }
    var COMMON = /^(The|A|An|In|On|At|As|And|To|For|With|After|Before|From|Into|Over|Under|Vs|Who|What|How|Why|When|Where|Can|Will|Could|Should|Is|Are|It|Its|This|That|These|Their|They|He|His|Him|Back|Home|Road|Big|Late|Early|First|Last|Next|New|Top|Game|Games|Week|Night|Day|Season|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Cup|Final|Finals|Semifinal|Semifinals|Quarterfinal|Quarterfinals|Championship|Title|Playoff|Playoffs|Bowl|Tournament|Classic|Showdown|Rivalry|Conference|Division|League|State|University|College|Coach|Head|QB|Star|Stars|Rookie|Rookies)$/;
    return hd.split(/[^A-Za-z.'-]+/).some(function (w) { w = w.replace(/['.]s?$/, ""); return /^[A-Z][a-z]/.test(w) && !COMMON.test(w) && !known[w]; });
  }
  // 3.197.2: does the headline open with "<team> faces/takes on/hosts… <team>"?
  function pvMatchOpen(t, names) {
    // "Miami (FL) hosts…", "Loyola (MD) faces Dayton…" (3.208.1, DJ: the Dayton line "reads weirdly"): the tag goes, and a school's
    // first word counts as its name here
    t = String(t || "").trim().replace(/\b(?:No\.|#)\s*\d+\s+/gi, "").replace(/\s*\([^)]{1,12}\)/g, "").replace(/-/g, " ");   // "SIU-Edwardsville" is SIU Edwardsville
    names = (names || []).map(function (x) { return String(x || "").replace(/-/g, " "); });
    names = (names || []).concat((names || []).map(function (x) { var w0 = String(x || "").split(" ")[0]; return w0.length >= 4 && !/^(North|South|East|West|Saint|State|Santa|San|Little|Grand|Old|Long)$/i.test(w0) ? w0 : ""; }));
    names = (names || []).filter(function (x) { return x && String(x).length >= 2; }).map(function (x) { return String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).sort(function (a, b) { return b.length - a.length; });
    if (!names.length) return false;
    var N = "(?:" + names.join("|") + ")";
    // 3.220.1 (DJ: "Grizzlies and Spurs play Tuesday in NBA Cup semifinals… just repeats info I already knew"): "X and Y play/meet…"
    if (new RegExp("^(the )?" + N + " (and|&) (the )?" + N + " (play|meet|face|face off|square off|clash|battle|tip off|renew|lock horns|collide|go head to head)\\b", "i").test(t)) return true;
    return new RegExp("^(the )?" + N + "('s?)? (?:(?:to|will) )?(take on|takes on|face|faces|host|hosts|visit|visits|travels? to|heads? to|goes to|go to|meet|meets|battle|battles|play|plays|welcome|welcomes|square off( with| against)?|squares off( with| against)?|face off( with| against)?|faces off( with| against)?|clash with|clashes with|vs\\.?|at) ", "i").test(t);
  }
  function pvBlandHead(t, names) {
    // ranks are on the card already (DJ, Nov 19: "No. 8 Houston faces No. 11 Kansas" is repetitive): "No. 8", "#8", "8th-ranked" don't count as a number
    t = String(t || "").trim().replace(/\s+(?=[,;:])/g, "").replace(/\b(?:No\.|#)\s*\d+\s+/gi, "").replace(/\b\d+(?:st|nd|rd|th)[- ]ranked\s+/gi, "").replace(/^(?:top-\d+|ranked)\s+/i, ""); if (!t || /\d/.test(t)) return false;
    var esc = function (x) { return String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
    // change 2 (the review: "Diop and UMKC host SIU-Edwardsville", "Sanders leads Air Force against Eastern Kentucky"): names, a host/visit/
    // face/lead verb and more names, with no number or reason, are bland even when ESPN's headline spells the teams differently from its data
    var CAP = "[A-Z][\\w'.&-]*(?: (?:of |de |la )?[A-Z(][\\w'.&()-]*)*";
    // Dec 30, 2026 (DJ: "Comma error on Dayton game": "Dockery, La Salle Explorers to visit Derkack , Dayton Flyers"): "to visit",
    // "square off against" and a player named on either side of the verb are the same bland headline
    var LIST = "(?:the )?" + CAP + "(?:(?:,? and |, )(?:the )?" + CAP + ")*";
    if (new RegExp("^" + LIST + " (?:(?:to|will) )?(?:hosts?|visits?|faces?|takes? on|meets?|welcomes?|plays?|battles?|(?:squares?|faces?) off (?:with|against)|leads? " + LIST + " (?:against|vs\\.?|into|past)) " + LIST + "(?: (?:in|at) [^;]+)?$").test(t)) return true;
    names = (names || []).filter(function (x) { return x && String(x).length >= 2; }).sort(function (a, b) { return b.length - a.length; });
    if (!names.length) return false;
    var N = "(?:" + names.map(esc).join("|") + ")";
    // Dec 30, 2026 (DJ: "Repeat of information already on the card"): a headline that names both teams and the occasion, and nothing else
    // ("CFP quarterfinals kick off with a Fiesta Bowl between Utah and Miami and a host of star players"). Kept when it tells a story
    var OCC = /\b(?:(?:[A-Z][\w'.&-]* )+Bowl|CFP|College Football Playoffs?|NBA Cup|Super Bowl|(?:play-?offs?|(?:quarter|semi)-?finals?|finals?|championship|(?:first|second|opening) round|wild[- ]card)(?: (?:game|round|matchup))?)\b/gi;
    if (t.match(OCC) && (t.match(new RegExp("(^|[^\\w])" + N + "(?![\\w])", "g")) || []).length >= 2 && /\b(?:kicks? off|tips? off|between|pits?|meets?|faces?|battles?|clash\w*|collides?|squares? off|showdown|matchup|takes? on|set for|opens?|vs\.?|against)\b/i.test(t) && !/unbeaten|undefeated|perfect|streak|rematch|rival|reveng|avenge|return|first|last|since|histor|record|clinch|berth|\bspot|seed|eliminat|repeat|defend|champions?\b|injur|without|debut|upset|drought|top\b|title/i.test(t)) {
      var left = t.replace(new RegExp("(^|[^\\w])" + N + "('s?)?(?![\\w])", "g"), " ").replace(OCC, " ");
      if (!/[A-Z][a-z]/.test(left.replace(/\b(The|A|An|In|On|At|As|And|To|For|With|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/g, " "))) return true; }
    // 3.270.1 (DJ, Dec 19: "Sancomb and Liberty host Dayton" has "No value"): a player named ahead of his team says nothing more
    t = t.replace(new RegExp("^(?:[A-Z][\\w'.-]*(?: [A-Z][\\w'.-]*){0,2}(?:, | and ))+(?=(?:the )?" + N + "\\b)"), "");
    if (!new RegExp("^(the )?" + N + "('s?)? (?:(?:to|will) )?(take on|takes on|face|faces|host|hosts|visit|visits|travels? to|heads? to|goes to|go to|meet|meets|battle|battles|play|plays|welcome|welcomes|square off|squares off|face off|faces off|tip off|tips off|clash|vs\\.?|at|and)\\b", "i").test(t)) return false;
    var rest = t.replace(new RegExp("(^|[^\\w])" + N + "('s?)?(?![\\w])", "g"), " ");
    // 3.144.1: where they play ("…meet in Cypress Lake, Florida") and a school's state tag ("Saint Mary's (CA)") aren't news either
    rest = rest.replace(/\([^)]{1,12}\)/g, " ").replace(/\s+(in|at)\s+[A-Z][\w'.-]*(\s+[A-Z][\w'.-]*)*(,\s+[A-Z][\w.]*(\s+[A-Z][\w.]*)*)?\s*$/, "");
    return !/(^|[\s,;:-])(?!(The|A|An|In|On|At|As|And|To|For|With|After|Before|Look|Looks|Seek|Seeks|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Game|Week)\b)[A-Z][a-z]/.test(rest.slice(1));
  }
  function pvNames(g) {
    var out = []; ["away", "home"].forEach(function (sd) { var f = String(g[sd] || ""), w = f.split(" ");
      out.push(f, short(g, sd), abbr(g, sd), w.length > 1 ? w[w.length - 1] : "", w.length > 2 ? w.slice(-2).join(" ") : "", w.length > 1 ? w.slice(0, -1).join(" ") : ""); });
    return out.filter(function (x, i) { return x && out.indexOf(x) === i; });
  }
  // true when the records a line was built from disagree with the records on the game's card (3.120.x)
  function pvRecOff(g, recs) {
    if (!g || !recs) return false;
    var off = function (fl) { return ["away", "home"].some(function (sd) { var c = String(g[sd + "Record"] || "").trim(), r = String(recs[fl ? (sd === "away" ? "home" : "away") : sd] || "").trim(); return c && r && c !== r; }); };
    // 3.232.1: a neutral-site game ESPN lists the other way round (Nebraska vs Missouri, Dec 12) had its records compared side for side
    // and lost its line. Records that match with the sides swapped are fine
    return off(false) && off(true);
  }
  // Dec 21, 2026 (DJ: "a few games with no one liners on my slate tomorrow"): a later day's slate is saved with the records it had then,
  // so a team that played since is a game behind ESPN and its line was refused. ESPN's record with more games in it is the newer one:
  // the card takes it (the store the record sweep fills, 040-live.js) and the line stays. An older ESPN record still loses its line
  function pvRecNewer(g, sum) {
    var gp = function (r) { return String(r || "").split("-").reduce(function (a, b) { return a + (+b || 0); }, 0); }, got = 0;
    ((((sum && sum.header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (k) {
      var tm = k.team || {}, r = String(((k.record || []).filter(function (x) { return x.type === "total"; })[0] || {}).summary || ""), key = recKey(g.league, tm.displayName);
      var sd = key === recKey(g.league, g.away) ? "away" : key === recKey(g.league, g.home) ? "home" : "";
      if (!tm.displayName || !sd || !/^\d+(-\d+)+$/.test(r) || gp(r) < gp(g[sd + "Record"])) return;
      REC_NOW[key] = r; got++; });
    if (got) recApply(g);
    return got;
  }
  function pvNode(g) {
    var p = PV[g.id]; if (p && p.text) pvShare(); if (scHeld(g.id)) return p && p.text && pvShowText(g) ? hlLine(g, pvShowText(g), p.tm, "hl hl-pre hl-one") : null;
    if (!p || (!p.busy && Date.now() - p.at > 30 * 60000)) pvNeed(g);
    else if (p.text && !p.busy && pvRecOff(g, p.recs) && Date.now() - p.at > 60000) pvNeed(g);   // a record just changed: build the line again now
    if (!p || !p.text) return null;
    // 3.113.10: the plain records line ("Cincinnati at Orlando") and a headline that only restates the matchup show nothing
    if (!pvShowText(g)) return null;
    // 3.131.1 (DJ: "one liners on regular iPhone are shorter than duo. Make sure all are the same"): the full line on every phone,
    // wrapping to a second line when it has to. It used to be cut to the longest version that fit one line (pvFit), so narrower
    // screens got shorter lines
    var ln = hlLine(g, pvShowText(g), p.tm, "hl hl-pre hl-one");
    return ln;
  }
  // 3.254.0 (app review, change 2): the one test for whether a pre-game line may show, used by every card (slate, All games). Before,
  // the slate's live cards and All games showed PV's text without it, so the plain records line ("Auburn (7-3) vs Middle Tennessee
  // (7-4)") showed on a live game, once with the records on the wrong teams (a neutral-site game ESPN lists the other way round).
  // A line that is only the two names with their records counts as the plain records line too, wherever it came from.
  function pvShowText(g) {
    var p = PV[g.id]; if (!p || !p.text || p.fb) return "";
    if (scHeld(g.id) && !(p.at < Date.parse(g.start))) return "";  // behind a delay (040-live.js): a line written after kickoff can carry today's stats
    var nm = pvNames(g), bare = String(p.text).replace(/\s*\(\d+-\d+(?:-\d+)?\)/g, "");
    if (pvBlandHead(p.text, nm) || pvBlandHead(bare, nm) || pvRecOff(g, p.recs)) return "";
    var cl = String(p.text).split("; "); return cl.length > 1 && pvBlandHead(cl[0], nm) ? cl.slice(1).join("; ") : p.text;   // a saved line's bland headline
  }
  function pvNeed(g) {
    if (!BX_SPORT[g.league] || !bxBase(g.league) || g.custom) return;
    var p = PV[g.id] || (PV[g.id] = { at: 0, text: null });
    if (p.busy || p.queued) return; p.queued = true; pvQ.push(g); pvPump();
  }
  function pvPump() {
    while (pvRun < 3 && pvQ.length) (function (g) {
      var p = PV[g.id]; p.queued = false; p.busy = true; pvRun++;
      var cur = bx.live[g.id] || (bx.live[g.id] = {});
      var qbx = [];
      (cur.ev ? Promise.resolve(cur.ev) : bxFindEvent(g)).then(function (ev) { if (!ev) return null; cur.ev = ev; return rkFetch(bxSummaryUrl(g.league, ev)); }).then(function (sum) {
        return sum ? pvQB(g.league, sum).then(function (q) { qbx = q || []; return sum; }, function () { return sum; }) : sum; }).then(function (sum) {
        return sum ? pvMeet(g.league, sum).then(function () { return sum; }, function () { return sum; }) : sum; }).then(function (sum) {
        return sum ? pvRace(g.league, sum).then(function () { return sum; }, function () { return sum; }) : sum; }).then(function (sum) {
        if (sum) { cur.sum = sum; cur.sumAt = Date.now(); qlKeep(g, sum); }
        var tx = null; try { tx = sum ? pvCompute(g.league, sum, qbx, g) : null; } catch (e) {}
        // a line built from records that don't match the card's own can't be checked: no line (the card's data is stale, or ESPN's is)
        if (tx && pvRecOff(g, pvCompute.recs) && !(pvRecNewer(g, sum) && !pvRecOff(g, pvCompute.recs))) { tx = null; p.text = ""; p.recs = null; }
        if (pvCompute.fb && p.text) tx = p.text;  // never swap a real pre-game line for the plain records one
        // keep the odds chips in step with the line: same fetch, same numbers
        try { var tgt = cur.data || (state.box || {})[g.id]; if (sum && tgt && tgt.state === "pre") { var fresh = bxNorm(g.league, sum, null); if (fresh.odds) { tgt.odds = fresh.odds; bxRedraw(g); } } } catch (e) {}
        var changed = tx !== p.text; if (tx && tx !== p.text) { p.tm = pvCompute.tm || ""; p.sc = pvCompute.sc || 0; p.f = pvCompute.f || ""; p.fb = !!pvCompute.fb; p.recs = pvCompute.recs; } p.text = tx || p.text || ""; p.at = Date.now();
        if (changed && tx) { pvSave(); clearTimeout(pvT); pvT = setTimeout(function () { if (state.view === "lineup" || isDuo) keepScroll(renderLineup); }, 250); }
        if (changed && tx) agRedraw();
      }, function () { p.at = Date.now() - 25 * 60000; }).then(function () { p.busy = false; pvRun--; pvPump(); });
    })(pvQ.shift());
  }
