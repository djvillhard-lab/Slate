  // ---------- learning from what you add to your slate and what you take off (4.23.0) ----------
  // DJ (Dec 30, 2026): "Slate should learn from the user what they add to the slate, but also what they remove! This would be
  // valuable in suggestions to the user and helping them with their perfect slate rules."
  // Two uses. Suggestions: every add and every take-off teaches the same features a thumb does (185-thumbs.js). Slate rules:
  // ideas to accept (never changed by itself): turn off or narrow a rule whose games you keep taking off, widen or add one that
  // fits what you add by hand, star a team you keep adding.
  // To say "you took off 6 of the last 8" Slate also has to know what you kept: HAB.days counts, once per day the app is
  // open, how many games each rule put on your slate that you left there (your account's `slatekept`, last 30 days).
  var HAB = { days: {}, loaded: false, ok: false, t: null, saveT: null };
  var HAB_DAYS = 30, HAB_MIN = 4, HAB_MIN_DAYS = 3, HAB_SHARE = 0.6;   // at least 4 games over 3 days, and 60% of what the rule picked
  function habLoad() {
    if (!db || !uid || HAB.loaded || !slatePass()) return;
    HAB.loaded = true;
    db.collection("data/users/" + uid).doc("slatekept").get().then(function (sn) {
      HAB.days = Object.assign({}, (sn.exists && (sn.data() || {}).days) || {}, HAB.days); HAB.ok = true; habSoon(); ssgLines();
    }, function () { HAB.loaded = false; });
  }
  // which one rule choice put this game on: "nba:national", "ncaam:ranked:any" (the loosest kind that fits it), "ev:<group>",
  // "nba:+" when several did. "" for your teams and players: taking one of those off says nothing about a rule
  function habKey(g) {
    var r = state.rules || RULE_DEFAULTS;
    if (!g || g.custom || (r.favorites && hasFav(g)) || (r.players !== false && followedIn(g).length)) return "";
    var b = lgRules(g.league), ev = r.events && eventOn(g);
    var on = b.all ? ["all"] : (LG_OPTS[g.league] || []).filter(function (k) { return b[k] && MATCH[k](g, b[k]); });
    if (!on.length) return ev ? "ev:" + evGroup(eventKey(g), g.league) : "";
    if (ev || on.length > 1) return g.league + ":+";
    var k = on[0]; if (!CHOICES[k]) return g.league + ":" + k;
    return g.league + ":" + k + ":" + (MATCH[k](g, "both") ? "both" : k === "ranked" && MATCH[k](g, "top10") ? "top10" : "any");
  }
  // counts today's kept games a few seconds after the slate is drawn; saved only when the counts change
  function habSoon() { if (state.date === todayInHome() && !HAB.t) HAB.t = setTimeout(function () { HAB.t = null; habCount(); }, 4000); }
  function habCount() {
    if (!HAB.ok || state.date !== todayInHome() || !state.lineupLoaded || !state.settingsLoaded || state.settingsOld || state.slateStatus !== "ready") return;
    if (!SLATE_PARTS.every(function (k) { return k in (state.slateParts || {}); })) return;
    var n = {}, map = {}; games().forEach(function (g) { map[g.id] = g; });
    state.slateIds.forEach(function (id) { var k = map[id] && state.ruleMatch[id] && habKey(map[id]); if (k) n[k] = (n[k] || 0) + 1; });
    var ord = function (o) { return JSON.stringify(Object.keys(o || {}).sort().map(function (k) { return [k, o[k]]; })); };
    if (HAB.days[state.date] && ord(HAB.days[state.date]) === ord(n)) return;
    HAB.days[state.date] = n;
    var keep = {}; Object.keys(HAB.days).sort().slice(-HAB_DAYS).forEach(function (d) { keep[d] = HAB.days[d]; }); HAB.days = keep;
    clearTimeout(HAB.saveT);
    HAB.saveT = setTimeout(function () { db.collection("data/users/" + uid).doc("slatekept").set({ v: 1, days: HAB.days }).then(null, function () {}); }, 2500);
  }
  // rule key -> { off, on, days }: games you took off and games you left on, over the days Slate counted
  function habTally() {
    var t = {}, cut = shiftDate(todayInHome(), -HAB_DAYS), today = todayInHome();
    var at = function (k) { return t[k] || (t[k] = { off: 0, on: 0, d: {} }); };
    Object.keys(HAB.days).forEach(function (d) { if (d >= cut && d <= today) Object.keys(HAB.days[d]).forEach(function (k) { at(k).on += HAB.days[d][k]; }); });
    uniq(ACT.log.filter(function (e) { return e.a === "remove" && e.by && HAB.days[e.d] && e.d >= cut && e.d <= today; })).forEach(function (e) { var x = at(e.by); x.off++; x.d[e.d] = 1; });
    return t;
  }
  function habSum(t, test) {
    var o = { off: 0, on: 0, d: {} };
    Object.keys(t).forEach(function (k) { if (test(k)) { o.off += t[k].off; o.on += t[k].on; Object.keys(t[k].d).forEach(function (d) { o.d[d] = 1; }); } });
    o.n = o.off + o.on; o.bad = o.off >= HAB_MIN && Object.keys(o.d).length >= HAB_MIN_DAYS && o.off / o.n >= HAB_SHARE; return o;
  }
  function habSkips() { var s = {}; actRecent(365).forEach(function (e) { if (e.a === "skiprule") s[e.k] = 1; }); return s; }
  // rules whose games you keep taking off: [{ k, title, why, btn, no, run }]. run() changes state.rules only
  function habCuts() {
    if (!ACT.loaded || !HAB.ok) return [];
    var t = habTally(), skip = habSkips(), out = [], r = state.rules;
    var words = function (s) { return "You took off " + s.off + " of the last " + s.n + " games"; };
    Object.keys(r.by || {}).forEach(function (lg) {
      var b = r.by[lg], name = (LEAGUES[lg] || {}).name || lg, had = out.length;
      if (!b.all) (LG_OPTS[lg] || []).forEach(function (key) {
        var v = b[key], pre = lg + ":" + key; if (!v) return;
        var all = habSum(t, function (k) { return k === pre || k.indexOf(pre + ":") === 0; });
        // only the loosest kind it lets in is the trouble: narrow the rule instead of dropping it
        var kind = CHOICES[key] && (v === "any" ? "any" : v === "big" ? "top10" : ""), to = v === "any" && key === "ranked" ? "big" : "both";
        if (kind && !skip["cut:" + pre + ":" + to]) {
          var low = habSum(t, function (k) { return k === pre + ":" + kind; }), high = habSum(t, function (k) { return k !== pre + ":" + kind && k.indexOf(pre + ":") === 0; });
          if (low.bad && !high.bad) {
            out.push({ k: "cut:" + pre + ":" + to, title: "Narrow " + name + " to: " + optShort(lg, key, to), btn: "Narrow it", no: "Leave it", done: name + " narrowed",
              why: words(low) + " this would leave out.", run: function () { state.rules.by[lg][key] = to; } });
            return;
          }
        }
        if (all.bad && !skip["cut:" + pre]) out.push({ k: "cut:" + pre, title: "Turn off " + name + ": " + optShort(lg, key, v), btn: "Turn off", no: "Leave it on", done: "Rule off: " + name + ", " + optShort(lg, key, v),
          why: words(all) + " that only this rule picked.", run: function () { var c = state.rules.by[lg]; if (!c) return; delete c[key]; if (!Object.keys(c).length) delete state.rules.by[lg]; } });
      });
      // no single choice to blame (every game, or games several choices picked): show the league's rule instead
      var tot = habSum(t, function (k) { return k.indexOf(lg + ":") === 0; });
      if (out.length === had && tot.bad && !skip["cut:" + lg]) out.push({ k: "cut:" + lg, title: "Pick fewer " + name + " games", btn: "Choose which", no: "Leave it", why: words(tot) + " your " + name + " rule picked.", open: "lg:" + lg });
    });
    if (r.events) Object.keys(t).forEach(function (k) {
      if (k.indexOf("ev:") !== 0 || skip["cut:" + k]) return;
      var gid = k.slice(3), s = habSum(t, function (x) { return x === k; }), nm = (EV_SPORT[gid.split(":")[0]] ? EV_SPORT[gid.split(":")[0]] + ": " : "") + (EV_CAT[gid] || "Other events");
      if (!s.bad || !evGroupOn(gid)) return;
      out.push({ k: "cut:" + k, title: "Turn off " + nm, btn: "Turn off", no: "Leave it on", done: "Off: " + nm, why: words(s) + " that only this Big events group picked.", run: function () {
        var q = state.rules, sp = gid.split(":")[0]; q.eventGroups = Object.assign({}, q.eventGroups || {}); q.eventGroups[gid] = false;
        q.eventsOn = (q.eventsOn || []).filter(function (n) { return evGroup(n, sp === "soccer" ? "epl" : sp) !== gid; });
      } });
    });
    return out;
  }
  // teams you keep adding by hand that aren't starred
  function habTeams(adds) {
    if (!state.rules.favorites) return [];
    var skip = habSkips(), n = {};
    adds.forEach(function (e) { ["away", "home"].forEach(function (sd) { var t = e[sd]; if (!t || isFav(t, e.league) || e.league === "intl") return; var k = e.league + "|" + t; (n[k] = n[k] || { lg: e.league, team: t, n: 0 }).n++; }); });
    return Object.keys(n).map(function (k) { return n[k]; }).filter(function (x) { return x.n >= 3 && !skip["star:" + x.lg + ":" + x.team]; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 2).map(function (x) {
        var L = LEAGUES[x.lg] || {}; x.k = "star:" + x.lg + ":" + x.team; x.title = "Star " + x.team + (L.college ? " (" + (L.tag || L.name) + ")" : ""); x.btn = "Star them"; x.no = "No thanks"; x.done = "★ Added " + x.team + " to my teams";
        x.why = "You added " + x.n + " of their games by hand in the last 30 days. Starred teams go on your slate every time."; x.star = 1;
        x.run = function () { if (!isFav(x.team, x.lg)) state.teams.push(colEntry(x.team, x.lg)); };
        return x;
      });
  }
  // what a rule change does to the day showing, tried on a copy: "That's 4 fewer games tonight."
  function habEffect(run) {
    if (isPastDay() || !state.lineupLoaded) return "";
    var keep = state.rules, was = state.slateIds.length, n = was;
    state.rules = clone(keep); try { run(); computeSlate(); n = state.slateIds.length; } catch (e) {} finally { state.rules = keep; computeSlate(); }
    var d = n - was; return d ? " That's " + Math.abs(d) + (d > 0 ? " more" : " fewer") + (Math.abs(d) === 1 ? " game " : " games ") + whenWord() + "." : "";
  }
  function habSkip(k) { actPush([{ a: "skiprule", k: k, t: new Date().toISOString() }]); }
  // one idea's card, on the Slate rules page and at the top of the Suggestions sheet. after(): redraw what it sits in
  function habCard(s, after) {
    var c = el("div", "sugg-r"), tx = el("div", "sugg-rt"), wy = el("span", "sugg-why"), bt = el("div", "sugg-bt");
    tx.appendChild(el("b", null, s.title)); wy.appendChild(icon("sparkle")); wy.appendChild(el("span", null, s.why + (s.run && !s.star ? habEffect(s.run) : ""))); tx.appendChild(wy); c.appendChild(tx);
    var on = el("button", "sugg-on", s.btn), no = el("button", "sugg-x", s.no); on.type = no.type = "button";
    on.addEventListener("click", function () {
      if (s.open) { if ($("sheet-ssg")) ssgClose(); if (state.view !== "rules") { openSub("rules"); state.rulesMain = 1; } rlOpen(s.open); return; }
      if (!state.settingsLoaded) { toast("Still loading. Try again in a moment."); return; }
      var rules = clone(state.rules), teams = state.teams.slice(), cut = s.k.indexOf("cut:") === 0;
      s.run(); if (cut) habSkip(s.k);   // turned back on later, it isn't suggested off again from the same games
      rulesChanged(); if (after) after();
      toast(s.done, function () { state.rules = rules; state.teams = teams; if (cut) actDrop(function (e) { return e.a === "skiprule" && e.k === s.k; }); rulesChanged(); if (after) after(); });
    });
    no.addEventListener("click", function () { habSkip(s.k); keepScroll(render); if (after) after(); });
    bt.appendChild(on); bt.appendChild(no); c.appendChild(bt); return c;
  }
  // your adds and take-offs as thumbs (185-thumbs.js): an add counts like a thumbs up, a take-off like a thumbs down
  function habThumbs() {
    return uniq(ACT.log.concat(ACT.loaded ? [] : ACT.pending).filter(function (e) { return (e.a === "add" || e.a === "remove") && e.id; }).slice().reverse())
      .map(function (e) { return Object.assign({}, e, { v: e.a === "add" ? 1 : -1, tag: "", nat: natFor(e) ? 1 : 0 }); });
  }
