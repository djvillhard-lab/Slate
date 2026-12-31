  // ---------- Live feed: hockey (3.88.0, DJ: "Work on setting up live feeds for hockey games") ----------
  // The same page as the other sports: the score bar, the goals so far, shots on goal as one bar, team stats behind a button, and the plays
  // newest first from ESPN's game summary. Goals carry the scorer, the assists and "power play" or "shorthanded" when ESPN marks the play
  // that way; penalties carry the call and the minutes. Faceoffs and whistles are left out (over a hundred a game, like basketball's subs).
  function hkIndex(sum) {
    var ix = {};
    ((sum.boxscore || {}).players || []).forEach(function (t) { var tid = String((t.team || {}).id || "");
      (t.statistics || []).forEach(function (gr) { var keys = gr.keys || [];
        (gr.athletes || []).forEach(function (r) { var a = r.athlete || {}, id = String(a.id || ""); if (!id) return;
          var v = {}; keys.forEach(function (k, i) { v[k] = (r.stats || [])[i]; });
          ix[id] = { id: id, name: a.displayName || "", jer: a.jersey || "", tid: tid, pos: (a.position || {}).abbreviation || "", st: v, goalie: /goal/i.test(gr.name || "") }; }); }); });
    return ix;
  }
  function hkLine(P) {
    var s = P.st || {}, o = [], n = function (k) { return parseInt(s[k], 10) || 0; };
    if (P.goalie) { if (s.saves != null) o.push(n("saves") + (n("saves") === 1 ? " save" : " saves")); if (s.shotsAgainst != null) o.push(n("shotsAgainst") + " shots faced"); return o.join(" · "); }
    if (n("goals")) o.push(n("goals") + (n("goals") === 1 ? " goal" : " goals"));
    if (n("assists")) o.push(n("assists") + (n("assists") === 1 ? " assist" : " assists"));
    if (n("shotsTotal")) o.push(n("shotsTotal") + (n("shotsTotal") === 1 ? " shot" : " shots"));
    if (n("penaltyMinutes")) o.push(n("penaltyMinutes") + " PIM");
    return o.join(" · ");
  }
  // ESPN's play clock counts up from the start of the period; the score bar counts down. Shown as time left so the two agree:
  // 20-minute periods, and a 5-minute overtime in the regular season (20 in the playoffs).
  function hkLeft(ck, per, playoffs) {
    var m = /^(\d+):(\d{2})$/.exec(String(ck || "")); if (!m || per > 4 && !playoffs) return String(ck || "");
    var len = (per <= 3 || playoffs ? 20 : 5) * 60, left = len - (+m[1] * 60 + +m[2]); if (left < 0) return String(ck || "");
    return Math.floor(left / 60) + ":" + ("0" + (left % 60)).slice(-2);
  }
  function hkPer(n) { return n === 4 ? "OT" : n > 4 ? "SO" : n ? ordN(n) : ""; }
  // 4.0.11: how a shot missed, from ESPN's sentence ("Matt Boldy Wrist Shot Off Crossbar"); everything used to say "Shot wide"
  function hkMiss(tx) {
    return /off (the )?crossbar/i.test(tx) ? "Off the crossbar" : /(hit|off) (the )?(left |right )?(goal ?)?post/i.test(tx) ? "Off the post" : /bank attempt/i.test(tx) ? "Bank shot missed" : /high and wide/i.test(tx) ? "Shot high and wide"
      : /above (the )?crossbar/i.test(tx) ? "Shot over the net" : /\bshort$/i.test(tx) ? "Shot came up short" : /\bwide\b/i.test(tx) ? "Shot wide" : "Shot missed";
  }
  // How the shot was taken and from how far (DJ, Dec 29, 2026: "how the player shot or where they were on the ice"). ESPN gives every shot a
  // spot in feet from center ice (the same numbers as the NHL's own feed on all 7,947 shots compared); the net is 89 feet out, and the teams trade
  // ends every period. hkEnds works out which end from the shots so far: a clear majority was right in all 95 games checked. 1 = the home
  // team shoots at the right-hand net in even periods, -1 = in odd ones, 0 = too early to say (then it's the net nearer the shot).
  function hkEnds(plays, sideOf) {
    var v = 0;
    plays.forEach(function (pl) { var ty = String((pl.type || {}).text || ""), c = pl.coordinate || {}, per = Number((pl.period || {}).number) || 0, sd = sideOf[String((pl.team || {}).id || "")];
      if (!/^(shot|missed|goal|blocked)$/i.test(ty) || !sd || !per || per > 4 || !(Math.abs(c.x) > 25)) return;
      v += (c.x > 0 ? 1 : -1) * (sd === "home" ? 1 : -1) * (/^blocked$/i.test(ty) ? -1 : 1) * (per % 2 ? -1 : 1); });  // ESPN files a block under the blocker's team
    return v >= 2 ? 1 : v <= -2 ? -1 : 0;
  }
  // the shot's spot with the net it's aimed at at the top: up = feet toward that net from center ice, right = feet to the shooter's right
  function hkSpot(pl, sideOf, ends, playoffs) {
    var c = pl.coordinate || {}, per = Number((pl.period || {}).number) || 0, sd = sideOf[String((pl.team || {}).id || "")];
    if (typeof c.x !== "number" || typeof c.y !== "number" || Math.abs(c.x) > 100 || Math.abs(c.y) > 43 || !sd || !per || per > 4 && !playoffs) return null;  // shootout attempts have no spot worth showing
    var s = ends ? ends * (sd === "home" ? 1 : -1) * (per % 2 ? -1 : 1) : Math.abs(c.x) > 25 ? (c.x > 0 ? 1 : -1) : 0; if (!s) return null;
    var up = c.x * s, rt = -c.y * s; return { up: up, rt: rt, ft: Math.max(1, Math.round(Math.sqrt((89 - up) * (89 - up) + rt * rt))) };
  }
  var HK_HOW = [[/\bwrist shot\b/i, "Wrist shot"], [/\bsnap shot\b/i, "Snap shot"], [/\bslap shot\b/i, "Slap shot"], [/\bbackhand\b/i, "Backhand"], [/\btip-in\b/i, "Tip-in", 1], [/\bdeflected\b/i, "Deflection", 1],
    [/\bwrap-around\b/i, "Wraparound", 1], [/\bpoke\b/i, "Poked at the net", 1], [/\bbatted\b/i, "Batted at the net", 1], [/\bbetween legs\b/i, "Shot between the legs"]];
  // "Wrist shot from 35 feet, saved by Carter Hart". "" = ESPN named no kind of shot: its own sentence stays
  function hkShot(tx, sp) {
    var how = null; HK_HOW.some(function (h) { if (h[0].test(tx)) { how = h; return true; } return false; }); if (!how) return "";
    var w = how[1]; if (sp && how[1] !== "Wraparound") w += sp.up > 89 ? " from behind the net" : how[2] && sp.ft > 60 ? "" : " from " + sp.ft + (sp.ft === 1 ? " foot" : " feet");
    var by = /\bsaved by (.+)$/i.exec(tx), side = /\bwide (left|right)$/i.exec(tx), post = /\b(left|right) (?:goal ?)?post$/i.exec(tx);
    return w + (by ? ", saved by " + by[1] : side ? ", wide " + side[1].toLowerCase() : post ? ", " + post[1].toLowerCase() + " post" : "");
  }
  // The small rink on a goal (DJ picked "a small rink on goals"): the end the goal went in, net at the top, a line from where the shot was
  // taken to the net. A goal from outside that zone (most empty-netters) gets the whole rink, net on the right.
  function hkRink(sp, col, label) {
    var far = sp.up < 25, NS = "http://www.w3.org/2000/svg", mk = function (n, a, p) { var e = document.createElementNS(NS, n); Object.keys(a).forEach(function (k) { e.setAttribute(k, a[k]); }); (p || v).appendChild(e); return e; };
    var v = document.createElementNS(NS, "svg"); v.setAttribute("viewBox", far ? "-101 -43.5 202 87" : "-43.5 -1 87 78"); v.setAttribute("class", "hk-rink" + (far ? " hk-far" : "")); v.setAttribute("role", "img"); v.setAttribute("aria-label", label);
    var x = far ? sp.up : sp.rt, y = far ? sp.rt : 100 - sp.up, nx = far ? 89 : 0, ny = far ? 0 : 11;
    if (far) { mk("rect", { x: -100, y: -42.5, width: 200, height: 85, rx: 28, "class": "hk-ice" }); mk("path", { d: "M-89-37V37M89-37V37M0-42.5V42.5", "class": "hk-red" }); mk("path", { d: "M-25-42.5V42.5M25-42.5V42.5", "class": "hk-blue" }); mk("path", { d: "M89-6A6 6 0 0 0 89 6", "class": "hk-red" }); }
    else { mk("path", { d: "M-42.5 76V28A28 28 0 0 1-14.5 0H14.5A28 28 0 0 1 42.5 28V76", "class": "hk-ice" }); mk("path", { d: "M-37 11H37M-6 11A6 6 0 0 0 6 11", "class": "hk-red" }); mk("path", { d: "M-42.5 75H42.5", "class": "hk-blue" });
      [-22, 22].forEach(function (cx) { mk("circle", { cx: cx, cy: 31, r: 15, "class": "hk-red hk-thin" }); }); }
    mk("path", { d: "M" + x + " " + y + "L" + nx + " " + ny, "class": "hk-puck", stroke: col }); mk("rect", far ? { x: 89, y: -6, width: 7, height: 12, "class": "hk-net" } : { x: -4, y: 6, width: 8, height: 5, "class": "hk-net" });
    mk("circle", { cx: x, cy: y, r: far ? 7 : 4, fill: col, "class": "hk-dot" }); return v;
  }
  // Each player's line as it stood right after every play, counted from ESPN's plays (4.15.11, DJ: "Hockey, then the rest"; basketball's is hpThen).
  // Over 151 finals (5,436 skater lines) goals and assists matched the box score every time, shots all but 6, penalty minutes all but 1. A stat whose
  // count doesn't match the box score is left off; while the game is on, the box may trail the last 20 plays. Goalies keep the saved line.
  function hkThen(all, ix, live, playoffs) {
    var now = {}, at = {}, early = {}, n = all.length, add = function (id, k, m) { if (!id || !m) return; var o = now[id] = Object.assign({}, now[id]); o[k] = (o[k] || 0) + m; };
    all.forEach(function (p, i) {
      if (i === n - 20) early = Object.assign({}, now);
      var T = p.type || {}, ty = String(T.text || ""), q = (p.participants || []).map(function (x) { return String(((x || {}).athlete || {}).id || ""); });
      if (Number((p.period || {}).number) < 5 || playoffs) {  // shootout attempts aren't in the box score
        if (/^goal$/i.test(ty)) { add(q[0], "goals", 1); add(q[0], "shotsTotal", 1); add(q[1], "assists", 1); add(q[2], "assists", 1); }
        else if (/^shot$/i.test(ty)) add(q[0], "shotsTotal", 1);
        else if (T.penaltyMinutes != null) add(q[0], "penaltyMinutes", parseInt(T.penaltyMinutes, 10) || 0);
      }
      var o = at[hpPid(p)] = {}; q.forEach(function (id) { if (id) o[id] = now[id] || {}; });
    });
    return function (pid, P) {
      var id = String(P.id || ""), o = (at[pid] || {})[id], st = {}; if (!o || P.goalie || !ix[id]) return "";
      ["goals", "assists", "shotsTotal", "penaltyMinutes"].forEach(function (k) { var b = parseInt((ix[id].st || {})[k], 10), hi = (now[id] || {})[k] || 0, lo = live ? (early[id] || {})[k] || 0 : hi; if (b >= lo && b <= hi) st[k] = o[k] || 0; });
      return hkLine({ st: st });
    };
  }
  function hkRead(pl) {
    var ty = String((pl.type || {}).text || ""), tx = String(pl.text || "").replace(/\s+/g, " ").trim(), ps = pl.participants || [], nm = function (i) { return ((ps[i] || {}).athlete || {}).displayName || ""; };
    var last = function (i) { var w = nm(i).split(" "); return w.length > 1 ? w.slice(1).join(" ") : w[0] || ""; }, str = String((pl.strength || {}).text || "");
    var o = { ty: ty, tx: tx, kind: "", title: ty, emoji: "", key: false, note: false, skip: false, rows: [], tags: [] };
    if (/^(period start|period end|end of game|end of period|shootout (start|end)|game end)/i.test(ty)) { o.note = true; o.title = tx || ty; o.key = /end/i.test(ty); return o; }
    if (/^(face ?off|stoppage)$/i.test(ty)) { o.skip = true; return o; }
    if (pl.scoringPlay || /^goal$/i.test(ty)) { o.kind = "score"; o.emoji = "🚨"; o.key = true; o.goal = true;
      var g0 = ps[0] || {}; o.title = "Goal, " + (last(0) || "") + (g0.ytdGoals != null ? " (" + g0.ytdGoals + ")" : "");
      if (/power play/i.test(str)) o.tags.push("Power play goal"); else if (/short/i.test(str)) o.tags.push("Shorthanded goal");
      if (/empty net/i.test(tx)) o.tags.push("Empty net");
      ps.forEach(function (p, i) { if (i < 3 && (p.athlete || {}).id) o.rows.push({ id: String(p.athlete.id), name: nm(i), role: i ? "assist" + (p.ytdAssists != null ? " (" + p.ytdAssists + ")" : "") : "goal" }); }); return o; }
    if ((pl.type || {}).penaltyMinutes != null || (pl.type || {}).penaltyType) { o.kind = "turn"; o.emoji = "⛔"; o.key = true; o.pen = true;
      var mins = String((pl.type || {}).penaltyMinutes || ""); o.title = "Penalty: " + ty + (mins ? ", " + mins + " min" : "") + ((pl.type || {}).penaltyType && !/minor/i.test(pl.type.penaltyType) ? " (" + String(pl.type.penaltyType).toLowerCase() + ")" : "");
      if ((ps[0] || {}).athlete && ps[0].athlete.id) o.rows.push({ id: String(ps[0].athlete.id), name: nm(0), role: "penalty" }); return o; }
    if (/^shot$/i.test(ty)) { o.kind = "miss"; o.emoji = "🧤"; o.title = "Shot saved" + (last(0) ? ", " + last(0) : ""); return o; }
    if (/^missed$/i.test(ty)) { o.kind = "miss"; o.emoji = "❌"; o.title = hkMiss(tx) + (last(0) ? ", " + last(0) : ""); return o; }
    if (/^blocked$/i.test(ty)) { o.kind = "miss"; o.emoji = "🚫"; var di = -1; ps.forEach(function (p, i) { if (p.type === "defender") di = i; });  // ESPN files a block under the blocker's team
      o.title = di >= 0 && last(di) ? "Blocked shot, " + last(di) : "Shot blocked" + (last(0) ? ", " + last(0) : ""); return o; }
    if (/^hit$/i.test(ty)) { o.kind = "foul"; o.emoji = "💥"; o.title = "Hit" + (last(0) ? ", " + last(0) : ""); return o; }
    if (/^giveaway$/i.test(ty)) { o.kind = "foul"; o.emoji = "↩️"; o.title = "Giveaway" + (last(0) ? ", " + last(0) : ""); o.tx = ""; return o; }
    if (/^takeaway$/i.test(ty)) { o.kind = "foul"; o.emoji = "🖐️"; o.title = "Takeaway" + (last(0) ? ", " + last(0) : ""); o.tx = ""; return o; }
    o.kind = "foul"; return o;
  }
  // 3.167.0: what each play meant, counted from ESPN's plays in order. Goals get a banner (Ties it, Takes the lead, Hat trick, Overtime winner) with
  // the scorer and the score; one line adds a second goal of the night, two goals close together, a three-goal lead, or a team's penalty count.
  function hkStory(plays, g, sideOf, playoffs) {
    var out = {}, pa = 0, ph = 0, goals = {}, pens = { away: 0, home: 0 }, lastG = null, max = 0;
    plays.forEach(function (pl) {
      var rd = hkRead(pl), sd = sideOf[String((pl.team || {}).id || "")] || "", st = { lines: [] }, per = Number((pl.period || {}).number) || 0;
      var a = pl.awayScore != null ? Number(pl.awayScore) : pa, h = pl.homeScore != null ? Number(pl.homeScore) : ph;
      if (rd.goal && (playoffs || per < 5) && a + h > pa + ph && !(a > pa && h > ph)) {  /* shootout attempts aren't goals; both scores moving at once means ESPN's list hasn't settled (4.15.5) */
        var sc = a > pa ? "away" : "home", at = ((pl.participants || [])[0] || {}).athlete || {}, id = String(at.id || ""), nm = at.displayName || "", ln = nm.split(" ").slice(1).join(" ") || nm;
        var n = id ? (goals[id] = (goals[id] || 0) + 1) : 0, d0 = pa - ph, d1 = a - h, m = Math.abs(d1);
        st.ban = { sd: sc, word: per >= 4 ? "Overtime winner" : n === 3 ? "Hat trick" : pa + ph === 0 ? "Opens the scoring" : fdLeadWord(d0, d1, "Ties it") || (Math.abs(d0) === 1 && m === 2 ? "Doubles the lead" : "Goal"), sub: nm, big: a + "-" + h };
        var t = hpSecs((pl.clock || {}).displayValue), gap = lastG && lastG.per === per ? Math.abs(t - lastG.t) : 1e9;
        if (n === 2 || n > 3) st.lines.push(ordN(n) + " goal of the night for " + ln);
        if (gap <= 120) st.lines.push("Two goals in " + Math.floor(gap / 60) + ":" + ("0" + (gap % 60)).slice(-2));
        if (m >= 3 && m > max) st.lines.push("A " + m + "-goal lead");
        max = Math.max(max, m); lastG = { per: per, t: t };
      } else if (rd.pen && sd) { pens[sd]++; if (pens[sd] >= 3) st.lines.push(fdPoss(abbr(g, sd)) + " " + ordN(pens[sd]) + " penalty of the game"); }
      pa = a; ph = h; if (st.ban || st.lines.length) out[hpPid(pl)] = st;
    });
    return out;
  }
  // The power play (DJ, Dec 29, 2026), under the score like football's down and distance: "WSH power play · 5 on 4". From the NHL's own feed
  // through Slate's worker (worker/ice.js), asked every 8 seconds while a live game is on screen. A goalie pulled for an extra skater isn't a
  // power play. Held back by the same delay as the plays, so it never gives a penalty away early.
  function hkPP(code) {
    var m = /^([01])(\d)(\d)([01])$/.exec(String(code || "")); if (!m) return null;
    var a = +m[2], h = +m[3], ea = a - (m[1] === "0" ? 1 : 0), eh = h - (m[4] === "0" ? 1 : 0);
    return ea === eh ? null : { sd: ea > eh ? "away" : "home", n: ea > eh ? a + " on " + h : h + " on " + a };
  }
  var HK_ICE = { id: "", at: 0, log: [] };
  function hkIceAsk(g, sum) {
    if (g.custom || g.league !== "nhl" || !window.SLATE_SELF) return;
    if (HK_ICE.id !== g.id) HK_ICE = { id: g.id, at: 0, log: [] };
    var I = HK_ICE, ab = fxAbbrs(sum), d = fxEtDay(g); if (I.busy || Date.now() - I.at < 7500 || document.hidden || !ab.a || !ab.h || !d) return;
    I.busy = true; I.at = Date.now();
    rkFetch("/api/ice?d=" + d + "&a=" + encodeURIComponent(ab.a) + "&h=" + encodeURIComponent(ab.h)).then(function (j) { return j && typeof j.sk === "string" ? j.sk : null; }, function () { return null; }).then(function (sk) {
      I.busy = false; if (sk != null) I.ok = Date.now(); else if (Date.now() - (I.ok || 0) < 30000) return; else sk = "";  // one missed answer keeps what is showing; half a minute of them takes it down
      var L = I.log, was = L.length ? L[L.length - 1].sk : ""; if (sk === was || !sk && Date.now() - L[L.length - 1].t < 20000) return;  // as a power play starts, the NHL's copies disagree for some seconds: one blank answer then doesn't take it down
      L.push({ t: Date.now(), sk: sk }); if (L.length > 40) L.shift();
      setTimeout(function () { var f = feedGame(); if (state.view === "feed" && f && f.id === I.id) renderFeed(true); }, fdDelay(g.id) * 1000 + 50);
    });
  }
  function hkIceNow(g) { var hit = null, cut = Date.now() - fdDelay(g.id) * 1000; if (HK_ICE.id === g.id) HK_ICE.log.forEach(function (e) { if (e.t <= cut) hit = e; }); return hit ? hkPP(hit.sk) : null; }
  function hkFeed(body, g, sum, anchor, aTop, sc) {
    var comp = ((sum.header || {}).competitions || [])[0] || {}, cst = comp.status || {}, st = cst.type || {}, sideOf = {}, scoreOf = {}, recOf = {};
    (comp.competitors || []).forEach(function (k) { var sd = k.homeAway === "home" ? "home" : "away"; sideOf[String((k.team || {}).id || "")] = sd; scoreOf[sd] = k.score; recOf[sd] = ((k.record || [])[0] || {}).summary || ""; });
    var over = st.state === "post", pre = st.state === "pre", live = st.state === "in", per = Number(cst.period) || 0, det = String(st.shortDetail || st.detail || "");
    var playoffs = Number((((sum.header || {}).season) || {}).type) === 3, ix = hkIndex(sum), brk = live && /^end|intermission/i.test(det);
    var plays = (sum.plays || []).filter(function (p) { return p && (p.id || p.sequenceNumber); });
    // 4.9.1: ESPN's fast feed names players by id only, so the newest play had no name until the summary caught up; the box score has it
    plays.forEach(function (p) { if (p.fast) (p.participants || []).forEach(function (x) { var t = x.athlete, P = t && ix[String(t.id || "")]; if (P && !t.displayName) t.displayName = P.name; }); });
    // the score bar; the score waits for its goal to be in the feed, the same hold as the other sports
    var shown0 = fdSumScore(g.id, sum); if (shown0) { scoreOf.away = shown0.a; scoreOf.home = shown0.h; }
    var bug = el("div", "fd-bug"), aS = Number(scoreOf.away), hS = Number(scoreOf.home);
    ["away", "mid", "home"].forEach(function (sd) {
      if (sd === "mid") { var mid = el("div", "fd-mid"), ck = el("span", "fd-ck");
        if (live && !brk && per) ck.appendChild(el("i", null, hkPer(per)));
        ck.appendChild(el("b", null, over ? (det || "Final") : pre ? timeText(g.start) : brk ? det.replace(/^end of /i, "End ") : per > 4 ? "Shootout" : (cst.displayClock || det || ""))); mid.appendChild(ck);
        var mw = fdWatch(g, over); if (mw) mid.appendChild(mw); bug.appendChild(mid); return; }
      var tm = el("div", "fd-tm fd-tm-" + sd); tm.appendChild(badgeFor(abbr(g, sd), g[sd], g[sd + "Color"], g[sd + "Alt"]));
      var nm = el("b", null, recOf[sd] || ""); nm.setAttribute("aria-label", short(g, sd) + (recOf[sd] ? ", " + recOf[sd] : "")); tm.appendChild(nm); fdRkAdd(nm, g, sd);
      var scn = el("b", "fd-sc" + (over && (sd === "away" ? aS < hS : hS < aS) ? " trail" : ""), pre ? "–" : String(scoreOf[sd] != null ? scoreOf[sd] : "–"));
      if (sd === "away") { bug.appendChild(tm); bug.appendChild(scn); } else { bug.appendChild(scn); bug.appendChild(tm); }
    });
    var pp = live && !brk && (per < 5 || playoffs) ? hkIceNow(g) : null;
    if (pp) { var sit = el("div", "fd-sit"), sb0 = el("b", "fd-sit-t", abbr(g, pp.sd)); sb0.style.color = fdTint(g, pp.sd); sit.style.setProperty("--fd-team", fdTint(g, pp.sd)); sit.appendChild(sb0); sit.appendChild(el("span", "fd-sit-d", "Power play, " + pp.n)); bug.appendChild(sit); }
    body.appendChild(bug);
    var hdr = document.querySelector("#pane-r > header.top"); $("view-feed").style.setProperty("--fd-top", (hdr ? hdr.offsetHeight : 0) + "px");
    var tmOf = function (pl) { return sideOf[String((pl.team || {}).id || "")] || ""; };
    var when = function (pl) { var n = Number((pl.period || {}).number) || 0; return (n ? hkPer(n) + " " : "") + (n > 4 && !playoffs ? "" : hkLeft((pl.clock || {}).displayValue, n, playoffs)); };
    // the goals so far, each side under its own badge, then shots on goal as one bar
    var top = el("div", "fd-field sc-top"), cols = { away: [], home: [] };
    plays.forEach(function (pl) { if (!pl.scoringPlay) return; var sd = tmOf(pl), a = ((pl.participants || [])[0] || {}).athlete || {}; if (!sd || !a.displayName) return; var w = a.displayName.split(" "); cols[sd].push({ nm: w.length > 1 ? w.slice(1).join(" ") : w[0], at: when(pl).trim() }); });
    if (cols.away.length || cols.home.length) { var two = el("div", "sc-who");
      ["away", "home"].forEach(function (sd) { var c = el("div", "sc-whoc sc-who-" + sd); cols[sd].forEach(function (e) { var r = el("p", "sc-wl"); r.appendChild(el("span", "sc-wi", "🚨")); r.appendChild(el("b", null, e.nm)); r.appendChild(el("i", null, e.at)); c.appendChild(r); }); two.appendChild(c); });
      top.appendChild(two); }
    var stOf = {}; ((sum.boxscore || {}).teams || []).forEach(function (t) { var sd = sideOf[String((t.team || {}).id || "")]; if (!sd) return; stOf[sd] = {}; (t.statistics || []).forEach(function (s) { stOf[sd][s.name] = s.displayValue; }); });
    var hasStats = !pre && stOf.away && stOf.home, sa = hasStats ? parseInt(stOf.away.shotsTotal, 10) : NaN, sh = hasStats ? parseInt(stOf.home.shotsTotal, 10) : NaN;
    if (!isNaN(sa) && !isNaN(sh) && sa + sh > 0) { var wr = el("div", "fd-wp hp-wp1");
      wr.appendChild(el("p", "fd-wpl hp-wpl1", "Shots on goal")); wr.appendChild(el("span", null, abbr(g, "away") + " " + sa));
      var bar = el("span", "fd-wpb"), ba = el("i"), bh = el("i"); ba.style.width = (sa / (sa + sh) * 100) + "%"; ba.style.background = fdTint(g, "away"); bh.style.width = (sh / (sa + sh) * 100) + "%"; bh.style.background = fdTint(g, "home"); bar.appendChild(ba); bar.appendChild(bh); wr.appendChild(bar);
      wr.appendChild(el("span", null, sh + " " + abbr(g, "home"))); wr.setAttribute("aria-label", "Shots on goal: " + abbr(g, "away") + " " + sa + ", " + abbr(g, "home") + " " + sh); top.appendChild(wr); }
    if (top.firstChild) body.appendChild(top);
    // the plays, newest first
    var keyOnly = !!FD.scOnly, list = el("div", "fd-list"), cap = keyOnly ? 1e9 : 14 * (1 + (+FD.more || 0)), shown = 0, total = 0, fresh = FD.seen || null, seenNow = {};
    var ends = hkEnds(plays, sideOf), story = {}; try { story = hkStory(plays, g, sideOf, playoffs); } catch (e) { story = {}; }
    var then = hkThen((sum.allPlays || sum.plays || []).filter(function (p) { return p && (p.id || p.sequenceNumber); }), ix, live, playoffs);
    fdFzStart(g);
    for (var i = plays.length - 1; i >= 0; i--) {
      var pl = plays[i], rd = hkRead(pl), pid = hpPid(pl); seenNow[pid] = 1;
      (rd.rows || []).forEach(function (r) { fdFzMark(String(r.id || r.name || ""), pid); });
      if (rd.skip || (keyOnly && !rd.key)) continue;
      var isNew = !!(fresh && !fresh[pid]);
      if (rd.note) { if (shown < cap) list.appendChild(fdNoteCard(rd.title, isNew, pid, "", "")); continue; }
      total++; if (shown >= cap) continue; shown++;
      var sd = tmOf(pl), card = el("div", "fd-play sc-play" + (rd.kind ? " fd-k-" + rd.kind : "") + (isNew ? " fd-new" : "")); card.setAttribute("data-id", pid);
      if (sd) card.style.setProperty("--fd-team", fdTint(g, sd));
      var ph = el("div", "fd-ph"); ph.appendChild(el("span", null, when(pl).trim() + (sd ? " · " + abbr(g, sd) : "")));
      if (pl.awayScore != null && pl.homeScore != null) ph.appendChild(el("span", "fd-psc", (pl.so ? "Shootout: " : "") + abbr(g, "away") + " " + (pl.so ? pl.so.a : pl.awayScore) + "  " + abbr(g, "home") + " " + (pl.so ? pl.so.h : pl.homeScore))); card.appendChild(ph);
      if (rd.tags.length) { var tw = el("div", "fd-tags"); rd.tags.forEach(function (t) { tw.appendChild(el("span", "fd-tag", t)); }); card.appendChild(tw); }
      card.appendChild(el("p", "fd-pt", (rd.emoji ? rd.emoji + " " : "") + rd.title));
      var isSh = rd.goal || /^(shot|missed)$/i.test(rd.ty), sp = isSh ? hkSpot(pl, sideOf, ends, playoffs) : null, shT = isSh ? hkShot(rd.tx, sp) : "";
      if (shT) rd.tx = shT + (rd.goal && rd.rows.length === 1 ? ", unassisted" : "");
      if (rd.goal && sp && sd) { card.classList.add("hk-goal"); card.appendChild(hkRink(sp, fdTint(g, sd), "Where the goal was scored from: " + sp.ft + " feet out")); }
      if (rd.tx && rd.tx !== rd.title) card.appendChild(el("p", "fd-px", rd.tx));
      rd.rows.forEach(function (r) { var P = ix[r.id] || { id: r.id, name: r.name, jer: "", st: {} }, psd = sideOf[P.tid] || sd || "away", row = el("div", "fd-pl"); row.appendChild(fdFace(g, psd, P, fdJerseyOnly(g, psd, P)));
        var w = el("span", "fd-pn"); w.appendChild(el("b", null, fdShort({ name: r.name }))); w.appendChild(el("em", "fd-pos", r.role)); var ln = then(pid, P) || fdFzLine(pid, String(r.id || r.name || ""), hkLine(P)); if (ln) w.appendChild(el("i", null, ln)); row.appendChild(w); card.appendChild(row); });
      fdFlair(card, g, story[pid]);
      list.appendChild(card);
    }
    if (!plays.length) list.appendChild(el("p", "pv-none", pre ? "Goals, penalties and shots show up here once the puck drops." : "No plays yet."));
    if (live) fdAgo(list, sum, true, g);
    var fb = list.querySelector(".fd-bar"); if (!fb && plays.length) { fb = el("div", "fd-bar"); fb.appendChild(el("p", "fd-ago", "")); list.insertBefore(fb, list.firstChild); }
    if (fb) { var after = fb.querySelector(".fd-ago");
      if (hasStats) { var on = scStatsOpen(), sb = el("button", "fd-scf fd-ldb" + (on ? " on" : ""), "Stats"); sb.type = "button"; sb.setAttribute("aria-expanded", on ? "true" : "false");
        sb.addEventListener("click", function () { try { localStorage.setItem("slate-feed-stats", on ? "0" : "1"); } catch (e) {} fdKeepY(renderFeed); });
        fb.insertBefore(sb, after.nextSibling); after = sb;
        if (on) { var c2 = el("div", "fd-field sc-stats"), add = function (a, lab, h) { if (a == null || h == null) return; var x = el("div", "sc-sr"); x.appendChild(el("b", null, String(a))); x.appendChild(el("span", null, lab)); x.appendChild(el("b", null, String(h))); c2.appendChild(x); };
          var hd2 = el("div", "sc-sr sc-srh"); hd2.appendChild(el("b", null, abbr(g, "away"))); hd2.appendChild(el("span", null, "Team stats")); hd2.appendChild(el("b", null, abbr(g, "home"))); c2.appendChild(hd2);
          var A = stOf.away, H = stOf.home; add(A.shotsTotal, "Shots on goal", H.shotsTotal);
          if (A.powerPlayGoals != null && A.powerPlayOpportunities != null && H.powerPlayGoals != null && H.powerPlayOpportunities != null) add(A.powerPlayGoals + "/" + A.powerPlayOpportunities, "Power play", H.powerPlayGoals + "/" + H.powerPlayOpportunities);
          add(A.faceoffsWon, "Faceoffs won", H.faceoffsWon); add(A.hits, "Hits", H.hits); add(A.blockedShots, "Blocked shots", H.blockedShots); add(A.giveaways, "Giveaways", H.giveaways); add(A.takeaways, "Takeaways", H.takeaways); add(A.penaltyMinutes, "Penalty minutes", H.penaltyMinutes);
          var aft = list.querySelector(".fd-dlrow") || fb; list.insertBefore(c2, aft.nextSibling); } }
      if (plays.length) { var kb = el("button", "fd-scf" + (keyOnly ? " on" : ""), "Key events"); kb.type = "button"; kb.setAttribute("aria-label", "Goals and penalties only");  /* DJ, Nov 28: "Goals & penalties" pushed Delay onto a second line; soccer's label is used */ kb.setAttribute("aria-pressed", keyOnly ? "true" : "false");
        kb.addEventListener("click", function () { FD.scOnly = !FD.scOnly; fdKeepY(renderFeed); }); fb.insertBefore(kb, after.nextSibling); } }
    if (fb) fdLdHook(list, g, sum);  // 3.162.0: the Box score button (it took the Leaders button's place)
    body.appendChild(list);
    fdMoreRow(list, !keyOnly && total > shown, keyOnly);
    body.appendChild(el("p", "pv-at fd-at", over ? "Final" : "Updates every few seconds while this page is open"));
    fdFzEnd();
    FD.seen = Object.assign(FD.seen || {}, seenNow);
    fdSettle(body, g, anchor, aTop, sc);
  }
