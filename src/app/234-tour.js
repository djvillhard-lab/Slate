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
  var TOUR_REV = 6;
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
  function tourOpen(f) { setTimeout(function () { if (tour.open) { try { f(); } catch (e) {} } }, 60); }
  function tourMenuOff() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-tourhid]"), function (e) { e.hidden = false; e.removeAttribute("data-tourhid"); });
    try { if ($("sl-menu") && typeof slMenuClose === "function") slMenuClose(); } catch (e) {}
    try { if ($("sheet-ssg") && $("sheet-ssg").classList.contains("open")) ssgClose(); } catch (e) {}
    try { if ($("sheet-frd") && $("sheet-frd").classList.contains("open")) frdClose(); } catch (e) {}
    try { if ($("sheet-board") && $("sheet-board").classList.contains("open")) closeBoard(); } catch (e) {}
  }
  function tourAt(s) { return typeof s.at === "function" ? s.at() : s.at; }
  function tourSteps() {
    var nav3 = tourNav3();
    return [
      { title: "Your slate", text: "Tonight's games, picked by your slate rules, so it's unique to you. Tap a game for a quick look, then Full matchup for everything.",
        at: ["#lineup-body .g"], go: function () { tourRow(false); tourGo("lineup"); tourTop(); } },
      // DJ (3.258.x): the help text covered View and didn't show that you press it to open the menu. Now the button and
      // its open menu are lit together and the panel sits clear of both.
      { title: "View", text: "Tap View to change the look: four designs, light or dark, text size and more.",
        // a short screen (folded Duo, open Duo) can't fit the whole menu with the panel: the tour shows only its Design
        // and Light or dark rows there (put back when the stop closes, tourMenuOff)
        at: ["#sl-menu"], plus: ["#lineup-body .sl-sort"],
        go: function () { tourGo("lineup"); tourTop(); tourOpen(function () {
          var b = tourFind(["#lineup-body .sl-sort"]); if (b && typeof slMenu === "function") slMenu(b, true);
          var m = $("sl-menu"); if (!m || m.offsetHeight + 320 <= window.innerHeight) return;
          Array.prototype.forEach.call(m.querySelectorAll(".sl-menu-h"), function (h) {
            if (h.textContent === "Design" || h.textContent === "Light or dark") return;
            [h, h.nextElementSibling].forEach(function (e) { if (e && !e.hidden) { e.hidden = true; e.setAttribute("data-tourhid", ""); } });
          });
          // placed again for its new height, the way slMenu places it (170-slate-page.js)
          var r = b.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, vh = window.innerHeight;
          var below = r.bottom + 8 + h < vh - 8, beside = !below && r.left - 8 - w >= 8;
          m.style.left = (beside ? r.left - 8 - w : Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))) + "px";
          m.style.top = (below ? r.bottom + 8 : beside ? Math.max(8, Math.min(r.top, vh - h - 8)) : Math.max(8, Math.min(r.top - 8 - h, vh - h - 8))) + "px";
        }); } },
      { title: "Suggestions", text: "The ✦ button: good games your rules didn't pick. Tap + to add one to your slate.", at: ["#sheet-ssg.open .sheet"], go: function () { tourGo("lineup"); tourTop(); tourOpen(function () { if (typeof ssgOpen === "function") ssgOpen(); }); } },
      { title: "Friends", text: "Add friends by username. Once they say yes, you see each other's slate.", at: ["#sheet-frd.open .sheet"], go: function () { tourGo("lineup"); tourTop(); tourOpen(function () { if (typeof frdOpen === "function") frdOpen(); }); } },
      { title: "Getting around", text: "Explore on the left, your slate in the middle, All games on the right. Tap one or swipe. The arrows change the day.", at: ["#n3-bar"], plus: ["#n3-dr"], when: function () { return nav3; }, go: function () { tourRow(false); tourGo("lineup"); tourTop(); } },
      { title: "Explore and Make Picks", text: "The day in sports, then Make Picks: call the best games and climb the leaderboard.", at: [".dv-tabs"], go: function () { tourRow(false); tourGo("news"); tourExplore("home"); tourTop(); } },
      { title: "More pages", text: "Tap the lit hammer for Box Office, On TV, Teams and Standings.", at: ["#n3-row"], when: function () { return nav3; }, go: function () { tourExplore("home"); tourGo("lineup"); tourTop(); tourRow(true); } },
      { title: "Settings", text: "Your slate rules, alerts and account live here, and this tour too. Enjoy the games.", end: true,
        at: ["#l-btn-settings", "#btn-settings"], go: function () { tourRow(false); tourGo("lineup"); tourTop(); } }
    ].filter(function (s) { return !s.when || s.when(); });
  }
  function tourStart(preview) {
    if (tour.open) return;
    if (typeof wl === "object" && wl.open) return;
    if ($("app-wait")) return;  // Safari waiting for the app to open: the app runs the tour on its first open
    tour.open = true; tour.i = 0; tour.preview = !!preview; tour.steps = tourSteps(); tour.ask = false;
    if (state.menuOpen) { state.menuOpen = false; render(); }
    var o = el("div", "tour"); o.id = "tour"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "App tour");
    // taps on the page underneath do nothing while the tour is open
    var shade = el("div", "tour-shade"); o.appendChild(shade);
    var ring = el("div", "tour-ring"); ring.hidden = true; o.appendChild(ring);
    var box = el("div", "tour-box"); box.setAttribute("aria-live", "polite"); o.appendChild(box);
    ["touchmove", "wheel"].forEach(function (k) { o.addEventListener(k, function (e) { e.preventDefault(); }, { passive: false }); });
    document.body.appendChild(o); document.documentElement.classList.add("tour-on");
    tour.el = o; tour.ring = ring; tour.box = box;
    window.addEventListener("resize", tourPlace); window.addEventListener("scroll", tourPlace, true);
    // a sheet sliding up or a card redrawing moves things without a scroll: keep the ring on it while the tour is open
    tour.iv = setInterval(tourPlace, 300);
    tourShow();
  }
  function tourClose(finished) {
    if (!tour.open) return;
    tour.open = false; clearTimeout(tour.t); clearInterval(tour.iv); cancelAnimationFrame(tour.raf);
    window.removeEventListener("resize", tourPlace); window.removeEventListener("scroll", tourPlace, true);
    if (tour.el) tour.el.remove(); tour.el = null; document.documentElement.classList.remove("tour-on");
    tourRow(false); tourExplore("home"); tourMenuOff();
    if (finished && !tour.preview) tourMark("done");
    tourGo("lineup"); tourTop();
    if (state.view === "lineup") keepScroll(renderLineup);
    if (finished) toast(tour.preview ? "That's the tour a new person gets. Nothing was saved." : "Tour done. Settings > Help and about has it any time.", null, 5000);
    else if (!tour.preview && tourFor() && !tourSeen()) toast("The tour card stays on your slate until you finish it.", null, 4000);
  }
  function tourShow() {
    var s = tour.steps[tour.i]; if (!s) return;
    clearTimeout(tour.t);
    tourMenuOff();
    try { if (s.go) s.go(); } catch (e) {}
    var box = tour.box; box.textContent = "";
    var top = el("div", "tour-top");
    top.appendChild(el("span", "tour-n", (tour.i + 1) + " of " + tour.steps.length));
    if (!s.end) { var x = el("button", "tour-end", "End tour"); x.type = "button"; x.addEventListener("click", function () { tourClose(false); }); top.appendChild(x); }
    box.appendChild(top);
    box.appendChild(el("h3", null, s.title));
    box.appendChild(el("p", null, s.text));
    var foot = el("div", "tour-foot");
    if (tour.i > 0) { var b = el("button", "tour-back", "Back"); b.type = "button"; b.addEventListener("click", function () { tour.i--; tourShow(); }); foot.appendChild(b); }
    var nx = el("button", "tour-next", s.end ? "Finish" : "Next"); nx.type = "button";
    nx.addEventListener("click", function () { if (s.end) { tourClose(true); return; } tour.i++; tourShow(); });
    foot.appendChild(nx); box.appendChild(foot);
    tour.nudged = false; tour.found = false; tour.target = null; tour.ring.hidden = true; tour.el.classList.remove("lit"); tour.box.classList.add("mid"); tour.box.style.top = ""; tour.box.style.bottom = ""; tour.box.style.left = tour.box.style.right = tour.box.style.margin = tour.box.style.width = "";
    // the page draws what the step asked for, then the ring finds it (scrolled into view if it is off screen)
    tour.t = setTimeout(function () {
      var t = s.at ? tourFind(tourAt(s)) : null; tour.target = t; tour.found = true;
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
      if (tour.found && (!t || !t.isConnected) && st && st.at) { t = tour.target = tourFind(tourAt(st)); }
      if (!t || !t.isConnected) { ring.hidden = true; tour.el.classList.remove("lit"); box.classList.add("mid"); box.style.top = ""; box.style.bottom = ""; box.style.left = box.style.right = box.style.margin = box.style.width = ""; return; }
      var r = t.getBoundingClientRect(), pad = 6, vh = window.innerHeight;
      // plus: a second thing lit in the same ring (View's button with its menu, the bar with the day arrows)
      var p2 = st && st.plus ? tourFind(st.plus) : null;
      if (p2) { var q = p2.getBoundingClientRect(); r = { left: Math.min(r.left, q.left), top: Math.min(r.top, q.top), right: Math.max(r.right, q.right), bottom: Math.max(r.bottom, q.bottom) }; r.width = r.right - r.left; r.height = r.bottom - r.top; }
      var top = Math.max(4, r.top - pad), bot = Math.min(vh - 4, r.bottom + pad);
      ring.hidden = false; tour.el.classList.add("lit");
      ring.style.left = (r.left - pad) + "px"; ring.style.top = top + "px"; ring.style.width = (r.width + pad * 2) + "px"; ring.style.height = Math.max(0, bot - top) + "px";
      box.classList.remove("mid");
      // the panel goes on the roomier side of what is lit
      // it goes on a side where it fits whole (the roomier one first); where neither does, in the middle
      box.style.left = ""; box.style.right = ""; box.style.margin = ""; box.style.width = "";
      var h = box.offsetHeight, bw = box.offsetWidth, up = top - 12 - h >= 8, down = bot + 12 + h <= vh - 8, sw = Math.min(bw, r.left - pad - 20), side = sw >= 300;
      if (up && (top > vh - bot || !down)) { box.style.top = ""; box.style.bottom = (vh - top + 12) + "px"; }
      else if (down) { box.style.bottom = ""; box.style.top = (bot + 12) + "px"; }
      else if (side) {
        // a wide, short screen (the open Duo): the panel goes beside what is lit, to its left
        box.style.width = sw + "px"; box.style.margin = "0"; box.style.right = "auto"; box.style.left = (r.left - pad - 12 - sw) + "px";
        h = box.offsetHeight; box.style.bottom = ""; box.style.top = Math.max(8, Math.min(vh - 8 - h, (top + bot) / 2 - h / 2)) + "px";
      }
      else {
        // a short screen (the open Duo sideways): the lit thing moves up to just under the header, the ring keeps only its
        // top part, and the panel sits under that
        var hb = tourHead();
        if (!tour.nudged && getComputedStyle(t).position !== "fixed" && !t.closest(".n3, .sheet-backdrop, #sl-menu") && Math.abs(r.top - hb - 8) > 4) { tour.nudged = true; var dy = r.top - hb - 8; if (isDuo && $("pane-r")) $("pane-r").scrollTop += dy; else window.scrollBy(0, dy); return; }
        var cut = Math.max(top + 40, vh - 8 - h - 12);
        if (cut < bot) ring.style.height = Math.max(0, cut - top) + "px";
        box.style.top = ""; box.style.bottom = "8px";
      }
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
    var sp = el("span"); sp.appendChild(el("b", null, "A quick tour of Slate")); sp.appendChild(el("em", null, "Eight quick stops, about a minute.")); go.appendChild(sp);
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
    return { step: "Tour the app", h: "Tour the app", p: "Your slate is set. Eight quick stops show you around on the real screens. End it any time, and take it again from Settings > Help and about.",
      stops: [["Your slate", "Tonight's games, a quick look and the full matchup."], ["View, Suggestions and Friends", "The look, games you missed, and your friends' slates."], ["Getting around", "The bar, Explore, Make Picks and the pages behind the hammer."], ["Settings", "Your slate rules, alerts and this tour."]],
      go: "Start the tour", skip: "Skip the tour", app: "The tour starts the first time you open the app." };
  }
  // ---------- Settings > Help and about: Take the app tour ----------
  function tourSetRow() {
    var acts = $("help-acts"); if (!acts) return;
    var b = $("set-tour");
    if (!b) {
      b = el("button", "navrow sa"); b.type = "button"; b.id = "set-tour";
      b.innerHTML = '<i class="sa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg></i>' +
        '<span><b>Take the app tour</b><span>Eight quick stops, about a minute</span></span><span class="chev">›</span>';
      b.addEventListener("click", function () { state.setPage = ""; tourStart(false); });
      acts.appendChild(b);
    }
    b.hidden = !tourFor();
  }
  tourSetRow();
  (function () { var n = 0, t = setInterval(function () { tourSetRow(); if (++n > 20) clearInterval(t); }, 1000); })();
