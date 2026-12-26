  // ---------- News: Custom news page + automatic headlines (3.131.0, DJ Nov 25, 2026) ----------
  // DJ: "News page should feature 'generate custom news page' at top while also showing popular headlines, breaking
  // news, etc. generated automatically beneath it. Make the choices very brief and just be related to specific leagues
  // or matchups that you want to dive deeper into that day."
  // Press Box is now: 1. the Custom news page card (short chips: today's slate matchups and leagues playing today, then
  // Generate; Claude writes only on that tap), 2. Breaking (ESPN's own news bites, HeadlineNews, last 6 hours),
  // 3. Top headlines (ESPN's feeds in ESPN's order, your teams first, plus The Athletic), 4. Injuries and moves.
  // Nothing below the card asks Claude for anything. The written page opens on its own screen (nw.deep type "c"),
  // so Back and swipes work the way they do for a breakdown; a breakdown opened from it goes back to it.
  var nc = { allG: false, allL: false, more: false };
  var NC_SHOW = 6;
  function ncTeamOf(a) {
    // 3.218.0 (DJ: "Headline is about united but shows Chelsea"): ESPN tags a live blog or a roundup with every team in it, and the
    // first tag was shown. The team is now the one the headline names (of ESPN's tags first, then any team in the league);
    // then a story with a single tag is that team; then the first tagged team its summary names; otherwise no team.
    var tg = []; (a.teams || []).forEach(function (n) { var t = nwTeam(n, a.lg); if (t && tg.indexOf(t) === -1) tg.push(t); });
    return (tg.length ? nwFindTeam(a.title, a.lg, tg) : null) || nwFindTeam(a.title, a.lg) || (tg.length === 1 ? tg[0] : null) || (tg.length ? nwFindTeam(a.desc || "", a.lg, tg) : null);
  }
