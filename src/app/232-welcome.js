  // ---------- welcome walkthrough, slate rules built from questions, invites, the Account rows in Settings (3.55.0) ----------
  // 3.212.0 (DJ: "redesign the user welcome to be of the same design as the Explore page"): three steps. 1, make an account
  // (the sign-up page, src/boot/db-shim.js). 2, create your Slate rules: why Slate, favorite teams by league, a run of
  // questions, then the rules in plain words, then notifications. 3, tour the app (234-tour.js). Notes: docs/pages/welcome.md.
  // New people get it once; Settings > Account runs it again. Every answer is a rule Slate already has (wlRules), so
  // Settings > Slate rules can change all of it afterwards.
  var wl = { open: false, step: 0, qi: 0, fresh: false, a: null, q: "", tick: null, tlg: "", cf: "", ret: false };
  var WL_STEPS = ["why", "q", "rules", "notify", "tour"];  // 3.239.0: "q" is the story run (leagues, teams, a page a league, limits)
  var WL_TEAM_LG = { "NFL": "nfl", "NBA": "nba", "MLB": "mlb", "NHL": "nhl", "Premier League": "epl", "MLS": "mls", "WNBA": "wnba", "La Liga": "laliga", "Serie A": "seriea", "Bundesliga": "bundesliga", "Ligue 1": "ligue1" };
  // the sports, and the leagues under each
  var WL_SPORTS = [["football", "Football"], ["basketball", "Basketball"], ["hockey", "Hockey"], ["baseball", "Baseball"], ["soccer", "Soccer"], ["golf", "Golf"], ["f1", "F1"]];
  var WL_SP_LG = {
    football: [["nfl", "NFL"], ["ncaaf", "College football"]],
    basketball: [["nba", "NBA"], ["ncaam", "Men's college hoops"], ["ncaaw", "Women's college hoops"], ["wnba", "WNBA"]],
    hockey: [["nhl", "NHL"]], baseball: [["mlb", "MLB"]],
    soccer: [["epl", "Premier League"], ["ucl", "Champions League"], ["uel", "Europa League"], ["facup", "FA Cup"], ["mls", "MLS"], ["laliga", "La Liga"], ["seriea", "Serie A"], ["bundesliga", "Bundesliga"], ["ligue1", "Ligue 1"], ["intl", "International"]]
  };
  function wlLgName(k) { var n = ""; Object.keys(WL_SP_LG).forEach(function (sp) { WL_SP_LG[sp].forEach(function (x) { if (x[0] === k) n = x[1]; }); }); return n || (LEAGUES[k] || {}).name || k; }
  function wlSportOf(k) { var s = ""; Object.keys(WL_SP_LG).forEach(function (sp) { WL_SP_LG[sp].forEach(function (x) { if (x[0] === k) s = sp; }); }); return s; }
  // ---------- the questions as stories (3.239.0, DJ Dec 12: "like an Instagram story") ----------
  // Which leagues, your teams in them, then one page a league: what kind of games (only my teams, big games, national TV,
  // rivalries, tournaments, every game). Then golf and F1, busy nights, earliest start, Worth a look. Each answer turns
  // on rules the Slate rules page already has (wlLgRules), so Settings > Slate rules changes all of it later.
  // 3.320.0 (DJ, Dec 28: "have the user add their favorite teams, and then go through every league asking users how they
  // want to set up their slate rules for that league"): teams first, then a page for EVERY league (the leagues with
  // their teams first), each from Every game to No games, then golf and F1, busy nights, earliest start, Worth a look.
  // 3.322.0 (DJ: "Too many soccer leagues, need a way for users to select the leagues they care about first"; busy nights
  // and earliest start removed): teams, then the leagues you follow, then one page for each of those only
  function wlQs(a) {
    var out = ["teams", "leagues"], mine = wlPicked(a).filter(function (k) { return wlMyIn(k).length; });
    mine.concat(wlPicked(a).filter(function (k) { return mine.indexOf(k) === -1; })).forEach(function (k) { out.push("lg:" + k); });
    return out.concat(["golf", "wal"]);
  }
  function wlPickLgs() { return ORDER.filter(function (k) { return LG_OPTS[k] && wlSportOf(k); }); }
  // leagues with one of your teams come ticked the first time they show up; after that only your taps change them
  function wlPicked(a) {
    a.pick = a.pick || {}; a.pickAuto = a.pickAuto || {};
    wlPickLgs().forEach(function (k) { if (!a.pickAuto[k] && wlMyIn(k).length) { a.pickAuto[k] = true; a.pick[k] = true; } });
    return wlPickLgs().filter(function (k) { return a.pick[k]; });
  }
  // the leagues with something picked (Only my teams / No games leaves a league out of the rules)
  function wlSyncLgs(a) {
    a.leagues = ORDER.filter(function (k) { var x = a.ans[k] || {}; return !!x.all || (!x.mine && Object.keys(x).some(function (y) { return x[y]; })); });
    WL_SPORTS.forEach(function (sp) { if (WL_SP_LG[sp[0]]) a.sports[sp[0]] = WL_SP_LG[sp[0]].some(function (y) { return a.leagues.indexOf(y[0]) !== -1; }); });
  }
  // a league's answers: [id, title, line]
  function wlAnsList(k) {
    var L = LEAGUES[k] || {}, n = TOP_N[k] || 4, soc = SOCCER[k], has = function (key) { return (LG_OPTS[k] || []).indexOf(key) !== -1; }, out = [["all", "Every game", "All of them, all day."]];
    var big = L.college ? "A top-10 team is playing." : k === "nfl" || k === "mlb" ? "Both teams have winning records." : k === "epl" ? "Big Six clashes, and two top-" + n + " clubs." : k === "ucl" || k === "uel" ? "Two of Europe's giants: Real Madrid, Barcelona, Bayern, PSG, Man City and the like." : k === "facup" ? "A Big Six club is playing." : k === "intl" ? "Two big nations: Argentina, Brazil, France, England, Spain and the like." : "Two top-" + n + " teams in their " + (soc ? "table." : "conference.");
    out.push(["big", "Big games", big]);
    if (L.college) out.push(["rr", "Ranked vs ranked", "Two AP Top 25 teams."]);
    out.push(k === "nfl" ? ["tv", "Prime time", "Thursday, Sunday and Monday nights."] : ["tv", "On national TV", optInfo(k, "national").p]);
    if (has("rival")) out.push(["riv", soc ? "Derbies" : "Rivalries", optInfo(k, "rival").p + (k === "nfl" ? " Division games too." : "")]);
    var tour = { ncaaf: ["Bowls and the Playoff", "Conference title games, bowls and the College Football Playoff."], ncaam: ["Tournaments", "Holiday events, conference challenges, conference tournaments and March Madness."], nfl: ["Playoffs", "The playoffs and the Super Bowl."], nba: ["NBA Cup and playoffs", "Every Cup game, the play-in and the playoffs."], nhl: ["Playoffs and outdoor games", "The Stanley Cup playoffs, the Winter Classic and other special games."], wnba: ["Playoffs", "The WNBA playoffs and Finals."], mlb: ["Postseason", "The Wild Card round through the World Series."], ucl: ["Knockout rounds", "The round of 16 through the final."], intl: ["Games that count", "World Cup and qualifiers, Nations League, Gold Cup, Copa América, the Euros. No friendlies."], mls: ["Playoffs and finals", "MLS Cup playoffs and finals."] };
    tour.uel = tour.ucl;
    // 3.323.1 (DJ: college hoops tournaments add "too many games for a typical user"): no tournaments choice in setup for
    // men's or women's college hoops; people pick the ones they want later in Settings > Slate rules
    // DJ picked "Yes, March Madness only" (Dec 28): just the NCAA Tournament group, not holiday events or conference ones
    tour.ncaam = tour.ncaaw = ["March Madness", "The NCAA Tournament, from the First Four to the title game."];
    var t = tour[k] || (soc ? ["Cups and finals", "Cup ties, derbies and finals."] : null);
    if (t) out.push(["tour", t[0], t[1]]);
    out.push(["mine", "Only my teams", ""]);
    return out;
  }
  // a league's answers → its slate rules (by) and the big-event groups they switch on
  function wlLgRules(k, ans) {
    var by = {}, evg = [], on = function (key, v) { if ((LG_OPTS[k] || []).indexOf(key) !== -1) by[key] = v === undefined ? true : v; }, sp = evSport(k);
    // 3.321.3 (DJ: "Every game fades out the other choices", nothing checked or unchecked for you): Every game wins,
    // then Only my teams / No games, then whatever kinds are ticked
    if (!ans) return { by: by, evg: evg };
    if (ans.all) { on("all"); return { by: by, evg: evg }; }
    if (ans.mine) return { by: by, evg: evg };
    if (ans.big) { var L = LEAGUES[k] || {}; if (L.college) on("ranked", "top10"); else if (k === "nfl" || k === "mlb") on("winning"); else if (k === "epl") { on("bigsix", "both"); on("top"); } else if (k === "ucl" || k === "uel") on("bigclubs", "both"); else if (k === "facup") on("bigsix", "any"); else if (k === "intl") on("bignations", "both"); else on("top"); }
    if (ans.rr) on("ranked", ans.big ? "big" : "both");  // both ticked: a top-10 team OR two ranked teams
    if (ans.tv) on(k === "nfl" ? "prime" : "national");
    if (ans.riv) { on("rival"); if (k === "nfl") on("division"); if (k === "ncaaf") evg.push("ncaaf:classics"); }
    if (ans.tour) {
      var G = { ncaaf: ["cfp", "bowls", "confchamp"], ncaam: ["ncaa"], ncaaw: ["ncaa"], nfl: ["sb", "playoffs"], nba: ["cup", "playoffs"], nhl: ["playoffs", "outdoor"], wnba: ["playoffs"], mlb: ["playoffs"] };
      if (k === "nba") on("cup");
      if (k === "ucl" || k === "uel") on("knockout");
      if (k === "intl") on("competitive");
      if (G[k]) G[k].forEach(function (x) { evg.push(k + ":" + x); });
      else if (SOCCER[k] && k !== "intl") { evg.push("soccer:finals"); if (k !== "mls" && k !== "ucl" && k !== "uel") evg.push("soccer:cups"); }
    }
    return { by: by, evg: evg.filter(function (g) { return EV_CAT[g] && g.split(":")[0] === (sp === "soccer" ? "soccer" : k); }) };
  }
  // running it again: read answers back out of the rules someone has now (as close as the answers allow)
  function wlAnsFrom(k, b, groups) {
    var a = {}, g = function (x) { return !!groups[x]; };
    if (b.all) a.all = true;
    if (b.ranked === "big") { a.rr = true; a.big = true; } else if (b.ranked === "both") a.rr = true; else if (b.ranked || b.winning || b.top || b.bigclubs || b.bignations || b.bigsix) a.big = true;
    if (b.national || b.prime) a.tv = true;
    if (b.rival || b.division) a.riv = true;
    if (b.cup || b.knockout || b.competitive || Object.keys(groups).some(function (x) { return groups[x] && x.split(":")[0] === k && x !== "ncaaf:classics"; })) a.tour = true;
    if (k === "ncaaf" && g("ncaaf:classics")) a.riv = true;
    if (!Object.keys(a).length) a.mine = true;
    return a;
  }
  // the answers → slate rules
  function wlRules(a) {
    var by = {}, sp = {}, groups = {};
    a.leagues.forEach(function (k) { var x = wlLgRules(k, a.ans[k]), b = normLg(k, x.by); if (b) by[k] = b; x.evg.forEach(function (gid) { groups[gid] = true; }); });
    // March Madness is the NCAA Tournament only (DJ: "Don't add those other ones"): NIT, Crown, WBIT and WNIT stay off
    ["ncaam", "ncaaw"].forEach(function (k) { if (groups[k + ":ncaa"] && !groups[k + ":post"]) groups[k + ":post"] = false; });
    EV_ORDER.map(function (k) { return [k, k === "f1" ? "f1" : "golf"]; }).forEach(function (x) { var b = a.sp[x[0]]; if (b && Object.keys(b).length) sp[x[0]] = clone(b); });
    // events your teams play in still come along (wlFavEvents), so "events" stays on even with no groups picked
    var r = { v: 2, tvg: 1, favorites: true, events: true, eventMode: "pick", eventGroups: groups, eventsOn: [], eventsOff: [], after: a.after, max: a.max, by: by, sports: sp };
    return normRules(r);
  }
  function wlLgSet(a, k, on) {
    var i = a.leagues.indexOf(k);
    if (on && i === -1) { a.leagues.push(k); if (!a.ans[k]) a.ans[k] = {}; }
    if (!on && i !== -1) a.leagues.splice(i, 1);
  }
  // preview (DJ, Settings > Account > Try the new user setup): the same walkthrough a new person gets, starting blank,
  // with every save switched off (the wrappers below) and DJ's own teams put back when it closes
  function wlStart(fresh, preview, name) {
    wl.preview = !!preview; wl.name = name || ""; wl.applied = false; wl.keep = preview ? { teams: state.teams.slice(), wal: state.walRules, rules: clone(state.rules || normRules()) } : null;
    var a = { sports: {}, leagues: [], ans: {}, sp: {}, max: 0, after: 0, wal: { close: false, upset: false, big: false }, touched: {}, notify: { teams: true, slate: true, brief: true } };
    if (fresh) state.teams = [];  // a new person starts with no teams, not DJ's
    else {
      // running it again: start from what they have now
      var r = state.rules || normRules(), by = r.by || {};
      Object.keys(by).forEach(function (k) { if (wlSportOf(k)) { a.leagues.push(k); a.ans[k] = wlAnsFrom(k, by[k], r.eventGroups || {}); a.sports[wlSportOf(k)] = true; } });
      a.sp = clone(r.sports || {}); if (Object.keys(a.sp).some(function (k) { return k !== "f1"; })) a.sports.golf = true; if (a.sp.f1) a.sports.f1 = true;
      a.max = r.max; a.after = r.after;  // not asked anymore: running it again keeps what they had
      a.pick = {}; a.pickAuto = {}; a.leagues.forEach(function (k) { a.pick[k] = true; });
      var wr = typeof walRules === "function" ? walRules() : null; if (wr && wr.on) a.wal = { close: wr.close, upset: wr.upset, big: wr.big };
      a.touched = { sports: true, leagues: true };
      var mp = (typeof meInfo === "object" && meInfo.p) || {};
      var n = state.notify; a.notify = { email: !!mp.on, emailWas: !!mp.on, addr: mp.email || "", teams: !!(n.enabled && n.reminders.myTeams), slate: !!(n.enabled && n.reminders.lineup), brief: !!(n.enabled && n.brief.on) };
    }
    wl.a = a; wl.fresh = !!fresh; wl.step = 0; wl.tlgShut = false; wl.qi = 0; wl.q = ""; wl.tlg = ""; wl.cf = ""; wl.ret = false; wl.open = true; state.menuOpen = false;
    document.documentElement.classList.add("wl-on");
    wlRender();
  }
  function wlClose() {
    wl.open = false; clearInterval(wl.tick); wl.tick = null;
    document.documentElement.classList.remove("wl-on");
    var o = $("wl"); if (o) o.remove();
    if (wl.preview) {
      var ap = wl.applied; state.teams = wl.keep.teams; state.walRules = wl.keep.wal; wl.keep = null; wl.preview = false; wl.applied = false;
      // "Use these as my rules" in the preview (3.239.0): saved only now, after the admin's own teams are back
      if (ap) { saveSettings(); maybeAutoAdd(); }
      computeSlate(); return;
    }
    // 3.253.6 (app review, change 3): when this phone finished the welcome, so tips meant for people who already know Slate wait a few days
    try { localStorage.removeItem("slate-welcome"); localStorage.setItem("slate-joined", String(Date.now())); } catch (e) {}
    // 3.324.0 (DJ, Dec 29: "The banner should not show for new users that go through the welcome. Same for the old popup
    // we had for the view button"): the tour banner and the "New designs" bubble on View are for people from before
    if (typeof tourMark === "function" && typeof tourSeen === "function" && !tourSeen()) tourMark("setup");
    try { if (typeof VH_DONE !== "undefined") localStorage.setItem("slate-view-hint", VH_DONE); } catch (e) {}
  }
  function wlMarkDone(extra) {
    if (!db || !uid || !slatePass()) return;
    var body = Object.assign({ done: new Date().toISOString(), v: SLATE_VERSION }, extra || {});
    db.collection("data/users/" + uid).doc("welcome").set(body).then(function () {}, function () {});
  }
  // leave without finishing: a new person keeps the starting rules and the teams they picked, and isn't asked again
  function wlSkip() {
    var fresh = wl.fresh, pv = wl.preview; wl.lastApplied = wl.applied; wlClose();
    if (pv) { render(); toast(wl.lastApplied ? "Preview closed. Your Slate rules are the new ones." : "Preview closed. Nothing was saved."); return; }
    if (fresh) { if (!state.rules) state.rules = normRules(); saveSettings(); wlMarkDone({ skipped: true }); toast("Skipped. Settings > Account has the setup when you want it.", null, 5000); }
    render();
  }
  // the last page: save everything, then the tour (3.212.0: every new person, not only DJ; the card on the slate is still DJ's draft)
  function wlFinish(takeTour) {
    var a = wl.a, go = function () { if (takeTour && typeof tourAfterWelcome === "function") tourAfterWelcome(!!wl.preview, true); };
    if (wl.preview) { var ap = wl.applied; wlClose(); render(); toast(ap ? "That's the new user setup. Your Slate rules are now the ones from the questions." + (takeTour ? " Here's the " + "tour a new person gets." : "") : takeTour ? "That's the new user setup. Nothing was saved. Here's the " + "tour a new person gets." : "That's the new user setup. Nothing was saved, and your own slate is unchanged.", null, 6000); if (takeTour) tourAfterWelcome(true, true); return; }
    state.rules = wlRules(a);
    state.walRules = Object.assign({}, state.walRules || {}, { on: wlWalOn(a), on2: wlWalOn(a), close: a.wal.close, upset: a.wal.upset, big: a.wal.big });
    if (state.notifyLoaded) {
      var n = state.notify, t = a.notify.teams, s = a.notify.slate;
      n.reminders.myTeams = t; n.finals.myTeams = t; n.close.myTeams = t; n.ot.myTeams = t;
      n.reminders.lineup = s; n.close.lineup = s; n.ot.lineup = s; n.brief.on = a.notify.brief;
      if (t || s || a.notify.brief) n.enabled = true;
    }
    wlFavEvents(true);
    saveSettings(); saveNotify(); maybeAutoAdd();
    if (typeof meCall === "function" && a.notify.email !== a.notify.emailWas) {
      var patch = a.notify.email ? { action: "save", on: true, email: String(a.notify.addr || "").trim(), tz: meTz() } : { action: "save", on: false, tz: meTz() };
      if (a.notify.email && !a.notify.emailWas) patch.time = "07:00";
      meCall(patch).then(function (j) { meInfo.loaded = true; meInfo.p = j.prefs; meDraw(); }, function (e) { toast("Morning email wasn't saved: " + e.message, null, 6000); });
    }
    var wantsAlerts = a.notify.teams || a.notify.slate || a.notify.brief;
    wlMarkDone({ answers: { sports: Object.keys(a.sports).filter(function (k) { return a.sports[k]; }), leagues: a.leagues.slice(), ans: clone(a.ans), max: a.max, after: a.after }, askPush: !!(wantsAlerts && window.slateWantsApp && window.slateWantsApp()), tour: !!(wl.fresh && takeTour !== false) });
    wlClose();
    if (!isDuo) setView("lineup"); else render();
    if (!takeTour) toast("Your slate is set. Change any of it in Settings > Slate rules.", null, 6000);
    go();
  }
  function wlWalOn(a) { return !!(a.wal.close || a.wal.upset || a.wal.big); }
  // what the answers would put on today's slate, without changing anything yet
  function wlPreview(a) {
    var keep = state.rules, out = { n: 0, text: "" };
    try { state.rules = wlRules(a); computeSlate(); out.n = state.autoCount || 0; out.text = rulesSentence(); } catch (e) {}
    state.rules = keep; computeSlate();
    return out;
  }
  function wlGo(d) {
    var a = wl.a, s = WL_STEPS[wl.step];
    // came here from the rules page to change one answer: Next goes straight back
    if (wl.ret && s === "q" && wlQs(a)[wl.qi] === "leagues") wl.ret = false;  // new leagues picked from the summary still get their pages
    if (wl.ret) { wl.ret = false; if (d > 0) { wl.step = WL_STEPS.indexOf("rules"); wlDraw(); return; } }
    if (s === "q") { var qs = wlQs(a); if (wl.qi + d >= 0 && wl.qi + d < qs.length) { wl.qi += d; wl.dir = d; wl.q = ""; wlDraw(); return; } }
    wl.step = Math.max(0, Math.min(WL_STEPS.length - 1, wl.step + d)); wl.q = "";
    if (WL_STEPS[wl.step] === "q") wl.qi = d > 0 ? 0 : wlQs(a).length - 1;
    wl.dir = d;
    wlDraw();
  }
  function wlDraw() { wlRender(); var b = document.querySelector("#wl .wl-body"); if (b) b.scrollTop = 0; }
  // from the rules page: back to one question
  function wlJump(step, qid) {
    wl.step = WL_STEPS.indexOf(step);
    if (qid) { var i = wlQs(wl.a).indexOf(qid); wl.qi = i < 0 ? 0 : i; }
    wl.ret = true; wlDraw();
  }
  // one choice in a question: a row in a card, with a box that's ticked when picked
  function wlCk(title, line, on, fn, radio) {
    var b = el("button", "wl-ck" + (radio ? " r" : "")); b.type = "button"; b.setAttribute(radio ? "aria-checked" : "aria-pressed", on ? "true" : "false"); if (radio) b.setAttribute("role", "radio");
    var t = el("span", "wl-ck-t"); t.appendChild(el("b", null, title)); if (line) t.appendChild(el("span", null, line)); b.appendChild(t);
    var c = el("i", "wl-opt-c"); if (on) c.appendChild(icon("check")); b.appendChild(c);
    b.addEventListener("click", fn); return b;
  }
  function wlCard(body, title, sub) {
    if (title) { var h = el("div", "dv-sec wl-sec"); h.appendChild(el("h3", null, title)); if (sub) h.appendChild(el("span", null, sub)); body.appendChild(h); }
    var c = el("div", "dv-card grp wl-q"); body.appendChild(c); return c;
  }
  function wlRow(title, line, ctl, col) {
    var r = el("div", "optrow" + (col ? " col" : "")), t = el("div"); t.appendChild(el("b", null, title)); if (line) t.appendChild(el("span", null, line));
    r.appendChild(t); r.appendChild(ctl); return r;
  }
  // the three steps of setting up, the same row the sign-up page shows (db-shim.js steps3)
  function wlSteps3(on) {
    var st = el("ol", "st3"); st.setAttribute("aria-label", "Setting up Slate, step " + on + " of 3");
    ["Make an account", "Create your Slate rules", (typeof tourWords === "function" && tourWords() || {}).step || "Tour the app"].forEach(function (t, i) { var li = el("li", i + 1 === on ? "on" : i + 1 < on ? "done" : null); li.appendChild(el("i", null, String(i + 1))); li.appendChild(el("span", null, t)); st.appendChild(li); });
    return st;
  }

  // ---------- favorite teams: every league, then its teams as logos and names (college: ranked, conference, search) ----------
  var WL_TLG = [["NFL", "NFL"], ["ncaaf", "College football"], ["NBA", "NBA"], ["ncaam", "Men's college hoops"], ["ncaaw", "Women's college hoops"], ["WNBA", "WNBA"], ["NHL", "NHL"], ["MLB", "MLB"],
    ["Premier League", "Premier League"], ["MLS", "MLS"], ["La Liga", "La Liga"], ["Serie A", "Serie A"], ["Bundesliga", "Bundesliga"], ["Ligue 1", "Ligue 1"]];
  // the polls and the conferences come straight from ESPN, once a visit (football: the playoff ranking once it's out, like the slate)
  var WL_COL_URL = { ncaaf: "football/college-football", ncaam: "basketball/mens-college-basketball", ncaaw: "basketball/womens-college-basketball" };
  var WL_CONF = { sec: "SEC", big10: "Big Ten", big12: "Big 12", acc: "ACC", bige: "Big East", pac12: "Pac-12", American: "American", usa: "CUSA", ind: "Independents", midam: "MAC", mwest: "Mountain West", belt: "Sun Belt", atl10: "A10", wcc: "WCC", mvc: "MVC" };
  var WL_POWER = ["SEC", "Big Ten", "Big 12", "ACC", "Big East"];
  var wlCol = {};
  function wlColLoad(lg) {
    if (wlCol[lg]) return wlCol[lg];
    var c = wlCol[lg] = { ranks: {}, conf: {}, confs: [], done: false }, base = "https://site.api.espn.com/apis/", path = WL_COL_URL[lg];
    var get = function (u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
    Promise.all([get(base + "site/v2/sports/" + path + "/rankings"), get(base + "v2/sports/" + path + "/standings")]).then(function (r) {
      var rk = (r[0] && r[0].rankings) || [], poll = rk.filter(function (x) { return lg === "ncaaf" && x.type === "cfp"; })[0] || rk.filter(function (x) { return x.type === "ap"; })[0] || rk[0];
      ((poll && poll.ranks) || []).forEach(function (x) { var t = x.team || {}, n = normT((t.location || "") + " " + (t.name || "")); if (n && x.current) c.ranks[n] = x.current; });
      ((r[1] && r[1].children) || []).forEach(function (ch) {
        var nm = WL_CONF[ch.abbreviation] || ch.shortName || String(ch.name || "").replace(/ Conference$/, ""), list = ((ch.standings || {}).entries) || [];
        if (!list.length) return;
        c.confs.push(nm);
        list.forEach(function (e) { var n = normT(((e.team || {}).displayName) || ""); if (n) c.conf[n] = nm; });
      });
      c.confs.sort(function (x, y) { var i = WL_POWER.indexOf(x), j = WL_POWER.indexOf(y); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || (x < y ? -1 : 1); });
      c.done = true;
      if (wl.open && WL_STEPS[wl.step] === "q" && wlQs(wl.a)[wl.qi] === "teams" && wl.tlg === lg) wlKeepScroll();
    });
    return c;
  }
  function wlColToggle(name, lg) {
    var on = colSports(name), want = !on[lg]; if (want) on[lg] = 1; else delete on[lg];
    var k = name.toLowerCase(), at = -1;
    state.teams = state.teams.filter(function (t, i) { var hit = parseTeam(t).name.toLowerCase() === k; if (hit && at < 0) at = i; return !hit; });
    var add = COL_KEYS.filter(function (x) { return on[x]; }).map(function (x) { return colEntry(name, x); });
    if (at < 0) at = state.teams.length;
    Array.prototype.splice.apply(state.teams, [at, 0].concat(add));
    saveSettings();
  }
  function wlTile(t, on, sub, fn) {
    var b = el("button", "wl-tile" + (on ? " on" : "")); b.type = "button"; b.setAttribute("aria-pressed", on ? "true" : "false");
    b.setAttribute("aria-label", t.name + (sub ? ", " + sub : "") + (on ? ". One of your teams. Tap to remove" : ". Tap to add"));
    b.appendChild(teamBadge(t));
    var tw = (window.TEAM_LIST || []).filter(function (r) { return r[0] === t.name; })[0];
    b.appendChild(el("b", null, (tw && tw[5]) || t.name));
    if (sub) b.appendChild(el("span", null, sub));
    if (on) { var c = el("i", "wl-tile-c"); c.appendChild(icon("check")); b.appendChild(c); }
    b.addEventListener("click", fn); return b;
  }
  function wlTeamsStep(body, a) {
    body.appendChild(el("p", "wl-p", "Every game your teams play goes on your slate, at any hour. Pick as many as you like, or none."));
    var chips = el("div", "wl-chips"); chips.setAttribute("role", "tablist"); chips.setAttribute("aria-label", "Leagues");
    var tl = wlTeamLgs(a);
    if (wl.tlg && !tl.some(function (L) { return L[0] === wl.tlg; })) wl.tlg = "";
    if (wl.tlg === "" && !wl.tlgShut) wl.tlg = tl[0][0];
    tl.forEach(function (L) {
      var on = wl.tlg === L[0], b = el("button", "wl-chip" + (on ? " on" : ""), L[1]); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", on ? "true" : "false");
      b.addEventListener("click", function () {
        wl.tlg = on ? "" : L[0]; wl.tlgShut = on; wl.cf = ""; wl.q = "";
        wlKeepScroll();  // 3.321.5 (DJ): picking a league stays put, no scrolling down by itself
      });
      chips.appendChild(b);
    });
    body.appendChild(chips);
    var col = !!WL_COL_URL[wl.tlg];
    if (wl.tlg) {
      var card = el("div", "dv-card wl-tcard"); body.appendChild(card);
      var grid = el("div", "wl-tgrid");
      if (!col) {
        var list = teamIndex().filter(function (t) { return t.lg === wl.tlg; }).sort(function (x, y) { return x.name < y.name ? -1 : 1; });
        list.forEach(function (t) { grid.appendChild(wlTile(t, hasTeam(t.name), "", function () {
          if (hasTeam(t.name)) state.teams = state.teams.filter(function (x) { return x.toLowerCase() !== t.name.toLowerCase(); }); else state.teams.push(t.name);
          saveSettings(); wlKeepScroll();
        })); });
        card.appendChild(grid);
      } else {
        var c = wlColLoad(wl.tlg);
        if (!wl.cf) wl.cf = "top";
        // filters: Top 25, the power conferences, every other conference in a list, and search
        var fr = el("div", "wl-fl");
        var fb = function (k, label) { var on = wl.cf === k, b = el("button", "wl-chip sm" + (on ? " on" : ""), label); b.type = "button"; b.setAttribute("aria-pressed", on ? "true" : "false"); b.addEventListener("click", function () { wl.cf = k; wl.q = ""; wlRender(); }); fr.appendChild(b); };
        fb("top", "Top 25");
        WL_POWER.forEach(function (p) { if (c.confs.indexOf(p) !== -1) fb(p, p); });
        var more = c.confs.filter(function (p) { return WL_POWER.indexOf(p) === -1; });
        if (more.length) {
          var cur = more.indexOf(wl.cf) !== -1 ? wl.cf : "";
          var ps = pillSelect("More conferences", cur, [["", "More conferences"]].concat(more.map(function (p) { return [p, p]; })), function (v) { if (v) { wl.cf = v; wl.q = ""; wlRender(); } });
          ps.classList.add("wl-more"); if (!cur) ps.classList.remove("on"); fr.appendChild(ps);
        }
        card.appendChild(fr);
        var inp = el("input", "field wl-search"); inp.type = "search"; inp.placeholder = "Search " + (wl.tlg === "ncaaf" ? "college football" : "college") + " teams"; inp.value = wl.q;
        inp.setAttribute("autocomplete", "off"); inp.setAttribute("autocorrect", "off"); inp.setAttribute("aria-label", "Search college teams");
        card.appendChild(inp); card.appendChild(grid);
        var draw = function () {
          grid.textContent = ""; var q = normT(inp.value), lg = wl.tlg, picks;
          var all = teamIndex().filter(function (t) { return t.lg === "College"; });
          if (q) picks = all.filter(function (t) { return t.n.indexOf(q) !== -1 || (t.s && t.s.indexOf(q) === 0) || t.a === q; }).slice(0, 30);
          else if (wl.cf === "top") picks = all.filter(function (t) { return c.ranks[t.n]; }).sort(function (x, y) { return c.ranks[x.n] - c.ranks[y.n]; });
          else picks = all.filter(function (t) { return c.conf[t.n] === wl.cf; });
          if (!picks.length) { grid.appendChild(el("p", "wl-p dim wl-none", q ? "No college team matches “" + inp.value.trim() + "”." : !c.done ? "Loading teams…" : "No teams to show here. Try search.")); return; }
          picks.forEach(function (t) {
            var rk = c.ranks[t.n], sub = q ? (rk ? "#" + rk + " · " : "") + (c.conf[t.n] || "") : rk ? "#" + rk : "";
            grid.appendChild(wlTile(t, !!colSports(t.name)[lg], sub, function () { wlColToggle(t.name, lg); wlKeepScroll(); }));
          });
        };
        inp.addEventListener("input", function () { wl.q = inp.value; draw(); });
        draw();
      }
    } else body.appendChild(el("p", "notice wl-pick", "Pick a league above. You can pick teams from as many leagues as you like, or none."));
    // the teams picked so far
    var seen = {}, names = [];
    state.teams.forEach(function (t) { var p = parseTeam(t), k = p.name.toLowerCase(); if (!seen[k]) { seen[k] = 1; names.push(p.name); } });
    var mh = el("div", "dv-sec wl-sec"); mh.appendChild(el("h3", null, "Your teams")); mh.appendChild(el("span", null, names.length ? String(names.length) : "None yet")); body.appendChild(mh);
    if (!names.length) { body.appendChild(el("p", "wl-p dim", "No teams yet. That's fine too: you can skip this and add teams any time from the Teams page.")); return; }
    var mine = el("div", "wl-mine2");
    names.forEach(function (n) {
      var tm = teamByName(n), row = el("span", "wl-mt");
      if (tm) row.appendChild(teamBadge(tm));
      row.appendChild(el("b", null, n));
      var x = el("button", "wl-x"); x.type = "button"; x.setAttribute("aria-label", "Remove " + n); x.appendChild(icon("x"));
      x.addEventListener("click", function () { var k = n.toLowerCase(); state.teams = state.teams.filter(function (q) { return parseTeam(q).name.toLowerCase() !== k; }); saveSettings(); wlKeepScroll(); });
      row.appendChild(x); mine.appendChild(row);
    });
    body.appendChild(mine);
  }
  // redraw without jumping back to the top (a tap on a team keeps the list where it was)
  function wlKeepScroll() { var b = document.querySelector("#wl .wl-body"), y = b ? b.scrollTop : 0; wlRender(); b = document.querySelector("#wl .wl-body"); if (b) b.scrollTop = y; }

  // ---------- the story pages ----------
  function wlQTitle(id, a) {
    if (id.indexOf("lg:") === 0) return wlLgName(id.slice(3));  // the league, big; the question sits under it
    return { teams: "Your favorite teams", leagues: "Which leagues do you follow?", golf: "Golf and F1", wal: "Worth a look: live games that get good" }[id] || "";
  }
  // your teams in one league ("Bulls and Pacers"), for the "Only my teams" line
  function wlMyIn(k) {
    var out = [];
    state.teams.forEach(function (t) {
      var p = parseTeam(t), tm = teamByName(p.name); if (!tm) return;
      var hit = tm.lg === "College" ? (LEAGUES[k] || {}).college && (!p.lg || p.lg === k) : WL_TEAM_LG[tm.lg] === k;
      if (hit && out.indexOf(p.name) === -1) out.push(p.name);
    });
    return out;
  }
  // the league chips on the teams page: only leagues picked on the first page (all of them if none has teams)
  function wlTeamLgs(a) {
    return WL_TLG;  // 3.320.0: teams come first now, so every league
  }
  // a big tappable answer for a one-answer page: taps move straight on (stories)
  function wlBig(card, list, cur, set) {
    card.setAttribute("role", "radiogroup");
    list.forEach(function (o) {
      var b = el("button", "wl-big" + (cur === o[0] ? " on" : "")); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", cur === o[0] ? "true" : "false");
      b.appendChild(el("b", null, o[1])); if (o[2]) b.appendChild(el("span", null, o[2]));
      b.addEventListener("click", function () { set(o[0]); wlKeepScroll(); setTimeout(function () { if (wl.open) wlGo(1); }, 260); });
      card.appendChild(b);
    });
  }
  function wlQuestion(body, a, id) {
    if (id.indexOf("lg:") === 0) { var lq = wlQs(a).filter(function (q) { return q.indexOf("lg:") === 0; }); body.appendChild(el("p", "wl-eyebrow", "League " + (lq.indexOf(id) + 1) + " of " + lq.length)); }
    body.appendChild(el("h1", "wl-h", wlQTitle(id, a)));
    if (id === "teams") {
      wlTeamsStep(body, a);
    } else if (id === "leagues") {
      body.appendChild(el("p", "wl-p", "Pick every league you want on your slate. Next, a quick question for each one. Leagues you leave off stay off, and your teams' games always count."));
      var pk = wlPicked(a);
      WL_SPORTS.forEach(function (sp) {
        var ls = (WL_SP_LG[sp[0]] || []).filter(function (x) { return wlPickLgs().indexOf(x[0]) !== -1; }); if (!ls.length) return;
        body.appendChild(el("p", "wl-eyebrow wl-lgsp", sp[1]));
        var row = el("div", "wl-chips"); body.appendChild(row);
        ls.forEach(function (x) {
          var on = pk.indexOf(x[0]) !== -1, b = el("button", "wl-chip" + (on ? " on" : ""), x[1]); b.type = "button"; b.setAttribute("aria-pressed", on ? "true" : "false");
          b.addEventListener("click", function () { if (a.pick[x[0]]) { delete a.pick[x[0]]; delete a.ans[x[0]]; } else a.pick[x[0]] = true; wlSyncLgs(a); wlKeepScroll(); });
          row.appendChild(b);
        });
      });
      body.appendChild(el("p", "wl-p dim", pk.length ? pk.length + (pk.length === 1 ? " league picked." : " leagues picked.") : "None picked yet: only your teams' games will be on your slate."));
    } else if (id.indexOf("lg:") === 0) {
      // 3.321.3 (DJ: never move on by itself, pick as many as make sense, no ticking or unticking for you, and make it
      // obvious which league and what the question is): the league big, the question under it, then the choices
      var k = id.slice(3), ans = a.ans[k] = a.ans[k] || {}, mine = wlMyIn(k), word = SOCCER[k] ? "matches" : "games";
      var ask = el("p", "wl-ask", "Which " + wlLgName(k) + " " + word + " do you want on your slate?"); body.appendChild(ask);
      body.appendChild(el("p", "wl-p", "Pick as many as you like. A game needs just one of them." + (mine.length ? " " + joinList(mine) + " games are always on." : "")));
      var card = wlCard(body), list = wlAnsList(k), whole = ans.all ? "all" : ans.mine ? "mine" : "";
      list.forEach(function (o) {
        if (o[0] === "mine" && !mine.length) o = ["mine", "No " + wlLgName(k) + " " + word, "Leave this league off your slate. You can add it any time in Settings > Slate rules."];
        var line = o[0] === "mine" && mine.length ? "Just " + joinList(mine) + ", nothing else." : o[2];
        var b = wlCk(o[1], line, !!ans[o[0]], function () { ans[o[0]] = !ans[o[0]]; if (!ans[o[0]]) delete ans[o[0]]; wlSyncLgs(a); wlKeepScroll(); });
        // Every game (or No games) on: the rest fade and can't be tapped, keeping their ticks for when it's turned off
        if (whole && o[0] !== whole && !(whole === "mine" && o[0] === "all")) { b.disabled = true; b.classList.add("wl-off"); }
        if (whole === "mine" && o[0] === "all") { b.disabled = true; b.classList.add("wl-off"); }
        card.appendChild(b);
      });
      if (whole) body.appendChild(el("p", "wl-p dim", whole === "all" ? "Untick Every game to pick others." : "Untick " + (mine.length ? "Only my teams" : "No " + word) + " to pick others."));
      // every league has a page, so a way past the rest (they stay off; Settings > Slate rules adds them later)
      if (!wl.ret) {
        var sk = el("button", "wl-skip wl-rest", "Skip the rest of the leagues"); sk.type = "button";
        sk.addEventListener("click", function () { wl.qi = wlQs(a).indexOf("golf"); wl.dir = 1; wlDraw(); });
        body.appendChild(sk);
      }
    } else if (id === "golf") {
      body.appendChild(el("p", "wl-p", "Pick any, or none. A tournament or race weekend goes on your slate on the days it's on."));
      EV_ORDER.map(function (k) { return [k, k === "f1" ? "f1" : "golf", EV_SPORTS[k].name]; }).forEach(function (x) {
        var b = a.sp[x[0]] = a.sp[x[0]] || {}, c = wlCard(body, x[2]);
        EV_RULES[x[0]].forEach(function (o) { c.appendChild(wlCk(o[1], o[2], !!b[o[0]], function () { if (b[o[0]]) delete b[o[0]]; else b[o[0]] = true; wlKeepScroll(); })); });
      });
    } else if (id === "wal") {
      body.appendChild(el("p", "wl-p", "A section under your slate that points out live games worth switching to, even ones that aren't on your slate. Pick any, or leave them all off."));
      var cw = wlCard(body);
      [["close", "Close finishes", "A game that's close late."], ["upset", "Upset watch", "An underdog leading late."], ["big", "Big individual nights", "Someone on the way to a huge game."]].forEach(function (o) {
        cw.appendChild(wlCk(o[1], o[2], !!a.wal[o[0]], function () { a.wal[o[0]] = !a.wal[o[0]]; wlKeepScroll(); }));
      });
    }
  }
  // the answers on one league, in a few words ("Big games · National TV · Rivalries")
  function wlAnsText(k, ans) {
    if (ans && ans.all) return "Every game";
    if (!ans || ans.mine) return "Only your teams' games";
    var on = wlAnsList(k).filter(function (o) { return o[0] !== "mine" && o[0] !== "all" && ans[o[0]]; }).map(function (o) { return o[0] === "big" && (LEAGUES[k] || {}).college ? "Top-10 teams" : o[1]; });
    return on.length ? on.join(" · ") : "Only your teams' games";
  }
  // tonight's count from a set of rules, with a given set of teams (the preview counts the admin's own rules with his own teams)
  function wlCountWith(rules, teams) {
    var kr = state.rules, kt = state.teams, n = 0;
    try { state.rules = rules; if (teams) state.teams = teams; computeSlate(); n = state.autoCount || 0; } catch (e) {}
    state.rules = kr; state.teams = kt; computeSlate();
    return n;
  }
  // the rules, in plain words: one row an answer, tap to change it
  function wlSummary(body, a) {
    var pv = wlPreview(a), isToday = state.date === todayInHome();
    body.appendChild(el("h1", "wl-h", "Your Slate rules"));
    var hd = el("div", "dv-card theme wl-cnt"); var nb = el("div", "rsum-n");
    nb.appendChild(el("b", null, String(pv.n))); nb.appendChild(el("span", null, (pv.n === 1 ? "game " : "games ") + (isToday ? "tonight" : "that day") + " from these rules"));
    hd.appendChild(nb); body.appendChild(hd);
    body.appendChild(el("p", "wl-p", "Slate builds your slate from these every day. Tap any line to change it. Settings > Slate rules has all of them later."));
    var c = wlCard(body);
    var line = function (title, text, qid) {
      var b = el("button", "wl-sr"); b.type = "button";
      var t = el("span", "wl-sr-t"); t.appendChild(el("b", null, title)); t.appendChild(el("span", null, text)); b.appendChild(t);
      var ch = el("i"); ch.appendChild(icon("more")); b.appendChild(ch);
      b.setAttribute("aria-label", title + ": " + text + ". Tap to change");
      b.addEventListener("click", function () { wlJump("q", qid); }); c.appendChild(b);
    };
    var names = []; state.teams.forEach(function (t) { var n = parseTeam(t).name; if (names.indexOf(n) === -1) names.push(n); });
    line("Your teams", names.length ? joinList(names) + ". Every game they play, and any bowl or tournament they're in." : "None yet.", "teams");
    var lgs = ORDER.filter(function (k) { return a.leagues.indexOf(k) !== -1; }).map(wlLgName);
    EV_ORDER.forEach(function (k) { if (Object.keys(a.sp[k] || {}).length) lgs.push(EV_SPORTS[k].name); });
    line("Leagues", lgs.length ? joinList(lgs) : "Only your teams' games.", "leagues");
    ORDER.forEach(function (k) { if (a.leagues.indexOf(k) !== -1 && LG_OPTS[k]) line(wlLgName(k), wlAnsText(k, a.ans[k]), "lg:" + k); });
    {
      var gl = [];
      EV_ORDER.map(function (k) { return [k, EV_SPORTS[k].name]; }).forEach(function (x) { var b = a.sp[x[0]] || {}, on = (EV_RULES[x[0]] || []).filter(function (o) { return b[o[0]]; }).map(function (o) { return o[1].toLowerCase(); }); if (on.length) gl.push(x[1] + ": " + joinList(on)); });
      line("Golf and F1", gl.length ? gl.join(". ") + "." : "None.", "golf");
    }
    var wo = [["close", "close finishes"], ["upset", "upsets"], ["big", "big nights"]].filter(function (o) { return a.wal[o[0]]; }).map(function (o) { return o[1]; });
    line("Worth a look", wo.length ? "On: " + joinList(wo) + "." : "Off.", "wal");
    if (wl.preview) wlUseCard(body, a, pv.n);
    else if (!wl.fresh) body.appendChild(el("p", "notice", "Finishing replaces the slate rules you have now."));
  }
  // the admin's preview (3.239.0, DJ): these rules beside his own, and a choice to switch to them
  function wlUseCard(body, a, n) {
    if (!isAdmin() || !wl.keep) return;
    var mineN = wlCountWith(wl.applied ? wl.keep.orig.rules : wl.keep.rules, wl.keep.teams);
    var c = el("div", "dv-card wl-use"); body.appendChild(c);
    c.appendChild(el("h2", null, wl.applied ? "These are your rules now" : "Use these as your rules?"));
    var cols = el("div", "wl-use-n");
    [[String(n), "tonight from these"], [String(mineN), "tonight from your " + (wl.applied ? "old" : "own") + " rules"]].forEach(function (x) { var d = el("div"); d.appendChild(el("b", null, x[0])); d.appendChild(el("span", null, x[1])); cols.appendChild(d); });
    c.appendChild(cols);
    c.appendChild(el("p", "wl-p", wl.applied ? "Saved when the preview closes, with your own teams. Your teams, alerts and everything else stay as they are." : "Replaces your Slate rules and Worth a look picks with these. Your own teams, alerts and everything else stay as they are. Or keep yours: nothing changes."));
    var row = el("div", "wl-use-b");
    if (!wl.applied) {
      var keep = el("button", "outline quiet", "Keep my rules"); keep.type = "button"; keep.addEventListener("click", function () { wlGo(1); });
      var use = el("button", "solid", "Use these as my rules"); use.type = "button";
      use.addEventListener("click", function () {
        wl.keep.orig = { rules: wl.keep.rules, wal: wl.keep.wal };
        wl.keep.rules = wlRules(a);
        wl.keep.wal = Object.assign({}, wl.keep.wal || {}, { on: wlWalOn(a), on2: wlWalOn(a), close: a.wal.close, upset: a.wal.upset, big: a.wal.big });
        state.rules = clone(wl.keep.rules); wl.applied = true; wlKeepScroll();
        toast("Your Slate rules are now these. Saved when the preview closes.", function () { wlUnapply(); }, 6000);
      });
      row.appendChild(keep); row.appendChild(use);
    } else {
      var undo = el("button", "outline", "Undo, keep my old rules"); undo.type = "button"; undo.addEventListener("click", wlUnapply); row.appendChild(undo);
    }
    c.appendChild(row);
  }
  function wlUnapply() {
    if (!wl.keep || !wl.keep.orig) return;
    wl.keep.rules = wl.keep.orig.rules; wl.keep.wal = wl.keep.orig.wal; wl.keep.orig = null;
    state.rules = clone(wl.keep.rules); wl.applied = false;
    if (wl.open) wlKeepScroll(); toast("Kept your old rules.");
  }
  function wlRender() {
    if (!wl.open) return;
    var a = wl.a, s = WL_STEPS[wl.step], o = $("wl");
    if (!o) { o = el("div", "wl wl2"); o.id = "wl"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Welcome to Slate"); document.body.appendChild(o); }
    o.textContent = ""; clearInterval(wl.tick); wl.tick = null;
    var qs = wlQs(a), story = s === "q";
    o.classList.toggle("wl-story", story);
    var top = el("div", "wl-top");
    var skip = el("button", "wl-skip", wl.preview ? "Close preview" : wl.fresh ? "Skip for now" : "Close"); skip.type = "button"; skip.addEventListener("click", wlSkip);
    if (story) {
      // stories (3.239.0): a bar a page across the top, the page count and a way out
      var bars = el("div", "wl-bars"); bars.setAttribute("aria-hidden", "true");
      qs.forEach(function (q, i) { bars.appendChild(el("i", i < wl.qi ? "d" : i === wl.qi ? "d now" : null)); });
      top.appendChild(bars);
      var tl = el("div", "wl-st"); tl.appendChild(el("span", "wl-mark", "Slate")); tl.appendChild(el("span", "wl-n", (wl.qi + 1) + " of " + qs.length)); tl.appendChild(skip); top.appendChild(tl);
    } else { top.appendChild(el("span", "wl-mark", "Slate")); top.appendChild(skip); }
    o.appendChild(top);
    var body = el("div", "wl-body" + (story && wl.dir ? (wl.dir > 0 ? " wl-in" : " wl-in back") : "")); o.appendChild(body); wl.dir = 0;
    if (!story) body.appendChild(wlSteps3(s === "tour" ? 3 : 2));
    // a tap on the left edge, away from any button, goes back a page, like stories
    if (story) body.addEventListener("click", function (e) { if (e.target.closest("button, input, select, a, label")) return; var r = body.getBoundingClientRect(); if (e.clientX - r.left < r.width * 0.25 && wl.qi > 0) wlGo(-1); });
    var foot = el("div", "wl-foot"); o.appendChild(foot);
    var nextFn = function () { wlGo(1); };
    var next = el("button", "solid wl-next", "Next"); next.type = "button"; next.addEventListener("click", function () { nextFn(); });
    var back = el("button", "outline quiet wl-back", "Back"); back.type = "button"; back.addEventListener("click", function () { wlGo(-1); });
    var me = ""; try { me = localStorage.getItem("slate-user-name") || ""; } catch (e) {}
    if (wl.preview) me = wl.name;

    if (s === "why") {
      // page 2 (DJ): why Slate, three things no other sports app does, the last one starting the slate rules
      body.appendChild(el("h1", "wl-h", wl.fresh && me ? "Welcome, " + me : "Create your Slate rules"));
      body.appendChild(el("p", "wl-p", "Here's what makes Slate different from other sports apps."));
      // DJ Dec 15: picked 1, 5 and 12 from a list of 12 Slate features (only things other sports apps don't do)
      [["Tonight's games, picked for you", "Every morning Slate builds your slate from every league you follow, by your own rules: your teams, big games, rivalries, prime time. No scrolling through scores.", ""],
       ["The story on tap", "Tap any game for a quick read before it starts, a recap after it ends, or the stakes while it's on.", ""],
       ["Yours, top to bottom", "Every rule, alert and setting can be changed later. Next, pick your favorite teams and the leagues you follow, then a quick tap or two for each league sets your Slate rules.", "theme"]].forEach(function (p, i) {
        var c = el("div", "dv-card wl-why" + (p[2] ? " " + p[2] : "")); var h = el("div", "wl-why-h"); h.appendChild(el("i", null, String(i + 1))); h.appendChild(el("b", null, p[0])); c.appendChild(h); c.appendChild(el("p", null, p[1])); body.appendChild(c);
      });
      next.textContent = "Start"; foot.appendChild(next);
    } else if (s === "q") {
      var qid = qs[Math.min(wl.qi, qs.length - 1)];
      wlQuestion(body, a, qid);
      if (wl.ret) next.textContent = "Back to my rules"; else if (wl.qi === qs.length - 1) next.textContent = "See my rules";
      // the one-answer pages move on by themselves; Next stays for anyone happy with what's picked
      foot.appendChild(back); foot.appendChild(next);
    } else if (s === "rules") {
      wlSummary(body, a);
      next.textContent = "Looks good"; foot.appendChild(back); foot.appendChild(next);
    } else if (s === "notify") {
      body.appendChild(el("h1", "wl-h", "Notifications"));
      body.appendChild(el("p", "wl-p", "Pick what Slate tells you about. Settings > Alerts and email has the finer choices, like quiet hours."));
      var nr = el("div", "wl-rows dv-card grp wl-q");
      nr.appendChild(wlRow("My teams", "When a game starts, gets close late or goes to overtime, and the final.", switchEl(a.notify.teams, "My teams alerts", function (v) { a.notify.teams = v; wlRender(); })));
      nr.appendChild(wlRow("Games on my slate", "When a slate game starts, gets close late or goes to overtime.", switchEl(a.notify.slate, "Slate game alerts", function (v) { a.notify.slate = v; wlRender(); })));
      nr.appendChild(wlRow("Morning brief", "One notification each morning with the day's games.", switchEl(a.notify.brief, "Morning brief", function (v) { a.notify.brief = v; wlRender(); })));
      // 3.322.0 (DJ): no morning email here; it stays in Settings > Alerts and email
      body.appendChild(nr);
      // this phone: the same switch as Settings > Notifications > This phone
      var ph = el("div", "wl-phone"), txt = el("p", "wl-p"), pb = el("button", "outline wl-phone-b", "Turn on notifications for this phone"); pb.type = "button";
      var draw = function () {
        var blocked = pushInfo.native === "denied" || (!isNativeApp() && window.Notification && Notification.permission === "denied");
        // heading for the app next (3.155.0): the app asks for notifications itself, so Safari doesn't
        if (window.slateWantsApp && window.slateWantsApp()) { txt.textContent = "You'll get these in the Slate app. It asks to send notifications the first time you open it."; pb.hidden = true; }
        else if (!pushOk()) { txt.textContent = "To get alerts on this phone, add Slate to your Home Screen (Share, then Add to Home Screen) and open it from there. Then turn them on in Settings > Alerts and email."; pb.hidden = true; }
        else if (blocked) { txt.textContent = "Notifications are blocked for Slate. Turn them on in iPhone Settings > Notifications > Slate."; pb.hidden = true; }
        else if (!pushInfo.checked) { txt.textContent = "Checking this phone…"; pb.hidden = true; }
        else if (pushInfo.on) { txt.textContent = "Alerts are on for this phone."; pb.hidden = true; }
        else { txt.textContent = "Alerts aren't on for this phone yet. Your iPhone will ask if Slate can send notifications."; pb.hidden = false; pb.textContent = pushInfo.busy ? "Turning on…" : "Turn on notifications for this phone"; }
      };
      pb.addEventListener("click", function () { if (wl.preview) { toast("In the preview this button does nothing. For a new person, the iPhone asks to allow notifications."); return; } pushTurnOn(); draw(); });
      ph.appendChild(txt); ph.appendChild(pb); body.appendChild(ph);
      pushState(); draw(); wl.tick = setInterval(draw, 700);
      foot.appendChild(back); foot.appendChild(next);
    } else {
      // step 3 (DJ): the kickoff to the app tour, which starts on the real screens when they tap Start the tour
      // 3.261.0: once DJ approves the Slate video, this page offers the video instead (tourWords in 234-tour.js)
      var tw = typeof tourWords === "function" ? tourWords() : null;
      body.appendChild(el("h1", "wl-h", tw ? tw.h : "Tour the app"));
      body.appendChild(el("p", "wl-p", tw ? tw.p : "Your slate is set. A one-minute tour shows you around on the real screens. End it any time, and take it again from Settings > Help and about."));
      var tc = el("div", "dv-card grp wl-q wl-stops");
      (tw ? tw.stops : [["Your slate", "Tonight's games, sorting, the live scoreboard and changing the day."], ["The bar at the bottom", "Explore, your slate and All games, and the pages behind the hammer."], ["Explore and Make Picks", "News on your teams, plus picks and your daily lock."], ["Search and Settings", "Find any team or player, and change anything you set up today."]]).forEach(function (p, i) {
        var r = el("div", "wl-stop"); r.appendChild(el("i", null, String(i + 1))); var t = el("div"); t.appendChild(el("b", null, p[0])); t.appendChild(el("span", null, p[1])); r.appendChild(t); tc.appendChild(r);
      });
      if (tc.children.length) body.appendChild(tc);
      next.textContent = tw ? tw.go : "Start the tour"; nextFn = function () { wlFinish(true); };
      var later = el("button", "outline quiet wl-back", tw ? tw.skip : "Skip the tour"); later.type = "button"; later.addEventListener("click", function () { wlFinish(false); }); if (tw && !tw.skip) later.hidden = true;
      // someone new on an iPhone, in Safari: the app is the last stop (3.155.0). Their slate is saved first, so the
      // app opens straight onto it after they log in, and the tour starts there on its first open
      var app = (wl.fresh || wl.preview) && window.slateWantsApp ? window.slateWantsApp() : "";
      if (wl.preview && !app) try { app = localStorage.getItem("slate-app-link") || ""; } catch (e) {}
      if (app) {
        var ap = el("div", "dv-card wl-app");
        ap.appendChild(el("h2", null, "First, get the iPhone app"));
        ap.appendChild(el("p", "wl-p", tw ? tw.app : "The tour starts the first time you open the app."));
        var ol = el("ol", "wl-app-steps");
        ["Tap Get the app. Apple opens TestFlight, its app for trying new apps. Install TestFlight if you don't have it.",
         "In TestFlight, tap Accept, then Install.",
         "Come back to this page and tap Open Slate. You'll be logged in, with your teams and slate."].forEach(function (t, i) {
          var li = el("li"); li.appendChild(el("i", null, String(i + 1))); li.appendChild(el("span", null, t)); ol.appendChild(li);
        });
        ap.appendChild(ol); body.appendChild(ap);
        next.textContent = wl.preview ? "Finish preview" : "Get the app";
        // a new tab, so the saves still in flight from this page aren't cut off
        nextFn = function () {
          if (wl.preview) { wlFinish(false); return; }
          var w = null; try { w = window.open(app, "_blank"); } catch (e) {}
          wlFinish(null); try { localStorage.setItem("slate-app-wait", "1"); } catch (e) {} appWait(app);
          if (!w) setTimeout(function () { location.href = app; }, 1500);
        };
        later = el("button", "outline quiet wl-back", "Use it here"); later.type = "button"; later.addEventListener("click", function () { wlFinish(true); });
      }
      foot.appendChild(later); foot.appendChild(next);
    }
  }

  // ---------- after "Get the app" (3.156.0): Safari waits for the app to be installed, then opens it logged in ----------
  // "Open Slate" asks the worker for a one-time ticket (/api/handoff) and opens slatedj://open#h=<ticket>; the app
  // trades it for its own key (db-shim.js slateHandoff). The screen comes back if Safari reloads, until they leave it.
  function appWait(app) {
    var o = $("app-wait");
    if (!o) { o = el("div", "wl"); o.id = "app-wait"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Open the Slate app"); document.body.appendChild(o); }
    o.textContent = ""; document.documentElement.classList.add("wl-on");
    var top = el("div", "wl-top"); top.appendChild(el("span", "wl-mark", "Slate")); top.appendChild(el("span", "wl-n", "Last step")); o.appendChild(top);
    var body = el("div", "wl-body"); o.appendChild(body);
    body.appendChild(el("h1", null, "Open Slate when it's installed"));
    body.appendChild(el("p", "wl-p", "When TestFlight shows Slate as installed, come back to this page and tap Open Slate. The app opens logged in, with your teams and your slate."));
    var go = el("button", "solid wl-app-go", "Open Slate"); go.type = "button"; body.appendChild(go);
    var hint = el("p", "wl-p dim"); hint.hidden = true; body.appendChild(hint);
    var get = el("button", "outline wl-phone-b", "Get the app from TestFlight"); get.type = "button";
    get.addEventListener("click", function () { var w = null; try { w = window.open(app, "_blank"); } catch (e) {} if (!w) location.href = app; });
    body.appendChild(get);
    go.addEventListener("click", function () {
      go.disabled = true; go.textContent = "Opening…"; hint.hidden = true;
      fetch("/api/handoff", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "new", pass: slatePass() }) })
        .then(function (r) { return r.json(); }).catch(function () { return { error: "No connection. Try again." }; })
        .then(function (j) {
          go.disabled = false; go.textContent = "Open Slate";
          if (!j || !j.t) { hint.textContent = (j && j.error) || "Couldn't open Slate. Try again."; hint.hidden = false; return; }
          var left = false, gone = function () { if (document.visibilityState === "hidden") { left = true; try { localStorage.removeItem("slate-app-wait"); } catch (e) {} } };
          document.addEventListener("visibilitychange", gone);
          location.href = "slatedj://open#h=" + j.t;
          setTimeout(function () {
            document.removeEventListener("visibilitychange", gone);
            if (!left) { hint.textContent = "Slate didn't open. Install it from TestFlight first, or update it there. You can also open Slate and log in with your passcode."; hint.hidden = false; }
          }, 2500);
        });
    });
    var foot = el("div", "wl-foot"); o.appendChild(foot);
    var stay = el("button", "outline quiet wl-back", "Use Slate here instead"); stay.type = "button";
    stay.addEventListener("click", function () { try { localStorage.removeItem("slate-app-wait"); } catch (e) {} o.remove(); document.documentElement.classList.remove("wl-on"); render(); });
    foot.appendChild(stay);
  }
  // Safari reloaded while waiting for the app: show the screen again
  (function () {
    var w = ""; try { w = localStorage.getItem("slate-app-wait") || ""; } catch (e) {}
    var app = w && slatePass() && window.slateWantsApp ? window.slateWantsApp() : "";
    if (app) setTimeout(function () { if (!$("app-wait") && !wl.open) appWait(app); }, 300);
  })();

  // ---------- a favorite team in an event: that whole event goes on the slate by default (DJ, Nov 16, 2026) ----------
  // If one of your teams plays in an event that your rules wouldn't show (events picked by hand, or that group
  // switched off), the event is switched on for you. Switching it off in Slate rules sticks (eventsOff).
  function wlFavEvents(quiet) {
    var r = state.rules; if (!r || !r.events || !r.favorites || !state.settingsLoaded || !slatePass()) return false;
    var has = function (list, k) { return (list || []).some(function (x) { return x.toLowerCase() === k; }); }, add = [];
    games().forEach(function (g) {
      if (g.custom || !isEvent(g) || !hasFav(g)) return;
      var name = eventKey(g), k = name.toLowerCase(); if (!name) return;
      if (has(r.eventsOn, k) || has(r.eventsOff, k) || has(add, k) || evNameOn(name, evGroup(name, g.league))) return;
      add.push(name);
    });
    if (!add.length) return false;
    r.eventsOn = (r.eventsOn || []).concat(add).slice(-200);
    if (!quiet) saveSettings();
    return true;
  }
  // runs whenever the day's games or the settings arrive, just before the slate is worked out
  var wlAutoAdd0 = maybeAutoAdd;
  maybeAutoAdd = function () { if (wl.preview) return; try { if (!wl.open) wlFavEvents(false); } catch (e) {} wlAutoAdd0(); };
  // during a preview nothing is saved: not the teams picked, not the slate, not notification settings
  var wlSave0 = saveSettings, wlSaveN0 = saveNotify, wlSaveL0 = saveLineup;
  saveSettings = function () { if (wl.preview) return; wlSave0(); };
  saveNotify = function () { if (wl.preview) return; wlSaveN0(); };
  saveLineup = function () { if (wl.preview) return; wlSaveL0(); };

  // ---------- who gets the walkthrough by itself: someone new ----------
  (function () {
    if (!slatePass()) return;
    var tries = 0, t = setInterval(function () {
      if (++tries > 60) { clearInterval(t); return; }
      if (!db || !uid || !state.settingsLoaded || !state.notifyLoaded) return;
      clearInterval(t);
      // read only now: on a first load the phone learns whose passcode it is while the page starts
      var me = "dj", flag = ""; try { me = localStorage.getItem("slate-user") || "dj"; flag = localStorage.getItem("slate-welcome") || ""; } catch (e) {}
      if (me === "dj") return;
      if (flag) { wlStart(true); return; }
      try { if (localStorage.getItem("slate-handed")) { localStorage.removeItem("slate-handed"); toast("You're logged in. Your teams and slate came over from Safari.", null, 5000); } } catch (e) {}
      // logging in for the first time on this phone: new if nothing of theirs has been saved yet
      var c = db.collection("data/users/" + uid);
      Promise.all([c.doc("settings").get(), c.doc("welcome").get()]).then(function (r) {
        if (!r[0].exists && !r[1].exists && !wl.open) { wlStart(true); return; }
        // set up in Safari, now in the app for the first time (3.155.0): ask for notifications once, the way the
        // walkthrough's notifications step would have
        var w = r[1].exists ? r[1].data() || {} : {}, k = "slate-push-asked";
        try { if (w.askPush && window.SLATE_NATIVE && !localStorage.getItem(k)) { localStorage.setItem(k, "1"); setTimeout(pushTurnOn, 1500); } } catch (e) {}
        // 3.209.0: set up in Safari and sent to the app, the tour the last page promised starts on the app's first open
        try { if (w.tour && window.SLATE_NATIVE && typeof tourSeen === "function" && !tourSeen() && !localStorage.getItem("slate-tour-asked")) { localStorage.setItem("slate-tour-asked", "1"); tourAfterWelcome(false, true); } } catch (e) {}
      }, function () {});
    }, 500);
  })();

  // ---------- people from before usernames pick one, once (3.213.0, DJ: "They pick one") ----------
  // Until they do, their first name works as the username at log in. "Not now" asks again the next time Slate opens.
  function unameAsk() {
    if ($("uname") || $("newpass") || $("gate") || wl.open || (typeof tour === "object" && tour.open) || $("app-wait")) { setTimeout(unameAsk, 4000); return; }
    var g = el("div", "gate"); g.id = "uname"; g.setAttribute("role", "dialog"); g.setAttribute("aria-modal", "true"); g.setAttribute("aria-label", "Pick a username");
    var box = el("form", "gate-in"); box.setAttribute("novalidate", ""); g.appendChild(box);
    box.appendChild(el("div", "gate-mark", "Slate"));
    box.appendChild(el("h1", "gate-h", "Pick a username"));
    box.appendChild(el("p", "gate-p", "Slate now logs in with a username and your passcode. Pick the username you'll use from now on. Your passcode, teams and slate stay the same."));
    var card = el("div", "dv-card gate-card"), l = el("label", "gate-f"); l.appendChild(el("span", null, "Username"));
    var f = el("input", "field"); f.type = "text"; f.setAttribute("autocomplete", "username"); f.setAttribute("autocapitalize", "none"); f.setAttribute("autocorrect", "off"); f.spellcheck = false;
    l.appendChild(f); l.appendChild(el("em", null, "3 to 20 letters or numbers. Dots and underscores are fine too.")); card.appendChild(l); box.appendChild(card);
    var err = el("p", "gate-err"); err.setAttribute("role", "alert"); err.hidden = true; box.appendChild(err);
    var go = el("button", "solid gate-go", "Save my username"); go.type = "submit"; box.appendChild(go);
    var links = el("div", "gate-links"), later = el("button", "gate-link", "Not now"); later.type = "button";
    later.addEventListener("click", function () { try { sessionStorage.setItem("slate-uname-later", "1"); } catch (e) {} g.remove(); });
    links.appendChild(later); box.appendChild(links);
    box.addEventListener("submit", function (e) {
      e.preventDefault(); var u = f.value.trim().toLowerCase().replace(/^@/, "");
      if (!/^[a-z0-9._]{3,20}$/.test(u)) { err.textContent = "Pick a username of 3 to 20 letters or numbers (dots and underscores are fine too)."; err.hidden = false; f.focus(); return; }
      go.disabled = true; go.textContent = "Saving…"; err.hidden = true;
      fetch("/api/username", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: slatePass(), user: u }) })
        .then(function (r) { return r.json(); }).catch(function () { return { error: "No connection. Try again." }; })
        .then(function (j) {
          go.disabled = false; go.textContent = "Save my username";
          if (!j || !j.ok) { err.textContent = (j && j.error) || "Couldn't save. Try again."; err.hidden = false; return; }
          try { localStorage.setItem("slate-username", j.user); } catch (e) {}
          g.remove(); acctRows(); toast("Your username is " + j.user + ". Use it with your passcode to log in.", null, 6000);
        });
    });
    document.body.appendChild(g);
    setTimeout(function () { try { f.focus(); } catch (e) {} }, 100);
  }
  function unameCheck() {
    var have = "", later = ""; try { have = localStorage.getItem("slate-username") || ""; later = sessionStorage.getItem("slate-uname-later") || ""; } catch (e) {}
    if (have || later || !slatePass() || !window.SLATE_SELF) return;
    // the open Duo runs a copy of Slate in each pane: ask in the right one only
    var hc = document.documentElement.classList; if (hc.contains("in-pane") && !hc.contains("pn-right")) return;
    fetch("/api/whoami", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: slatePass() }) })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (j) {
        if (!j || !j.id) return;
        if (j.picked) { try { localStorage.setItem("slate-username", j.user); } catch (e) {} acctRows(); return; }
        if (j.picked === false) unameAsk();
      });
  }
  setTimeout(unameCheck, 3000);

  // ---------- DJ makes his own passcode (3.303.0) ----------
  // Asked at each start until it's made ("Not now" waits for the next start); later from Settings > Account. The phone
  // switches to the new passcode only after the server has logged in with it, and hands it to the app's Keychain.
  function ownPass() { try { return localStorage.getItem("slate-user") === "dj" && slatePass() ? localStorage.getItem("slate-own-pass") || "" : ""; } catch (e) { return ""; } }
  function pwAsk(asked) {
    if ($("newpass")) return;
    if (asked && ($("uname") || $("gate") || wl.open || (typeof tour === "object" && tour.open) || $("app-wait"))) { setTimeout(function () { pwAsk(true); }, 4000); return; }
    var g = el("div", "gate"); g.id = "newpass"; g.setAttribute("role", "dialog"); g.setAttribute("aria-modal", "true"); g.setAttribute("aria-label", "Make your own passcode");
    var box = el("form", "gate-in"); box.setAttribute("novalidate", ""); g.appendChild(box);
    box.appendChild(el("div", "gate-mark", "Slate"));
    box.appendChild(el("h1", "gate-h", ownPass() === "1" ? "Change your passcode" : "Make your own passcode"));
    box.appendChild(el("p", "gate-p", "Pick one you'll remember. You'll log in with it from now on. Your teams, slate and settings stay the same."));
    var card = el("div", "dv-card gate-card"), un = ""; try { un = localStorage.getItem("slate-username") || ""; } catch (e) {}
    var fld = function (label, auto, hint) {
      var l = el("label", "gate-f"), i = el("input", "field"); l.appendChild(el("span", null, label));
      i.type = auto === "username" ? "text" : "password"; i.setAttribute("autocomplete", auto); i.setAttribute("autocapitalize", "none"); i.setAttribute("autocorrect", "off"); i.spellcheck = false;
      l.appendChild(i); if (hint) l.appendChild(el("em", null, hint)); card.appendChild(l); return i;
    };
    if (un) { var ui = fld("Username", "username"); ui.value = un; ui.readOnly = true; }  // shown so a password app saves the pair
    var a = fld("New passcode", "new-password", "At least 8 characters. A few words together is easy to remember."), b = fld("Type it again", "new-password");
    var sl = el("label", "gate-show"), sc = el("input"); sc.type = "checkbox"; sc.addEventListener("change", function () { a.type = b.type = sc.checked ? "text" : "password"; });
    sl.appendChild(sc); sl.appendChild(el("span", null, "Show passcode")); card.appendChild(sl); box.appendChild(card);
    var err = el("p", "gate-err"); err.setAttribute("role", "alert"); err.hidden = true; box.appendChild(err);
    var go = el("button", "solid gate-go", "Save my passcode"); go.type = "submit"; box.appendChild(go);
    var links = el("div", "gate-links"), later = el("button", "gate-link", asked ? "Not now" : "Cancel"); later.type = "button";
    later.addEventListener("click", function () { if (asked) try { sessionStorage.setItem("slate-pw-later", "1"); } catch (e) {} g.remove(); });
    links.appendChild(later); box.appendChild(links);
    var say = function (t, f) { go.disabled = false; go.textContent = "Save my passcode"; err.textContent = t; err.hidden = false; if (f) f.focus(); };
    var send = function (path, body) { return fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).catch(function () { return { error: "No connection. Try again." }; }); };
    box.addEventListener("submit", function (e) {
      e.preventDefault(); if (go.disabled) return; var v = a.value;
      if (v.length < 8 || v !== v.trim()) { say("Use at least 8 characters, with no space at the start or end.", a); return; }
      if (v !== b.value) { say("The two don't match. Type it again.", b); return; }
      go.disabled = true; go.textContent = "Saving…"; err.hidden = true;
      send("/api/password", { pass: slatePass(), next: v }).then(function (j) {
        if (!j || !j.ok) { say((j && j.error) || "Couldn't save. Try again."); return; }
        return send("/api/whoami", { pass: v }).then(function (w) {
          if (!w || w.id !== "dj") { say("Saved, but Slate couldn't log in with it just now. This phone keeps your old passcode, which still works. Try again."); return; }
          try { localStorage.setItem("slate-pass", v); localStorage.setItem("slate-own-pass", "1"); } catch (x) { say("This phone couldn't save it. Your old passcode still works here."); return; }
          nativePost({ t: "pass", pass: v });
          g.remove(); acctRows(); toast("Your new passcode is on. Save it in your Passwords app too.", null, 7000);
        });
      });
    });
    document.body.appendChild(g);
  }
  function pwCheck(n) {
    var hc = document.documentElement.classList; if (!window.SLATE_SELF || (hc.contains("in-pane") && !hc.contains("pn-right"))) return;
    var later = ""; try { later = sessionStorage.getItem("slate-pw-later") || ""; } catch (e) {}
    if (later || ownPass() === "1") return;
    if (ownPass() === "0") pwAsk(true); else if (n) setTimeout(function () { pwCheck(n - 1); }, 4000);  // the answer comes with the log-in check at the start
  }
  setTimeout(function () { pwCheck(3); }, 3500);

  // ---------- Settings > Account: the walkthrough, invites (DJ), log out ----------
  var inv = { list: [], link: "", busy: false, err: "", app: "", editApp: false };
  function invCall(body) {
    body.pass = slatePass();
    return fetch("/api/invite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (j) { j = j || {}; if (typeof j.app === "string") { inv.app = j.app; try { localStorage.setItem("slate-app-link", j.app); } catch (e) {} } return j; }, function () { return { error: "No connection. Try again." }; });
  }
  function invSheet() {
    var bd = $("sheet-invite");
    if (!bd) { bd = el("div", "sheet-backdrop"); bd.id = "sheet-invite"; bd.addEventListener("click", function (e) { if (e.target === bd) bd.classList.remove("open"); }); document.body.appendChild(bd); }
    bd.textContent = ""; bd.classList.add("open");
    var sh = el("div", "sheet inv"); bd.appendChild(sh);
    sh.appendChild(el("h3", null, "Invite someone"));
    sh.appendChild(el("p", "inv-p", inv.app ? "Make a link and text it. On their iPhone it sets up their account, walks them through their teams and slate rules, then gets them the app. A link works once and lasts 7 days. Everyone you invite gets 10 Slate summaries a day."
      : "Make a link and send it. They pick their own name and passcode, then get the welcome walkthrough. A link works once and lasts 7 days. Everyone you invite gets 10 Slate summaries a day."));
    if (inv.link) {
      var box = el("div", "inv-link"); box.appendChild(el("span", null, inv.link)); sh.appendChild(box);
      var acts = el("div", "inv-acts");
      var share = el("button", "solid", navigator.share ? "Send the link" : "Copy the link"); share.type = "button";
      share.addEventListener("click", function () {
        var copy = function () { try { navigator.clipboard.writeText(inv.link).then(function () { toast("Link copied"); }, function () { toast("Couldn't copy. Press and hold the link to copy it."); }); } catch (e) { toast("Press and hold the link to copy it."); } };
        if (navigator.share) navigator.share({ title: "Slate", text: inv.app ? "Here's your invite to Slate, my sports app. Open it on your iPhone: it sets up your account and gets you the app. The link works once." : "Here's your invite to Slate, my sports app. It works once.", url: inv.link }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
      });
      acts.appendChild(share);
      var again = el("button", "outline quiet", "Make another"); again.type = "button"; again.addEventListener("click", function () { inv.link = ""; invSheet(); }); acts.appendChild(again);
      sh.appendChild(acts);
      sh.appendChild(el("p", "inv-p dim", "This is the only time the link is shown, so send it now."));
    } else {
      var note = el("input", "field"); note.type = "text"; note.placeholder = "Who's it for? (optional)"; note.maxLength = 30; note.setAttribute("aria-label", "Who's it for"); sh.appendChild(note);
      var mkb = el("button", "solid", inv.busy ? "Making…" : "Make an invite link"); mkb.type = "button"; mkb.disabled = inv.busy;
      mkb.addEventListener("click", function () {
        inv.busy = true; inv.err = ""; var nt = note.value; invSheet();
        invCall({ action: "new", note: nt }).then(function (j) {
          inv.busy = false;
          if (j.code) { inv.link = location.origin + "/#invite=" + j.code; inv.list = j.list || []; } else inv.err = j.error || "Couldn't make a link. Try again.";
          invSheet();
        });
      });
      sh.appendChild(mkb);
      if (inv.err) { var er = el("p", "gate-err", inv.err); er.setAttribute("role", "alert"); sh.appendChild(er); }
    }
    if (inv.list.length) {
      var h = el("div", "sec"); h.appendChild(el("h2", null, "Invites")); sh.appendChild(h);
      var list = el("div", "inv-list");
      inv.list.forEach(function (v) {
        var row = el("div", "inv-row"), t = el("div");
        var when = ""; try { when = new Date(v.at).toLocaleDateString("en-US", { month: "short", day: "numeric" }); } catch (e) {}
        t.appendChild(el("b", null, v.state === "used" ? (v.name || "Someone") + " signed up" : v.note || "Invite"));
        t.appendChild(el("span", null, (v.state === "used" ? "Used" : v.state === "open" ? "Waiting" : v.state === "expired" ? "Ran out" : "Locked") + " · made " + when + (v.state === "used" && v.note ? " for " + v.note : "")));
        row.appendChild(t);
        if (v.state !== "used") {
          var cx = el("button", "outline quiet", v.state === "open" ? "Cancel" : "Remove"); cx.type = "button";
          cx.addEventListener("click", function () { cx.disabled = true; invCall({ action: "cancel", k: v.k }).then(function (j) { if (j.list) inv.list = j.list; invSheet(); }); });
          row.appendChild(cx);
        }
        list.appendChild(row);
      });
      sh.appendChild(list);
    }
    invAppRow(sh);
    var done = el("button", "outline quiet inv-done", "Done"); done.type = "button"; done.addEventListener("click", function () { bd.classList.remove("open"); }); sh.appendChild(done);
  }
  // the iPhone app's public TestFlight link (3.155.0): pasted in once, then every invite ends with "Get the app"
  function invAppRow(sh) {
    var h = el("div", "sec"); h.appendChild(el("h2", null, "iPhone app link")); sh.appendChild(h);
    if (inv.app && !inv.editApp) {
      var row = el("div", "inv-row"), t = el("div");
      t.appendChild(el("b", null, "Invites end with Get the app")); t.appendChild(el("span", null, inv.app.replace(/^https:\/\//, "")));
      row.appendChild(t);
      var ch = el("button", "outline quiet", "Change"); ch.type = "button"; ch.addEventListener("click", function () { inv.editApp = true; invSheet(); }); row.appendChild(ch);
      sh.appendChild(row); return;
    }
    sh.appendChild(el("p", "inv-p dim", "Paste Slate's public TestFlight link (App Store Connect > TestFlight > your external group > Public Link). Then someone opening an invite on an iPhone gets the app at the end. Without it, they use Slate in Safari."));
    var f = el("input", "field"); f.type = "url"; f.placeholder = "https://testflight.apple.com/join/…"; f.value = inv.app || ""; f.setAttribute("aria-label", "TestFlight public link"); f.setAttribute("autocapitalize", "off"); f.setAttribute("autocorrect", "off"); sh.appendChild(f);
    var acts = el("div", "inv-acts");
    var sv = el("button", "solid", "Save the link"); sv.type = "button";
    sv.addEventListener("click", function () {
      sv.disabled = true; sv.textContent = "Saving…";
      invCall({ action: "applink", url: f.value.trim() }).then(function (j) {
        if (j.ok) { inv.app = j.app || ""; inv.editApp = false; toast(inv.app ? "Invites now end with Get the app" : "App link removed"); invSheet(); }
        else { sv.disabled = false; sv.textContent = "Save the link"; toast(j.error || "Couldn't save. Try again.", null, 6000); }
      });
    });
    acts.appendChild(sv);
    if (inv.editApp) { var cx = el("button", "outline quiet", "Cancel"); cx.type = "button"; cx.addEventListener("click", function () { inv.editApp = false; invSheet(); }); acts.appendChild(cx); }
    sh.appendChild(acts);
  }
  // admin-only rows (invites, People, the new user preview): shown to an admin, and the server checks every one of
  // their actions again (whoIs in worker/index.js)
  // the preview straight away, without the sign-up page (admin only; scripts/shots.py uses it for the story pages)
  window.slateWelcomePreview = function (nm) { if (isAdmin()) wlStart(true, true, nm || ""); };
  function isAdmin() { return !!(window.slateIsAdmin && window.slateIsAdmin()); }
  var ppl = { list: null, busy: false };
  function acctPeople() {
    var box = $("acct-people"); if (!box) return;
    box.textContent = "";
    if (!ppl.list) { box.appendChild(el("p", "hint", ppl.busy ? "Loading…" : "Couldn't load the list. Open this page again to retry.")); return; }
    if (!ppl.list.length) { box.appendChild(el("p", "hint", "No one else has an account yet.")); return; }
    ppl.list.forEach(function (u) {
      var r = el("div", "optrow"), t = el("div"), when = "";
      try { if (u.at) when = new Date(u.at).toLocaleDateString("en-US", { month: "short", day: "numeric" }); } catch (e) {}
      t.appendChild(el("b", null, u.name));
      t.appendChild(el("span", null, (u.via === "invite" ? "Joined by invite" + (when ? " " + when : "") : u.via === "app" ? "Joined in the app" + (when ? " " + when : "") : "Added by you") + " · " + u.today + " of " + u.cap + " Slate summaries today"));
      r.appendChild(t);
      if (u.admin) { r.appendChild(el("span", "acct-tag", "Admin")); box.appendChild(r); return; }
      var b = el("button", "outline quiet", "Remove"); b.type = "button";
      b.addEventListener("click", function () {
        if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to remove"; setTimeout(function () { delete b.dataset.sure; b.textContent = "Remove"; }, 4000); return; }
        b.disabled = true; b.textContent = "Removing…";
        invCall({ action: "remove", id: u.id }).then(function (j) { if (j.people) { ppl.list = j.people; toast(u.name + " can't log in any more"); } else toast(j.error || "Couldn't remove. Try again."); acctPeople(); });
      });
      r.appendChild(b); box.appendChild(r);
    });
    box.appendChild(el("p", "hint", "Removing someone takes away their passcode, so they can't log in or use Slate summaries. To let them back in, send a new invite."));
  }
  function acctLoadPeople() {
    if (!$("acct-people") || ppl.busy) return;
    ppl.busy = true; acctPeople();
    invCall({ action: "list" }).then(function (j) { ppl.busy = false; if (j.people) ppl.list = j.people; if (j.list) inv.list = j.list; acctPeople(); });
  }
  // ---- Sign in with Google (3.95.0): Connect ties Google to this profile, so it can open on any phone without the
  // passcode. Nothing about the profile changes. The Google part runs in Safari (db-shim.js slateGoogle, google.html). ----
  var gst = { state: "", email: "", msg: "" };
  function gCall(op) {
    return fetch("/api/google/" + op, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: slatePass() }) })
      .then(function (r) { return r.json(); }).catch(function () { return { error: "No connection. Try again." }; });
  }
  function acctGoogle() {
    var box = $("acct-google"); if (!box) return;
    if (!gst.state) { gst.state = "load"; gCall("status").then(function (j) { gst.state = j.linked ? "linked" : "off"; gst.email = j.email || ""; gst.apple = !!j.apple; gst.appleEmail = j.appleEmail || ""; acctGoogle(); }); }
    box.textContent = "";
    var r = el("div", "optrow acct-g"), t = el("div");
    t.appendChild(el("b", null, gst.state === "linked" ? "Google connected" : "Sign in with Google"));
    t.appendChild(el("span", null, gst.msg || (gst.state === "linked"
      ? gst.email + ". On a new phone, tap Sign in with Google on the log-in page. Your passcode still works too."
      : gst.state === "wait" ? (window.slateCanApple && window.slateCanApple() ? "Finish signing in with Google…" : "Finish in Safari, then come back here.")
      : "Connect your Google account so Slate opens on any phone without a passcode. Your teams, rules, favorites and alerts stay as they are.")));
    r.appendChild(t);
    if (gst.state === "load") { box.appendChild(r); return; }
    var b = el("button", "outline quiet", gst.state === "linked" ? "Disconnect" : gst.state === "wait" ? "Waiting…" : "Connect"); b.type = "button";
    if (gst.state === "wait") b.disabled = true;
    b.addEventListener("click", function () {
      if (gst.state === "linked") {
        if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again"; setTimeout(function () { delete b.dataset.sure; b.textContent = "Disconnect"; }, 4000); return; }
        b.disabled = true; gCall("unlink").then(function (j) { if (j.ok) { gst.state = "off"; gst.email = ""; toast("Google disconnected. Your passcode still works."); } else toast(j.error || "Couldn't disconnect. Try again."); acctGoogle(); });
        return;
      }
      b.disabled = true; gst.msg = "";
      window.slateGoogle("link", function (j) {
        if (j.opened) { gst.state = "wait"; acctGoogle(); return; }
        if (j.ok) { gst.state = "linked"; gst.email = j.email || ""; toast("Google is connected"); }
        else { gst.state = "off"; gst.msg = j.error === "cancel" ? "" : j.error || "Couldn't connect. Try again."; }
        acctGoogle();
      });
    });
    r.appendChild(b); box.appendChild(r);
    // Sign in with Apple (3.114.0): in the app (Apple's own sheet), or shown as connected anywhere
    if (!(window.slateCanApple && window.slateCanApple()) && !gst.apple) return;
    var ra = el("div", "optrow"), ta = el("div");
    ta.appendChild(el("b", null, gst.apple ? "Apple connected" : "Sign in with Apple"));
    ta.appendChild(el("span", null, gst.amsg || (gst.apple ? (gst.appleEmail || "Your Apple ID") + ". On a new phone, tap Sign in with Apple on the log-in page." : "Connect your Apple ID the same way. Everything you've set up stays.")));
    ra.appendChild(ta);
    var ba = el("button", "outline quiet", gst.apple ? "Disconnect" : "Connect"); ba.type = "button";
    ba.addEventListener("click", function () {
      if (gst.apple) {
        if (!ba.dataset.sure) { ba.dataset.sure = "1"; ba.textContent = "Tap again"; setTimeout(function () { delete ba.dataset.sure; ba.textContent = "Disconnect"; }, 4000); return; }
        ba.disabled = true;
        fetch("/api/google/unlink", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: slatePass(), p: "apple" }) }).then(function (x) { return x.json(); }).catch(function () { return {}; })
          .then(function (j) { if (j.ok) { gst.apple = false; gst.appleEmail = ""; toast("Apple disconnected. Your passcode still works."); } else toast(j.error || "Couldn't disconnect. Try again."); acctGoogle(); });
        return;
      }
      ba.disabled = true; gst.amsg = "";
      window.slateApple("link", function (j) {
        if (j.ok) { gst.apple = true; gst.appleEmail = j.email || ""; toast("Apple is connected"); }
        else gst.amsg = j.error === "cancel" ? "" : j.error || "Couldn't connect. Try again.";
        acctGoogle();
      });
    });
    ra.appendChild(ba); box.appendChild(ra);
  }
  // back from Google in this same tab (the website): say so once
  try { if (sessionStorage.getItem("slate-google-done")) { sessionStorage.removeItem("slate-google-done"); setTimeout(function () { toast("Google is connected"); }, 800); } } catch (e) {}
  function acctRows() {
    var slot = $("acct-slot"); if (!slot || !window.SLATE_SELF) return;
    slot.textContent = "";
    var me = "dj", name = ""; try { me = localStorage.getItem("slate-user") || "dj"; name = localStorage.getItem("slate-user-name") || ""; } catch (e) {}
    var signed = !!slatePass(), wrap = el("div", "acct"); wrap.id = "acct";
    var head = function (t) { var h = el("div", "sec"); h.appendChild(el("h2", null, t)); wrap.appendChild(h); };
    var row = function (title, line, label, fn) {
      var r = el("div", "optrow"), t = el("div"); t.appendChild(el("b", null, title)); t.appendChild(el("span", null, line)); r.appendChild(t);
      var b = el("button", "outline quiet", label); b.type = "button"; b.addEventListener("click", fn); r.appendChild(b); wrap.appendChild(r);
    };
    head("This phone");
    var uname = ""; try { uname = localStorage.getItem("slate-username") || ""; } catch (e) {}
    if (signed) row("Logged in as " + (me === "dj" ? "DJ" : name || me), "Username: " + (uname || me) + ". Log out to use a different account on this phone.", "Log out", function () {
      var b = this; if (b.dataset.sure) { if (window.slateLogOut) window.slateLogOut(); return; }
      b.dataset.sure = "1"; b.textContent = "Tap again to log out"; setTimeout(function () { delete b.dataset.sure; b.textContent = "Log out"; }, 4000);
    });
    else row("Not logged in", "This phone is just looking. Log in to save teams, rules and alerts.", "Log in", function () { if (window.slateAskPass) window.slateAskPass(); });
    if (signed && ownPass()) row("Your passcode", ownPass() === "1" ? "You made your own." : "You're still on the first one. Make one you'll remember.", ownPass() === "1" ? "Change" : "Make my own", function () { pwAsk(false); });
    if (signed && window.slateGoogle) { var gb = el("div"); gb.id = "acct-google"; wrap.appendChild(gb); }
    if (signed) {
      head("Welcome");
      row("Set up my Slate again", "Pick your teams and rebuild your slate rules from the setup questions. Nothing changes until the last page.", "Start", function () { wlStart(false); });
    }
    if (signed && isAdmin()) {
      head("Admin");  // only DJ's account sees this part (3.175.0)
      row("Try the new user setup", "See sign-up and the welcome exactly as a new person does, starting blank. Nothing is saved and your slate doesn't change.", "Try it", function () {
        if (window.slatePreviewSignup) window.slatePreviewSignup(function (nm) { wlStart(true, true, nm); }); else wlStart(true, true, "");
      });
      row("Invite someone", "One link to text: their account, their slate and the iPhone app.", "Invite", function () {
        inv.link = ""; inv.err = ""; invSheet(); invCall({ action: "list" }).then(function (j) { if (j.list) { inv.list = j.list; if ($("sheet-invite") && $("sheet-invite").classList.contains("open")) invSheet(); } if (j.people) { ppl.list = j.people; acctPeople(); } });
      });
      var pb = el("div", "acct-people"); pb.id = "acct-people"; wrap.appendChild(pb);
    }
    slot.appendChild(wrap);
    acctGoogle();
    if (state.setPage === "account") acctLoadPeople();
  }
  (function () { var b = document.querySelector('#view-settings [data-open="account"]'); if (b) b.addEventListener("click", function () { ppl.list = ppl.list || null; acctLoadPeople(); }); })();
  // drawn at once, then again when the phone knows whose passcode it is (a first load finds out while the page starts)
  acctRows();
  (function () { var n = 0, t = setInterval(function () { if (db || ++n > 40) { clearInterval(t); acctRows(); } }, 500); })();
