  // The exact game in ESPN's app, from the Watch sheet. Tried on DJ's phone (4.1.0, Dec 29): the game page opened the right game, the stream
  // link (watchespn://showEvent) didn't, so it's gone. For everyone since 4.2.0. The game's number
  // comes from ESPN's public scoreboard. A wrong game is worse than none: exactly one game that day must have both teams, and not be
  // over; otherwise the button stays "Open ESPN" and opens the app as before.
  function egOn(g, opts) {
    return !!(window.SLATE_SELF && g && !g.custom && g.league !== "intl" && bxBase(g.league) && opts.indexOf(APPS.espn) !== -1 && status(g).kind !== "over");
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
  // A plain web address, on purpose: ESPN's app claims */game/_/gameId/* and soccer/*/gameId/*, so iOS opens the app straight from it. The app
  // address (sportscenter://) made iOS ask "Slate wants to open ESPN" first (DJ, Dec 29: "it had an additional popup"). No app: ESPN's website.
  function egUrl(g, id) {
    var p = bxBase(g.league).split("/");
    return "https://www.espn.com/" + (p[0] === "soccer" ? "soccer/match" : p[1] + "/game") + "/_/gameId/" + id;
  }
  // the sheet's own ESPN button turns into this game's once it's matched: same button, same place, so nothing moves under a thumb
  function egOffer(g, opts, box) {
    if (!egOn(g, opts)) return;
    var a = box.children[opts.indexOf(APPS.espn)]; if (!a) return;
    egFind(g).then(function (id) {
      if (!id) return;
      a.textContent = "Open this game in ESPN"; a.href = egUrl(g, id);
    }).catch(function () {});
  }
