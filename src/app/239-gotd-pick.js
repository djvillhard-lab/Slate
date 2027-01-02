  // ---------- DJ picks the Game of the day ----------
  // DJ (Dec 29, 2026): "I want to help manually pick the game of the day for the next amount of days that slates are generated.
  // Hoping my edits or selections will help you going forward." Admin only, here and on the server (worker/gotd.js). The sheet lists
  // Slate's own pick and strong alternatives for today and the next three days (scripts/gotd.py), or every game that day. What he
  // picks, what Slate would have picked and his reason are kept. The bell asks while a day has no pick (gpBell),
  // and Settings > Account > Game of the Day Picks always opens the sheet.
  var GP_NAME = "Game of the Day Picks", GP_TAGS = ["More at stake", "Better teams", "Rivalry", "Bigger names", "Star players", "Bigger sport", "One of my teams"];  // the same list as worker/gotd.js
  var gp = { d: null, day: "", id: "", tags: {}, note: "", all: false, q: "", lg: "", why: false, busy: false, err: "" };
  // the alert in the bell (4.77.0, DJ, Jan 1, 2027: "Make choose game of that day something for me in my alerts"), in place of the banner that
  // used to sit on the slate: one row while a day that can be picked has no pick, however many days. Only an admin is ever asked for.
  // gp.open comes from the server: [{day, was?}], was = the game that was chosen, when it moved or was postponed (worker/gotd.js).
  // Today counts only until its Game of the day starts. tokens: what has been read, so one more open day lights the bell and one fewer doesn't
  function gpBell() {
    if (!gp || !isAdmin() || !slatePass()) return null;
    var t = todayInHome(), ps = gpSaved();
    if (state.date === t && state.slate) { var id = (state.slate.gotd || {}).id, g = id && games().filter(function (x) { return x.id === id; })[0]; gp.lock = g ? { day: t, at: Date.parse(g.start) } : null; }
    var o = (gp.open || []).filter(function (x) { return !ps[x.day] && (x.day > t || (x.day === t && gp.lock && gp.lock.day === t && gp.lock.at > Date.now())); }); 
    // every open day has a pick: the row stays, read, with tomorrow's pick (DJ, Jan 1: "Game of the day selection not in my alerts")
    if (!o.length) {
      var tm = shiftDate(t, 1);   // tomorrow's alone (DJ, Jan 1: "Just show tomorrow previews"); the picker has the rest
      return { done: true, t: GP_NAME, s: ps[tm] ? "Tomorrow: " + gpPair(ps[tm]) : "Tap to see the next few days.", go: function () { gpOpen(tm); } };
    }
    var w = o.filter(function (x) { return x.was; })[0], d = (w || o[0]).day, nm = gpDayName(d);
    return { tokens: o.map(function (x) { return x.day + (x.was ? ":" + x.was.id : ""); }), t: GP_NAME,
      s: w ? "Your pick for " + (/^To/.test(nm) ? nm.toLowerCase() : nm) + ", " + gpPair(w.was) + ", moved or was postponed." + (o.length > 1 ? " " + o.length + " days to choose." : "") : o.length === 1 ? "Choose " + (/^To/.test(nm) ? nm.toLowerCase() : fmtDate(d, { weekday: "long" })) + "'s game, or keep Slate's." : "To choose: " + o.map(function (x) { var n = gpDayName(x.day); return /^To/.test(n) ? n.toLowerCase() : fmtDate(x.day, { weekday: "long" }); }).join(", ").replace(/, ([^,]*)$/, " and $1") + ".",
      go: function () { gpOpen(d); } };
  }
  // a saved pick in short names: "Texas at Wake Forest", and soccer home first, "Arsenal vs. Chelsea"
  function gpPair(p) { var x = String(p.name || "").split(" at "); if (x.length !== 2) return p.name || ""; return SOCCER[String(p.id).split("-")[0]] ? dvShort(x[1]) + " vs. " + dvShort(x[0]) : dvShort(x[0]) + " at " + dvShort(x[1]); }
  // asked whenever the bell is drawn (bellPaint), at most every 30 minutes; a failed ask waits a minute
  function gpLoad() {
    if (!gp || !isAdmin() || !slatePass() || gp.asking || Date.now() - (gp.at || 0) < (gp.open ? 1800000 : 60000)) return; gp.asking = true;
    gpAsk({ action: "picks" }, function (err, j) { gp.asking = false; gp.at = Date.now(); if (err) return; gp.open = j.open || []; gpKeep(j.picks); });
  }
  function gpSaved() { try { return JSON.parse(localStorage.getItem("slate-gotd-mine") || "{}") || {}; } catch (e) { return {}; } }
  function gpKeep(ps) {
    var o = {}; Object.keys(ps || {}).forEach(function (k) { if (k >= todayInHome()) o[k] = { id: ps[k].id, name: ps[k].name }; });
    try { localStorage.setItem("slate-gotd-mine", JSON.stringify(o)); } catch (e) {}
    bellPaint();
  }
  window.addEventListener("storage", function (e) { if (e.key !== "slate-gotd-mine") return; bellPaint(); });  // the open Duo's other page
  function gpAsk(body, done) {
    body.pass = slatePass();
    fetch("/api/gotd", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { done(r.ok && j.ok ? null : j.error || "That didn't work. Try again.", j); }, function () { done("That didn't work. Try again."); }); }, function () { done("Couldn't reach Slate's server. Try again."); });
  }
  function gpGames() { return ((gp.d && gp.d.days[gp.day]) || {}).games || []; }
  function gpFind(id) { return gpGames().filter(function (g) { return g.id === id; })[0]; }
  function gpPicked(day) { var p = gp.d && gp.d.picks[day]; return (p && p.id) || ""; }
  function gpCur() { return gpPicked(gp.day) || (gp.day === gp.d.today && gp.d.now && gp.d.now.id) || ""; }
  // Slate's own pick: for today the one it really made this morning, for later days its number 1 so far
  function gpSlate() { var n = gp.day === gp.d.today && gp.d.now; return (n && n.id && (n.by === "dj" ? (n.slate || {}).id : n.id)) || gp.d.days[gp.day].slate; }
  function gpStarted(g) { return !!g && Date.parse(g.start) <= Date.now(); }
  function gpLocked() { return gp.day === gp.d.today && !!(gp.d.now && gp.d.now.id) && gpStarted(gpFind(gp.d.now.id)); }
  function gpGo(day) { var p = gp.d.picks[day] || {}; gp.day = day; if (!gpGames().some(function (g) { return g.league === gp.lg; })) gp.lg = ""; gp.all = gp.why = false; gp.q = ""; gp.err = ""; gp.id = p.id || ""; gpReason(); gpFill(true); }
  // the reason belongs to the game: the saved one comes back with your pick, and another game starts without one
  function gpReason() { var p = gp.d.picks[gp.day] || {}, me = p.id && p.id === gp.id; gp.why = false; gp.tags = {}; ((me && p.tags) || []).forEach(function (t) { gp.tags[t] = 1; }); gp.note = (me && p.note) || ""; }
  function gpDayName(d) { var w = dayLabel(d); return w === "today" || w === "tomorrow" ? w.charAt(0).toUpperCase() + w.slice(1) : fmtDate(d, { weekday: "short", month: "short", day: "numeric" }); }
  // the slate's own card (4.82.0, DJ, Jan 2, 2027: "would like to see the matchup cards as shown on slate page, plus the reasoning line"): its league
  // line, teams and time come from 060-cards.js, without the quick look, the feed and the one-liners. A tap anywhere chooses the game
  function gpRow(g) {
    var on = gp.id === g.id, off = (gpStarted(g) && !on) || (gpLocked() && !on), r = el("div", "g panel gp-row" + (off ? " off" : "")), m = el("div", "g-main"), no = gp.d.days[gp.day].games.indexOf(g) + 1;
    var n = noteShort(g.note), ln = leagueLine(n !== g.note ? Object.assign({}, g, { note: n }) : g, false), nb = el("b", "gp-no", String(no)); nb.setAttribute("aria-label", "Slate's number " + no); ln.insertBefore(nb, ln.firstChild);
    m.appendChild(ln); sideOrder(g).forEach(function (s) { m.appendChild(teamLine(g, s)); }); r.appendChild(m);
    var sd = statusSide(g, "games"); [].forEach.call(sd.querySelectorAll("a, button"), function (a) { a.parentNode.replaceChild(el("span", "net", a.textContent), a); }); r.appendChild(sd); sideMid(r); teamStripe(r, g);
    var why = gotdOcc(g, g.why) || [g.why === "pick" || (/^(post|playoff)$/.test(g.why) && g.note) ? "" : SCN_WHY[g.why](g).replace(/ today$/, ""), g.note].filter(Boolean).join(" \u00b7 "); var you = gpPicked(gp.day) === g.id, its = gpSlate() === g.id, wl = el("p", "gp-why", why); if (why || you) r.appendChild(wl);
    if (you && on && !gp.why && !gpLocked()) { var rs = el("button", "gp-rs", gp.note || Object.keys(gp.tags).length ? "Edit reason" : "Add a reason"); rs.type = "button"; rs.addEventListener("click", function (e) { e.stopPropagation(); gp.why = true; gpFill(); }); wl.insertBefore(rs, wl.firstChild); }
    if (you || its) { r.classList.add("tagged"); r.appendChild(el("span", "ctag gp-tag" + (you ? " you" : ""), you ? "Your pick" : "Slate's pick")); }
    r.setAttribute("role", "radio"); r.setAttribute("aria-checked", on ? "true" : "false"); if (off) { r.setAttribute("aria-disabled", "true"); return r; }
    r.tabIndex = 0; var go = function () { if (gp.id === g.id) return; gp.id = g.id; gp.err = ""; gpReason(); gpFill(); }; r.addEventListener("click", go); r.addEventListener("keydown", function (e) { if (e.target === r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); go(); } });
    return r;
  }
  // DJ (Jan 2, 2027): "allow me to filter each day by league keeping the same rankings": All, then the day's leagues. One league shows all its
  // games, still in Slate's order and with their numbers from the whole day. It stays on for the next day when that day has the league
  function gpLeagues(gs, was) {
    var has = {}; gs.forEach(function (g) { has[g.league] = 1; }); var ls = ORDER.filter(function (k) { return has[k]; }); if (ls.length < 2) return null;
    var w = el("div", "gp-tags gp-lgs"); w.setAttribute("role", "radiogroup"); w.setAttribute("aria-label", "League");
    [""].concat(ls).forEach(function (k) { var b = el("button", "gp-chip", k ? info({ league: k }).tag : "All"); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", gp.lg === k ? "true" : "false"); if (k) b.setAttribute("aria-label", info({ league: k }).name);
      b.addEventListener("click", function () { gp.lg = k; gp.all = false; gp.q = ""; gpFill(true); }); w.appendChild(b); });
    requestAnimationFrame(function () { w.scrollLeft = was; var on = w.querySelector("[aria-checked=true]"), a = on.offsetLeft - w.offsetLeft; if (a < w.scrollLeft || a + on.offsetWidth > w.scrollLeft + w.clientWidth) w.scrollLeft = a - 40; });
    return w;
  }
  function gpFill(fresh) {
    var bd = $("sheet-gotd"); if (!bd) return; var days = bd.querySelector(".gp-days"), list = bd.querySelector(".gp-list"), ft = bd.querySelector(".gp-foot"), y = fresh ? 0 : list.scrollTop, lx = (list.querySelector(".gp-lgs") || {}).scrollLeft || 0;
    days.textContent = ""; list.textContent = ""; ft.textContent = "";
    if (!gp.d) { list.appendChild(el("p", "ssg-empty", gp.err || "Loading the games…")); return; }
    var ks = Object.keys(gp.d.days).sort();
    if (!ks.length) { list.appendChild(el("p", "ssg-empty", "The next days' games aren't ready yet. Try again in about 10 minutes.")); return; }
    ks.forEach(function (d) { var b = el("button", "frd-chip", gpDayName(d) + (gpPicked(d) ? " \u2713" : "")); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", d === gp.day ? "true" : "false"); b.addEventListener("click", function () { gpGo(d); }); days.appendChild(b); });
    var o = gp.d.days[gp.day], gs = gpGames(), lk = gpLocked(), cur = gpCur(), g = gpFind(gp.id);
    var lc = gpLeagues(gs, lx), of = gp.lg ? gs.filter(function (x) { return x.league === gp.lg; }) : gs; if (lc) list.appendChild(lc);
    if (lk) list.appendChild(el("p", "gp-msg", "Today's Game of the day has started, so it stays."));
    var ids = o.top.slice(); [cur, gp.id].forEach(function (id) { if (id && ids.indexOf(id) === -1 && gpFind(id)) ids.unshift(id); });
    // the short list takes three games a league, so a number can be missing from it
    var gap = !gp.all && !gp.lg && o.top.some(function (id, i) { return gs[i] && gs[i].id !== id; });
    var rows = el("div", "gp-rows"); rows.setAttribute("role", "radiogroup"); rows.setAttribute("aria-label", "Games");
    var draw = function () { rows.textContent = ""; var q = gp.q.trim().toLowerCase(), sh = gp.all || gp.lg ? of.filter(function (x) { return !q || (x.away + " " + x.home + " " + info(x).tag + " " + info(x).name).toLowerCase().indexOf(q) !== -1; }) : gs.filter(function (x) { return ids.indexOf(x.id) !== -1; });
      sh.forEach(function (x) { rows.appendChild(gpRow(x)); }); if (!sh.length) rows.appendChild(el("p", "gp-msg", "No game matches that.")); };
    if (gp.all || (gp.lg && of.length > 12)) { var q = el("input", "gp-in"), fl = gp.lg ? "Find a team" : "Find a team or league"; q.type = "search"; q.placeholder = fl; q.setAttribute("aria-label", fl); q.value = gp.q; q.addEventListener("input", function () { gp.q = q.value; draw(); }); list.appendChild(q); }
    draw(); list.appendChild(rows);
    list.appendChild(el("p", "gp-msg gp-ord", gp.lg ? "Numbers are the day's order, biggest game first." : "Biggest game first." + (gap ? " Up to three a league; tap a league for all." : "")));
    if (!lk && !gp.lg && gs.length > ids.length) { var m = el("button", "gp-more", gp.all ? "Show fewer" : "Show all " + gs.length + " games"); m.type = "button"; m.addEventListener("click", function () { gp.all = !gp.all; gp.q = ""; gpFill(); }); list.appendChild(m); }
    list.scrollTop = y;
    // your saved pick, nothing changed: no line at the bottom, so the games keep that room too. Its card opens the reason
    if (g && gpPicked(gp.day) === g.id && !gp.why && !gp.busy && !gp.err) return;
    if (!g || (gp.lg && g.league !== gp.lg) || (lk && gpPicked(gp.day) !== g.id)) return;
    // one line under the games: the reason (optional, only DJ and Slate see it) opens on a tap, so the games keep the room
    if (gp.why) {
      ft.appendChild(el("p", "gp-msg", "Why this one? Only you see it."));
      var ch = el("div", "gp-tags"); GP_TAGS.forEach(function (t) { var b = el("button", "gp-chip", t); b.type = "button"; b.setAttribute("aria-checked", gp.tags[t] ? "true" : "false"); b.setAttribute("role", "checkbox");
        b.addEventListener("click", function () { if (gp.tags[t]) delete gp.tags[t]; else gp.tags[t] = 1; b.setAttribute("aria-checked", gp.tags[t] ? "true" : "false"); }); ch.appendChild(b); }); ft.appendChild(ch);
      var nt = el("input", "gp-in"); nt.type = "text"; nt.maxLength = 200; nt.placeholder = "Anything else Slate should know"; nt.setAttribute("aria-label", "Anything else Slate should know"); nt.value = gp.note; nt.addEventListener("input", function () { gp.note = nt.value; }); ft.appendChild(nt);
    }
    if (gp.err) ft.appendChild(el("p", "gp-msg bad", gp.err));
    var bar = el("div", "gp-bar"), w = el("button", "gp-rsn", gp.why ? (gpPicked(gp.day) === g.id ? "Cancel" : "Hide reason") : gp.note || Object.keys(gp.tags).length ? "Edit reason" : "Add a reason"); w.type = "button"; w.setAttribute("aria-expanded", gp.why ? "true" : "false"); w.addEventListener("click", function () { if (gp.why && gpPicked(gp.day) === g.id) { gp.err = ""; gpReason(); } else gp.why = !gp.why; gpFill(); }); bar.appendChild(w);
    var s = el("button", "gp-save", gp.busy ? "Saving\u2026" : gpPicked(gp.day) === g.id ? "Save" : gpSlate() === g.id ? "Keep Slate's pick" : "Pick this game"); s.type = "button"; s.disabled = gp.busy; s.addEventListener("click", gpSave); bar.appendChild(s); ft.appendChild(bar);
  }
  function gpSave() {
    if (gp.busy) return; var day = gp.day, g = gpFind(gp.id); if (!g) return; gp.busy = true; gp.err = ""; gpFill();
    gpAsk({ action: "pick", day: day, id: g.id, tags: Object.keys(gp.tags), note: gp.note }, function (err, j) {
      gp.busy = false; if (!err) gp.why = false; if (err) { gp.err = err; gpFill(); return; }
      gp.d.picks[day] = j.pick; gpKeep(gp.d.picks);
      if (j.live) { gp.d.now = j.live; if (state.slate && state.date === day) { state.slate.gotd = j.live; render(); } }
      toast((day === gp.d.today ? "Today" : gpDayName(day)) + ": " + pairText(g, function (s) { return g[s + "Short"] || g[s]; }, " at "));
      if (gp.day === day) gpFill();
    });
  }
  function gpOpen(day) {
    var bd = $("sheet-gotd");
    if (!bd) {
      bd = el("div", "sheet-backdrop"); bd.id = "sheet-gotd"; bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "gp-title");
      var sh = el("div", "sheet ssg-sheet"), h = el("div", "ssg-head"), t = el("h3", null, GP_NAME), x = el("button", "ssg-x", "Close"), ds = el("div", "frd-chips gp-days"); t.id = "gp-title"; x.type = "button"; ds.setAttribute("role", "tablist");
      x.addEventListener("click", gpClose); bd.addEventListener("click", function (e) { if (e.target === bd) gpClose(); }); document.addEventListener("keydown", function (e) { if (e.key === "Escape") gpClose(); });
      h.appendChild(t); h.appendChild(x); sh.appendChild(h); sh.appendChild(ds); sh.appendChild(el("div", "ssg-list gp-list")); sh.appendChild(el("div", "gp-foot")); bd.appendChild(sh); document.body.appendChild(bd);
    }
    gp.d = null; gp.lg = ""; gp.err = ""; gpFill(true); bd.classList.add("open");
    gpAsk({ action: "list" }, function (err, j) {
      if (err) { gp.err = err; gpFill(); return; }
      gp.d = j; gp.open = j.open || []; gp.at = Date.now(); gpKeep(j.picks); var ks = Object.keys(j.days).sort(), want = typeof day === "string" ? day : ks.filter(function (d) { return d > j.today && !gpPicked(d); })[0];
      if (ks.length) gpGo(ks.indexOf(want) !== -1 ? want : ks[0]); else gpFill();
    });
  }
  function gpClose() { var bd = $("sheet-gotd"); if (bd) bd.classList.remove("open"); }
