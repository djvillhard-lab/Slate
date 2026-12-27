  // the team a headline is about (Explore's cards, 203-news-front.js)
  function ncTeamOf(a) {
    // 3.218.0 (DJ: "Headline is about united but shows Chelsea"): ESPN tags a live blog or a roundup with every team in it, and the
    // first tag was shown. The team is now the one the headline names (of ESPN's tags first, then any team in the league);
    // then a story with a single tag is that team; then the first tagged team its summary names; otherwise no team.
    var tg = []; (a.teams || []).forEach(function (n) { var t = nwTeam(n, a.lg); if (t && tg.indexOf(t) === -1) tg.push(t); });
    return (tg.length ? nwFindTeam(a.title, a.lg, tg) : null) || nwFindTeam(a.title, a.lg) || (tg.length === 1 ? tg[0] : null) || (tg.length ? nwFindTeam(a.desc || "", a.lg, tg) : null);
  }
