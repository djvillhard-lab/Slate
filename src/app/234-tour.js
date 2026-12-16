  // ---------- the app tour (3.205.0, DJ Dec 2, 2026) ----------
  // DJ: "create the new user tour of the app, and make it available for existing users as a card on top of slate page".
  // One guided tour: it moves through the real pages and lights one thing at a time (a ring around it, the rest dimmed)
  // with a small panel that says what it is. New people get it right after the welcome walkthrough; everyone else gets a
  // "Get the most out of Slate" card at the top of the slate. Closing the card asks once more; finishing the tour
  // removes the card. Settings > Help and about > Take the app tour runs it again any time.
  // DRAFT: only an admin (DJ) sees the card, the Settings row and the tour after the welcome until TOUR_ALL is true.
  // Notes: docs/pages/tour.md. The tour only reads other pages' elements and state (dv.tab for Explore, N3.row for the
  // hammer row); it changes nothing in their files.
  var TOUR_ALL = false;
  // 3.258.0 (DJ, Dec 16): the tour became a walkthrough of what Slate does today, for people already using it. TOUR_REV
  // goes up when the tour gets a real round of new stops: a "done" or "skip" from an older tour no longer counts, so the
  // card comes back once for everyone.
  var TOUR_REV = 2;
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
  function tourTop() { if (isDuo && $("pane-r")) $("pane-r").scrollTop = 0; window.scrollTo(0, 0); }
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
  function tourSteps() {
    var nav3 = tourNav3();
    return [
      { title: "Get the most out of Slate", text: "A two-minute walk through what Slate does today, including the newest parts. Each stop lights up one part of the app and says what it does. Tap Next to keep going, or End tour any time.", go: function () { tourRow(false); tourGo("lineup"); tourTop(); } },
      { title: "Your slate", text: "Tonight's games, picked by your slate rules. Tap a game for its quick look: the line, players to watch, then the live score and how it ended. A small icon shows the weather for games played outside. Press and hold a game for the full matchup page.",
        at: ["#lineup-body .g"], go: function () { tourGo("lineup"); } },
      { title: "Watching too", text: "When someone in the family has the same game on their slate, its card says so, like \"👀 Drew is watching too\". Settings > My slate > Watching too turns it off, and off hides you from them too.",
        at: ["#lineup-body .g-cw"], when: function () { return !!tourFind(["#lineup-body .g-cw"]); }, go: function () { tourGo("lineup"); } },
      { title: "View", text: "The View button sorts the slate by time or by league, shows two columns of small cards, switches the app's design (Classic, Glass, Marquee, Press Box), picks light or dark, and changes the text size.", at: ["#lineup-body .sl-sort"], go: function () { tourGo("lineup"); tourTop(); } },
      { title: "Suggestions", text: "The ✦ button shows other games today that your slate rules didn't pick: the biggest games and the ones with a good story, each tagged with why. Tap + to add one to your slate.", at: ["#lineup-body .ssg-btn:not(.ds-quick):not(.frd-btn)"], go: function () { tourGo("lineup"); tourTop(); } },
      { title: "Friends", text: "The two-people button shows your friends' slates for the day. Add a friend by their username; once they say yes, you each see what the other is watching, and + adds one of their games to yours.", at: ["#lineup-body .frd-btn"], go: function () { tourGo("lineup"); tourTop(); } },
      { title: "The matchup page", text: "Press and hold any game for everything about it: the preview before, the live feed play by play during, the box score and highlights after. The Generate buttons have Claude write a preview or recap, only when you tap.", go: function () { tourGo("lineup"); tourTop(); } },
      { title: "Make the slate yours", text: "Slate picks your games with your slate rules: your teams, the big games, rivalries, national TV, and how many games a night. Change them in Settings > My slate > Slate rules, and tomorrow's slate follows.", go: function () { tourGo("lineup"); tourTop(); } },
      { title: "Board", text: NATIVE ? "Your slate's games, 4 at a time, in one live scoreboard on your Lock Screen. All day rotates through the slate; star a game to put it first. Or pick your own 4. While it's on, other live notifications stay off."
          : "In the iPhone app, Board puts 4 of your games in one live scoreboard on your Lock Screen.",
        at: ["#n3-bd", "#lineup-body .lo-board"], go: function () { tourGo("lineup"); } },
      { title: "Change the day", text: "The arrows go back and ahead a day; the day you're on sits between them. Today brings you back.", at: ["#n3-dr"], when: function () { return nav3; }, go: function () { tourGo("lineup"); tourTop(); } },
      { title: "Three pages", text: "Explore on the left, your slate in the middle, All games on the right. Tap one, or swipe the page sideways to move between them.", at: ["#n3-bar"], when: function () { return nav3; }, go: function () { tourRow(false); tourGo("lineup"); tourTop(); } },
      { title: "More behind the hammer", text: "Tap the lit hammer on your slate for Box Office (the night's best players), On TV (what to put on each TV), Teams and Standings (every league's table, plus brackets like the College Football Playoff).", at: ["#n3-row"], when: function () { return nav3; }, go: function () { tourGo("lineup"); tourTop(); tourRow(true); } },
      { title: "Explore: Home", text: "The day in sports: the top headlines in a short list, the day's theme, headlines with short summaries, live games, the big games and the finals. Tap Your leagues to put the leagues you like first and hide the ones you don't.", at: [".dv-tabs button:nth-child(1)", ".dv-tabs"], go: function () { tourRow(false); tourGo("news"); tourExplore("home"); tourTop(); } },
      { title: "Explore: leagues", text: "The row under the tabs is always there. All is Explore Home; tap a league for its own page: its headlines, live games, your teams in it, the rest of today's games, finals and stats. More lists every league, each sport's page, and Your leagues.", at: [".dv-lgbar"], go: function () { tourGo("news"); tourExplore("home"); tourTop(); } },
      { title: "Explore: Make Picks", text: "Up to five of the day's best games, the same for everyone. Pick who wins, the spread and the total. Underdogs pay more than favorites, and the most points tops the weekly and all-time leaderboards. Tap a person on the board to see their week, pick by pick.", at: [".dv-tabs button:nth-child(2)", ".dv-tabs"], go: function () { tourGo("news"); tourExplore("play"); tourTop(); } },
      { title: "Your lock", text: "Make one game a day your lock and every right pick on it scores double points. You can move it until that game starts.", at: [".dv-lock"], go: function () { tourGo("news"); tourExplore("play"); } },
      { title: "All games", text: "Every game today, league by league. All, Live and Completed narrow the whole day. Open a league for its own filters (ranked, national TV, a conference). The square button fits two columns of games.",
        at: ["#games-body .ag-top", "#games-body .ag-sec"], go: function () { tourExplore("home"); tourGo("games"); tourTop(); } },
      { title: "Alerts", text: "Settings > Alerts and email picks what reaches your phone: game starting, close finish and final score for your teams, Upset watch, and Something special when a player has a rare night anywhere. Quiet hours are there too, and hiding scores in Settings > My slate keeps alerts spoiler-free.", go: function () { tourGo("lineup"); tourTop(); } },
      { title: "Search and Settings", text: "Search finds teams, players and the day's games. Settings has five rows: My slate, Alerts and email, Look and text (designs, themes, fonts, text size, Simple mode), Account, and Help and about, where this tour lives.",
        at: [".pillgroup:has(#btn-find)", "#btn-settings", "#l-btn-settings"], go: function () { tourGo("lineup"); tourTop(); } },
      { title: "That's the tour", text: "Take it again any time from Settings > Help and about. Enjoy the games.", end: true, go: function () { tourRow(false); tourGo("lineup"); tourTop(); } }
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
    tourShow();
  }
  function tourClose(finished) {
    if (!tour.open) return;
    tour.open = false; clearTimeout(tour.t); cancelAnimationFrame(tour.raf);
    window.removeEventListener("resize", tourPlace); window.removeEventListener("scroll", tourPlace, true);
    if (tour.el) tour.el.remove(); tour.el = null; document.documentElement.classList.remove("tour-on");
    tourRow(false); tourExplore("home");
    if (finished && !tour.preview) tourMark("done");
    tourGo("lineup"); tourTop();
    if (state.view === "lineup") keepScroll(renderLineup);
    if (finished) toast(tour.preview ? "That's the tour a new person gets. Nothing was saved." : "Tour done. Settings > Help and about has it any time.", null, 5000);
    else if (!tour.preview && tourFor() && !tourSeen()) toast("The tour card stays on your slate until you finish it.", null, 4000);
  }
  function tourShow() {
    var s = tour.steps[tour.i]; if (!s) return;
    clearTimeout(tour.t);
    try { if (s.go) s.go(); } catch (e) {}
    var box = tour.box; box.textContent = "";
    var top = el("div", "tour-top");
    top.appendChild(el("span", "tour-n", s.end ? "Done" : (tour.i + 1) + " of " + tour.steps.length));
    if (!s.end) { var x = el("button", "tour-end", "End tour"); x.type = "button"; x.addEventListener("click", function () { tourClose(false); }); top.appendChild(x); }
    box.appendChild(top);
    box.appendChild(el("h3", null, s.title));
    box.appendChild(el("p", null, s.text));
    var foot = el("div", "tour-foot");
    if (tour.i > 0 && !s.end) { var b = el("button", "tour-back", "Back"); b.type = "button"; b.addEventListener("click", function () { tour.i--; tourShow(); }); foot.appendChild(b); }
    var nx = el("button", "tour-next", s.end ? "Finish" : tour.i === 0 ? "Start" : "Next"); nx.type = "button";
    nx.addEventListener("click", function () { if (s.end) { tourClose(true); return; } tour.i++; tourShow(); });
    foot.appendChild(nx); box.appendChild(foot);
    tour.nudged = false; tour.ring.hidden = true; tour.el.classList.remove("lit"); tour.box.classList.add("mid"); tour.box.style.top = ""; tour.box.style.bottom = "";
    // the page draws what the step asked for, then the ring finds it (scrolled into view if it is off screen)
    tour.t = setTimeout(function () {
      var t = s.at ? tourFind(s.at) : null; tour.target = t;
      if (t) { var r = t.getBoundingClientRect(), vh = window.innerHeight; if (r.top < tourHead() + 4 || r.bottom > vh - 140) { t.scrollIntoView({ block: "center" }); } }
      tour.t = setTimeout(tourPlace, t ? 120 : 0);
    }, 260);

  }
  // where the page header ends (it stays put over the page, so nothing lit should sit under it)
  function tourHead() { var hd = tourFind(["header.top"]); return hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0; }
  function tourPlace() {
    if (!tour.open) return;
    cancelAnimationFrame(tour.raf);
    tour.raf = requestAnimationFrame(function () {
      var t = tour.target, ring = tour.ring, box = tour.box;
      if (!t || !t.isConnected) { ring.hidden = true; tour.el.classList.remove("lit"); box.classList.add("mid"); box.style.top = ""; box.style.bottom = ""; return; }
      var r = t.getBoundingClientRect(), pad = 6, vh = window.innerHeight;
      var top = Math.max(4, r.top - pad), bot = Math.min(vh - 4, r.bottom + pad);
      ring.hidden = false; tour.el.classList.add("lit");
      ring.style.left = (r.left - pad) + "px"; ring.style.top = top + "px"; ring.style.width = (r.width + pad * 2) + "px"; ring.style.height = Math.max(0, bot - top) + "px";
      box.classList.remove("mid");
      // the panel goes on the roomier side of what is lit
      // it goes on a side where it fits whole (the roomier one first); where neither does, in the middle
      var h = box.offsetHeight, up = top - 12 - h >= 8, down = bot + 12 + h <= vh - 8;
      if (up && (top > vh - bot || !down)) { box.style.top = ""; box.style.bottom = (vh - top + 12) + "px"; }
      else if (down) { box.style.bottom = ""; box.style.top = (bot + 12) + "px"; }
      else {
        // a short screen (the open Duo sideways): the lit thing moves up to just under the header, the ring keeps only its
        // top part, and the panel sits under that
        var hb = tourHead();
        if (!tour.nudged && getComputedStyle(t).position !== "fixed" && !t.closest(".n3") && Math.abs(r.top - hb - 8) > 4) { tour.nudged = true; var dy = r.top - hb - 8; if (isDuo && $("pane-r")) $("pane-r").scrollTop += dy; else window.scrollBy(0, dy); return; }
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
    var sp = el("span"); sp.appendChild(el("b", null, "Get the most out of Slate")); sp.appendChild(el("em", null, "A two-minute walk through what's new: Friends, Watching too, Suggestions, alerts and more.")); go.appendChild(sp);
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
    if (!preview && !force && !tourFor()) return;
    setTimeout(function () { tourStart(!!preview); }, 700);
  }
  // ---------- Settings > Help and about: Take the app tour ----------
  function tourSetRow() {
    var acts = $("help-acts"); if (!acts) return;
    var b = $("set-tour");
    if (!b) {
      b = el("button", "navrow sa"); b.type = "button"; b.id = "set-tour";
      b.innerHTML = '<i class="sa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg></i>' +
        '<span><b>Take the app tour</b><span>A two-minute walk through the app and what\'s new</span></span><span class="chev">›</span>';
      b.addEventListener("click", function () { state.setPage = ""; tourStart(false); });
      acts.appendChild(b);
    }
    b.hidden = !tourFor();
  }
  tourSetRow();
  (function () { var n = 0, t = setInterval(function () { tourSetRow(); if (++n > 20) clearInterval(t); }, 1000); })();
