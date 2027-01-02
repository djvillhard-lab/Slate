  // ---------- basketball plays in full sentences (DJ, Jan 1, 2027: "We added a lot to football live feeds ... let's do the same but for what fits with basketball") ----------
  // ESPN's basketball lines leave out what its play type and shot spot say ("makes two point shot" for a driving finger roll). hwFix writes the card's
  // sentence from all three: the kind of shot, where from, who set it up, whose foul led to free throws. Nothing is guessed: a shot or a turnover
  // it doesn't know keeps ESPN's own line. Check after any change: node scripts/hoops_check.js <folder of ESPN summaries>
  //
  // College lists a steal or a block as a play of its own right after the turnover or the miss, so one event took two boxes, and the rebound a third.
  // hwFold puts it on the play it belongs to, worded the way ESPN words the NBA's, so the box, the player lines and Big plays read both the same.
  var HW_AS = {};  // a folded play's id -> the id of the box it's on
  function hwFold(plays) {
    var out = [], at = function (p) { return (p.period || {}).number + "|" + (p.clock || {}).displayValue; }, tm = function (p) { return String((p.team || {}).id || ""); };
    plays.forEach(function (p) {
      var ty = String((p.type || {}).text || ""), stl = /^Steal$/i.test(ty), who = (p.participants || [])[0], nm = (/^(.+?) (?:Steal|Block)\.?$/i.exec(String(p.text || "").trim()) || [])[1];
      if ((stl || /^Block Shot$/i.test(ty)) && who && nm) for (var i = out.length - 1; i >= 0 && i >= out.length - 4; i--) {
        var q = out[i], t = String(q.text || ""), m;
        if (at(q) !== at(p) || tm(q) === tm(p) || (q.participants || []).length > 1) continue;
        if (stl ? !/turnover/i.test((q.type || {}).text) : !(q.shootingPlay && !q.scoringPlay && !hpFT(q) && (m = /^(.+?) misses (.+?)\.?$/.exec(t)))) continue;
        out[i] = Object.assign({}, q, { participants: (q.participants || []).concat([who]), text: stl ? t.replace(/\.?\s*$/, "") + " (" + nm + " steals)" : nm + " blocks " + m[1] + " 's " + m[2] });
        if (!(q.participants || []).length) out[i].participants = [{}, who];
        HW_AS[hpPid(p)] = hpPid(q); return;
      }
      out.push(p);
    });
    return out;
  }
  // where a shot came from, from ESPN's spot: 50 feet across, the basket at 25, 0. Left and right are the shooter's, facing the basket (checked against
  // game stories that name the corner or wing, NBA and college). "" under 10 feet, where the headline's distance says it
  function hwXY(pl) { var c = pl.coordinate || {}, x = Number(c.x), y = Number(c.y); return pl.shootingPlay && c.x != null && x >= 0 && x <= 50 && y >= -6 && y <= 90 ? { x: x - 25, y: y, d: Math.sqrt((x - 25) * (x - 25) + y * y) } : null; }
  function hwSpot(pl, three) {
    var s = hwXY(pl), sd = s && s.x < 0 ? "left" : "right", ax = s && Math.abs(s.x); if (!s || s.d < 10 || !three && s.d > 24) return "";
    if (s.d > 32) return "way out";
    if (three) return s.y < 9 && ax > 19 ? "the " + sd + " corner" : ax < 8 ? "the top" : "the " + sd + " wing";
    return s.y < 5 ? "the " + sd + " baseline" : ax < 6 ? s.d >= 13 && s.d <= 17 ? "the foul line" : "the middle" : "the " + sd + " side";
  }
  // the kind of shot: { n: "driving layup", b: "layup" } or null when neither the type nor the text says
  function hwShot(pl) {
    var a = (String((pl.type || {}).text || "").replace(/([a-z])([A-Z])/g, "$1 $2") + " " + String(pl.text || "").replace(/\([^()]*assists?\)/i, "")).replace(/\s+/g, " ").toLowerCase(), has = function (re) { return re.test(a); }, w = [];
    var three = Number(pl.pointsAttempted) === 3 || Number(pl.scoreValue) === 3 || has(/three point/), jump = has(/jump ?shot|jumper|three point|hook|fade ?away|float/), b;
    if (has(/heave/)) return { n: "heave", b: "heave", three: three };
    if (has(/alley ?oop/)) w.push("alley-oop"); if (has(/put ?back/)) w.push("putback");
    if (has(/driving/)) w.push("driving"); else if (has(/cutting/)) w.push("cutting"); else if (has(/running/) && !has(/pull ?up/)) w.push("running"); if (has(/\breverse/)) w.push("reverse");
    if (has(/turn ?around/)) w.push("turnaround"); if (has(/step ?back/)) w.push("step-back"); if (has(/pull ?up/)) w.push("pull-up");
    if (has(/dunk/)) { if (has(/\btip/)) w = ["tip"]; b = "dunk"; }
    else if (has(/\btip/)) { w = []; b = "tip-in"; }
    else if (has(/finger roll/)) b = "finger roll";
    else if (has(/lay ?up/)) b = "layup";
    else if (has(/hook/)) b = "hook shot";
    else if (three) { if (has(/fade ?away/)) w.push("fadeaway"); b = "three"; }
    else if (has(/fade ?away/)) b = "fadeaway"; else if (has(/float/)) b = "floater"; else if (jump) b = "jumper"; else return null;
    return { n: w.concat([b]).join(" "), b: b, three: three, bank: has(/\bbank\b/) };
  }
  function hwName(P) { return P ? P.name : ""; }
  function hwMade(pl, P, by) {
    var k = hwShot(pl), nm = hwName(P); if (!k || !nm) return "";
    var s = k.b === "tip-in" ? "tips it in" : (k.b === "dunk" ? "throws down " : /layup|finger roll/.test(k.b) ? "makes " : "hits ") + (/^[aeiou]/.test(k.n) ? "an " : "a ") + k.n, at = /^(three|jumper|fadeaway|floater|hook shot|heave)$/.test(k.b) ? hwSpot(pl, k.three) : "";
    return nm + " " + s + (at ? " from " + at : "") + (k.bank ? " off the glass" : "") + (by ? ", set up by " + by : "");
  }
  // a turnover's own words, by what ESPN calls it; "" keeps the card's line
  // (college files every turnover as "Lost Ball Turnover", so there only the sentence says which kind it was)
  function hwTurn(a, nm, by) {
    if (by) return by + (/bad pass/i.test(a) ? " steals " + fdPoss(nm) + " pass" : " takes the ball from " + nm);
    var W = [[/offensive foul|charge/i, "is called for an offensive foul"], [/travel/i, "is called for traveling"], [/double dribble/i, "is called for a double dribble"], [/offensive goaltend/i, "is called for offensive goaltending"], [/palming|discontinued|carry/i, "is called for carrying"], [/back ?court/i, "takes it into the backcourt"], [/3.?second/i, "is called for 3 seconds"], [/step/i, "steps out of bounds"], [/inbound/i, "can't get the inbounds pass in"], [/out of bounds.*(bad pass)|bad pass.*out of bounds/i, "throws it out of bounds"], [/out of bounds/i, "loses it out of bounds"], [/bad pass/i, "throws it away"], [/lost ball/i, "loses the ball"], [/lane/i, "is called for a lane violation"], [/illegal (assist|screen)/i, "is called for an $&"], [/kicked/i, "kicks the ball"], [/turnover/i, "turns it over"]];
    for (var i = 0; i < W.length; i++) { var m = W[i][0].exec(a); if (m) return nm + " " + W[i][1].replace("$&", m[0].toLowerCase()); }
    return "";
  }
  // a trip to the line, with the foul that led to it (the other team's last one at the same moment)
  function hwLine(T, P, ix, all, and1) {
    var nm = hwName(P), n = T.length, t0 = T[0], tx = String(t0.text || "") + " " + String((t0.type || {}).text || ""), of = Number((/\d of (\d)/.exec(tx) || [])[1]) || 1, made = T.filter(function (x) { return x.scoringPlay; }).length, tech = /technical/i.test(tx), flag = /flagrant/i.test(tx); if (!nm) return "";
    var first = !!T[0].scoringPlay, s = tech ? made === n ? n > 1 ? "makes " + n + " technical free throws" : "makes the technical free throw" : n > 1 ? "makes " + made + " of " + n + " technical free throws" : "misses the technical free throw"
      : n < of ? (n === 1 ? (first ? "makes" : "misses") + " the first of " + of : "has made " + made + " of 2, with one to shoot")
      : n === 1 ? (first ? and1 ? "finishes the " + (and1 + 1) + "-point play at the line" : "makes the free throw" : and1 ? "misses the extra free throw" : "misses the free throw")
      : made === n ? "makes " + (n === 2 ? "both" : "all " + n) : !made ? "misses " + (n === 2 ? "both" : "all " + n) : n === 2 ? first ? "makes the first, misses the second," : "misses the first, makes the second," : "makes " + made + " of " + n;
    var i = all.indexOf(t0), at = function (p) { return (p.period || {}).number + "|" + (p.clock || {}).displayValue; }, f = null;
    for (var j = i - 1; j >= 0 && at(all[j]) === at(t0) && !f; j--) { var q = all[j], ty = String((q.type || {}).text || "") + " " + String(q.text || ""), F = ix[String((((q.participants || [])[0] || {}).athlete || {}).id || "")]; if (/foul|techni/i.test(ty) && !/turnover|free ?throw/i.test(ty) && /technical/i.test(ty) === tech && F && F.tid !== P.tid) f = { P: F }; }
    return nm + " " + s.replace(/,$/, f ? "," : "") + (f ? " after " + fdPoss(hwName(f.P)) + (tech ? " technical" : flag ? " flagrant foul" : " foul") : "");
  }
  // called for each box once hpRead has read its play. T = the free throws of its trip, all = the game's plays in order
  function hwFix(rd, pl, ix, T, all) {
    var P = rd.P, a = String((pl.type || {}).text || "") + " " + String(pl.text || ""), k;
    if (rd.k === "ft") {
      var t = T && T.length ? T : [pl], t1 = t[0], pid = String((((t1.participants || [])[0] || {}).athlete || {}).id || ""), b = all.filter(function (p) { return p.scoringPlay && p.shootingPlay && !hpFT(p) && (p.period || {}).number === (t1.period || {}).number && (p.clock || {}).displayValue === (t1.clock || {}).displayValue && String((((p.participants || [])[0] || {}).athlete || {}).id || "") === pid; })[0];
      rd.say = hwLine(t, P, ix, all, b && t.length === 1 && /1 of 1/.test(a) && !/technical|flagrant/i.test(a) ? Number(b.scoreValue) || 2 : 0);
    } else if (pl.shootingPlay && (k = hwShot(pl))) {
      if (pl.scoringPlay) rd.say = hwMade(pl, P, rd.P2 && hwName(rd.P2));
      else if (rd.k === "blk") { if (rd.P2) rd.l2 = k.b + " blocked"; }
      else rd.title = "Missed " + k.n + ((/, \d+ ft$/.exec(rd.title) || [""])[0]);
    } else if (rd.kind === "turn" && /^(to|tofoul|stl)$/.test(rd.k)) {
      var vic = rd.k === "stl" ? rd.P2 : P, tx = String(pl.text || ""), lost = /lost ball/i.test(a) && !/lost ball/i.test(tx) && tx ? tx : a, s = vic ? hwTurn(lost, hwName(vic), rd.k === "stl" ? hwName(P) : "") : "";
      if (s) rd.say = s;
      if (lost !== a && rd.k !== "stl") { var r2 = hpRead(Object.assign({}, pl, { type: { text: "Turnover" } }), ix); rd.title = r2.title; rd.k = r2.k; }
    }
    if (rd.say) rd.desc = rd.say;
    return rd;
  }
