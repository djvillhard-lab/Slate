  // ---------- the notifications bell (Web 4.50.0, DJ, Jan 1, 2027: "a notifications icon and menu in the app so we can avoid
  // banners and users losing messages or announcements") ----------
  // The bell sits beside Search on every page, where the gear was (n3Gear in 283-three-pages.js shows it). It opens one list, newest
  // first: friend requests, new friends, the picks reminder, yesterday's best plays, a new iPhone version, the app tour and what's new in Slate.
  // A dot on the bell means something in the list is new; opening the list clears it. Nothing leaves because it was seen: a
  // message stays until it no longer applies (picked, answered, updated) or is 30 days old. What was seen is kept on this phone.
  // Friend requests and new iPhone versions also keep their banner on the slate (renderLineup, 170-slate-page.js). People without
  // the bell (Classic menu, app builds from before the glass bar) keep the old banners and the gear.
  // Every message comes from data its own feature loads; the best plays are asked for here too, so they show before Explore is opened.
  // Notes: docs/pages/bell.md.

  // What's new, and notes from DJ. Newest first, one line each, only what someone using Slate would want to know: new features, not
  // fixes, and nothing only DJ can see. A note from DJ gets dj: 1. ids are never reused.
  var BELL_NEWS = [
    { id: "bell", d: "2027-01-01", t: "Notifications in one list", s: "Friend requests, picks reminders and new features. Settings moved: tap the hammer on your slate, or use the link below." },
    { id: "darts", d: "2027-01-01", t: "World Darts has its own page", s: "On Explore, tap Darts in the league row." },
    { id: "seeplay", d: "2026-12-31", t: "See the play", s: "Long touchdowns in the football Live feed can show you the play on a field." },
    { id: "done", d: "2026-12-31", t: "A tighter slate once games finish", s: "More games fit before you scroll." },
    { id: "condensed", d: "2026-12-31", t: "Condensed games", s: "Finished games offer the condensed game when there is one." },
    { id: "today", d: "2026-12-30", t: "Explore is about today", s: "Cards on who was born and who made history on this day." }
  ];
  var BELL_KEY = "slate-bell", BELL_DAYS = 30, BELL = { st: null, pk: "", open: false, fresh: {}, sig: "" };
  function bellOn() { return n3On() && !!slatePass() && !smOn(); }
  function bellLoad() {
    var s = null; try { s = JSON.parse(localStorage.getItem(BELL_KEY) || "null"); } catch (e) {}
    BELL.st = { at: (s && s.at) || {}, seen: (s && s.seen) || {}, fr: (s && s.fr) || {} };
    // the first time on this phone: only the newest entry, the one about the bell itself, is new
    if (!s) { BELL_NEWS.slice(1).forEach(function (n) { BELL.st.seen["n:" + n.id] = 1; }); bellSave(); }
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
    // yesterday's best plays, until they're ranked (DJ, Jan 1, 2027: "make picks a notification in alerts"). Loaded by 294-best-plays.js
    var bp = bpBell(); if (bp) add("plays:" + bp.day, "bp", bp.t, bp.s, { go: function () { nl.story = null; tourExplore("home"); tourGo("news"); window.scrollTo(0, 0); } });
    var up = $("app-upd"), upv = up && up.dataset.up;
    if (upv) add("app:" + upv, "up", "iPhone app " + upv + " is ready", "Tap to update in TestFlight.", { go: function () { location.href = "itms-beta://"; } });
    if (tourFor() && !tourSeen() && !tour.open) add("tour:" + TOUR_REV, "tour", "A quick tour of Slate", "A quick walk through the app. Tap to start.", { nod: 1, go: function () { tourStart(false); } });
    var join = 0; try { join = +localStorage.getItem("slate-joined") || 0; } catch (e) {}
    BELL_NEWS.forEach(function (n) {
      var at = +new Date(n.d + "T00:00:00");
      if (at > old && at > join - 86400000 && at <= now) add("n:" + n.id, n.dj ? "dj" : "nw", (n.dj ? "From DJ: " : "What's new: ") + n.t, n.s, { at: at });
    });
    if (dirty) bellSave();
    return out.map(function (o, i) { return [o, i]; }).sort(function (a, b) { return b[0].at - a[0].at || a[1] - b[1]; }).map(function (x) { return x[0]; });
  }
  // the dot, on both headers' bells; and the open list, only when what it holds changed
  function bellPaint() {
    var bs = [$("btn-bell"), $("l-btn-bell")]; if (!bellOn()) return;
    var its = bellItems(), n = its.filter(function (o) { return !BELL.st.seen[o.k]; }).length;
    if (BELL.open) { if (bellSig(its) !== BELL.sig) bellFill(); n = 0; }
    bs.forEach(function (b) { if (!b) return; b.classList.toggle("bl-new", n > 0); b.setAttribute("aria-label", "Notifications" + (n ? ", " + n + " new" : "")); });
  }
  function bellSig(its) { return its.map(function (o) { return o.k + o.s; }).join("|"); }
  var BELL_IC = { fr: "M5.8 8a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0-6.4 0M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M18 8v6M15 11h6", pk: "M4 12.5l5 5L20 6.5", bp: "M7 5l12 7-12 7z", up: "M12 4v11M7 10l5 5 5-5M5 20h14",
    nw: "M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z", dj: "M4 10v4h3l8 4.5v-13L7 10zM18.5 9.5a4 4 0 0 1 0 5", tour: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M15.5 8.5l-2 5-5 2 2-5z" };
  function bellRow(o) {
    var r = el(o.go ? "button" : "div", "bl-it" + (BELL.fresh[o.k] ? " new" : "")), ic = el("span", "bl-ic"), tx = el("span", "bl-tx");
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
    r.appendChild(ic); r.appendChild(tx); r.appendChild(el("span", "bl-wh", o.nod ? "" : bellDay(o.at)));
    if (o.go) { r.type = "button"; r.addEventListener("click", function () { bellClose(); o.go(); }); }
    return r;
  }
  function bellFill() {
    var bd = $("sheet-bell"), list = bd.querySelector(".ssg-list"), its = bellItems(), top = list.scrollTop;
    its.forEach(function (o) { if (!BELL.st.seen[o.k]) { BELL.fresh[o.k] = 1; BELL.st.seen[o.k] = 1; } });
    bellSave(); BELL.sig = bellSig(its);
    list.textContent = "";
    its.forEach(function (o) { list.appendChild(bellRow(o)); });
    if (!its.length) list.appendChild(el("p", "ssg-empty", "Nothing new. Friend requests, picks reminders and what's new in Slate show up here."));
    list.scrollTop = top;
  }
  function bellOpen() {
    var bd = $("sheet-bell");
    if (typeof slMenuClose === "function") slMenuClose();
    if (!bd) {
      bd = el("div", "sheet-backdrop"); bd.id = "sheet-bell";
      bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "bell-title");
      bd.addEventListener("click", function (e) { if (e.target === bd) bellClose(); });
      var sh = el("div", "sheet ssg-sheet"), h = el("div", "ssg-head"), t = el("h3", null, "Notifications"); t.id = "bell-title"; h.appendChild(t);
      var x = el("button", "ssg-x", "Close"); x.type = "button"; x.addEventListener("click", bellClose); h.appendChild(x);
      var ft = el("div", "bl-ft");
      [["Send feedback", function () { sfbOpen(); }], ["Settings", function () { openSub("settings"); showCost(); }]].forEach(function (f) {
        var b = el("button", null, f[0]); b.type = "button"; b.addEventListener("click", function () { bellClose(); f[1](); }); ft.appendChild(b);
      });
      sh.appendChild(h); sh.appendChild(el("div", "ssg-list")); sh.appendChild(ft); bd.appendChild(sh); document.body.appendChild(bd);
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && BELL.open) bellClose(); });
    }
    BELL.fresh = {}; bellLoad(); bellPicks(); bd.querySelector(".ssg-list").scrollTop = 0;
    bellFill(); bd.classList.add("open"); BELL.open = true; bellPaint(); frdNeed();
  }
  function bellClose() { var bd = $("sheet-bell"); if (bd) bd.classList.remove("open"); BELL.open = false; }
  (function () {
    ["btn-bell", "l-btn-bell"].forEach(function (id) { var b = $(id); if (b) b.addEventListener("click", function (e) { e.stopPropagation(); bellOpen(); }); });
    // friends answered, or someone asked: frdList redraws the slate's card, and the bell with it
    var draw0 = frdCardDraw; frdCardDraw = function () { draw0(); bellPaint(); };
    // the open Duo's other page: reading the list on one clears the dot on both
    window.addEventListener("storage", function (e) { if (e.key === BELL_KEY && !BELL.open) { bellLoad(); bellPaint(); } });
  })();
