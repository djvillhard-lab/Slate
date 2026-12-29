  // 4.1.0 The exact game in ESPN's app (DJ, Dec 29: "If you have a dependable way or want me try one, set it up now"). A trial in the
  // Watch sheet that only the admin account sees until it's proven on a phone; "Open ESPN" stays as it was. Both addresses are the ones ESPN's own
  // public game feed lists for each game: sportscenter://...showGame (the game's page in the ESPN app) and watchespn://showEvent (its stream;
  // from the old WatchESPN app, so it may do nothing). No private schedule or key is used. A wrong game is worse than none: exactly one game that
  // day must have both teams, and not be over, or there's no link.
  function egOn(g, opts) {
    var own = false; try { own = isAdmin() || localStorage.getItem("slate-user") === "tester"; } catch (e) {}
    return !!(own && window.SLATE_SELF && g && !g.custom && g.league !== "intl" && bxBase(g.league) && opts.indexOf(APPS.espn) !== -1 && status(g).kind !== "over");
  }
  function egFind(g) {
    var norm = function (x) { return String(x || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }, t = new Date(g.start).getTime(), away = norm(g.away), home = norm(g.home);
    if (!away || !home || isNaN(t)) return Promise.resolve(null);
    // the evening before too: ESPN lists a game that starts after midnight Eastern there
    return Promise.all([bxDayEvents(g.league, etDate(t)), bxDayEvents(g.league, etDate(t + (etHour(t) < 12 ? -1 : 1) * 86400000))]).then(function (r) {
      var hit = {};
      r[0].concat(r[1]).forEach(function (e) {
        var cp = e.competitions && e.competitions[0]; if (!cp || Math.abs(new Date(e.date).getTime() - t) > 12 * 3600000) return;
        var n = (cp.competitors || []).map(function (k) { return norm((k.team || {}).displayName); });
        if (n.length === 2 && n.indexOf(away) !== -1 && n.indexOf(home) !== -1 && /^\d+$/.test(String(e.id))) hit[e.id] = e;
      });
      var ids = Object.keys(hit); if (ids.length !== 1) return null;   // none, or two that day (a doubleheader)
      var e = hit[ids[0]]; return (((e.status || {}).type) || {}).state === "post" ? null : e.id;
    });
  }
  // [name, web address, app address]: the web address is a game page ESPN's app claims, so iOS can open the app from it too
  function egGame(g, id) {
    var p = bxBase(g.league).split("/"), soc = p[0] === "soccer";
    return ["ESPN", "https://www.espn.com/" + (soc ? "soccer/match" : p[1] + "/game") + "/_/gameId/" + id,
      "sportscenter://x-callback-url/showGame?sportName=" + p[0] + "&leagueAbbrev=" + p[1] + "&gameId=" + id];
  }
  function egOffer(g, opts, box) {
    if (!egOn(g, opts)) return;
    var note = el("div", "eg-note", "Trying out: only you see these"), page = el("a", "outline watchopt", "This game's page in ESPN"), live = status(g).kind === "live" && inApp();
    note.style.cssText = "color:var(--muted);font-size:13px;line-height:18px;margin-top:4px";
    var strm = live ? el("a", "outline watchopt", "This game's stream in ESPN") : null, bs = strm ? [page, strm] : [page];
    var shut = function () { setTimeout(function () { $("sheet-watch").classList.remove("open"); }, 300); };
    box.appendChild(note); bs.forEach(function (b) { b.style.opacity = ".45"; b.setAttribute("aria-disabled", "true"); box.appendChild(b); });   // in place from the start, so nothing moves under a thumb
    var no = function () { note.textContent = "Couldn't match this game on ESPN for sure. Use Open ESPN."; };
    egFind(g).then(function (id) {
      if (!id) return no();
      var o = egGame(g, id);
      page.href = o[1]; page.target = "_blank"; page.rel = "noopener"; appFirst(page, o); page.addEventListener("click", shut);
      if (strm) {
        strm.href = o[1];
        // nothing opened within 1.5 s: say so here, rather than opening something else that looks like it worked
        strm.addEventListener("click", function (e) {
          e.preventDefault(); note.textContent = "Opening the stream…";
          location.href = "watchespn://showEvent?gameId=" + id + "&sourceLang=en";
          setTimeout(function () { note.textContent = document.visibilityState === "hidden" ? "Trying out: only you see these" : "ESPN's app didn't take the stream link."; }, 1500);
        });
      }
      bs.forEach(function (b) { b.style.opacity = ""; b.removeAttribute("aria-disabled"); });
    }).catch(no);
  }
