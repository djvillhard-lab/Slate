  // ---------- Today's Slate: the Suggestions button and its sheet (3.235.0) ----------
  // DJ (Dec 12, 2026): "some sort of suggestions button that gives me other games today I may want to add to my slate that
  // weren't captured by my slate rules. Show like the biggest games of the day outside of my slate games, plus any with a good
  // story behind them. Give each a tag as to why it's being suggested. Only shown if button is selected. Easy to add directly
  // to my slate. Closing it should go back to my slate page until button pressed again."
  // The button sits left of Sort on the slate's first heading line. The sheet lists live and upcoming games that aren't on the
  // slate (and weren't taken off it by hand), best first, each with its reason tag and one line on why. The + on each card adds
  // it; added games stay in the sheet, ticked, until it closes. Reasons come from suggReasons (180-worth-a-look.js, the old
  // Suggested for you scoring) plus live drama (walEval), a news storyline (pvNote) and DJ's United rule. Unlike Suggested for
  // you there is no score bar, so a light day still lists its best games.
  var SSG = { kept: {}, open: false };
  function ssgBtn() {
    var b = el("button", "ssg-btn"); b.type = "button";
    b.appendChild(icon("sparkle"));  // 3.236.1 (DJ: "just the icon, not the word")
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", "Suggestions: other games " + ssgWhen() + " you may want to add to your slate");
    b.addEventListener("click", function (e) { e.stopPropagation(); if (typeof slMenuClose === "function") slMenuClose(); ssgOpen(); });
    return b;
  }
  function ssgWhen() { return state.date === todayInHome() ? "today" : "this day"; }
  var SSG_UNITED = /\bmanchester united\b|\bman(chester)? utd\b/i;
  // every game worth suggesting, best first: [{ g, score, tags: [tag, …], text, live }]
  function ssgList() {
    if (isPastDay()) return [];
    var rec = actRecent(60), cx = { adds: uniq(rec.filter(function (e) { return e.a === "add"; })), opens: rec.filter(function (e) { return e.a === "open"; }),
      rems: uniq(rec.filter(function (e) { return e.a === "remove"; })), aff: leagueAffinity() };
    var sk = suggestSkipped(), removed = {}, wr = walRules(), out = [];
    // 4.0.2 (DJ, Dec 29: "Expected to see Illinois basketball game today in suggestions"): the Game of the day always leads the
    // list, whatever your habits, thumbs or the league limits say, unless it's on your slate or you took it off or ✕'d it that day
    var gotd = (state.slate && state.slate.gotd) || {};
    // DJ (Dec 29, on a card): the day's big games, the same list as Explore's (slates/big), come next, in its order. A thumbs down or an ✕ still holds
    var bigN = {}; try { nwSub("slates/big"); (((nw.docs["slates/big"] || {}).days || {})[state.date] || { games: [] }).games.forEach(function (x, i) { bigN[x.id] = { n: 9 - i, why: x.why }; }); } catch (e) {}
    (state.lineup.removed || []).forEach(function (id) { removed[id] = 1; });
    games().forEach(function (g) {
      if (g.custom || removed[g.id] || sk[state.date + "|" + g.id]) return;
      if (inLineup(g.id) && !SSG.kept[g.id]) return;
      var kind = status(g).kind; if (kind !== "upcoming" && kind !== "live") return;
      var top = !!gotd.id && g.id === gotd.id, rw = suggReasons(g, cx); if (rw.veto && !top) return;
      var why = rw.why.slice(), add = function (sc, tag, text) { why.push({ sc: sc, tag: tag, text: text || "" }); };
      // DJ's rule (Dec 2): a Manchester United game is always flagged, for fun
      if (SOCCER[g.league] && (SSG_UNITED.test(g.away || "") || SSG_UNITED.test(g.home || ""))) add(90, "Biggest club in the world", "");
      // live now: a close finish, an upset brewing or a big night (Worth a look's reasons, whatever its own settings)
      if (kind === "live") { var lv = null; try { lv = walEval(g, scoreRaw(g.id), { close: true, upset: true, big: true }, cx.aff); } catch (e) {} if (lv) add(lv.score - ((LEAGUES[g.league] || {}).college && !g.awayRank && !g.homeRank && !natFor(g) ? 15 : 0), lv.tag, lv.why); }  // a close one between two unranked college teams on an app ranks lower
      // a good story: a newsworthy note from today's news (the same notes as the slate's 📰 News line)
      if (!rw.friendly) { var nt = null; try { nt = pvNote(g); } catch (e) {} if (nt && nt.sc >= 60) add(50 + Math.min(12, Math.round((nt.sc - 60) / 2)), "Storyline", nt.text); }
      // quieter reasons, so a light day still has a list (only when nothing bigger applies)
      var quiet = !why.length;
      if (!why.length && !rw.friendly) {
        var ra = Number(g.awayRank) || 0, rh = Number(g.homeRank) || 0, rk = ra && rh ? Math.min(ra, rh) : ra || rh;
        if (rk) { if (rk <= 5) quiet = false; add(30 + (25 - rk), rk <= 10 ? "Top 10" : "Ranked", ""); }
        var tn = TOP_N[g.league] || 0, sa = standNo(g, "away"), sh = standNo(g, "home");
        if (tn && ((sa && sa <= tn) || (sh && sh <= tn))) { var ts = sa && sa <= tn && (!sh || sh > tn || sa <= sh) ? "away" : "home"; add(30, "Top team", short(g, ts) + ", " + (g[ts + "Standing"] || ordN(standNo(g, ts)))); }
        var pa = recPct(g, "away"), ph = recPct(g, "home");
        if (pa >= 0.55 && ph >= 0.55) add(28, "Winning teams", "");
        if (natFor(g)) { add(24, "National TV", ""); }
      }
      // an early cup round (Coupe de France, Coppa Italia…) is a knockout but rarely a big game: it counts as a quiet reason
      why.forEach(function (x) { if (x.tag === "Knockout" && !/final|semi|quarter|round of (16|8)\b/i.test(String(g.note || "") + " " + String(g.stage || ""))) x.sc = 30; });
      if (top) add(200, "Game of the day", why.length ? "" : gotdWhy(g, gotd.why));
      var bg = !top && bigN[g.id]; if (bg) add(25, "Big game", why.length ? "" : gotdWhy(g, bg.why));
      if (!why.length) return;
      why.sort(function (a, b) { return b.sc - a.sc; });
      var fa = { adj: 0 }; try { fa = fbAdj(g, why[0].tag); } catch (e) {} if (fa.veto && !top) return;
      var score = why[0].sc + (why[1] ? why[1].sc / 3 : 0) + Math.min(12, cx.aff[g.league] || 0) + (fa.adj || 0) + (kind === "live" ? 4 : 0);
      var tags = [why[0].tag]; why.forEach(function (x) { if (tags.length < 2 && tags.indexOf(x.tag) === -1 && x.tag !== "Spotlight") tags.push(x.tag); });
      tags = tags.map(function (t) { return t === "Spotlight" ? "National TV" : t; });
      var text = why[0].text || (why[1] && why[1].text) || "";
      out.push({ g: g, score: score, tags: tags, text: text, big: top ? 10 : bg ? bg.n : 0, live: kind === "live", quiet: !top && !bg && (quiet || why[0].sc <= 30 || why[0].tag === "Spotlight") });
    });
    var ord = function (a, b) { return b.big - a.big || b.score - a.score; }; out.sort(ord);
    // at most four live games, so the day's big games still lead the sheet
    var nLive = 0; out = out.filter(function (s) { return !s.live || s.big || ++nLive <= 4; });
    // DJ (Dec 29): "a few more suggestions listed". Up to 18 big games; when a day has fewer, the quiet ones (a ranked team,
    // winning records, national TV, an early cup round; a top 5 team is never quiet) fill the list to 14. Some variety: at most three from one league
    // (big or quiet) while others qualify.
    var pick = [], per = {};
    var take = function (list, nMax) {
      list.forEach(function (s) { if (pick.length < nMax && (s.big || (per[s.g.league] || 0) < 3)) { pick.push(s); per[s.g.league] = (per[s.g.league] || 0) + 1; } });
      list.forEach(function (s) { if (pick.length < nMax && pick.indexOf(s) === -1) pick.push(s); });
    };
    take(out.filter(function (s) { return !s.quiet; }), 18);
    take(out.filter(function (s) { return s.quiet; }), 14);
    return pick.sort(ord);
  }
  function ssgItem(s) {
    // 3.240.2 (DJ: "add league/sport to matchup cards in top left corner like elsewhere in the app. And add the other tags
    // directly on the matchup card rather than above"): the card carries the league line (top left), the main reason in its
    // corner tab (top right, red for live drama), and the line on why inside the card, led by any second reason
    var c = el("div", "ssg-item"); c.setAttribute("data-gid", s.g.id);
    var row = gameRow(s.g, "games", { league: true });
    [].slice.call(row.querySelectorAll(":scope > .ctag, :scope > .ccorner > .ctag")).forEach(function (t) { t.remove(); });
    var lead = s.tags[0], liveTag = s.live && /^(Close finish|Upset watch|Big night)$/.test(lead);
    var tg = el("span", "ctag ssg-ctag" + (liveTag ? " upset" : ""));
    tg.textContent = lead; row.appendChild(tg); row.classList.add("tagged"); wxCorner(row, s.g);   // 3.242.0: the weather icon beside the tag
    var more = s.tags.slice(1);
    // the card's own full one-liners stay, as on the slate (DJ, Dec 29, 2026: "real one liners, not some short version"); why it's
    // suggested is its own line above them. Live drama needs no words: the corner tab says it and the one-liner tells it
    var tx = liveTag ? "" : s.text, own = row.querySelector(":scope > p.hl");
    if (tx && [].some.call(row.querySelectorAll(":scope > p.hl"), function (h) { return h.title === tx || h.textContent.indexOf(tx) >= 0; })) tx = "";   // a 📰 News line that already says it
    if (tx || more.length) {
      var ln = el("p", "ssg-in");
      more.forEach(function (t) { ln.appendChild(el("span", "ssg-tag", t)); });
      if (tx) ln.appendChild(el("span", "ssg-in-t", tx));
      row.insertBefore(ln, own || row.querySelector(":scope > .tray"));
    }
    c.appendChild(row);
    return c;
  }
  function ssgFill() {
    var bd = $("sheet-ssg"); if (!bd) return;
    var list = bd.querySelector(".ssg-list"), y = list ? list.scrollTop : 0;
    list.textContent = "";
    var all = []; try { all = ssgList(); } catch (e) { all = []; }
    // 4.23.0 (DJ: "helping them with their perfect slate rules"): the best idea for your rules, one at a time, above the games
    var idea = null; try { idea = ruleSuggestions()[0]; } catch (e) {}
    if (idea) list.appendChild(habCard(idea, function () { if (SSG.open) ssgFill(); }));
    var live = all.filter(function (s) { return s.live; }), next = all.filter(function (s) { return !s.live; });
    if (!all.length) { list.appendChild(el("p", "ssg-empty", "Nothing else stands out " + ssgWhen() + ". Your slate already has the big games.")); return; }
    [[live, "On now"], [next, "Coming up"]].forEach(function (gp) {
      if (!gp[0].length) return;
      if (live.length && next.length) list.appendChild(el("h4", "ssg-sec", gp[1]));
      gp[0].forEach(function (s) { list.appendChild(ssgItem(s)); });
    });
    list.scrollTop = y;
  }
  // a one-liner arrived while the sheet is open: redraw the list once, a moment later
  var ssgT = null;
  function ssgLines() { if (!SSG.open) return; clearTimeout(ssgT); ssgT = setTimeout(function () { if (SSG.open) ssgFill(); }, 400); }
  function ssgOpen() {
    var bd = $("sheet-ssg");
    if (!bd) {
      bd = el("div", "sheet-backdrop"); bd.id = "sheet-ssg";
      bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "ssg-title");
      bd.addEventListener("click", function (e) { if (e.target === bd) ssgClose(); });
      var sh = el("div", "sheet ssg-sheet");
      var h = el("div", "ssg-head"), t = el("h3", null, "Suggestions"); t.id = "ssg-title"; h.appendChild(t);
      var x = el("button", "ssg-x", "Close"); x.type = "button"; x.addEventListener("click", ssgClose); h.appendChild(x);
      sh.appendChild(h);
      sh.appendChild(el("p", "ssg-sub"));
      sh.appendChild(el("div", "ssg-list"));
      bd.appendChild(sh); document.body.appendChild(bd);
      // + on a card: toggle() adds it and redraws the slate; redraw the list so it shows the tick (it stays here until closed)
      sh.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest(".ssg-item .add"); if (!a) return;
        var it = a.closest(".ssg-item"), id = it ? it.getAttribute("data-gid") : null;
        if (id) SSG.kept[id] = 1;
        setTimeout(ssgFill, 0);
      }, true);  // capture: the card's + stops its click from bubbling
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && SSG.open) ssgClose(); });
    }
    SSG.kept = {}; actLoad();
    bd.querySelector(".ssg-sub").textContent = "Big games and good stories " + ssgWhen() + " that your slate rules didn't pick. Tap + to add one. They follow what you add and take off.";
    bd.querySelector(".ssg-list").scrollTop = 0;
    ssgFill(); bd.classList.add("open"); SSG.open = true; ssgWait(0);
  }
  // college games load a moment after the rest: opened before they're in, the list fills in when they arrive (gives up after 15 s)
  function ssgLoaded() { return ACT.loaded && SLATE_PARTS.every(function (k) { return k in (state.slateParts || {}); }); }
  function ssgWait(n) { if (ssgLoaded()) { if (n && SSG.open) ssgFill(); } else if (n < 30) setTimeout(function () { ssgWait(n + 1); }, 500); }
  function ssgClose() { var bd = $("sheet-ssg"); if (bd) bd.classList.remove("open"); SSG.open = false; SSG.kept = {}; }
