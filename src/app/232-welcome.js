  // ---------- welcome walkthrough, slate rules built from questions, invites, the Account rows in Settings (3.55.0) ----------
  // 3.212.0 (DJ: "redesign the user welcome to be of the same design as the Explore page"): three steps. 1, make an account
  // (the sign-up page, src/boot/db-shim.js). 2, create your Slate rules: why Slate, favorite teams by league, a run of
  // questions, then the rules in plain words, then notifications. 3, tour the app (234-tour.js). Notes: docs/pages/welcome.md.
  // New people get it once; Settings > Account runs it again. Every answer is a rule Slate already has (wlRules), so
  // Settings > Slate rules can change all of it afterwards.
  var wl = { open: false, step: 0, qi: 0, fresh: false, a: null, q: "", tick: null, tlg: "", cf: "", ret: false };
  var WL_STEPS = ["why", "teams", "q", "rules", "notify", "tour"];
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
  // what a league's games start as when it's first picked: a good mix (about 8 games on a busy night)
  var WL_START = { ncaaf: { ranked: "top10", national: true }, ncaam: { ranked: "top10", national: true }, ncaaw: { ranked: "top10" }, nfl: { prime: true, division: true }, nba: { national: true, top: true }, nhl: { national: true, top: true }, wnba: { national: true, top: true }, mlb: { national: true, winning: true },
    epl: { bigsix: "any", top: true }, ucl: { bigclubs: "any", knockout: true }, uel: { bigclubs: "any" }, facup: { bigsix: "any" }, mls: { top: true }, laliga: { top: true }, seriea: { top: true }, bundesliga: { top: true }, ligue1: { top: true }, intl: { usa: true, bignations: "both" } };
  // the questions: one a screen, each only when it applies
  var WL_QLG = [
    { id: "ncaaf", lgs: ["ncaaf"] }, { id: "hoops", lgs: ["ncaam", "ncaaw"] }, { id: "nfl", lgs: ["nfl"] }, { id: "pro", lgs: ["nba", "wnba", "nhl"] }, { id: "mlb", lgs: ["mlb"] },
    { id: "europe", lgs: ["epl", "ucl", "uel", "facup", "laliga", "seriea", "bundesliga", "ligue1"] }, { id: "mlsintl", lgs: ["mls", "intl"] }
  ];
  function wlQs(a) {
    var out = ["sports"];
    if (WL_SPORTS.some(function (s) { return a.sports[s[0]] && WL_SP_LG[s[0]]; })) out.push("leagues");
    WL_QLG.forEach(function (q) { if (q.lgs.some(function (k) { return a.leagues.indexOf(k) !== -1; })) out.push(q.id); });
    out.push("events");
    if (a.sports.golf || a.sports.f1) out.push("golf");
    return out.concat(["max", "after", "wal"]);
  }
  // the answers → slate rules
  function wlRules(a) {
    var by = {}, sp = {};
    a.leagues.forEach(function (k) { var b = normLg(k, a.by[k] || {}); if (b) by[k] = b; });
    [["golf", "golf"], ["wgolf", "golf"], ["f1", "f1"]].forEach(function (x) { var b = a.sp[x[0]]; if (a.sports[x[1]] && b && Object.keys(b).length) sp[x[0]] = clone(b); });
    var r = { v: 2, tvg: 1, favorites: true, events: a.events !== "none", eventMode: a.events === "all" ? "all" : "pick", eventGroups: {}, eventsOn: [], eventsOff: [], after: a.after, max: a.max, by: by, sports: sp };
    // every event: only from the sports they follow (no Winter Classic for someone who didn't pick hockey)
    if (a.events === "all") {
      var sports = {}; a.leagues.forEach(function (k) { sports[evSport(k)] = 1; });
      state.teams.forEach(function (t) {
        var p = parseTeam(t), tm = teamByName(p.name); if (!tm) return;
        if (tm.lg === "College") (p.lg ? [p.lg] : COL_KEYS).forEach(function (k) { sports[k] = 1; });
        else { var lk = WL_TEAM_LG[tm.lg]; if (lk) sports[evSport(lk)] = 1; }
      });
      Object.keys(EV_CAT).forEach(function (gid) { if (!sports[gid.split(":")[0]]) r.eventGroups[gid] = false; });
    }
    if (a.events === "pick") Object.keys(a.evg).forEach(function (gid) { if (a.evg[gid]) r.eventGroups[gid] = true; });
    return normRules(r);
  }
  // their teams' sports and leagues start picked (until they change those questions themselves)
  function wlFromTeams(a) {
    var on = {};
    state.teams.forEach(function (t) {
      var p = parseTeam(t), tm = teamByName(p.name); if (!tm) return;
      if (tm.lg === "College") (p.lg ? [p.lg] : ["ncaaf", "ncaam"]).forEach(function (k) { on[k] = 1; });
      else if (WL_TEAM_LG[tm.lg]) on[WL_TEAM_LG[tm.lg]] = 1;
    });
    Object.keys(on).forEach(function (k) {
      if (!a.touched.sports) a.sports[wlSportOf(k)] = true;
      if (!a.touched.leagues && a.leagues.indexOf(k) === -1) wlLgSet(a, k, true);
    });
  }
  function wlLgSet(a, k, on) {
    var i = a.leagues.indexOf(k);
    if (on && i === -1) { a.leagues.push(k); if (!a.by[k]) a.by[k] = clone(WL_START[k] || {}); }
    if (!on && i !== -1) a.leagues.splice(i, 1);
  }
  // preview (DJ, Settings > Account > Try the new user setup): the same walkthrough a new person gets, starting blank,
  // with every save switched off (the wrappers below) and DJ's own teams put back when it closes
  function wlStart(fresh, preview, name) {
    wl.preview = !!preview; wl.name = name || ""; wl.keep = preview ? { teams: state.teams.slice(), wal: state.walRules } : null;
    var a = { sports: {}, leagues: [], by: {}, sp: {}, events: "all", evg: {}, max: 8, after: 0, wal: { close: false, upset: false, big: false }, touched: {}, notify: { teams: true, slate: true, brief: true } };
    if (fresh) state.teams = [];  // a new person starts with no teams, not DJ's
    else {
      // running it again: start from what they have now
      var r = state.rules || normRules(), by = r.by || {};
      Object.keys(by).forEach(function (k) { if (wlSportOf(k)) { a.leagues.push(k); a.by[k] = clone(by[k]); a.sports[wlSportOf(k)] = true; } });
      a.sp = clone(r.sports || {}); if (a.sp.golf || a.sp.wgolf) a.sports.golf = true; if (a.sp.f1) a.sports.f1 = true;
      var groups = Object.keys(r.eventGroups || {}).filter(function (g) { return r.eventGroups[g]; });
      a.events = !r.events ? "none" : r.eventMode !== "pick" ? "all" : groups.length ? "pick" : "mine";
      groups.forEach(function (g) { a.evg[g] = true; });
      a.max = r.max; a.after = r.after;
      var wr = typeof walRules === "function" ? walRules() : null; if (wr && wr.on) a.wal = { close: wr.close, upset: wr.upset, big: wr.big };
      a.touched = { sports: true, leagues: true };
      var mp = (typeof meInfo === "object" && meInfo.p) || {};
      var n = state.notify; a.notify = { email: !!mp.on, emailWas: !!mp.on, addr: mp.email || "", teams: !!(n.enabled && n.reminders.myTeams), slate: !!(n.enabled && n.reminders.lineup), brief: !!(n.enabled && n.brief.on) };
    }
    wl.a = a; wl.fresh = !!fresh; wl.step = 0; wl.qi = 0; wl.q = ""; wl.tlg = ""; wl.cf = ""; wl.ret = false; wl.open = true; state.menuOpen = false;
    document.documentElement.classList.add("wl-on");
    wlRender();
  }
  function wlClose() {
    wl.open = false; clearInterval(wl.tick); wl.tick = null;
    document.documentElement.classList.remove("wl-on");
    var o = $("wl"); if (o) o.remove();
    if (wl.preview) { state.teams = wl.keep.teams; state.walRules = wl.keep.wal; wl.keep = null; wl.preview = false; computeSlate(); return; }
    try { localStorage.removeItem("slate-welcome"); } catch (e) {}
  }
  function wlMarkDone(extra) {
    if (!db || !uid || !slatePass()) return;
    var body = Object.assign({ done: new Date().toISOString(), v: SLATE_VERSION }, extra || {});
    db.collection("data/users/" + uid).doc("welcome").set(body).then(function () {}, function () {});
  }
  // leave without finishing: a new person keeps the starting rules and the teams they picked, and isn't asked again
  function wlSkip() {
    var fresh = wl.fresh, pv = wl.preview; wlClose();
    if (pv) { render(); toast("Preview closed. Nothing was saved."); return; }
    if (fresh) { if (!state.rules) state.rules = normRules(); saveSettings(); wlMarkDone({ skipped: true }); toast("Skipped. Settings > Account has the setup when you want it.", null, 5000); }
    render();
  }
  // the last page: save everything, then the tour (3.212.0: every new person, not only DJ; the card on the slate is still DJ's draft)
  function wlFinish(takeTour) {
    var a = wl.a, go = function () { if (takeTour && typeof tourAfterWelcome === "function") tourAfterWelcome(!!wl.preview, true); };
    if (wl.preview) { wlClose(); render(); toast(takeTour ? "That's the new user setup. Nothing was saved. Here's the tour a new person gets." : "That's the new user setup. Nothing was saved, and your own slate is unchanged.", null, 6000); if (takeTour) tourAfterWelcome(true, true); return; }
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
    if (typeof meCall === "function" && (a.notify.email || a.notify.emailWas)) {
      var patch = a.notify.email ? { action: "save", on: true, email: String(a.notify.addr || "").trim(), tz: meTz() } : { action: "save", on: false, tz: meTz() };
      if (a.notify.email && !a.notify.emailWas) patch.time = "07:00";
      meCall(patch).then(function (j) { meInfo.loaded = true; meInfo.p = j.prefs; meDraw(); }, function (e) { toast("Morning email wasn't saved: " + e.message, null, 6000); });
    }
    var wantsAlerts = a.notify.teams || a.notify.slate || a.notify.brief;
    wlMarkDone({ answers: { sports: Object.keys(a.sports).filter(function (k) { return a.sports[k]; }), leagues: a.leagues.slice(), events: a.events, max: a.max, after: a.after }, askPush: !!(wantsAlerts && window.slateWantsApp && window.slateWantsApp()), tour: !!(wl.fresh && takeTour !== false) });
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
    if (s === "teams" && d > 0) wlFromTeams(a);
    if (s === "notify" && d > 0 && a.notify.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(a.notify.addr || "").trim())) { toast("Type your email address, or turn Morning email off."); var f = document.querySelector("#wl .wl-email"); if (f) f.focus(); return; }
    // came here from the rules page to change one answer: Next goes straight back
    if (wl.ret) { wl.ret = false; if (d > 0) { wl.step = WL_STEPS.indexOf("rules"); wlDraw(); return; } }
    if (s === "q") { var qs = wlQs(a); if (wl.qi + d >= 0 && wl.qi + d < qs.length) { wl.qi += d; wlDraw(); return; } }
    wl.step = Math.max(0, Math.min(WL_STEPS.length - 1, wl.step + d)); wl.q = "";
    if (WL_STEPS[wl.step] === "q") wl.qi = d > 0 ? 0 : wlQs(a).length - 1;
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
    ["Make an account", "Create your Slate rules", "Tour the app"].forEach(function (t, i) { var li = el("li", i + 1 === on ? "on" : i + 1 < on ? "done" : null); li.appendChild(el("i", null, String(i + 1))); li.appendChild(el("span", null, t)); st.appendChild(li); });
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
      if (wl.open && WL_STEPS[wl.step] === "teams" && wl.tlg === lg) wlRender();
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
  function wlTeamsStep(body) {
    body.appendChild(el("h1", "wl-h", "Your favorite teams"));
    body.appendChild(el("p", "wl-p", "Every game your teams play goes on your slate, at any hour. Pick a league to see its teams."));
    var chips = el("div", "wl-chips"); chips.setAttribute("role", "tablist"); chips.setAttribute("aria-label", "Leagues");
    WL_TLG.forEach(function (L) {
      var on = wl.tlg === L[0], b = el("button", "wl-chip" + (on ? " on" : ""), L[1]); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", on ? "true" : "false");
      b.addEventListener("click", function () {
        wl.tlg = on ? "" : L[0]; wl.cf = ""; wl.q = ""; wlRender();
        // bring its teams up, with the league row's last line still in view
        var bd = document.querySelector("#wl .wl-body"), cd = document.querySelector("#wl .wl-tcard"); if (bd && cd && wl.tlg) bd.scrollTop = Math.max(0, cd.offsetTop - bd.offsetTop - 64);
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

  // ---------- the slate rules questions ----------
  function wlQTitle(id, a) {
    var lgs = (WL_QLG.filter(function (q) { return q.id === id; })[0] || {}).lgs;
    if (lgs) { var on = lgs.filter(function (k) { return a.leagues.indexOf(k) !== -1; }).map(wlLgName); if (id === "europe" && on.length > 2) return "European soccer: which matches?"; return joinList(on) + ": which " + (lgs.some(function (k) { return SOCCER[k]; }) ? "matches?" : "games?"); }
    return { sports: "Which sports do you watch?", leagues: "Which leagues?", events: "Tournaments, bowls, rivalries and finals", golf: "Golf and F1", max: "How many games on a busy night?", after: "Earliest start time", wal: "Worth a look: live games that get good" }[id] || "";
  }
  // the one-of-a-kind choices (pick one of each) get a line each, so the rows don't all repeat the same words
  var WL_CH_SUB = {
    ranked: { both: "Two Top 25 teams.", top10: "At least one team in the top 10.", any: "At least one Top 25 team." },
    bigsix: { both: "Two of Arsenal, Chelsea, Liverpool, Man City, Man United and Spurs.", any: "At least one of the Big Six." },
    bigclubs: { both: "Two of Real Madrid, Barcelona, Bayern, PSG, Man City, Liverpool and the like.", any: "At least one of Europe's giants." },
    bignations: { both: "Two of Argentina, Brazil, France, England, Spain and the like.", any: "At least one big nation." }
  };
  // a league's choices from the Slate rules page's own wording (180-worth-a-look.js optInfo)
  function wlLeagueOpts(card, a, k) {
    var b = a.by[k] = a.by[k] || {};
    (LG_OPTS[k] || []).forEach(function (key) {
      var inf = optInfo(k, key);
      if (inf.c) inf.c.forEach(function (ch) {
        card.appendChild(wlCk(ch[1], (WL_CH_SUB[key] || {})[ch[0]] || inf.p, b[key] === ch[0], function () { if (b[key] === ch[0]) delete b[key]; else b[key] = ch[0]; wlKeepScroll(); }));
      });
      else card.appendChild(wlCk(inf.t, inf.p, !!b[key], function () { if (b[key]) delete b[key]; else b[key] = true; wlKeepScroll(); }));
    });
  }
  function wlQuestion(body, a, id) {
    var radio = function (card, list, cur, set) { card.setAttribute("role", "radiogroup"); list.forEach(function (o) { card.appendChild(wlCk(o[1], o[2], cur === o[0], function () { set(o[0]); wlKeepScroll(); }, true)); }); };
    body.appendChild(el("h1", "wl-h", wlQTitle(id, a)));
    var lgq = WL_QLG.filter(function (q) { return q.id === id; })[0];
    if (id === "sports") {
      body.appendChild(el("p", "wl-p", "Pick any. The next questions are only about these. Your teams' sports are already picked."));
      var c = wlCard(body);
      WL_SPORTS.forEach(function (s) {
        c.appendChild(wlCk(s[1], s[0] === "golf" ? "Men's and women's tours." : s[0] === "f1" ? "Formula 1 race weekends." : (WL_SP_LG[s[0]] || []).map(function (x) { return x[1]; }).join(", "), !!a.sports[s[0]], function () {
          a.touched.sports = true; a.sports[s[0]] = !a.sports[s[0]];
          var lgs = WL_SP_LG[s[0]] || [];
          if (!a.sports[s[0]]) lgs.forEach(function (x) { wlLgSet(a, x[0], false); });
          else if (lgs.length === 1) wlLgSet(a, lgs[0][0], true);  // hockey, baseball: one league, picked with the sport
          wlKeepScroll();
        }));
      });
    } else if (id === "leagues") {
      body.appendChild(el("p", "wl-p", "Slate looks at these for the best games, beyond your own teams."));
      WL_SPORTS.forEach(function (s) {
        if (!a.sports[s[0]] || !WL_SP_LG[s[0]]) return;
        var c = wlCard(body, s[1]);
        WL_SP_LG[s[0]].forEach(function (x) { c.appendChild(wlCk(x[1], "", a.leagues.indexOf(x[0]) !== -1, function () { a.touched.leagues = true; wlLgSet(a, x[0], a.leagues.indexOf(x[0]) === -1); wlKeepScroll(); })); });
      });
    } else if (lgq) {
      body.appendChild(el("p", "wl-p", "Pick any. A game needs just one of these to make your slate. Your teams' games always count."));
      var mine = lgq.lgs.filter(function (k) { return a.leagues.indexOf(k) !== -1; });
      mine.forEach(function (k) { var c = wlCard(body, mine.length > 1 ? wlLgName(k) : ""); wlLeagueOpts(c, a, k); });
    } else if (id === "events") {
      body.appendChild(el("p", "wl-p", "Bowl games, conference tournaments, the NBA Cup, derbies, playoffs and finals. Each one goes on your slate whole."));
      var ce = wlCard(body);
      radio(ce, [["all", "All of them", "Every big event in the sports you follow."], ["mine", "Only ones my teams play in", "When one of your teams is in it, the whole event goes on your slate."], ["pick", "Let me pick", "Choose the kinds of events below."], ["none", "None", "Only games your other rules pick."]], a.events, function (v) { a.events = v; });
      if (a.events === "pick") {
        var sp = {}; a.leagues.forEach(function (k) { sp[evSport(k)] = 1; });
        var gids = Object.keys(EV_CAT).filter(function (g) { return sp[g.split(":")[0]]; });
        if (!gids.length) body.appendChild(el("p", "wl-p dim", "Pick a league first, and its events show here."));
        else {
          var cg = wlCard(body, "Which events");
          gids.forEach(function (g) { var s = g.split(":")[0]; cg.appendChild(wlCk(EV_CAT[g], EV_SPORT[s] || s, !!a.evg[g], function () { a.evg[g] = !a.evg[g]; wlKeepScroll(); })); });
        }
      }
    } else if (id === "golf") {
      body.appendChild(el("p", "wl-p", "Pick any. A tournament or race weekend goes on your slate on the days it's on."));
      [["golf", "golf", "Golf"], ["wgolf", "golf", "Women's golf"], ["f1", "f1", "F1"]].forEach(function (x) {
        if (!a.sports[x[1]]) return;
        var b = a.sp[x[0]] = a.sp[x[0]] || {}, c = wlCard(body, x[2]);
        EV_RULES[x[0]].forEach(function (o) { c.appendChild(wlCk(o[1], o[2], !!b[o[0]], function () { if (b[o[0]]) delete b[o[0]]; else b[o[0]] = true; wlKeepScroll(); })); });
      });
    } else if (id === "max") {
      body.appendChild(el("p", "wl-p", "The most games your slate shows on a busy night. Your teams' games never count against it."));
      radio(wlCard(body), [[4, "4 games", "Just the very best."], [6, "6 games", ""], [8, "8 games", "A good mix."], [10, "10 games", ""], [0, "No limit", "Every game your rules pick."]], a.max, function (v) { a.max = v; });
    } else if (id === "after") {
      body.appendChild(el("p", "wl-p", "Skip games that start before this. Your teams' games always count, whenever they start."));
      radio(wlCard(body), [[0, "Any time", "Afternoon games too."], [17, "5 PM", ""], [18, "6 PM", ""], [19, "7 PM", ""], [20, "8 PM", ""]], a.after, function (v) { a.after = v; });
    } else if (id === "wal") {
      body.appendChild(el("p", "wl-p", "A section under your slate that points out live games worth switching to, even ones that aren't on your slate. Pick any, or leave them all off."));
      var cw = wlCard(body);
      [["close", "Close finishes", "A game that's close late."], ["upset", "Upset watch", "An underdog leading late."], ["big", "Big individual nights", "Someone on the way to a huge game."]].forEach(function (o) {
        cw.appendChild(wlCk(o[1], o[2], !!a.wal[o[0]], function () { a.wal[o[0]] = !a.wal[o[0]]; wlKeepScroll(); }));
      });
    }
  }
  // the rules, in plain words: one row an answer, tap to change it
  function wlSummary(body, a) {
    var pv = wlPreview(a), isToday = state.date === todayInHome();
    body.appendChild(el("h1", "wl-h", "Your Slate rules"));
    var hd = el("div", "dv-card theme wl-cnt"); var nb = el("div", "rsum-n");
    nb.appendChild(el("b", null, String(pv.n))); nb.appendChild(el("span", null, (pv.n === 1 ? "game " : "games ") + (isToday ? "today" : "that day") + " from these rules"));
    hd.appendChild(nb); body.appendChild(hd);
    body.appendChild(el("p", "wl-p", "Slate builds your slate from these every day. Tap any line to change it. Settings > Slate rules has all of them later."));
    var c = wlCard(body);
    var line = function (title, text, step, qid) {
      var b = el("button", "wl-sr"); b.type = "button";
      var t = el("span", "wl-sr-t"); t.appendChild(el("b", null, title)); t.appendChild(el("span", null, text)); b.appendChild(t);
      var ch = el("i"); ch.appendChild(icon("more")); b.appendChild(ch);
      b.setAttribute("aria-label", title + ": " + text + ". Tap to change");
      b.addEventListener("click", function () { wlJump(step, qid); }); c.appendChild(b);
    };
    var names = []; state.teams.forEach(function (t) { var n = parseTeam(t).name; if (names.indexOf(n) === -1) names.push(n); });
    line("Your teams", names.length ? joinList(names) + ". Every game they play." : "None yet.", "teams");
    var sp = WL_SPORTS.filter(function (s) { return a.sports[s[0]]; }).map(function (s) { return s[1]; });
    line("Sports", sp.length ? joinList(sp) : "None picked.", "q", "sports");
    ORDER.forEach(function (k) {
      if (a.leagues.indexOf(k) === -1) return;
      var b = normLg(k, a.by[k] || {}) || {}, ph = (LG_OPTS[k] || []).filter(function (key) { return b[key]; }).map(function (key) { return optShort(k, key, b[key]); });
      var q = (WL_QLG.filter(function (x) { return x.lgs.indexOf(k) !== -1; })[0] || {}).id;
      line(wlLgName(k), b.all ? "Every game" : ph.length ? ph.join(" · ") : "Only your teams' games", "q", q);
    });
    var evNames = Object.keys(a.evg).filter(function (g) { return a.evg[g]; }).map(function (g) { return (EV_SPORT[g.split(":")[0]] || "") + " " + EV_CAT[g].toLowerCase(); });
    line("Big events", a.events === "all" ? "All of them, in the sports you follow." : a.events === "mine" ? "Only ones your teams play in." : a.events === "none" ? "None." : evNames.length ? joinList(evNames) + "." : "None picked yet.", "q", "events");
    if (a.sports.golf || a.sports.f1) {
      var gl = [];
      [["golf", "Golf"], ["wgolf", "Women's golf"], ["f1", "F1"]].forEach(function (x) { var b = a.sp[x[0]] || {}, on = (EV_RULES[x[0]] || []).filter(function (o) { return b[o[0]]; }).map(function (o) { return o[1].toLowerCase(); }); if (on.length && a.sports[x[0] === "f1" ? "f1" : "golf"]) gl.push(x[1] + ": " + joinList(on)); });
      line("Golf and F1", gl.length ? gl.join(". ") + "." : "Nothing picked yet.", "q", "golf");
    }
    line("Busy nights", a.max ? "Up to " + a.max + " games, plus your teams." : "No limit.", "q", "max");
    line("Earliest start", a.after ? fmtHour(a.after) + ", except your teams." : "Any time.", "q", "after");
    var wo = [["close", "close finishes"], ["upset", "upsets"], ["big", "big nights"]].filter(function (o) { return a.wal[o[0]]; }).map(function (o) { return o[1]; });
    line("Worth a look", wo.length ? "On: " + joinList(wo) + "." : "Off.", "q", "wal");
    if (wl.preview) body.appendChild(el("p", "notice", "This is a preview. Your own rules stay as they are."));
    else if (!wl.fresh) body.appendChild(el("p", "notice", "Finishing replaces the slate rules you have now."));
  }
  function wlRender() {
    if (!wl.open) return;
    var a = wl.a, s = WL_STEPS[wl.step], o = $("wl");
    if (!o) { o = el("div", "wl wl2"); o.id = "wl"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Welcome to Slate"); document.body.appendChild(o); }
    o.textContent = ""; clearInterval(wl.tick); wl.tick = null;
    var top = el("div", "wl-top"); top.appendChild(el("span", "wl-mark", "Slate"));
    var qs = wlQs(a), where = s === "q" ? "Question " + (wl.qi + 1) + " of " + qs.length : "";
    var skip = el("button", "wl-skip", wl.preview ? "Close preview" : wl.fresh ? "Skip for now" : "Close"); skip.type = "button"; skip.addEventListener("click", wlSkip);
    top.appendChild(skip); o.appendChild(top);
    var body = el("div", "wl-body"); o.appendChild(body);
    body.appendChild(wlSteps3(s === "tour" ? 3 : 2));
    if (where) { var wb = el("div", "wl-where"); wb.appendChild(el("span", null, where)); if (s === "q") { var bar = el("i"); bar.style.width = Math.round((wl.qi + 1) / qs.length * 100) + "%"; var tr = el("b"); tr.appendChild(bar); wb.appendChild(tr); } body.appendChild(wb); }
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
      [["It tells you what to watch", "Other apps show every score. Slate picks the games worth your time every day, from every league you follow, and puts them on one page: your slate.", ""],
       ["Live, only where it counts", "Scores, play by play and box scores for your games, where to watch each one, and Worth a look when another game gets good.", ""],
       ["Your rules, your slate", "You decide what makes a game worth watching: your teams, ranked matchups, prime time, rivalries, a start time that fits your night. Pick your favorite teams first, then a few quick questions set your Slate rules.", "theme"]].forEach(function (p, i) {
        var c = el("div", "dv-card wl-why" + (p[2] ? " " + p[2] : "")); var h = el("div", "wl-why-h"); h.appendChild(el("i", null, String(i + 1))); h.appendChild(el("b", null, p[0])); c.appendChild(h); c.appendChild(el("p", null, p[1])); body.appendChild(c);
      });
      next.textContent = "Pick my teams"; foot.appendChild(next);
    } else if (s === "teams") {
      wlTeamsStep(body); foot.appendChild(back); foot.appendChild(next);
      next.textContent = wl.ret ? "Back to my rules" : "Next: a few questions";
    } else if (s === "q") {
      var qid = qs[Math.min(wl.qi, qs.length - 1)];
      wlQuestion(body, a, qid);
      var pv = wlPreview(a), lv = el("p", "wl-live"); lv.appendChild(el("b", null, String(pv.n))); lv.appendChild(document.createTextNode((pv.n === 1 ? " game" : " games") + " on " + (state.date === todayInHome() ? "today's" : "that day's") + " slate so far"));
      body.appendChild(lv);
      if (wl.ret) next.textContent = "Back to my rules"; else if (wl.qi === qs.length - 1) next.textContent = "See my rules";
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
      // the morning email (Settings > Email me my slate): the same switch, with the address asked for here
      if (typeof meCall === "function") {
        nr.appendChild(wlRow("Morning email", "Your slate by email every morning at 7: games, channels and last night's results.", switchEl(a.notify.email, "Morning email", function (v) { a.notify.email = v; wlRender(); if (v) { var f = document.querySelector("#wl .wl-email"); if (f) f.focus(); } })));
        if (a.notify.email) {
          var em = el("input", "field wl-email"); em.type = "email"; em.placeholder = "Your email address"; em.value = a.notify.addr || ""; em.setAttribute("autocomplete", "email"); em.setAttribute("autocapitalize", "off"); em.setAttribute("aria-label", "Your email address");
          em.addEventListener("input", function () { a.notify.addr = em.value; });
          nr.appendChild(em);
          nr.appendChild(el("p", "wl-p dim", "Only used for this email. Change the time or turn it off in Settings."));
        }
      }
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
      body.appendChild(el("h1", "wl-h", "Tour the app"));
      body.appendChild(el("p", "wl-p", "Your slate is set. A one-minute tour shows you around on the real screens. End it any time, and take it again from Settings > Help and about."));
      var tc = el("div", "dv-card grp wl-q wl-stops");
      [["Your slate", "Tonight's games, sorting, the live scoreboard and changing the day."], ["The bar at the bottom", "Explore, your slate and All games, and the pages behind the hammer."], ["Explore and Make Picks", "News on your teams, plus picks and your daily lock."], ["Search and Settings", "Find any team or player, and change anything you set up today."]].forEach(function (p, i) {
        var r = el("div", "wl-stop"); r.appendChild(el("i", null, String(i + 1))); var t = el("div"); t.appendChild(el("b", null, p[0])); t.appendChild(el("span", null, p[1])); r.appendChild(t); tc.appendChild(r);
      });
      body.appendChild(tc);
      next.textContent = "Start the tour"; nextFn = function () { wlFinish(true); };
      var later = el("button", "outline quiet wl-back", "Skip the tour"); later.type = "button"; later.addEventListener("click", function () { wlFinish(false); });
      // someone new on an iPhone, in Safari: the app is the last stop (3.155.0). Their slate is saved first, so the
      // app opens straight onto it after they log in, and the tour starts there on its first open
      var app = (wl.fresh || wl.preview) && window.slateWantsApp ? window.slateWantsApp() : "";
      if (wl.preview && !app) try { app = localStorage.getItem("slate-app-link") || ""; } catch (e) {}
      if (app) {
        var ap = el("div", "dv-card wl-app");
        ap.appendChild(el("h2", null, "First, get the iPhone app"));
        ap.appendChild(el("p", "wl-p", "The tour starts the first time you open the app."));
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
    if ($("uname") || $("gate") || wl.open || (typeof tour === "object" && tour.open) || $("app-wait")) { setTimeout(unameAsk, 4000); return; }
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
    sh.appendChild(el("p", "inv-p", inv.app ? "Make a link and text it. On their iPhone it sets up their account, walks them through their teams and slate rules, then gets them the app. A link works once and lasts 7 days. Everyone you invite gets 10 Claude summaries a day."
      : "Make a link and send it. They pick their own name and passcode, then get the welcome walkthrough. A link works once and lasts 7 days. Everyone you invite gets 10 Claude summaries a day."));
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
      t.appendChild(el("span", null, (u.via === "invite" ? "Joined by invite" + (when ? " " + when : "") : u.via === "app" ? "Joined in the app" + (when ? " " + when : "") : "Added by you") + " · " + u.today + " of " + u.cap + " Claude summaries today"));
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
    box.appendChild(el("p", "hint", "Removing someone takes away their passcode, so they can't log in or use Claude summaries. To let them back in, send a new invite."));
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
    var me = ""; try { me = localStorage.getItem("slate-user") || ""; } catch (e) {}
    var r = el("div", "optrow acct-g"), t = el("div");
    t.appendChild(el("b", null, gst.state === "linked" ? "Google connected" : "Sign in with Google"));
    t.appendChild(el("span", null, gst.msg || (gst.state === "linked"
      ? gst.email + (me === "dj" ? ". Your own phone keeps logging in with your passcode for now." : ". On a new phone, tap Sign in with Google on the log-in page. Your passcode still works too.")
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
    ta.appendChild(el("span", null, gst.amsg || (gst.apple ? (gst.appleEmail || "Your Apple ID") + (me === "dj" ? ". Your own phone keeps logging in with your passcode for now." : ". On a new phone, tap Sign in with Apple on the log-in page.") : "Connect your Apple ID the same way. Everything you've set up stays.")));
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
