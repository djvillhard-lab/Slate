  // after a long press opens the matchup, the finger rests on the new page: nothing there can be highlighted until it lifts.
  // The next touch clears it too, in case the lift never reached the card.
  function lpHold(on) { document.documentElement.classList.toggle("lp-held", on); }
  document.addEventListener("touchstart", function () { lpHold(false); }, { capture: true, passive: true });
  // holding a card opens its full matchup while the finger is still down: every game card, and since 4.47.0 a darts match's (tglCard)
  function lpArm(row, main, open) {
    var lpT = null, lpFired = false, lpX = 0, lpY = 0;
    // holding anywhere on the card works: the scores, the space beside them, the clock, the one-liners. Only the teams' own block
    // listened before, and it ends right at the score. What has its own tap (Feed, channels, +, the quick look) is left out.
    var lpSkip = function (e) { var b = e.target.closest && e.target.closest("a, button, input, .net, .tray, .add, .g-bell, [role=button]"); return !!b && b !== main && row.contains(b); };
    row.addEventListener("click", function (e) { if (lpFired && !lpSkip(e)) { lpFired = false; e.preventDefault(); e.stopPropagation(); } }, true);  // the lift isn't a tap
    row.addEventListener("touchstart", function (e) {
      lpFired = false; if (e.touches.length !== 1) { clearTimeout(lpT); return; } if (lpSkip(e)) return;
      lpX = e.touches[0].clientX; lpY = e.touches[0].clientY;
      // 3.124.1 (DJ: "a delay and shows a different page first"): the matchup opens the moment the press is long enough.
      // Before, the open counted as a redraw under a finger (renderHeld, 240-chrome.js), so the page scrolled to the top
      // and the matchup only drew 0.4s after you let go. A finger resting on the card isn't a tap that a redraw could drop.
      clearTimeout(lpT); lpT = setTimeout(function () {
        lpFired = true; agDown = false; lpHold(true); row.classList.add("lp"); setTimeout(function () { row.classList.remove("lp"); }, 250);
        var was = agTapping; agTapping = true; try { open(); } finally { agTapping = was; }
      }, 450);
    }, { passive: true });
    row.addEventListener("touchmove", function (e) { var t = e.touches[0]; if (Math.abs(t.clientX - lpX) > 10 || Math.abs(t.clientY - lpY) > 10) clearTimeout(lpT); }, { passive: true });
    row.addEventListener("touchend", function () { clearTimeout(lpT); lpHold(false); if (lpFired) agSwipeAt = agUpAt = Date.now(); }, { passive: true });  // letting go after a long press: no 0.4s wait for the matchup's data to draw
    row.addEventListener("touchcancel", function () { clearTimeout(lpT); lpHold(false); }, { passive: true });
    row.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }
  function gameRow(g, mode, opts) {
    opts = opts || {};
    var on = inLineup(g.id), st = status(g), pick = mode !== "lineup", closed = pick && isPastDay(), openTray = null;
    var row = el(pick && !closed && mode !== "games" ? "button" : "div", "g panel" + (st.kind === "over" && state.date >= todayInHome() ? " over" : "") + (pick ? " gpick" : ""));
    var label = g.custom ? g.home : pairText(g, function (sd) { return g[sd]; }, homeFirst(g) || g.neutral ? " versus " : " at ");
    if (pick && !closed) {
      row.type = "button";
      row.setAttribute("aria-pressed", on ? "true" : "false");
      if (mode === "games" && !g.custom) {
        row.removeAttribute("aria-pressed"); row.removeAttribute("type");
      } else {
        row.setAttribute("aria-label", (on ? "Remove " : "Add ") + label + ", " + timeText(g.start) + (on ? ", from slate" : ", to slate"));
        row.addEventListener("click", function () { toggle(g.id); });
      }
    }
    var main = el(pick ? "span" : "div", "g-main");
    var ng = noteShort(g.note);   // 3.89.2: the league line fits; a two-legged tie's aggregate is in the one-liner instead
    if (opts.league || mode === "lineup") {
      var ln = leagueLine(ng !== g.note ? Object.assign({}, g, { note: ng }) : g, true);
      // 3.176.1 (DJ: "looks great for duo, looks crowded on regular iphone"): with a tournament name, a regular iPhone shows the
      // league's short tag (CBB, WCBB) in place of "College Hoops", so the name fits on one line more often (CSS: html.iphone)
      var lgn0 = ln.querySelector(".lgn"), tg0 = !g.custom && info(g).tag; 
      // Jan 1, 2027 (DJ: "The title of this cfp game on the matchup card is too long"): a name that says the league itself ("CFP
      // Quarterfinal", "NBA Cup") goes without the league in front; a long one gets the short tag on every phone (.lg-s)
      if (lgn0 && ng && (ng + " ").match("^(CFP|" + tg0 + ") ")) lgn0.remove();
      else if (lgn0 && ng && tg0) { if (ng.length > 24) ln.classList.add("lg-s"); var lgt = el("span", "lgt", tg0); lgn0.parentNode.insertBefore(lgt, lgn0.nextSibling); }
      main.appendChild(ln);
    } else if (g.note) { var ln2 = el("span", "g-lg"); ln2.appendChild(el("span", "nt", ng)); main.appendChild(ln2); }
    if (g.custom) {
      var cr = el("span", "tm"); var cb = badgeFor("+", "custom"); cb.style.background = "var(--raise)"; cb.style.color = "var(--ink)"; cb.style.setProperty("--ring", "transparent"); cr.appendChild(cb);
      var cw = el("span", "nmw"); cw.appendChild(el("span", "nm", g.home)); cr.appendChild(cw); cr.appendChild(el("span")); main.appendChild(cr);
    } else {
      // 3.194.0 (DJ: "need a football icon to know which team has the ball"): a live football game puts the football in front of
      // the score of the team with the ball, the same drawn ball as the Live feed (livePos in 040-live.js; none at the half)
      var lv = state.showScores && BX_SPORT[g.league] === "football" ? scoreOf(g) : null, hasBall = lv && lv.state === "in" ? lv.pos : "";
      sideOrder(g).forEach(function (s2) {
        var tl = teamLine(g, s2), tsc = hasBall === s2 ? tl.querySelector(".sc") : null;
        if (tsc) { var gb = el("i", "fd-ball g-ball"); gb.setAttribute("aria-label", "has the ball"); gb.setAttribute("role", "img"); tsc.insertBefore(gb, tsc.firstChild); }
        main.appendChild(tl);
      });
    }
    var trayMode = mode === "lineup" || (mode === "games" && !g.custom);
    if (trayMode) {
      var wide = !isDuo || mode === "games";
      var open = state.openId === g.id;
      main.setAttribute("role", "button"); main.tabIndex = 0;
      main.setAttribute("aria-expanded", open ? "true" : "false");
      main.setAttribute("aria-label", label + ", " + timeText(g.start) + ". Show options");
      function makeTray() {
        var tray = el("div", "tray");
        if (!g.custom && wide) {
          var tbk = trayBlock(g), over = status(g).kind === "over"; tray.appendChild(tbk);
          if (feedOk(g) && !over) tray.appendChild(feedBtn(g));  // a live football game: its play-by-play, right above Full matchup
          // 3.260.0: Key plays, the game's ESPN clips, led by its full-game highlights. DJ (Dec 26): no second button for the same
          // video, so the capsule (144-game-video.js) shows only when Key plays can't hold it, like when scores are hidden
          var kpt = kpSlot(g, true), vdt = kpt && kpFull(g) ? null : vidBtn(g, true);
          if (vdt) { var vdr = el("div", "tray-vid"); vdr.appendChild(vdt); tray.appendChild(vdr); }
          if (kpt) tray.appendChild(kpt);
          // the way into the big matchup page, always in the same spot. 3.227.0 (DJ, Dec 11: the buttons were "ugly and clunky
          // and take up too much space"): one 44-point line, no second line under it; on the slate, Remove sits beside it.
          var fm = el("button", "full-mu"); fm.type = "button";
          var fmt = el("span", "fm-t"); fmt.appendChild(el("b", null, "Full matchup"));
          fm.appendChild(fmt); fm.appendChild(icon("more"));
          fm.setAttribute("aria-label", "Full matchup: " + (status(g).kind === "upcoming" ? "odds, season stats and preview" : "top performers, team stats and recap"));
          fm.addEventListener("click", function (e) { e.stopPropagation(); (g.rg ? rgOpen : openMatchup)(g); });
          var fmr = el("div", "tray-fm"); fmr.appendChild(fm);
          // 4.12.2 (DJ, Dec 29): a finished game has Full matchup near the top, right under the result line and the bet results (or
          // whatever stands in for them), and its Game feed takes the bottom row, beside the ×. Without a feed the × joins the stars.
          if (over) {
            var after = tbk.querySelector(".qlf > .ql-chips") || tbk.querySelector(".qlf > .ql-line") || tbk.querySelector(":scope > .bx-wait") || tbk.querySelector(":scope > .odds-strip"), qlf = tbk.querySelector(":scope > .qlf");
            if (after) after.parentNode.insertBefore(fmr, after.nextSibling); else (qlf || tbk).insertBefore(fmr, (qlf || tbk).firstChild);
            fmr.classList.add("tray-top"); fmr = null;
            if (feedOk(g)) { fmr = el("div", "tray-ff"); fmr.appendChild(feedBtn(g)); tray.appendChild(fmr); }
          } else tray.appendChild(fmr);
        }
        // remove this game from the slate: the × asks once ("Remove from slate?" with Keep beside it), a second tap removes it
        var rmRow = null;
        // 3.267.1 (DJ, Dec 17: on Explore "Can't select buttons within the short preview, or close it"): Explore's game cards
        // (opts.peek, 204-discover.js) are the slate's card, but the game may not be on the slate, so their × only closes the
        // quick look. Before, it asked "Remove from slate?" and a second tap ran the slate's on/off switch, adding the game.
        var cx = null;
        if (opts.peek && !g.custom && wide) {
          cx = el("button", "rm qa-x"); cx.type = "button"; cx.appendChild(icon("x"));
          cx.setAttribute("aria-label", "Close the quick look"); cx.title = "Close";
          cx.addEventListener("click", function (e) { e.stopPropagation(); shut(); });
          if (fmr) fmr.appendChild(cx);
        }
        if (mode === "lineup" && !opts.peek) {
          rmRow = fmr || null;
          var rm = el("button"), keep = el("button", "qa-cap qa-keep", "Keep"), armed = false, disarmT = null; rm.type = "button"; keep.type = "button";
          var hold = function () { return rmRow || acts; };
          var disarm = function () {
            armed = false; clearTimeout(disarmT); hold().classList.remove("confirm");
            rm.className = "rm qa-x"; rm.textContent = ""; rm.appendChild(icon("x"));
            rm.setAttribute("aria-label", "Remove " + label + " from the slate"); rm.title = "Remove from slate";
          };
          rm.addEventListener("click", function (e) {
            e.stopPropagation();
            if (armed) { clearTimeout(disarmT); state.openId = null; removeGame(g); return; }
            armed = true; hold().classList.add("confirm");
            rm.className = "rm qa-cap qa-confirm"; rm.textContent = ""; rm.appendChild(icon("x")); rm.appendChild(document.createTextNode("Remove from slate?"));
            rm.setAttribute("aria-label", "Remove from slate? Tap again to remove " + label);
            disarmT = setTimeout(disarm, 5000);
          });
          keep.setAttribute("aria-label", "Keep " + label + " on the slate");
          keep.addEventListener("click", function (e) { e.stopPropagation(); disarm(); });
        }
        // the game's switches, one row of small capsules under Full matchup: Alerts and Lock Screen (its live score) on the
        // left, the team stars on the right (wraps to a second line only on the narrowest screens or the biggest text)
        var acts = el("div", "tray-acts qa-row");
        if (!g.custom && !g.rg && liveCtl(g)) {
          if (status(g).kind !== "over") acts.appendChild(notifyBtn(g, "alerts", true));  // a finished game has no alerts left
          acts.appendChild(notifyBtn(g, "live", true));
        }
        acts.appendChild(el("span", "qa-sp"));
        if (!g.custom) sideOrder(g).forEach(function (s) {
          var fav = isFav(g[s], g.league), b = el("button", "qa-cap qa-fav" + (fav ? " on" : "")); b.type = "button";
          b.appendChild(starIcon(fav)); b.appendChild(document.createTextNode(abbr(g, s)));
          b.setAttribute("aria-pressed", fav ? "true" : "false");
          b.setAttribute("aria-label", (fav ? "Remove " : "Add ") + g[s] + (fav ? " from" : " to") + " my teams");
          b.addEventListener("click", function (e) { e.stopPropagation(); toggleFav(g[s], g.league); });
          acts.appendChild(b);
        });
        if (mode === "lineup" && !opts.peek) { disarm(); var rh = hold(); rh.appendChild(keep); rh.appendChild(rm); }
        if (cx && !fmr) acts.appendChild(cx);
        if (acts.querySelector("button")) tray.appendChild(acts);
        return tray;
      }
      row._tray = g.id; row._mkTray = makeTray;   // trayFresh (110-box-score.js) redraws just this
      // close this game's quick look (Explore's ×)
      var shut = function () {
        state.openId = null; main.setAttribute("aria-expanded", "false");
        Array.prototype.forEach.call(row.querySelectorAll(":scope > .tray"), function (t) { slideClose(t, function () { t.remove(); }); });
      };
      // open or close this game's options in place: nothing else on the page is rebuilt, so the page stays put
      var flip = function (e) {
        if (e.target.closest && e.target.closest("button.net, .tray")) return;
        var opening = state.openId !== g.id;
        // 3.267.1: Explore's game cards too (#view-news); before, tapping an open card there never closed it
        Array.prototype.forEach.call(document.querySelectorAll("#lineup-body .tray, #games-body .tray, #view-news .g.panel > .tray"), function (t) {
          var m = t.parentNode && t.parentNode.querySelector(".g-main"); if (m) m.setAttribute("aria-expanded", "false");
          slideClose(t, function () { t.remove(); });
        });
        state.openId = opening ? g.id : null;
        if (opening) { var nt = makeTray(); row.appendChild(nt); slideOpen(nt); }
        main.setAttribute("aria-expanded", opening ? "true" : "false");
        if (isDuo && !g.custom && (mode === "lineup" || (row.closest && row.closest("#lineup-body")))) {  // slate cards and Worth a look
          state.gameId = g.id;
          Array.prototype.forEach.call(document.querySelectorAll("#lineup-body .g.picked"), function (r) { r.classList.remove("picked"); });
          row.classList.add("picked");
          if (state.view !== "game") openSub("game"); else { renderGame(); $("pane-r").scrollTop = 0; }
        }
      };
      if (!g.custom && wide) lpArm(row, main, function () { (g.rg ? rgOpen : openMatchup)(g); });
      main.addEventListener("click", flip);
      main.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(e); } });
      if (open) openTray = makeTray();
      // the whole card opens and closes the quick look, apart from the channel links and the bell (3.29.1)
      row.addEventListener("click", function (e) {
        var t = e.target; if (main.contains(t) || (t.closest && t.closest(".tray, .g-bell, .g-feed, a, button, input"))) return;
        main.click();
      });
    }
    row.appendChild(main);
    var sideEl = statusSide(g, mode);
    // 4.22.1 (DJ: "Can't tell the difference between the matchup cards"): the slate's small cards hide the league line, so the
    // sport's icon goes in front of the time, clock or Final. Not on All games: its cards sit under their league's heading
    var spI = mode === "lineup" && !g.custom && slTwo() ? sportIcon(g.league) : null;
    if (spI) { spI.setAttribute("class", "g-sp"); sideEl.insertBefore(spI, sideEl.firstChild); }
    row.appendChild(sideEl); sideMid(row);
    // the bell sits in the card's bottom right corner (3.29.1), clear of the clock and the channels
    // 3.77.0 (DJ): no bell on the slate's cards. In its corner, a quick button straight to the game's live feed (live and finished
    // games that have one). A game's notifications are still in its quick look: Live notification and Game alerts.
    var bellEl = sideEl.querySelector(".g-bell"); if (bellEl) bellEl.remove();
    if ((mode === "lineup" || mode === "games") && feedOk(g) && status(g).kind === "live") {   // 3.77.1: live games only (DJ); 3.91.4 (DJ): on All games too
      var fl = status(g).kind === "live", fb = el("button", "g-feed" + (fl ? " on" : "")); fb.type = "button";
      if (fl) fb.appendChild(el("i", "g-feed-dot")); fb.appendChild(el("span", null, "Feed")); fb.appendChild(el("i", "g-feed-chev"));
      fb.setAttribute("aria-label", "Open the " + (fl ? "live" : "game") + " feed for " + pairText(g, function (sd) { return g[sd]; }, " at "));
      fb.addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); openFeed(g); });
      row.appendChild(fb); row.classList.add("has-feed");
    }
    // 3.299.0 (DJ, Dec 23: "Completed games should get a button where feed is for box score"): straight to the matchup page's box score
    else if ((mode === "lineup" || mode === "games") && feedOk(g) && status(g).kind === "over") {
      var xb = el("button", "g-feed g-box"); xb.type = "button";
      xb.appendChild(el("span", null, "Box score")); xb.appendChild(el("i", "g-feed-chev"));
      xb.setAttribute("aria-label", "Open the box score for " + pairText(g, function (sd) { return g[sd]; }, " at "));
      xb.addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); openBox(g); });
      row.appendChild(xb); row.classList.add("has-box");
    }
    // the live highlight runs the full width of the card, under the teams and the clock
    // a line under every game: the live game's own line once there is one (red while it's on), until then the pre-game line
    if (mode === "lineup" && !g.custom && (st.kind === "live" || st.kind === "over")) {
      var hn = hlNode(g);
      if (hn) { if (st.kind === "live") { hn.classList.add("hl-live"); hlTeamInk(g, hn); } row.appendChild(hn); }
      else {
        if (!(st.kind === "over" && HLC[g.id])) bxNeed(g);
        // live with a score but no highlight yet: the game's standout so far, in red; before any score, the pre-game line
        var ll = st.kind === "live" ? liveLeadLine(g) : "";
        var pk = ll ? hlLine(g, ll, teamOfText(g, ll), "hl hl-live") : pvShowText(g) ? hlLine(g, pvShowText(g), PV[g.id].tm, "hl hl-pre") : (st.kind === "live" ? pvNode(g) : null);
        if (pk && ll) hlTeamInk(g, pk);
        if (pk) row.appendChild(pk);
      }
    }
    else if (mode === "lineup" && !g.custom && st.kind === "upcoming") { var pn = pvNode(g); if (pn) row.appendChild(pn); var nn = pvNewsNode(g); if (nn) row.appendChild(nn); var lut = socLuTag(g); if (lut) row.appendChild(lut); }   // 3.188.0: 📋 Lineups once a soccer lineup is out   // 3.89.1: Claude's news note on its own line
    else if (mode === "games" && !g.custom) { var agl = agLine(g, st.kind, row); if (agl) row.appendChild(agl); if (st.kind === "upcoming") {
        // 3.90.5: the stats line on one line here too, the longest version that fits, without an "MSU:" in front (as on the slate)
        if (agl && agl.classList.contains("hl-pre") && PV[g.id] && PV[g.id].text) { agl.classList.add("hl-one"); } var agn = pvNewsNode(g); if (agn) row.appendChild(agn); } }   // 3.90.0: 📰 News lines on All games too  // All games: the same one-liners (3.39.0)
    if ((mode === "lineup" || mode === "games") && !g.custom && st.kind !== "upcoming") hlTop(g, row, mode === "games");   // the line about both teams, on top
    if (mode === "lineup" && !g.custom && st.kind !== "over") { var cw = cwNode(g); if (cw) row.appendChild(cw); }   // 3.255.0: "👀 Drew is watching too" (172-cowatch.js)
    if ((mode === "lineup" || mode === "games") && !g.custom) mybBars(g).forEach(function (x) { row.appendChild(x); });  // your own bets on this game (3.86.0)
    if (openTray) row.appendChild(openTray);
    if (mode === "lineup" && isDuo && state.view === "game" && state.gameId === g.id) row.classList.add("picked");
    if ((mode === "lineup" || (mode === "games" && st.kind !== "over")) && !g.custom) {
      // why it's on the slate: a small tab tucked into the top-right corner (All games, 3.42.0: the same tags, upcoming and live games only, like the slate's Finished group)
      var ws = mode === "games" ? agTags(g) : state.why[g.id] || [];
      var wst = st.kind === "live" ? walSlateTag(g) : null;  // Close finish, Upset watch, Big night: like Worth a look
      if (wst) ws = [wst.tag].concat(ws);
      // 3.253.6 (app review, change 3): plain "Event" is dropped when there's another reason. When it's the only one (DJ, Dec 29:
      // bowls had no tag at all), the tag says what kind of event it is ("Bowl game")
      var why1 = ws.filter(function (x) { return x !== "Event"; });
      ws = why1.length ? why1 : ws.length ? [evTag(g)] : ws;
      if (ws.length) {
        row.classList.add("tagged");
        var tg = el("span", "ctag" + (ws[0] === "Your team" || ws[0] === "Your player" ? " fav" : ws[0] === "Added" ? " manual" : /^(Upset watch|Close finish|Big night)$/.test(ws[0]) ? " upset" : ""), ws[0]);
        tg.title = "On your slate: " + ws.join(", ");
        row.appendChild(tg);
      }
    }
    if (pick) {
      var p = el("span", "add" + (on ? " on" : "")); if (on || !closed) p.appendChild(icon(on ? "check" : "plus"));
      if (mode === "games" && !g.custom && !closed) {
        p.classList.add("tap"); p.setAttribute("role", "button"); p.tabIndex = 0;
        p.setAttribute("aria-label", (on ? "Remove " : "Add ") + label + (on ? " from" : " to") + " your slate");
        var tog = function (e) { e.stopPropagation(); e.preventDefault(); toggle(g.id); };
        p.addEventListener("click", tog); p.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") tog(e); });
      }
      row.appendChild(p);
    }
    // 3.232.0 (DJ, Dec 11, option B: "the team one liners need color even if not live ... difficult to tell which team is which"):
    // on the slate every team line is in its team's color (made readable on the card), before, during and after the game.
    // A line about both teams stays as it is; a live line with no team stays red
    if ((mode === "lineup" || mode === "games") && !g.custom) [].forEach.call(row.querySelectorAll("p.hl"), function (p) { hlTeamInk(g, p); hlDots(p); });
    if (row.classList.contains("panel") && !g.custom) teamStripe(row, g);   // 3.91.0: the two teams' colors down the left edge
    wxCorner(row, g);   // 3.242.0: the weather icon in the top-right corner, left of the tag (046-weather.js)
    return row;
  }

  // the right side of a card sits level with the middle of its two team rows, not of the whole left side (DJ, Dec 29:
  // "Doesn't seem like the info on the right is centered"). The league line above the teams is the difference, and it can
  // wrap, so its real height goes on the card as --lgh (146-card-sides.css). Runs only when a league line changes size.
  var sideRO = window.ResizeObserver ? new ResizeObserver(function (es) {
    es.map(function (e) {
      var l = e.target, m = l.parentNode, t = m && m.querySelector(".tm"); if (!t || !l.offsetHeight) return null;
      return [m.parentNode, t.offsetTop - l.offsetTop];
    }).forEach(function (x) { if (x && x[0] && x[1] > 0) x[0].style.setProperty("--lgh", x[1] + "px"); });  // all the measuring first
  }) : null;
  // the same for cards just drawn, without waiting for the observer (4.53.10): slHold compares card heights before it has run, and
  // glided every card 3 points up and back on every redraw of the slate
  function sideNow(box) {
    Array.prototype.map.call(box.querySelectorAll(".g.panel > .g-main > .g-lg"), function (l) {
      var t = l.parentNode.querySelector(".tm"); return t && l.offsetHeight ? [l.parentNode.parentNode, t.offsetTop - l.offsetTop] : null;
    }).forEach(function (x) { if (x && x[1] > 0) x[0].style.setProperty("--lgh", x[1] + "px"); });
  }
  function sideMid(row) { var l = sideRO && row.querySelector(":scope > .g-main > .g-lg"); if (l) sideRO.observe(l); }

  // ---- the live one-liner in the color of the team it's about (DJ, 3.71.0) ----
  // "LAC: Tre' Harris 86 receiving yds" in Chargers colors. A line about both teams (or neither) keeps the live red.
  // The team's color (the pair that works on this theme, as on the cards) is lightened on Midnight or darkened on
  // Sunday Paper until it reads clearly on the card (4.5:1, the usual bar for text).
  function hlRelLum(h) {
    var n = parseInt(h.slice(1), 16), f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(n >> 16) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255);
  }
  function hlContrast(a, b) { var x = hlRelLum(a), y = hlRelLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  var hlInkCache = {};
  function hlInk(c) {
    var card = String(getComputedStyle(document.documentElement).getPropertyValue("--card") || "").trim();
    if (!hexOk(card)) card = themeIsDark() ? "#1A2330" : "#FFFFFF";
    var k = c + card; if (hlInkCache[k]) return hlInkCache[k];
    // 3.290.1 (DJ, Dec 20: the Ravens' purple line was hard to read): lighten (or darken) in lightness only, keeping the
    // team's hue and strength, to 6:1 on a dark card. Mixing in white turned dark colors gray (purple read as dull lilac)
    var dark = hlRelLum(card) < 0.5, need = dark ? 6 : 4.5, hsl = hlHsl(c), out = c;
    for (var i = 1; hlContrast(out, card) < need && i <= 20; i++) out = hlFromHsl(hsl[0], hsl[1], dark ? hsl[2] + (0.96 - hsl[2]) * i / 20 : hsl[2] * (1 - i / 20));
    return (hlInkCache[k] = out);
  }
  function hlHsl(h) {
    var n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, hu = 0, sa = 0;
    if (d) { sa = d / (1 - Math.abs(2 * l - 1)); hu = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; }
    return [hu * 60, sa, l];
  }
  function hlFromHsl(hu, sa, l) {
    var c = (1 - Math.abs(2 * l - 1)) * sa, x = c * (1 - Math.abs((hu / 60) % 2 - 1)), m = l - c / 2, k = Math.floor(hu / 60) % 6;
    var rgb = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k];
    return "#" + rgb.map(function (v) { return ("0" + Math.round((v + m) * 255).toString(16)).slice(-2); }).join("");
  }
  function hlTeamInk(g, p) {
    if (p && p.classList && p.classList.contains("hl-rows")) { hlTeamInkRows(g, p); return; }
    var sd = p && p.dataset && p.dataset.side; if (sd !== "away" && sd !== "home") return;
    var c = pairColors(g)[sd]; if (!hexOk(c)) return;
    p.style.color = hlInk(c); p.classList.add("hl-team");
  }
  // 4.13.1: the dot between two facts is drawn on a space, and a browser drops a space where a line breaks, so a row that wraps
  // never ends in a dot ("Stach 80', 87' ·" looked like a cut-off name)
  function hlDots(p) { var w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), ns = [], n; while ((n = w.nextNode())) if (n.data.indexOf(" · ") >= 0) ns.push(n);
    ns.forEach(function (t) { var f = document.createDocumentFragment(); t.data.split(" · ").forEach(function (x, i) { if (i) f.appendChild(el("span", "hl-dot", " ")); if (x) f.appendChild(document.createTextNode(x)); }); t.parentNode.replaceChild(f, t); }); }
  // 3.134.9: a line with one row per team colors each row by its own team
  function hlTeamInkRows(g, p) { if (!p || !p.querySelectorAll) return; [].slice.call(p.querySelectorAll(".hl-row")).forEach(function (r) { hlTeamInk(g, r); }); }
  // 3.89.2 (DJ: "the fact that USA is up 6-0 on aggregate gets cut off here"): ESPN's long event notes, made to fit the league line.
  // "Concacaf Nations League · 2nd Leg - United States lead 6-0 on aggregate" -> "Nations League · 2nd leg" (the 6-0 leads the one-liner)
  function noteShort(n) {
    if (!n) return n;
    return String(n)
      .replace(/\s*-\s*[^·]*\b(lead|leads|level|tied)\b[^·]*aggregate/i, "")
      .replace(/\b(Concacaf|UEFA|CONMEBOL|CAF|AFC) Nations League\b/i, "Nations League")
      .replace(/\b(1st|2nd) Leg\b/g, function (m, x) { return x + " leg"; })
      .replace(/^The /, "").replace(/^U\.S\. Virgin Islands /, "").replace(/^Shriners Children's /, "")
      // 3.138.1: tournament names fit and read short. Only sponsor words that aren't the event's name go:
      // "Southwest Maui Invitational" is the Maui Invitational, "pres. by Belk" is a sponsor tag.
      .replace(/^Southwest (Maui Invitational)/i, "$1").replace(/\s+(pres\.|presented) by .*?(?= - | · |;|$)/i, "")
      .replace(/\b(First|Third|Fifth|Seventh|Ninth|Eleventh) Place( Game)?\b/i, function (m, w) {
        return { first: "1st", third: "3rd", fifth: "5th", seventh: "7th", ninth: "9th", eleventh: "11th" }[w.toLowerCase()] + " place"; })
      .replace(/\b(Championship|First Round) Game\b/i, "$1")
      // Jan 1, 2027: "College Football Playoff Quarterfinal at the Goodyear Cotton Bowl Classic" -> "CFP Quarterfinal · Cotton Bowl".
      // Every playoff bowl is one word. Any other bowl loses its sponsor only when the name is long (San Diego County Credit Union…)
      .replace(/^College Football Playoff/, "CFP").replace(/ at the .*?(\S+ Bowl)\b.*/, " - $1")
      .replace(/^(?!CFP)(?=.{25}).*? ((?:(?:Salute to|Music|Armed|Boca|First|Puerto|Las|New|San|Fort) )?\S+ Bowl)$/, "$1")
      .replace(/^(Phillips 66|T\. Rowe Price|Edward Jones) /, "")
      .replace(/^NCAA \S+ Basketball Championship( - National)?/, function (m, n) { return n ? "NCAA National" : "NCAA Tournament"; })
      .replace(/^(NCAA T\w+) - (?:Regional \d in )?(.+?)(?: Region)? - (.+)/, "$1 - $3 - $2").replace(/(\dth) Place vs (\d+th) Place/, "$1 vs $2")
      .replace(/\s+-\s+/g, "\u00a0· ")   // the dot stays with the word before it when the line wraps
      .replace(/[ \t\n]+/g, " ").trim();
  }
