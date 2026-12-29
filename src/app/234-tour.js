  // ---------- the app tour (3.205.0, DJ Dec 2, 2026) ----------
  // DJ: "create the new user tour of the app, and make it available for existing users as a card on top of slate page".
  // One guided tour: it moves through the real pages and lights one thing at a time (a ring around it, the rest dimmed)
  // with a small panel that says what it is. New people get it right after the welcome walkthrough; everyone else gets a
  // "A quick tour of Slate" card at the top of the slate. Closing the card asks once more; finishing the tour
  // removes the card. Settings > Help and about > Take the app tour runs it again any time.
  // Was DJ-only until 3.322.0 (TOUR_ALL); now everyone gets the card, the Settings row and the tour after the welcome.
  // Notes: docs/pages/tour.md. The tour only reads other pages' elements and state (dv.tab for Explore, N3.row for the
  // hammer row); it changes nothing in their files.
  // 3.324.0 (DJ, Dec 29: "Add the app tour for all users"): on for everyone. The banner on the slate goes away once the
  // tour is started, or for good after its X (with a note pointing to Settings > Help and about).
  var TOUR_ALL = true;
  // 3.258.0 (DJ, Dec 16): the tour became a walkthrough of what Slate does today, for people already using it. TOUR_REV
  // goes up when the tour gets a real round of new stops: a "done" or "skip" from an older tour no longer counts, so the
  // card comes back once for everyone.
  // 3.261.0 to 3.264.2 a one-minute video stood in for the tour. 3.265.0 (DJ: "I want to get away from the video idea and
  // go to a guided tour again. Simple, no more than 8 total tour stops"): the guided tour is back with 8 stops at most,
  // each opening what it talks about. TOUR_REV 6 brings the card back once, whatever was saved for the video.
  var TOUR_REV = 8;   // 3.298.0: bottom banner, 13 stops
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
        if (d && d.state && !(Date.now() - (+localStorage.getItem("slate-tour-dj2") || 0) < 60000)) { try { localStorage.setItem("slate-tour", d.state); } catch (e) {} if (state.view === "lineup") keepScroll(renderLineup); }
      }, function () {});
    }, 500);
  })();
  // the open Duo's two panes are two pages: hiding or starting the tour in one takes the banner off the other too
  window.addEventListener("storage", function (e) { if (e.key === "slate-tour" && state.view === "lineup" && !tour.open) keepScroll(renderLineup); });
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
    try { if ($("sheet-find") && $("sheet-find").classList.contains("open")) findClose(); } catch (e) {}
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
    function today() { if (typeof n3SetDay === "function" && state.date !== todayInHome()) n3SetDay(todayInHome()); }
    function slate() { tourRow(false); tourExplore("home"); tourGo("lineup"); today(); tourTop(); }
    // 3.298.0 (DJ, Dec 22: "Not enough steps to cover everything", the View step "a little bit finicky", "not great at
    // what it is highlighting", "less highlighting ... more so showing where to tap with, like, a banner at the bottom"):
    // 13 stops, one tap each; a finger shows where, and the words sit in a banner at the bottom (tourPlace)
    return [
      { title: "Your slate", ask: "Tonight's games, picked by your slate rules. Tap a game.", text: "This is the quick look: the line, players to watch, then the live score.",
        tap: ["#lineup-body .g"], cardOnly: true, done: function () { return !!tourFind(["#lineup-body .tray"]); }, at: ["#lineup-body .tray"], go: slate },
      { title: "Full matchup", ask: "Tap Full matchup.", text: "Everything on one game: the preview, a live play by play, then the box score. Live football games get Slate\u2019s analysis among the plays.",
        tap: ["#lineup-body .tray-fm > *"], paneDone: true, done: function () { return state.view === "game"; }, at: ["#game-body"],
        go: function () { tourGo("lineup"); if (!tourFind(["#lineup-body .tray"])) { var g = tourFind(["#lineup-body .g .g-main", "#lineup-body .g"]); if (g) g.click(); } } },
      { title: "View", ask: "Back on your slate. Tap View.", text: "Pick a design, light or dark, and text size. Try a few, then tap Next.", solo: true,
        tap: ["#lineup-body .sl-sort"], done: function () { return !!$("sl-menu"); }, at: ["#sl-menu"], plus: ["#lineup-body .sl-sort"], go: slate },
      { title: "Suggestions", ask: "Tap ✦.", text: "Good games your rules didn't pick. + adds one to your slate.",
        tap: ["#lineup-body .ssg-btn:not(.frd-btn):not(.snow-btn)"], done: function () { return sheet("sheet-ssg"); }, at: ["#sheet-ssg"], go: slate },
      { title: "Friends", ask: "Tap the two-people button.", text: "Add friends by username. Once they say yes, you see each other's slate.",
        tap: ["#lineup-body .frd-btn"], done: function () { return sheet("sheet-frd"); }, at: ["#sheet-frd"], go: slate },
      { title: "Board", ask: "Tap Board.", text: "Your slate's games as one live scoreboard on your Lock Screen.",
        tap: ["#n3-bd", "#lineup-body .lo-board"], done: function () { return sheet("sheet-board"); }, at: ["#sheet-board"], go: slate },
      { title: "Change the day", ask: "Tap the right arrow.", text: "Tomorrow's slate. The arrows go back and ahead; the next stop brings you back to today.",
        tap: ['#n3-dr .n3-dra[aria-label="Next day"]'], done: function () { return state.date !== todayInHome(); }, when: function () { return nav3; }, go: slate },
      { title: "Explore", ask: "Tap Explore, on the left of the bar.", text: "The day in sports: headlines, live games, the big games and the finals.",
        tap: ['#n3-bar [data-p="news"]'], done: function () { return state.view === "news"; }, when: function () { return nav3; }, go: slate },
      { title: "Make Picks", ask: "Tap Make Picks.", text: "Call the winners on the day's best games. By week shows how you did.",
        tap: [".dv-tabs button:nth-child(2)"], done: function () { return typeof dv === "object" && dv.tab === "play"; }, when: function () { return nav3; },
        go: function () { tourRow(false); tourGo("news"); tourExplore("home"); tourTop(); } },
      { title: "All games", ask: "Tap All games, on the right of the bar.", text: "Every game today, league by league. You can swipe between the three pages too.",
        tap: ['#n3-bar [data-p="games"]'], done: function () { return state.view === "games"; }, when: function () { return nav3; },
        go: function () { tourRow(false); tourGo("news"); tourExplore("home"); tourTop(); } },
      // 3.325.3 (DJ, Dec 29: "make sure it's obvious showing the second touch of the hammer icon to open more menu
      // options"): the tour puts you on your slate first, then asks for the hammer AGAIN with a "Tap again" tag on the finger
      { title: "More pages", ask: "You're on your slate. Tap the hammer again: a second tap opens more pages.", text: "Box Office, On TV, Teams, Standings and Stats. Tap the hammer twice from your slate any time.",
        again: true, tap: ['#n3-bar [data-p="lineup"]'], done: function () { return state.view === "lineup" && typeof N3 === "object" && N3.row; }, at: ["#n3-row"], plus: ['#n3-bar [data-p="lineup"]'], when: function () { return nav3; },
        go: function () { tourRow(false); tourGo("lineup"); tourTop(); } },
      { title: "Search", ask: "Tap the magnifier.", text: "Find any team or player. Follow a player and their games go on your slate.",
        tap: ["#btn-find"], done: function () { return sheet("sheet-find"); }, at: ["#sheet-find"], go: slate },
      { title: "Settings", ask: "Tap the gear.", text: "My slate holds your slate rules: teams, players and leagues. This tour lives under Help and about.", end: true,
        tap: ["#l-btn-settings", "#btn-settings"], done: function () { return state.view === "settings"; }, go: slate }
    ].filter(function (s) { return !s.when || s.when(); });
  }
  function tourStart(preview) {
    if (tour.open) return;
    if (typeof wl === "object" && wl.open) return;
    if ($("app-wait")) return;  // Safari waiting for the app to open: the app runs the tour on its first open
    tour.open = true; tour.i = 0; tour.preview = !!preview; tour.steps = tourSteps(); tour.ask = false;
    if (!tour.preview && !tourSeen()) tourMark("taken");   // DJ: "Once taken, remove the banner"
    if (state.menuOpen) { state.menuOpen = false; render(); }
    var o = el("div", "tour"); o.id = "tour"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "App tour");
    // the page stays live under the tour: only the lit thing takes taps (tourGuard), so the shade lets them through
    var shade = el("div", "tour-shade"); o.appendChild(shade);
    var ring = el("div", "tour-ring"); ring.hidden = true; o.appendChild(ring);
    // 3.266.2 (DJ: "show an icon of sorts of where the user should tap on the screen"): a pulsing finger on the spot to tap
    var hand = el("div", "tour-tap"); hand.hidden = true; hand.setAttribute("aria-hidden", "true");
    hand.innerHTML = '<i></i><svg viewBox="0 0 24 24" fill="currentColor" stroke="#000" stroke-width="1" stroke-linejoin="round"><path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10l.1-.1a1.5 1.5 0 0 1 2.9.6v.6a1.5 1.5 0 0 1 2.9.5v.5a1.5 1.5 0 0 1 2.6 1V17a5 5 0 0 1-5 5h-1.8a5 5 0 0 1-4-2l-3.4-4.6a1.5 1.5 0 0 1 2.3-1.9L9 15z"/></svg><b class="tour-again">Tap again</b>';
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
  }
  // what may be tapped right now: the panel, and the lit button (or, once it has opened, what it opened)
  function tourOk(t) {
    if (!t || !t.closest) return false;
    if (tour.box && tour.box.contains(t)) return true;
    if (tour.asking) return false;
    var s = tour.steps[tour.i]; if (!s) return false;
    // inside a game card, at the first stop: its Feed button and links would leave the tour without asking
    if (!tour.see && s.cardOnly && t.closest("#lineup-body .g") && t.closest("a, button")) return false;
    var sels = tour.see ? (s.at || []).concat(s.plus || [], s.tap) : s.tap;
    // 3.298.0 (DJ: changing the design and light or dark was "finicky"): the View menu draws itself again after each
    // pick, so what is allowed is found again on every tap, never a node kept from before
    for (var i = 0; i < sels.length; i++) { var l = []; try { l = document.querySelectorAll(sels[i]); } catch (e) {} for (var j = 0; j < l.length; j++) if (l[j] === t || l[j].contains(t)) return true; }
    // after the tap, the page it opened is yours to look around (Next moves on)
    return tour.see && !s.at;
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
    tour.found = false; tour.target = null;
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
  // 3.298.0: no dimming and no ring. A finger on the thing to tap, and the words in a banner at the bottom, above the
  // bar; when the thing to tap sits where the banner would go, the banner goes to the top
  function tourPlace() {
    if (!tour.open) return;
    cancelAnimationFrame(tour.raf);
    tour.raf = requestAnimationFrame(function () {
      var box = tour.box, hd = tour.hand, st = tour.steps[tour.i], vh = window.innerHeight;
      var t = !tour.see && !tour.asking && st ? tourFind(st.tap) : null;
      hd.hidden = !t; hd.classList.toggle("again", !!(st && st.again && !tour.see));
      var r = t ? t.getBoundingClientRect() : null;
      if (r) { hd.style.left = (r.left + r.width / 2) + "px"; hd.style.top = (r.top + r.height / 2) + "px"; }
      var bar = tourFind(["#n3-bar", "#n3-dr", "#n3-bd"]), barTop = vh;
      ["#n3-bar", "#n3-dr", "#n3-bd", "#n3-row"].forEach(function (q) { var e = tourFind([q]); if (e) barTop = Math.min(barTop, e.getBoundingClientRect().top); });
      if (tour.see && st && st.at && tourFind(st.at) && /sheet/.test(st.at[0])) barTop = vh;   // a sheet is up: the bar is under it
      var h = box.offsetHeight, bottom = vh - barTop + 10;
      if (!bar || barTop > vh - 20) bottom = 12;
      var top = vh - bottom - h, upTop = r && r.bottom > top - 12;
      box.classList.toggle("at-top", !!upTop);
      if (upTop) { box.style.top = "calc(10px + env(safe-area-inset-top, 0px))"; box.style.bottom = "auto"; }
      else { box.style.top = ""; box.style.bottom = "calc(" + bottom + "px + env(safe-area-inset-bottom, 0px) * 0)"; }
      box.style.opacity = "1";
    });
  }
  // ---------- the card at the top of the slate ----------
  function tourCard() {
    // 3.324.2 (DJ, Dec 29: "Show the banner for me"): DJ's phone gets the banner back once, then it works as for everyone
    // 3.324.3: the saved copy in DJ's documents said "done", so it came back a second later and hid the banner again
    // (DJ: "showed for me for a second and then went away"): clear that copy too, and the other Duo pane doesn't load the old copy for a minute
    try { if (isAdmin() && !localStorage.getItem("slate-tour-dj2")) { localStorage.setItem("slate-tour-dj2", String(Date.now())); localStorage.removeItem("slate-tour");
      if (db && uid && slatePass()) db.collection("data/users/" + uid).doc("tour").set({ state: "show:0", at: new Date().toISOString(), v: SLATE_VERSION }).then(function () {}, function () {}); } } catch (e) {}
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
    var sp = el("span"); sp.appendChild(el("b", null, "A quick tour of Slate")); sp.appendChild(el("em", null, "A quick walk through the app. Tap to start.")); go.appendChild(sp);
    go.addEventListener("click", function () { tourStart(false); });
    var x = el("button", "au-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Hide the tour banner");
    x.addEventListener("click", function () { tourMark("skip"); keepScroll(renderLineup); toast("Tour hidden. Take it any time from Settings > Help and about > Take the app tour.", null, 6000); });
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
    return { step: "Tour the app", h: "Tour the app", p: "Your slate is set. A quick walk through the app, one tap at a time. End it any time, and take it again from Settings > Help and about.",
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
        '<span><b>Take the app tour</b><span>A quick walk through the app</span></span><span class="chev">›</span>';
      b.addEventListener("click", function () { state.setPage = ""; tourStart(false); });
      acts.appendChild(b);
    }
    b.hidden = !tourFor();
  }
  tourSetRow();
  (function () { var n = 0, t = setInterval(function () { tourSetRow(); if (++n > 20) clearInterval(t); }, 1000); })();
