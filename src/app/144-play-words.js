  // ---------- a football play in Slate's words, with everything ESPN said ----------
  // DJ (Nov 28, 2026) asked for Slate's own sentences; on Jan 1, 2027: "I like the regular text for plays but they need to be accurate and include all
  // info received from espn play". So ESPN's text is now read from left to right, one piece at a time, and every piece becomes words. When a piece is left
  // that no rule here knows, the whole sentence is dropped and the card shows ESPN's own text, tidied (fdTidy), never a thinner sentence.
  // Left out on purpose: jersey numbers and the clock. scripts/plays_check.js compares every sentence with ESPN's text; run it after any change here.
  // College: "Shotgun #13 C.Carr pass complete short to #14 M.Gilbert caught at ND48, for 12 yards to the IOWA42 (#33 C.Buffington), 1ST DOWN"
  // NFL: "(Shotgun) J.Goff pass short right to A.St. Brown to DET 45 for 8 yards (T.Diggs)."
  function fdWords(pl, map) { return fdSay(String(pl.text || ""), pl, map || {}, false); }
  function fdWordsPick(pid, list) { var h = 0; String(pid).split("").forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return list[h % list.length]; }
  function fdIsCfb(t) { return /#\d+ ?[A-Z]|PENALTY (?!on )|Kneel down by|caught at|NO PLAY/.test(t); }
  // ESPN's text as it is, made easier to read: no clock, jersey numbers or shouting
  function fdTidy(raw) {
    var t = fdAb(raw).replace(/\s*\(\s*\)/g, "").replace(/\s+/g, " ").replace(/\(\d{1,2}:\d\d\)\s*/g, "").replace(/,? ?End Of Play\b/g, "").replace(/, clock \d{1,2}:\d\d/g, "").replace(/\bob at\b/g, "out of bounds at");
    if (fdIsCfb(t)) t = t.replace(/#\d+ (?=[A-Z])/g, "").replace(/\b([A-Za-z&]{2,8}?) ?0?(\d{1,2})\b(?! yards?\b)/g, function (m, a, n) { return /^(from|to|for|at)$/i.test(a) ? m : a + " " + n; });
    t = t.replace(/([^)])?[., ]*(?=PENALTY )/g, function (_, a) { return a && a !== " " ? a + ". " : ". "; }).replace(/^[. ]+/, "").replace(/\)\. \. /g, "). ").replace(/\b(?:[A-Z][a-z]{0,2}\.)+(?=[A-Z])/g, "").replace(/\b(TOUCHDOWN|PENALTY|NO PLAY|FUMBLES|RECOVERED|MUFFS|INTERCEPTED|REVERSED|BLOCKED|GOOD|SAFETY|DOWN|CALL|UPHELD|OVERTURNED|1ST)\b/g, function (w) { return w.toLowerCase(); });
    return t.replace(/\s+([.,])/g, "$1").replace(/\.(?=[A-Z(][a-z])/g, ". ").trim().replace(/(^|[^JSt][^r]?[.!?] )([a-z])/g, function (_, a, b) { return a + b.toUpperCase(); });
  }
  function fdSay(raw, pl, map, sub) {
    raw = String(raw || "").replace(/\s*\(\s*\)/g, "");  // ESPN's first text can have no tackler yet: "to the IOWA36 ()" (DJ, Jan 1, 2027)
    var cfb = fdIsCfb(raw), pid = String(pl.id || pl.sequenceNumber || ""), pick = function (list) { return fdWordsPick(pid, list); }, m, k, after = "", out = "", last = "", kicker = "", patDone = false;
    var t = (cfb ? raw : fdAb(raw).replace(/\bWAS(?=[ -])/g, "WSH")).replace(/\s+/g, " ").trim();
    // a replay that changed the call. The NFL writes the first ruling, the review, then the play as it stands; college writes the play first and the original last
    if (!cfb && (k = t.lastIndexOf("and the play was REVERSED")) >= 0) {
      var was = t.slice(0, k), now = t.slice(k).replace(/^and the play was REVERSED\.?\s*/, ""), rv = /\s*(The Replay Official reviewed|[A-Z][A-Za-z]+(?: [A-Z][A-Za-z]+){0,2} challenged) the ([^.]*?) ruling, $/.exec(was); if (!rv || !now) return "";
      var ch = / challenged$/.test(rv[1]) ? rv[1].replace(/ challenged$/, "") : "", b4 = fdSay(was.slice(0, rv.index), pl, map, true); if (!b4) return "";
      after = " Replay changed the call (" + rv[2] + ")" + (ch ? " after a " + ch + " challenge" : "") + ". First ruled: " + b4; t = now;
    }
    if (cfb && (k = t.indexOf("(Original Play:")) >= 0) {
      var o = t.slice(k + 15).trim(); if ((o.match(/\)/g) || []).length > (o.match(/\(/g) || []).length) o = o.replace(/\)([^)]*)$/, "$1"); t = t.slice(0, k).trim();
      var o2 = fdSay(o, pl, map, true); if (!o2) return ""; after = " First ruled: " + o2;
    }
    t = t.replace(/^\(\d{1,2}:\d\d\)\s*/, "").replace(/\bSt\. (?=[A-Z])/g, "St\u0001").replace(/,? ?End Of Play\b/g, "").replace(/, clock \d{0,2}:\d\d/g, "").replace(/, ((?:Jr|Sr)\.?|II|III|IV)(?=[ ,;)]|$)/g, " $1");
    var NAME = "[A-Z][A-Za-z\u00c0-\u024f\u0001'\u2019\\-]*(?: (?:[JS]r\\b\\.?|(?:(?:de|van|von|la|del) )?[A-Z\u00c0-\u00de][a-z][A-Za-z\u00c0-\u024f'\u2019\\-]*|I{2,3}\\b|I?V\\b))*", INI = "[A-Z][A-Za-z]{0,2}\\. ?(?:[A-Z]\\. ?)*";
    var N = cfb ? "#\\d+ ?((?:" + INI + ")?" + NAME + ")" : "(" + INI + NAME + ")", W = cfb ? "(?:" + N + "|([A-Z][A-Za-z&.' \\-]*?))" : N;  // W: a player, or a team standing in for one ("Kneel down by Oklahoma")
    var SP = cfb ? "([A-Za-z&'\\-]{1,10}) ?(\\d{1,2})" : "((?:[A-Z]{2,4} )?-?\\d{1,2}|end zone|End Zone)()", HOW = "(to|pushed (?:ob|out of bounds) at|ran (?:ob|out of bounds) at)", GAIN = "for (?:(-?\\d+) yards?|no gain)";
    var nm = function (x) { return String(x || "").replace(/\u0001/g, ". ").trim().replace(new RegExp("^" + INI), "").replace(/ (?:[JS]r\.?|I{2,3}|I?V)$/, ""); };
    var code = function (c) { return cfb ? map[String(c).toUpperCase()] || c : c; };
    var spot = function (a, n) { if (!cfb) { if (/end zone/i.test(a)) return "end zone"; var q = /^(?:([A-Z]{2,4}) )?(-?\d+)$/.exec(a); a = q && q[1] || ""; n = q ? q[2] : 0; } n = Number(n); return n === 50 ? "midfield" : n <= 0 ? n < 0 ? "end zone, " + -n + " deep" : (a ? code(a) + " " : "") + "goal line" : (a ? code(a) + " " : "") + n; };
    var at = function (w, a, n) { var s = spot(a, n); return " " + (s.slice(0, 8) === "end zone" && w === "at" ? "in" : w) + " " + (s === "midfield" ? s : "the " + s); };
    var yd = function (n) { n = Math.abs(Number(n)); return n + (n === 1 ? " yard" : " yards"); }, an = function (n) { return /^(8|11|18|8\d)$/.test(String(n)) ? "an " : "a "; };
    var names = function (x) { var r = []; String(x || "").replace(new RegExp(N, "g"), function (_, n) { n = nm(n); if (r.indexOf(n) < 0) r.push(n); return _; }); return r; };
    var list = function (a) { return a.length < 3 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; };
    var eat = function (re) { m = new RegExp("^[\\s,.;]*(?:" + re + ")").exec(t); if (m) t = t.slice(m[0].length); return !!m; };
    var off = function () { return pick([" falls incomplete.", " is incomplete.", " hits the turf."]); };
    var made = function (n) { return pick([" is good from " + n + " yards.", " knocks it through from " + n + " yards.", "'s " + n + "-yard field goal is good."]); }, missed = function (n) { return pick([" misses from " + n + " yards", "'s " + n + "-yard try is no good"]); };
    var say = function (s) { out += " " + s; return true; };
    var side = function (d, w, way) { d = d || ""; w = (w || "").toLowerCase(); return !w ? d : d === "deep" ? w === "middle" ? "deep over the middle" : "deep down the " + w + " side" : w === "middle" ? "over the short middle" : (d ? d + " " : "") + "to the " + w; };
    var ball = function (d, w) { return (d === "deep" ? "deep ball" : d ? "short throw" : "throw") + (!w ? "" : w === "middle" ? " over the middle" : d === "deep" ? " down the " + w + " side" : " to the " + w); };
    var isTd = function () { return eat("TOUCHDOWN(?! nullified)") && (last = "td"); }, hit = function () { return pick(["finds", "hits", "connects with", "throws to"]); };
    var team = function (c, p) { return p ? nm(p) + " (" + code(c) + ")" : code(c); };
    var flag = function (c, p, what, rest) { what = what.replace(/^[A-Z]{3}: /, "").trim().replace(/\b[A-Z][a-z]+/g, function (w) { return w.toLowerCase(); }); return say("Penalty on " + team(c, p) + ": " + what + rest + "."); };
    var run = function (y, how, a, b) { y = Number(y) || 0; var h = how && how !== "to", s = h ? "" : at("to", a, b); return (y > 0 ? "for " + yd(y) : y < 0 ? "for a loss of " + yd(y) : "for no gain") + (h ? (/^push/.test(how) ? ", pushed" : ",") + " out of bounds" + at("at", a, b) : y ? s : at("at", a, b)); };
    var sacks = function (q, n, a, b) { var s = eat("\\((?:sack split by )?([^()]*)\\)") ? names(m[1]) : [], w = Number(n) ? "a loss of " + yd(n) : "no loss"; return say(s.length === 1 ? s[0] + pick([" sacks ", " gets to ", " brings down "]) + q + " for " + w + at("at", a, b) + "." : s.length ? list(s) + " share the sack of " + q + ", " + w + at("at", a, b) + "." : q + " is sacked for " + w + at("at", a, b) + "."); };
    var lead0 = "", elig = "";
    // what comes before the snap
    for (k = 0; k < 4; k++) {
      if (!cfb && eat("((?:" + N + "(?:,? and |, )?|#?\\d+(?:,? and |, )?)+) (?:reported in as eligible|reports? as eligible)")) elig += " " + list(names(m[1])) + " reported as eligible.";
      if (!cfb && eat("Direct snap to " + N)) elig += " The snap went straight to " + nm(m[1]) + ".";
      if (cfb ? eat("(No Huddle-Shotgun|No Huddle|Shotgun)\\b") : eat("\\(([^()]*(?:Huddle|Shotgun|formation)[^()]*)\\)")) { var f = m[1]; lead0 = /formation/.test(f) ? f.replace(/^(.*?) formation.*$/, "$1 formation: ") : (/Huddle/.test(f) ? "No huddle" + (/Shotgun/.test(f) ? ", shotgun: " : ": ") : "Shotgun: "); }
    }
    var S = pl.start || {}, E = pl.end || {}, first = !cfb && !pl.isTurnover && Number(S.down) > 0 && Number(E.down) === 1 && String((E.team || {}).id || "") === String((S.team || {}).id || "x");
    var WAY = "(?:(left|right) (end|tackle|guard)|up the (middle))", way = function (a, b, c) { return c ? "up the middle" : b === "end" ? "around the " + a + " end" : b === "tackle" ? "off " + a + " tackle" : "behind the " + a + " guard"; };
    var toPat = function () { patDone = true; }, who = "", pen = false;
    var rush = function (rb, scr, w, y) { who = rb; if (isTd()) { return say(rb + (scr ? " scrambles " + w + " and scores" : pick([" runs it in ", " takes it in ", " scores "]) + w) + " from " + yd(y) + " out. Touchdown."); } return rb + (scr ? " scrambles " : y >= 15 ? pick([" breaks loose ", " breaks free "]) : y > 0 ? pick([" runs ", " carries it ", " takes it "]) : " runs ") + w + " "; };
    var main = [
      // ---- college ----
      [1, N + " pass complete(?: (short|deep))?(?: (left|right|middle))? to " + N + "(?: caught at " + SP + ")?[, ]*for (loss of )?(\\d+) yards?(?: (gain|loss))?(?: to the " + SP + ")?", function () { var x = m, y = Number(x[8]) * (x[7] || x[9] === "loss" ? -1 : 1), wr = nm(x[4]), s = nm(x[1]) + " " + hit() + " " + wr + (x[2] || x[3] ? " " + side(x[2], x[3]) : ""), c = x[5] ? Number(x[6]) === 0 ? " in the end zone" : ", caught" + at("at", x[5], x[6]) + "," : ""; who = wr;
        if (isTd()) { return say(s + c + " for " + an(y) + y + "-yard touchdown."); } return say(s + c + " " + (x[10] ? run(y, "", x[10], x[11]) : y ? "for " + (y < 0 ? "a loss of " : "") + yd(y) : "for no gain") + "."); }],
      [1, N + " pass incomplete(?: (short|deep))?(?: (left|right|middle))?(?: to " + N + ")?(?: thrown to " + SP + ")?", function () { var x = m; if (eat("Spike\\b")) return say(nm(x[1]) + " spikes it to stop the clock."); who = nm(x[1]);
        return say(nm(x[1]) + "'s " + ball(x[2], x[3]) + (x[4] ? " for " + nm(x[4]) : "") + (x[5] ? ", thrown" + at("to", x[5], x[6]) + "," : "") + off()); }],
      [1, W + " rush(?: (left|right|middle))? for (loss of )?(\\d+) yards?(?: (gain|loss))?(?: \\(\\d+\\))?(?: to the " + SP + ")?", function () { var x = m, y = Number(x[5]) * (x[4] || x[6] === "loss" ? -1 : 1), s = rush(x[1] ? nm(x[1]) : x[2], false, !x[3] ? "" : x[3] === "middle" ? "up the middle" : "to the " + x[3], y); return s === true || say((s + run(y, "", x[7], x[8]) + ".").replace(/ {2,}/g, " ")); }],
      [1, W + " sacked for (?:loss of )?(\\d+) yards?(?: loss)? to the " + SP, function () { who = m[1] ? nm(m[1]) : m[2]; return sacks(who, m[3], m[4], m[5]); }],
      [1, N + " pass intercepted by " + N + " at " + SP, function () { who = nm(m[2]); return say(who + pick([" intercepts ", " picks off "]) + nm(m[1]) + at("at", m[3], m[4]) + "."); }],
      [1, W + " (punt|kickoff|onside kickoff) (\\d+) yards? to the " + SP, function () { kicker = m[1] ? nm(m[1]) : m[2]; return say(kicker + (m[3] === "punt" ? " punts " : m[3] === "kickoff" ? " kicks off " : " tries an onside kick, ") + yd(m[4]) + at("to", m[5], m[6]) + "."); }],
      [1, N + " field goal attempt from (\\d+) yards? (GOOD|NO GOOD)", function () { var q = nm(m[1]), n = m[2]; return say(q + (m[3] === "GOOD" ? made(n) : missed(n) + ".")); }],
      [1, "Kneel down by " + W + " at " + SP + " for (?:loss of )?(\\d+) yards?(?: loss)?", function () { return say((m[1] ? nm(m[1]) : m[2]) + " takes a knee" + at("at", m[3], m[4]) + (Number(m[5]) ? " for a loss of " + yd(m[5]) : "") + "."); }],
      // ---- NFL ----
      [2, N + " pass (?:(short|deep) (left|right|middle) )?to " + N + "(?: " + HOW + " " + SP + ")? " + GAIN, function () { var x = m, y = Number(x[8]) || 0, s = nm(x[1]) + " " + hit() + " " + nm(x[4]) + (x[2] ? " " + side(x[2], x[3]) : ""); who = nm(x[4]); if (isTd()) { return say(s + " for " + an(y) + y + "-yard touchdown."); } return x[6] ? say(s + " " + run(y, x[5], x[6]) + ".") : 0; }],
      [2, N + " pass incomplete(?: (short|deep) (left|right|middle))?(?: to " + N + ")?", function () { var x = m; who = nm(x[1]); say(who + "'s " + ball(x[2], x[3]) + (x[4] ? " for " + nm(x[4]) : "") + off()); if (eat("\\(([^()]*)\\)")) say(list(names(m[1])) + pick([" breaks it up.", " gets a hand on it."]).replace(/(breaks|gets)/, names(m[1]).length > 1 ? (pick(["break", "get"])) : "$1")); last = "pass"; return true; }],
      [2, N + " pass (?:(short|deep) (left|right|middle) )?(?:intended for " + N + " )?INTERCEPTED by " + N + "(?: \\[([^\\]]*)\\])?(?: \\(([^()]*)\\))?(?: \\[([^\\]]*)\\])? at " + SP, function () { var x = m; who = nm(x[5]); return say(who + pick([" intercepts ", " picks off "]) + nm(x[1]) + "'s " + ball(x[2], x[3]) + (x[4] ? " for " + nm(x[4]) : "") + at("at", x[9]) + "." + (x[7] ? " " + list(names(x[7])) + " got a hand on the pass." : "") + (x[6] || x[8] ? " " + list(names(x[6] || x[8])) + " hurried the throw." : "")); }],
      [2, N + "( scrambles)? " + WAY + "(?: " + HOW + " " + SP + ")? " + GAIN, function () { var x = m, y = Number(x[9]) || 0, s = rush(nm(x[1]), x[2], way(x[3], x[4], x[5]), y); return s === true || (x[7] ? say(s + run(y, x[6], x[7]) + ".") : 0); }],
      [2, N + " sacked (?:(?:ob |out of bounds )?at " + SP + "|in (End Zone)()) for (-?\\d+) yards?(, SAFETY)?", function () { who = nm(m[1]); var sf = m[7], oz = / ob at | sacked out of bounds/.test(m[0]); sacks(who, m[6], m[2] || "end zone"); if (oz) say("Out of bounds."); return sf ? say("Safety.") : true; }],
      [2, N + " punts (\\d+) yards? to " + SP, function () { kicker = nm(m[1]); return say(kicker + " punts " + yd(m[2]) + at("to", m[3]) + "."); }],
      [2, N + " kicks (onside )?(\\d+) yards? from " + SP + " to (?:landing zone to )?" + SP, function () { kicker = nm(m[1]); return say(kicker + (m[2] ? " tries an onside kick, " : " kicks off ") + yd(m[3]) + at("from", m[4]) + at("to", m[6]) + "."); }],
      [2, N + " (\\d+) yard field goal is (GOOD|No Good|BLOCKED)", function () { var q = nm(m[1]), n = m[2], r = m[3]; if (r === "BLOCKED") return say(q + "'s " + n + "-yard field goal is blocked" + (eat("\\(([^()]*)\\)") ? " by " + list(names(m[1])) : "") + "."); if (r === "GOOD") return say(q + made(n)); return say(q + missed(n) + (eat("(Wide (?:Right|Left)|Short|Hit [A-Z][A-Za-z ]*?)(?=[,.]|$)") ? m[1] === "Short" ? ", short" : /^Hit/.test(m[1]) ? ", off the " + m[1].slice(4).toLowerCase() : ", " + m[1].toLowerCase() : "") + "."); }],
      [2, N + " kneels to " + SP + " " + GAIN, function () { return say(nm(m[1]) + " takes a knee" + at("at", m[2]) + (Number(m[4]) ? " for a loss of " + yd(m[4]) : "") + "."); }],
      [2, N + " spiked the ball to stop the clock", function () { return say(nm(m[1]) + " spikes it to stop the clock."); }],
      [2, N + " punt is BLOCKED by " + N, function () { return say(nm(m[2]) + " blocks " + nm(m[1]) + "'s punt."); }]
    ];
    var more = [
      [0, "TOUCHDOWN nullified by penalty", function () { return say("The touchdown doesn't count."); }],
      [0, "TOUCHDOWN", function () { return (last = "td", say("Touchdown.")); }],
      [0, "(?:GOOD, )?NULLIFIED by Penalty", function () { return say("It doesn't count."); }],
      [0, "1ST DOWN", function () { return (first = false, / First down\.| Moves the chains\.| Fresh set of downs\./.test(out) || last === "td" || say(pick(["First down.", "Moves the chains.", "Fresh set of downs."]))); }],
      [0, "TURNOVER ON DOWNS", function () { return say("Turnover on downs."); }],
      [0, "\\(H: " + N + ", LS: " + N + "\\)", function () { return say(nm(m[1]) + " holds, " + nm(m[2]) + " snaps."); }],
      [0, "Center-" + N + ", Holder-" + N, function () { return say(nm(m[2]) + " holds, " + nm(m[1]) + " snaps."); }],
      [0, "Center-" + N, function () { return say(nm(m[1]) + " snaps."); }],
      // the tackle
      [0, "\\(((?:#\\d+|[A-Z][a-z]{0,2}\\.)[^()]*)\\)", function () { var a = names(m[1]); return !a.length ? 0 : say(list(a) + (a.length === 1 ? pick([" makes the tackle.", " makes the stop.", " brings him down."]) : pick([" make the stop.", " bring him down.", " combine on the tackle."]))); }],
      [0, "\\[([^\\]]*)\\]", function () { var a = names(m[1]); if (!a.length) return 0; if (new RegExp("(^|\\W)" + a[0].replace(/\W/g, "\\$&") + "(\\W|$)").test(out) && a.length === 1) return true; return say(last === "pass" || / pass |throw|hits|finds|connects/.test(out) ? list(a) + " hurried the throw." : "Pressure from " + list(a) + "."); }],
      [0, "out of bounds(?: at " + SP + ")?", function () { var s = m[1] ? at("at", m[1], m[2]) : ""; return say("Out of bounds" + (s && out.indexOf(s.replace(/^ \w+ /, "")) < 0 ? s : "") + "."); }],
      function () { return eat("Touchback to the " + SP) ? say("Touchback" + at("to", m[1], m[2]) + ".") : eat("Touchback") && say("Touchback."); },
      [0, "fair catch by " + N + "(?: at " + SP + ")?", function () { var s = m[2] ? at("at", m[2], m[3]) : ""; return say("Fair catch by " + nm(m[1]) + (s && out.indexOf(s.replace(/^ \w+ /, "")) < 0 ? s : "") + "."); }],
      [0, "downed by ([A-Z]{2,4})(?:-" + N + ")?", function () { return say("Downed by " + team(m[1], m[2]) + "."); }],
      [0, "10-second runoff( declined)?", function () { return say(m[1] ? "The 10-second runoff is declined." : "10 seconds run off the clock."); }],
      [0, "(?:" + N + " )?SAFETY\\b", function () { return say("Safety."); }],
      [0, "short of landing zone", function () { return say("It lands short of the landing zone."); }],
      [0, "broken up by (" + N + "(?:(?:,| and|, and) " + N + ")*)", function () { var a = names(m[1]); return say(list(a) + (a.length > 1 ? " break it up." : pick([" breaks it up.", " gets a hand on it."]))); }],
      [0, "QB hurried by (" + N + "(?:(?:,| and|, and) " + N + ")*)", function () { return say(list(names(m[1])) + " hurried the throw."); }],
      // returns, laterals and loose balls
      [1, N + " return (?:for )?(loss of )?(-?\\d+) yards?(?: (loss|gain))? to the " + SP, function () { var p = nm(m[1]), y = Number(m[3]) * (m[2] || m[4] === "loss" ? -1 : 1), a = m[5], b = m[6]; if (isTd()) { return say(p + " takes it back " + yd(y) + " for a touchdown."); } return say(p + (y > 0 ? " returns it " + yd(y) + at("to", a, b) + "." : y < 0 ? " loses " + yd(y) + " on the return," + at("to", a, b) + "." : " is stopped right there" + at("at", a, b) + ".").replace(/, to/, " back to")); }],
      [1, "lateral to " + N + " for (loss of )?(\\d+) yards?(?: (gain|loss))? to the " + SP, function () { return say("Lateral to " + nm(m[1]) + " " + run(Number(m[3]) * (m[2] || m[4] === "loss" ? -1 : 1), "", m[5], m[6]) + "."); }],
      [1, "fumbled? by " + W + "(?: at " + SP + ")?(?=[ ,.]|$)", function () { var p = m[1] ? nm(m[1]) : m[2]; return say(p + " fumbles" + (m[3] ? at("at", m[3], m[4]) : "") + "."); }],
      [1, "muffed by " + W + " at " + SP, function () { return say((m[1] ? nm(m[1]) : m[2]) + " muffs it" + at("at", m[3], m[4]) + "."); }],
      [1, "forced by " + N, function () { return say(nm(m[1]) + " forces it out."); }],
      [1, "recovered by ([A-Za-z&'\\-]+) (?:" + N + " )?at " + SP, function () { return say((m[2] ? nm(m[2]) + " (" + code(m[1]) + ")" : code(m[1])) + " recovers" + at("at", m[3], m[4]) + "."); }],
      [1, "blocked by " + N, function () { return say(nm(m[1]) + " blocks it."); }],
      [2, N + "(?: \\(didn't try to advance\\))? " + HOW + " " + SP + " " + GAIN, function () { var nt = /didn't try/.test(m[0]), y = Number(m[5]) || 0; who = nm(m[1]); return say(who + (nt ? " doesn't try to run with it, " : y > 0 ? (kicker ? " returns it " : " takes it ") : y < 0 ? " loses " : " is stopped ") + (y ? yd(y) : "for no gain") + (m[2] === "to" ? at(y ? "to" : "at", m[3]) : (/^push/.test(m[2]) ? ", pushed" : ",") + " out of bounds" + at("at", m[3])) + "."); }],
      [2, N + " for (\\d+) yards?, TOUCHDOWN", function () { last = "td"; return say(nm(m[1]) + " takes it back " + yd(m[2]) + " for a touchdown."); }],
      [2, "Lateral to " + N + "(?: " + HOW + " " + SP + ")? " + GAIN, function () { return say("Lateral to " + nm(m[1]) + (m[3] ? " " + run(m[5], m[2], m[3]) : " for " + yd(m[5] || 0)) + "."); }],
      [2, "(?:" + N + " )?FUMBLES(?: \\((Aborted)\\))?(?: \\(([^()]*)\\))?(?: \\[([^\\]]*)\\])?(?: at " + SP + ")?", function () { var x = m, a = list(names(x[3])), b = list(names(x[4])); return say((x[1] ? nm(x[1]) + " fumbles" : "Fumble") + (x[2] ? " the snap" : "") + (a ? ", forced by " + a : "") + (x[5] ? at("at", x[5]) : "") + "." + (b && b !== a ? " Pressure from " + b + "." : "")); }],
      [2, N + " MUFFS catch", function () { return say(nm(m[1]) + " muffs the catch."); }],
      [2, "touched at " + SP, function () { return say("Touched" + at("at", m[1]) + "."); }],
      [2, "and recovers at " + SP, function () { return say("The offense keeps it" + at("at", m[1]) + "."); }],
      [2, "(?:RECOVERED|recovered) by ([A-Z]{2,4})(?:-" + N + ")?(?: at " + SP + ")?(?=[,.]|$)", function () { return say((m[2] ? nm(m[2]) + " (" + m[1] + ")" : m[1]) + " recovers" + (m[3] ? at("at", m[3]) : "") + "."); }],
      // tries after a touchdown
      [1, "(?:" + N + " )?kick attempt (good|failed|no good)(?: ?\\( ?blocked by " + N + "\\))?", function () { toPat(); var q = m[1] ? nm(m[1]) : "", g = m[2] === "good"; if (!q) return true; var s = g ? q + " adds the extra point." : q + "'s extra point is " + (m[3] ? "blocked by " + nm(m[3]) + "." : "no good."); return out.indexOf(s) >= 0 || say(s); }],
      [1, W + " (pass|rush|run) attempt (Successful|good|succeeds|failed|fails|no good)", function () { toPat(); return say((m[1] ? nm(m[1]) : m[2]) + (m[3] === "pass" ? "'s two-point pass " : "'s two-point run ") + (/^(succ|good)/i.test(m[4]) ? "is good." : "fails.")); }],
      [2, N + " extra point is (GOOD|No Good|NO GOOD|Blocked|BLOCKED)(?: \\(([^()]*)\\))?(?:, (Wide (?:Right|Left)|Short|Hit [A-Za-z ]*?))?(?=[,.]|$)", function () { toPat(); var q = nm(m[1]); return say(m[2] === "GOOD" ? q + " adds the extra point." : q + "'s extra point is " + (/block/i.test(m[2]) ? "blocked" + (m[3] ? " by " + list(names(m[3])) : "") : "no good") + (m[4] ? m[4] === "Short" ? ", short" : /^Hit/.test(m[4]) ? ", off the " + m[4].slice(4).toLowerCase() : ", " + m[4].toLowerCase() : "") + "."); }],
      [2, "(DEFENSIVE )?TWO-POINT (?:CONVERSION )?ATTEMPT\\.? (.*?)\\.? ?ATTEMPT (SUCCEEDS|FAILS)", function () { toPat(); return say((m[1] ? "Two-point return: " : "Two-point try: ") + fdTidy(m[2].replace(/\u0001/g, ". ")).replace(/\.$/, "") + ". It " + (m[3] === "FAILS" ? "fails." : "counts.")); }],
      // flags, injuries and reviews
      function () { if (!cfb || !eat((pen ? "(?:PENALTY )?" : "PENALTY ") + "([A-Za-z&'\\-]+) ((?:[A-Z]{3}: )?[A-Z][A-Za-z/ '\\-]*?)(?: \\(" + N + "\\))?(?: (declined|off-?setting)| (?:(\\d+) yards? )?from " + SP + " to " + SP + "| (\\d+) yards? will be enforced on the ensuing kickoff|" + (pen ? "!" : "(?=[,.]|$)") + ")")) return; pen = true; return flag(m[1], m[3], m[2], m[10] ? ", " + yd(m[10]) + " on the next kickoff" : m[4] ? ", " + m[4].replace("-", "") : m[6] ? (m[5] ? ", " + yd(m[5]) : "") + "," + at("from", m[6], m[7]) + at("to", m[8], m[9]) : ""); },
      [2, "(?:PENALTY|Penalty) on ([A-Z]{2,4})(?:-" + N + ")?, ([A-Za-z0-9/()' \\-]+?)(?:, (\\d+) yards?)?(?:, (declined|offsetting|superseded|superceded))?(?:, (enforced between downs|(?:enforced|placed) at " + SP + "))?(?=\\.| - |$)", function () { return flag(m[1], m[2], m[3], (m[4] ? ", " + yd(m[4]) : "") + (m[5] ? ", " + m[5] : "") + (m[6] ? ", " + (m[7] ? m[6].split(" ")[0] + at("at", m[7]) : m[6]) : "")); }],
      [0, "(?:- )?(?:NO PLAY|No Play)", function () { return say("No play."); }],
      [1, "(" + N + "(?:, " + N + ")*) injured on the play", function () { return say(list(names(m[1])) + (names(m[1]).length > 1 ? " were" : " was") + " hurt on the play."); }],
      [2, "([A-Z]{2,4})-" + N + " was injured during the play", function () { return say(team(m[1], m[2]) + " was hurt on the play."); }],
      [2, "\\*\\* Injury Update: ([A-Z]{2,4})-" + N + " (has [a-z ]+)", function () { return say(team(m[1], m[2]) + " " + m[3] + "."); }],
      [1, "The previous play is under (?:automatic )?(?:review|[a-z ]*review)(?: - \"([^\"]*)\")?\\.?(?: ?CALL (UPHELD|OVERTURNED|CONFIRMED|STANDS))?", function () { var w = m[1] ? " (" + m[1].charAt(0).toLowerCase() + m[1].slice(1).replace(/\.$/, "") + ")" : ""; return say(!m[2] ? "Under review" + w + "." : m[2] === "OVERTURNED" ? "Replay changed the call" + w + "." : "Replay kept the call" + w + "."); }],
      [2, "(The Replay Official reviewed|[A-Z][A-Za-z. ]*? challenged) the (.*?) ruling, and the play was (?:Upheld|UPHELD|Confirmed)\\.(?: The ruling on the field (?:stands|is confirmed)\\.)?(?: \\(Timeout[^)]*\\))?", function () { var c = / challenged$/.test(m[1]) ? m[1].replace(/ challenged$/, "") : ""; return say("Replay kept the call (" + m[2] + ")" + (c ? " after a " + c + " challenge" : "") + "."); }],
      [2, "The (.{4,40}?) was assisted by replay", function () { return say("Replay helped with the call: " + m[1] + "."); }],
      [0, "Timeout ([A-Z][A-Za-z&.' \\-()]+?)(?=[,.]|$| #)", function () { return say("Timeout, " + m[1] + "."); }]
    ];
    var step = function (set) { for (var i = 0; i < set.length; i++) { var q = set[i], r = q.call ? q() : (!q[0] || (q[0] < 2) === cfb) && eat(q[1]) && q[2](); if (r === 0) return false; if (r) return true; } return false; };
    t = t.trim(); var n = 0; if (!step(main) && !step(more)) return "";
    while (/[^\s,.;]/.test(t) && n++ < 30) if (!step(more) && !step(main)) return "";
    if (/[^\s,.;]/.test(t)) return "";
    if (last === "td" && !patDone && !sub) out += fdPatEspn(pl);
    if (first && !kicker && last !== "td" && !/No play\./.test(out)) { var fd = pick([" First down.", " Moves the chains.", " Fresh set of downs."]); out += fd; }
    return (lead0 + out.trim() + elig + after).replace(/ {2,}/g, " ");
  }
