  // ---- Premier League Box Office (DJ, Nov 30, 2026: "match the other box office pages and make it specific to the Premier League").
  // Before, the Premier League tab only had Claude's top ten (when someone paid for it) and a "Thriller" tag on every match.
  // Now it has the same skeleton as the other leagues, all free ESPN data read on the phone:
  //   1. Top performers: ranked by Slate rating (by goals and assists until 4.24.2), live today too
  //   2. Claude's over and underachievers (the same Generate button as every league, drawn by mmDraw)
  //   3. Results: every match of the day, home team first, with the goalscorers and minutes and a tag only when one is earned
  //   4. The table: title race, European places and the drop (ESPN's standings, the All games Standings code)
  //   5. Golden Boot race: the season's top scorers and assist leaders (ESPN's league statistics)
  // The Champions League tab keeps the old way until DJ is happy with this one (DJ's rule: one sport first).
  var PL = { day: {}, sum: {}, rt: {}, busy: {}, ldr: null, ldrAt: 0, ldrBusy: false, full: false };
  var PL_API = "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/";
  function plOn(lg) { return lg === "epl"; }
  function plMin(c) { var m = /^(\d+)/.exec(String((c && c.displayValue) || "")); return m ? Number(m[1]) : 0; }
  function plLast(n) { var p = String(n || "").split(" "); return p.length > 1 ? p.slice(1).join(" ") : String(n || ""); }
  // the day's matches (Central time, like the rest of Box Office), each with its ESPN summary. Finished summaries are kept;
  // a day with a match on or still to come is read again after a minute.
  function plDay(day) {
    var d = PL.day[day], now = Date.now();
    if (PL.busy[day] || document.hidden) return d || null;
    if (d && (d.done || now - d.at < 60000)) return d;
    PL.busy[day] = true;
    Promise.all([rkFetch(PL_API + "scoreboard?dates=" + rkEtDay(day, 0)), rkFetch(PL_API + "scoreboard?dates=" + rkEtDay(day, 1))]).then(function (sbs) {
      if (!sbs[0] && !sbs[1]) return null;
      var evs = {}, seen = {};
      sbs.forEach(function (j) { ((j && j.events) || []).forEach(function (e) {
        if (seen[e.id] || rkCentral(new Date(e.date).getTime()) !== day) return; seen[e.id] = 1;
        var t = (e.status || {}).type || {}; if (GC_OFF.test((t.name || "") + " " + (t.description || ""))) return;
        (((e.competitions || [])[0] || {}).competitors || []).forEach(function (c) { var tm = c.team || {}; if (tm.logo && tm.displayName) logoNote(tm.displayName, tm.logo, tm.color, tm.alternateColor); mmLogoNote("epl", tm); });
        evs[e.id] = e;
      }); });
      var ids = Object.keys(evs).sort(function (a, b) { return new Date(evs[a].date) - new Date(evs[b].date); });
      return Promise.all(ids.map(function (id) {
        var e = evs[id], s = ((e.status || {}).type || {}).state;
        if (s === "pre") return Promise.resolve([e, null]);
        if (PL.sum[id]) return Promise.resolve([e, PL.sum[id]]);
        return rkFetch(PL_API + "summary?event=" + id).then(function (sm) { if (sm && s === "post") PL.sum[id] = sm; return [e, sm]; });
      }));
    }).then(function (pairs) {
      PL.busy[day] = false; if (!pairs) { if (!PL.day[day]) PL.day[day] = { rows: [], res: [], n: 0, live: 0, at: Date.now(), failed: true }; mmRerender(); return; }
      var rows = [], res = [], live = 0, open = 0;
      pairs.forEach(function (p) {
        var r = plResult(p[0], p[1]); res.push(r);
        if (r.state === "in") live++; if (r.state !== "post") open++;
        if (p[1]) rows = rows.concat(plRows(p[0], p[1], r));
      });
      rows.sort(function (a, b) { return b.score - a.score; });
      PL.day[day] = { rows: rows, res: res, n: res.length, live: live, at: Date.now(), done: !open && (res.length > 0 || day < todayInHome()) };
      mmRerender();
    }, function () { PL.busy[day] = false; });
    return d || null;
  }
  // one match: both teams (home first), the score, and every goal in order with the scorer and minute.
  // The running score comes from ESPN's own goal line ("Goal! Arsenal 1, Manchester City 2."), so own goals land on the right side.
  function plResult(e, sm) {
    var comp = (e.competitions || [])[0] || {}, st = (comp.status || e.status || {}).type || {}, cs = comp.competitors || [];
    var side = function (ha) { var c = cs.filter(function (x) { return x.homeAway === ha; })[0] || {}, t = c.team || {}; return { id: String(t.id || ""), abbr: t.abbreviation || "", name: t.displayName || "", short: t.shortDisplayName || t.displayName || "", color: t.color ? "#" + t.color : "", score: rkNum(c.score) }; };
    var h = side("home"), a = side("away"), goals = [], hs = 0, as = 0, trailH = false, trailA = false;
    (sm ? socKeyEv(sm) : []).forEach(function (k) {
      if (!k.scoringPlay) return;
      var tx = String(k.text || ""), m = /Goal!\s.*?(\d+),\s.*?(\d+)\./.exec(tx), forH;
      var tt = String((k.type || {}).text || ""), og = /own goal/i.test(tt + " " + tx);
      if (m) { var nh = Number(m[1]), na = Number(m[2]); forH = nh > hs; hs = nh; as = na; }
      else { var tid = String((k.team || {}).id || ""); forH = og ? tid !== h.id : tid === h.id; if (forH) hs++; else as++; }
      if (hs < as) trailH = true; if (as < hs) trailA = true;
      var who = (((k.participants || [])[0] || {}).athlete || {});
      goals.push({ h: forH, min: String((k.clock || {}).displayValue || ""), m: plMin(k.clock), id: String(who.id || ""), name: who.displayName || "", og: og, pen: /penalty/i.test(tt), hs: hs, as: as });
    });
    var r = { id: e.id, state: st.state || "", detail: st.shortDetail || st.detail || "", home: h, away: a, goals: goals, tag: "", lw: "" };
    if (r.state === "post") {
      var diff = h.score - a.score, last = goals[goals.length - 1];
      if (diff && Math.abs(diff) >= 3) r.tag = "Rout";
      if (diff > 0 && trailH || diff < 0 && trailA) r.tag = "Comeback";
      if (last && last.m >= 85 && Math.abs(diff) === 1 && (diff > 0) === last.h && !last.og) { r.tag = "Late winner"; r.lw = last.id; }
      else if (last && last.m >= 85 && !diff && goals.length) r.tag = "Late equaliser";
    }
    return r;
  }
  // a player's night from ESPN's box score (the summary's rosters). Goals count most, then assists, then shots on target;
  // keepers earn credit for saves and a clean sheet, defenders for a clean sheet; own goals and red cards count against.
  // A clean sheet needs a starter who stayed on for a finished match without conceding.
  var PL_POS = { G: "GK", "CD-L": "CB", "CD-R": "CB", CD: "CB", D: "DEF", M: "MID", F: "FW", "CF-L": "FW", "CF-R": "FW", CF: "FW" };
  function plRows(e, sm, res) {
    var out = [], fin = res.state === "post", live = res.state === "in", who = {}, bn = bxNorm("epl", sm);
    (bn.teams || []).forEach(function (t) { if (t.xi) socRtPeople(t, bn, socLines(t)).forEach(function (p) { who[p.id] = p; }); });  // his job and minutes, for the Slate rating
    ((sm && sm.rosters) || []).forEach(function (tm) {
      var t = tm.team || {}, isH = tm.homeAway === "home", me = isH ? res.home : res.away, op = isH ? res.away : res.home;
      var won = me.score > op.score ? "W" : me.score < op.score ? "L" : "D";
      (tm.roster || []).forEach(function (p) {
        var s = {}; (p.stats || []).forEach(function (x) { s[x.name] = Number(x.value) || 0; });
        if (!s.appearances && !p.starter && !p.subbedIn) return;
        var a = p.athlete || {}, pos = ((p.position || {}).abbreviation || ""), gk = pos === "G", def = /^(CD|D|RB|LB|RWB|LWB)/.test(pos);
        var g = s.totalGoals || 0, as = s.goalAssists || 0, sot = Math.max(0, (s.shotsOnTarget || 0) - g), sv = s.saves || 0;
        var cs = fin && p.starter && !p.subbedOut && !(s.goalsConceded > 0) && (gk || def);
        var sc = 3 * g + 2 * as + 0.5 * sot + (gk ? 0.4 * sv : 0) + (cs ? (gk ? 2 : 1) : 0) - 2 * (s.ownGoals || 0) - 2 * (s.redCards || 0);
        if (sc < 1 && !who[a.id]) return;
        var ln = [];
        if (g) ln.push(g + (g === 1 ? " goal" : " goals")); if (as) ln.push(as + (as === 1 ? " assist" : " assists"));
        if (s.shotsOnTarget) ln.push(s.shotsOnTarget + " on target"); if (gk && sv) ln.push(sv + (sv === 1 ? " save" : " saves"));
        if (cs) ln.push("Clean sheet"); if (s.ownGoals) ln.push("Own goal"); if (s.redCards) ln.push("Sent off");
        var o = { name: a.displayName || "", id: String(a.id || ""), pos: PL_POS[pos] || (pos === "SUB" ? "" : pos.replace(/-[LR]$/, "")), jer: p.jersey || "", tid: String(t.id || ""), team: t.abbreviation || me.abbr, teamName: t.displayName || me.name,
          color: t.color ? "#" + t.color : me.color, opp: op.abbr, home: isH, ev: e.id, score: Math.round(sc * 10) / 10, ln: ln, line: ln.join(" · "),
          result: live ? me.score + "-" + op.score : won + " " + me.score + "-" + op.score, who: who[a.id], st: { G: String(g), A: String(as), SV: String(gk ? sv : 0) }, stx: s };
        if (live) { o.live = true; o.detail = res.detail || "Live"; }
        if (res.lw && res.lw === o.id) o.lw = true;
        out.push(o);
      });
    });
    return out;
  }
  // every player's Slate rating, the same number as on the matchup page's lineup (DJ, Dec 30: "Box office for premier league should
  // be based on rating no?"). One small request a team (worker/socstats.js): once for a finished match, every two minutes while it's on
  function plRating(r) {
    var c = PL.rt[r.ev + "|" + r.tid], st = c && c.st && c.st[r.id]; if (!st || !r.who) return null;
    return socRtOf(r.who.role ? r.who : Object.assign({}, r.who, { role: socRoleOf(c.pos[r.id]) }), st, r.tid);
  }
  // asks for what's missing; true once every team has answered (or couldn't)
  function plRate(rows) {
    var by = {}, ready = true, jobs = [], bad = false;
    rows.forEach(function (r) { if (r.who) { var k = r.ev + "|" + r.tid; (by[k] = by[k] || []).push(r); } });
    Object.keys(by).forEach(function (k) {
      var c = PL.rt[k] = PL.rt[k] || { at: 0 }, ids = by[k].map(function (r) { return r.id; }).sort().slice(0, 18);
      if (!c.back) ready = false;
      if (c.busy || (c.done && c.n === ids.length) || Date.now() - c.at < 118000) return;
      c.at = Date.now(); c.busy = true;
      jobs.push(rkFetch("/api/socstats?ev=" + by[k][0].ev + "&tid=" + by[k][0].tid + "&p=" + ids.join(",")).then(function (j) {
        // the server couldn't: read them from ESPN on the phone, the way the lineup does
        if (j && j.st) return j;
        var st = {}, one = by[k][0], subs = by[k].some(function (r) { return !r.who.role; });
        return Promise.all(ids.map(function (id) { return socRtStat("eng.1", one.ev, one.tid, id).then(function (x) { if (x) st[id] = x; }); }).concat(subs ? socRtSquad("epl", one.tid) : [])).then(function () {
          return Object.keys(st).length ? { st: st, pos: socRtPos[one.tid], fin: !one.live } : null;
        });
      }).then(function (j) {
        c.busy = false; c.back = true; if (!j) { bad = true; return; }
        c.st = j.st; c.pos = j.pos || {}; c.n = ids.length; c.done = j.fin && Object.keys(j.st).length === c.n;
      }));
    });
    if (jobs.length) Promise.all(jobs).then(function () { mmRerender(); if (bad) setTimeout(mmRerender, 120000); });
    return ready;
  }
  // best rating first; anyone without one (under 15 minutes, or ESPN's stats didn't come) after them, by goals and assists as before.
  // A short stat line is filled up to two with what earned him the most, so a defender's card says why he's here ("6 clearances · 3 tackles won")
  var PL_WHY = ["key", "drib", "cross", "tackle", "int", "clear", "block", "air", "claim"];
  function plRanked(rows) {
    var out = [];
    rows.forEach(function (r) {
      var rt = plRating(r); if (!rt && r.score < 1) return;
      r.rt = rt; var ln = r.ln.slice();
      if (rt) rt.parts.forEach(function (q) { if (ln.length < 2 && q.pts > 0 && PL_WHY.indexOf(q.k) >= 0) ln.push(q.n + " " + (q.n === 1 ? q.one : q.label.toLowerCase())); });
      r.line = ln.join(" · "); out.push(r);
    });
    return out.sort(function (a, b) { return (b.rt ? b.rt.raw : -9) - (a.rt ? a.rt.raw : -9) || b.score - a.score; });
  }
  // the players' pictures (DJ, Dec 30): ESPN has very few for soccer, so they come from the same place as the lineup's (090-box-data.js)
  function plFace(face, name, team) { var f = face.firstChild; f.setAttribute("data-full", name); f.setAttribute("data-club", team); }
  function plFaces(body) {
    var by = {};
    var put = function (root) { Array.prototype.forEach.call(root.querySelectorAll(".rk-face[data-full]"), function (f) {
      var tn = f.getAttribute("data-club"), n = f.getAttribute("data-full"), src = (socPhotos[tn] || {})[n];
      if (src) { var old = f.querySelector(":scope > img"); if (old) old.remove(); socPhotoPut(f, src); } else (by[tn] = by[tn] || []).push(n);
    }); };
    var live = function () { if (state.view === "moments" && plOn(mm.lg) && $("mm-body")) put($("mm-body")); };
    put(body);
    Object.keys(by).forEach(function (tn) { socPhotoGet(tn, by[tn], "bo", live, function () { if (state.view === "moments" && plOn(mm.lg) && $("mm-body")) plFaces($("mm-body")); }); });
  }
  // the season's scorers and assist leaders, read every 30 minutes
  function plLeaders() {
    if (PL.ldrBusy || (PL.ldr && Date.now() - PL.ldrAt < 1800000)) return PL.ldr;
    PL.ldrBusy = true;
    rkFetch(PL_API + "statistics").then(function (j) {
      PL.ldrBusy = false; PL.ldrAt = Date.now(); if (!j) { PL.ldr = PL.ldr || { g: [], a: [], failed: true }; mmRerender(); return; }
      var pick = function (nm) { var c = ((j.stats || []).filter(function (x) { return x.name === nm; })[0] || {}).leaders || []; return c.slice(0, 5).map(function (l) {
        var a = l.athlete || {}, t = a.team || {}, gp = /Matches:\s*(\d+)/.exec(l.displayValue || "");
        return { id: String(a.id || ""), name: a.displayName || "", team: t.abbreviation || "", teamName: t.displayName || "", tid: String(t.id || ""), color: t.color ? "#" + t.color : "", v: Number(l.value) || 0, gp: gp ? Number(gp[1]) : 0 };
      }).filter(function (x) { return x.name && x.v > 0; }); };
      PL.ldr = { g: pick("goalsLeaders"), a: pick("assistsLeaders") }; mmRerender();
    });
    return PL.ldr;
  }
  // ---- drawing
  function plTop(body, day, isToday) {
    var d = plDay(day);
    if (!d) { body.appendChild(el("div", "notice", "Pulling box scores…")); return; }
    if (d.rows.length && !plRate(d.rows)) { body.appendChild(el("div", "notice", "Working out the ratings…")); return; }
    var rows = plRanked(d.rows), top = rows.slice(0, 20);
    if (!top.length) {
      if (d.failed) body.appendChild(el("div", "notice", "ESPN's box scores didn't load. Pull down to try again."));
      else if (isToday && d.n) body.appendChild(el("div", "notice", d.live ? "Top performers show up here live once players have been on for 15 minutes." : "No Premier League matches have kicked off yet today. Top performers show up here live once they do."));
      return;
    }
    body.appendChild(mmSec("Top performers", (d.n ? d.n + (d.n === 1 ? " match" : " matches") : "") + (d.live ? (d.n ? " · " : "") + d.live + " live" : "")));
    var ld = mmTags(rows, top, "epl", day), tl = el("div", "bs-list mm-top mm-cards");
    top.forEach(function (r, i) {
      var c = mmCard(r, i + 1, "", null, ld), rt = r.rt;
      if (rt) { var b = el("div", "mm-rt" + (rt.score === top[0].rt.score ? " top" : "")); b.appendChild(el("b", null, rt.score.toFixed(1))); b.appendChild(el("span", null, "Rating")); c.classList.add("has-rt"); c.appendChild(b); }
      mmPlayer(tl, c, r);
    });
    tl.style.setProperty("--rows", Math.ceil(top.length / 2)); body.appendChild(tl);
    body.appendChild(mmHow("epl"));
  }
  function plResults(body, day) {
    var d = PL.day[day]; if (!d || !d.res.length) return;
    body.appendChild(mmSec("Results", d.live ? d.live + " live" : "Home team first"));
    var gl = el("div", "mm-list pl-res");
    d.res.forEach(function (r) {
      var c = el("div", "mm-g pl-g" + (r.state === "in" ? " live" : "")), top = el("div", "mm-gtop pl-top");
      var sc = el("div", "pl-sc"), pre = r.state === "pre";
      [[r.home, r.away], [r.away, r.home]].forEach(function (pr, i) {
        var t = pr[0], lose = !pre && t.score < pr[1].score, s = el("span", "pl-t" + (lose && r.state === "post" ? " lose" : ""));
        s.appendChild(badgeFor(t.abbr, t.name, t.color)); s.appendChild(el("span", "pl-nm", t.short));
        if (!pre) s.appendChild(el("b", "pl-num", String(t.score)));
        sc.appendChild(s);
      });
      top.appendChild(sc);
      var meta = el("div", "pl-meta");
      if (r.state === "in") { meta.appendChild(el("i", "rk-dot")); meta.appendChild(el("span", "rk-live", r.detail || "Live")); }
      else if (pre) meta.appendChild(el("span", null, r.detail || ""));
      else meta.appendChild(el("span", null, /FT|Full/i.test(r.detail) || !r.detail ? "Final" : r.detail.replace(/^FT-?/, "Final ")));
      if (r.tag) meta.appendChild(el("span", "mm-tag t-" + r.tag.toLowerCase().replace(/ /g, "-"), r.tag));
      top.appendChild(meta);
      c.appendChild(top);
      // the goals, one line per team, home first: "Haaland 34', Fernández 48'"
      [[true, r.home], [false, r.away]].forEach(function (x) {
        var gs = r.goals.filter(function (g) { return g.h === x[0]; }); if (!gs.length) return;
        var ln = el("p", "pl-gl"); ln.appendChild(el("b", null, x[1].abbr + " "));
        ln.appendChild(document.createTextNode(gs.map(function (g) { return plLast(g.name) + " " + g.min + (g.og ? " (OG)" : g.pen ? " (pen)" : ""); }).join(", ")));
        c.appendChild(ln);
      });
      c.addEventListener("click", function (ev) { if (ev.target.closest && ev.target.closest("button")) return; mmMatchup({ team: r.home.abbr, opp: r.away.abbr }, mm.pick); });
      gl.appendChild(c);
    });
    gl.style.setProperty("--rows", Math.ceil(d.res.length / 2));
    body.appendChild(gl);
  }
  function plTable(body, day) {
    if (typeof sdgLoad !== "function") return;
    var c = sdgLoad("epl", false), gr = c.data && c.data[0];
    if (!gr) { if (c.busy) setTimeout(mmRerender, 900); return; }
    var rows = gr.rows; if (rows.length < 6) return;
    var pts = function (r) { return parseFloat(r.st.points) || 0; }, gap = pts(rows[0]) - pts(rows[1]);
    var lead = gap > 0 ? rows[0].short + " lead by " + gap + (gap === 1 ? " point" : " points") : rows[0].short + " and " + rows[1].short + " level on points";
    body.appendChild(mmSec("The table", lead));
    var mine = myTeamList().filter(function (t) { return t.lg === "epl"; });
    var isMine = function (r) { return mine.some(function (t) { return teamMatch(r.name, t.name, "epl") || teamMatch(r.short, t.name, "epl"); }); };
    var d = PL.day[day], played = {};
    ((d && d.res) || []).forEach(function (m) { if (m.state === "pre") return; [[m.home, m.away], [m.away, m.home]].forEach(function (p) { var w = p[0].score > p[1].score ? "W" : p[0].score < p[1].score ? "L" : "D"; played[p[0].abbr] = { wl: m.state === "in" ? "" : w, sc: p[0].score + "-" + p[1].score, live: m.state === "in" }; }); });
    var cols = sdgCols("epl"), box = el("div", "sdg-grp pl-tbl"); box.style.setProperty("--sdg-n", String(cols.length));
    var hd = el("div", "sdg-row sdg-hd"); hd.appendChild(el("span")); hd.appendChild(el("span")); cols.forEach(function (cd) { hd.appendChild(el("span", "sdg-c", cd[0])); }); box.appendChild(hd);
    // the title race, the European places and the relegation fight: the top seven and the bottom five, or all twenty
    var n = rows.length, show = function (i) { return PL.full || i < 7 || i >= n - 5; }, zone = "", cut = false;
    rows.forEach(function (r, i) {
      if (!show(i)) { if (!cut) { cut = true; box.appendChild(el("div", "sdg-line", "Places " + (i + 1) + "–" + (n - 5))); } zone = r.note; return; }
      if (r.note !== zone) { zone = r.note; if (zone) box.appendChild(el("div", "sdg-zone", sdgZone(zone))); }
      var row = el("button", "sdg-row" + (isMine(r) ? " on" : "")); row.type = "button"; row.setAttribute("aria-label", r.name + ", " + (i + 1));
      row.appendChild(el("span", "sdg-rk", String(i + 1)));
      var tm = el("span", "sdg-tm"); tm.appendChild(badgeFor(r.abbr, r.name)); tm.appendChild(el("span", "n", r.short));
      var pl = played[r.abbr];
      if (pl) { var ch = el("span", "pl-day" + (pl.live ? " live" : "")); if (pl.wl) ch.appendChild(el("b", "rk-wl " + (pl.wl === "D" ? "t" : pl.wl.toLowerCase()), pl.wl)); ch.appendChild(el("span", null, pl.sc)); ch.title = day === todayInHome() ? "Today" : fmtDate(day, { weekday: "short" }); tm.appendChild(ch); }
      row.appendChild(tm);
      cols.forEach(function (cd) { row.appendChild(el("span", "sdg-c" + (cd[2] ? " b" : ""), cd[1](r) || "–")); });
      row.addEventListener("click", function () { openTeam(r.name, "epl"); });
      box.appendChild(row);
    });
    body.appendChild(box);
    var more = el("button", "pl-more", PL.full ? "Show the top and bottom only" : "Show all " + n); more.type = "button";
    more.addEventListener("click", function () { PL.full = !PL.full; keepScroll(renderMoments); });
    body.appendChild(more);
  }
  function plBoot(body) {
    var L = plLeaders(); if (!L || (!L.g.length && !L.a.length)) return;
    var wrap = el("div", "pl-boot");
    [[L.g, "Golden Boot race", "Goals this season", "goals"], [L.a, "Most assists", "This season", "assists"]].forEach(function (x) {
      if (!x[0].length) return;
      var col = el("div", "pl-bcol"); col.appendChild(mmSec(x[1], x[2]));
      var list = el("div", "bs-list mm-cards pl-blist");
      var rank = 0, prev = null;
      x[0].forEach(function (p, i) {
        if (p.v !== prev) rank = i + 1; prev = p.v;
        var c = el("div", "tp mm-card pl-bc" + (isFav(p.teamName, "epl") || isFavPlayer(p.id, "epl") ? " fav" : ""));
        var tc = ""; try { tc = hlInk(badgeColor({ league: "epl", away: p.teamName, awayColor: hexOk(p.color) ? p.color : "", home: "", homeColor: "" }, "away") || ""); } catch (e) {} if (hexOk(tc)) c.style.setProperty("--tp-team", tc);
        c.appendChild(el("span", "mm-rank" + (rank <= 3 ? " top" : ""), String(rank)));
        var face = playerFace({ id: p.id, name: p.name, team: p.team, tid: p.tid, teamName: p.teamName, color: p.color }, "epl"); plFace(face, p.name, p.teamName); c.appendChild(face);
        var m = el("div", "tp-m"), top = el("div", "tp-top"); top.appendChild(el("b", "tp-n", p.name)); if (p.team) top.appendChild(el("span", "tp-t", p.team)); m.appendChild(top);
        if (p.gp) m.appendChild(el("div", "tp-l mm-l", p.gp + (p.gp === 1 ? " match" : " matches")));
        c.appendChild(m);
        var v = el("div", "mm-res pl-v"); v.appendChild(el("b", null, String(p.v))); v.appendChild(el("span", null, x[3])); c.appendChild(v);
        plrTap(face, { id: p.id, lg: "epl", name: p.name });
        list.appendChild(c);
      });
      col.appendChild(list); wrap.appendChild(col);
    });
    body.appendChild(wrap);
  }
  // keep today's page live while it's open: plDay reads ESPN again when its copy is a minute old and a match is on or to come
  setInterval(function () { if (state.view === "moments" && plOn(mm.lg) && mm.date && !document.hidden) { var d = PL.day[mm.date]; if (!d || !d.done) plDay(mm.date); } }, 20000);
