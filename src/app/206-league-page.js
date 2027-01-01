  // ---------- Explore's league and sport pages (3.254.0) ----------
  // DJ, Dec 15: "Rework the league tabs/filters on the explore page. I want them specific to the league and show a creative layout
  // useful to the user. Such as top players, games, plays, performances, etc. [I want] it to be fun scrolling through the league page."
  // The page mixes its pieces so it never reads as one long list: games on now, the night's best performances, headlines, your
  // teams, games still to come, video, the season's leaders, last night's wild finishes, finals, the standings, more reading.
  // Every number is ESPN's own (DJ's rule): the Box Office night lists (standouts/<day>, moments/<day>, already saved by tick.py),
  // ESPN's season leaders (trimmed by the server, /api/leaders, worker/leaders.js), the league's news feed (videos included) and
  // the standings the Standings page reads. Nothing here calls Claude.
  var LP = { lead: {}, docs: {}, rd: 0, sdgT: 0 };
  function lpRedraw() { if (LP.rd) return; LP.rd = setTimeout(function () { LP.rd = 0; if (state.view === "news" && dv.tab === "home" && dv.lg) keepScroll(renderNews); }, 300); }
  // the league's season leaders, once an hour at most
  function lpLeaders(lg) {
    var c = LP.lead[lg]; if (c && (c.busy || Date.now() - c.at < 3600000)) return c.data || null;
    c = LP.lead[lg] = { busy: true, at: Date.now(), data: c ? c.data : null };
    fetch("/api/leaders?lg=" + encodeURIComponent(lg)).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; }).then(function (d) { c.busy = false; c.at = Date.now(); if (d && Array.isArray(d.cats)) c.data = d; lpRedraw(); });
    return c.data;
  }
  // one shared night document (Box Office's), read once every 10 minutes while a league page is open; never a live listener
  function lpDoc(path) {
    var c = LP.docs[path]; if (c && (c.busy || Date.now() - c.at < 600000)) return c.data;
    c = LP.docs[path] = { busy: true, at: Date.now(), data: c ? c.data : null };
    if (!db) { c.busy = false; return null; }
    db.doc(path).get().then(function (s) { c.busy = false; c.data = s.exists ? (s.data() || {}) : {}; lpRedraw(); }, function () { c.busy = false; c.data = c.data || {}; });
    return c.data;
  }
  function lpMore(wrap, key, shown, total, label) { if (total <= shown && !dv.lgAll[key]) return; var r = dvRow(); r.appendChild(dvBtn(dv.lgAll[key] ? "Show less" : "Show all " + total + " " + label, "more", false, function () { dv.lgAll[key] = !dv.lgAll[key]; keepScroll(renderNews); })); wrap.appendChild(r); }

  // ----- the night's best performances (Box Office's ranking, top 5, then 10) -----
  function lpPerf(r, i, lg) {
    var c = el("div", "lp-pf" + (isFav(r.teamName || "", lg) ? " fav" : "")); if (hexOk(r.color)) c.style.setProperty("--c1", "#" + String(r.color).replace(/^#/, ""));
    c.appendChild(el("span", "lp-rk" + (i < 3 ? " top" : ""), String(i + 1)));
    var face = playerFace({ id: r.id, name: r.name, team: r.team, tid: r.tid, teamName: r.teamName || "", color: r.color }, lg); c.appendChild(face);
    var m = el("div", "lp-pfm"), top = el("div", "lp-pfn"), nm = String(r.name || ""), pt = nm.split(" ");
    top.appendChild(el("b", null, pt.length > 1 ? pt[0].charAt(0) + ". " + pt.slice(1).join(" ") : nm)); if (r.pos) top.appendChild(el("em", null, r.pos)); if (r.team) top.appendChild(el("span", null, r.team)); m.appendChild(top);
    if (r.line) { var ln = el("div", "lp-pfl"); String(r.line).replace(/\s*,\s*/g, " · ").split(" · ").forEach(function (x, k) { if (k) ln.appendChild(document.createTextNode(" · ")); ln.appendChild(el("span", null, x)); }); m.appendChild(ln); }
    c.appendChild(m);
    var res = String(r.result || ""), wl = /^[WLT] /.test(res) ? res.charAt(0) : "", g = el("div", "lp-pfr");
    if (r.live) { var lv = el("div"); lv.appendChild(el("i", "rk-dot")); lv.appendChild(el("span", "rk-live", r.detail || "Live")); g.appendChild(lv); }
    else if (res) { var r1 = el("div"); if (wl) r1.appendChild(el("b", "rk-wl " + wl.toLowerCase(), wl)); r1.appendChild(el("span", null, wl ? res.slice(2) : res)); g.appendChild(r1); }
    if (r.opp) g.appendChild(el("span", "lp-pfo", (r.home ? "vs " : "@ ") + r.opp)); c.appendChild(g);
    if (typeof plrTap === "function") plrTap(face, { id: r.id, lg: lg, name: r.name });
    return c;
  }
  function lpPerformers(wrap, lgs, key) {
    if (typeof RK_KIND === "undefined") return false;
    var today = todayInHome(), out = null;
    [today, shiftDate(today, -1)].some(function (day) {
      var d = lpDoc("standouts/" + day), rows = [];
      lgs.forEach(function (lg) { if (!RK_KIND[lg]) return; ((d && d.leagues && d.leagues[lg]) || []).forEach(function (r) { if (day !== today || !scHeldPair(lg, r.team, r.opp)) rows.push({ r: r, lg: lg }); }); });
      if (day === today) { var hr = 0; lgs.forEach(function (lg) { if (RK_KIND[lg]) dhRows(lg).forEach(function (r) { hr = 1; rows.push({ r: r, lg: lg }); }); }); if (hr) rows.sort(function (a, b) { return (Number(b.r.score) || 0) - (Number(a.r.score) || 0); }); }  // a game on a delay: its players as they stood then (043-delay.js)
      if (!rows.length) return false;
      if (lgs.length > 1) rows.sort(function (a, b) { return (Number(b.r.gs) || Number(b.r.score) || 0) - (Number(a.r.gs) || Number(a.r.score) || 0); });
      out = { day: day, rows: rows }; return true;
    });
    if (!out) return false;
    var n = dv.lgAll[key + "|p"] ? 10 : 5, live = out.rows.some(function (x) { return x.r.live; });
    dvSec(wrap, out.day === today ? (live ? "Tonight's top performers" : "Today's top performers") : "Last night's top performers", lgs.length > 1 ? "" : "Box Office");
    var list = el("div", "lp-pfs"); out.rows.slice(0, n).forEach(function (x, i) { list.appendChild(lpPerf(x.r, i, x.lg)); }); wrap.appendChild(list);
    var b = dvRow(); if (out.rows.length > 5) b.appendChild(dvBtn(dv.lgAll[key + "|p"] ? "Top 5" : "Top 10", "more", false, function () { dv.lgAll[key + "|p"] = !dv.lgAll[key + "|p"]; keepScroll(renderNews); }));
    if (lgs.length === 1 && typeof mm === "object" && typeof setView === "function") b.appendChild(dvBtn("Box Office", "more", false, function () { mm.lg = lgs[0]; mm.auto = false; mm.picked = true; mm.date = out.day; setView("moments"); }));
    if (b.childNodes.length) wrap.appendChild(b);
    return true;
  }

  // ----- Watch: full-game highlights of the day's finished games (3.254.1) -----
  // DJ, Dec 16: "only show full game highlights from the days completed games from legit sources, espn or YouTube for example. For
  // college, only show the days top games there. Show like 4 at a time and make it a scroll wheel to show them all", and "Is there
  // any way to embed these videos so they don't have to open a new app". The videos are the ones the matchup page links
  // (144-game-video.js): scripts/videos.py finds each finished game's full-game highlights on the official channels (the
  // league's, the conference's, the team's) and saves videos/<day>, read through /api/videos. Today's finals first; until today
  // has any, last night's, whose games come from ESPN's scoreboard for that day (for college ESPN's default board is its top
  // games). College keeps only ranked teams, your teams and games on your slate. They play in Slate's own player sheet (lpPlay).
  LP.sb = {};
  function lpBoard(lg, day) {
    var k = lg + "|" + day, c = LP.sb[k]; if (c) return c.data;
    c = LP.sb[k] = { data: null };
    var base = typeof bxBase === "function" ? bxBase(lg) : ""; if (!base) return null;
    fetch("https://site.api.espn.com/apis/site/v2/sports/" + base + "/scoreboard?dates=" + day.replace(/-/g, "")).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; }).then(function (d) {
      var out = []; ((d && d.events) || []).forEach(function (e) {
        e = dhEv(lg, e); var cp = (e.competitions || [])[0] || {}, st = ((e.status || {}).type || {}).state; if (st !== "post") return;
        var a = null, h = null; (cp.competitors || []).forEach(function (x) { var t = x.team || {}, o = { name: t.displayName || t.name || "", short: t.shortDisplayName || t.name || "", abbr: t.abbreviation || "", color: t.color || "", score: x.score, win: !!x.winner, rank: ((x.curatedRank || {}).current || 99) }; if (x.homeAway === "home") h = o; else a = o; });
        if (a && h) out.push({ id: (lg + "-" + a.abbr + "-" + h.abbr).toLowerCase().replace(/[^a-z0-9-]/g, ""), lg: lg, a: a, h: h, conf: !!cp.conferenceCompetition });
      });
      c.data = out; lpRedraw();
    });
    return null;
  }
  function lpVidRows(lgs) {
    var today = todayInHome(), out = [];
    if (typeof vidLoad !== "function") return { rows: [] };
    var wait = function (day) { vidLoad(day); var c = VID[day]; if (c && c.busy && !LP.vidT) LP.vidT = setTimeout(function () { LP.vidT = 0; lpRedraw(); }, 1500); return (c && c.games) || {}; };
    var college = function (lg) { return !!(LEAGUES[lg] || {}).college; };
    if (state.date === today) {
      var V = wait(today);
      dvToday().forEach(function (g) {
        if (lgs.indexOf(g.league) === -1 || status(g).kind !== "over" || !V[g.id]) return;
        if (college(g.league) && !(Number(g.awayRank) <= 25 || Number(g.homeRank) <= 25 || isFav(g.away, g.league) || isFav(g.home, g.league) || inLineup(g.id))) return;
        var sc = scoreOf(g) || {}; out.push({ v: V[g.id], lg: g.league, game: g, conf: !!(g.awayConf && g.awayConf === g.homeConf), a: { name: g.away, short: dvShort(g.away), score: sc.a, rank: Number(g.awayRank) || 99 }, h: { name: g.home, short: dvShort(g.home), score: sc.h, rank: Number(g.homeRank) || 99 }, ms: Date.parse(g.start) || 0 });
      });
      if (out.length) return { rows: out, day: today };
    }
    var y = shiftDate(today, -1), VY = wait(y);
    lgs.forEach(function (lg) { (lpBoard(lg, y) || []).forEach(function (x) {
      var v = VY[x.id] || VY[x.id + "-2"]; if (!v) return;
      if (college(lg) && !(x.a.rank <= 25 || x.h.rank <= 25 || isFav(x.a.name, lg) || isFav(x.h.name, lg))) return;
      out.push({ v: v, lg: lg, a: x.a, h: x.h, conf: x.conf, ms: 0 });
    }); });
    return { rows: out, day: y };
  }
  // DJ (Dec 16): a college video names its conference (the channel) only for a conference matchup; otherwise no channel line
  function lpChName(x) { if ((LEAGUES[x.lg] || {}).college && !x.conf) return ""; return x.v.ch ? vidCh(x.v.ch) : "YouTube"; }
  function lpYtThumb(id) { return "https://i.ytimg.com/vi/" + encodeURIComponent(id) + "/mqdefault.jpg"; }
  // the player: a sheet over the page (outside the page's own redraws, so a score update never restarts the video)
  // 3.316.2 (DJ's screenshot: "Video unavailable ... NFL, who has blocked it from display on this website or application"): the NFL
  // never lets its videos play outside YouTube. 3.316.3 (DJ: "I want a popup explaining why the video can't be played in the app and
  // show the button to take to YouTube"): the sheet explains it, with Open on YouTube as the main button. YouTube's player sends the
  // same error (150) for an owner's block and for "not available in your country", so the other reason names both. Nothing is
  // remembered: the same NBC video failed and then loaded minutes apart, so every other channel is tried each time.
  function lpYtOnly(v) { return v.ch === "NFL"; }
  function lpCant(box, ch) {   // turn a player sheet into the explanation
    var fw = box.querySelector(".lp-plf"), row = box.querySelector(".lp-plr"), yt = row.querySelector("a"), cl = row.querySelector("button");
    if (fw) fw.remove();
    var p = el("div", "lp-plx"); p.setAttribute("role", "status"); p.appendChild(el("b", null, "This video can't play in Slate"));
    p.appendChild(el("p", null, ch === "NFL" ? "The NFL blocks its videos from playing in other apps. You can watch it on YouTube." : "YouTube won't play it here. Either its owner" + (ch ? " (" + ch + ")" : "") + " blocks it in other apps, or it isn't available where you are. You can try it on YouTube."));
    box.insertBefore(p, row);
    if (yt) { yt.classList.add("main"); cl.classList.remove("main"); row.appendChild(yt); }   // the main button on the right, by the thumb
  }
  function lpPlay(x) {
    lpPlayClose();
    var id = String(x.v.v || ""); if (!/^[\w-]{6,20}$/.test(id)) return;
    var bg = el("div", "lp-pl"); bg.id = "lp-pl"; bg.setAttribute("role", "dialog"); bg.setAttribute("aria-label", vidKind(x.v));
    var box = el("div", "lp-plb"), fr = document.createElement("iframe");
    if (!lpYtOnly(x.v)) fr.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=" + encodeURIComponent(location.origin);
    fr.title = vidKind(x.v); fr.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen"); fr.setAttribute("allowfullscreen", ""); fr.referrerPolicy = "strict-origin-when-cross-origin";
    var fw = el("div", "lp-plf"); fw.appendChild(fr); box.appendChild(fw);
    var meta = el("div", "lp-plm"), t = el("div"); t.appendChild(el("b", null, lpVidTitle(x))); t.appendChild(el("span", null, vidKind(x.v) + (lpChName(x) ? " · " + lpChName(x) : ""))); meta.appendChild(t); box.appendChild(meta);
    var row = el("div", "lp-plr"), url = "https://www.youtube.com/watch?v=" + id;
    var yt = el("a", "dv-btn"); yt.href = url; yt.target = "_blank"; yt.rel = "noopener"; yt.appendChild(el("span", null, "Open on YouTube")); yt.addEventListener("click", function (e) { if (inApp()) { e.preventDefault(); nativePost({ t: "open", url: url }); } });
    var cl = el("button", "dv-btn main"); cl.type = "button"; cl.appendChild(el("span", null, "Close")); cl.addEventListener("click", lpPlayClose);
    row.appendChild(yt); row.appendChild(cl); box.appendChild(row);
    bg.addEventListener("click", function (e) { if (e.target === bg) lpPlayClose(); });
    bg.appendChild(box); document.body.appendChild(bg);
    if (lpYtOnly(x.v)) lpCant(box, x.v.ch);
    else fxYtListen(fr, function (d, stop) { if (d.event === "onError") { stop(); lpCant(box, x.v.ch ? vidCh(x.v.ch) : ""); } });
    LP.esc = function (e) { if (e.key === "Escape") lpPlayClose(); }; document.addEventListener("keydown", LP.esc);
  }
  function lpPlayClose() { var b = document.getElementById("lp-pl"); if (b) b.remove(); if (LP.esc) { document.removeEventListener("keydown", LP.esc); LP.esc = null; } }
  function lpVidTitle(x) { if (x.t) return x.t; var rk = function (t) { return t.rank && t.rank <= 25 ? t.rank + " " : ""; }; return rk(x.a) + (x.a.short || x.a.name) + (dvSoc(x.lg) ? " vs " : " at ") + rk(x.h) + (x.h.short || x.h.name); }
  function lpVideos(wrap, lgs, key) {
    var R = lpVidRows(lgs), rows = R.rows; if (!rows.length) return false;
    // soccer reads home first (the app-wide rule); the winner's score in ink, the loser's muted
    rows.sort(function (p, q) { return Math.min(p.a.rank, p.h.rank) - Math.min(q.a.rank, q.h.rank) || q.ms - p.ms; });
    dvSec(wrap, "Full-game highlights", (R.day === todayInHome() ? "Today · " : "Last night · ") + rows.length + (rows.length === 1 ? " game" : " games"));
    // DJ (Dec 16): "Scroll right to left not up and down". Pages of four (two by two) that slide sideways and snap, dots under them.
    lpWheel(wrap, key + "|" + R.day, rows.map(function (x) {
      var b = el("button", "lp-vr"); b.type = "button"; b.setAttribute("role", "listitem");
      var ph = el("span", "lp-vth"), im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.src = lpYtThumb(x.v.v); im.addEventListener("error", function () { im.remove(); }); ph.appendChild(im); ph.appendChild(el("i", "lp-play")); if (x.v.len) ph.appendChild(el("em", null, x.v.len)); b.appendChild(ph);
      var m = el("span", "lp-vm"), sides = dvSoc(x.lg) ? [x.h, x.a] : [x.a, x.h];
      sides.forEach(function (t) { var r = el("span", "lp-vs" + (t.score != null && t.score !== "" && sides.every(function (o) { return o === t || Number(t.score) >= Number(o.score); }) ? " w" : "")); r.appendChild(el("b", null, (t.rank && t.rank <= 25 ? t.rank + " " : "") + (t.short || t.name))); r.appendChild(el("strong", null, t.score != null ? String(t.score) : "")); m.appendChild(r); });
      var sub = el("span", "lp-vc"); if (lgs.length > 1) sub.appendChild(dvLg(x.lg)); var chn = lpChName(x); if (chn && lpYtOnly(x.v)) chn += " on YouTube"; if (x.v.cond) chn = "Condensed game" + (chn ? " · " + chn : ""); if (chn) sub.appendChild(el("span", null, chn)); if (sub.childNodes.length) m.appendChild(sub);
      b.appendChild(m); b.setAttribute("aria-label", "Play " + vidKind(x.v).toLowerCase() + ": " + lpVidTitle(x));
      b.addEventListener("click", function () { lpPlay(x); });
      return b;
    }));
    return true;
  }
  // the sideways pages themselves, for any list of tiles; wk = what its place is kept under
  function lpWheel(wrap, wk, tiles) {
    var wh = el("div", "lp-wheel"), pg = null, rows = tiles; wh.setAttribute("role", "list");
    tiles.forEach(function (b, i) { if (i % 4 === 0) { pg = el("div", "lp-wpg"); wh.appendChild(pg); } b.setAttribute("role", "listitem"); pg.appendChild(b); });
    // a finger in the row slides the row, never the page: the page swipe (and pull-down) listen on document, so stop the touch here
    ["touchstart", "touchmove", "touchend"].forEach(function (ev) { wh.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
    var np = Math.ceil(rows.length / 4), dots = null;
    function dotsOn() { if (!dots) return; var w = wh.clientWidth || 1, k = Math.round(wh.scrollLeft / w); Array.prototype.forEach.call(dots.children, function (d, j) { d.classList.toggle("on", j === k); }); }
    // the row keeps its place when the page redraws for a score
    wh.addEventListener("scroll", function () { LP.wtop = LP.wtop || {}; LP.wtop[wk] = wh.scrollLeft; dotsOn(); }, { passive: true });
    wrap.appendChild(wh); if (LP.wtop && LP.wtop[wk]) wh.scrollLeft = LP.wtop[wk];
    if (np > 1) {
      var ft = el("div", "lp-wh-n"); dots = el("span", "lp-wdots"); for (var j = 0; j < np; j++) dots.appendChild(el("i", j ? null : "on"));
      ft.appendChild(dots); ft.appendChild(el("span", null, "Swipe for all " + rows.length)); wrap.appendChild(ft); dotsOn();
    }
  }

  // ----- the season's leaders: one card per stat, the leader big, the next two under him -----
  function lpLeaderCard(cat, lg) {
    var c = el("div", "dv-card lp-ld"), r0 = cat.rows[0]; if (r0.color) c.style.setProperty("--c1", "#" + r0.color);
    var h = el("div", "lp-ldh"); h.appendChild(el("b", null, cat.label)); h.appendChild(el("span", null, cat.unit)); c.appendChild(h);
    var top = el("div", "lp-ld1"), face = playerFace({ id: r0.id, name: r0.name, team: r0.team, teamName: r0.tname, color: r0.color }, lg); top.appendChild(face);
    var nm = el("div", "lp-ldn"); nm.appendChild(el("b", null, r0.name)); nm.appendChild(el("span", null, [r0.pos, r0.team].filter(Boolean).join(" · ") + (r0.gp ? " · " + r0.gp + " games" : ""))); top.appendChild(nm);
    top.appendChild(el("strong", "lp-ldv", r0.v)); c.appendChild(top);
    if (typeof plrTap === "function") plrTap(face, { id: r0.id, lg: lg, name: r0.name });
    cat.rows.slice(1, 3).forEach(function (r, i) { var row = el("div", "lp-ldr" + (isFav(r.tname, lg) ? " fav" : "")); row.appendChild(el("i", null, String(i + 2))); row.appendChild(el("span", null, r.short || r.name)); row.appendChild(el("em", null, r.team)); row.appendChild(el("b", null, r.v)); c.appendChild(row); });
    return c;
  }
  function lpLeaderSec(wrap, lgs, sport) {
    var gs = dvToday(), list = lgs.filter(function (lg) { return gs.some(function (g) { return g.league === lg; }); }); if (!list.length) list = lgs.slice(0, 1);
    var any = false;
    list.slice(0, sport ? 2 : 1).forEach(function (lg) {
      var d = lpLeaders(lg); if (!d || !d.cats || !d.cats.length) return;
      dvSec(wrap, (sport ? (LEAGUES[lg].tag || LEAGUES[lg].name) + " leaders" : "Season leaders"), d.season || "");
      var g = el("div", "lp-lds"); d.cats.forEach(function (cat) { g.appendChild(lpLeaderCard(cat, lg)); }); wrap.appendChild(g); any = true;
    });
    return any;
  }

  // ----- last night's wild finishes (Box Office's list: upsets, close calls, overtime) -----
  function lpFinishes(wrap, lgs) {
    var day = shiftDate(todayInHome(), -1), d = lpDoc("moments/" + day), out = [];
    lgs.forEach(function (lg) { var L = d && d.leagues && d.leagues[lg]; if (!L) return; ((L.at && (L.games || []).length ? L.games : (L.auto && L.auto.games) || [])).forEach(function (g) { out.push({ g: g, lg: lg }); }); });
    if (!out.length) return false;
    dvSec(wrap, "Wild finishes", "Last night");
    var box = el("div", "lp-wfs"); out.slice(0, 6).forEach(function (x) {
      var g = x.g, c = el("div", "dv-card lp-wf"), top = el("div", "lp-wft"); if (g.tag) top.appendChild(el("span", "mm-tag t-" + String(g.tag).toLowerCase(), g.tag)); if (lgs.length > 1) top.appendChild(dvLg(x.lg));
      var sc = String(g.score || ""), sm = typeof MM_SOCCER !== "undefined" && MM_SOCCER[x.lg] && g.home && g.away && /^(\S+) (\d+), (\S+) (\d+)$/.exec(sc); if (sm && sm[1] === g.away && sm[3] === g.home) sc = sm[3] + " " + sm[4] + ", " + sm[1] + " " + sm[2];
      top.appendChild(el("b", null, sc || ((g.away || "") + " @ " + (g.home || "")))); c.appendChild(top); if (g.why) c.appendChild(el("p", "dv-tx", g.why)); box.appendChild(c);
    });
    wrap.appendChild(box); return true;
  }

  // ----- the top of the standings: five a group, your teams lit, then the full Standings page -----
  function lpStandings(wrap, lg) {
    if (typeof sdgLoad !== "function" || typeof SDG_LGS === "undefined" || SDG_LGS.indexOf(lg) === -1 || (LEAGUES[lg] || {}).college) return false;
    var c = sdgLoad(lg); if (c.busy && !LP.sdgT) LP.sdgT = setTimeout(function () { LP.sdgT = 0; lpRedraw(); }, 1500);
    var groups = (c.data || []).filter(function (g) { return g.rows && g.rows.length; }); if (!groups.length) return false;
    var cols = sdgCols(lg).slice(0, 2);
    dvSec(wrap, "Standings", groups.length > 1 ? "Top 5" : "Top 6");
    var box = el("div", "lp-sts" + (groups.length > 1 && dvWide() ? " two" : ""));
    groups.slice(0, 2).forEach(function (gp) {
      var t = el("div", "dv-card lp-st"); if (groups.length > 1) t.appendChild(el("h4", null, gp.name));
      var hr = el("div", "lp-str hd"); hr.appendChild(el("i")); hr.appendChild(el("span")); cols.forEach(function (cl) { hr.appendChild(el("em", null, cl[0])); }); t.appendChild(hr);
      gp.rows.slice(0, groups.length > 1 ? 5 : 6).forEach(function (r, i) {
        var row = el("div", "lp-str" + (isFav(r.name, lg) ? " fav" : "")); row.appendChild(el("i", null, String(i + 1)));
        var nm = el("span"); var bd = badgeFor(r.abbr, r.name); nm.appendChild(bd); nm.appendChild(el("b", null, r.short || r.name)); if (isFav(r.name, lg)) nm.appendChild(dvStar()); row.appendChild(nm);
        cols.forEach(function (cl) { row.appendChild(el(cl[2] ? "strong" : "em", null, cl[1](r))); }); t.appendChild(row);
      });
      box.appendChild(t);
    });
    wrap.appendChild(box);
    var b = dvRow(); b.appendChild(dvBtn("Full standings", "more", false, function () { openStandings(lg); })); wrap.appendChild(b);
    return true;
  }

  // ----- the page -----
  function dvLgPage(wrap, M, listed, none) {
    var key = dv.lg, lgs = dvLgsOf(key), has = function (lg) { return lgs.indexOf(lg) !== -1; }, sport = !!dvSpOf(key), any = false, now = Date.now();
    var gs = dvToday().filter(function (g) { return has(g.league); }), byStart = function (a, b) { return (Date.parse(a.moved || a.start) || 0) - (Date.parse(b.moved || b.start) || 0); };
    var live = gs.filter(function (g) { return status(g).kind === "live"; }), up = gs.filter(function (g) { return status(g).kind === "upcoming"; }).sort(byStart), over = gs.filter(function (g) { return status(g).kind === "over"; }).sort(byStart).reverse();
    // the title: logo, name, what's on today
    var hd = el("div", "dv-lgh"); if (!sport && typeof agLogo === "function") hd.appendChild(agLogo(key));
    var tt = el("div"); tt.appendChild(el("h2", null, dvLgName(key))); tt.appendChild(el("span", null, [live.length ? live.length + " live" : "", up.length ? up.length + " to come" : "", over.length ? over.length + (over.length === 1 ? " final" : " finals") : ""].filter(Boolean).join(" · ") || "No games today"));
    hd.appendChild(tt); if (live.length) hd.classList.add("lv"); wrap.appendChild(hd);
    var card = function (g) { return dvSlateCard({ game: g, lg: g.league, ac: g.awayColor, hc: g.homeColor, ev: "" }) || dvGame(dvFromGame(g), "Game", "gold", "", "", ""); };
    // headlines: the write-up's own for these leagues first, then the leagues' newest from ESPN and The Athletic (videos go to Watch)
    var seen = {}, heads = [], push = function (x) { var k2 = String(x.title || "").toLowerCase(); if (!k2 || seen[k2] || (x.url && seen[x.url])) return; seen[k2] = 1; if (x.url) seen[x.url] = 1; heads.push(x); };
    [M.lead].concat(M.brk, M.items).forEach(function (x) { if (x && has(x.lg) && !x.value && !x.free) push(x); });
    lgs.forEach(function (lg) {
      var c = nw.feeds[lg]; if (!c || (!c.busy && now - c.at > 10 * 60000)) nwFeed(lg).then(nwRedraw, function () {});
      ((c && c.items) || []).forEach(function (a) { var ms = Date.parse(a.at) || 0; if (a.kind === "Media" || /highlights$/i.test(a.title) || now - ms > 3 * 864e5) return; var t = (typeof ncTeamOf === "function" ? ncTeamOf(a) : null) || nwFindTeam(a.title, lg); push({ kind: a.kind === "HeadlineNews" && now - ms < 6 * 3600000 ? "breaking" : "news", lg: lg, title: a.title, text: a.desc && a.desc.length > 20 ? String(a.desc).replace(/^\s*[—-]\s*/, "") : "", url: a.url, src: a.src, at: a.at, img: a.img || "", free: true, t: t, c: (t && nlHex(t.c1)) || "", ms: ms || now }); });
    });
    heads = heads.filter(function (x) { return !x.free; }).concat(heads.filter(function (x) { return x.free; }).sort(function (a, b) { return b.ms - a.ms; }));
    var topH = heads.filter(function (x) { return x.img; })[0] || heads[0], rest = heads.filter(function (x) { return x !== topH; });

    // 1. on now
    if (live.length) { var nl0 = dv.lgAll[key + "|l"] ? 16 : 6; dvSec(wrap, "Live now", live.length + (live.length === 1 ? " game" : " games")); dvGrid(wrap, live.slice(0, nl0).map(card).filter(Boolean)); lpMore(wrap, key + "|l", 6, Math.min(live.length, 16), "live games"); any = true; }
    // 2. the night's best performances
    if (lpPerformers(wrap, lgs, key)) any = true;
    // 3. the top story and two more
    if (topH) { dvSec(wrap, "Headlines", ""); wrap.appendChild(dvBreaking(topH)); dvPairs(wrap, rest.slice(0, 2)); any = true; }
    // 4. the person's teams in this league (the old My Teams cards)
    if (dvMineTab(wrap, M, null, lgs) !== false) any = true;
    // 5. games still to come, and the picks game when it has one here
    if (up.length) { var nu = dv.lgAll[key + "|u"] ? 16 : 4; dvSec(wrap, "Still to come", up.length + (up.length === 1 ? " game" : " games")); dvGrid(wrap, up.slice(0, nu).map(card).filter(Boolean)); lpMore(wrap, key + "|u", 4, Math.min(up.length, 16), "games"); any = true; }
    var pk = listed.filter(function (o) { return has(o.lg) && dvState(o) === "pre"; });
    if (pk.length) { var pr = dvRow(); pr.appendChild(dvBtn("Make picks on " + pk.length + (pk.length === 1 ? " game" : " games") + " here", "more", true, function () { dv.tab = "play"; dv.lg = ""; dv.jump = String(pk[0].ev); renderNews(true); })); wrap.appendChild(pr); }
    // 6. full-game highlights of the day's finished games, played inside Slate
    if (lpVideos(wrap, lgs, key)) any = true;
    // 7. the season's leaders
    if (lpLeaderSec(wrap, lgs, sport)) any = true;
    // 8. last night's wild finishes, then today's finals
    if (lpFinishes(wrap, lgs)) any = true;
    var rc = M.recaps.filter(function (o) { return has(o.lg); }), rcd = {}; rc.forEach(function (o) { if (o.game) rcd[o.game.id] = 1; });
    var fins = rc.map(function (o) { return dvGame(o, "Final", "dim", "", o.text, o.title || "How it ended"); }).concat(over.filter(function (g) { return !rcd[g.id]; }).map(card).filter(Boolean));
    if (fins.length) { var nf = dv.lgAll[key + "|f"] ? 16 : 4; dvSec(wrap, "In the books", fins.length + (fins.length === 1 ? " final" : " finals")); dvGrid(wrap, fins.slice(0, nf)); lpMore(wrap, key + "|f", 4, Math.min(fins.length, 16), "finals"); any = true; }
    // 9. the standings (one league's page only)
    if (!sport && lpStandings(wrap, key)) any = true;
    // 10. more to read: the rest of the headlines, Claude's breakdowns, the numbers
    var more = rest.slice(2); if (more.length) { var nh = dv.lgAll[key + "|h"] ? 12 : 4; dvSec(wrap, "More headlines", ""); dvPairs(wrap, more.slice(0, nh)); lpMore(wrap, key + "|h", 4, Math.min(more.length, 12), "headlines"); any = true; }
    var st2 = M.stories.filter(function (x) { return has(x.lg); }).slice(0, 4); if (st2.length) { dvSec(wrap, "More on the stories", String(st2.length)); dvGrid(wrap, st2.map(dvStory)); any = true; }
    var nums = M.nums.filter(function (x) { return has(x.lg) && dvOkNum(x); }).slice(0, 6); if (nums.length) { dvSec(wrap, "Stats", String(nums.length)); dvPairs(wrap, nums); any = true; }
    if (!any) none(M.loading ? "Loading " + dvLgName(key) + "…" : "No " + dvLgName(key) + " games or news today.");
    else wrap.appendChild(el("p", "pv-at lp-src", "Scores, players, leaders and standings from ESPN. Top performers ranked by Box Office."));
  }
