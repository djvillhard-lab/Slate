// The Player rankings page (the "best" view). No menu or link opened it any more; Box Office took its place.
// Moved out of the app on Dec 29, 2026 (Web 4.0.8) to make room for new features. Nothing here is loaded by the page.
// The app as it was just before: git show e241762:src/app/<file>. 
// Box Office still uses the rest of 120-box-office.js (rkPollL, rkSub, rkData, rkGameRows). To bring the page back, also restore the
// "best" lines in 070, 240, 250, 280 and 288 and <section id="view-best"> in body.html from that commit.
// 120-box-office.js
  var BEST_ORDER = ["nba", "nhl", "nfl", "ncaam", "ncaaw", "ncaaf", "mlb", "wnba"];
// 120-box-office.js
  // self-hosted page only: rebuild the chosen day's rankings straight from ESPN (finished games come from the saved list when it has them)
  function rkPoll(force) {
    if (!window.SLATE_SELF || state.view !== "best" || document.hidden) return;
    var lg = state.bestLeague;
    if (lg === "fav") return rkFavPoll(force);
    if (lg === "all") { rkLeagues(rk.date).forEach(function (k) { rkPollL(k, force); }); return; }
    rkPollL(lg, force);
  }
// 120-box-office.js
  // how DJ's starred players did: only the games their teams played, every player line (not just the top 25)
  function rkFavPoll(force, dayX) {
    var day = dayX || rk.date, favs = state.players || []; if (!day || !favs.length) return;
    var cur = rk.fav[day];
    if (rk.busyK["fav|" + day]) return;
    if (!force && cur && (cur.final || Date.now() - cur.at < 55000)) return;
    rk.busyK["fav|" + day] = true;
    var lgs = {}; favs.forEach(function (p) { if (RK_PATH[p.lg]) (lgs[p.lg] = lgs[p.lg] || []).push(p); });
    var rows = [], status = {}, nexts = {}, anyLive = false;
    Promise.all(Object.keys(lgs).map(function (lg) {
      return Promise.all([rkFetch(rkUrl(lg, "scoreboard", "dates=" + rkEtDay(day, 0))), rkFetch(rkUrl(lg, "scoreboard", "dates=" + rkEtDay(day, 1))),
        rkFetch(rkUrl(lg, "scoreboard", "limit=500&dates=" + rkEtDay(day, 1) + "-" + rkEtDay(day, 21)))]).then(function (sbs) {
        var evs = [], ahead = sbs.pop();
        // the next game for each player after this day, so a night off still says when they play next
        lgs[lg].forEach(function (p) {
          var best = null;
          ((ahead && ahead.events) || []).forEach(function (e) {
            if (rkCentral(new Date(e.date).getTime()) <= day) return;
            var cs = ((e.competitions || [])[0] || {}).competitors || [], me = null, op = null;
            cs.forEach(function (c) { var t = c.team || {}; if (t.displayName === p.teamName || t.abbreviation === p.team) me = c; else op = c; });
            if (!me || (best && Date.parse(best.start) <= Date.parse(e.date))) return;
            best = { start: e.date, home: me.homeAway === "home", opp: op ? (op.team || {}).abbreviation || (op.team || {}).shortDisplayName || "" : "" };
          });
          if (best) nexts[p.lg + "|" + p.id] = best;
        });
        sbs.forEach(function (j) { ((j && j.events) || []).forEach(function (e) { if (rkCentral(new Date(e.date).getTime()) !== day) return; var names = ((e.competitions || [])[0] || {}).competitors || [];
          var mine = lgs[lg].filter(function (p) { return names.some(function (c) { var t = c.team || {}; return t.displayName === p.teamName || t.abbreviation === p.team; }); });
          if (mine.length && !evs.some(function (x) { return x.e.id === e.id; })) evs.push({ e: e, mine: mine }); }); });
        return Promise.all(evs.map(function (x) {
          var st = ((x.e.status || {}).type || {}).state; x.mine.forEach(function (p) { status[p.lg + "|" + p.id] = { state: st, start: x.e.date }; });
          if (st === "in") anyLive = true;
          if (st !== "in" && st !== "post") return null;
          var cached = st === "post" && rk.sum[lg + x.e.id];
          return (cached ? Promise.resolve(cached) : rkFetch(rkUrl(lg, "summary", "event=" + x.e.id)).then(function (s) { if (s && st === "post") rk.sum[lg + x.e.id] = s; return s; })).then(function (s) {
            if (!s) return; var ids = {}; x.mine.forEach(function (p) { ids[String(p.id)] = 1; });
            rkGameRows(lg, x.e, s).forEach(function (r) { if (ids[String(r.id)]) { r.lg = lg; rows.push(r); } });
          });
        }));
      });
    })).then(function () {
      rows.sort(function (a, b) { return b.score - a.score; });
      rk.fav[day] = { rows: rows, status: status, next: nexts, at: Date.now(), final: !anyLive && day < todayInHome() };
      rk.busyK["fav|" + day] = false; if (state.view === "moments") keepScroll(renderMoments);
    }, function () { rk.busyK["fav|" + day] = false; });
  }
// 120-box-office.js
  function rkDefaultDate() {
    var today = todayInHome(), now = Date.now();
    // "started" means a real score exists (live or final) in a league Box Office ranks, not just a start time that passed
    var started = state.date === today && games().some(function (g) { var sc = scoreRaw(g.id), t = new Date(g.start).getTime(); return RK_KIND[g.league] && t <= now && sc && (sc.state === "in" || sc.state === "post") && !/postpon|cancel|suspend/i.test(sc.detail || ""); });
    return started ? today : shiftDate(today, -1);
  }
// 120-box-office.js
  function rkSetDate(iso) {
    var today = todayInHome();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    if (iso > today) iso = today;
    rk.date = iso; rk.picked = true; rkSub(); keepScroll(renderBest); rkPoll(true);
  }
// 120-box-office.js
  // a ranked performance, drawn like the Real app: face with team mark, big numbers with small units, where and when
  function rkStats(line) {
    var w = el("div", "rk-stats"), extra = [], n = 0;
    String(line || "").split(" · ").forEach(function (tok, i) {
      var m = /^([+\-]?\.?\d[\d.,:\/-]*)\s*(.*)$/.exec(tok.trim());
      if (m && n < 5) {
        // the first three numbers make line one; in a narrow pane or at large text the rest drop to a quieter second line
        // on every row alike, so rows no longer break wherever they run out of room (3.51.0)
        if (n === 3) w.appendChild(el("span", "rk-br"));
        var c = el("span", "rk-st" + (n >= 3 ? " rk-st2" : "")); c.appendChild(el("b", null, m[1])); if (m[2]) c.appendChild(el("i", null, m[2].toLowerCase())); w.appendChild(c); n++;
      }
      else extra.push(tok);
    });
    if (extra.length) w.appendChild(el("span", "rk-more", extra.join(" · ")));
    return w;
  }
// 120-box-office.js
  function fpWhen(iso, day) {
    var d = rkCentral(Date.parse(iso)), t = timeText(iso);
    if (d === day) return t;
    if (d === shiftDate(day, 1)) return "Tomorrow " + t;
    var f = new Intl.DateTimeFormat("en-US", { timeZone: HOME_TZ, weekday: "short", month: "short", day: "numeric" }).format(new Date(iso));
    return f + " · " + t;
  }
// 120-box-office.js
  // a starred player without a line tonight: small face, name, and when they play next
  function favIdleRow(p, fd, day) {
    var k = p.lg + "|" + p.id, st = fd.status[k], nx = (fd.next || {})[k];
    var row = el("div", "fp-row"), face = el("span", "fp-face"), tc = typeof teamByName === "function" ? teamByName(p.teamName) : null;
    face.style.background = (tc && tc.c1) || "#2a3442";
    var ini = String(p.name || "").split(" "); face.appendChild(el("i", null, ((ini[0] || "")[0] || "") + ((ini[ini.length - 1] || "")[0] || "")));
    var dir = BX_HEAD[p.lg];
    if (dir) { var im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.src = "https://a.espncdn.com/combiner/i?img=/i/headshots/" + dir + "/players/full/" + p.id + ".png&w=96&h=70"; im.onerror = function () { im.remove(); }; face.appendChild(im); }
    row.appendChild(face);
    var mid = el("div", "fp-mid"), nm = el("div", "fp-nm");
    nm.appendChild(el("b", null, p.name)); nm.appendChild(el("span", null, p.team || (LEAGUES[p.lg] || {}).tag || ""));
    mid.appendChild(nm);
    var when;
    if (st && st.state === "pre") when = "Tonight " + timeText(st.start);
    else if (st) when = "Sat out" + (nx ? " · next " + fpWhen(nx.start, day) + " " + (nx.home ? "vs " : "@ ") + nx.opp : "");
    else if (nx) when = "Next: " + fpWhen(nx.start, day) + " " + (nx.home ? "vs " : "@ ") + nx.opp;
    else when = "No game in the next 3 weeks";
    mid.appendChild(el("div", "fp-next", when));
    row.appendChild(mid);
    row.appendChild(playerStar(p));
    return row;
  }
// 120-box-office.js
  function footPos(r, lg) {
    if (r.pos) return r.pos;
    if (r.id && FPOS[r.id]) return FPOS[r.id];
    if (r.tid && r.id && !FPOS_ASK[lg + r.tid] && RK_PATH[lg]) {
      FPOS_ASK[lg + r.tid] = 1;
      rkFetch(rkUrl(lg, "teams/" + r.tid + "/roster", "")).then(function (j) {
        ((j && j.athletes) || []).forEach(function (grp) { (grp.items || []).forEach(function (a) { var p = (a.position || {}).abbreviation; if (a.id && p) FPOS[a.id] = p; }); });
        try { localStorage.setItem("slate-fpos", JSON.stringify(FPOS)); } catch (e) {}
        if (state.view === "moments") keepScroll(renderMoments);
      });
    }
    var l = String(r.line || "");
    return /pass yds/.test(l) ? "QB" : /^\S+ rush/.test(l) ? "RB" : /^\S+ rec/.test(l) ? "WR/TE" : /TKL|sacks|INT/.test(l) ? "DEF" : "";
  }
// 120-box-office.js
  function bestRow(r, rank, lgx) {
    var lg = lgx || r.lg || state.bestLeague;
    var row = el("div", "rk-row" + (isFav(r.teamName, lg) || isFavPlayer(r.id, lg) ? " fav" : ""));
    var wrapF = playerFace(r, lg);
    row.appendChild(wrapF);
    var mid = el("div", "rk-mid");
    var top = el("div", "rk-top"), nm = el("span", "rk-nm");
    var parts = String(r.name || "").split(" "), shortN = parts.length > 1 ? parts[0][0] + ". " + parts.slice(1).join(" ") : r.name;
    var posT = RK_KIND[lg] === "football" ? footPos(r, lg) : r.pos;
    nm.appendChild(el("b", null, shortN)); if (posT) nm.appendChild(el("span", "rk-pos", " · " + posT));
    if (onSlateRow(r, lg)) { var sm = el("span", "rk-slate", "Slate"); sm.title = "From a game on your slate"; nm.appendChild(sm); }
    top.appendChild(nm);
    // rank sits in its own narrow column on the left; the star on the right edge
    row.insertBefore(el("span", "rk-rank" + (rank && rank <= 3 ? " top" : ""), rank ? String(rank) : (lgx === undefined && r.lg ? (LEAGUES[r.lg] || {}).tag || "" : "")), row.firstChild);
    if (r.team) nm.appendChild(el("span", "rk-tm", " · " + r.team));
    mid.appendChild(top);
    mid.appendChild(rkStats(r.line));
    var ft = el("div", "rk-foot");
    if (r.live) { ft.appendChild(el("i", "rk-dot")); ft.appendChild(el("span", "rk-live", r.detail || "Live")); }
    if (r.opp) { if (r.live) ft.appendChild(el("span", "rk-sep", " · ")); ft.appendChild(el("span", "rk-opp", (r.home ? "vs " : "@ ") + r.opp)); }
    if (r.result) {
      var wl = /^[WLT] /.test(r.result) ? r.result.charAt(0) : "", sc = wl ? r.result.slice(2) : r.result;
      if (wl) ft.appendChild(el("b", "rk-wl " + wl.toLowerCase(), wl));
      ft.appendChild(el("span", "rk-sc", sc));
    }
    mid.appendChild(ft);
    row.appendChild(mid);
    if (r.id) row.appendChild(playerStar({ id: r.id, name: r.name, lg: lg, team: r.team, teamName: r.teamName })); else row.appendChild(el("span"));
    return row;
  }
// 120-box-office.js
  function rkLeagues(day) {
    var d = rk.docDate === day ? rk.doc : null, have = d && d.leagues || {};
    var ks = BEST_ORDER.filter(function (k) { return (Array.isArray(have[k]) && have[k].length) || (rk.live[day + "|" + k] && rk.live[day + "|" + k].games); });
    if (window.SLATE_SELF) {
      var playing = {}; if (day === state.date) games().forEach(function (g) { if (RK_KIND[g.league]) playing[g.league] = 1; });
      BEST_ORDER.forEach(function (k) { if (playing[k] && ks.indexOf(k) === -1) ks.push(k); });
      ks.sort(function (a, b) { return BEST_ORDER.indexOf(a) - BEST_ORDER.indexOf(b); });
    }
    return ks;
  }
// 120-box-office.js
  function rkOpts(ks) {
    var opts = [];
    if ((state.players || []).length) opts.push(["fav", "★"]);
    ks.forEach(function (k) { opts.push([k, (LEAGUES[k] || {}).tag || k.toUpperCase()]); });
    if (ks.length > 1) opts.push(["all", "ALL"]);
    var ord = state.gamesOrder || [];
    if (ord.length) opts = opts.map(function (o, i) { var j = ord.indexOf(o[0]); return [j === -1 ? 1e3 + i : j, o]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
    return opts;
  }
// 120-box-office.js
  function rkPick(k, dir) {
    if (state.bestLeague === k) return;
    state.bestLeague = k; state.bestAuto = false; state.bestConf = "all";
    if (dir) slideIn($("best-body"), dir);
    renderBest(); rkPoll(true); window.scrollTo(0, 0);
    var on = document.querySelector(".rk-strip [aria-pressed=true]"); if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "center" });
  }
// 120-box-office.js
  function rkSwipe(step) {
    var opts = rkOpts(rkLeagues(rk.date)), i = -1;
    opts.forEach(function (o, j) { if (o[0] === state.bestLeague) i = j; });
    var n = opts[i + step]; if (n) rkPick(n[0], step > 0 ? "l" : "r");
  }
// 120-box-office.js
  function renderBest() {
    var body = $("best-body"); if (!body) return; body.textContent = "";
    if (state.view !== "best") return;
    // opens on a day with results: today once a game has a score, otherwise yesterday (unless you picked a day here)
    if (!rk.date || !rk.picked) { var dd = rkDefaultDate(); rk.picked = !!(state.scores && Object.keys(state.scores).length) || LIVE_DATE === todayInHome(); if (dd !== rk.date) { rk.date = dd; rkSub(); } }  // settles once scores are in
    var today = todayInHome(), day = rk.date;
    renderDockDay();
    var ks = rkLeagues(day), favs = state.players || [];
    if (!ks.length && !favs.length) {
      body.appendChild(el("div", "notice", !rk.loaded ? "Loading rankings…" : day === today ? "No rankings yet today. They fill in once games start." : "No rankings saved for this day."));
      return;
    }
    // the same filters as All games: your players, the leagues, then All, in your order; swipe between them
    var opts = rkOpts(ks);
    if (state.bestAuto !== false || !opts.some(function (o) { return o[0] === state.bestLeague; })) { state.bestLeague = opts[0][0]; state.bestAuto = true; }
    var strip = el("div", "strip rk-strip");
    opts.forEach(function (o) {
      var b2 = el("button", "lg-tab", o[1]); b2.type = "button"; b2.setAttribute("aria-pressed", state.bestLeague === o[0] ? "true" : "false");
      if (o[0] === "fav") b2.setAttribute("aria-label", "My players");
      b2.addEventListener("click", function () { rkPick(o[0]); });
      strip.appendChild(b2);
    });
    body.appendChild(strip);
    var lgSel = state.bestLeague;
    // inside a college league: ranked teams only
    var ranks = {};
    games().forEach(function (g) { if (g.awayRank) ranks[g.away] = g.awayRank; if (g.homeRank) ranks[g.home] = g.homeRank; });
    if (LEAGUES[lgSel] && LEAGUES[lgSel].college && day === state.date && Object.keys(ranks).length) {
      var sub = el("div", "substrip rk-sub");
      [["all", "All"], ["t25", "Ranked teams"]].forEach(function (o) {
        var b3 = el("button", "cf-tab", o[1]); b3.type = "button"; b3.setAttribute("aria-pressed", (state.bestConf || "all") === o[0] ? "true" : "false");
        b3.addEventListener("click", function () { state.bestConf = o[0]; keepScroll(renderBest); });
        sub.appendChild(b3);
      });
      body.appendChild(sub);
    } else state.bestConf = "all";
    var lv = false;
    function keep(r) { if (lv && !r.live) return false; if (state.bestConf === "t25" && !ranks[r.teamName]) return false; return true; }
    var list, data = null;
    if (lgSel === "fav") {
      var fd = rk.fav[day];
      if (!favs.length) { body.appendChild(el("div", "notice", "Star a player in the rankings or on a team page and their night shows up here.")); return; }
      if (!fd) { body.appendChild(el("div", "notice", "Finding your players' games…")); rkFavPoll(true); return; }
      list = el("div", "bs-list");
      var rows = fd.rows.filter(keep), shown = {};
      rows.forEach(function (r) { shown[r.lg + "|" + r.id] = 1; list.appendChild(bestRow(r, 0)); });
      if (!rows.length) list.appendChild(el("p", "pv-none", "None of your players " + (day === today ? "have played yet today." : "played that day.")));
      body.appendChild(list);
      var idle = lv ? [] : favs.filter(function (p) { return !shown[p.lg + "|" + p.id]; });
      if (idle.length) {
        var tonight = idle.filter(function (p) { var st = fd.status[p.lg + "|" + p.id]; return st && st.state === "pre"; });
        var off = idle.filter(function (p) { return tonight.indexOf(p) === -1; });
        [[tonight, day === today ? "Playing later" : "Later that day"], [off, day === today ? "Off today" : "Off that day"]].forEach(function (grp) {
          if (!grp[0].length) return;
          var h = el("div", "sec fp-h"); h.appendChild(el("h2", null, grp[1])); h.appendChild(el("span", "count", String(grp[0].length))); body.appendChild(h);
          var ul = el("div", "fp-list");
          grp[0].forEach(function (p) { ul.appendChild(favIdleRow(p, fd, day)); });
          body.appendChild(ul);
        });
      }
    } else if (lgSel === "all") {
      ks.forEach(function (k) {
        var dk = rkData(k), name = (LEAGUES[k] || {}).name || k, ck = "rk:" + name, shut = !!COLLAPSED[ck];
        var rs = dk ? dk.rows.filter(keep).slice(0, 10) : [];
        var sec = el("button", "sec sec-tg" + (shut ? " shut" : "")); sec.type = "button"; sec.setAttribute("aria-expanded", shut ? "false" : "true");
        sec.appendChild(el("h2", null, name)); sec.appendChild(el("span", "count", dk ? (dk.live ? dk.live + " live" : dk.games + (dk.games === 1 ? " game" : " games")) : "Loading…")); sec.appendChild(icon("more"));
        sec.addEventListener("click", function () { if (COLLAPSED[ck]) delete COLLAPSED[ck]; else COLLAPSED[ck] = 1; try { localStorage.setItem("slate-collapsed", JSON.stringify(COLLAPSED)); } catch (e) {} keepScroll(renderBest); });
        body.appendChild(sec);
        var bl = el("div", "glist bs-list");
        if (!shut) { if (rs.length) rs.forEach(function (r, i) { bl.appendChild(bestRow(r, i + 1, k)); }); else bl.appendChild(el("p", "pv-none", dk ? (lv ? "No one live right now." : "No ranked players.") : "Pulling box scores…")); }
        body.appendChild(bl);
      });
    } else {
      data = rkData();
      var rows2 = data ? data.rows.filter(keep) : [];
      if (!rows2.length) {
        var busy = window.SLATE_SELF && !rk.live[day + "|" + lgSel];
        body.appendChild(el("div", "notice", lv ? "No one is playing live in this league right now." : busy ? "Pulling box scores…" : day === today ? "No " + ((LEAGUES[lgSel] || {}).name || "") + " games have started yet." : "No " + ((LEAGUES[lgSel] || {}).name || "") + " games that day."));
        return;
      }
      list = el("div", "bs-list");
      rows2.slice(0, RK_TOP).forEach(function (r, i) { list.appendChild(bestRow(r, i + 1, lgSel)); });
      body.appendChild(list);
    }
    if (!data) { body.appendChild(el("p", "bs-foot", "Star any player to follow them under ★. Ranked by box score: basketball Game Score, hockey points, shots and goalie saves, football yards and touchdowns, baseball hits and pitching.")); return; }
    var bits = [];
    if (data.games) bits.push("From " + data.games + " " + (data.games === 1 ? "game" : "games") + (data.live ? ", " + data.live + " still going" : ""));
    if (data.src === "live" && data.live) bits.push("Updates every minute");
    else if (data.at && day === today) bits.push("Updated " + new Date(data.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    bits.push("Ranked by box score: basketball Game Score, hockey points, shots and goalie saves, football yards and touchdowns, baseball hits and pitching");
    body.appendChild(el("p", "bs-foot", bits.join(". ") + "."));
  }

/* ---- styles
-- 070-ux-review-3.css --
.rk-br { display: none; }

-- 070-ux-review-3.css --
html.duo #mm-body .rk-stats, html.bigtext #mm-body .rk-stats { max-height: none !important; white-space: normal !important; overflow: visible !important; }

-- 070-ux-review-3.css --
html.duo #mm-body .rk-br, html.bigtext #mm-body .rk-br { display: block; flex: 0 0 100%; height: 0; }

-- 070-ux-review-3.css --
html.duo #mm-body .rk-st2 b, html.bigtext #mm-body .rk-st2 b { font-size: 13px !important; color: var(--muted); }

-- 050-ux-review.css --
.mm-p.under .mm-mark, .rk-row.mm-under > .rk-rank { color: var(--muted); }

-- 050-ux-review.css --
#mm-body .rk-row { container-type: inline-size; }

-- 050-ux-review.css --
#mm-body .mm-top .rk-row, #mm-body .mm-list .rk-row { grid-template-columns: 18px 44px minmax(0, 1fr) auto !important; column-gap: 8px !important; }

-- 050-ux-review.css --
#mm-body .rk-mid { display: grid !important; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; align-items: center; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-top, #mm-body .rk-mid > .rk-stats { grid-column: 1; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-foot { grid-column: 2; grid-row: 1 / span 2; display: grid !important; justify-items: end; align-content: center; gap: 2px !important; text-align: right; font-size: 13px !important; white-space: nowrap; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-foot { grid-template-columns: auto auto; column-gap: 4px; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-foot > .rk-opp { order: 2; grid-column: 1 / -1; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-foot > .rk-live { grid-column: 1 / -1; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-foot > .rk-sc { order: 1; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-foot:has(> .rk-live) > .rk-opp { grid-column: auto; order: 2; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-foot > .rk-live { font-weight: 800; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-foot > .rk-sep { display: none; }

-- 050-ux-review.css --
#mm-body .rk-mid > .rk-foot > .rk-dot { display: none; }

-- 050-ux-review.css --
#mm-body .rk-mid > .mm-why { grid-column: 1 / -1; }

-- 040-components.css --
html[data-native] #best-body .rk-day { right: calc(var(--strip-w, 0px) + 82px); }

-- 040-components.css --
.bs-foot { margin: 12px 2px 0; font-size: 13px; color: var(--dim); }

-- 040-components.css --
.rk-day { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; align-items: center; gap: 4px; margin: 0 0 12px; }

-- 040-components.css --
.rk-day { grid-template-columns: minmax(0, 1fr) 40px 40px; }

-- 040-components.css --
.rk-row { display: grid; grid-template-columns: 72px minmax(0, 1fr); gap: 12px; align-items: start; padding: 16px 2px; border-top: 1px solid var(--hair); }

-- 040-components.css --
.rk-mid { min-width: 0; display: grid; gap: 4px; }

-- 040-components.css --
.rk-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }

-- 040-components.css --
.rk-nm { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 16px; color: var(--muted); }

-- 040-components.css --
.rk-nm b { font-weight: 700; color: var(--head); }

-- 040-components.css --
.rk-row.fav .rk-nm b { color: var(--accent); }

-- 040-components.css --
.rk-rank { flex: none; font-size: 15px; font-weight: 800; color: var(--muted); }

-- 040-components.css --
.rk-rank.top { color: var(--ink); }

-- 040-components.css --
.rk-stats { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 16px; row-gap: 2px; }

-- 040-components.css --
.rk-st b { font-size: 28px; font-weight: 800; font-stretch: 85%; line-height: 1.05; color: var(--ink); font-variant-numeric: tabular-nums; }

-- 040-components.css --
.rk-st i { font-style: normal; font-size: 15px; font-weight: 700; color: var(--muted); margin-left: 3px; }

-- 040-components.css --
.rk-more { flex-basis: 100%; font-size: 13px; color: var(--muted); }

-- 040-components.css --
.rk-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; font-size: 15px; color: var(--dim); }

-- 040-components.css --
.rk-strip { margin: 0 -16px 12px; }

-- 040-components.css --
.rk-sub { margin: -4px 0 12px; }

-- 040-components.css --
.rk-top { align-items: center; }

-- 040-components.css --
.rk-row { grid-template-columns: 46px minmax(0, 1fr); gap: 8px; padding: 8px 2px; align-items: center; }

-- 040-components.css --
.rk-mid { gap: 1px; }

-- 040-components.css --
.rk-nm { font-size: 15px; }

-- 040-components.css --
.rk-rank { font-size: 13px; }

-- 040-components.css --
.rk-stats { column-gap: 8px; row-gap: 0; }

-- 040-components.css --
.rk-st b { font-size: 22px; line-height: 1.15; }

-- 040-components.css --
.rk-st i { font-size: 13px; margin-left: 2px; }

-- 040-components.css --
.rk-more { font-size: 13px; }

-- 040-components.css --
.rk-foot { font-size: 13px; gap: 4px; }

-- 040-components.css --
.rk-row { grid-template-columns: 22px 40px minmax(0, 1fr) 32px !important; gap: 8px !important; padding: 8px 0 !important; align-items: center !important; }

-- 040-components.css --
.rk-row > .rk-rank { justify-self: end; font-size: 15px; font-weight: 800; color: var(--dim); font-variant-numeric: tabular-nums; }

-- 040-components.css --
.rk-row > .rk-rank.top { color: var(--accent); }

-- 040-components.css --
.rk-row .rk-fw { width: 40px; height: 40px; }

-- 040-components.css --
.rk-row .rk-face img { width: 56px; }

-- 040-components.css --
.rk-row .rk-mark { transform: scale(.4); right: -6px; bottom: -3px; }

-- 040-components.css --
.rk-row .rk-nm { font-size: 15px; }

-- 040-components.css --
.rk-row .rk-tm { color: var(--dim); font-size: 13px; font-weight: 700; }

-- 040-components.css --
.rk-row .rk-stats { column-gap: 8px; }

-- 040-components.css --
.rk-row .rk-st b { font-size: 16px; }

-- 040-components.css --
.rk-row .rk-st i { font-size: 11px; }

-- 040-components.css --
.mm-list .rk-row .mm-why { font-size: 13px; line-height: 1.35; color: var(--muted); margin-top: 2px; }

-- 040-components.css --
.rk-row.mm-over > .rk-rank { color: var(--accent); }

-- 040-components.css --
.rk-row.mm-under > .rk-rank { color: var(--live); }

-- 040-components.css --
.fp-h { margin-top: 16px; }

-- 040-components.css --
#mm-body .mm-top .rk-row, #mm-body .mm-list .rk-row { grid-template-columns: 15px 32px minmax(0, 1fr) !important; gap: 4px !important; padding: 8px 0 !important; align-items: start !important; }

-- 040-components.css --
#mm-body .rk-row > .rk-rank { font-size: 13px; padding-top: 8px; }

-- 040-components.css --
#mm-body .rk-row .rk-mark { display: none !important; }

-- 040-components.css --
#mm-body .rk-nm { font-size: 13px !important; max-width: 100%; }

-- 040-components.css --
#mm-body .rk-top, #mm-body .rk-mid { min-width: 0; overflow: hidden; }

-- 040-components.css --
#mm-body .rk-pos { display: none; }

-- 040-components.css --
#mm-body .rk-tm { font-size: 11px; }

-- 040-components.css --
#mm-body .rk-stats { display: flex !important; flex-wrap: wrap !important; gap: 0 6px !important; overflow: hidden; white-space: nowrap; font-size: 16px; line-height: 1.25; max-height: 1.25em; }

-- 040-components.css --
#mm-body .rk-stats > .rk-more { display: none !important; }

-- 040-components.css --
#mm-body .rk-st b { font-size: 16px !important; }

-- 040-components.css --
#mm-body .rk-st i { font-size: 11px !important; margin-left: 1px !important; }

-- 040-components.css --
#mm-body .rk-foot { font-size: 11px !important; gap: 4px !important; white-space: nowrap; flex-wrap: nowrap !important; overflow: hidden; }

-- 040-components.css --
.fp-list { display: grid; }

-- 040-components.css --
.fp-row { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 8px 2px; border-top: 1px solid var(--hair); }

-- 040-components.css --
.fp-face { position: relative; width: 40px; height: 40px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; }

-- 040-components.css --
.fp-face i { font-style: normal; font-size: 13px; font-weight: 800; color: #fff; opacity: .9; }

-- 040-components.css --
.fp-face img { position: absolute; left: 50%; bottom: 0; width: 56px; transform: translateX(-50%); }

-- 040-components.css --
.fp-mid { min-width: 0; display: grid; gap: 2px; }

-- 040-components.css --
.fp-nm { display: flex; gap: 8px; align-items: baseline; min-width: 0; }

-- 040-components.css --
.fp-nm b { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

-- 040-components.css --
.fp-nm span { font-size: 13px; color: var(--dim); font-weight: 700; flex: none; }

-- 040-components.css --
.fp-next { font-size: 13px; color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

-- 040-components.css --
#best-body .rk-day { position: fixed; right: 82px; bottom: 12px; z-index: 12; display: flex; align-items: center; gap: 0; height: 58px; margin: 0; padding: 0 4px; border-radius: 18px; background: var(--card); border: 1px solid var(--line); box-shadow: 0 10px 30px var(--shadow); }
*/
