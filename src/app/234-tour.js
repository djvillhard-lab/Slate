  // ---------- the app tour (3.205.0, DJ Dec 2, 2026) ----------
  // DJ: "create the new user tour of the app, and make it available for existing users as a card on top of slate page".
  // One guided tour: it moves through the real pages and lights one thing at a time (a ring around it, the rest dimmed)
  // with a small panel that says what it is. New people get it right after the welcome walkthrough; everyone else gets a
  // "A quick tour of Slate" card at the top of the slate. Closing the card asks once more; finishing the tour
  // removes the card. Settings > Help and about > Take the app tour runs it again any time.
  // DRAFT: only an admin (DJ) sees the card, the Settings row and the tour after the welcome until TOUR_ALL is true.
  // Notes: docs/pages/tour.md. The tour only reads other pages' elements and state (dv.tab for Explore, N3.row for the
  // hammer row); it changes nothing in their files.
  var TOUR_ALL = false;
  // 3.258.0 (DJ, Dec 16): the tour became a walkthrough of what Slate does today, for people already using it. TOUR_REV
  // goes up when the tour gets a real round of new stops: a "done" or "skip" from an older tour no longer counts, so the
  // card comes back once for everyone.
  // 3.261.0 to 3.264.2 a one-minute video stood in for the tour. 3.265.0 (DJ: "I want to get away from the video idea and
  // go to a guided tour again. Simple, no more than 8 total tour stops"): the guided tour is back with 8 stops at most,
  // each opening what it talks about. TOUR_REV 6 brings the card back once, whatever was saved for the video.
  var TOUR_REV = 7;   // 3.297.0: reworked for new people
  var tour = { open: false, i: 0, steps: [], ask: false, preview: false, t: 0, el: null, ring: null, box: null, raf: 0 };
  function tourFor() { return TOUR_ALL || isAdmin(); }
  function tourSeen() { try { var v = localStorage.getItem("slate-tour") || ""; return v && v.split(":")[1] == TOUR_REV ? v : ""; } catch (e) { return ""; } }
  // "done" (finished it) or "skip" (closed the card and said yes): kept on the phone and in the person's own documents,
  // so a second phone or the app and Safari agree
  function tourMark(how) {
    how = how + ":" + TOUR_REV;
    try { localStorage.setItem("slate-tour", how); } catch (e) {}
    if (db && uid && slatePass()) db.collection("data/users/" + uid).doc("tour").set({ state: how, at: new Date().toISOString(), v: SLATE_VERSION }).then(function () {}, function () {});
  }
  (function () {
    var n = 0, t = setInterval(function () {
      if (++n > 60) { clearInterval(t); return; }
      if (!db || !uid) return;
      clearInterval(t);
      if (tourSeen() || !slatePass()) return;
      db.collection("data/users/" + uid).doc("tour").get().then(function (s) {
        var d = s.exists ? s.data() || {} : null;
        if (d && d.state) { try { localStorage.setItem("slate-tour", d.state); } catch (e) {} if (state.view === "lineup") keepScroll(renderLineup); }
      }, function () {});
    }, 500);
  })();
  function tourNav3() { return typeof n3On === "function" && n3On(); }
  function tourGo(v) {
    if (state.view === v) return;
    if (tourNav3() && (v === "lineup" || v === "news" || v === "games")) n3Go(v);
    else if (v === "lineup" || v === "news" || v === "games") setView(v);
    else if (window.SlateApp && window.SlateApp.go) window.SlateApp.go(v);
  }
  function tourExplore(tab) { if (typeof dv === "object" && dv) { if (dv.tab !== tab || dv.lg) { dv.tab = tab; dv.lg = ""; dv.lgMore = false; if (state.view === "news" && typeof renderNews === "function") renderNews(true); } } }
  function tourRow(on) { if (typeof N3 === "object" && N3 && N3.row !== on) { N3.row = on; if (typeof n3Draw === "function") n3Draw(); } }
  function tourTop() { if (isDuo && $("pane-r")) $("pane-r").scrollTop = 0; window.scrollTo({ top: 0, left: 0, behavior: "instant" }); }
  // the first one of these that is on screen
  function tourFind(sels) {
    for (var i = 0; i < sels.length; i++) {
      var list = []; try { list = document.querySelectorAll(sels[i]); } catch (e) {}
      for (var j = 0; j < list.length; j++) { var r = list[j].getBoundingClientRect(); if (r.width > 4 && r.height > 4 && !list[j].closest("[hidden]")) return list[j]; }
    }
    return null;
  }
  // each step: where it happens (go), what to light (at, first match wins; none = the panel sits in the middle), when it
  // applies (when), and what it says. Words are plain and short; the page itself does the showing.
  // 3.258.2 (DJ: "showing off the buttons on slate page, should immediately open them and point to what it's talking
  // about"): the View menu, Suggestions, Friends and (in the app) Board stops open the real thing, under the tour's shade,
  // and light it. Every step closes whatever the one before opened.
  function tourMenuOff() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-tourhid]"), function (e) { e.hidden = false; e.removeAttribute("data-tourhid"); });
    try { if ($("sl-menu") && typeof slMenuClose === "function") slMenuClose(); } catch (e) {}
    try { if ($("sheet-ssg") && $("sheet-ssg").classList.contains("open")) ssgClose(); } catch (e) {}
    try { if ($("sheet-frd") && $("sheet-frd").classList.contains("open")) frdClose(); } catch (e) {}
    try { if ($("sheet-board") && $("sheet-board").classList.contains("open")) closeBoard(); } catch (e) {}
  }
  function tourAt(s) { return typeof s.at === "function" ? s.at() : s.at; }
  // 3.266.0 (DJ: "Make it interactive with the user, so they have to press the buttons that open different pages and
  // popups to keep the tour going. Straying away from the instructions of the guided tour should ask to end the tour or
  // continue it"): every stop has two parts. First the panel says what to tap and lights it (tap); the person taps the
  // real button and the app does what it always does. When that has happened (done), the panel says what they are
  // looking at, lights it (at, plus) and offers Next. A tap anywhere else asks: Keep going or End tour (tourGuard).
  function tourTrim() {
    // a short screen can't fit the whole View menu with the panel: only its Design and Light or dark rows (put back
    // when the stop closes, tourMenuOff), and the menu placed again for its new height the way slMenu places it
    var m = $("sl-menu"), b = tourFind(["#lineup-body .sl-sort"]); if (!m || !b || m.offsetHeight + 320 <= window.innerHeight) return;
    Array.prototype.forEach.call(m.querySelectorAll(".sl-menu-h"), function (h) {
      if (h.textContent === "Design" || h.textContent === "Light or dark") return;
      [h, h.nextElementSibling].forEach(function (e) { if (e && !e.hidden) { e.hidden = true; e.setAttribute("data-tourhid", ""); } });
    });
    var r = b.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, vh = window.innerHeight;
    var below = r.bottom + 8 + h < vh - 8, beside = !below && r.left - 8 - w >= 8;
    m.style.left = (beside ? r.left - 8 - w : Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))) + "px";
    m.style.top = (below ? r.bottom + 8 : beside ? Math.max(8, Math.min(r.top, vh - h - 8)) : Math.max(8, Math.min(r.top - 8 - h, vh - h - 8))) + "px";
  }
  // 3.297.0 (DJ, Dec 22: "Rework the new user guided tour"): written for someone who just finished the setup. Their
  // slate first (a game, then its full matchup), then making it theirs (View, ✦), getting around (Explore, All games)
  // and where their slate rules live. Friends and the hammer's pages are left for later: a new person has no friends
  // yet, and the bar shows the hammer's pages on its own. Every stop's go() puts the app where the stop needs it.
  // the open Duo: a matchup opened from the slate sits beside it; the next stop gives the slate the whole screen back
  function tourSolo() { if (typeof PANE !== "undefined" && PANE && document.documentElement.classList.contains("pn-left")) ["a", "b"].forEach(function (id) { try { window.parent.slatePaneClose(id); } catch (e) {} }); }
  function tourSteps() {
    var nav3 = tourNav3() && !(typeof SD === "object" && SD && SD.on);   // the Duo sidebar test draws the bar in the app instead
    function sheet(id) { var x = $(id); return !!(x && x.classList.contains("open")); }
    return [
      { title: "Your slate", ask: "Tonight's games, picked from your answers. Tap one.", text: "The quick look: the line, players to watch, then the live score.",
        tap: ["#lineup-body .g"], cardOnly: true, done: function () { return !!tourFind(["#lineup-body .tray"]); }, at: ["#lineup-body .g:has(.tray)", "#lineup-body .tray"],
        go: function () { tourRow(false); tourGo("lineup"); tourTop(); } },
      { title: "Full matchup", ask: "Tap Full matchup.", text: "Everything on this game: the preview, a live play by play, then the box score.",
        tap: ["#lineup-body .tray-fm > *"], paneDone: true, done: function () { return state.view === "game"; }, at: ["#game-body > *:first-child"],
        go: function () { tourGo("lineup"); if (!tourFind(["#lineup-body .tray"])) { var g = tourFind(["#lineup-body .g .g-main", "#lineup-body .g"]); if (g) g.click(); } } },
      { title: "View", ask: "Back on your slate. Tap View.", solo: true, text: "Four designs, light or dark, text size. Try one.",
        tap: ["#lineup-body .sl-sort"], done: function () { return !!$("sl-menu"); }, at: ["#sl-menu"], plus: ["#lineup-body .sl-sort"], see: tourTrim,
        go: function () { tourGo("lineup"); tourTop(); } },
      { title: "Suggestions", ask: "Tap ✦.", text: "Good games your rules didn't pick. + adds one.",
        tap: ["#lineup-body .ssg-btn:not(.frd-btn):not(.ds-quick)"], done: function () { return sheet("sheet-ssg"); }, at: ["#sheet-ssg.open .sheet"],
        go: function () { tourGo("lineup"); tourTop(); } },
      { title: "Explore", ask: "Tap Explore.", text: "The day in sports, and Make Picks on the best games.",
        tap: ['#n3-bar [data-p="news"]'], done: function () { return state.view === "news"; }, at: [".dv-tabs"], when: function () { return nav3; },
        go: function () { tourRow(false); tourExplore("home"); tourGo("lineup"); tourTop(); } },
      { title: "All games", ask: "Tap All games.", text: "Every game today, league by league. You can swipe between pages too.",
        tap: ['#n3-bar [data-p="games"]'], done: function () { return state.view === "games"; }, at: ["#games-body .ag-top", "#games-body .ag-sec"], when: function () { return nav3; },
        go: function () { tourRow(false); tourGo("news"); tourExplore("home"); tourTop(); } },
      { title: "Settings", ask: "Tap the gear.", text: "My slate has your slate rules: teams, players and leagues. Change them any time.", end: true,
        tap: ["#l-btn-settings", "#btn-settings"], done: function () { return state.view === "settings"; }, at: ["button:has(#sp-slate)"],
        go: function () { tourRow(false); tourGo("lineup"); tourTop(); } }
    ].filter(function (s) { return !s.when || s.when(); });
  }
  function tourStart(preview) {
    if (tour.open) return;
    if (typeof wl === "object" && wl.open) return;
    if ($("app-wait")) return;  // Safari waiting for the app to open: the app runs the tour on its first open
    tour.open = true; tour.i = 0; tour.preview = !!preview; tour.steps = tourSteps(); tour.ask = false;
    if (state.menuOpen) { state.menuOpen = false; render(); }
    var o = el("div", "tour"); o.id = "tour"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "App tour");
    // the page stays live under the tour: only the lit thing takes taps (tourGuard), so the shade lets them through
    var shade = el("div", "tour-shade"); o.appendChild(shade);
    var ring = el("div", "tour-ring"); ring.hidden = true; o.appendChild(ring);
    // 3.266.2 (DJ: "show an icon of sorts of where the user should tap on the screen"): a pulsing finger on the spot to tap
    var hand = el("div", "tour-tap"); hand.hidden = true; hand.setAttribute("aria-hidden", "true");
    hand.innerHTML = '<i></i><svg viewBox="0 0 24 24" fill="currentColor" stroke="#000" stroke-width="1" stroke-linejoin="round"><path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10l.1-.1a1.5 1.5 0 0 1 2.9.6v.6a1.5 1.5 0 0 1 2.9.5v.5a1.5 1.5 0 0 1 2.6 1V17a5 5 0 0 1-5 5h-1.8a5 5 0 0 1-4-2l-3.4-4.6a1.5 1.5 0 0 1 2.3-1.9L9 15z"/></svg>';
    o.appendChild(hand); tour.hand = hand;
    var box = el("div", "tour-box"); box.setAttribute("aria-live", "polite"); o.appendChild(box);
    document.body.appendChild(o); document.documentElement.classList.add("tour-on");
    tour.el = o; tour.ring = ring; tour.box = box;
    window.addEventListener("resize", tourPlace); window.addEventListener("scroll", tourPlace, true);
    ["touchstart", "pointerdown", "mousedown", "click"].forEach(function (k) { document.addEventListener(k, tourGuard, { capture: true, passive: false }); });
    // a sheet sliding up or a card redrawing moves things without a scroll: keep the ring on it, and notice the tap
    tour.iv = setInterval(function () { tourTick(); tourPlace(); }, 300);
    tourShow();
  }
  function tourClose(finished) {
    if (!tour.open) return;
    tour.open = false; clearTimeout(tour.t); clearInterval(tour.iv); cancelAnimationFrame(tour.raf);
    window.removeEventListener("resize", tourPlace); window.removeEventListener("scroll", tourPlace, true);
    ["touchstart", "pointerdown", "mousedown", "click"].forEach(function (k) { document.removeEventListener(k, tourGuard, { capture: true, passive: false }); });
    if (tour.el) tour.el.remove(); tour.el = null; document.documentElement.classList.remove("tour-on");
    tourRow(false); tourExplore("home"); tourMenuOff();
    if (finished && !tour.preview) tourMark("done");
    tourGo("lineup"); tourTop();
    if (state.view === "lineup") keepScroll(renderLineup);
    if (finished) toast(tour.preview ? "That's the tour a new person gets. Nothing was saved." : "Tour done. Settings > Help and about has it any time.", null, 5000);
    else if (!tour.preview && tourFor() && !tourSeen()) toast("The tour card stays on your slate until you finish it.", null, 4000);
  }
  // what may be tapped right now: the panel, and the lit button (or, once it has opened, what it opened)
  function tourOk(t) {
    if (!t || !t.closest) return false;
    if (tour.box && tour.box.contains(t)) return true;
    if (tour.asking) return false;
    var s = tour.steps[tour.i]; if (!s) return false;
    var ok = tour.see ? [tour.target, s.plus ? tourFind(s.plus) : null] : [tourFind(s.tap)];
    // inside a lit game, only the card itself: its Feed button and links would leave the tour without asking
    if (!tour.see && s.cardOnly && t.closest("#lineup-body .g") && t.closest("a, button")) return false;
    return ok.some(function (e) { return e && (e === t || e.contains(t)); });
  }
  function tourGuard(e) {
    if (!tour.open || tourOk(e.target)) { if (tour.open && !tour.see && e.type === "click") tour.tapped = true; if (tour.open && !tour.see) [120, 320, 700].forEach(function (ms) { setTimeout(tourTick, ms); }); return; }
    e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    if (!tour.asking) tourAsk();   // on the first touch: a blocked touch makes no click on a phone
  }
  // a tap off the tour: keep going or end it
  function tourAsk() {
    tour.asking = true; clearTimeout(tour.t); if (tour.hand) tour.hand.hidden = true;
    var box = tour.box; box.textContent = "";
    var p = el("p"); p.appendChild(el("b", null, "Leave the tour? ")); p.appendChild(document.createTextNode("It's waiting for a tap on what's lit.")); box.appendChild(p);
    var foot = el("div", "tour-foot");
    var end = el("button", "tour-end", "End tour"); end.type = "button"; end.addEventListener("click", function () { tourClose(false); });
    var keep = el("button", "tour-next", "Keep going"); keep.type = "button"; keep.addEventListener("click", function () { tour.asking = false; tourPanel(); });
    foot.appendChild(end); foot.appendChild(keep); box.appendChild(foot);
    tourPlace();
  }
  // the tap happened (the menu is open, the page changed): show what it opened
  function tourTick() {
    if (!tour.open || tour.see || tour.asking) return;
    var s = tour.steps[tour.i]; if (!s || !s.done) return;
    var ok = false; try { ok = s.done(); } catch (e) {}
    // the open Duo: the matchup opens in the other page, so the tap itself counts
    if (!ok && s.paneDone && typeof PANE !== "undefined" && PANE && tour.tapped) ok = true;
    if (!ok) return;
    tour.see = true; try { if (s.see) s.see(); } catch (e) {}
    tourPanel();
  }
  function tourShow() {
    var s = tour.steps[tour.i]; if (!s) return;
    clearTimeout(tour.t); tour.asking = false; tour.see = false; tour.tapped = false;
    tourMenuOff();
    if (s.solo) tourSolo();
    try { if (s.go) s.go(); } catch (e) {}
    tourPanel();
  }
  function tourPanel() {
    var s = tour.steps[tour.i]; if (!s) return;
    clearTimeout(tour.t);
    var box = tour.box; box.textContent = ""; box.style.opacity = "0";
    var p = el("p"); p.appendChild(el("b", null, s.title + " ")); p.appendChild(document.createTextNode(tour.see ? s.text : s.ask)); box.appendChild(p);
    var foot = el("div", "tour-foot");
    foot.appendChild(el("span", "tour-n", (tour.i + 1) + "/" + tour.steps.length));
    var x = el("button", "tour-end", "End"); x.type = "button"; x.setAttribute("aria-label", "End the tour"); x.addEventListener("click", function () { tourClose(false); }); foot.appendChild(x);
    // Next shows once the tap has happened (or when the button isn't on the page, so no one gets stuck)
    var nx = el("button", "tour-next", s.end ? "Finish" : "Next"); nx.type = "button";
    nx.addEventListener("click", function () { if (s.end) { tourClose(true); return; } tour.i++; tourShow(); });
    nx.hidden = !tour.see; foot.appendChild(nx); box.appendChild(foot);
    tour.nudged = false; tour.found = false; tour.target = null; tour.ring.hidden = true; tour.el.classList.remove("lit"); tour.box.classList.add("mid"); tour.box.style.top = ""; tour.box.style.bottom = ""; tour.box.style.left = tour.box.style.right = tour.box.style.margin = tour.box.style.width = "";
    // the page draws what the step asked for, then the ring finds it (scrolled into view if it is off screen)
    tour.t = setTimeout(function () {
      var t = tourFind(tour.see ? (s.at ? tourAt(s) : []) : s.tap); tour.target = t; tour.found = true;
      if (!tour.see && !t) nx.hidden = false;
      if (t && !t.closest("#sl-menu, .sheet-backdrop, .n3")) { var r = t.getBoundingClientRect(), vh = window.innerHeight; if (r.top < tourHead() + 4 || r.bottom > vh - 140) { t.scrollIntoView({ block: "center" }); } }
      tour.t = setTimeout(tourPlace, t ? 120 : 0);
    }, 260);
  }
  // where the page header ends (it stays put over the page, so nothing lit should sit under it)
  function tourHead() { var hd = tourFind(["header.top"]); return hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0; }
  function tourPlace() {
    if (!tour.open) return;
    cancelAnimationFrame(tour.raf);
    tour.raf = requestAnimationFrame(function () {
      var t = tour.target, ring = tour.ring, box = tour.box, st = tour.steps[tour.i];
      // the page redrew under the tour (live scores, a sheet filling in): find the lit thing again
      if (tour.found && (!t || !t.isConnected) && st) { var sel = tour.see ? (st.at ? tourAt(st) : null) : st.tap; if (sel) t = tour.target = tourFind(sel); }
      if (!t || !t.isConnected) { ring.hidden = true; tour.el.classList.remove("lit"); tour.hand.hidden = true; box.classList.remove("ar-up", "ar-dn", "ar-rt"); box.classList.add("mid"); box.style.top = ""; box.style.bottom = ""; box.style.left = box.style.right = box.style.margin = box.style.width = ""; box.style.opacity = "1"; return; }
      var r = t.getBoundingClientRect(), pad = 6, vh = window.innerHeight;
      // plus: a second thing lit in the same ring (View's button with its menu, the bar with the day arrows)
      var p2 = tour.see && st && st.plus ? tourFind(st.plus) : null;
      if (p2) { var q = p2.getBoundingClientRect(); r = { left: Math.min(r.left, q.left), top: Math.min(r.top, q.top), right: Math.max(r.right, q.right), bottom: Math.max(r.bottom, q.bottom) }; r.width = r.right - r.left; r.height = r.bottom - r.top; }
      var top = Math.max(4, r.top - pad), bot = Math.min(vh - 4, r.bottom + pad);
      ring.hidden = false; tour.el.classList.add("lit");
      ring.style.left = (r.left - pad) + "px"; ring.style.top = top + "px"; ring.style.width = (r.width + pad * 2) + "px"; ring.style.height = Math.max(0, bot - top) + "px";
      var hd = tour.hand, ask = !tour.see && !tour.asking;
      hd.hidden = !ask;
      if (ask) { var hr = t.getBoundingClientRect(); hd.style.left = (hr.left + hr.width / 2) + "px"; hd.style.top = (hr.top + hr.height / 2) + "px"; }
      box.classList.remove("mid");
      // 3.266.1 (DJ: "use less space for the help text and focus on gently pointing out specific pieces"): a small
      // bubble right next to what is lit, its arrow pointing at it: under it or over it (the side with room, below
      // first in the top half), beside it on a wide short screen, else at the bottom of the screen with no arrow
      box.classList.remove("ar-up", "ar-dn", "ar-rt"); box.style.left = box.style.top = box.style.bottom = "";
      var vw = window.innerWidth, w = box.offsetWidth, h = box.offsetHeight, cx = (r.left + r.right) / 2, gap = 11;
      var below = bot + gap + h <= vh - 8, above = top - gap - h >= 8, side = r.left - pad - gap - w >= 8;
      if (below || above) {
        var dn = below && (!above || (top + bot) / 2 < vh * 0.55), bl = Math.max(8, Math.min(vw - 8 - w, cx - w / 2));
        box.style.left = bl + "px";
        if (dn) box.style.top = (bot + gap) + "px"; else box.style.top = (top - gap - h) + "px";
        box.classList.add(dn ? "ar-up" : "ar-dn"); box.style.setProperty("--ax", Math.max(16, Math.min(w - 16, cx - bl)) + "px");
      } else if (side) {
        var bt = Math.max(8, Math.min(vh - 8 - h, (top + bot) / 2 - h / 2));
        box.style.left = (r.left - pad - gap - w) + "px"; box.style.top = bt + "px";
        box.classList.add("ar-rt"); box.style.setProperty("--ay", Math.max(16, Math.min(h - 16, (top + bot) / 2 - bt)) + "px");
      } else {
        // too tall to point at from outside: the lit thing moves up to just under the header, the ring keeps its top
        // part, and the bubble sits at the bottom
        var hb = tourHead();
        if (!tour.nudged && getComputedStyle(t).position !== "fixed" && !t.closest(".n3, .sheet-backdrop, #sl-menu") && Math.abs(r.top - hb - 8) > 4) { tour.nudged = true; var dy = r.top - hb - 8; if (isDuo && $("pane-r")) $("pane-r").scrollTop += dy; else window.scrollBy(0, dy); return; }
        var cut = Math.max(top + 40, vh - 8 - h - 12);
        if (cut < bot) ring.style.height = Math.max(0, cut - top) + "px";
        box.style.left = Math.max(8, Math.min(vw - 8 - w, cx - w / 2)) + "px"; box.style.top = (vh - 8 - h) + "px";
      }
      box.style.opacity = "1";
    });
  }
  // ---------- the card at the top of the slate ----------
  function tourCard() {
    if (!tourFor() || !slatePass() || tourSeen() || tour.open) return null;
    if (typeof smOn === "function" && smOn()) return null;
    var c = el("div", "app-upd tour-card"); c.id = "tour-card";
    if (tour.ask) {
      c.classList.add("ask");
      var t = el("div", "tc-ask"); t.appendChild(el("b", null, "Skip the tour?")); t.appendChild(el("em", null, "The card goes away. You can still take the tour from Settings > Help and about."));
      c.appendChild(t);
      var acts = el("div", "tc-acts");
      var keep = el("button", "tc-keep", "Keep it"); keep.type = "button"; keep.addEventListener("click", function () { tour.ask = false; keepScroll(renderLineup); });
      var skip = el("button", "tc-skip", "Skip tour"); skip.type = "button"; skip.addEventListener("click", function () { tour.ask = false; tourMark("skip"); keepScroll(renderLineup); toast("Tour card removed. It's in Settings > Help and about."); });
      acts.appendChild(keep); acts.appendChild(skip); c.appendChild(acts);
      return c;
    }
    var go = el("button", "au-go"); go.type = "button";
    go.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>';
    var sp = el("span"); sp.appendChild(el("b", null, "A quick tour of Slate")); sp.appendChild(el("em", null, "Seven quick stops, about a minute.")); go.appendChild(sp);
    go.addEventListener("click", function () { tourStart(false); });
    var x = el("button", "au-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Close the tour card");
    x.addEventListener("click", function () { tour.ask = true; keepScroll(renderLineup); });
    c.appendChild(go); c.appendChild(x);
    return c;
  }
  // after the welcome walkthrough (232-welcome.js calls this): a new person goes straight into the tour; DJ's "Try the
  // new user setup" preview gets it too, without saving that it was taken
  // force: the new user setup's last page (3.212.0), where every new person starts the tour themselves
  function tourAfterWelcome(preview, force) {
    if (!preview && !tourFor()) return;   // 3.265.0: new people get it only once DJ turns it on (TOUR_ALL)
    setTimeout(function () { tourStart(!!preview); }, 700);
  }
  // the new user setup's last page (232-welcome.js): the tour once DJ turns it on for everyone, else they go to their slate
  function tourWords() {
    if (!tourFor() && !(typeof wl === "object" && wl.preview)) return { step: "Your slate", h: "You're all set", p: "Your slate is set. Change any of it later in Settings.", stops: [], go: "Go to my slate", skip: "", app: "Your slate is waiting the first time you open the app." };
    return { step: "Tour the app", h: "Tour the app", p: "Your slate is set. Seven quick stops show you around on the real screens. End it any time, and take it again from Settings > Help and about.",
      stops: [["Your slate", "Tonight's games, a quick look and the full matchup."], ["Make it yours", "Designs, and good games your rules missed."], ["Getting around", "Explore, Make Picks and All games."], ["Your slate rules", "Where to change them any time."]],
      go: "Start the tour", skip: "Skip the tour", app: "The tour starts the first time you open the app." };
  }
  // ---------- Settings > Help and about: Take the app tour ----------
  function tourSetRow() {
    var acts = $("help-acts"); if (!acts) return;
    var b = $("set-tour");
    if (!b) {
      b = el("button", "navrow sa"); b.type = "button"; b.id = "set-tour";
      b.innerHTML = '<i class="sa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg></i>' +
        '<span><b>Take the app tour</b><span>Seven quick stops, about a minute</span></span><span class="chev">›</span>';
      b.addEventListener("click", function () { state.setPage = ""; tourStart(false); });
      acts.appendChild(b);
    }
    b.hidden = !tourFor();
  }
  tourSetRow();
  (function () { var n = 0, t = setInterval(function () { tourSetRow(); if (++n > 20) clearInterval(t); }, 1000); })();
