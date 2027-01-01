  function visibleGames() {
    var hid = state.hiddenLeagues || [];
    return games().filter(function (g) { return hid.indexOf(g.league) === -1 || hasFav(g); });
  }

  var SPORT = { nba: "bb", wnba: "bb", ncaam: "bb", ncaaw: "bb", nfl: "fb", ncaaf: "fb", nhl: "hk", mlb: "base" };
  var SPORT_PATH = {
    bb: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3v18M6 5.2c2.6 3.2 2.6 10.4 0 13.6M18 5.2c-2.6 3.2-2.6 10.4 0 13.6",
    fb: "M4.6 19.4C3.4 13.2 7.6 5.4 19.4 4.6c1.2 6.2-3 14-14.8 14.8zM8.5 15.5l7-7M10.4 11.6l2 2M12.2 9.8l2 2",
    hk: "M3 9.5c0-1.9 4-3.5 9-3.5s9 1.6 9 3.5-4 3.5-9 3.5-9-1.6-9-3.5zM3 9.5v4c0 1.9 4 3.5 9 3.5s9-1.6 9-3.5v-4",
    base: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM7.5 4.4c2.2 2.4 2.2 12.8 0 15.2M16.5 4.4c-2.2 2.4-2.2 12.8 0 15.2",
    soc: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8.2l3.3 2.4-1.3 3.9h-4l-1.3-3.9zM12 8.2V3.3M15.3 10.6l4.4-1.5M14 14.5l2.8 3.8M10 14.5l-2.8 3.8M8.7 10.6 4.3 9.1"
  };
  function sportIcon(league) {
    var k = SPORT[league] || (LEAGUES[league] ? "soc" : null); if (!k) return null;
    var NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg"), pa = document.createElementNS(NS, "path");
    sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("fill", "none"); sv.setAttribute("stroke", "currentColor"); sv.setAttribute("stroke-width", "1.7"); sv.setAttribute("stroke-linecap", "round"); sv.setAttribute("stroke-linejoin", "round"); sv.setAttribute("aria-hidden", "true");
    pa.setAttribute("d", SPORT_PATH[k]); sv.appendChild(pa); return sv;
  }
  function leagueLine(g, withNote) {
    var ln = el("span", "g-lg"), ic = sportIcon(g.league);
    if (ic) ln.appendChild(ic);
    ln.appendChild(el("span", "lgn", g.custom ? "Added by you" : info(g).name));
    if (withNote && g.note) ln.appendChild(el("span", "nt", g.note));
    return ln;
  }

  // ---------- the game strip (one design for Slate and All games) ----------
  function starIcon(on) { var s = icon(on ? "star" : "star-o"); return s; }
  function teamLine(g, s) {
    var sc = state.showScores ? scoreOf(g) : null;
    var mine = sc ? Number(s === "away" ? sc.a : sc.h) : 0, other = sc ? Number(s === "away" ? sc.h : sc.a) : 0;
    var row = el("span", "tm" + (sc && sc.state === "post" && mine < other ? " lose" : "") + (isFav(g[s], g.league) ? " fav" : ""));
    row.appendChild(badgeFor(abbr(g, s), g[s], g[s + "Color"], g[s + "Alt"]));
    var w = el("span", "nmw");
    if (g[s + "Rank"]) w.appendChild(el("span", "rk", String(g[s + "Rank"])));
    w.appendChild(el("span", "nm", short(g, s)));
    if (isFav(g[s], g.league)) { var f = starIcon(true); f.setAttribute("class", "fv"); f.setAttribute("aria-label", "One of your teams"); w.appendChild(f); }
    // 3.121.11 (DJ): soccer shows the team's place in the table with its record (wins-draws-losses, ESPN's order): "7-0-3 · 3rd"
    var tp = BX_SPORT[g.league] === "soccer" && !g.post && /^\d+(st|nd|rd|th)\b/.test(String(g[s + "Standing"] || "")) ? String(g[s + "Standing"]) : "";
    if (g[s + "Record"] || tp) { var rcx = el("span", "rec", g[s + "Record"] || ""); if (tp) rcx.appendChild(el("span", "tp", (g[s + "Record"] ? " · " : "") + tp)); w.appendChild(rcx); }
    row.appendChild(w);
    var scx = el("span", sc ? "sc" : "", sc ? String(s === "away" ? sc.a : sc.h) : ""); row.appendChild(scx);
    // DJ (Dec 21): a soccer team with a player sent off gets a red card, one for each (ra/rh: liveReds in 040-live.js, reds_of in tick.py).
    // DJ (Dec 30): "smaller and be elsewhere": just left of the score, where football shows who has the ball
    var reds = sc && BX_SPORT[g.league] === "soccer" ? Number(s === "away" ? sc.ra : sc.rh) || 0 : 0;
    if (reds) {
      var rcs = el("span", "redc"); rcs.setAttribute("role", "img"); rcs.setAttribute("aria-label", reds === 1 ? "1 red card" : reds + " red cards");
      for (var ri = 0; ri < reds; ri++) rcs.appendChild(el("i"));
      scx.insertBefore(rcs, scx.firstChild);
    }
    return row;
  }
  function cardBell(g) {
    var b = el("button", "g-bell"); b.type = "button"; b.appendChild(icon("bell"));
    b.setAttribute("aria-label", "Notifications on for this game (live notification or game alerts). Turn them off");
    b.addEventListener("click", function (e) {
      e.stopPropagation(); e.preventDefault();
      if (!state.notifyLoaded) { toast("Loading your notifications…"); return; }
      var undo = undoPer(g); setPer("live", g, false); setPer("alerts", g, false); saveNotify(); render(); laNow(g, false);
      toast("Notifications off for " + pairText(g, function (sd) { return short(g, sd); }), undo);
    });
    return b;
  }
  // one channel per game (DJ, Dec 30, 4.15.0: "Don't show universo as a secondary channel ... Should only show one"): the main
  // English one. A Spanish-language channel shows only when it's all there is. "ok" keeps only channels a card may show.
  function oneTv(tv, ok) {
    var l = (tv || []).filter(Boolean); if (ok) l = l.filter(ok);
    return l.filter(function (n) { return !/deportes|universo|telemundo|^tele$|univision|tudn|unim[aá]s/i.test(n); })[0] || l[0] || "";
  }
  function statusSide(g, mode, noVid) {
    var side = el("span", "g-side"), st = status(g), sc = state.showScores ? scoreOf(g) : null;
    // your slate: the bell sits just left of the time or clock while this game will notify you
    if (mode === "lineup" && !g.custom && (liveCtl(g) || NATIVE && state.isOwner && state.notifySeen) && notifyAny(g)) {
      var bw = el("span", "s-row"); bw.appendChild(cardBell(g)); side.appendChild(bw); side = bw;
    }
    if (st.kind === "live") side.appendChild(el("span", "s-live", sc && sc.detail ? sc.detail : "Live"));
    else if (st.kind === "over" && gOff(g)) side.appendChild(el("span", "s-final", gOff(g)));   // "Postponed", never a 0-0 final (4.75.0)
    else if (st.kind === "over") side.appendChild(el("span", "s-final", st.final ? (sc && sc.detail && /OT|SO|\//.test(sc.detail) ? sc.detail : "Final") : "Likely over"));
    else if (mode === "lineup") {
      if (st.kind === "upcoming" && st.late) side.appendChild(el("span", "s-cd", "Starting soon"));  // past its time, not tipped off yet (3.71.4)
      else if (st.kind === "upcoming") { var u = until(st.ms); side.appendChild(el("span", "s-cd", u.h < 24 && !g.rg ? "in " + (u.h ? u.h + "h " : "") + u.m + "m" : timeText(g.start))); }
      else side.appendChild(el("span", "s-cd", timeText(g.start)));
    } else side.appendChild(el("span", "s-time", st.late ? "Starting soon" : timeText(g.start)));
    if (st.kind === "over" && mode !== "lineup") side.appendChild(el("span", "s-ftime", timeText(g.start)));  // when it was on (the slate's Finished group has its time headers)
    if (side.className === "s-row") side = side.parentNode;
    if (g.moved && st.kind === "upcoming") side.appendChild(el("span", "s-moved", "Was " + timeText(g.moved)));
    if (mode === "lineup" || mode === "games") {
      // only a channel you can tap to watch (DJ, Dec 15: "Don't show Blues App when I can't even click on it", 3.253.1)
      var n = oneTv(g.tv, function (x) { return !!watchOptions(x).length; });
      // 4.15.0 (DJ, Dec 30): once a finished game's full video is found, the play arrow moves to Highlights (vidSide,
      // 144-game-video.js) and the channel turns to plain text. Until then the channel stays a button (DJ, Dec 30)
      var hb = st.kind === "over" ? vidSide(g) : null;
      if (n && hb) side.appendChild(el("span", "net", NET_SHORT[n] || n));
      else if (n) {
        var a = watchLink(n, "net", NET_SHORT[n] || n, g);
        a.addEventListener("click", function (e) { e.stopPropagation(); });
        side.appendChild(a);
      }
      if (hb && !noVid) side.appendChild(hb);
    }
    return side;
  }
  function fmtOdds(n) { n = Number(n); return isNaN(n) ? "" : (n > 0 ? "+" : "") + n; }
  // phone: the full matchup page opens over the slate; Back returns to the same spot
  function openMatchup(g) { state.gameId = g.id; if (!inLineup(g.id)) logAct("open", g); openSub("game"); }
