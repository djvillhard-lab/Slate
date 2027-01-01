  // ---------- by channel ----------
  function chanKind(n) { return NATIONAL_TV.indexOf(n) !== -1 ? "national" : isStreaming(n) ? "streaming" : "regional"; }
  // ---------- Explore's news feeds and helpers (the page itself: 204-discover.js; the view is still called "news") ----------
  var ATH_SLUG = { nfl: "nfl", ncaaf: "college-football", nba: "nba", mlb: "mlb", nhl: "nhl", ncaam: "college-basketball", ncaaw: "womens-college-basketball", wnba: "wnba", mls: "mls", epl: "premier-league", ucl: "champions-league" };
  var NW_LGS = ["nfl", "ncaaf", "nba", "nhl", "ncaam", "mlb", "epl", "ucl", "mls", "ncaaw", "wnba", "laliga", "seriea", "bundesliga", "ligue1"];
  var nwx = { past: null };   // an earlier day picked with the day arrows
  var nw = { feeds: {}, subs: {}, docs: {}, tab: null, deep: null, opts: false, optsAt: null, lg: null };
  // one league's headlines: ESPN's news feed plus The Athletic's section feed, newest first (cached 10 minutes)
  // fresh (a league briefing's Generate, 3.80.0): fetch again unless the last fetch is under a minute old
  // 4.10.1 (Nate, Dec 30: Explore "takes a bit to load... having the app cache the response"): the last headlines are kept on this
  // phone (slate-nwf), so Explore's first open draws them at once; ones older than 10 minutes are read again behind the page
  function nwfLoad() {
    if (nw.kept) return; nw.kept = true;
    try {
      var o = JSON.parse(localStorage.getItem("slate-nwf") || "{}") || {}, cut = Date.now() - 2 * 864e5;
      Object.keys(o).forEach(function (lg) { var s = o[lg]; if (!LEAGUES[lg] || nw.feeds[lg] || !s || !(s.at > cut) || !Array.isArray(s.items)) return; nw.ath[lg] = Object.assign(s.ath || {}, nw.ath[lg]); nw.feeds[lg] = { busy: false, at: s.at, items: s.items, p: Promise.resolve(s.items) }; });
    } catch (e) {}
  }
  function nwfSave() {
    clearTimeout(nw.svT); nw.svT = setTimeout(function () {
      var o = {}, cut = Date.now() - 2 * 864e5;
      Object.keys(nw.feeds).forEach(function (lg) { var c = nw.feeds[lg]; if (!c.items || !c.items.length || c.busy || !(c.at > cut)) return; o[lg] = { at: c.at, ath: nw.ath[lg], items: c.items.filter(function (a) { return Date.parse(a.at) > cut; }).slice(0, 30) }; });
      try { localStorage.setItem("slate-nwf", JSON.stringify(o)); } catch (e) { try { localStorage.removeItem("slate-nwf"); } catch (e2) {} }
    }, 2500);
  }
  function nwFeed(lg, fresh) {
    nwfLoad(); var c = nw.feeds[lg]; if (c && (c.busy || Date.now() - c.at < (fresh ? 60000 : 10 * 60000))) return c.p;
    c = nw.feeds[lg] = { busy: true, at: Date.now(), items: c && c.items };
    var espn = rkFetch(bxApi(lg, "news?limit=40")).then(function (d) {
      return ((d || {}).articles || []).map(function (a, i) {
        var teams = (a.categories || []).filter(function (x) { return x.type === "team" && x.description; }).map(function (x) { return x.description; });
        var evs = (a.categories || []).filter(function (x) { return x.type === "event" && x.description; }).map(function (x) { return x.description.toLowerCase(); });
        (a.categories || []).forEach(function (x) { var id = x.athleteId || (x.athlete || {}).id; if (x.type === "athlete" && id && x.description) nwAthPut(lg, x.description, id); });
        var im0 = (a.images || []).filter(function (m) { return m && /^https:\/\//.test(m.url || "") && !/stitcher/.test(m.url); })[0] || {}, img = im0.url || "";
        // who the photo shows, as ESPN names it ("Sir Jim Ratcliffe [1296x729]"), so the big story only uses a photo of its subject (3.94.2)
        var inm = String(im0.name || "").replace(/\[[^\]]*\]/g, " ") + " " + String(im0.caption || "") + " " + String(im0.alt || "");
        return { title: a.headline, desc: a.description || "", url: ((a.links || {}).web || {}).href || "", at: a.published || a.lastModified || "", src: "ESPN", lg: lg, teams: teams, events: evs, img: img, inm: inm, kind: a.type || "", rk: i };
      });
    }, function () { return []; });
    var ath = ATH_SLUG[lg] ? fetch("/api/athletic?slug=" + ATH_SLUG[lg]).then(function (r) { return r.ok ? r.json() : { items: [] }; }).then(function (j) {
      return (j.items || []).map(function (a, i) { return { title: a.title, desc: a.desc || "", url: a.url, at: a.at, src: "The Athletic", lg: lg, teams: [], rk: i }; });
    }, function () { return []; }) : Promise.resolve([]);
    c.p = Promise.all([espn, ath]).then(function (r) {
      var seen = {}, all = r[0].concat(r[1]).filter(function (a) { if (!a.title || !/^https:\/\//.test(a.url) || seen[a.title]) return false; seen[a.title] = 1; return true; });
      all.sort(function (a, b) { return (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0); });
      if (all.length || !c.items) c.items = all;
      c.busy = false; nwfSave(); return c.items;
    });
    return c.p;
  }
  // ----- what to cover: remembered on this phone -----
  function nwLeagueKeys() { return NW_LGS.filter(function (k) { return LEAGUES[k] && bxBase(k); }); }
  function nwSub(path) {
    if (nw.subs[path] || !db) return; nw.subs[path] = true;
    var pk = db.doc(path).peek && db.doc(path).peek(); var had = ""; if (pk && pk.exists) { nw.docs[path] = pk.data(); had = JSON.stringify(nw.docs[path]); }   // this phone's copy is in the first draw
    db.doc(path).onSnapshot(function (sn) {
      if (had) { var same = sn.exists && JSON.stringify(sn.data()) === had; had = ""; if (same) return; }   // that same copy again: already drawn
      nw.docs[path] = sn.exists ? sn.data() : null;
      if (path === "slates/big" && SSG.open) ssgFill();   // Suggestions opened before the list was in
      if (state.view === "news") keepScroll(renderNews); else if (state.view === "lineup" && /play-/.test(path)) keepScroll(renderLineup);  // the picks banner (dvNudge)
    }, function () { if (nw.docs[path] === undefined) nw.docs[path] = null; if (state.view === "news") keepScroll(renderNews); });
  }
  // Back (the dock's, a swipe, or the row at the top) returns from a breakdown to the page, where you were
  function nwCloseDeep() {
    // 3.148.1 (DJ: "I was stuck in news because back button was not obvious"): Back and the back swipe leave an opened
    // story first, then a section (back to News Home)
    if (typeof nl !== "undefined" && nl && !nw.deep) { if (nl.story) { nlStoryClose(); return true; } if (nl.f !== "home" && state.view === "news") { nlPick("home"); return true; } }
    var d = nw.deep; if (!d) return false; nw.deep = d.from || null; renderNews(true); renderBack();
    var y = d.y || 0; setTimeout(function () { if (isDuo) $("pane-r").scrollTop = y; else window.scrollTo(0, y); }, 0);
    return true;
  }
  // quick hits: the tag on its own line above the text, so every line of text starts at the same edge
  // emojis (3.52.2, DJ's ask): one in front of a section label or tag, never inside the text Claude wrote
  function nwEm(e) { var s = el("span", "nx-em", e); s.setAttribute("aria-hidden", "true"); return s; }
  // one emoji per tag, by what kind of story it is (3.82.0; DJ asked for emojis on News tags, never in the text)
  var NW_CATS = [[/injur|hurt|out\b|doubt|questionable|ir\b/i, "🚑"], [/trade|deal|swap|transfer/i, "🔁"], [/sign|contract|extension|agree/i, "✍️"], [/fire|coach|hire|staff/i, "📋"],
    [/upset|stun|shock/i, "😱"], [/record|milestone|history|career|season[- ]high/i, "📈"], [/streak|run\b|rolling|won \d/i, "🔥"], [/slump|skid|lost \d|losing/i, "🧊"], [/suspen|ban|fine|discipline/i, "⛔"],
    [/rumou?r|report|buzz|watch/i, "👀"], [/draft|prospect|recruit|portal/i, "🎓"], [/rank|poll|standing|playoff|bracket|seed/i, "📊"], [/return|back\b|activated/i, "💪"], [/debut|rookie|breakout/i, "🌟"],
    [/result|final|win|won|beat|loss|lost/i, "🏁"], [/matchup|versus|vs\b|duel|battle/i, "⚔️"], [/tonight|schedule|preview|game|slate/i, "🗓️"], [/depth|lineup|rotation|roster|bench/i, "🧩"], [/future|expansion|plan|europe|new league/i, "🔮"],
    [/tournament|event|classic|invitational|cup|era\b/i, "🏆"], [/eligib|ruling|ncaa|court|legal|appeal/i, "⚖️"], [/money|nil|salary|cap\b|budget/i, "💰"], [/health|rest|load/i, "🩺"], [/quote|said/i, "💬"], [/storyline|story|news/i, "📰"]];
  function nwCatEm(tag) { var t = String(tag || ""); for (var i = 0; i < NW_CATS.length; i++) if (NW_CATS[i][0].test(t)) return NW_CATS[i][1]; return t ? "📰" : ""; }
  // a team named in the text, when Claude didn't say which team (3.83.3): a full name ("Detroit Lions") anywhere, or a
  // nickname ("Lions") that only one team in that league has
  var NW_TLG = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", wnba: "WNBA", mls: "MLS", epl: "Premier League", laliga: "La Liga", seriea: "Serie A", bundesliga: "Bundesliga", ligue1: "Ligue 1", ncaaf: "College", ncaam: "College", ncaaw: "College" };
  // the team a line is about (3.83.6, DJ: hits had no color): the first team named in it, by full name ("Detroit Lions"),
  // school or city ("Notre Dame", "Golden State") or nickname ("76ers", pro leagues only); the earliest one wins, so
  // "the 76ers beat the Nets" is the 76ers. only: limit to these teams (a game card's two)
  var NW_NICK_SKIP = { state: 1, city: 1, united: 1, county: 1, club: 1 };
  var nwFt = {}, nwFtN = 0;   // 4.10.1: the same headline is looked up once, not on every draw
  function nwFindTeam(text, lg, only) {
    var k = (lg || "") + "|" + (only ? only.map(function (t) { return t ? t.lg + t.name : ""; }).join(",") : "*") + "|" + text;
    if (nwFt[k] === undefined) { if (++nwFtN > 3000) { nwFt = {}; nwFtN = 0; } nwFt[k] = nwFindTeam0(text, lg, only); }
    return nwFt[k];
  }
  function nwFindTeam0(text, lg, only) {
    var lo = " " + normT(text) + " ", want = NW_TLG[lg] || "", best = null, bi = 1e9, bl = 0;
    var pool = only ? only.filter(Boolean) : teamIndex().filter(function (t) { return !want || t.lg === want; });
    if (!only && !want) pool = pool.filter(function (t) { return t.lg !== "College"; });
    // a pro team's city ("Minnesota", "Golden State") counts too, unless two teams in the league share it (Los Angeles)
    var city = function (t) { return t.lg !== "College" && t.w && t.w.length > 1 ? t.w.slice(0, -1).join(" ") : ""; }, cc = {};
    pool.forEach(function (t) { var c = city(t); if (c) cc[t.lg + "|" + c] = (cc[t.lg + "|" + c] || 0) + 1; });
    var al = {}; Object.keys(TEAM_ALIAS).forEach(function (k) { if (k.indexOf(" ") !== -1 || k.length >= 6) (al[TEAM_ALIAS[k]] = al[TEAM_ALIAS[k]] || []).push(k); });
    pool.forEach(function (t) {
      var keys = [t.n]; if (t.s && t.s.length >= 4) keys.push(t.s); var c = city(t); if (c.length > 3 && cc[t.lg + "|" + c] === 1) keys.push(c);
      (t.k || []).forEach(function (k) { if (k) keys.push(k); });   // a national team's other names (the US, USMNT, Americans)
      (al[t.name] || []).forEach(function (k) { keys.push(k); });   // 3.218.0: the names headlines use (Man United, Man City, Sixers)
      var nk = (t.w || []).slice(-1)[0]; if (t.lg !== "College" && nk && nk.length > 3 && !NW_NICK_SKIP[nk]) keys.push(nk);
      keys.forEach(function (k) { var i = lo.indexOf(" " + k + " "); if (i !== -1 && (i < bi || (i === bi && k.length > bl))) { best = t; bi = i; bl = k.length; } });
    });
    return best;
  }
  // ----- the live feed's look on News (3.82.0, DJ: "match the live feed designs, be creative") -----
  // a team named by Claude ("Philadelphia 76ers", "76ers") → the app's team (colors, abbreviation, logo)
  function nwTeam(name, lg) {
    if (!name) return null; var t = teamByName(name); if (t) return t;
    var hit = teamSearch(name), want = lg && LEAGUES[lg] ? (LEAGUES[lg].college ? "College" : LEAGUES[lg].name) : "";
    return hit.filter(function (x) { return !want || x.lg === want || (want === "Premier League" && x.lg === "Premier League"); })[0] || null;
  }
  // players' ESPN ids, so a name Claude writes gets its headshot: from the ids ESPN tags its stories with, else the team's roster
  nw.ath = {}; nw.rost = {};
  function nwAthPut(lg, name, id) { var m = nw.ath[lg] = nw.ath[lg] || {}; m[pwKey(name)] = String(id); }
  function nwRedraw() { if (nw.rdT) return; nw.rdT = setTimeout(function () { nw.rdT = 0; if (state.view === "news") keepScroll(renderNews); }, 400); }
  // the leagues' headlines come in one by one: one redraw once they are all in (or after 1.5 seconds), not one for each
  function nwFeedIn() {
    if (NL_LGS.some(function (k) { return (nw.feeds[k] || {}).busy; })) { if (!nw.inT) nw.inT = setTimeout(function () { nw.inT = 0; nwRedraw(); }, 1500); return; }
    clearTimeout(nw.inT); nw.inT = 0; nwRedraw();
  }
  // the newest headlines' pictures and links (free ESPN), found by url
  // ESPN's photos are 1296 wide: ask its image server for a phone-sized copy
  function nwPic(u, w) { var m = /^https:\/\/a\.espncdn\.com(\/photo\/[^?#]+)$/.exec(u || ""); return m ? "https://a.espncdn.com/combiner/i?img=" + m[1] + "&w=" + w : u; }
  // one <img> per picture, kept across redraws, so a photo still loading isn't started over each time the page redraws
  nw.imgs = {};
  // fb: what to draw in its place when the photo fails to load
  function nwImg(src, cls, fb) { var k = cls + "|" + src, im = nw.imgs[k]; if (!im) { im = nw.imgs[k] = document.createElement("img"); im.className = cls; im.alt = ""; im.onerror = function () { im.dead = 1; if (im.fb && im.parentNode) im.replaceWith(im.fb()); else im.remove(); }; im.src = src; } im.fb = fb; return im.dead ? (fb ? fb() : null) : im; }
  function nwItem(lg, url) { return url ? ((((nw.feeds[lg] || {}).items) || []).filter(function (a) { return a.url === url; })[0] || null) : null; }
  function nwBriefLgs() {
    var ok = nwLeagueKeys(), ord = (state.gamesOrder || []).filter(function (k) { return ok.indexOf(k) !== -1; });
    if (ord.length < 3) ord = ORDER.filter(function (k) { return ok.indexOf(k) !== -1; });
    return ord;
  }
  // a sideways swipe on News moves between Press Box and the league tabs (3.82.0, DJ: never Back); at either end it
  // springs back. The swipe code itself is in 280-ios-bridge.js (mode "news").
  function nwSwipe(step) {
    var list = [null].concat(nwBriefLgs()), i = list.indexOf(nw.lg), n = i < 0 ? undefined : list[i + step];
    if (n === undefined) return false;
    nw.lg = n; nw.stripX = null; renderNews(true); if (isDuo) $("pane-r").scrollTop = 0; else window.scrollTo(0, 0);
    slideIn($("nw-body"), step > 0 ? "l" : "r"); return true;
  }
  // 3.100.6 (DJ's phone log: taps on game cards lost while News redrew under the finger): like All games, nothing on
  // News is rebuilt from the moment a finger touches until 0.4s after it lifts, unless the tap itself asked for it
  // (agBusy and agTapping live in 160-all-games.js). The redraw then runs once.
  var nwHeld = false;
  // 4.10.1: coming back to Explore shows the page as it was left, then brings it up to date a moment later (every open used to
  // build the whole page again before anything showed). Not when something it shows was changed meanwhile (nwSig).
  // Opened at the top, Explore's Home lets the phone lay out only what is near the screen (.dv-lite), most of the time an open
  // took. Scrolled down, everything is laid out, so a redraw or Back lands exactly where it was (nw.y, set by goBack).
  function nwLite(on) { var w = $("nw-body").querySelector(".nl.dv"); if (w) w.classList.toggle("dv-lite", !!on && dv.tab === "home" && !dv.jump); }
  function nwSig() { var r = document.documentElement; return JSON.stringify([todayInHome(), state.date, dv.tab, dv.lg, dv.lgMore, dv.pv, dv.pd, dv.jump, dv.bw, dv.who, nl.f, !!nl.story, !!nw.deep, nw.w, r.className, r.getAttribute("data-look"), r.getAttribute("style"), lineupGames().map(function (g) { return g.id; }), Object.keys(dv.mine || {}).length]); }
  function renderNews(now) {
    if (state.view !== "news") return;
    var back = nw.back; nw.back = false;
    nw.w = window.innerWidth;   // read once, before the page is cleared: asking in the middle of a draw makes the phone lay the page out each time
    if (back && now !== true && nw.sig && $("nw-body").childNodes.length && Date.now() - nw.drawn < 30 * 60000 && nw.sig === nwSig()) { nwLite(!nw.y); nw.y = 0; nwRedraw(); nlSbPoll(); return; }
    if (now !== true && typeof agBusy === "function" && !agTapping && agBusy() && $("nw-body") && $("nw-body").childNodes.length) {
      if (!nwHeld) { nwHeld = true; (function wait() { setTimeout(function () { if (agBusy()) wait(); else { nwHeld = false; keepScroll(renderNews); } }, 150); })(); }
      return;
    }
    // an earlier day picked under "Earlier" stays put (3.104.0)
    var today0 = todayInHome(); if (state.date === today0 || state.view !== "news") nwx.past = null;
    var body = $("nw-body"); body.textContent = ""; body.className = "nx";
    // 3.139.0 (DJ): News is the Front Page for everyone (203-news-front.js). Press Box, the league tabs, the custom page and
    // their Generate buttons were retired then; their code came out on Dec 26, 2026 (git history has it: docs/pages/news.md).
    nw.gd = undefined;
    if (!nlStoryRender(body)) nlRender(body);
    nw.gd = undefined;
    nwLite(back ? !nw.y : paneY() < 150); nw.y = 0;
    nw.sig = nwSig(); nw.drawn = Date.now();
  }
