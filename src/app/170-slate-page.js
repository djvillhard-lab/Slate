  // DJ (Dec 11, 3.226.1): the slate's Live button is gone, so "Live only" is off for good (an old saved "on" would hide games)
  state.liveOnly = false; try { localStorage.removeItem("slate-live-only"); } catch (e) {}
  var tgShut = null;
  function tgLoad() {
    if (tgShut) return tgShut;
    try { tgShut = JSON.parse(localStorage.getItem("slate-tg-shut") || "{}") || {}; } catch (e) { tgShut = {}; }
    var cut = shiftDate(todayInHome(), -3); Object.keys(tgShut).forEach(function (k) { if (k.slice(0, 10) < cut) delete tgShut[k]; });
    return tgShut;
  }
  function tgSave() { try { localStorage.setItem("slate-tg-shut", JSON.stringify(tgShut || {})); } catch (e) {} }
  // 3.215.0: the list can hold golf events ({ evx }, 165-events.js) at their first tee time, drawn as a game-like card
  function tgKind(g) { return g.evx ? evDayKind(g.evx) : status(g).kind; }
  function tgMix(list, evs, over) {   // golf into the games, each before the first game that starts after it
    var out = list.slice();
    evs.filter(function (it) { return (evDayKind(it.evx) === "over") === !!over; }).forEach(function (it) {
      var t = new Date(it.start).getTime(), i = 0;
      while (i < out.length && new Date(out[i].start).getTime() <= t) i++;
      out.splice(i, 0, it);
    });
    return out;
  }
  // 4.46.0: every game is over: no start times and no folds, one run of cards (styles/150-slate-done.css)
  function slDoneList(list) {
    var wrap = el("div", "tgroups sl-done"), sec = el("section", "tgroup"), box = el("div", "tg-games");
    list.forEach(function (g) {
      var r = g.evx ? evGameCard(g.evx) : gameRow(g, "lineup"), f = r.querySelector(".g-side .s-final"), t = timeText(g.start);
      // 4.47.2 (DJ: "would still like to see the start time for each of the games"): in front of Final, so the card is no taller
      if (f && t !== "TBD" && (!g.evx || g.evx.match)) f.insertBefore(el("span", "sl-st", t + " \u00b7 "), f.firstChild);
      box.appendChild(r);
    });
    sec.appendChild(box); wrap.appendChild(sec); return wrap;
  }
  function timeGroups(list0, kx) {
    var groups = [], idx = {};
    list0.forEach(function (g) { var t = timeText(g.start); if (!(t in idx)) { idx[t] = groups.length; groups.push({ t: t, list: [] }); } groups[idx[t]].list.push(g); });
    var wrap = el("div", "tgroups");
    groups.forEach(function (gr) {
      var sec = el("section", "tgroup" + (state.date >= todayInHome() && gr.list.every(function (g) { return tgKind(g) === "over" && (g.evx || !finHeld(g)); }) ? " done" : ""));
      var kinds = gr.list.map(tgKind);
      sec.style.setProperty("--tg-t", JSON.stringify(gr.t + " \u00b7 "));  // two columns (109-slate-two.css): the start time goes in front of each small card's countdown, because the time rail is hidden there
      if (kinds.indexOf("live") !== -1) sec.setAttribute("data-now", "live"); else if (kinds.indexOf("upcoming") !== -1) sec.setAttribute("data-now", "next");
      var tp = gr.t.split(" "), tt = el("button", "tg-time"), key = state.date + "|" + gr.t + (kx || "");
      tt.type = "button";
      tt.appendChild(el("b", null, tp[0])); tt.appendChild(el("i", null, (tp[1] || "").toLowerCase()));
      var chev = el("span", "tg-chev"); chev.setAttribute("aria-hidden", "true"); tt.appendChild(chev);
      sec.appendChild(tt);
      // folded: one line naming the games, with a red dot on any that are live
      var sum = el("button", "tg-sum"); sum.type = "button";
      gr.list.forEach(function (g, n) {
        if (n) sum.appendChild(el("span", "tg-sep", "·"));
        var it = el("span", "tg-m"); if (tgKind(g) === "live") it.appendChild(el("span", "tg-dot"));
        it.appendChild(document.createTextNode(g.evx ? g.evx.name : pairText(g, function (sd) { return abbr(g, sd) || g[sd] || ""; }, "–"))); sum.appendChild(it);
      });
      sec.appendChild(sum);
      var list = el("div", "tg-games"); gr.list.forEach(function (g) { list.appendChild(g.evx ? evGameCard(g.evx) : gameRow(g, "lineup")); });
      sec.appendChild(list); wrap.appendChild(sec);
      function paint() {
        var shut = !!tgLoad()[key]; sec.classList.toggle("shut", shut);
        tt.setAttribute("aria-expanded", shut ? "false" : "true");
        tt.setAttribute("aria-label", gr.t + ", " + gr.list.length + (gr.list.length === 1 ? " game" : " games") + (shut ? ", folded. Tap to show" : ". Tap to fold"));
      }
      function flip() { var m = tgLoad(); if (m[key]) delete m[key]; else m[key] = 1; tgSave(); paint(); }
      tt.addEventListener("click", flip); sum.addEventListener("click", flip);
      paint();
    });
    return wrap;
  }
  // league view: each league in your order (else the app's usual order); your teams' games sit in their own league (DJ, Dec 11, 3.226.4)
  function slLeagueOrder(keys) {
    var ord = (state.slateLgOrder || []).length ? state.slateLgOrder : ((state.gamesOrder || []).length ? state.gamesOrder : ORDER);
    var at = function (k) { var i = ord.indexOf(k); return i !== -1 ? i : 999 + (ORDER.indexOf(k) === -1 ? 99 : ORDER.indexOf(k)); };
    return keys.slice().sort(function (a, b) { return at(a) - at(b); });
  }
  function slLeagueGroups(lg) {
    var by = {};
    lg.forEach(function (g) { var k = g.custom ? "custom" : g.league; (by[k] = by[k] || []).push(g); });
    var out = [], keys0 = Object.keys(by).filter(function (k) { return k !== "custom"; });
    slLeagueOrder(keys0).forEach(function (k) { out.push({ k: k, name: (LEAGUES[k] || {}).name || k.toUpperCase(), list: by[k] }); });
    if (by.custom) out.push({ k: "custom", name: "Added by hand", list: by.custom });
    return out;
  }
  function slOrderBox(lg) {
    var keys = slLeagueOrder(Object.keys(LEAGUES).filter(function (k) { return lg.some(function (g) { return g.league === k && !g.custom; }); }));
    var nameOf = function (k) { return (LEAGUES[k] || {}).name || k; };
    var box = el("div", "tord sl-ord");
    var oh = el("div", "sl-ord-h"); oh.appendChild(el("p", "hint", "Section order"));
    var dn = el("button", "rlink", "Done"); dn.type = "button"; dn.addEventListener("click", function () { state.slOrderEdit = false; keepScroll(renderLineup); renderDockSort(); }); oh.appendChild(dn); box.appendChild(oh);
    keys.forEach(function (k, i) {
      var r = el("div", "trow"), tx = el("span", "tx"); tx.appendChild(el("span", "n", nameOf(k))); r.appendChild(tx);
      [["up", -1, "‹"], ["down", 1, "›"]].forEach(function (m) {
        var b = el("button", "x ford-b ford-" + m[0], m[2]); b.type = "button"; b.setAttribute("aria-label", "Move " + nameOf(k) + " " + m[0]);
        b.disabled = (m[1] < 0 && i === 0) || (m[1] > 0 && i === keys.length - 1);
        b.addEventListener("click", function () { var o = slLeagueOrder(Object.keys(LEAGUES)), a = o.indexOf(keys[i]), c = o.indexOf(keys[i + m[1]]); var x = o[a]; o[a] = o[c]; o[c] = x; state.slateLgOrder = o; saveSettings(); keepScroll(renderLineup); });
        r.appendChild(b);
      });
      box.appendChild(r);
    });
    if ((state.slateLgOrder || []).length) { var rs = el("button", "rlink", "Reset to the usual order"); rs.type = "button"; rs.addEventListener("click", function () { state.slateLgOrder = []; saveSettings(); keepScroll(renderLineup); }); box.appendChild(rs); }
    return box;
  }
  var SL_TWO = null;
  function slTwo() { if (SL_TWO == null) { try { SL_TWO = localStorage.getItem("slate-sl-two") === "1"; } catch (e) { SL_TWO = false; } } return SL_TWO; }
  function slSetTwo(on) { SL_TWO = !!on; try { localStorage.setItem("slate-sl-two", on ? "1" : "0"); } catch (e) {} }
  // ---- the Sort button and its menu (3.228.0) ----
  function slDaySub(sub) {
    var waitMine = (!state.settingsLoaded || (uid && !state.lineupLoaded)) && state.slateStatus !== "nodb";
    var n = waitMine || (state.slateStatus !== "ready" && state.slateStatus !== "empty") ? 0 : lineupGames().length;
    if (n) sub.appendChild(document.createTextNode(" \u00b7 " + n + (n === 1 ? " game" : " games")));
  }
  // 3.248.0 (DJ, Dec 13: "the suggestions button and one other button next to it that allows for sorting of Slate page,
  // switch to other app design, and easily change app text size. Available to all users"): the Sort pill is now the View
  // button. Its menu holds Sort, Layout, Design and Text size. It keeps the class .sl-sort (placement, tour, styles).
  function slSortBtn() {
    var lgS = (state.slateSort || "time") === "league", b = el("button", "sl-sort"); b.type = "button";
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
    b.appendChild(el("span", null, "View"));
    b.setAttribute("aria-haspopup", "menu"); b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-label", "View: sort, layout, design and text size. Sorted by " + (lgS ? "league" : "time") + (slTwo() ? ", two columns" : ", full cards"));
    b.addEventListener("click", function (e) { e.stopPropagation(); slMenu(b); });
    return b;
  }
  var slMenuOff = null;
  function slMenuClose() {
    var m = $("sl-menu"); if (m) m.remove();
    if (slMenuOff) { slMenuOff(); slMenuOff = null; }
    document.querySelectorAll(".sl-sort[aria-expanded='true']").forEach(function (x) { x.setAttribute("aria-expanded", "false"); });
  }
  // after a pick that redraws the page (design, text size) the menu is drawn again under the new button, so it stays open
  function slMenuAgain() {
    slMenuClose();
    var b = document.querySelector("#lineup-body .sl-sort"); if (b && b.getClientRects().length) slMenu(b, true);
  }
  var slMenuAt = 0;
  function slMenu(btn, again) {
    var now = Date.now(); if (!again && now - slMenuAt < 350) return; slMenuAt = now;  // one tap is one toggle, even if the phone sends the click twice
    if ($("sl-menu")) { slMenuClose(); return; }
    var m = el("div", "sl-menu"); m.id = "sl-menu"; m.setAttribute("role", "menu");
    var sort = state.slateSort || "time", two = slTwo();
    function group(t, cls, opts) {
      m.appendChild(el("p", "sl-menu-h", t));
      var g = el("div", "sl-menu-g " + cls); g.setAttribute("role", "group"); g.setAttribute("aria-label", t);
      opts.forEach(function (o) {
        var b = el("button", "sl-menu-o" + (o[1] ? " on" : ""), o[0]); b.type = "button"; b.setAttribute("role", "menuitemradio"); b.setAttribute("aria-checked", o[1] ? "true" : "false");
        if (o[3]) b.setAttribute("aria-label", o[3]);
        b.addEventListener("click", function (e) { e.stopPropagation(); if (!o[1]) o[2](); });
        g.appendChild(b);
      });
      m.appendChild(g);
    }
    group("Sort", "g2", [
      ["By time", sort !== "league", function () { slMenuClose(); state.slateSort = "time"; state.slOrderEdit = false; saveSettings(); keepScroll(renderLineup); }],
      ["By league", sort === "league", function () { slMenuClose(); state.slateSort = "league"; state.slOrderEdit = false; saveSettings(); keepScroll(renderLineup); }]]);
    group("Layout", "g2", [
      ["Full cards", !two, function () { slMenuClose(); slSetTwo(false); keepScroll(renderLineup); }],
      ["Two columns", two, function () { slMenuClose(); slSetTwo(true); keepScroll(renderLineup); }]]);
    if (typeof designList === "function") group("Design", "g3", designList().map(function (d) {
      return [d[1], d[2], function () { designSet(d[0]); slMenuAgain(); }];
    }));
    // 3.252.0 (DJ): Light or Dark, in the designs that have both (238-designs.js)
    var looks = typeof lookList === "function" ? lookList() : [];
    if (looks.length) group("Light or dark", "g2", looks.map(function (k) { return [k[1], k[2], function () { lookSet(k[0]); slMenuAgain(); }]; }));
    // the text size of the screen in hand: the open Duo has its own setting (Settings > Look and text size), the folded Duo and an iPhone share one
    var wide = isBig && deviceMode() === "duo", cur = wide ? (state.textSizeWide || state.textSize) : state.textSize;
    group("Text size", "g5", [["XS", "Extra small"], ["S", "Small"], ["M", "Default"], ["L", "Large"], ["XL", "Extra large"]].map(function (z) {
      var k = z[0].toLowerCase();
      return [z[0], cur === k, function () { if (wide) state.textSizeWide = k; else state.textSize = k; applyLook(); saveLook(); render(); slMenuAgain(); }, z[1] + " text"];
    }));
    if (typeof vhMenu === "function") vhMenu(m);  // the first time: a note over the design choices (238-designs.js)
    document.body.appendChild(m);
    var r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, vh = window.innerHeight;
    // under the button when it fits. On a short screen (the open Duo) it goes beside the button instead, to its left,
    // so it never covers the button it came from; only with no room there either does it sit over it.
    var below = r.bottom + 8 + h < vh - 8, beside = !below && r.left - 8 - w >= 8;
    m.style.left = (beside ? r.left - 8 - w : Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))) + "px";
    m.style.top = (below ? r.bottom + 8 : beside ? Math.max(8, Math.min(r.top, vh - h - 8)) : Math.max(8, Math.min(r.top - 8 - h, vh - h - 8))) + "px";
    btn.setAttribute("aria-expanded", "true");
    setTimeout(function () {
      if (!$("sl-menu") || slMenuOff) return;
      var r0 = btn.getBoundingClientRect(), y0 = r0.top, x0 = r0.left;
      function off(e) { var mm = $("sl-menu"), t = e.target; if (!mm || mm.contains(t) || (t && t.closest && t.closest(".sl-sort"))) return; slMenuClose(); }  // a tap on the button itself is left to its own click, which closes the menu
      // DJ, Dec 15: "it opens and closes the menu a few times before working". ANY scroll anywhere used to close it: the
      // page settling after a swipe, a redraw putting the scroll back, a strip moving on its own. Now only the View
      // button itself moving more than 12 points (the person scrolled the slate) or leaving the page closes it.
      function sc(e) {
        var mm = $("sl-menu"); if (!mm || (e.target && e.target.nodeType === 1 && mm.contains(e.target))) return;
        var nb = document.querySelector("#lineup-body .sl-sort"), nr = nb && nb.getClientRects().length ? nb.getBoundingClientRect() : null;
        if (nr && Math.abs(nr.top - y0) <= 12 && Math.abs(nr.left - x0) <= 12) return;
        slMenuClose();
      }
      document.addEventListener("pointerdown", off, true); window.addEventListener("scroll", sc, true);
      slMenuOff = function () { document.removeEventListener("pointerdown", off, true); window.removeEventListener("scroll", sc, true); };
    }, 0);
  }
  // put the Sort button level with the first heading under it (a time like "7:00 pm", or a league's name) when that
  // heading leaves the right side free; otherwise (two columns sorted by time, the wide time rail) it keeps its own slim row
  function slSortPlace() {
    var body = $("lineup-body"), row = body && body.querySelector(".sl-sort-row"); if (!row) return;
    row.classList.remove("ride"); row.style.removeProperty("--sl-ride");
    // 3.229.2 (DJ: "Align the new button with the settings and search buttons"): its right edge lines up with Search's,
    // which also keeps it clear of the folded Duo's clock
    var fb = $("btn-find"), fr = fb && fb.getClientRects().length ? fb.getBoundingClientRect() : null, rr0 = row.getBoundingClientRect();
    // 3.234.2 (DJ: "Center the sort button with the settings and search buttons"): its middle sits under the middle of the pair
    var gb = bellOn() ? $("btn-bell") : $("btn-settings"), gr = gb && gb.getClientRects().length ? gb.getBoundingClientRect() : null, pw = row.querySelector(".sl-sort").offsetWidth || 84;
    if (fr && gr && rr0.width && fr.right <= rr0.right + 1 && gr.left > rr0.left + 60) body.style.setProperty("--sl-pr", Math.max(0, Math.round(rr0.right - ((gr.left + fr.right) / 2 + pw / 2))) + "px");
    else if (fr && rr0.width && fr.right < rr0.right && fr.right > rr0.left + 120) body.style.setProperty("--sl-pr", Math.round(rr0.right - fr.right) + "px");  // a failed measure keeps the last good one
    if (row.querySelector(".lo-board")) return;  // Classic menu: Board shares the row
    var hd = null, nx = row.nextElementSibling;
    while (nx && !nx.offsetHeight) nx = nx.nextElementSibling;
    if (!nx) return;
    // 3.244.4 (DJ: "Those control buttons should not end up within the worth a look section. Should be above it")
    if (nx.classList.contains("wal")) return;
    if (nx.classList.contains("sl-sec")) hd = nx.querySelector(".sl-h");
    else if (nx.classList.contains("tgroups") && !body.classList.contains("sl2")) {
      var tg = nx.querySelector(".tgroup"), tt = tg && tg.querySelector(".tg-time"), gs = tg && tg.querySelector(".tg-games");
      if (tt && gs && gs.getBoundingClientRect().top >= tt.getBoundingClientRect().bottom - 2) hd = tt;  // time above the cards, not beside them
    }
    if (!hd) return;
    row.classList.add("ride");
    var rb = row.getBoundingClientRect(), hb = hd.getBoundingClientRect(), bt = row.querySelector(".sl-sort").offsetHeight || 36;
    row.style.setProperty("--sl-ride", Math.round(hb.top - rb.top + (hb.height - bt) / 2 - 3) + "px");  // 3 points up, away from the card under it (3.234.2)
    // 3.229.2 (DJ: "I don't like the dropdown arrow and number of games being pushed over"): a league heading keeps its
    // count and arrow where every other league has them; the button rides only where it clears them, else it gets its own line
    if (nx.classList.contains("sl-sec")) {
      var pl = row.querySelector(".sl-sort").getBoundingClientRect(), cl = hd.querySelector(".count"), cb = cl ? cl.getBoundingClientRect() : null;
      if (cb && pl.right > cb.left - 8) { row.classList.remove("ride"); row.style.removeProperty("--sl-ride"); }
    }
    // 3.235.0: the Suggestions button to its left must clear the heading's words (a time and its arrow, or a league's name)
    var sg = row.querySelector(".ssg-btn");
    if (sg && row.classList.contains("ride")) {
      var sl = sg.getBoundingClientRect().left, wr = 0;
      [].forEach.call(hd.children, function (k) { if (k.classList.contains("count") || k.tagName.toLowerCase() === "svg") return; var r = k.getBoundingClientRect(); if (r.width) wr = Math.max(wr, r.right); });
      if (wr && sl < wr + 8) { row.classList.remove("ride"); row.style.removeProperty("--sl-ride"); }
    }
  }
  // is a banner up? The "New designs" bubble and DJ's "New visual" strip wait while one is
  function slBan() { return document.querySelector("#app-upd:not([hidden]), #lineup-body > .frd-card, #lineup-body > .app-upd"); }
  // 4.75.0 (DJ, Jan 1, 2027: "Maybe a banner that says rose bowl delayed and new game of day chosen"): today's Game of the day moved to another day.
  // For everyone, that day only, until it's closed. A tap opens the new one. The move is on slates/<day> (moved, scripts/slates.py)
  function mvCard() {
    var d = state.slate, m = ((d && d.moved) || []).filter(function (x) { return x.gd && x.from === state.date; })[0]; if (!m) return null;
    var key = m.ev + "|" + (m.start || ""), hid = ""; try { hid = localStorage.getItem("slate-moved-hid"); } catch (e) {} if (hid === key) return null;
    var bowl = /(\S+ Bowl)\b/.exec(m.note || ""), t = m.start && new Date(m.start), id = (d.gotd || {}).id, g = id && games().filter(function (x) { return x.id === id; })[0];
    var c = el("div", "app-upd"), go = el("button", "au-go"), sp = el("span"), x = el("button", "au-x", "\u2715"); c.id = "moved-card"; go.type = x.type = "button"; go.appendChild(icon("star"));
    sp.appendChild(el("b", null, (bowl ? bowl[1] : pairText(m, function (sd) { return m[sd]; }, " at ")) + (t ? " moved to " + new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(t) + ", " + timeText(m.start).replace(" ", "\u00a0") : " postponed, no new time yet")));
    if (g) sp.appendChild(el("em", null, "New Game of the day: " + pairText(g, function (sd) { return short(g, sd); }, " at ")));
    go.appendChild(sp); if (g) go.addEventListener("click", function () { openMatchup(g); });
    x.setAttribute("aria-label", "Close"); x.addEventListener("click", function () { try { localStorage.setItem("slate-moved-hid", key); } catch (e) {} c.remove(); });
    c.appendChild(go); c.appendChild(x); return c;
  }
  window.addEventListener("storage", function (e) { if (e.key === "slate-moved-hid" && $("moved-card")) $("moved-card").remove(); });  // the open Duo's other page
  function renderLineup() {
    var body = $("lineup-body"); picHarvest(body); body.textContent = "";
    fwFab();  // New Year's fireworks, bottom right (022-fireworks.js)
    // 3.170.0 (DJ: "Want two columns option on my slate page too"): the same small cards as All games' "2 columns",
    // from a square-grid button after Time | League; remembered on this phone (styles/109-slate-two.css)
    body.classList.toggle("sl2", slTwo());
    // One banner at a time (DJ, Dec 29). In order: a new iPhone version (#app-upd, in body.html), a friend request, a
    // Game of the day that moved (mvCard), the app tour, DJ's Game of the day pick (239-gotd-pick.js, only he gets it), today's picks, feedback (225-feedback.js). All that apply are drawn here and 050-ux-review.css shows only the first, so the next one is
    // there as soon as the one above it goes.
    var td = state.date === todayInHome();
    // 4.50.0 (DJ, Jan 1): the tour, the picks reminder and Send feedback are in the bell's list instead (231-bell.js); they are
    // banners only where there is no bell
    var bl = bellOn(); if (bl) bellPicks();
    [td && frdCard(), td && mvCard(), !bl && tourCard(), td && gpCard(), !bl && td && dvNudge(), !bl && td && sfbCard()].forEach(function (c) { if (c) body.appendChild(c); });
    // until your settings (rules, teams) arrive, show the loading note rather than a slate built from the defaults
    var waitMine = (!state.settingsLoaded || (uid && !state.lineupLoaded)) && state.slateStatus !== "nodb";
    var lg = waitMine ? [] : lineupGames(), lgAll = lg, loading = (state.slateStatus !== "ready" && state.slateStatus !== "empty") || waitMine;
    if (!loading) {
      var ed = slateEdits();
      // (edits: "Back to default slate" sits with Clear slate under the slate)
      // sort: by time (default) or by league; today also gets a one-tap "Live only"
      var lo = null;
      if (lg.length) {
        // 3.228.0 (DJ, Dec 11, concept B: "the sorting buttons and the tile button are using a lot of space"): the count moved
        // into the day line under the title (slDaySub), and Time | League plus the tiles button became one small Sort
        // button that opens a menu. It rides on the first time or league heading's line (slSortPlace) so it adds no row.
        lo = el("div", "lo-row sl-sort-row");
        // 3.235.0 (DJ, Dec 12): Suggestions, left of Sort, opens other games worth adding (173-slate-suggest.js)
        // 3.257.0 (DJ, Dec 16): Friends, left of Suggestions, opens your friends' slates for the day (174-friends.js)
        var snb = snowBtn(); if (snb) lo.appendChild(snb);  // 3.300.0 (DJ, Dec 25): falling snow, left of Friends, while it is snowing outside (021-snow.js)
        var frb = frdBtn(); if (frb) lo.appendChild(frb);
        if (!isPastDay()) lo.appendChild(ssgBtn());
        lo.appendChild(slSortBtn());
        body.appendChild(lo);
      } else if (!isPastDay() && state.slateStatus === "ready") {
        // nothing on the slate yet: Suggestions still gets its own row
        var sr = el("div", "lo-row ssg-row"), frb2 = frdBtn(), snb2 = snowBtn(); if (snb2) sr.appendChild(snb2); if (frb2) sr.appendChild(frb2); sr.appendChild(ssgBtn()); body.appendChild(sr);
      }
      if (state.date === todayInHome() && lg.length) {
        // 3.155.1: Board sits at the end of the row (DJ, Dec 11, 3.226.1: the Live button and its count are gone from the slate)
        var loEnd = el("span", "lo-end"); lo.appendChild(loEnd);
        // the live scoreboard (3.23.0): up to 4 of these games in one live notification; lit while it's on
        // 3.243.3 (DJ, Dec 13: "old buttons still" on the open Duo's left page): not on the left page of the open Duo either;
        // the Board button bottom left covers it there
        var pnL = document.documentElement.classList.contains("open-duo") && document.documentElement.classList.contains("pn-left");
        if (boardCtl() && !n3BoardHere() && !pnL) {  // DJ (Dec 2): with the glass bar, Board is its own button bottom left (283-three-pages.js)
          var bdn = boardIds().filter(function (id) { return lg.some(function (g) { return g.id === id; }); }).length;
          var bdOn = bdn && boardIsOn(), bb = el("button", "lo-btn lo-board" + (bdOn ? " on" : "")); bb.type = "button";
          bb.appendChild(icon("grid")); bb.appendChild(el("span", null, "Board"));
          if (bdOn) bb.appendChild(el("b", null, String(bdn)));
          bb.setAttribute("aria-label", "Live scoreboard: up to 4 games in one live notification" + (bdOn ? ", on with " + bdn : ", off"));
          bb.addEventListener("click", openBoard);
          loEnd.appendChild(bb);
        }
        if (!loEnd.children.length) loEnd.remove();  // 3.228.0: an empty end would push the Sort button off the right edge
      }
    }
    if (!loading) { habSoon(); var lsg = suggestionBlock("live"); if (lsg) body.appendChild(lsg); }
    if (!lg.length && liveOnly() && state.date === todayInHome() && !loading) {
      // the "none live" note above stands in for the list
    } else if (!lg.length) {
      var n = el("div", "notice");
      if (state.slateStatus === "empty" && !waitMine) { emptyDay(body); n = null; }
      else if (loading || !state.settingsLoaded || !state.lineupLoaded) n.textContent = waitMine ? "Loading your slate…" : loading ? noticeText() : "Loading games…";
      else n.textContent = "No games match your rules for this day. Loosen a rule or add games by hand.";
      var evb0 = loading ? null : evSlateBlock();  // golf and F1 (3.116.0)
      if (evb0 && /^No games match/.test((n || {}).textContent || "")) n = null;  // 3.307.0: the rules did pick something
      // 4.0.7: while it loads, empty cards stand where the games will be, so nothing below jumps
      if (n && (waitMine || state.slateStatus === "loading")) { n.className = "sk-l"; n.setAttribute("role", "status"); n.setAttribute("aria-label", n.textContent); n.textContent = ""; for (var sk = 0; sk < 4; sk++) n.appendChild(el("div", "sk")); ldSign(n, "slate"); }
      if (n) body.appendChild(n);
      if (evb0) body.appendChild(evb0);
    } else {
    // 4.46.0 (DJ: "Find a better way to display when all games are completed. Too much unused space here"): once every game on
    // the slate is over (past days too), "Finished" sits on the buttons' own line and the cards follow, with no start times
    var evAll = state.slateSort === "league" || state.slOrderEdit ? [] : evSlateItems(state.date);
    var allDone = !state.slOrderEdit && lg.every(function (g) { return status(g).kind === "over" && !finHeld(g); }) && evAll.every(function (it) { return evDayKind(it.evx) === "over"; });
    // today, sorted by time: finished games move to a "Finished" group at the bottom, so live and upcoming games lead the page.
    // Sorted by league they stay in their league, at the bottom of its list (DJ, Dec 11, 3.226.4)
    // 3.310.1 (DJ, Dec 27): either way, only 10 minutes after the game ended (finHeld, 040-live.js); until then it keeps its spot
    var finDone = !allDone && state.date === todayInHome() && !state.slOrderEdit && state.slateSort !== "league" ? lg.filter(function (g) { return status(g).kind === "over" && !finHeld(g); }) : [];
    if (finDone.length) lg = lg.filter(function (g) { return finDone.indexOf(g) === -1; });
    // golf at its first tee time among the games when the slate is sorted by time (3.215.0); done for the day = Finished
    var evIt = evAll;
    var evDone = !allDone && state.date === todayInHome() && !liveOnly() ? evIt.filter(function (it) { return evDayKind(it.evx) === "over"; }) : [];
    if (!lg.length && evIt.length === evDone.length) {}
    else if (state.slateSort === "league") {
      if (state.slOrderEdit) body.appendChild(slOrderBox(lg));

      slLeagueGroups(lg).forEach(function (gp) {
        var shut = !!(state.slateFold || {})[gp.k], sec = el("section", "sl-sec" + (shut ? " shut" : ""));
        var hb = el("button", "sl-h"); hb.type = "button"; hb.setAttribute("aria-expanded", shut ? "false" : "true");
        hb.appendChild(el("b", null, gp.name));
        var nLv = gp.list.filter(function (g) { return status(g).kind === "live"; }).length;
        if (nLv) { var lv = el("span", "sl-live"); lv.appendChild(el("i")); lv.appendChild(document.createTextNode(nLv + " live")); hb.appendChild(lv); }
        hb.appendChild(el("span", "count", String(gp.list.length))); hb.appendChild(icon("more"));
        hb.addEventListener("click", function () { var f = Object.assign({}, state.slateFold || {}); if (f[gp.k]) delete f[gp.k]; else f[gp.k] = 1; state.slateFold = f; saveSettings(); keepScroll(renderLineup); });
        sec.appendChild(hb);
        if (!shut) {
          var gOn = state.date === todayInHome() ? gp.list.filter(function (g) { return status(g).kind !== "over" || finHeld(g); }) : gp.list;
          var gFin = gp.list.filter(function (g) { return gOn.indexOf(g) === -1; }).sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
          if (allDone) sec.appendChild(slDoneList(gp.list.slice().sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); })));
          else if (gOn.length) sec.appendChild(timeGroups(gOn));
          if (gFin.length && !allDone) sec.appendChild(timeGroups(gFin, "|fin"));
        }
        body.appendChild(sec);
      });
    } else if (allDone) {
      if (lo) { lo.classList.add("has-t"); lo.insertBefore(el("h2", "sl-done-t", "Finished"), lo.firstChild); }
      body.appendChild(slDoneList(tgMix(lg, evIt, true)));
    } else body.appendChild(timeGroups(tgMix(lg, evIt.filter(function (it) { return !(liveOnly() && state.date === todayInHome()) || evDayKind(it.evx) === "live"; }), false)));
    var evb = evSlateBlock(evIt); if (evb) body.appendChild(evb);  // golf and F1, under the games and above Finished (3.116.0); golf with a tee time is in the list above (3.215.0)
    if (finDone.length || evDone.length) {
      var fShut = !!(state.slateFold || {}).__fin, fsec = el("section", "sl-sec sl-fin" + (fShut ? " shut" : ""));
      var fh = el("button", "sl-h"); fh.type = "button"; fh.setAttribute("aria-expanded", fShut ? "false" : "true");
      fh.appendChild(el("b", null, "Finished")); fh.appendChild(el("span", "count", String(finDone.length + evDone.length))); fh.appendChild(icon("more"));
      fh.addEventListener("click", function () { var f = Object.assign({}, state.slateFold || {}); if (f.__fin) delete f.__fin; else f.__fin = 1; state.slateFold = f; saveSettings(); keepScroll(renderLineup); });
      fsec.appendChild(fh);
      // sorted by league: finished games fold by league; each card shows its start time at the top left (where the league line was)
      // sorted by time: finished games keep their time groups, earliest first
      if (!fShut && state.slateSort !== "league") fsec.appendChild(timeGroups(tgMix(finDone.slice().sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); }), evDone, true)));
      else if (!fShut) slLeagueGroups(finDone).forEach(function (gp) {
        var fk = "__fin|" + gp.k, lShut = !!(state.slateFold || {})[fk], ls = el("div", "sl-fin-lg" + (lShut ? " shut" : ""));
        var lh = el("button", "sl-fin-h"); lh.type = "button"; lh.setAttribute("aria-expanded", lShut ? "false" : "true");
        lh.appendChild(el("b", null, gp.name)); lh.appendChild(el("span", "count", String(gp.list.length))); lh.appendChild(icon("more"));
        lh.addEventListener("click", function () { var f = Object.assign({}, state.slateFold || {}); if (f[fk]) delete f[fk]; else f[fk] = 1; state.slateFold = f; saveSettings(); keepScroll(renderLineup); });
        ls.appendChild(lh);
        if (!lShut) {
          var fl = el("div", "tg-games");
          gp.list.slice().sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); }).forEach(function (g) {
            var r = gameRow(g, "lineup"), lgl = r.querySelector(".g-lg");
            if (lgl) { var nt = lgl.querySelector(".nt"); lgl.textContent = ""; lgl.appendChild(el("span", "fin-t", timeText(g.start))); if (nt) lgl.appendChild(nt); }
            fl.appendChild(r);
          });
          ls.appendChild(fl);
        }
        fsec.appendChild(ls);
      });
      body.appendChild(fsec);
    }
    // League order: Reorder sits under everything, below Finished too
    if (lg.length && state.slateSort === "league" && !state.slOrderEdit) { var orw = el("div", "sl-ord-row"); orw.appendChild(slOrdBtn("sl-ordb")); body.appendChild(orw); }
    }
    slSortPlace();  // 3.228.0: the Sort button rides on the first heading's line
    // 3.230.2 (DJ: still under the clock): measure again once the header has settled (on the phone the header and its
    // Search button can be drawn after the slate)
    if (!slSortPlace.q) { slSortPlace.q = 1; requestAnimationFrame(function () { slSortPlace.q = 0; slSortPlace(); }); setTimeout(slSortPlace, 400); }
    if (loading) return;
    var gpm = td ? gpMine() : null; if (gpm) body.appendChild(gpm);  // DJ only: his Game of the day choice, one tap to change it (239-gotd-pick.js)
    var sg = suggestionBlock("slate"); if (sg) body.appendChild(sg);
    var myb = mybBlock(); if (myb) body.appendChild(myb);  // My bets: the ones you added yourself (3.86.0)
    var nlb = newsletterBlock(); if (nlb) body.appendChild(slNlFold(nlb));
    var dgs = dailyGames(); if (dgs) body.appendChild(dgs);  // links to daily sports games (178-daily-games.js)
    // two actions in one panel, like the rest of the slate; Share lives in the header, Clear is a quiet link
    var acts = el("div", "slate-acts"), row = el("div", "sa-row");
    function act(label, path, fn) {
      var bt = el("button", "sa-btn"); bt.type = "button";
      var NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg"), pa = document.createElementNS(NS, "path");
      sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("fill", "none"); sv.setAttribute("stroke", "currentColor"); sv.setAttribute("stroke-width", "2"); sv.setAttribute("stroke-linecap", "round"); sv.setAttribute("stroke-linejoin", "round"); sv.setAttribute("aria-hidden", "true");
      pa.setAttribute("d", path); sv.appendChild(pa); bt.appendChild(sv); bt.appendChild(el("span", null, label));
      bt.addEventListener("click", fn); return bt;
    }
    if (games().length) row.appendChild(act("All games", "M3 9.2h18M3 14.8h18M7 6.4h5M7 12h7M7 17.6h4M6 3.5h12a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3z", function () { state.gamesLive = false; openSub("games"); }));
    if (row.childNodes.length) acts.appendChild(row);
    var links = el("div", "sa-links");
    if (lg.length) { var cl = el("button", "sa-clear", "Clear slate"); cl.type = "button"; cl.addEventListener("click", clearLineup); links.appendChild(cl); }
    if (!loading && slateEdits().any) { var rb = el("button", "sa-clear", "Back to default slate"); rb.type = "button"; rb.addEventListener("click", buildSlate); links.appendChild(rb); }
    if (links.childNodes.length) acts.appendChild(links);
    if (!acts.childNodes.length) return;
    body.appendChild(acts);
  }


  // ---- team names never cut short on the slate (3.68.8) ----
  // A narrow card (Worth a look on the open Duo's left pane) cut "St. Thomas" to "St. Tho…". After the score column is
  // fitted, a card whose name doesn't fit moves both teams' records under the names first (3.157.3; they used to hide), and if a name still doesn't fit, both rows show
  // the team's abbreviation instead (the same steps as All games, 3.68.7). Called at the end of fitScores (240-chrome.js).
  function slateUnfitNames(box) {  // full names and records back, so the score column is measured from them
    Array.prototype.forEach.call(box.querySelectorAll(".g.panel .tm"), function (r) {
      var rc = r.querySelector(".rec"), n = r.querySelector(".nm"), w = r.querySelector(".nmw"); if (rc) rc.style.display = ""; if (w) w.classList.remove("rec-under");
      if (n && n.dataset.full) { n.textContent = n.dataset.full; n.removeAttribute("title"); delete n.dataset.full; }
    });
  }
  function slateFitNames(box) {
    if (!box || !box.offsetParent) return;
    slateUnfitNames(box);
    Array.prototype.forEach.call(box.querySelectorAll(".g.panel"), function (p) {
      var rows = Array.prototype.slice.call(p.querySelectorAll(".tm")); if (!rows.length) return;
      var nms = rows.map(function (r) { return r.querySelector(".nm"); }).filter(Boolean);
      // 3.157.3: measured against the name's full width (its box, unsqueezed), to the fraction of a pixel: a name squeezed
      // by half a pixel still shows "Cincinn…", and scrollWidth rounds that away
      var cut = function () { return nms.some(function (n) { if (!n.clientWidth) return false; if (n.scrollWidth > n.clientWidth + 1) return true; var w0 = n.getBoundingClientRect().width; n.style.flex = "none"; n.style.maxWidth = "none"; var w1 = n.getBoundingClientRect().width; n.style.flex = ""; n.style.maxWidth = ""; return w1 > w0 + 0.05; }); };
      if (!cut()) return;
      // 3.157.3 (DJ: "Xl font also removes team records. Find a way to fit them"): the records move under the names
      // instead of hiding (106-text-size.css), and stay there if the names still need their abbreviations
      rows.forEach(function (r) { var w = r.querySelector(".nmw"); if (w && w.querySelector(".rec")) w.classList.add("rec-under"); });
      if (!cut()) return;
      rows.forEach(function (r) {
        var n = r.querySelector(".nm"), b = r.querySelector(".badge"), t = b && Array.prototype.filter.call(b.childNodes, function (x) { return x.nodeType === 3 && x.nodeValue.trim(); })[0];
        var ab = n && n.dataset.short ? n.dataset.short : t ? t.nodeValue.trim() : "";  // golf (3.215.0): "M. Fitzpatrick", not the position
        if (n && ab) { n.dataset.full = n.textContent; n.textContent = ab; n.setAttribute("title", n.dataset.full); }
      });
    });
    slateWidenLeague(box);
  }

  // 3.247.3 (DJ: "There's room here for challenge to go on the top line and not move to it's own line"): a league line
  // that wraps is let out to the right, over the empty top of the clock column, as far as the corner tag (or the card's
  // edge with no tag). It keeps the extra room only if that puts it on one line and it touches nothing; otherwise it
  // stays as it was. Runs in every design; a design that lays the line out differently just doesn't qualify.
  function slateWidenLeague(box) {
    Array.prototype.forEach.call(box.querySelectorAll(".g.panel"), function (p) {
      var l = p.querySelector(".g-main > .g-lg"); if (!l) return;
      if (l.style.marginRight) l.style.marginRight = "";
      if (l.scrollWidth <= l.clientWidth) return;   // one line, "…" when it's cut (Jan 1, 2027)
      var lr = l.getBoundingClientRect(), pr = p.getBoundingClientRect(), k = lr.width ? l.offsetWidth / lr.width : 1;
      var tag = null; Array.prototype.forEach.call(p.children, function (c) { if (c.classList.contains("ctag") && c.offsetWidth) tag = c; });
      var limit = tag ? tag.getBoundingClientRect().left - 8 / k : pr.right - (parseFloat(getComputedStyle(p).paddingRight) || 0) / k;
      // 3.254.6 (HQ review, Dec 16): the unfolded Duo's feature card has its one-liners on the right behind a divider; the
      // line was let out across it and the divider ran through the event name. It now stops short of the divider
      var hl = null; Array.prototype.forEach.call(p.children, function (c) { if (c.classList.contains("hl") && c.offsetWidth) hl = c; });
      var hr = hl && hl.getBoundingClientRect(); if (hr && hr.left > lr.left + 20 && hr.top < lr.bottom) limit = Math.min(limit, hr.left - 8 / k);
      var extra = Math.floor((limit - lr.right) * k); if (extra < 8) return;
      l.style.marginRight = -extra + "px";
      var a = l.getBoundingClientRect(), hit = false;
      Array.prototype.forEach.call(p.querySelectorAll(".g-side > *, .g-side .s-row > *, .add, .ctag, .g > .hl"), function (c) {
        var b = c.getBoundingClientRect(); if (b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) hit = true; });
      if (hit) l.style.marginRight = "";
    });
  }

  // ---- The Athletic Newsletters fold up (DJ, 3.77.0) ----
  // open until you close it; closed stays closed for you (saved with your settings, like the other slate sections)
  function slNlFold(box) {
    var rows = box.querySelectorAll(".nl-row"), shut = !!(state.slateFold || {}).__nlShut;
    var sec = el("section", "sl-sec sl-nl" + (shut ? " shut" : ""));
    var hb = el("button", "sl-h"); hb.type = "button"; hb.setAttribute("aria-expanded", shut ? "false" : "true");
    hb.appendChild(el("b", null, "The Athletic Newsletters")); if (rows.length) hb.appendChild(el("span", "count", String(rows.length))); hb.appendChild(icon("more"));
    hb.addEventListener("click", function () { var f = Object.assign({}, state.slateFold || {}); if (f.__nlShut) delete f.__nlShut; else f.__nlShut = 1; state.slateFold = f; saveSettings(); keepScroll(renderLineup); });
    sec.appendChild(hb);
    if (shut) return sec;
    var h = box.querySelector(".sec"); if (h) h.remove();
    sec.appendChild(box); return sec;
  }

