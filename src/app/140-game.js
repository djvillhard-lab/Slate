  function renderGame() {
    var body = $("game-body"); if (!body) return; body.textContent = "";
    if (state.view !== "game") return;
    if (dartsGame(body)) return;   // a darts match (167-darts.js)
    var g = games().filter(function (x) { return x.id === state.gameId; })[0] || rgGame(state.gameId);   // or one opened from a schedule (137-past-game.js)
    if (!g) { if (!isDuo) { state.view = "lineup"; setTimeout(render, 0); return; } body.appendChild(el("div", "notice", "Pick a game on your slate to read its full preview here.")); return; }
    var pv = (state.previews || {})[g.id] || null, lg = (state.previewLeagues || {})[g.league] || {}, L = info(g);

    pdFillTop(g);   // soccer opened from a schedule: its record and table place
    // the matchup
    var hd = el("div", "gv-head");
    var ln = leagueLine(g, true); hd.appendChild(ln);
    var row = el("div", "gv-match"), teams = el("div", "gv-teams");
    sideOrder(g).forEach(function (s2) { teams.appendChild(teamLine(g, s2)); });
    if (!g.custom && BX_SPORT[g.league]) sideOrder(g).forEach(function (s2, i2) {
      var ln2 = teams.children[i2]; if (!ln2) return;
      ln2.classList.add("tm-link"); ln2.setAttribute("role", "button"); ln2.setAttribute("tabindex", "0"); ln2.setAttribute("aria-label", "Open the " + g[s2] + " team page");
      ln2.addEventListener("click", function (ev) { ev.stopPropagation(); openTeam(g[s2], g.league); });
    });
    // 3.193.2 (DJ: "Team names not fitting here"): the clock or start time, the bell and the TV channel get their own line under
    // the teams, so a long name ("Notre Dame") has the whole width on every screen (gvStatCss below)
    row.appendChild(teams); hd.appendChild(row);
    var gst = el("div", "gv-stat"); gst.appendChild(statusSide(g, "lineup", true)); hd.appendChild(gst); gvStatCss();
    // 3.222.0 (DJ, Dec 11: "This format looks terrible", then picked the "fight poster" mockup): big logos face to face on
    // a diagonal split of the two team colors, the time or score status boxed in the middle, each team's record and
    // standing under its name; the line, venue and buttons follow inside the card (styles/120-matchup-poster.css)
    var poster = !g.custom && teams.children.length === 2;
    if (poster) {
      hd.classList.add("gv-poster"); teams.insertBefore(gst, teams.children[1]);
      sideOrder(g).forEach(function (sd, i) {
        var x = g[sd + "Standing"] || g[sd + "Conf"], nw = teams.children[i ? 2 : 0].querySelector(".nmw"); if (!x || !nw) return;
        if (BX_SPORT[g.league] === "soccer" && !g.post && /^\d+(st|nd|rd|th)\b/.test(String(g[sd + "Standing"] || "")) && x === g[sd + "Standing"]) return;
        var rc = nw.querySelector(".rec"); if (!rc) { rc = el("span", "rec"); nw.appendChild(rc); }
        rc.appendChild(el("span", "gp-st", (rc.textContent ? " · " : "") + x));
      });
    }
    var meta = [];
    // 3.190.0 (DJ: "Doesn't make sense to show team league rankings twice"): soccer's table place is already beside each name (060-cards.js), so it isn't repeated here
    sideOrder(g).forEach(function (sd) { var x = g[sd + "Standing"] || g[sd + "Conf"]; if (x && BX_SPORT[g.league] === "soccer" && !g.post && /^\d+(st|nd|rd|th)\b/.test(String(g[sd + "Standing"] || "")) && x === g[sd + "Standing"]) return; if (x) meta.push(abbr(g, sd) + " " + x); });
    if (meta.length && !poster) hd.appendChild(el("p", "gv-meta", meta.join(" · ")));
    var lc = venueLine(g); if (lc) hd.appendChild(lc);
    if (!g.custom && !g.rg && !isPastDay()) {
      var acts = el("div", "gv-acts"), onS = inLineup(g.id);
      var sb = el("button", "gv-act" + (onS ? " on" : "")); sb.type = "button";
      sb.appendChild(icon(onS ? "check" : "plus")); sb.appendChild(document.createTextNode(onS ? "On your slate" : "Add to slate"));
      sb.setAttribute("aria-label", onS ? "Remove from your slate" : "Add to your slate");
      sb.addEventListener("click", function () { toggle(g.id); keepScroll(renderGame); });
      acts.appendChild(sb);
      hd.appendChild(acts);
    }
    // a finished game's full-game highlights on YouTube, beside Add to slate (144-game-video.js; past days too)
    var vdb = vidBtn(g); if (vdb) { var vda = hd.querySelector(".gv-acts"); if (!vda) { vda = el("div", "gv-acts"); hd.appendChild(vda); } vda.insertBefore(vdb, vda.firstChild); }
    if (feedOk(g)) hd.appendChild(feedBtn(g));
    body.appendChild(hd);
    teamStripe(hd, g);   // 3.91.0: the team-color stripe down the header card's edge, as on every matchup card

    // three sections that open and close: box score, team stats, preview (or recap)
    var kind = status(g).kind, started = kind === "live" || kind === "over", sport = BX_SPORT[g.league] || "", b = sport ? boxFor(g) : null;
    bxNeed(g);
    var ostrip = oddsStrip(g, b); if (ostrip) { ostrip.classList.add("gv-oddsbar"); body.appendChild(ostrip); }
    var mybk = mybChip(g); if (mybk) { var mpo = ostrip && ostrip.querySelector(".pv-odds"); if (mpo) mpo.appendChild(mybk); else { var mrw = el("div", "myb-chip-row"); mrw.appendChild(mybk); body.appendChild(mrw); } }  // small "+ Add bet" (3.89.4)
    if (poster) {   // 3.222.0: the line sits inside the poster card, above the venue; Add bet joins On your slate
      var pf = hd.querySelector(".gv-loc") || hd.querySelector(".gv-acts") || hd.querySelector(".feed-go");
      if (ostrip) hd.insertBefore(ostrip, pf);
      var pa = hd.querySelector(".gv-acts");
      if (mybk && pa) pa.appendChild(mybk); else if (mybk && !ostrip) hd.insertBefore(mybk.parentNode, pf);
    }
    var mybc = mybCard(g); if (mybc) body.appendChild(mybc);  // Your bets, under the line (3.86.0)
    // 3.242.0 (DJ: "add the more detailed weather report to the full matchup page"): football, soccer and baseball (046-weather.js)
    var foldPg = sport === "soccer" && kind !== "live" && (kind !== "over" || boxShown(g)), foldEnd = foldPg ? el("div", "gv-sec ps-list ps-end") : null;   // DJ (Dec 30): before kickoff and after full time, a soccer match shows its short sections and folds the long ones, here at the end (pvShow, pvFold, 141-preview-soccer.js)
    var wxr = wxReport(g); if (wxr && foldPg) { var wxb = wxr.querySelector(".wx-main b"); var wxF = pvFold("wx", "Weather", wxb ? wxb.textContent : "", wxr); } else if (wxr) { var wxs = el("div", "gv-sec open gv-sec-flat wx-sec"), wxh = el("div", "gv-sech"); wxh.appendChild(el("h2", null, "Weather")); wxs.appendChild(wxh); var wxi = el("div", "gv-sec-in"); wxi.appendChild(wxr); wxs.appendChild(wxi); body.appendChild(wxs); }
    // Claude's write (or regenerate) button sits right under the location and the betting line, in every sport (DJ, 3.52.5)
    // 3.231.0 (DJ, Dec 11: "I'm confused by the generate button as I don't know what it generates. Feels out of place"):
    // it now sits at the top of the section it writes (Preview before the game and while it's on, Recap after), named for it
    var gcTop = gameClaudeCtl(g, true, true); if (gcTop) gcTop.classList.add("gv-cl");
    var live = boxLive(b), season = !live && b && b.state === "pre" && b.season;
    state.gvSec = state.gvSec || {};
    var open = state.gvSec[g.id] || (state.gvSec[g.id] = { recap: kind === "over", box: kind === "live", team: false, pv: !started });
    // 3.231.0 (DJ, Dec 11: "move everything out of these dropdowns and just show it all via scroll"): every section is
    // open, under a plain heading; nothing to tap open or closed. Claude's button goes at the top of the section it writes
    var clKey = kind === "over" ? "recap" : "pv";
    function section(key, title, sub, fill) {
      var wrap = el("div", "gv-sec open gv-sec-flat"), hh = el("div", "gv-sech");
      hh.appendChild(el("h2", null, title)); if (sub) hh.appendChild(el("span", null, sub));
      wrap.appendChild(hh);
      var inner = el("div", "gv-sec-in");
      if (key === clKey && gcTop) { inner.appendChild(gcTop); gcTop = null; }
      fill(inner); wrap.appendChild(inner);
      body.appendChild(wrap);
    }
    // finished: recap + box score, team stats, pregame preview. live: box score, team stats, preview. upcoming: preview, player stats, team stats
    // 3.253.8 (app review, change 4): the matchup page showed every table these teams are in (two full conference tables and the
    // whole Top 25: about a screen and a half on an iPhone). Now one row per team, its place in its own table, then the button to
    // the Standings page. The rank in the poll is already beside the team's name at the top of the page.
    // 3.299.3 (DJ, Dec 24: "Standings here should show full table and highlight the teams in it"): the teams' full tables again,
    // but only theirs, both lit (sdgGameCard, 132-standings.js). One row a team is the fallback (cups, or ESPN not answering).
    function standFill(box) {
      var full = SDG_HOME && sdgGameCard(g);
      if (full) { box.appendChild(full); standMore(box); return; }
      var groups = Array.isArray(lg.standings) ? lg.standings : [], rows = [];
      sideOrder(g).forEach(function (sd) {
        var ab = String(abbr(g, sd) || "").toUpperCase(), hit = null;
        groups.some(function (gr) { var rs = gr.rows || []; for (var i = 0; i < rs.length; i++) if (String(rs[i].abbr || "").toUpperCase() === ab) { hit = { gr: gr, r: rs[i], at: i + 1 }; return true; } return false; });
        if (hit) rows.push(hit);
      });
      if (!rows.length) return;
      var c = gvCard("Standings", "gv-stand"), tb = el("div", "st-rows");
      rows.forEach(function (h) {
        var tr = el("div", "st-row on"), gn = confShort(String(h.gr.name || L.name || "").replace(/\s+standings$/i, "")).replace(/\s+Division$/i, "");
        tr.appendChild(el("span", "st-rk", String(h.r.rank != null ? h.r.rank : h.at)));
        tr.appendChild(el("span", "st-tm", (h.r.team || h.r.abbr || "") + (gn ? " \u00b7 " + gn : "")));
        tr.appendChild(el("span", "st-rec", h.r.record || ""));
        tr.appendChild(el("span", "st-x", h.r.extra || ""));
        tb.appendChild(tr);
      });
      c.appendChild(tb); box.appendChild(c);
      standMore(box);
    }
    function standMore(box) {
      if (SDG_HOME && SDG_LGS.indexOf(g.league) !== -1) { var fs = el("button", "rlink", "Full " + L.name + " standings"); fs.type = "button"; fs.addEventListener("click", function () { openStandings(g.league); }); box.appendChild(fs); }
    }
    // standings live with team stats; previews keep the Athletic links and byline
    function pvExtras(box) {
      if (!sport) standFill(box);
    }
    function boxFill(box) {
      if (live && foldPg) {   // a finished match: the match summary is shown, the lineups fold
        var fbj = boxJump(); if (fbj && fbj.id === g.id) state.boxJumped = g.id;
        var fst = socTimeline(g, b, false); if (fst) { fst.removeChild(fst.firstChild); box.appendChild(pvShow("Match summary", fst)); }
        var flu = el("div"); flu.appendChild(bxPlayers(g, b, false, false)); flu.appendChild(el("p", "pv-at bx-at", bxStamp(b)));
        var flf = pvFold("box", "Lineups", "Both teams", flu, state.boxJumped === g.id); flf.id = "gv-boxscore"; foldEnd.appendChild(flf);
      } else if (live) {
        var bc = gvCard(null, "gv-box"); bc.id = "gv-boxscore";   // where a finished card's Box score button lands
        if (BX_SPORT[g.league] === "soccer" && boxShown(g)) { var ftl = socTimeline(g, b, false); if (ftl) bc.appendChild(ftl); }
        bc.appendChild(boxShown(g) ? bxPlayers(g, b, false, false) : boxGate(g));
        bc.appendChild(el("p", "pv-at bx-at", bxStamp(b))); box.appendChild(bc);
      } else if (season) {
        var sc2 = gvCard(null, "gv-box"); sc2.appendChild(bxPlayers(g, b, false, true)); sc2.appendChild(el("p", "pv-at bx-at", bxStamp(b))); box.appendChild(sc2);
      } else {
        var wn = gvCard(null); wn.appendChild(el("p", "pv-none", window.SLATE_SELF ? (started ? "Loading the box score…" : "Loading this season's stats…") : started ? "The box score arrives with the next hourly refresh." : "This season's stats arrive with the next hourly refresh.")); box.appendChild(wn);
        // opened by a Box score button: the page waits at the box score's place, tall enough to land there, not at the top (4.10.2)
        var bj = started && window.SLATE_SELF && boxJump(); if (bj && bj.id === g.id) { wn.id = "gv-boxscore"; wn.style.minHeight = "100vh"; ldSign(wn, "box" + g.id); }
      }
    }
    function teamSec() {
      if (foldPg) {
        var fts = live ? bxTeamStats(g, b, false) : null, fd = (pdLoad(g) || {}).data;
        if (fts) foldEnd.appendChild(pvFold("tstats", "Team stats", pvBoth(g, function (sd) { var x = fd && fd.stats[sd].totalShots; return x ? x.v + " shots" : ""; }), fts));
        var ftb = el("div"); standFill(ftb); if (ftb.firstChild) foldEnd.appendChild(pvFold("table", "Table", pvPlace(g), ftb));
        return;
      }
      section("team", "Team stats", started ? (kind === "live" ? "Live" : "Final") : "This season", function (box) {
        var ts = (live && boxShown(g)) || season ? bxTeamStats(g, b, false) : null;
        var tc = gvCard(null, "gv-box");
        if (ts) tc.appendChild(ts);
        else tc.appendChild(live ? boxGate(g) : el("p", "pv-none", window.SLATE_SELF ? "Loading team stats…" : "Team stats arrive with the next hourly refresh."));
        box.appendChild(tc);
        standFill(box);
      });
    }
    var hasPre = pv && pv.summary;
    if (kind === "over") {
      var rcx = pv && recapOf(pv);
      section("recap", foldPg ? "Recap" : sport === "soccer" ? "Recap, lineups and summary" : "Recap and players", "Final", function (box) {
        // Claude's summary first, then the game's top performers, then the full box score
        // 3.189.0: the post-game layout (141-preview-deep.js) once the score is shown and ESPN's box score is in
        var tp = live ? boxStars(g, b) : null, rcN = el("div"); previewSections(g, pv, rcN, "recap", true);
        var pg = boxShown(g) ? pgBlock(g, pv, tp, rcN.firstChild ? rcN : null) : null;
        if (pg) box.appendChild(foldPg ? pgFolds(pg, tp, foldEnd) : pg); else { while (rcN.firstChild) box.appendChild(rcN.firstChild); if (tp) box.appendChild(tp); }
        var kp = foldPg ? pgVideos(g) : kpSlot(g); if (kp) box.appendChild(kp);   // 3.260.0: the game's ESPN clips (207-story-clips.js)
        var scbF = live && boxShown(g) ? scoringBlock(g, true) : null; if (scbF) { var scfc = gvCard(null, "gv-box"); scfc.appendChild(scbF); box.appendChild(scfc); }  // the scoring timeline
        if (sport) boxFill(box);
        pvExtras(box);
      });
      if (sport) teamSec();
      if (gfxOk(g)) section("gfx", "Game flow", gfxSub(g), function (box) { gfxFill(g, box); });   // 3.108.0
    } else if (kind === "live") {
      var held = scHeld(g.id); if (held) section("box", "Box score", "Delayed", function (box) { var hc = gvCard(null, "gv-box"); hc.appendChild(holdNote(g)); box.appendChild(hc); });
      if (sport && !held) section("box", sport === "soccer" ? "Top performers, lineups and match summary" : "Top performers and players", "Live", function (box) {
        // the game's top individual performances first, then every player
        var tp = live ? boxStars(g, b) : null; if (tp) box.appendChild(tp);
        var scb2 = live && boxShown(g) ? scoringBlock(g, true) : null; if (scb2) { var sc2c = gvCard(null, "gv-box"); sc2c.appendChild(scb2); box.appendChild(sc2c); }
        boxFill(box); });
      if (sport && !held) teamSec();
      if (gfxOk(g) && !held) section("gfx", "Game flow", gfxSub(g), function (box) { gfxFill(g, box); });   // 3.108.0
      section("pv", "Preview", hasPre ? null : "Not written yet", function (box) {
        previewSections(g, pv, box, "pre");
        pvExtras(box);
      });
    } else {
      section("pv", "Preview", hasPre ? null : "Not written yet", function (box) {
        previewSections(g, pv, box); pvExtras(box);
      });
      // soccer before kickoff (3.185.0): both lineups, the real ones once announced, before that each team's likely lineup (a guess)
      if (sport === "soccer" && b && b.state === "pre" && (b.teams || []).length === 2) {
        var luB = function () { return socLineupsBlock(g, b) || el("p", "pv-none", "No lineup yet."); }, luX = b.teams.some(function (t) { return t.xi && t.xi.length; }); foldEnd.appendChild(luX ? pvFold("xi11", "Lineups", "Starting lineups", luB, false, true) : pvFold("lu", "Lineups", eoList(g, "home") ? "Likely lineups, a guess" : "Last lineups", luB));
      }
      // season player stats before the start, except soccer (DJ, 3.52.7): soccer's arrive with the box score once the game is on
      if (wxF) foldEnd.appendChild(wxF);
      if (sport) { if (sport !== "soccer") section("box", "Player stats", "This season", boxFill);
        // 3.309.0: soccer's goals for and against are in the preview's comparison, so only the table is left here
        if (sport === "soccer") { var tb0 = el("div"); standFill(tb0); if (tb0.firstChild) foldEnd.appendChild(pvFold("table", "Table", pvPlace(g), tb0)); } else teamSec(); }
    }
    if (gcTop) body.appendChild(gcTop);
    // 3.232.3 (DJ, Dec 11: "Move these headlines to the bottom of this matchup page"): The Athletic's stories end the page
    var ath = athFor(g.league, [short(g, "away"), short(g, "home")]);
    if (foldPg && foldEnd.firstChild) body.appendChild(foldEnd);
    if (ath.length) body.appendChild(linkList("From The Athletic", ath.slice(0, 5)));
  }
  // the matchup page's preview sections (odds, quick read or recap, deep dive, players, form, headlines)
  // the game's top performers straight from the box score, each with a full line (at least four stats)
  var STAR_COLS = { bball: ["PTS", "REB", "AST", "FG", "3PT", "STL", "BLK"], hockey: ["G", "A", "S", "+/-", "TOI", "SV", "SA"], football: ["C/ATT", "YDS", "TD", "INT", "CAR", "REC", "LONG"], baseball: ["AB", "H", "R", "RBI", "HR", "BB", "K"], soccer: ["G", "A", "SH", "ST"] };
  function boxStars(g, b) {
    var sport = BX_SPORT[g.league] || "", want = STAR_COLS[sport]; if (!want || !b || !b.teams) return null;
    var all = [];
    b.teams.forEach(function (t) {
      (t.groups || []).forEach(function (gr) {
        var cols = gr.cols || [];
        (gr.rows || []).forEach(function (r) {
          if ("dnp" in r) return;
          var v = {}; cols.forEach(function (c, i) { v[c] = r.s[i]; });
          var n = function (k) { var x = parseFloat(String(v[k] == null ? "" : v[k]).replace("+", "")); return isNaN(x) ? 0 : x; };
          var score = sport === "bball" ? n("PTS") + n("REB") * 1.2 + n("AST") * 1.5 + n("STL") * 2 + n("BLK") * 2 : sport === "hockey" ? n("G") * 6 + n("A") * 4 + n("S") * .5 + n("SV") * .3 : sport === "football" ? n("YDS") / 10 + n("TD") * 6 - n("INT") * 4 : sport === "baseball" ? n("H") * 2 + n("HR") * 4 + n("RBI") * 2 + n("K") : n("G") * 6 + n("A") * 4 + n("SH");
          var parts = want.filter(function (k) { return v[k] != null && v[k] !== "" && v[k] !== "0" && v[k] !== "0-0"; }).slice(0, 5).map(function (k) { return v[k] + " " + k; });
          if (parts.length < 4) parts = want.filter(function (k) { return v[k] != null && v[k] !== ""; }).slice(0, 4).map(function (k) { return v[k] + " " + k; });
          // a touchdown that isn't on offense (a fumble or interception return, a kick return) says where it came from
          var odd = sport === "football" && ["passing", "rushing", "receiving"].indexOf(gr.k) === -1;
          if (odd) { if (!n("TD")) return; parts = [n("TD") + " TD (" + (BX_GROUP[gr.k] || gr.k).toLowerCase() + ")"]; }
          // football: one line per player, whatever he did (a QB who ran and threw: "81 pass yds · 66 rush yds, 1 rush TD")
          if (sport === "football") {
            var key = t.abbr + "|" + r.n, ex = all.filter(function (x) { return x.key === key; })[0];
            if (!ex) { ex = { key: key, n: r.n, id: r.id, p: r.p, team: t.abbr, score: 0, bits: [], scored: false, fb: { td: 0, ptd: 0, py: 0, ry: 0, cy: 0, int: 0, odd: [] } }; all.push(ex); }
            if (!ex.p && r.p) ex.p = r.p;
            var F = ex.fb;  // what the tags read (3.75.0)
            if (odd) F.odd.push(gr.k); else if (gr.k === "passing") { F.ptd += n("TD"); F.py += n("YDS"); F.int += n("INT"); } else { F.td += n("TD"); if (gr.k === "rushing") F.ry += n("YDS"); else F.cy += n("YDS"); }
            if (odd) F.td += n("TD");
            var bit = gr.k === "passing" ? n("YDS") + " pass yds" + (n("TD") ? ", " + n("TD") + " pass TD" : "") + (n("INT") ? ", " + n("INT") + " INT" : "") + (v["C/ATT"] ? " (" + v["C/ATT"] + ")" : "")
              : gr.k === "rushing" ? n("YDS") + " rush yds" + (n("TD") ? ", " + n("TD") + " rush TD" : "")
              : gr.k === "receiving" ? n("REC") + " rec, " + n("YDS") + " yds" + (n("TD") ? ", " + n("TD") + " rec TD" : "")
              : parts[0];
            if (gr.k === "passing") ex.bits.unshift(bit); else ex.bits.push(bit);
            ex.score += score; ex.scored = ex.scored || (gr.k !== "passing" && n("TD") > 0); ex.line = ex.bits.join(" · ");
            return;
          }
          all.push({ n: r.n, id: r.id, p: r.p, team: t.abbr, score: score, line: parts.join(" · "), tags: tpTags(sport, v, status(g).kind === "over"), scored: sport === "hockey" ? n("G") > 0 : false });
        });
      });
    });
    // 4.12.4 (DJ, Dec 29, picked "Matchup page and small cards"): Box Office's ratings and order (boRows, 143-quick-final.js) wherever it
    // rates the league. The score above only orders the other leagues, and players Box Office leaves off.
    var boR = boRows(g, (bx.live[g.id] || {}).sum), boBy = {}; boR.forEach(function (x) { boBy[String(x.id)] = x; });
    if (boR.length) {
      all.forEach(function (w) { var x = boBy[String(w.id)]; if (x) { w.score = x.score; delete boBy[String(w.id)]; } else w.score -= 1000; });
      // football: rated for defense alone (sacks, tackles, interceptions), with Box Office's line
      if (sport === "football") Object.keys(boBy).forEach(function (id) { var x = boBy[id]; if (x.sd) all.push({ n: x.name, id: id, p: x.pos, team: abbr(g, x.sd), score: x.score, line: x.line, tags: [], scored: false }); });
    }
    all.sort(function (a, c) { return c.score - a.score; }); if (!all.length) return null;
    var wc = gvCard("Top performers", "gv-watch");
    // the top four, plus everyone else who scored (every touchdown and goal scorer gets a line)
    var show = all.slice(0, 4).concat(all.slice(4).filter(function (w) { return w.scored; })).slice(0, 10);
    show.forEach(function (w) { if (w.fb) w.tags = tpFootTags(w.fb); wc.appendChild(tpRow(g, sport, w, tpJerseys(g))); });
    return wc;
  }
  // ---- Top performers' tags (DJ, 3.75.0: "creative options for tags for players from all sports") ----
  // only from numbers the box score has; the best ones first, at most three on a card
  // football adds up a player's groups first: F = { td (non-passing TDs), ptd (TD passes), py, ry, cy (pass, rush, receiving yards), int (thrown), odd: [group names of return TDs] }
  function tpFootTags(F) {
    var t = [], a = function (txt, c) { t.push({ t: txt, c: c || "" }); };
    if (F.odd.indexOf("interceptions") !== -1 && F.td) a("🧲 Pick six", "hot");
    else if (F.odd.some(function (k) { return /kick|punt/.test(k); }) && F.td) a("⚡ Return TD", "hot");
    else if (F.td) a("🏈 " + (F.td > 1 ? F.td + " TD" : "TD"), "hot");
    if (F.ptd >= 3) a("🔥 " + F.ptd + " TD passes", "hot"); else if (F.ptd) a("🎯 " + (F.ptd > 1 ? F.ptd + " TD passes" : "TD pass"), "good");
    if (F.py >= 300) a("🚀 300-yd passer", "good");
    if (F.ry >= 100) a("💨 100-yd rusher", "good");
    if (F.cy >= 100) a("🙌 100-yd receiver", "good");
    if (F.int >= 2) a("😬 " + F.int + " picks", "bad");
    return t;
  }
  // tpTags(sport, v, over): sport "bball" | "hockey" | "baseball" | "soccer"; v = { label: value } keyed by ESPN's box score labels
  // (PTS, REB, AST, STL, BLK, FG "7-9", 3PT "3-5", G, A, SV, GA, SA, IP, ER, K, H, HR, RBI, SOG, RC); over = the game is final.
  // Returns [{ t: "🎯 3 threes", c: "hot" | "good" | "bad" }], c being the fd-tag pill's style. Box Office uses it too. Football: tpFootTags.
  function tpTags(sport, v, over) {
    v = v || {};
    var t = [], a = function (txt, c) { t.push({ t: txt, c: c || "" }); }, has = function (k) { return v[k] != null && v[k] !== "" && v[k] !== "–"; };
    var n = function (k) { var x = parseFloat(String(v[k] == null ? "" : v[k]).replace("+", "")); return isNaN(x) ? 0 : x; };
    var made = function (k) { var m = /^(\d+)-(\d+)$/.exec(String(v[k] || "")); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
    if (sport === "bball") {
      var tens = ["PTS", "REB", "AST", "STL", "BLK"].filter(function (k) { return n(k) >= 10; }).length, fg = made("FG"), tp = made("3PT");
      if (tens >= 3) a("👑 Triple-double", "hot"); else if (tens === 2) a("✌️ Double-double", "hot");
      if (n("PTS") >= 30) a("🪣 " + n("PTS") + "-piece", "hot");
      if (fg[1] >= 8 && fg[0] / fg[1] >= 0.6) a("🔥 Hot hand", "hot");
      if (tp[0] >= 3) a("🎯 " + tp[0] + " threes", "good");
      if (n("STL") + n("BLK") >= 5) a("🔒 Lockdown", "good");   // DJ (Nov 17, 2026): five steals and blocks, not three
      if (n("AST") >= 8 && tens < 2) a("🪄 " + n("AST") + " assists", "good");
    } else if (sport === "hockey") {
      if (has("SV")) {
        var ga = has("GA") ? n("GA") : has("SA") ? n("SA") - n("SV") : -1;
        if (ga === 0 && n("SV") > 0) a(over ? "🔒 Shutout" : "🔒 Perfect so far", "hot");
        if (n("SV") >= 30) a("🧱 " + n("SV") + " saves", "good");
      } else {
        if (n("G") >= 3) a("🎩 Hat trick", "hot"); else if (n("G") === 2) a("🚨 Two goals", "hot"); else if (n("G") === 1) a("🚨 Goal", "hot");
        if (n("A") >= 2) a("🍎 " + n("A") + " assists", "good");
      }
    } else if (sport === "baseball") {
      if (has("IP")) { if (n("K") >= 8) a("⚡ " + n("K") + " strikeouts", "hot"); if (n("IP") >= 6 && has("ER") && n("ER") === 0) a("🔒 Scoreless " + v.IP, "good"); }
      else {
        if (n("HR") >= 2) a("💣 " + n("HR") + " homers", "hot"); else if (n("HR") === 1) a("💣 Homer", "hot");
        if (n("H") >= 3) a("🔥 " + n("H") + " hits", "good");
        if (n("RBI") >= 3) a("🏃 " + n("RBI") + " RBI", "good");
      }
    } else if (sport === "soccer") {
      if (n("G") >= 3) a("🎩 Hat trick", "hot"); else if (n("G") === 2) a("⚽ Brace", "hot"); else if (n("G") === 1) a("⚽ Goal", "hot");
      if (n("A") >= 1) a("🅰️ " + (n("A") > 1 ? n("A") + " assists" : "Assist"), "good");
      if (n("SOG") >= 3) a("🎯 " + n("SOG") + " on target", "good");
      if (n("RC")) a("🟥 Sent off", "bad");
    }
    return t;
  }
  // ---- Top performers, in the live feed's look (DJ, 3.74.0: "bring this to life more") ----
  // each player is a small card: the team's color down the left edge, their jersey with the number (football and
  // basketball use the feed's own jerseys), the name, a position chip and team, the full stat line always on its own
  // line under the name (so every row reads the same), and the standout number big on the right in the team's color
  function tpJerseys(g) {
    var cur = bx.live[g.id], sum = cur && cur.sum, out = {}; if (!sum) return out;
    ((sum.boxscore || {}).players || []).forEach(function (t) { (t.statistics || []).forEach(function (gr) { (gr.athletes || []).forEach(function (r) { var a = r.athlete || {}; if (a.id && a.jersey) out[String(a.id)] = String(a.jersey); if (a.id && (a.position || {}).abbreviation) out["p" + a.id] = a.position.abbreviation; }); }); });
    ((sum.rosters || [])).forEach(function (t) { (t.roster || []).forEach(function (p) { var a = p.athlete || {}; if (a.id && (p.jersey || a.jersey)) out[String(a.id)] = String(p.jersey || a.jersey); }); });
    return out;
  }
  function tpSide(g, ab) { ab = String(ab || "").toUpperCase(); return ["away", "home"].filter(function (sd) { return String(abbr(g, sd) || "").toUpperCase() === ab || String(g[sd + "Abbr"] || "").toUpperCase() === ab; })[0] || ""; }
  function tpRow(g, sport, w, jers) {
    var sd = tpSide(g, w.team), r = el("div", "tp"), jer = (w.id && jers[w.id]) || "";
    if (sd) { var tc = ""; try { tc = hlInk(pairColors(g)[sd]); } catch (e) {} if (tc) r.style.setProperty("--tp-team", tc); }
    var P = { jer: jer };
    var jj = null; try { jj = sd ? (sport === "football" ? fdJersey(g, sd, P) : sport === "bball" ? hpJersey(g, sd, P) : null) : null; } catch (e) {}
    if (!jj) { jj = el("span", "tp-num", jer || "•"); var bc = sd ? badgeColor(g, sd) : ""; if (bc) { jj.style.background = bc; jj.style.color = hlContrast(bc, "#111111") >= hlContrast(bc, "#ffffff") ? "#111" : "#fff"; } }
    r.appendChild(jj);
    var m = el("div", "tp-m"), top = el("div", "tp-top");
    var nm = String(w.n || ""), parts = nm.split(" "); top.appendChild(el("b", "tp-n", parts.length > 1 ? parts[0].charAt(0) + ". " + parts.slice(1).join(" ") : nm));
    var pos = w.p || (w.id && jers["p" + w.id]) || ""; if (pos) top.appendChild(el("em", "fd-pos", pos));
    top.appendChild(el("span", "tp-t", w.team));
    var ln = el("div", "tp-l");
    ln.appendChild(document.createTextNode(w.line));
    m.appendChild(top); m.appendChild(ln); r.appendChild(m);
    // the right side: what made the night (3.75.0, DJ). Nothing qualifies, nothing shows.
    var tg = el("div", "tp-tags"); (w.tags || []).slice(0, 3).forEach(function (x) { tg.appendChild(el("span", "fd-tag" + (x.c ? " " + x.c : ""), x.t)); }); r.appendChild(tg);
    plrTap(jj, { id: w.id, lg: g.league, name: w.n });   // 3.112.2 (DJ): only the player's picture (here his jersey) opens his page
    return r;
  }
  // part: "recap" (after the final: the recap and top performers), "pre" (the pregame preview only), or nothing (all of it)
  function previewSections(g, pv, body, part, noCl) {
    if (part === "recap") {
      var rc0 = pv && recapOf(pv);
      if (!rc0 && noCl) return;  // the matchup page has Claude's button at the top
      if (!rc0) { var np0 = gvCard(null); var c0 = gameClaudeCtl(g); if (c0) np0.appendChild(c0); body.appendChild(np0); return; }
    } else if (!pv || !(pv.summary || (part !== "pre" && pv.recap && pv.recap.text))) {
      var sk = status(g).kind; if (part !== "pre" && sk !== "live" && sk !== "over") { var pd0 = pdBlock(g, pv); if (pd0) body.appendChild(pd0); var fh0 = pdHealth(g, pv); if (fh0) body.appendChild(fh0); }   // 3.187.0: the data-only version before anyone writes one
      var np = gvCard(null); np.appendChild(el("p", "pv-none", part === "pre" ? "No pregame preview was written for this game." : g.rg ? "No preview yet. Previews are written on game day." : "No preview yet. Slate's button at the top writes one.")); body.appendChild(np); return; }
    // the betting line sits at the top of the matchup page, so it isn't repeated here
    var o = {};
    if (o.spread || o.total || (o.ml && o.ml.away != null)) {
      var od = el("div", "pv-odds gv-odds");
      if (o.spread) od.appendChild(el("span", null, o.spread));
      if (o.total) od.appendChild(el("span", null, "O/U " + o.total));
      if (o.ml && o.ml.away != null && o.ml.home != null) od.appendChild(el("span", null, mlText(g, o)));
      if (o.provider) od.appendChild(el("i", null, o.provider));
      body.appendChild(od);
    }
    var rc = part === "pre" ? null : recapOf(pv), rcOpen = rc && recapShown(g);
    if (rc) {
      var rq = gvCard(rc.quick ? "Box score recap" : "Recap", "gv-recap");
      if (rcOpen) { rq.appendChild(readNode(rc.text, rc.bullets, "gv-sum", rc.quick)); if (!rc.quick) { var rs = gameStamp(g, pvAt(pv, rc), true, true); if (rs) rq.appendChild(rs); } }
      else rq.appendChild(recapGate(g));
      body.appendChild(rq);
    } else if (pv.summary) {
      var qh = BX_SPORT[g.league] === "soccer" && pv.deep && (pv.deep.parts || []).length && pv.deep.question;   // 3.309.0: the big question heads the quick read
      var socQ = BX_SPORT[g.league] === "soccer", q = socQ ? el("div") : gvCard("The quick read"); if (qh) q.appendChild(el("b", "ps-q", qh)); q.appendChild(readNode(pv.summary, pv.bullets, "gv-sum"));
      var qs = gameStamp(g, pvAt(pv), false, true); if (qs) q.appendChild(qs);
      body.appendChild(socQ ? pvShow("The quick read", q) : q);
    }
    if (part === "recap") {
      var st0 = [];
      if (st0.length) { var wc0 = gvCard("Top performers", "gv-watch"); st0.forEach(function (w) { var r = el("div", "pw"); r.appendChild(el("span", "pw-n", w.name)); if (w.team) r.appendChild(el("span", "pw-t", w.team)); if (w.line) r.appendChild(el("span", "pw-l", w.line)); wc0.appendChild(r); }); body.appendChild(wc0); }
      return;
    }
    // 3.187.0: a preview written in parts gets the long preview layout (141-preview-deep.js); before the game it's open,
    // after it (a recap exists) it folds under "Before the game" like the old paragraphs
    var pdFull = !!(pv.deep && pv.deep.parts && pv.deep.parts.length), pdB = rc && !pdFull ? null : pdBlock(g, pv), pdOpen = !rc;
    if (pdB && rc) { try { pdOpen = localStorage.getItem("slate-longread") === "1"; } catch (e) {} }
    if (pdB) {
      if (rc) {
        var pdc = gvCard(null), pdt = el("button", "gv-tg" + (pdOpen ? "" : " shut")); pdt.type = "button"; pdt.setAttribute("aria-expanded", pdOpen ? "true" : "false");
        pdt.appendChild(el("span", "gv-h", "Before the game")); pdt.appendChild(el("em", null, pdOpen ? "Hide" : "The preview")); pdt.appendChild(icon("more"));
        pdt.addEventListener("click", function () { try { localStorage.setItem("slate-longread", pdOpen ? "0" : "1"); } catch (e) {} keepScroll(render); });
        pdc.appendChild(pdt); body.appendChild(pdc);
      }
      if (pdOpen) body.appendChild(pdB);
    }
    var long = pdFull ? [] : Array.isArray(pv.long) ? pv.long.filter(Boolean) : [];
    var dd = gvCard(null), ddOpen = false; try { ddOpen = localStorage.getItem("slate-longread") === "1"; } catch (e) {}
    if (long.length) {
      var dt = el("button", "gv-tg" + (ddOpen ? "" : " shut")); dt.type = "button"; dt.setAttribute("aria-expanded", ddOpen ? "true" : "false");
      dt.appendChild(el("span", "gv-h", rc ? "Before the game" : "The deep dive")); dt.appendChild(el("em", null, ddOpen ? "Hide" : long.length + " paragraphs")); dt.appendChild(icon("more"));
      dt.addEventListener("click", function () { try { localStorage.setItem("slate-longread", ddOpen ? "0" : "1"); } catch (e) {} keepScroll(render); });
      dd.appendChild(dt);
      if (ddOpen) long.forEach(function (para) { dd.appendChild(el("p", "gv-p", para)); });
    } else { dd.appendChild(el("h3", "gv-h", "The deep dive")); if (!rc) dd.appendChild(el("p", "pv-none", "Regenerate the preview to add the longer read.")); }
    if (!pdFull && (long.length || !rc)) body.appendChild(dd);
    var stars = rcOpen && Array.isArray(rc.stars) ? boStars(g) || rc.stars.filter(function (w) { return w && w.name; }) : [];
    var wl = stars.length || !(pdFull && pdB) ? pwList(g, pv, stars) : [];   // 3.189.0: Players to watch lives inside the new preview
    if (wl.length) {
      var wc = gvCard(stars.length ? "Top performers" : "Players to watch", "gv-watch");
      wl.forEach(function (w) { wc.appendChild(pwRow(g, w, stars.length > 0)); });
      body.appendChild(wc);
    }
    var fhB = pdHealth(g, pv);   // Dec 11: both teams' ESPN injury reports, record, streak and rest (141-preview-deep.js)
    if (fhB) body.appendChild(fhB);
    else if (BX_SPORT[g.league] !== "soccer" && ((pv.last5 && (pv.last5.away || pv.last5.home) && !(pdB && pdOpen)) || pv.series || pv.injuries)) {
      var fc = gvCard("Form and health");
      if (pv.last5 && !(pdB && pdOpen)) sideOrder(g).forEach(function (sd) {
        if (!pv.last5[sd]) return;
        var r = el("div", "gv-form"); r.appendChild(el("b", null, short(g, sd))); r.appendChild(el("span", "gv-dim", "Last 5")); r.appendChild(formDots(pv.last5[sd])); fc.appendChild(r);
      });
      if (pv.series) fc.appendChild(el("p", "gv-line", pv.series));
      if (pv.injuries) { var ij = el("p", "gv-line"); ij.appendChild(el("b", null, "Injuries ")); ij.appendChild(document.createTextNode(pv.injuries)); fc.appendChild(ij); }
      body.appendChild(fc);
    }
    var hl = Array.isArray(pv.headlines) ? pv.headlines.filter(function (h) { return h && h.title && /^https:\/\/(www\.)?(nytimes\.com\/athletic|theathletic\.com)/.test(h.url || ""); }) : [];
    if (hl.length) body.appendChild(linkList("Headlines", hl));
  }
  function linkList(title, items) {
    var c = gvCard(title), ul = el("ul", "pv-hl gv-links");
    items.forEach(function (h) {
      var li = el("li"), a = el("a", null, h.title); a.href = safeUrl(h.url); a.target = "_blank"; a.rel = "noopener";
      li.appendChild(a); if (h.source) li.appendChild(el("span", null, h.source)); ul.appendChild(li);
    });
    c.appendChild(ul); return c;
  }
  function gvStatCss() {
    if (document.getElementById("gv-stat-css")) return;
    var st = document.createElement("style"); st.id = "gv-stat-css";
    st.textContent = ".gv-stat{margin:6px 0 2px}.gv-stat .g-side{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:4px 14px;text-align:left;min-width:0}" +
      ".gv-stat .g-side>*{margin:0}.gv-stat .s-row{display:inline-flex;align-items:center;gap:8px}";
    document.head.appendChild(st);
  }
  // 3.253.7 (app review, change 5): long team and player names on the matchup page are shortened only when they don't fit (fitNames, 110-box-score.js)
  // 4.9.2 (seen in DJ's recording: "CLIPPER / S"): a name never breaks inside a word on the poster. When its longest word is wider
  // than its column, both teams' names get just small enough to fit. Done before the page is shown, so nothing changes size on screen
  function posterFit() {
    var ns = Array.prototype.slice.call(document.querySelectorAll("#game-body .gv-poster .gv-teams > .tm .nm")), k = 1; if (!ns.length) return;
    ns.forEach(function (n) { n.style.overflowWrap = "normal"; });
    ns.forEach(function (n) {
      var b = n.parentNode, w = b.clientWidth; if (!w) return;
      // 4.23.2: the favorite star hangs off the name's right side so the name stays centered. With no room for it there, it was cut
      // off at the card's edge ("BRENTFORD"): then the name and star are centered together, and the name fits in what's left (.fv-in)
      var rk = b.querySelector(".rk"); if (b.querySelector(".fv")) { b.classList.toggle("fv-in", n.offsetWidth + (rk ? rk.offsetWidth + 4 : 0) + 36 > w); if (b.classList.contains("fv-in")) w -= 18; }
      if (n.scrollWidth > w) k = Math.min(k, w / n.scrollWidth);
    });
    k *= parseFloat(getComputedStyle(ns[0]).fontSize) * (k < 1 ? .98 : 1);
    ns.forEach(function (n) { if (k >= 12) n.style.fontSize = k + "px"; else n.style.overflowWrap = ""; });
    // a name on two lines ("NOTTM / FOREST") is as wide as its words, so its star sits right beside them
    ns.forEach(function (n) {
      if (!n.parentNode.classList.contains("fv-in")) return;
      var r = document.createRange(); r.selectNodeContents(n); var w = r.getBoundingClientRect().width; if (w && w < n.offsetWidth - 2) n.style.width = Math.ceil(w) + 1 + "px";
    });
  }
  var renderGameFit = renderGame;
  renderGame = function () {
    var o = renderGameFit.apply(this, arguments);
    try { posterFit(); } catch (e) {}
    boxWatch();
    setTimeout(function () { try { if (state.view !== "game") return; var g = games().filter(function (x) { return x.id === state.gameId; })[0] || rgGame(state.gameId); fitNames($("game-body"), g); } catch (e) {} boxLand(); }, 60);
    return o;
  };
  // ---- the Box score button on a finished card (3.299.0): the matchup page, already at its box score ----
  // Kept in sessionStorage because on the unfolded Duo the matchup can open in the other pane, which is its own page.
  // The box score loads after the page opens and other cards grow above it, so the page is put back on it at each redraw
  // for a few seconds, or until a finger touches it.
  var BOX_JUMP = "slate-boxjump";
  function openBox(g) {
    state.boxOpen = state.boxOpen || {}; state.boxOpen[g.id] = true;  // tapping it is asking to see the score
    try { sessionStorage.setItem(BOX_JUMP, JSON.stringify({ id: g.id, at: Date.now() })); } catch (e) {}
    openMatchup(g); setTimeout(boxLand, 80);
  }
  // 4.10.2 (DJ, Dec 30: "Opening the box score from the mavericks game does a little glitchy flick"): the page opened at the
  // top, jumped to the box score, and the check that a new page starts at the top (topAgain) threw it back up. That check now
  // leaves a box score alone, and boxWatch puts the page in place before each frame is painted, however its cards grow.
  function boxJump() { try { return JSON.parse(sessionStorage.getItem(BOX_JUMP) || "null"); } catch (e) { return null; } }
  var boxRO = null;
  function boxWatch() {
    var j = boxJump(); if (boxRO || !j || state.gameId !== j.id || Date.now() - j.at > 8000 || !window.ResizeObserver) return;
    boxRO = new ResizeObserver(boxLand); boxRO.observe($("game-body")); Array.prototype.forEach.call(document.querySelectorAll("header.top"), function (h) { boxRO.observe(h); });
    setTimeout(boxLandEnd, 8000);
  }
  function boxLand() {
    var j = boxJump();
    if (!j || state.view !== "game" || state.gameId !== j.id) return;
    if (Date.now() - j.at > 8000) { boxLandEnd(); return; }
    state.boxOpen = state.boxOpen || {};
    if (!boxShown({ id: j.id })) { state.boxOpen[j.id] = true; keepScroll(renderGame); return; }  // the other pane doesn't know yet
    var c = $("gv-boxscore"); if (!c) return;
    var pr = $("pane-r"), inPane = isDuo && pr && pr.scrollHeight > pr.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(pr).overflowY);
    var top = inPane ? pr.getBoundingClientRect().top : 0;  // clear of the header, which stays at the top of the screen (one of the two is empty)
    Array.prototype.forEach.call(document.querySelectorAll("header.top"), function (h) { var r = h.getBoundingClientRect(); if (r.height && r.top <= 1) top = Math.max(top, r.bottom); });
    top += 16;
    var d = c.getBoundingClientRect().top - top;
    if (Math.abs(d) > 1) { if (inPane) pr.scrollTop += d; else window.scrollBy(0, d); }
  }
  function boxLandEnd() { if (boxRO) { boxRO.disconnect(); boxRO = null; } try { sessionStorage.removeItem(BOX_JUMP); } catch (e) {} }
  ["touchstart", "wheel", "keydown"].forEach(function (t) { window.addEventListener(t, boxLandEnd, { capture: true, passive: true }); });
