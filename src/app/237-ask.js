  // ---- Ask Slate (3.330.0, DJ, Dec 29, 2026): questions and requests typed in Search ----
  // A tap on Ask Slate sends the words to /api/ask (worker/ask.js), which answers only with a plan: which game, rule, change or
  // stat is meant. Everything shown is worked out here from the person's own rules (the same tests the slate uses) or comes from
  // ESPN's numbers. Changes wait for a tap and can be undone. What Slate can't answer can be sent to DJ through Send feedback.
  // Notes: docs/pages/search.md.
  var ASK = { q: "", busy: false, err: "", res: null, done: null, sent: "", all: false, seq: 0 };
  // sample questions (4.14.0, DJ: "Those are just examples"): made from the day's real games, the person's teams and what their
  // rules leave out, each one of a kind Slate can answer. They change with the day.
  function askExamples() {
    var out = [], day = Number(state.date.slice(8)) || 0, gs = visibleGames(), mine = lineupGames().filter(function (g) { return !g.custom; }), of = function (a, k) { return a[(day + (k || 0)) % a.length]; };
    if (mine.length) out.push("Why is " + askNames(of(mine)).replace(" @ ", " at ") + " on my slate?");
    var up = gs.filter(function (g) { return status(g).kind === "upcoming"; }), when = " " + askWhen();
    if (gs.some(function (g) { return status(g).kind === "live"; })) out.push("Which games are close right now?");
    else if (up.some(function (g) { return g.awayRank && g.homeRank; })) out.push("Which ranked teams play each other" + when + "?");
    else if (up.some(function (g) { return (g.tv || []).indexOf("ESPN") !== -1; })) out.push("What games are on ESPN" + when + "?");
    var tm = myTeamList().filter(function (t) { return BX_SPORT[t.lg]; }); if (tm.length) out.push("When do the " + of(tm).name + " play next?");
    var on = askOnRules(), off = ORDER.filter(function (k) { return LG_OPTS[k] && on.indexOf("lg:" + k) === -1 && gs.some(function (g) { return g.league === k; }); });
    if (off.length) out.push("What would every " + LEAGUES[of(off)].name + " game add to my slate?");
    out.push(of(["Make the text bigger", "Which alerts do I have on?", "Tell me about close finishes", "Hide scores so nothing gets spoiled"]));
    var st = { nba: ["steals", "assist-to-turnover ratio", "blocks", "triple-doubles"], nfl: ["sacks", "passer rating", "rushing yards"], nhl: ["goals", "save percentage", "power play goals"], mlb: ["home runs", "ERA", "stolen bases"], epl: ["goals", "assists"], ncaaf: ["rushing yards", "passing yards"], ncaam: ["points a game", "rebounds a game"] };
    var sl = Object.keys(st).filter(function (k) { return gs.some(function (g) { return g.league === k; }); }); if (sl.length) { var k = of(sl, 1); out.push("Who leads " + ((SOCCER[k] || k === "ncaaf" || k === "ncaam") ? (k === "epl" ? "the " : "") + LEAGUES[k].name.replace(/^College/, "college").replace(/Football$|Hoops$/, function (x) { return x.toLowerCase(); }) : "the " + LEAGUES[k].name) + " in " + of(st[k]) + "?"); }
    return out;
  }
  (function () {
    var st = document.createElement("style"); st.id = "ask-css"; st.textContent =
      ".ask-go:not(#_) { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 50px; padding: 6px 16px; margin: 2px 0 8px; border: 0; border-radius: 16px; background: var(--accent-fill); color: var(--on-accent); font: 800 16px var(--font); text-align: left; box-shadow: var(--lg-hi); }" +
      ".ask-go svg { width: 18px; height: 18px; flex: none; } .ask-go:disabled { opacity: .7; }" +
      ".ask-card { background: var(--raise); border-radius: 8px; padding: 12px; margin: 2px 0 12px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }" +
      ".ask-card p { margin: 0; font-size: 16px; line-height: 1.4; overflow-wrap: anywhere; } .ask-card p.b { font-weight: 800; } .ask-card p.m { font-size: 13px; color: var(--muted); }" +
      ".ask-card ul { margin: 0; padding: 0; list-style: none; } .ask-card li { display: grid; gap: 1px; padding: 8px 0; border-top: 1px solid var(--hair); font-size: 16px; font-weight: 800; } .ask-card li small { font-size: 13px; font-weight: 700; color: var(--muted); } .ask-card li.no { color: var(--muted); }" +
      ".ask-b { display: flex; flex-wrap: wrap; gap: 8px; } .ask-b button:not(#_) { min-height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--lg-edge); background: var(--lg-fill); box-shadow: var(--lg-hi); color: var(--ink); font: 800 15px var(--font); }" +
      ".ask-b button.q:not(#_) { padding: 0; border: 0; background: none; box-shadow: none; color: var(--muted); font-size: 14px; text-decoration: underline; text-underline-offset: 3px; }" +
      ".ask-b button.go:not(#_) { background: var(--accent-fill); color: var(--on-accent); border-color: transparent; }" +
      ".ask-ex:not(#_) { display: block; width: 100%; min-height: 48px; padding: 8px 0; border: 0; border-top: 1px solid var(--hair); background: none; color: var(--ink); font: 700 16px/1.3 var(--font); text-align: left; }";
    document.head.appendChild(st);
  })();
  // DJ's account first (and the test account); worker/ask.js checks the same thing
  function askOn() { try { return !!slatePass() && (isAdmin() || localStorage.getItem("slate-user") === "tester"); } catch (e) { return false; } }
  function askLooks(q) {
    q = String(q || "").trim(); var n = q.split(/\s+/).length;
    return /\?$/.test(q) || n >= 6 || (n >= 3 && /^(why|what|what's|whats|who|who's|whos|whose|which|when|where|how|does|do|did|are|can|add|remove|put|take|show|ensure|make|turn|switch|stop|start|keep|always|never|include|hide|only|set|follow|unfollow|give|tell|list|i want|please)\b/i.test(q));
  }
  function askMine() { return !!ASK.q && normT(ASK.q) === normT(FIND.q); }
  function askNames(g) { return pairText(g, function (sd) { return short(g, sd); }); }
  function askWhen() { return state.date === todayInHome() ? "today" : fmtDate(state.date, { weekday: "long", month: "short", day: "numeric" }); }
  function askOnRules() { return [].concat.apply([], rlGroups().map(function (gr) { return gr[1]; })).filter(function (id) { return rlInfo(id).on; }); }

  // forget the question and its answer; a reply still on its way is ignored (seq)
  function askClear() { ASK.seq++; ASK.q = ""; ASK.busy = false; ASK.err = ""; ASK.res = null; ASK.done = null; ASK.all = false; }
  function askGo() {
    var q = FIND.q.trim(), pass = slatePass(); if (!q || (ASK.busy && askMine()) || !askOn()) return;   // a new question replaces one still waiting
    if (state.slateStatus === "loading" || !state.lineupLoaded || !state.settingsLoaded || !state.rules) { toast("Your slate is still loading. Try again in a moment."); return; }
    var my = ++ASK.seq, gs = games().slice().sort(byStart).slice(0, 260), day = state.date, inp = $("find-in"); if (inp) inp.blur();
    var body = { teams: state.teams.slice(0, 40), players: (state.players || []).slice(0, 40).map(function (p) { return p.name; }), pass: pass, q: q, day: day, today: todayInHome(), now: timeText(new Date().toISOString()), on: askOnRules(), games: gs.map(function (g, i) {
      var nm = function (s) { return (g[s + "Rank"] ? "#" + g[s + "Rank"] + " " : "") + g[s]; };
      return [i, g.league, nm("away") + " @ " + nm("home"), timeText(g.start), (g.tv || []).slice(0, 4).join(", "), g.note || "", inLineup(g.id) ? 1 : 0, askScore(g)];
    }) };
    ASK.q = q; ASK.busy = true; ASK.err = ""; ASK.res = null; ASK.done = null; ASK.all = false; findDraw();
    findFetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }, 25000)
      .then(function (r) { return r.json(); }).then(function (j) {
        if (my !== ASK.seq) return; ASK.busy = false;
        if (!j || !j.ok || !j.plan) ASK.err = (j && j.error) || "Slate didn't answer. Try again.";
        else { j.day = day; j.ids = gs.map(function (g) { return g.id; }); ASK.res = j; }
        findDraw();
      }, function () { if (my !== ASK.seq) return; ASK.busy = false; ASK.err = "Slate's server didn't answer. Check the connection and try again."; findDraw(); });
  }
  // "live 88-85, 3rd 5:21" or "final 21-14", away first as the names are; without the numbers when the person hides scores
  function askScore(g) {
    var st = status(g).kind, sc = scoreRaw(g.id); if (st !== "live" && st !== "over") return "";
    return (st === "live" ? "live" : "final") + (sc && !sc.hold && state.showScores && sc.state !== "pre" ? " " + sc.a + "-" + sc.h : "") + (st === "live" && sc && sc.detail ? ", " + sc.detail : "");
  }
  // something still loading: look again until it's in, then draw once
  var ASK_POLL = {};
  function askPoll(key, busy) {
    if (ASK_POLL[key]) return; var n = 0;
    ASK_POLL[key] = setInterval(function () { if (busy() && n++ < 60) return; clearInterval(ASK_POLL[key]); delete ASK_POLL[key]; if (ASK.res) findDraw(); }, 250);
  }
  function askGames(nums) {
    var by = {}; games().forEach(function (g) { by[g.id] = g; });
    return (nums || []).map(function (n) { return by[ASK.res.ids[n]]; }).filter(Boolean);
  }

  // ---- why a game is or isn't on the slate, from the same tests that picked it (ruleHits and computeSlate, 050-slate-engine.js) ----
  function askWhy(g) {
    var r = state.rules, L = state.lineup, on = inLineup(g.id), out = [], to = [], hit = ruleHits(g), b = lgRules(g.league), lg = (LEAGUES[g.league] || {}).name || g.league;
    if (r.favorites && hasFav(g)) { out.push(joinList(["away", "home"].filter(function (s) { return isFav(g[s], g.league); }).map(function (s) { return g[s]; })) + (isFav(g.away, g.league) && isFav(g.home, g.league) ? " are" : " is") + " in your teams, and My teams adds all of their games."); to.push("favorites"); }
    var pl = r.players !== false ? followedIn(g) : [];
    if (pl.length) { out.push("You follow " + joinList(pl.map(function (p) { return p.name; })) + ", and My players adds games their teams play."); to.push("players"); }
    var ks = (LG_OPTS[g.league] || []).filter(function (k) { return b[k] && MATCH[k](g, b[k]); });
    if (ks.length) { out.push("Your " + lg + " rule picks " + (ks.indexOf("all") !== -1 ? "every game" : "games " + joinList(ks.map(function (k) { return optPhrase(g.league, k, b[k]); }), "and")) + "."); to.push("lg:" + g.league); }
    if (r.events && eventOn(g)) { var gid = evGroup(eventKey(g), g.league); out.push("It's part of " + (/^the /i.test(eventKey(g)) ? "" : "the ") + eventKey(g) + ". Your Big events rule includes " + (EV_CAT[gid] ? EV_CAT[gid] + " (" + (EV_SPORT[gid.split(":")[0]] || "") + ")" : "events like it") + "."); to.push("events"); }
    if (on) {
      if (!hit.why.length) out = ["You added it by hand. None of your rules pick it."];
      return { on: true, head: askNames(g) + " is on your slate.", why: out, to: to };
    }
    if ((L.removed || []).indexOf(g.id) !== -1) return { head: askNames(g) + " isn't on your slate because you took it off.", why: hit.why.length ? ["Your rules would pick it:"].concat(out) : [], to: to, add: 1 };
    if (!hit.why.length) return { head: askNames(g) + " isn't on your slate because none of your rules pick it.", why: askOnRules().indexOf("lg:" + g.league) !== -1 ? ["Your " + lg + " rule only picks: " + rlInfo("lg:" + g.league).sum + "."] : ["You have no " + lg + " rule."], to: ["lg:" + g.league], add: 1 };
    if (!hit.keep && r.after && hourCT(g.start) < r.after) return { head: askNames(g) + " starts too early for your slate.", why: out.concat("But your slate only takes games starting at " + fmtHour(r.after) + " or later."), to: ["limits"], add: 1 };
    return { head: askNames(g) + " didn't make your game limit.", why: out.concat("But your slate stops at " + r.max + " games, and others ranked higher."), to: ["limits"], add: 1 };
  }
  function askOpenRule(id) {
    findClose(); openSub("rules"); state.rulesMain = 1; state.rulesEdit = null;
    if (id && id !== "limits" && id !== "all") rlOpen(id); else { renderRules(); if (id === "limits") setTimeout(function () { var x = document.querySelector("#rules-body .rl-lims"); if (x) x.scrollIntoView({ block: "center" }); }, 80); }
  }

  // ---- changes: each one said in plain words, with a run() that waits for the tap. no: it's already that way ----
  function askChange(a) {
    var r = state.rules, id = a.rule, on = a.a === "on";
    if (a.a === "add" || a.a === "remove") {
      var add = a.a === "add";
      return askGames(a.games).map(function (g) {
        return { t: (add ? "Add " : "Take off ") + askNames(g), s: [info(g).tag, g.note, timeText(g.start)].filter(Boolean).join(" · "), no: inLineup(g.id) === add ? (add ? "Already on your slate" : "Not on your slate") : add && isPastDay() ? "That day is over" : "", g: 1, un: function () { return actUndo(g.id); }, run: function () {
          var L = state.lineup, not = function (x) { return x !== g.id; }; actDrop(actMine(g.id));
          L.added = L.added.filter(not); L.removed = L.removed.filter(not);
          if (add) { computeSlate(); if (!inLineup(g.id)) L.added.push(g.id); logAct("add", g); } else { if (state.ruleMatch[g.id]) L.removed.push(g.id); logAct("remove", g); }
          computeSlate();
        } };
      });
    }
    if (a.a === "after" || a.a === "most") {
      var v = Number(a.value), af = a.a === "after", ok = (af ? [0, 17, 18, 19, 20] : [0, 4, 6, 8, 10]).indexOf(v) !== -1 && a.value !== ""; if (!ok) return [];
      return [{ t: af ? (v ? "Only games starting at " + fmtHour(v) + " or later" : "Games at any time") : v ? "At most " + v + " games" : "No limit on games", s: "Slate rules, Limits", id: "limits", no: (af ? r.after : r.max) === v ? "Already set" : "", run: function () { state.rules[af ? "after" : "max"] = v; } }];
    }
    if (a.a === "set") return askSetChange(a);
    if (a.a === "player_add" || a.a === "player_remove") {
      var add2 = a.a === "player_add", have = (state.players || []).filter(function (x) { return normT(x.name) === normT(a.key); })[0], P = add2 ? askPlayer(a.key, a.value) : have;
      if (P === 1) return [{ wait: a.key }]; if (!P) return add2 ? [] : [{ t: "Stop following " + a.key, s: "Players you follow", no: "Not someone you follow" }];
      var fol = isFavPlayer(P.id, P.lg);
      return [{ t: (add2 ? "Follow " : "Stop following ") + P.name, s: [add2 ? P.team : P.teamName, (LEAGUES[P.lg] || {}).tag].filter(Boolean).join(" · "), tm: 1, no: fol === add2 ? (add2 ? "Already someone you follow" : "Not someone you follow") : "", run: function () {
        state.players = (state.players || []).filter(function (x) { return !(String(x.id) === String(P.id) && x.lg === P.lg); });
        if (add2) state.players = state.players.concat([{ id: String(P.id), name: P.name, lg: P.lg, team: "", teamName: P.team || "" }]).slice(-40);   // the team's letters are filled in by plrTeamsFresh
      } }];
    }
    if (a.a === "team_add" || a.a === "team_remove") {
      var t = findTeams(a.key)[0], ta = a.a === "team_add"; if (!t) return [];
      var lg = t.lg === "College" ? (COL_SPORT[a.value] ? a.value : findTeamLg(t)) : lgOfKnown(t), nm = t.name + (COL_SPORT[lg] ? " " + COL_SPORT[lg].toLowerCase() : "");
      return [{ t: (ta ? "Add " + nm + " to" : "Take " + nm + " off") + " my teams", s: "Teams", tm: 1, no: isFav(t.name, lg) === ta ? (ta ? "Already one of your teams" : "Not one of your teams") : "", run: function () { toggleFav(t.name, lg); } }];
    }
    if (a.a !== "on" && a.a !== "off") return [];
    var line = function (t, isOn, run) { return [{ t: (on ? "Turn on " : "Turn off ") + t, s: "Slate rules, " + rlName(id), id: id, no: isOn === on ? (on ? "Already in your rules" : "Not in your rules") : "", run: run }]; };
    if (id === "favorites" || id === "players") return line(rlName(id), rlInfo(id).on, function () { state.rules[id] = on; });
    if (id === "events") {
      if (!a.key) return line("Big events", !!r.events, function () { state.rules.events = on; });
      if (!EV_CAT[a.key]) return [];
      return line(EV_CAT[a.key] + " (" + (EV_SPORT[a.key.split(":")[0]] || "") + ")", !!r.events && evGroupOn(a.key), function () {
        var q = state.rules;
        // Big events was off: switch it on with only what was asked for, not every event there is
        if (on && !q.events) { q.events = true; q.eventMode = "pick"; q.eventGroups = {}; q.eventsOn = []; }
        q.eventGroups = Object.assign({}, q.eventGroups || {}); q.eventGroups[a.key] = on;
        if (!on) q.eventsOn = (q.eventsOn || []).filter(function (n) { return evGroup(n, a.key.split(":")[0] === "soccer" ? "epl" : a.key.split(":")[0]) !== a.key; });
      });
    }
    var k = id.slice(3);
    if (id.indexOf("ev:") === 0 && EV_RULES[k]) {
      var opt = EV_RULES[k].filter(function (x) { return x[0] === a.key; })[0], cur = (r.sports || {})[k] || {}; if (!opt && (on || a.key)) return [];
      return line(opt ? opt[1] : "everything", opt ? !!cur[opt[0]] : rlInfo(id).on, function () {
        var q = state.rules, sp = q.sports = Object.assign({}, q.sports || {}), c = Object.assign({}, sp[k] || {});
        if (!opt) { delete sp[k]; q.golfers = (q.golfers || []).filter(function (x) { return x.sp !== k; }); return; }
        if (on) c[opt[0]] = true; else delete c[opt[0]];
        if (Object.keys(c).length) sp[k] = c; else delete sp[k];
      });
    }
    if (id.indexOf("lg:") !== 0 || !LG_OPTS[k]) return [];
    if (!a.key && !on) return line("every " + rlName(id) + " rule", rlInfo(id).on, function () { delete state.rules.by[k]; });
    if (LG_OPTS[k].indexOf(a.key) === -1) return [];
    var val = CHOICES[a.key] ? (CHOICES[a.key].indexOf(a.value) !== -1 ? a.value : on ? "" : "x") : true, has = lgRules(k)[a.key]; if (!val) return [];
    return line(rlName(id) + " games " + (a.key === "all" ? "(every game)" : optPhrase(k, a.key, on ? val : has || CHOICES[a.key] && CHOICES[a.key][0])), on ? has === val : !!has, function () {
      var by = state.rules.by = state.rules.by || {}, c = by[k] = by[k] || {};
      if (on) c[a.key] = val; else delete c[a.key];
      if (!Object.keys(c).length) delete by[k];
    });
  }
  function askSnap() { return { rules: clone(state.rules), added: state.lineup.added.slice(), removed: state.lineup.removed.slice(), teams: state.teams.slice(), players: (state.players || []).slice(), day: state.date, un: [] }; }
  // how many games the rule changes add to or take off the day showing: tried out on a copy, then put back
  function askTry(chs) {
    var keep = state.rules, was = state.slateIds.length, n;
    state.rules = clone(keep); try { chs.forEach(function (c) { c.run(); }); computeSlate(); n = state.slateIds.length; } finally { state.rules = keep; computeSlate(); }
    return n - was;
  }
  function askSave() { computeSlate(); saveSettings(); saveLineup(); render(); }
  function askApply(chs) {
    if (state.date !== ASK.res.day) { toast("You've moved to another day. Ask again."); return; }
    if (!state.lineupLoaded || !state.settingsLoaded) { toast("Your slate is still loading. Try again in a moment."); return; }
    var before = askSnap(); chs.forEach(function (c) { if (c.un) before.un.unshift(c.un()); c.run(); }); askSave();
    ASK.done = { n: chs.length, before: before, t: chs.map(function (c) { return c.t; }) }; findDraw();
  }
  function askUndo() {
    var b = ASK.done && ASK.done.before; if (!b) return;
    if (state.date !== b.day) { toast("Go back to " + fmtDate(b.day, { weekday: "long" }) + "'s slate to undo this"); return; }
    b.un.forEach(function (f) { f(); }); state.rules = b.rules; state.teams = b.teams; state.players = b.players; state.lineup.added = b.added.slice(); state.lineup.removed = b.removed.slice();
    askSave(); ASK.done = { undone: true }; findDraw();
  }

  // ---- settings and alerts (4.14.0): each one's name, choices, what it is now, and how to change it ----
  var ASK_SETS = null;
  function askSets() { return ASK_SETS || (ASK_SETS = askSetsMake()); }   // made on first use: the designs' file comes after this one
  function askSetsMake() {
    var oo = { on: "On", off: "Off" }, names = function (o, f) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = f(o[k]); }); return r; }, first = function (x) { return x[0]; };
    // an alert for "my slate" and "my teams" goes on for whichever it covers
    var al = function (n, paths) { return { n: n, al: 1, v: oo, get: function () { return paths.some(getPref) ? "on" : "off"; }, set: function (v) {
      var on = v === "on"; if (on === paths.some(getPref) && (!on || state.notify.enabled)) return;
      if (on) state.notify.enabled = true; paths.forEach(function (p) { setPref(p, on); }); if (paths[0].indexOf("liveAct") === 0) setPref("liveAct.on", on); saveNotify();
    } }; };
    var wide = function () { return isDuo ? "textSizeWide" : "textSize"; }, look = function () { applyLook(); saveLook(); };
    return {
      textSize: { n: "Text size", pg: "look", v: { auto: "Auto", xs: "XS", s: "S", m: "M", l: "L", xl: "XL" }, get: function () { return state[wide()] || state.textSize || "m"; }, set: function (v) { state[wide()] = v; look(); } },
      theme: { n: "Theme", pg: "look", v: names(THEMES, first), get: function () { return lookKey(); }, set: function (v) { snowStop(); state.look = v; state.accent = THEMES[v][2]; look(); } },
      accent: { n: "Accent color", pg: "look", v: names(ACCENTS, function (x) { return x.name; }), get: function () { return state.accent; }, set: function (v) { state.accent = v; look(); } },
      design: { n: "Design", pg: "look", v: names(DESIGNS, first), get: function () { return DESIGN; }, set: function (v) { DESIGN = v; try { localStorage.setItem("slate-design", v); } catch (e) {} applyDesign(); applyLook(); } },
      font: { n: "Font", pg: "look", v: names(FONTS, first), get: function () { return state.font || "archivo"; }, set: function (v) { state.font = v; applyFont(); saveLook(); } },
      scores: { n: "Show scores", pg: "slate", v: oo, get: function () { return state.showScores ? "on" : "off"; }, set: function (v) { state.showScores = v === "on"; saveSettings(); } },
      quickReads: { n: "Quick reads", pg: "slate", v: { para: "Paragraph", bullets: "Bullets" }, get: function () { return state.pvStyle || "para"; }, set: function (v) { state.pvStyle = v; saveSettings(); } },
      worthALook: { n: "Worth a look", pg: "slate", v: oo, get: function () { return walRules().on ? "on" : "off"; }, set: function (v) { state.walRules = Object.assign({}, state.walRules || {}, { on: v === "on", on2: v === "on" }); saveSettings(); } },
      watchingToo: { n: "Watching too", pg: "slate", v: oo, get: function () { return getPref("cowatch") === false ? "off" : "on"; }, set: function (v) { var b = document.querySelector('#cw-seg [data-v="' + v + '"]'); if (b) b.click(); } },
      alertsOn: { n: "Alerts", al: 1, v: oo, get: function () { return state.notify.enabled ? "on" : "off"; }, set: function (v) { state.notify.enabled = v === "on"; saveNotify(); } },
      starts: al("Game starting alerts", ["reminders.lineup", "reminders.myTeams"]), close: al("Close finish alerts", ["close.lineup", "close.myTeams"]), overtime: al("Overtime alerts", ["ot.lineup", "ot.myTeams"]),
      finals: al("Final score alerts", ["finals.lineup", "finals.myTeams"]), goals: al("Goal alerts for my teams", ["goals.myTeams"]), lineups: al("Soccer lineup alerts", ["lineups.myTeams"]), upsets: al("Upset alerts", ["upsets.on"]),
      special: al("Something special alerts", ["special.on"]), playerStarts: al("Alerts when a followed player's game starts", ["follow.start"]), playerFinals: al("Alerts with a followed player's final line", ["follow.final"]),
      brief: al("Daily brief alert", ["brief.on"]), quiet: al("Quiet hours", ["quiet.on"]), lockScreen: al("Lock Screen scores", ["liveAct.lineup", "liveAct.myTeams"])
    };
  }
  function askSetChange(a) {
    var S = askSets()[a.rule], v = a.value, cur; if (!S || (S.al && !state.notifyLoaded)) return []; cur = S.get();
    if (a.rule === "textSize" && (v === "bigger" || v === "smaller")) { var o = ["xs", "s", "m", "l", "xl"], i = o.indexOf(cur); if (i < 0) i = 2; v = o[Math.max(0, Math.min(4, i + (v === "bigger" ? 1 : -1)))]; }
    if (!S.v[v]) return [];
    var wake = S.al && v === "on" && a.rule !== "alertsOn" && !state.notify.enabled, same = cur === v && !wake;
    return [{ t: S.n + ": " + S.v[v], s: same ? "" : (cur !== v ? "Now " + S.v[cur] : "") + (wake ? (cur !== v ? " · " : "") + "Also turns alerts on" : ""), no: same ? "Already set" : "", run: function () { S.set(v); }, un: function () {
      if (S.al) { var was = clone(state.notify); return function () { state.notify = was; saveNotify(); }; }
      var acc = state.accent, wd = state.textSizeWide; return function () { if (!S.v[cur] && a.rule !== "accent") return; S.set(cur); state.accent = acc; if (a.rule === "textSize" && isDuo) state.textSizeWide = wd; applyLook(); saveLook(); };
    } }];
  }
  function askSetting(c, id, w) {
    var Z = askSets(), S = Z[id], al = id === "alerts" || id === "alertsOn";
    if ((al || (S && S.al)) && !state.notifyLoaded) { askP(c, "Your alert settings are still loading. Try again in a moment.", "b"); return true; }
    if (al) {
      var on = Object.keys(Z).filter(function (k) { return k !== "alertsOn" && Z[k].al && Z[k].get() === "on"; });
      askP(c, !state.notify.enabled ? "All alerts are off." : on.length ? "Alerts are on for these:" : "Alerts are on, but none are picked.", "b");
      if (state.notify.enabled && on.length) { var ul = el("ul"); on.forEach(function (k) { ul.appendChild(el("li", null, Z[k].n)); }); c.appendChild(ul); }
    } else if (!S) return false;
    else { askP(c, S.n + ": " + (S.v[S.get()] || S.get()) + ".", "b"); if (S.al && !state.notify.enabled) askP(c, "All alerts are off right now, so it isn't doing anything."); }
    var pg = askPage({ page: al || S.al ? "alerts" : S.pg === "look" ? "look" : "mine" }); w.appendChild(askBtn(pg[0], pg[1])); c.appendChild(w); return true;
  }

  // ---- one player, team, table or game, answered with ESPN's own numbers instead of a link ----
  function askPlayer(name, lg) {   // 1: still looking
    var k = normT(name), c = FIND.cache[k]; if (k.length < 3) return null;
    if (!c || c.busy) { findPlayers(k); askPoll("p" + k, function () { return (FIND.cache[k] || {}).busy; }); return 1; }
    var hit = c.list.filter(function (p) { return !lg || p.lg === lg; }); return hit[0] || c.list[0] || null;
  }
  function askFacts(c, rows) { var ul = el("ul"); rows.forEach(function (r) { if (!r[1]) return; var li = el("li", null, r[1]); li.insertBefore(el("small", null, r[0]), li.firstChild); ul.appendChild(li); }); if (ul.children.length) c.appendChild(ul); }
  function askPlayerCard(c, name, lg) {
    var P = askPlayer(name, lg); if (P === 1) { askP(c, "Looking up " + name + "…", "m"); return 1; } if (!P) return 0;
    c.appendChild(findPlayerRow(P)); if (!bxBase(P.lg)) return 1;
    var d = plrLoad(P); if (d.busy && !d.a && !d.o) { askP(c, "Loading from ESPN…", "m"); askPoll("d" + P.id, function () { return d.busy; }); return 1; }
    var sm = (d.a || {}).statsSummary || {}, o = d.o || {}, st = o.statistics || {}, sp = (st.splits || []).filter(function (x) { return x && (x.stats || []).length && !/project/i.test(x.displayName || ""); })[0];
    askFacts(c, [["Season", (sm.statistics || []).slice(0, 4).map(function (x) { return (x.displayValue || "–") + " " + (x.shortDisplayName || x.abbreviation || ""); }).join(" · ")]]);
    if ((st.labels || []).length && sp) { var box = el("div", "plr-sc"); box.appendChild(plrTable([""].concat(st.labels), [[sp.displayName || ""].concat(sp.stats)])); c.appendChild(box); }
    var nx = (((o.nextGame || {}).league || {}).events || [])[0]; if (nx && nx.date && Date.parse(nx.date) > Date.now()) askFacts(c, [["Next game", (nx.shortName || nx.name || "") + " · " + plrWhen(nx.date)]]);
    askP(c, "From ESPN.", "m"); return 1;
  }
  function askTeamCard(c, name, lg) {
    var t = findTeams(name)[0]; if (!t) return 0;
    lg = t.lg === "College" ? (COL_SPORT[lg] ? lg : findTeamLg(t)) : lgOfKnown(t);
    c.appendChild(findTeamRow(t)); if (!lg || !BX_SPORT[lg]) return 1;
    var T = { name: t.name, lg: lg }, k = tmKey(T); tmLoad(T); var x = tm.data[k]; if (!x) return 1;
    if (!x.d) { askP(c, x.busy ? "Loading from ESPN…" : "ESPN's schedule didn't load.", "m"); if (x.busy) askPoll("t" + k, function () { return x.busy; }); return 1; }
    var id = String((x.d.info || {}).id || (x.espn || {}).id || ""), said = function (e) {
      if (!e) return ""; var q = (e.competitions || [])[0] || {}, me, op; (q.competitors || []).forEach(function (z) { if (String((z.team || {}).id) === id) me = z; else op = z; }); if (!me || !op) return "";
      var on = (op.team || {}).displayName || "", vs = (q.neutralSite || me.homeAway === "home" ? "vs " : "at ") + on, d = new Date(e.date), sc = function (z) { return z.score && typeof z.score === "object" ? z.score.displayValue : z.score; };
      var day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }), s0 = ((q.status || {}).type || {}).state; if (s0 === "post" && scHeldEv("", e)) s0 = "in";  // behind a delay (040-live.js)
      if (s0 === "post") return (state.showScores ? (me.winner ? "Won " : op.winner ? "Lost " : "Drew ") + sc(me) + "-" + sc(op) + " " : "Played ") + vs + ", " + day;
      if (s0 === "in") return "On now " + vs;
      var tv = []; (q.broadcasts || []).forEach(function (b) { var n = (b.media || {}).shortName || (b.names || [])[0]; if (n && tv.indexOf(n) === -1) tv.push(n); });
      return day + (e.timeValid === false || q.timeValid === false ? ", time not set" : ", " + timeText(e.date)) + " " + vs + (tv.length ? " on " + tv.slice(0, 2).join(", ") : "");
    }, stt = function (e) { return ((((e.competitions || [])[0] || {}).status || {}).type || {}).state; };
    var done = x.d.sched.filter(function (e) { return stt(e) === "post"; }), next = x.d.sched.filter(function (e) { return stt(e) === "in" || stt(e) === "pre" && Date.parse(e.date) > Date.now() - 4 * 36e5; })[0], I = x.d.info || {};
    askFacts(c, [["Next game", next ? said(next) : "None scheduled"], ["Last game", said(done[done.length - 1])], ["Record", [I.recordSummary, standShort(I.standingSummary)].filter(Boolean).join(", ")]]);
    askP(c, "From ESPN.", "m"); return 1;
  }
  function askTable(c, op) {   // the division, conference or league table they mean; 0: not one Slate has
    var lg = op.league, k = normT(op.name); if (SDG_LGS.indexOf(lg) === -1) return 0;
    var isT = function (r) { return k && (normT(r.name) === k || normT(r.short) === k || teamMatch(r.name, op.name, lg)); };
    var pick = function (gs) { return gs.filter(function (g) { return g.rows.some(isT); })[0] || (k ? gs.filter(function (g) { return normT(g.name) === k || normT(confShort(op.name)) === normT(g.name); })[0] || gs.filter(function (g) { var n = normT(g.full); return n.indexOf(k) !== -1 || k.indexOf(n) !== -1; })[0] : null) || (gs.length === 1 ? gs[0] : null); };
    var gr = null, lists = [!!SDG_DIV[lg] && lg !== "nba", false].concat(lg === "nba" ? [true] : []);
    for (var i = 0; i < lists.length && !gr; i++) {
      if (i && lists[i] === lists[0]) continue;
      var d = sdgLoad(lg, lists[i]); if (!d.data) { if (d.busy) { (function (d) { askPoll("s" + lg, function () { return d.busy; }); })(d); askP(c, "Loading standings…", "m"); return 1; } continue; }
      gr = pick(d.data);
    }
    if (!gr) return 0;
    var at = gr.rows.map(isT).indexOf(true); askP(c, at >= 0 ? gr.rows[at].name + (k ? ": No. " : "") + (at + 1) + " in the " + gr.name + "." : "Top of the " + gr.name + ": " + gr.rows[0].name + ".", "b");
    c.appendChild(sdgBox(gr, lg, isT, [], [])); askP(c, "From ESPN, in its order.", "m"); return 1;
  }
  function askList(c, p, gs) {
    if (!games().length) { askP(c, "Slate hasn't loaded that day's games yet. Close this to see the day.", "b"); return; }
    if (!gs.length) { askP(c, "No games " + askWhen() + " fit that.", "b"); if (p.open.page === "team") askTeamCard(c, p.open.name, p.open.league); return; }
    var g = gs[0], sc = scoreRaw(g.id), st = status(g).kind, tv = (g.tv || []).slice(0, 2).join(" and "), nm = function (s) { return short(g, s); };
    if (gs.length > 1) askP(c, gs.length + " games " + askWhen() + ":", "b");
    else if (st === "over" || st === "live") {
      var has = state.showScores && sc && !sc.hold && (sc.state === "in" || sc.state === "post"), w = has && Number(sc.a) !== Number(sc.h) ? (Number(sc.a) > Number(sc.h) ? "away" : "home") : "", lo = w === "away" ? "home" : "away";
      askP(c, !has ? askNames(g) + (st === "over" ? " is over." : " is on now.") : (w ? nm(w) + (st === "over" ? " beat " : " leads ") + nm(lo) + " " + (w === "away" ? sc.a + "-" + sc.h : sc.h + "-" + sc.a) : askNames(g) + (st === "over" ? " finished " : " is tied ") + sc.a + "-" + sc.h) + (st === "live" && sc.detail ? ", " + sc.detail : "") + (st === "live" && tv ? ". It's on " + tv : "") + ".", "b");
    } else askP(c, askNames(g) + (st === "tbd" ? ": time not set" : " starts at " + timeText(g.start)) + (tv ? " on " + tv : "") + ".", "b");
    var box = el("div"); gs.slice(0, ASK.all ? 60 : 6).forEach(function (x) { box.appendChild(findGameRow(x, true)); });
    if (gs.length > 6 && !ASK.all) { var m = el("button", "ls-more", "Show all " + gs.length); m.type = "button"; m.addEventListener("click", function () { ASK.all = true; findDraw(); }); box.appendChild(m); }
    c.appendChild(box);
  }

  // ---- the answer card ----
  function askBtn(t, fn, go) { var b = el("button", go ? "go" : null, t); b.type = "button"; b.addEventListener("click", fn); return b; }
  function askP(c, t, cls) { c.appendChild(el("p", cls || null, t)); }
  function askPage(op) {   // the closest page: [button words, what it does]
    var go = function (v) { return function () { findClose(); if (state.view !== v) { if (v === "lineup") setView(v); else openSub(v); } }; }, sp = function (pg) { return function () { findClose(); openSub("settings"); setPageOpen(pg); }; };
    return { scores: ["Open All games", go("games")], news: ["Open Explore", go("news")], standings: ["Open Standings", go("standings")],
      stats: ["Open Stats", function () { if (stdOrder().indexOf(op.league) !== -1) LS.lg = op.league; findClose(); if (state.view === "stats") render(); else openSub("stats"); }], boxoffice: ["Open Box Office", go("moments")], teams: ["Open Teams", go("teams")],
      rules: ["Open Slate rules", function () { askOpenRule(""); }], alerts: ["Open Notifications", go("notify")], settings: ["Open Settings", go("settings")], look: ["Open Look and text", sp("look")], account: ["Open Account", sp("account")], mine: ["Open My slate settings", sp("slate")], slate: ["Open your slate", go("lineup")] }[op.page];
  }
  // a player, team or table, answered in place. Returns 0 when there's nothing to show
  function askRows(box, op, gs) {
    if (op.page === "game" && gs.length) { gs.slice(0, 4).forEach(function (g) { box.appendChild(findGameRow(g)); }); return gs.length; }
    if (op.page === "team") return askTeamCard(box, op.name, op.league);
    if (op.page === "standings") return askTable(box, op);
    return op.page === "player" ? askPlayerCard(box, op.name, op.league) : 0;
  }
  function askSend(b) {
    var q = ASK.q; b.disabled = true; b.textContent = "Sending…";
    findFetch("/api/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: slatePass(), kind: "idea", page: "Ask Slate", text: "Ask Slate: “" + q + "”", ctx: { version: SLATE_VERSION, device: deviceMode() === "duo" ? (isDuo ? "iPhone Duo, open" : "iPhone Duo, folded") : "iPhone" } }) }, 15000)
      .then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) ASK.sent = q; else toast((j && j.error) || "Couldn't send it. Try again."); findDraw(); }, function () { toast("Couldn't send it. Check the connection and try again."); findDraw(); });
  }
  function askSendRow(c, big) {
    if (ASK.sent === ASK.q) { askP(c, "Sent to DJ.", "m"); return; }
    if (big) askP(c, "DJ would get: “" + ASK.q + "”, with your name.", "m");
    var w = el("div", "ask-b"); w.appendChild(askBtn(big ? "Send this to DJ" : "Not right? Send it to DJ", function () { askSend(this); }, big && !ASK.res.near)); if (!big) w.lastChild.className = "q"; c.appendChild(w);
  }
  function askStat(c, st, d) {
    var L = LEAGUES[st.league] || {}, lg = L.name || (st.league === "ucl" ? "Champions League" : st.league), all = st.worst ? d.rows.slice().reverse() : d.rows, one = all[0], tie = all.filter(function (x) { return x.v === one.v && x.r === one.r; });
    var who = normT(st.name), mine = who ? all.filter(function (x) { var n = normT(x.n); return n === who || n.indexOf(who) !== -1 || who.indexOf(n) !== -1; })[0] : null, lab = d.label.replace(/^(?!(ERA|WHIP|OPS|RBI|TD|Total QBR|xG|Wins above))./, function (x) { return x.toLowerCase(); }).replace(/^total QBR/i, "Total QBR");
    if (mine) askP(c, mine.n + " " + (st.side === "teams" ? "rank" : "ranks") + " No. " + mine.r + " in the " + lg + " in " + lab + ": " + mine.v + ".", "b");
    else if (who && st.side === "players") askP(c, st.name + " isn't in the " + lg + "'s top " + all.length + " in " + lab + ". The leaders:", "b");
    else if (st.side === "teams") askP(c, (st.worst ? "Last" : "First") + " in the " + lg + " in " + lab + ": " + joinList(tie.map(function (x) { return x.n; })) + ", " + one.v + ".", "b");
    else askP(c, tie.length > 3 ? tie.length + " are tied for the " + lg + " lead in " + lab + " at " + one.v + "." : joinList(tie.map(function (x) { return x.n; })) + (tie.length > 1 ? " lead" : " leads") + " the " + lg + " in " + lab + " at " + one.v + ".", "b");
    var box = el("div"); (ASK.all ? all : all.slice(0, 5)).concat(!ASK.all && mine && all.indexOf(mine) > 4 ? [mine] : []).forEach(function (x) {
      box.appendChild(st.side === "teams" ? lsRow(x.r, badgeFor(x.t, x.n), x.n, "", x.v, x === mine, d.label, st.league === "ucl" ? null : function () { findClose(); openTeam(x.n, st.league); })
        : lsRow(x.r, playerFace({ id: x.id, name: x.n, team: x.t, teamName: x.tn, color: x.c ? "#" + x.c : "" }, st.league), x.n, x.sub || [x.pos, x.t].filter(Boolean).join(" · "), x.v, x === mine, d.label, bxBase(st.league) ? function () { openPlayer({ id: x.id, lg: st.league, name: x.n }); } : null));
    });
    if (all.length > 5 && !ASK.all) { var m = el("button", "ls-more", "Show " + (st.side === "teams" ? "all " : "top ") + all.length); m.type = "button"; m.addEventListener("click", function () { ASK.all = true; findDraw(); }); box.appendChild(m); }
    if (who && !mine && st.side === "players") askPlayerCard(box, st.name, st.league);
    c.appendChild(box); askP(c, [d.season, d.note, st.side === "teams" ? "Numbers from ESPN, ranked by Slate" : "From ESPN"].filter(Boolean).join(" · ") + ".", "m");
  }
  function askCant(c, p) {
    askP(c, "Slate can't answer that one yet.", "b");
    var pg = askPage(p.open), box = el("div"), n = askRows(box, p.open, askGames(p.games)); ASK.res.near = !!(pg || n);
    if (n) { askP(c, "This is the closest thing in Slate:"); c.appendChild(box); } else if (pg) { var w = el("div", "ask-b"); w.appendChild(askBtn(pg[0], pg[1])); c.appendChild(w); }
    askSendRow(c, true);
  }
  function askCard() {
    var c = el("div", "ask-card"), R = ASK.res, p = R.plan, gs = askGames(p.games), w = el("div", "ask-b"), said = true; c.id = "ask-card";
    var rule = function (id) { return askBtn(id === "limits" ? "Change limits" : id === "all" ? "Open Slate rules" : (rlInfo(id).on ? "Change " : "Open ") + rlName(id), function () { askOpenRule(id); }); };
    if (p.day && p.day !== R.day || R.day !== state.date) {
      var to = p.day && p.day !== R.day ? p.day : state.date, far = Math.abs(new Date(to) - new Date(todayInHome())) > 31 * 864e5;
      if (far) { askCant(c, p); return c; }
      askP(c, to === state.date ? "You've moved to another day since asking." : "That's about " + (to === todayInHome() ? "today" : fmtDate(to, { weekday: "long", month: "short", day: "numeric" })) + ", and Slate is showing " + (state.date === todayInHome() ? "today" : fmtDate(state.date, { weekday: "long", month: "short", day: "numeric" })) + ".");
      w.appendChild(askBtn(to === state.date ? "Ask again" : "Go to that day and ask", function () { askDay(to); }, true)); c.appendChild(w); return c;
    }
    if (p.kind === "why" && gs.length) {
      gs.slice(0, 4).forEach(function (g) {
        var y = askWhy(g); askP(c, y.head, "b"); y.why.forEach(function (t) { askP(c, t); });
        y.to.forEach(function (id) { if (!w.querySelector('[data-r="' + id + '"]')) { var b = rule(id); b.setAttribute("data-r", id); w.appendChild(b); } });
        if (y.add && !isPastDay()) w.appendChild(askBtn(gs.length > 1 ? "Add " + askNames(g) : "Add it to my slate", function () { var ch = askChange({ a: "add", games: [R.ids.indexOf(g.id)] }); p.kind = "do"; p.actions = [{ a: "add", games: [R.ids.indexOf(g.id)] }]; askApply(ch); }));
      }); c.appendChild(w);
    } else if (p.kind === "why" && !p.games.length) {
      askP(c, games().length ? "Slate has no game " + askWhen() + " that matches that." : "Slate hasn't loaded that day's games yet. Close this to see the day.", "b");
      if (p.open.page === "team") { var tb = el("div"); if (askRows(tb, p.open, [])) c.appendChild(tb); }
    } else if (p.kind === "games") askList(c, p, gs);
    else if (p.kind === "setting" && askSetting(c, p.rule, w)) { /* drawn */ }
    else if (p.kind === "rule" && p.rule === "limits") {
      askP(c, [state.rules.after ? "Your slate only takes games starting at " + fmtHour(state.rules.after) + " or later" : "Your slate takes games at any time", state.rules.max ? "stops at " + state.rules.max + " games" : "has no limit on how many"].join(", and ") + ".", "b");
      askP(c, "Your teams' games always get on."); w.appendChild(rule("limits")); c.appendChild(w);
    } else if (p.kind === "rule" && (p.rule === "all" || !p.rule || [].concat.apply([], rlGroups().map(function (x) { return x[1]; })).indexOf(p.rule) !== -1)) {
      if (p.rule === "all" || !p.rule) { askP(c, rulesSentence()); var ln = lineupGames().length; askP(c, ln ? "That's " + ln + (ln === 1 ? " game " : " games ") + askWhen() + ", with any you added or took off." : "Nothing is on your slate " + askWhen() + ".", "m"); w.appendChild(rule("all")); }
      else { var inf = rlInfo(p.rule); askP(c, inf.on ? rlName(p.rule) + " is one of your rules." : "You have no " + rlName(p.rule) + " rule.", "b"); if (inf.on) askP(c, "It picks: " + inf.sum + "."); askP(c, inf.on ? (inf.n ? "That's " + inf.n + (inf.n === 1 ? " game " : " games ") + askWhen() + "." : "Nothing fits it " + askWhen() + ".") : "Only games another rule picks, or ones you add, show up."); w.appendChild(rule(p.rule)); }
      c.appendChild(w);
    } else if (p.kind === "do") {
      if (ASK.done) {
        askP(c, ASK.done.undone ? "Undone. Everything is back the way it was." : "Done.", "b");
        if (!ASK.done.undone) { var dl = el("ul"); ASK.done.t.forEach(function (t) { dl.appendChild(el("li", null, t)); }); c.appendChild(dl); w.appendChild(askBtn("Undo", askUndo)); c.appendChild(w); }
        return c;
      }
      var parts = p.actions.map(askChange), chs = [].concat.apply([], parts), todo = chs.filter(function (x) { return !x.no; }), wt = chs.filter(function (x) { return x.wait; })[0];
      if (wt) { askP(c, "Looking up " + wt.wait + "…", "m"); return c; }
      // something in the request didn't match a real game, rule or team: say so instead of doing half of it silently
      var miss = parts.some(function (x) { return !x.length; }) || !parts.length;
      if (!chs.length) {
        if (p.actions.length && p.actions.every(function (a) { return a.a === "add" || a.a === "remove"; })) { askP(c, games().length ? "No games " + askWhen() + " fit that." : "Slate hasn't loaded that day's games yet. Close this to see the day.", "b"); askSendRow(c); return c; }
        askCant(c, p); return c;
      }
      askP(c, todo.length ? "Slate will make " + (todo.length === 1 ? "this change:" : "these changes:") : "Nothing to change.", "b");
      var ul = el("ul"); chs.forEach(function (x) { var li = el("li", x.no ? "no" : null, x.t); var sub = [x.no, x.s].filter(Boolean).join(" · "); if (sub) li.appendChild(el("small", null, sub)); ul.appendChild(li); }); c.appendChild(ul);
      if (miss) askP(c, "Part of what you asked didn't match anything in Slate, so it's left out.");
      var rl = todo.filter(function (x) { return x.id; });
      if (rl.length && !isPastDay() && !todo.some(function (x) { return x.tm; })) { var df = askTry(rl); askP(c, df ? "That " + (df > 0 ? "adds " : "takes off ") + Math.abs(df) + (Math.abs(df) === 1 ? " game " : " games ") + askWhen() + "." : "No games change " + askWhen() + ".", "m"); }
      if (todo.length) w.appendChild(askBtn(todo.every(function (x) { return x.g; }) ? (p.actions[0].a === "add" ? "Add " : "Take off ") + (todo.length === 1 ? "this game" : "these " + todo.length + " games") : todo.length === 1 ? "Make this change" : "Make these changes", function () { askApply(todo); }, true));
      else if (chs[0].id) w.appendChild(rule(chs[0].id));
      c.appendChild(w);
    } else if (p.kind === "stats" && R.stats) askStat(c, p.stat, R.stats);
    else if (p.kind === "stats") { askP(c, "ESPN didn't have those numbers just now. Try again in a few minutes.", "b"); }
    else if (p.kind === "open") {
      var pg = askPage(p.open), bx = el("div"), n = askRows(bx, p.open, gs);
      if (n) c.appendChild(bx); else if (pg) { askP(c, "You'll find that here:", "b"); w.appendChild(askBtn(pg[0], pg[1], true)); c.appendChild(w); } else { said = false; askCant(c, p); }
    } else { said = false; askCant(c, p); }
    if (said) askSendRow(c);
    return c;
  }
  // another day: open it, wait for its games and the person's slate, then ask again
  function askDay(day) {
    var q = ASK.q, tries = 0; ASK.res = null; if (!bkHold) bkHold = { p: bkPlace() }; bkHold.day = day; if (day !== state.date) setDate(day); toast("Opening that day…");
    (function wait() { if (normT(FIND.q) !== normT(q) || state.date !== day) return; if (state.slateStatus !== "loading" && state.lineupLoaded && (games().length || tries > 20)) { if (!games().length) { ASK.err = "Slate hasn't loaded that day's games yet. Close this to see the day."; findDraw(); return; } setTimeout(askGo, 400); return; } if (tries++ < 40) setTimeout(wait, 250); else { ASK.err = "That day didn't load. Try again."; findDraw(); } })();
  }
  // what goes above Search's results: the button, the wait, or the answer. Returns true when it stands in for the results
  function askDraw(box, q) {
    if (!askOn()) return false;
    if (!q) {
      findHead(box, "Or ask Slate");
      askExamples().forEach(function (t) {
        var b = el("button", "ask-ex", t); b.type = "button"; b.addEventListener("click", function () { FIND.q = t; $("find-in").value = t; askGo(); if (!ASK.busy) findDraw(); }); box.appendChild(b);
      });
      return false;
    }
    var mine = askMine(), looks = askLooks(q);
    if (mine && ASK.res) {
      try { box.appendChild(askCard()); return true; } catch (e) { ASK.res = null; ASK.err = "Slate couldn't show that answer. Try again."; }
    }
    if (!looks && !(mine && (ASK.busy || ASK.err))) return false;
    if (mine && ASK.err) box.appendChild(el("p", "find-note", ASK.err));
    var b = el("button", "ask-go"); b.type = "button"; b.id = "ask-go"; b.disabled = mine && ASK.busy;
    b.appendChild(icon("sparkle")); b.appendChild(el("span", null, mine && ASK.busy ? "Working it out…" : mine && ASK.err ? "Try again" : "Ask Slate")); b.addEventListener("click", askGo); box.appendChild(b);
    return looks;
  }
