  // ---------- golf leagues: TGL matches, standings and schedules (3.307.0) ----------
  // DJ (Dec 26, 2026): "Golf leagues need to be added, and tournaments are no bigger than a regular matchup card on slate
  // page. Include TGL as well. These should appear as their own leagues and show standings and such. And be included in
  // slate rules as well." The tours' leaderboards, the slate card and the rules are in 165-events.js; this file has TGL's
  // match card and each golf league's page under Standings. All of it is ESPN's free data, read by the phone.
  function glfHas(lg) { return /^(golf|wgolf|tgl|dpwt|champ|liv)$/.test(lg || ""); }
  // tile = the name under its logo on Standings; slug = ESPN's league; views = [id, label]
  // ESPN has no season table for the DP World Tour or LIV, and no points for the LPGA or the Champions tour (money only)
  var GLF_ORDER = ["golf", "wgolf", "tgl", "dpwt", "champ", "liv"];
  var GLF = {
    golf: { tile: "PGA Tour", slug: "pga", views: [["cup", "FedExCup"], ["money", "Money"], ["sched", "Schedule"]] },
    wgolf: { tile: "LPGA", slug: "lpga", views: [["money", "Money list"], ["sched", "Schedule"]] },
    tgl: { tile: "TGL", slug: "tgl", views: [["table", "Standings"], ["sched", "Matches"]] },
    dpwt: { tile: "DP World", slug: "eur", views: [["sched", "Schedule"]] },
    champ: { tile: "Champs Tour", slug: "champions-tour", views: [["money", "Money list"], ["sched", "Schedule"]] },
    liv: { tile: "LIV", slug: "liv", views: [["sched", "Schedule"]] }
  };
  var GLF_SB = "https://site.api.espn.com/apis/site/v2/sports/golf/", GLF_CORE = "https://sports.core.api.espn.com/v2/sports/golf/";

  // ---- one TGL match from ESPN: the team score, the triples (holes 1 to 9), the singles (10 to 15), overtime if there was one ----
  // ESPN lists the match, then each part of it, as "competitions": type 1 the match, 2 the triples, 3 each singles pairing,
  // anything later is overtime. A hole has a value only once it has been played, so holes played is counted, never guessed.
  function evTgl(e, day) {
    var cs = e.competitions || [], c = cs[0] || {}, st = c.status || e.status || {}, kind = evKind(st);
    if ((c.competitors || []).length !== 2 || evDay(e.date) !== day || /CANCEL|POSTPONE/.test((st.type || {}).name || "")) return null;
    // ESPN names a match "visitors vs. hosts" and lists the hosts first; Slate puts the visitors on top, as for every US sport
    var sides = c.competitors.slice().sort(function (a, b) { return (a.homeAway === "home" ? 1 : 0) - (b.homeAway === "home" ? 1 : 0); }).map(function (x) {
      var t = x.team || {};
      return { id: String(t.id || x.id || ""), name: t.displayName || "", short: t.shortDisplayName || t.displayName || "", abbr: t.abbreviation || "", color: "#" + (t.color || ""), alt: "#" + (t.alternateColor || ""),
        logo: t.logo || "", score: x.score == null ? "" : String(x.score), win: !!x.winner, rec: (((x.records || [])[0]) || {}).summary || "", men: [], tri: 0, holes: {} };
    });
    var singles = [], vs = {}, ot = false;
    cs.slice(1).forEach(function (p) {
      var ty = String((p.type || {}).id || ""), pair = [];
      if (ty !== "2" && ty !== "3") { ot = true; return; }
      (p.competitors || []).forEach(function (x) {
        var s = sides.filter(function (z) { return z.id === String((x.team || {}).id || x.id); })[0]; if (!s) return;
        ((((x.linescores || [])[0]) || {}).linescores || []).forEach(function (h) { if (h.displayValue != null) s.holes[h.period] = h.displayValue; });
        if (ty === "2") s.tri = Number(x.score) || 0;
        else { var nm = (x.athlete || {}).displayName || ""; if (nm) s.men.push(nm); (((((x.linescores || [])[0]) || {}).linescores) || []).forEach(function (h) { (vs[h.period] = vs[h.period] || [])[sides.indexOf(s)] = nm; }); pair[sides.indexOf(s)] = { name: nm, score: String(x.score == null ? "" : x.score) }; }
      });
      if (pair[0] && pair[1] && pair[0].name && pair[1].name) singles.push(pair);
    });
    var thru = 0; for (var h = 1; h <= 15; h++) if (sides[0].holes[h] != null && sides[1].holes[h] != null) thru++;
    return { id: "ev-tgl-" + e.id, sport: "tgl", match: true, tour: "TGL", name: e.name || "", kind: kind, detail: "", start: e.date, startsToday: true, nets: evNets(c), link: "",
      rows: [], sides: sides, singles: singles, vs: vs, ot: ot, thru: thru, post: (e.season || {}).type === 3, find: sides.map(function (s) { return s.name + " " + s.men.join(" "); }).join(" ") };
  }
  function tglLast(n) { var p = String(n).split(" "); return p.length > 2 && !/^(de|van|von)$/i.test(p[p.length - 2]) ? p[p.length - 1] : p.slice(1).join(" ") || n; }
  // its lines, in the same shape as every game's (DJ, Dec 27: "should show as a one liner like the football one"): who's playing for
  // each team, in its color; above them in italics the last hole's result and the next singles pairing, or once it's over where
  // the points came from (ESPN's numbers only)
  function tglLine(x, scored) {
    if (x.m) return dartsLine(x, scored);
    var a = x.sides[0], b = x.sides[1], men = a.men.length && b.men.length ? [a, b].map(function (s) { return [s, s.men.map(tglLast).join(", ")]; }) : [], top = function (t) { return (t ? [[null, t]] : []).concat(men); };
    if (x.kind === "upcoming" || !scored) return men;
    if (x.kind === "live") {
      var n = x.thru, p = Number(a.holes[n]) || 0, q = Number(b.holes[n]) || 0, w = p > q ? a : b, v = Math.abs(p - q), up = x.vs[n + 1] || [];
      var now = n && !x.ot ? (v ? w.short + " won hole " + n + (v > 1 ? " for " + v + " points" : "") : "Hole " + n + " tied") : "";
      if (now && up[0] && up[1]) now += " · Next: " + tglLast(up[0]) + " vs " + tglLast(up[1]);
      return top(now);
    }
    if (!x.thru) return men;
    var part = function (nm, p, q) { return p === q ? nm + " tied " + p + "-" + q : (p > q ? a : b).short + " won the " + nm.toLowerCase() + " " + Math.max(p, q) + "-" + Math.min(p, q); };
    var sg = [0, 1].map(function (i) { return x.singles.reduce(function (n, p) { return n + (Number(p[i].score) || 0); }, 0); });
    var out = part("Triples", a.tri, b.tri);
    if (x.singles.length) out += " · " + part("Singles", sg[0], sg[1]);
    return top(out.replace(/^(.+?) won (.*) · \1 won /, "$1 won $2 and "));
  }
  function tglBadge(s) {
    if (s.flags && s.flags.length) { var fl = el("span", "badge dt-fl" + (s.flags.length > 1 ? " two" : "")); s.flags.slice(0, 2).forEach(function (c) { fl.appendChild(flagPic(c)); }); return fl; }   // a darts side not decided yet
    var b = badgeFor(s.abbr, "custom", s.color, s.alt);
    if (/^https:\/\/a\.espncdn\.com\//.test(s.logo)) {
      var u = s.logo.replace("https://a.espncdn.com/", "https://a.espncdn.com/combiner/i?img=/") + "&w=96&h=96", im = picTake(u);
      if (im) { im.onload = im.onerror = null; im.className = "badge-logo"; b.classList.add("lg"); b.appendChild(im); if (s.face) dartsPic(b, s.face, s.color); return b; }
      im = picNew(u); im.className = "badge-logo";
      im.addEventListener("load", function () { b.classList.add("lg"); }); im.addEventListener("error", function () { im.remove(); });
      im.src = picSrc(u); b.appendChild(im);
    }
    if (s.face) dartsPic(b, s.face, s.color);
    return b;
  }
  // a TGL match drawn as a game card (the same parts as gameRow, so every design and the two-column view size it like a game)
  function tglCard(x, mode) {
    var day = state.date, open = state.openId === x.id, scored = state.showScores && x.kind !== "upcoming" && !(x.m && !x.m.sc), redraw = function () { keepScroll(mode === "games" ? renderGames : mode === "explore" ? renderNews : renderLineup); };
    var row = el("div", "g panel ev-tgl" + (mode === "games" ? " gpick" : "") + (x.kind === "over" && day >= todayInHome() ? " over" : ""));
    var main = el("div", "g-main"); main.setAttribute("role", "button"); main.tabIndex = 0; main.setAttribute("aria-expanded", open ? "true" : "false");
    main.setAttribute("aria-label", x.sides[0].name + " versus " + x.sides[1].name + ", " + EV_SPORTS[x.sport].name + ", " + timeText(x.start) + ". " + (open ? "Hide" : "Show") + " the match");
    if (mode !== "games" || x.post || x.m) { var lg = el("span", "g-lg"); lg.appendChild(svgIcon(x.m ? RL_DARTS : RL_GOLF, false)); lg.appendChild(el("span", "lgn", EV_SPORTS[x.sport].name)); if (x.m) lg.appendChild(el("span", "lgt", "Darts")); if (x.m || x.post) lg.appendChild(el("span", "nt", x.m ? DARTS_RD[x.m.rd][0] : "Playoffs")); main.appendChild(lg); }
    x.sides.forEach(function (s, i) {
      var o = x.sides[1 - i], tm = el("span", "tm" + (x.kind === "over" && scored && Number(s.score) < Number(o.score) ? " lose" : ""));
      tm.appendChild(tglBadge(s));
      var w = el("span", "nmw"); if (s.seed) w.appendChild(el("span", "rk", String(s.seed))); w.appendChild(el("span", "nm", s.short)); if (x.m) w.lastChild.dataset.short = dartsLast(s.name).replace(" or ", "/").replace("Winner of s", "S"); if (s.rec) w.appendChild(el("span", "rec", s.rec)); if (x.m && evIsFav("darts", s.id)) { var fs = icon("star"); fs.setAttribute("class", "ev-fs"); fs.setAttribute("aria-label", "Your player"); w.appendChild(fs); } tm.appendChild(w);
      tm.appendChild(scored ? el("span", "sc", s.score) : el("span")); main.appendChild(tm);
    });
    row.appendChild(main);
    var side = el("span", "g-side"), ms = new Date(x.start).getTime() - Date.now(), u = until(ms);
    if (x.kind === "live") side.appendChild(el("span", "s-live", x.ot ? "Overtime" : x.thru ? "Thru " + x.thru : "Live"));
    else if (x.kind === "over") side.appendChild(el("span", "s-final", x.ot ? "Final/OT" : "Final"));
    else side.appendChild(el("span", mode === "games" ? "s-time" : "s-cd", mode === "games" || ms <= 0 || u.h >= 24 ? timeText(x.start) : "in " + (u.h ? u.h + "h " : "") + u.m + "m"));
    x.nets.slice(0, 1).forEach(function (n) { var a = watchLink(n, "net", NET_SHORT[n] || n) || el("span", "net", NET_SHORT[n] || n); a.addEventListener("click", function (e) { e.stopPropagation(); }); side.appendChild(a); });
    row.appendChild(side); sideMid(row);
    if (mode === "games") row.appendChild(evAddBtn(x));
    var ln = tglLine(x, scored), pr = { away: x.sides[0].name, home: x.sides[1].name, awayColor: x.sides[0].color, homeColor: x.sides[1].color, awayAlt: x.sides[0].alt, homeAlt: x.sides[1].alt };
    if (x.m && x.kind === "live" && dartsUp(x.m)) ln = [[null, dartsUp(x.m), "", "dt-up"]].concat(ln);
    if (ln.length) { var hl = el("p", "hl hl-rows"); ln.forEach(function (t) {
      var r = el("span", "hl-row" + (t[0] ? "" : " hl-mu") + (t[3] ? " " + t[3] : "")); if (t[0]) { r.appendChild(el("b", "hl-tm", (x.m ? t[2] || dartsLast(t[0].name) : t[0].abbr) + ": ")); r.dataset.side = t[0] === x.sides[0] ? "away" : "home"; }
      r.appendChild(document.createTextNode(t[1])); hl.appendChild(r); }); hlTeamInkRows(pr, hl); hlDots(hl); row.appendChild(hl); }
    teamStripe(row, pr, ["away", "home"]);
    if (open) row.appendChild(tglTray(x, mode, scored));
    var flip = function (e) { if (e.target.closest && e.target.closest(".net, .tray")) return; state.openId = open ? null : x.id; redraw(); };
    if (x.m) lpArm(row, main, function () { dartsOpen(x); });   // 4.47.0 (DJ: "Allow holding down on that card on slate as well")
    main.addEventListener("click", flip);
    main.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(e); } });
    row.addEventListener("click", function (e) { var t = e.target; if (main.contains(t) || (t.closest && t.closest(".tray, .net, .add, a, button"))) return; flip(e); });
    return row;
  }
  // its quick look: points hole by hole, the singles pairings, then Standings (and Remove on the slate)
  function tglTray(x, mode, scored) {
    var tray = el("div", "tray ev-tray");
    if (x.m) dartsBody(tray, x, scored);
    if (scored && x.thru) {
      [[1, 9, "Triples, holes 1 to 9"], [10, 15, "Singles, holes 10 to 15"]].forEach(function (r) {
        if (r[0] > 1 && x.thru < 10) return;
        tray.appendChild(el("div", "ev-of", r[2]));
        var t = el("div", "tgl-h"), n = r[1] - r[0] + 1; t.style.setProperty("--n", String(n)); t.setAttribute("role", "table");
        var line = function (first, get, cls) { var l = el("div", "tgl-r" + (cls || "")); l.setAttribute("role", "row"); l.appendChild(el("b", null, first)); for (var h = r[0]; h <= r[1]; h++) { var v = get(h); l.appendChild(el("span", Number(v) > 0 && !cls ? "on" : null, v == null ? "" : String(v))); } t.appendChild(l); };
        line("Hole", function (h) { return h; }, " hd");
        x.sides.forEach(function (s) { line(s.abbr, function (h) { return s.holes[h]; }); });
        tray.appendChild(t);
      });
    }
    if (x.m) { /* no pairings in darts */ } else if (x.singles.length) {
      tray.appendChild(el("div", "ev-of", "Singles pairings"));
      x.singles.forEach(function (p) {
        var l = el("div", "tgl-p"), on = scored && x.thru > 9;
        l.appendChild(el("span", null, p[0].name)); l.appendChild(el("b", null, on ? p[0].score + "-" + p[1].score : "vs")); l.appendChild(el("span", null, p[1].name)); tray.appendChild(l);
      });
    } else tray.appendChild(el("p", "ev-none", "ESPN hasn't listed the lineups yet."));
    var acts = el("div", "tray-acts qa-row"); if (GLF[x.sport]) acts.appendChild(glfLink(x.sport)); acts.appendChild(el("span", "qa-sp"));
    if (x.m) x.sides.forEach(function (s) {   // 4.42.0: the two players' stars, as a game has its teams'
      if (!s.logo) return; var f = evIsFav("darts", s.id), b = el("button", "qa-cap qa-fav" + (f ? " on" : "")); b.type = "button"; b.appendChild(starIcon(f)); b.appendChild(document.createTextNode(dartsLast(s.name)));
      b.setAttribute("aria-pressed", f ? "true" : "false"); b.setAttribute("aria-label", (f ? "Remove " : "Add ") + s.name + (f ? " from" : " to") + " your players");
      b.addEventListener("click", function (e) { e.stopPropagation(); dartsStar(s.id); render(); }); acts.appendChild(b);
    });
    if (mode === "lineup") {
      var rm = el("button", "rm qa-x"); rm.type = "button"; rm.appendChild(icon("x")); rm.setAttribute("aria-label", "Remove " + x.name + " from the slate"); rm.title = "Remove from slate";
      rm.addEventListener("click", function (e) { e.stopPropagation(); state.openId = null; evRemove(x); }); acts.appendChild(rm);
    }
    tray.appendChild(acts);
    return tray;
  }
  // the way from a golf card to its league's page under Standings
  function glfLink(k) {
    var b = el("button", "qa-cap", GLF[k].views.length > 1 ? "Standings" : "Schedule"); b.type = "button"; b.setAttribute("aria-label", EV_SPORTS[k].name + " " + b.textContent.toLowerCase());
    b.addEventListener("click", function (e) { e.stopPropagation(); openStandings(k); }); return b;
  }

  // ---- each golf league on the Standings page ----
  var GLFC = {}, GLF_V = {};
  // read once, kept half an hour (TGL 5 minutes); a failed read is tried again after a minute, only when the page is drawn
  function glfGet(key, lg, ttl, load) {
    var c = GLFC[key]; if (c && (c.busy || Date.now() - c.at < (c.failed ? 60000 : ttl))) return c;
    c = GLFC[key] = { at: Date.now(), busy: true, data: c ? c.data : null };
    load().then(function (d) { return d; }, function () { return null; }).then(function (d) { c.busy = false; c.at = Date.now(); if (d) c.data = d; c.failed = !d; if (sdgShowing() && SDG.lg === lg) sdgRedraw(); });
    return c;
  }
  // the PGA Tour's season table (FedExCup points or money): ESPN's player stats, the top 50. Early in a new season, before
  // anyone has played, it's empty, so last season's final table shows and says so
  function glfPga(money) {
    var u = "https://site.web.api.espn.com/apis/common/v3/sports/golf/pga/statistics/byathlete?seasontype=2&limit=50&sort=general." + (money ? "officialAmount" : "cupPoints") + ":desc";
    var read = function (d) {
      var ix = {}; (((d || {}).categories || []).filter(function (c) { return c.name === "general"; })[0] || { names: [] }).names.forEach(function (n, i) { ix[n] = i; });
      return ((d || {}).athletes || []).map(function (a) {
        var t = (((a.categories || []).filter(function (c) { return c.name === "general"; })[0]) || {}).totals || [], at = a.athlete || {};
        return { id: String(at.id || ""), name: at.displayName || "", flag: evFlag(at), wins: t[ix.wins], tops: t[ix.topTenFinishes], val: t[ix[money ? "amount" : "cupPoints"]] };
      }).filter(function (r) { return r.name && glfNum(r.val) > 0; });
    };
    return rkFetch(u).then(function (d) {
      if (!d) return null;
      var y = ((d.requestedSeason || d.currentSeason) || {}).year, rows = read(d);
      if (rows.length) return { year: y, rows: rows };
      return rkFetch(u + "&season=" + (y - 1)).then(function (o) { var r = read(o); return r.length ? { year: y - 1, rows: r } : null; });
    });
  }
  function glfNum(v) { return parseFloat(String(v == null ? "" : v).replace(/[$,]/g, "")) || 0; }
  // the LPGA's and the Champions tour's money list: ESPN's season leaders give ids only, so names come from the tour's
  // latest leaderboard, then one small read each for anyone missing (kept on this phone, so it happens once)
  var GLF_NM = "slate-golfers";
  function glfMoney(slug) {
    var nm = {}; try { nm = JSON.parse(localStorage.getItem(GLF_NM) || "{}") || {}; } catch (e) {}
    var y0 = Number(todayInHome().slice(0, 4)), lead = function (y) { return rkFetch(GLF_CORE + "leagues/" + slug + "/seasons/" + y + "/types/2/leaders?limit=150"); };
    var ok = function (d) { return glfCat(d, "officialAmount").list.length; };
    return Promise.all([lead(y0).then(function (d) { return ok(d) ? [y0, d] : lead(y0 - 1).then(function (o) { return ok(o) ? [y0 - 1, o] : null; }); }), rkFetch(GLF_SB + slug + "/scoreboard")]).then(function (rs) {
      if (!rs[0]) return null;
      ((rs[1] || {}).events || []).forEach(function (e) { ((((e.competitions || [])[0]) || {}).competitors || []).forEach(function (x) { if (x.athlete && x.athlete.displayName) nm[x.id] = [x.athlete.displayName, evFlag(x.athlete).src]; }); });
      var d = rs[0][1], w = glfCat(d, "wins"), t = glfCat(d, "topTenFinishes"), top = glfCat(d, "officialAmount").list.slice(0, 25);
      return Promise.all(top.filter(function (r) { return !nm[r[0]]; }).map(function (r) {
        return rkFetch(GLF_CORE + "athletes/" + r[0]).then(function (a) { if (a && a.displayName) nm[r[0]] = [a.displayName, evFlag(a).src]; });
      })).then(function () {
        var keep = {}; top.forEach(function (r) { if (nm[r[0]]) keep[r[0]] = nm[r[0]]; });
        try { localStorage.setItem(GLF_NM, JSON.stringify(Object.assign(JSON.parse(localStorage.getItem(GLF_NM) || "{}") || {}, keep))); } catch (e) {}
        return { year: rs[0][0], rows: top.map(function (r) { var n = nm[r[0]] || ["Name not available", ""]; return { id: r[0], name: n[0], flag: { src: n[1], alt: "" }, wins: w.of(r[0]), tops: t.of(r[0]), val: r[1] }; }) };
      });
    });
  }
  // one of ESPN's leader lists as [id, value]; of(id) = a player's number. A list that runs down to 0 leaves nobody out, so a
  // player missing from it has 0; otherwise it isn't known and shows as a dash
  function glfCat(d, name) {
    var c = (((d || {}).categories || []).filter(function (x) { return x.name === name; })[0] || {}).leaders || [];
    var list = c.map(function (x) { return [(/athletes\/(\d+)/.exec((x.athlete || {}).$ref || "") || [])[1] || "", x.displayValue]; }).filter(function (r) { return r[0]; });
    var by = {}; list.forEach(function (r) { by[r[0]] = r[1]; }); var zero = list.length && list[list.length - 1][1] === "0";
    return { list: list, of: function (id) { return id in by ? by[id] : zero ? "0" : "–"; } };
  }
  // a tour's season schedule: ESPN's calendar for this season, and for next season once it's November
  function glfSched(slug) {
    var t = todayInHome(), y = Number(t.slice(0, 4)), at = [t.replace(/-/g, "")]; if (Number(t.slice(5, 7)) > 10) at.push(y + 1 + "0115");
    return Promise.all(at.map(function (d) { return rkFetch(GLF_SB + slug + "/scoreboard?dates=" + d); })).then(function (rs) {
      if (!rs.some(Boolean)) return null;
      var seen = {}, out = [];
      rs.forEach(function (d) { ((((d || {}).leagues || [])[0] || {}).calendar || []).forEach(function (c) { if (!c.id || seen[c.id]) return; seen[c.id] = 1; out.push({ name: c.label || "", a: String(c.startDate).slice(0, 10), b: String(c.endDate || c.startDate).slice(0, 10) }); }); });
      return out.sort(function (p, q) { return p.a < q.a ? -1 : p.a > q.a ? 1 : 0; });
    });
  }
  // TGL: the table (ESPN's standings; last season's final one until a new season has results) and the season's matches
  function glfTgl() {
    return rkFetch("https://site.api.espn.com/apis/v2/sports/golf/tgl/standings").then(function (d) {
      var s = (d || {}).standings; if (!s || !(s.entries || []).length) return null;
      return { now: Number((d.season || {}).year), nowName: (d.season || {}).displayName || "", starts: (d.season || {}).startDate || "", year: Number(s.season), name: s.seasonDisplayName || "", rows: s.entries.map(function (e) {
        var st = {}; (e.stats || []).forEach(function (x) { st[x.name] = x.displayValue; }); var t = e.team || {};
        return { name: t.displayName || "", abbr: t.abbreviation || "", color: "#" + (t.color || ""), alt: "#" + (t.alternateColor || ""), logo: ((t.logos || [])[0] || {}).href || "", st: st };
      }) };
    });
  }
  function glfTglGames() {
    var t = todayInHome(), y = Number(t.slice(0, 4)) - (Number(t.slice(5, 7)) < 9 ? 1 : 0);
    return rkFetch(GLF_SB + "tgl/scoreboard?limit=100&dates=" + y + "1201-" + (y + 1) + "0430").then(function (d) {
      return d ? (d.events || []).map(function (e) { try { return evTgl(e, evDay(e.date)); } catch (x) { return null; } }).filter(Boolean) : null;
    });
  }

  function glfRender(body, lg) {
    var G = GLF[lg], v = GLF_V[lg]; if (!G.views.some(function (o) { return o[0] === v; })) v = G.views[0][0];
    body.appendChild(el("h2", "std-h", EV_SPORTS[lg].name));
    if (G.views.length > 1) {
      var sg = el("div", "seg segw" + G.views.length);
      G.views.forEach(function (o) { var b = el("button", null, o[1]); b.type = "button"; b.setAttribute("aria-pressed", o[0] === v ? "true" : "false"); b.addEventListener("click", function () { GLF_V[lg] = o[0]; sdgRedraw(); }); sg.appendChild(b); });
      body.appendChild(sg);
    }
    var half = 1800000, c = v === "table" ? glfGet("tgl", lg, 300000, glfTgl) : v !== "sched" ? glfGet(lg + v, lg, half, function () { return lg === "golf" ? glfPga(v === "money") : glfMoney(G.slug); })
      : lg === "tgl" ? glfGet("tglg", lg, 300000, glfTglGames) : glfGet(lg + "s", lg, half, function () { return glfSched(G.slug); });
    if (!c.data) { body.appendChild(el("p", "notice", c.failed ? "This didn't load. Check the connection and open Standings again." : "Loading…")); return; }
    if (v === "table") glfTable(body, c.data); else if (v === "sched") { if (lg === "tgl") glfMatches(body, c.data); else glfDates(body, lg, c.data); } else glfPlayers(body, lg, v, c.data);
  }
  function glfRow(cls, cells) { var r = el("div", "glf-r " + cls); cells.forEach(function (x) { r.appendChild(typeof x === "string" ? el("span", null, x) : x); }); return r; }
  function glfPlayers(body, lg, v, d) {
    body.appendChild(el("p", "std-sub", d.year + " season" + (v === "cup" ? ", FedExCup points" : ", prize money")));
    var box = el("div", "sdg-grp"), w = v === "cup" ? " glf-pts" : " glf-usd", rk = 0, last = null;
    box.appendChild(glfRow("hd" + w, ["", "", "Wins", "Top 10", v === "cup" ? "Points" : "Money"]));
    d.rows.forEach(function (r, i) {
      if (r.val !== last) { rk = i + 1; last = r.val; }
      var nm = el("span", "ev-nm"); if (r.flag.src) { var im = el("img", "ev-flag"); im.src = r.flag.src; im.alt = r.flag.alt; im.loading = "lazy"; nm.appendChild(im); }
      nm.appendChild(el("span", "ev-pn", r.name)); if (evIsFav(lg, r.id)) { var fs = icon("star"); fs.setAttribute("class", "ev-fs"); fs.setAttribute("aria-label", "Your golfer"); nm.appendChild(fs); }
      box.appendChild(glfRow((evIsFav(lg, r.id) ? "on" : "") + w, [el("b", null, String(rk)), nm, r.wins || "–", r.tops || "–", el("b", null, r.val || "–")]));
    });
    body.appendChild(box);
    body.appendChild(el("p", "sdg-src", "The top " + d.rows.length + ", from ESPN." + (lg === "wgolf" ? " ESPN doesn't have the Race to the CME Globe points." : lg === "champ" ? " ESPN doesn't have Charles Schwab Cup points." : "")));
  }
  function glfTable(body, d) {
    var old = d.year < d.now;
    body.appendChild(el("p", "std-sub", old ? d.name + " final standings. " + d.nowName + (new Date(d.starts) > new Date() ? " starts " + fmtDate(evDay(d.starts), { month: "short", day: "numeric" }) : " standings show here after ESPN posts the first results") + "." : d.name + " season"));
    var box = el("div", "sdg-grp"), n = function (r, k) { return Number(r.st[k]) || 0; }, cl = false;
    box.appendChild(glfRow("hd glf-tgl", ["", "", "", "W", "L", "OTL", "Holes", "Pts"]));
    d.rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return n(b[0], "points") - n(a[0], "points") || a[1] - b[1]; }).forEach(function (z, i) {
      var r = z[0], x = !!r.st.clincher; cl = cl || x;
      box.appendChild(glfRow("glf-tgl", [el("b", null, String(i + 1)), tglBadge(r), el("span", "ev-pn", r.name.replace(/ (Golf Club|GC|Golf)$/, "") + (x ? " (" + r.st.clincher + ")" : "")), r.st.wins || "0", r.st.losses || "0", r.st.OTLosses || "0", r.st.holeWins || "0", el("b", null, r.st.points || "0")]));
    });
    body.appendChild(box);
    body.appendChild(el("p", "sdg-src", "Standings from ESPN. Holes = holes won. OTL = overtime losses." + (cl ? " (x) = made the playoffs." : "")));
  }
  function glfSpan(e) {
    var o = { month: "short", day: "numeric" };
    return fmtDate(e.a, o) + (e.b === e.a ? "" : " – " + (e.a.slice(5, 7) === e.b.slice(5, 7) ? String(Number(e.b.slice(8))) : fmtDate(e.b, o)));
  }
  // what's on or coming, then the played ones behind one button (newest first)
  function glfDates(body, lg, list) {
    var t = todayInHome(), next = list.filter(function (e) { return e.b >= t; }), done = list.filter(function (e) { return e.b < t; }).reverse(), big = lg === "champ" ? GOLF_SR : GOLF_BIG;
    var rows = function (l) { var box = el("div", "sdg-grp"); l.forEach(function (e) { var on = e.a <= t && t <= e.b, r = glfRow("glf-d" + (on ? " on" : ""), [glfSpan(e), el("span", "ev-pn", e.name)]); r.appendChild(on ? el("span", "ev-on", "This week") : (lg === "golf" || lg === "wgolf" || lg === "champ") && big.test(e.name) ? el("span", null, "Big event") : el("span")); box.appendChild(r); }); return box; };
    body.appendChild(el("p", "std-sub", next.length ? next.length + (next.length === 1 ? " event" : " events") + " to come" : "ESPN doesn't list any coming events yet."));
    if (next.length) body.appendChild(rows(next));
    if (done.length) {
      var open = GLF_V[lg + "+"], b = el("button", "ev-more", open ? "Hide played events" : "Show " + done.length + " played"); b.type = "button"; b.setAttribute("aria-expanded", open ? "true" : "false");
      b.addEventListener("click", function () { GLF_V[lg + "+"] = !open; sdgRedraw(); }); body.appendChild(b);
      if (open) body.appendChild(rows(done));
    }
    body.appendChild(el("p", "sdg-src", "Schedule from ESPN." + (GLF[lg].views.length > 1 ? "" : " ESPN has no season standings for this tour.")));
  }
  function glfMatches(body, list) {
    if (!list.length) { body.appendChild(el("p", "notice", "ESPN doesn't list any TGL matches yet.")); return; }
    var box = el("div", "sdg-grp");
    list.sort(function (a, b) { return new Date(a.start) - new Date(b.start); }).forEach(function (x) {
      var a = x.sides[0], b = x.sides[1], sc = state.showScores && x.kind !== "upcoming", d = evDay(x.start), nm = function (s) { return s.short + (sc ? " " + s.score : ""); };
      box.appendChild(glfRow("glf-m", [fmtDate(d, { weekday: "short", month: "short", day: "numeric" }), el("span", "ev-pn", nm(a) + (sc ? ", " : " vs ") + nm(b)), x.kind === "live" ? el("span", "ev-lv", "Live") : x.kind === "over" ? "Final" : timeText(x.start) + (x.nets[0] ? " · " + (NET_SHORT[x.nets[0]] || x.nets[0]) : "")]));
    });
    body.appendChild(box);
    body.appendChild(el("p", "sdg-src", "Matches from ESPN, in your time."));
  }
