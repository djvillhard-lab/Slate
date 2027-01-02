  // ---------- the notifications bell (Web 4.50.0, DJ, Jan 1, 2027: "a notifications icon and menu in the app so we can avoid
  // banners and users losing messages or announcements") ----------
  // The bell sits beside Search on every page, where the gear was (n3Gear in 283-three-pages.js shows it). It opens one list, newest
  // first: friend requests, new friends, the picks reminder, yesterday's best plays, a new iPhone version, the app tour and what's new in Slate.
  // A lit bell with a number means something in the list is unread. Tapping a message reads it, and Mark all read reads the rest (DJ,
  // Jan 1: "Ensure users can read their alerts and remove the red dot icon"). Nothing leaves because it was read: a message
  // stays until it no longer applies (picked, answered, updated) or is 30 days old. What was read is kept on this phone.
  // Friend requests and new iPhone versions also keep their banner on the slate (renderLineup, 170-slate-page.js). People without
  // the bell (Classic menu, app builds from before the glass bar) keep the old banners and the gear.
  // Every message comes from data its own feature loads; the best plays are asked for here too: this is where they open from.
  // Notes: docs/pages/bell.md.

  // The release notes behind the list's one Release notes row, and notes from DJ (a row each). Newest first, one line each, only what someone using Slate would want to know: new features, not
  // fixes, and nothing only DJ can see. A note from DJ gets dj: 1. ids are never reused.
  var BELL_NEWS = [
    { id: "hoopfeed", d: "2027-01-01", t: "See the shot, and Runs", s: "In a basketball Live feed, big baskets can show you the spot on the court, and Runs lists every stretch that swung the game." },
    { id: "socread", d: "2027-01-01", t: "Slate\u2019s analysis for soccer", s: "Live soccer feeds now get a few lines a match on who\u2019s on top, who\u2019s running it and what changed." },
    { id: "seegoal", d: "2027-01-01", t: "See the goal", s: "Goals in the soccer Live feed can show you the passes that led to them, drawn on the pitch." },
    { id: "bigplays", d: "2027-01-01", t: "Big plays in the Live feed", s: "In a football game, tap Scoring, then Scores + big plays to add long gains and turnovers." },
    { id: "stops", d: "2027-01-01", t: "Stoppages in the Live feed", s: "Small lines between plays for TV timeouts, replay reviews, injuries and hockey whistles." },
    { id: "plays", d: "2027-01-01", t: "Best plays of the day", s: "Every morning, up to ten of the best plays from the day before. Watch them, like them and rank your top five. They open from the bell." },
    { id: "compare", d: "2027-01-01", t: "Compare players", s: "Two players' seasons side by side, in every league. It's at the top of Stats." },
    { id: "widgets", d: "2027-01-01", t: "Home Screen widgets stay full", s: "Finished games fill the spots that used to go empty. Needs iPhone app 4.52.0." },
    { id: "bell", d: "2027-01-01", t: "Notifications in one list", s: "Friend requests, picks reminders and new features. Settings moved: tap the hammer on your slate, or the gear on top of the list." },
    { id: "darts", d: "2027-01-01", t: "World Darts has its own page", s: "On Explore, tap Darts in the league row." },
    { id: "seeplay", d: "2026-12-31", t: "See the play", s: "Touchdowns and big plays in the football Live feed can show you the play on a field." },
    { id: "done", d: "2026-12-31", t: "A tighter slate once games finish", s: "More games fit before you scroll." },
    { id: "condensed", d: "2026-12-31", t: "Condensed games", s: "Finished games offer the condensed game when there is one." },
    { id: "today", d: "2026-12-30", t: "Explore is about today", s: "Cards on who was born and who made history on this day." }
  ];
  var BELL_KEY = "slate-bell", BELL_DAYS = 30, BELL = { st: null, pk: "", open: false, notes: false, sig: "", rung: {}, rt: 0, ra: 0 };
  function bellOn() { return n3On() && !!slatePass() && !smOn(); }
  function bellLoad() {
    var s = null; try { s = JSON.parse(localStorage.getItem(BELL_KEY) || "null"); } catch (e) {}
    BELL.st = { at: (s && s.at) || {}, seen: (s && s.seen) || {}, fr: (s && s.fr) || {} };
    return BELL.st;
  }
  function bellSave() { try { localStorage.setItem(BELL_KEY, JSON.stringify(BELL.st)); } catch (e) {} }
  function bellDay(ms) {
    var iso = function (t) { var d = new Date(t); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
    var a = iso(ms), n = Math.round((new Date(iso(Date.now()) + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);
    return n <= 0 ? "Today" : n === 1 ? "Yesterday" : fmtDate(a, n < 7 ? { weekday: "short" } : { month: "short", day: "numeric" });
  }
  // the picks reminder, asked for when the slate draws (that is when its banner used to be made): the same rules as the banner
  function bellPicks() { bpLoad(); var c = dvNudge(true); BELL.pk = c ? c.querySelector("em").textContent : ""; }
  function bellItems() {
    var st = BELL.st || bellLoad(), now = Date.now(), old = now - BELL_DAYS * 86400000, out = [], dirty = false;
    function add(k, ic, t, s, o) {
      o = o || {};
      if (!o.at && !st.at[k]) { st.at[k] = now; dirty = true; }
      o.k = k; o.ic = ic; o.t = t; o.s = s; o.at = o.at || st.at[k]; out.push(o);
    }
    var d = FRD.data;
    if (d) {
      d.asks.forEach(function (a) { add("ask:" + a.id, "fr", a.name + " wants to be your friend", "Friends can see each other's slate for the day.", { ask: a.id }); });
      // a new friend is remembered here, so the message stays after its banner is closed
      d.friends.forEach(function (f) { if (FRD.seen && FRD.seen.indexOf(f.id) === -1 && !st.fr[f.id]) { st.fr[f.id] = now; dirty = true; } });
      d.friends.forEach(function (f) {
        if (!(st.fr[f.id] > old)) return;
        add("fr:" + f.id, "fr", "You and " + f.name + " are friends", "Tap to see their slate.", { at: st.fr[f.id], go: function () { if (FRD.seen && FRD.seen.indexOf(f.id) === -1) { FRD.seen.push(f.id); frdSeenSave(); } FRD.pick = f.id; frdCardDraw(); frdOpen(); } });
      });
    }
    if (BELL.pk) add("picks:" + dvDay(), "pk", "Make today's picks", BELL.pk, { go: function () { dv.pv = "today"; dv.pd = ""; nl.story = null; tourExplore("play"); tourGo("news"); } });
    // yesterday's best plays, all day: the only way in, and the way back to the ranking, so ranked ones stay and count as read (DJ, Jan 1, 2027: "make picks a notification in alerts"). Loaded by 294-best-plays.js
    var bp = bpBell(); if (bp) { if (bp.done) st.seen[bp.key] = 1; add(bp.key, "bp", bp.t, bp.s, { go: bp.go }); }
    // DJ only: a day without a Game of the day pick (gpBell, 239-gotd-pick.js). Reading it reads the days it names, so it lights again only for another day, or a pick that moved
    var gd = gpBell(); if (gd && gd.done) { st.seen.gotd = 1; add("gotd", "gd", gd.t, gd.s, { at: new Date().setHours(0, 0, 0, 0), nod: 1, go: gd.go }); }
    else if (gd) {
      var gk = "gotd:" + gd.tokens.join("+"), tk = gd.tokens.map(function (x) { return "gotd." + x; });
      tk.forEach(function (x) { if (!st.at[x]) { st.at[x] = now; dirty = true; } });
      if (st.seen[gk]) tk.forEach(function (x) { if (!st.seen[x]) { st.seen[x] = 1; dirty = true; } }); else if (tk.every(function (x) { return st.seen[x]; })) st.seen[gk] = 1;
      add(gk, "gd", gd.t, gd.s, { at: Math.max.apply(null, tk.map(function (x) { return st.at[x]; })), go: gd.go });
    }
    var up = $("app-upd"), upv = up && up.dataset.up;
    if (upv) add("app:" + upv, "up", "iPhone app " + upv + " is ready", "Tap to update in TestFlight.", { go: function () { location.href = "itms-beta://"; } });
    if (tourFor() && !tourSeen() && !tour.open) add("tour:" + TOUR_REV, "tour", "A quick tour of Slate", "A quick walk through the app. Tap to start.", { nod: 1, go: function () { tourStart(false); } });
    var join = 0; try { join = +localStorage.getItem("slate-joined") || 0; } catch (e) {}
    // DJ (Jan 1): "Make what's new just one alert and selecting opens the release notes." One row, always in the list and always
    // read: it never lights, counts or rings the bell (DJ, same day: "Release notes is alerting me. Don't do that for me or any users")
    var news = null;
    BELL_NEWS.forEach(function (n) {
      var at = +new Date(n.d + "T00:00:00");
      if (n.dj) { if (at > old && at > join - 86400000 && at <= now) add("n:" + n.id, "dj", "From DJ: " + n.t, n.s, { at: at }); return; }
      if (news || at > now) return; news = n;
      st.seen["n:" + n.id] = 1;
      add("n:" + n.id, "nw", "Release notes", "Latest: " + n.t + ".", { at: at, stay: 1, go: bellNotes });
    });
    if (dirty) bellSave();
    return out.map(function (o, i) { return [o, i]; }).sort(function (a, b) { return b[0].at - a[0].at || a[1] - b[1]; }).map(function (x) { return x[0]; });
  }
  // the lit bell and its count, on both headers' bells; and the open list, only when what it holds changed
  function bellPaint() {
    var bs = [$("btn-bell"), $("l-btn-bell")]; if (!bellOn()) return; gpLoad();
    var its = bellItems(), un = its.filter(function (o) { return !BELL.st.seen[o.k]; }), n = un.length;
    if (BELL.open && !BELL.notes && bellSig(its) !== BELL.sig) bellFill();
    bs.forEach(function (b) { if (!b) return; b.classList.toggle("bl-new", n > 0); b.dataset.n = n > 9 ? "9+" : n || ""; b.setAttribute("aria-label", "Notifications" + (n ? ", " + n + " unread" : "")); });
    // it rings once for messages it hasn't rung for: when Slate opens with something unread, and when a new one comes in (DJ,
    // Jan 1: "make it more obvious with a ring animation, lighting up"). Never on a loop. The wait lets the ones that load together ring together
    if (!BELL.rt && un.some(function (o) { return !BELL.rung[o.k]; })) BELL.rt = setTimeout(bellRing, 900);
  }
  function bellRing() {
    BELL.rt = 0; if (BELL.open || document.hidden || !bellOn() || wl.open) return;   // the next paint tries again
    var bs = [$("btn-bell"), $("l-btn-bell")].filter(function (b) { return b && b.getClientRects().length; }); if (!bs.length) return;
    var un = bellItems().filter(function (o) { return !BELL.st.seen[o.k] && !BELL.rung[o.k]; }); if (!un.length) return;
    un.forEach(function (o) { BELL.rung[o.k] = 1; });
    if (Date.now() - BELL.ra < 6000) return;   // still loading after it just rang: the count goes up, one ring is enough
    BELL.ra = Date.now();
    bs.forEach(function (b) { b.classList.add("bl-ring"); setTimeout(function () { b.classList.remove("bl-ring"); }, 1700); });
  }
  function bellSig(its) { return its.map(function (o) { return o.k + o.s + (BELL.st.seen[o.k] ? "" : "*"); }).join("|"); }
  function bellRead(ks) { ks.forEach(function (k) { BELL.st.seen[k] = 1; }); bellSave(); bellPaint(); if (FRD.data) frdDot(); }
  var BELL_IC = { fr: "M5.8 8a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0-6.4 0M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M18 8v6M15 11h6", pk: "M4 12.5l5 5L20 6.5", bp: "M7 5l12 7-12 7z", gd: "M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z", up: "M12 4v11M7 10l5 5 5-5M5 20h14",
    nw: "M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z", dj: "M4 10v4h3l8 4.5v-13L7 10zM18.5 9.5a4 4 0 0 1 0 5", tour: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M15.5 8.5l-2 5-5 2 2-5z" };
  function bellRow(o) {
    var r = el(o.go ? "button" : "div", "bl-it" + (BELL.st.seen[o.k] ? "" : " new")), ic = el("span", "bl-ic"), tx = el("span", "bl-tx");
    ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg>';
    ic.querySelector("path").setAttribute("d", BELL_IC[o.ic]);
    tx.appendChild(el("b", null, o.t)); tx.appendChild(el("em", null, o.s));
    if (o.ask) {
      var bt = el("span", "bl-bt");
      [["Accept", "accept"], ["No thanks", "no"]].forEach(function (b, i) {
        var x = el("button", "frd-act" + (i ? "" : " on"), b[0]); x.type = "button";
        x.addEventListener("click", function () { [].forEach.call(bt.children, function (y) { y.disabled = true; }); if (!i) FRD.fresh = o.ask; frdList({ action: b[1], id: o.ask }); });
        bt.appendChild(x);
      });
      tx.appendChild(bt);
    }
    r.appendChild(ic); r.appendChild(tx); var wh = el("span", "bl-wh", o.nod ? "" : bellDay(o.at)); r.appendChild(wh);
    if (!BELL.st.seen[o.k]) wh.appendChild(el("span", "bl-sr", "Unread"));
    if (o.go) r.type = "button";
    // the whole row reads it, also one that opens nothing (Accept and No thanks answer it instead)
    r.addEventListener("click", function (e) { if (e.target.closest(".bl-bt")) return; if (o.go && !o.stay) bellClose(); bellRead([o.k]); if (o.go) o.go(); });
    return r;
  }
  // the sheet's two pages: the list, and the release notes (in plain words, by day; the full history stays in Settings)
  function bellHead(notes) {
    var bd = $("sheet-bell"); BELL.notes = notes; bd.classList.toggle("notes", notes);
    $("bell-title").textContent = notes ? "Release notes" : "Notifications";
    bd.querySelector(".bl-ft button").textContent = notes ? "Full release history" : "Send feedback";
  }
  function bellNotes() {
    var list = $("sheet-bell").querySelector(".ssg-list"), day = "";
    bellHead(true); list.textContent = "";
    BELL_NEWS.forEach(function (n) {
      if (n.dj) return;
      if (n.d !== day) { day = n.d; list.appendChild(el("p", "ssg-sec", fmtDate(day, { weekday: "long", month: "long", day: "numeric" }))); }
      var r = el("div", "bl-nt"); r.appendChild(el("b", null, n.t)); r.appendChild(el("em", null, n.s)); list.appendChild(r);
    });
    list.scrollTop = 0;
  }
  function bellHistory() {
    openSub("settings"); setPageOpen("about");
    setTimeout(function () { if ($("rel-list").hidden) $("rel-tg").click(); $("rel-sec").scrollIntoView({ block: "start" }); window.scrollBy(0, -tourHead() - 8); }, 380);
  }
  function bellFill() {
    var bd = $("sheet-bell"), list = bd.querySelector(".ssg-list"), its = bellItems(), top = list.scrollTop;
    BELL.sig = bellSig(its); bd.querySelector(".bl-all").hidden = !its.some(function (o) { return !BELL.st.seen[o.k]; });
    list.textContent = "";
    its.forEach(function (o) { list.appendChild(bellRow(o)); });
    if (!its.length) list.appendChild(el("p", "ssg-empty", "Nothing new. Friend requests, picks reminders and release notes show up here."));
    list.scrollTop = top;
  }
  function bellOpen() {
    var bd = $("sheet-bell");
    if (typeof slMenuClose === "function") slMenuClose();
    if (!bd) {
      bd = el("div", "sheet-backdrop"); bd.id = "sheet-bell";
      bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "bell-title");
      bd.addEventListener("click", function (e) { if (e.target === bd) bellClose(); });
      var sh = el("div", "sheet ssg-sheet"), h = el("div", "ssg-head"), t = el("h3", null, "Notifications"); t.id = "bell-title";
      var bk = el("button", "bl-rd bl-bk"); bk.type = "button"; bk.setAttribute("aria-label", "Back to notifications"); bk.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
      bk.addEventListener("click", function () { bellHead(false); bellFill(); });
      // DJ (Jan 1): "Make settings an icon selectable at the top of the page after selecting alerts"
      var gr = el("button", "bl-rd bl-gr"); gr.type = "button"; gr.setAttribute("aria-label", "Settings"); gr.appendChild($("btn-settings").querySelector("svg").cloneNode(true));
      gr.addEventListener("click", function () { bellClose(); openSub("settings"); showCost(); });
      h.appendChild(bk); h.appendChild(t); h.appendChild(gr);
      var x = el("button", "ssg-x", "Close"); x.type = "button"; x.addEventListener("click", bellClose); h.appendChild(x);
      var ft = el("div", "bl-ft");
      var fb = el("button", null, "Send feedback"); fb.type = "button"; fb.addEventListener("click", function () { var n = BELL.notes; bellClose(); if (n) bellHistory(); else sfbOpen(); }); ft.appendChild(fb);
      var al = el("button", "bl-all", "Mark all read"); al.type = "button"; al.addEventListener("click", function () { bellRead(bellItems().map(function (o) { return o.k; })); }); ft.appendChild(al);
      sh.appendChild(h); sh.appendChild(el("div", "ssg-list")); sh.appendChild(ft); bd.appendChild(sh); document.body.appendChild(bd);
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && BELL.open) bellClose(); });
    }
    bellLoad(); bellPicks(); bd.querySelector(".ssg-list").scrollTop = 0;
    bellHead(false); bellFill(); bd.classList.add("open"); BELL.open = true; bellPaint(); frdNeed();
  }
  function bellClose() { var bd = $("sheet-bell"); if (bd) bd.classList.remove("open"); BELL.open = false; }
  (function () {
    ["btn-bell", "l-btn-bell"].forEach(function (id) { var b = $(id); if (b) b.addEventListener("click", function (e) { e.stopPropagation(); bellOpen(); }); });
    // friends answered, or someone asked: frdList redraws the slate's card, and the bell with it
    var draw0 = frdCardDraw; frdCardDraw = function () { draw0(); bellPaint(); };
    // the Friends button's dot goes once the ask has been read in the bell's list; the ask itself waits in both places
    var dot0 = frdDot; frdDot = function () {
      dot0(); if (!bellOn() || !FRD.data) return;
      var st = BELL.st || bellLoad(), n = FRD.data.asks.some(function (a) { return !st.seen["ask:" + a.id]; });
      document.querySelectorAll("#lineup-body .frd-btn").forEach(function (b) { b.classList.toggle("dot", n); });
    };
    // coming back to Slate after a while counts as opening it: what is still unread rings once more
    var away = 0; document.addEventListener("visibilitychange", function () {
      if (document.hidden) { away = Date.now(); return; }
      if (away && Date.now() - away > 15 * 60000) BELL.rung = {};
      if (BELL.st) bellPaint();
    });
    // the open Duo's other page: reading a message on one reads it on both
    window.addEventListener("storage", function (e) { if (e.key === BELL_KEY) { bellLoad(); bellPaint(); if (FRD.data) frdDot(); } });
  })();
