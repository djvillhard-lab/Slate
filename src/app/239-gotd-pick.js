  // ---------- DJ picks the Game of the day ----------
  // DJ (Dec 29, 2026): "I want to help manually pick the game of the day for the next amount of days that slates are generated.
  // Hoping my edits or selections will help you going forward." Admin only, here and on the server (worker/gotd.js). The sheet lists
  // Slate's own pick and strong alternatives for today and the next three days (scripts/gotd.py), or every game that day. What he
  // picks, what Slate would have picked and his reason are kept. The bell asks while a day has no pick (gpBell),
  // and Settings > Account > Game of the day always opens the sheet.
  var GP_TAGS = ["More at stake", "Better teams", "Rivalry", "Bigger names", "Star players", "Bigger sport", "One of my teams"];  // the same list as worker/gotd.js
  var gp = { d: null, day: "", id: "", tags: {}, note: "", all: false, q: "", busy: false, err: "" };
  // the alert in the bell (4.77.0, DJ, Jan 1, 2027: "Make choose game of that day something for me in my alerts"), in place of the banner that
  // used to sit on the slate: one row while a day that can be picked has no pick, however many days. Only an admin is ever asked for.
  // gp.open comes from the server: [{day, was?}], was = the game that was chosen, when it moved or was postponed (worker/gotd.js).
  // Today counts only until its Game of the day starts. tokens: what has been read, so one more open day lights the bell and one fewer doesn't
  function gpBell() {
    if (!gp || !isAdmin() || !slatePass()) return null;
    var t = todayInHome(), ps = gpSaved();
    if (state.date === t && state.slate) { var id = (state.slate.gotd || {}).id, g = id && games().filter(function (x) { return x.id === id; })[0]; gp.lock = g ? { day: t, at: Date.parse(g.start) } : null; }
    var o = (gp.open || []).filter(function (x) { return !ps[x.day] && (x.day > t || (x.day === t && gp.lock && gp.lock.day === t && gp.lock.at > Date.now())); }); 
    // every open day has a pick: the row stays, read, with what was chosen and the way to change it (DJ, Jan 1: "Game of the day selection not in my alerts")
    if (!o.length) {
      var ks = Object.keys(ps).filter(function (k) { return k > t; }).sort();
      return { done: true, t: ks.length ? "Your Game of the day picks" : "Choose the Game of the day", s: ks.length ? ks.map(function (k) { var n = gpDayName(k); return (/^To/.test(n) ? n : fmtDate(k, { weekday: "long" })) + ": " + ps[k].name; }).join("\n") + "\nTap to change one." : "Tap to see the next few days.", go: function () { gpOpen(ks[0]); } };
    }
    var w = o.filter(function (x) { return x.was; })[0], d = (w || o[0]).day, nm = gpDayName(d);
    return { tokens: o.map(function (x) { return x.day + (x.was ? ":" + x.was.id : ""); }), t: o.length === 1 ? "Choose " + (/^To/.test(nm) ? nm.toLowerCase() : fmtDate(d, { weekday: "long" })) + "'s Game of the day" : "Choose the Game of the day",
      s: w ? "Your pick for " + (/^To/.test(nm) ? nm.toLowerCase() : nm) + ", " + w.was.name + ", moved or was postponed." + (o.length > 1 ? " " + o.length + " days to choose." : "") : o.length === 1 ? "Keep Slate's choice or make your own." : "For " + o.map(function (x) { var n = gpDayName(x.day); return /^To/.test(n) ? n.toLowerCase() : fmtDate(x.day, { weekday: "long" }); }).join(", ").replace(/, ([^,]*)$/, " and $1") + ".",
      go: function () { gpOpen(d); } };
  }
  // asked with the slate and the bell's list, at most every 30 minutes; a failed ask waits a minute
  function gpLoad() {
    if (!gp || !isAdmin() || !slatePass() || gp.asking || Date.now() - (gp.at || 0) < (gp.open ? 1800000 : 60000)) return; gp.asking = true;
    gpAsk({ action: "picks" }, function (err, j) { gp.asking = false; gp.at = Date.now(); if (err) return; gp.open = j.open || []; gpKeep(j.picks); });
  }
  // the way back in once a choice is saved (DJ, Dec 29: "Let me makes today's top game picks again"; on a card he picked reopening the
  // choice from the slate): a row under the games, not a banner, so it never holds up another one. It shows what he chose for
  // today (until that game starts) and tomorrow. Kept on the phone, so it's there at once; checked with the server once a visit.
  function gpMine() {
    if (!isAdmin() || !slatePass() || smOn()) return null;
    var b = el("button", "gp-mine"); b.type = "button"; b.id = "gotd-mine"; gpMineFill(b);
    b.addEventListener("click", function () { gpOpen(b.gpDay); });
    gpLoad();
    return b;
  }
  function gpSaved() { try { return JSON.parse(localStorage.getItem("slate-gotd-mine") || "{}") || {}; } catch (e) { return {}; } }
  function gpKeep(ps) {
    var o = {}; Object.keys(ps || {}).forEach(function (k) { if (k >= todayInHome()) o[k] = { id: ps[k].id, name: ps[k].name }; });
    try { localStorage.setItem("slate-gotd-mine", JSON.stringify(o)); } catch (e) {}
    if ($("gotd-mine")) gpMineFill($("gotd-mine"));
    bellPaint();
  }
  function gpMineFill(b) {
    var ps = gpSaved(), t = todayInHome(), tm = shiftDate(t, 1), sp = el("span"), tp = ps[t], g = tp && state.date === t ? games().filter(function (x) { return x.id === tp.id; })[0] : null;
    var on = !!tp && !(g && Date.parse(g.start) <= Date.now()); b.gpDay = on ? t : tm; b.textContent = "";
    sp.appendChild(el("b", null, "Your Game of the day"));
    if (on) sp.appendChild(el("em", null, "Today: " + tp.name));
    sp.appendChild(el("em", null, "Tomorrow: " + (ps[tm] ? ps[tm].name : "not picked yet")));
    b.appendChild(icon("star")); b.appendChild(sp); b.appendChild(el("i", null, on || ps[tm] ? "Change" : "Pick"));
  }
  window.addEventListener("storage", function (e) { if (e.key !== "slate-gotd-mine") return; if ($("gotd-mine")) gpMineFill($("gotd-mine")); bellPaint(); });  // the open Duo's other page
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
  function gpGo(day) { var p = gp.d.picks[day] || {}; gp.day = day; gp.all = false; gp.q = ""; gp.err = ""; gp.id = p.id || ""; gp.tags = {}; (p.tags || []).forEach(function (t) { gp.tags[t] = 1; }); gp.note = p.note || ""; gpFill(true); }
  function gpDayName(d) { var w = dayLabel(d); return w === "today" || w === "tomorrow" ? w.charAt(0).toUpperCase() + w.slice(1) : fmtDate(d, { weekday: "short", month: "short", day: "numeric" }); }
  function gpRow(g) {
    var r = el("button", "gp-row"), on = gp.id === g.id, o = gp.d.days[gp.day], top = el("span", "gp-top"), lk = gpStarted(g) && !on; r.type = "button";
    r.setAttribute("role", "radio"); r.setAttribute("aria-checked", on ? "true" : "false"); r.disabled = lk || (gpLocked() && !on);
    // DJ (Dec 29): "Show me the order in which slate has picked for game of the day". The server's list is in Slate's order (scripts/gotd.py)
    var no = o.games.indexOf(g) + 1, nb = el("b", "gp-no", String(no)); nb.setAttribute("aria-label", "Slate's number " + no); top.appendChild(nb);
    top.appendChild(el("span", "gp-lg", info(g).tag));
    if (gpSlate() === g.id) top.appendChild(el("span", "gp-tag", "Slate's pick"));
    if (gpPicked(gp.day) === g.id) top.appendChild(el("span", "gp-tag you", "Your pick"));
    top.appendChild(el("span", "gp-when", (gpStarted(g) ? "Started " : "") + timeText(g.start) + (oneTv(g.tv) ? " · " + oneTv(g.tv) : "")));
    r.appendChild(top);
    sideOrder(g).forEach(function (s) {
      var t = el("span", "gp-team"); t.appendChild(badgeFor(g[s + "Abbr"] || "", g[s], g[s + "Color"], g[s + "Alt"]));
      t.appendChild(el("b", null, (g[s + "Rank"] ? g[s + "Rank"] + " " : "") + (g[s + "Short"] || g[s]))); if (g[s + "Record"]) t.appendChild(el("i", null, g[s + "Record"])); r.appendChild(t);
    });
    r.appendChild(el("span", "gp-why", gotdOcc(g, g.why) || [g.why === "pick" || (/^(post|playoff)$/.test(g.why) && g.note) ? "" : SCN_WHY[g.why](g).replace(/ today$/, ""), g.note].filter(Boolean).join(" · ")));
    r.addEventListener("click", function () { gp.id = g.id; gp.err = ""; gpFill(); });
    return r;
  }
  function gpFill(fresh) {
    var bd = $("sheet-gotd"); if (!bd) return; var days = bd.querySelector(".gp-days"), list = bd.querySelector(".gp-list"), ft = bd.querySelector(".gp-foot"), y = fresh ? 0 : list.scrollTop;
    days.textContent = ""; list.textContent = ""; ft.textContent = "";
    if (!gp.d) { list.appendChild(el("p", "ssg-empty", gp.err || "Loading the games…")); return; }
    var ks = Object.keys(gp.d.days).sort();
    if (!ks.length) { list.appendChild(el("p", "ssg-empty", "The next days' games aren't ready yet. Try again in about 10 minutes.")); return; }
    ks.forEach(function (d) { var b = el("button", "frd-chip", gpDayName(d) + (gpPicked(d) ? " \u2713" : "")); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", d === gp.day ? "true" : "false"); b.addEventListener("click", function () { gpGo(d); }); days.appendChild(b); });
    var o = gp.d.days[gp.day], gs = gpGames(), lk = gpLocked(), cur = gpCur(), g = gpFind(gp.id);
    if (lk) list.appendChild(el("p", "gp-msg", "Today's Game of the day has started, so it stays."));
    var ids = o.top.slice(); [cur, gp.id].forEach(function (id) { if (id && ids.indexOf(id) === -1 && gpFind(id)) ids.unshift(id); });
    // the short list takes three games a league, so a number can be missing from it
    var gap = !gp.all && o.top.some(function (id, i) { return gs[i] && gs[i].id !== id; });
    list.appendChild(el("p", "gp-msg gp-ord", "Numbered in Slate's order, biggest game first: playoffs, then the best NFL and ranked college games, then the rest. The point spread favors closer games." + (gap ? " At most three games a league here, so some numbers are skipped." : "")));
    var rows = el("div", "gp-rows"); rows.setAttribute("role", "radiogroup"); rows.setAttribute("aria-label", "Games");
    var draw = function () { rows.textContent = ""; var q = gp.q.trim().toLowerCase(), sh = gp.all ? gs.filter(function (x) { return !q || (x.away + " " + x.home + " " + info(x).tag + " " + info(x).name).toLowerCase().indexOf(q) !== -1; }) : gs.filter(function (x) { return ids.indexOf(x.id) !== -1; });
      sh.forEach(function (x) { rows.appendChild(gpRow(x)); }); if (!sh.length) rows.appendChild(el("p", "gp-msg", "No game matches that.")); };
    if (gp.all) { var q = el("input", "gp-in"); q.type = "search"; q.placeholder = "Find a team or league"; q.setAttribute("aria-label", "Find a team or league"); q.value = gp.q; q.addEventListener("input", function () { gp.q = q.value; draw(); }); list.appendChild(q); }
    draw(); list.appendChild(rows);
    if (!lk && gs.length > ids.length) { var m = el("button", "gp-more", gp.all ? "Show fewer" : "Show all " + gs.length + " games"); m.type = "button"; m.addEventListener("click", function () { gp.all = !gp.all; gp.q = ""; gpFill(); }); list.appendChild(m); }
    list.scrollTop = y;
    if (!g || (lk && gpPicked(gp.day) !== g.id)) return;
    // why this one: optional, and only DJ and Slate see it
    ft.appendChild(el("p", "gp-msg", "Why this one? Optional, and only you see it."));
    var ch = el("div", "gp-tags"); GP_TAGS.forEach(function (t) { var b = el("button", "gp-chip", t); b.type = "button"; b.setAttribute("aria-checked", gp.tags[t] ? "true" : "false"); b.setAttribute("role", "checkbox");
      b.addEventListener("click", function () { if (gp.tags[t]) delete gp.tags[t]; else gp.tags[t] = 1; b.setAttribute("aria-checked", gp.tags[t] ? "true" : "false"); }); ch.appendChild(b); }); ft.appendChild(ch);
    var nt = el("input", "gp-in"); nt.type = "text"; nt.maxLength = 200; nt.placeholder = "Anything else Slate should know"; nt.setAttribute("aria-label", "Anything else Slate should know"); nt.value = gp.note; nt.addEventListener("input", function () { gp.note = nt.value; }); ft.appendChild(nt);
    if (gp.err) ft.appendChild(el("p", "gp-msg bad", gp.err));
    var s = el("button", "gp-save", gp.busy ? "Saving…" : gpPicked(gp.day) === g.id ? "Save" : gpSlate() === g.id ? "Keep Slate's pick" : "Make it the Game of the day"); s.type = "button"; s.disabled = gp.busy; s.addEventListener("click", gpSave); ft.appendChild(s);
  }
  function gpSave() {
    if (gp.busy) return; var day = gp.day, g = gpFind(gp.id); if (!g) return; gp.busy = true; gp.err = ""; gpFill();
    gpAsk({ action: "pick", day: day, id: g.id, tags: Object.keys(gp.tags), note: gp.note }, function (err, j) {
      gp.busy = false; if (err) { gp.err = err; gpFill(); return; }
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
      var sh = el("div", "sheet ssg-sheet"), h = el("div", "ssg-head"), t = el("h3", null, "Game of the day"), x = el("button", "ssg-x", "Close"), ds = el("div", "frd-chips gp-days"); t.id = "gp-title"; x.type = "button"; ds.setAttribute("role", "tablist");
      x.addEventListener("click", gpClose); bd.addEventListener("click", function (e) { if (e.target === bd) gpClose(); }); document.addEventListener("keydown", function (e) { if (e.key === "Escape") gpClose(); });
      h.appendChild(t); h.appendChild(x); sh.appendChild(h); sh.appendChild(ds); sh.appendChild(el("div", "ssg-list gp-list")); sh.appendChild(el("div", "gp-foot")); bd.appendChild(sh); document.body.appendChild(bd);
    }
    gp.d = null; gp.err = ""; gpFill(true); bd.classList.add("open");
    gpAsk({ action: "list" }, function (err, j) {
      if (err) { gp.err = err; gpFill(); return; }
      gp.d = j; gp.open = j.open || []; gp.at = Date.now(); gpKeep(j.picks); var ks = Object.keys(j.days).sort(), want = typeof day === "string" ? day : ks.filter(function (d) { return d > j.today && !gpPicked(d); })[0];
      if (ks.length) gpGo(ks.indexOf(want) !== -1 ? want : ks[0]); else gpFill();
    });
  }
  function gpClose() { var bd = $("sheet-gotd"); if (bd) bd.classList.remove("open"); }
