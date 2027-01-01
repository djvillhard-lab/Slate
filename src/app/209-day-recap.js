  // ===== Explore: the day recap (4.26.0) =====
  // DJ, Dec 31, 2026: "Explore page at end of day should write a day recap". The server writes newsdeep/recap-<day> once, for everyone,
  // about 15 minutes after the day's last game ends (worker/dayrecap.js). It leads Home that night; the next morning it sits under Top
  // headlines until noon. Short until opened (DJ, Dec 30: Explore's cards are short and open on a tap). The scores are ESPN's finals and
  // the players Box Office's own best, one a league; Slate writes only the words. With scores hidden it says nothing until it's opened.
  function drcDays() { var h = hourInHome(); return h >= 15 ? [calInHome()] : h < 12 ? [shiftDate(calInHome(), -1)] : []; }
  // still being read for the first time: Home waits for it with the day's page, so it never pushes the page down
  function drcWait() { return drcDays().some(function (d) { var p = "newsdeep/recap-" + d; nwSub(p); return nw.docs[p] === undefined; }); }
  function drcGet() { var d = drcDays()[0], x = d && nw.docs["newsdeep/recap-" + d], h = hourInHome(); if (d) nwSub("newsdeep/recap-" + d); return x && x.title && x.text ? { day: d, doc: x, top: h >= 15 || h < 6 } : null; }
  function drcGame(x) {   // a finished game off any day, for the matchup page (137-past-game.js)
    var ms = Date.parse(x.start), real = rgReal(x.lg, ms, { away: { name: x.away, abbr: x.aa }, home: { name: x.home, abbr: x.ha } }); if (real) return real;
    var g = { id: "rg-" + x.lg + "-" + x.ev, rg: true, rgEv: String(x.ev), league: x.lg, start: x.start, away: x.away, home: x.home, awayAbbr: x.aa, homeAbbr: x.ha, awayShort: dvShort(x.away), homeShort: dvShort(x.home), awayColor: nlHex(x.ac), homeColor: nlHex(x.hc), awayRank: x.ak || 0, homeRank: x.hk || 0, note: rgDay(ms), rgSc: { a: x.as, h: x.hs, state: "post", detail: x.how || "Final" } };
    fixGameColors(g); return g;
  }
  function drcRow(x) {
    var r = el("div", "drc-g"), l = el("div", "drc-l"), sd = [[x.away, x.aa, x.ac, x.as, x.ak, x.hs], [x.home, x.ha, x.hc, x.hs, x.hk, x.as]]; if (dvSoc(x.lg)) sd.reverse();
    var k = el("div", "drc-k"), ot = /OT|SO|pen/i.test(x.how || "") ? String(x.how).replace(/^(Final|FT)[\/ -]*/i, "") : ""; k.appendChild(dvLg(x.lg)); if (ot) k.appendChild(el("em", null, ot)); r.appendChild(k);
    sd.forEach(function (s) { var t = el("span", "drc-t" + (Number(s[3]) < Number(s[5]) ? " lost" : "")); t.appendChild(badgeFor(s[1], s[0], nlHex(s[2]))); if (s[4]) t.appendChild(el("small", "dv-rk", String(s[4]))); t.appendChild(el("b", null, dvShort(s[0]))); if (dvFav(s[0], x.lg)) t.appendChild(dvStar()); t.appendChild(el("strong", null, String(s[3]))); l.appendChild(t); });
    r.appendChild(l); r.appendChild(el("p", null, x.text)); rgTap(r, "Open " + dvShort(x.away) + " at " + dvShort(x.home), function () { dvGoGame(drcGame(x)); }); return r;
  }
  var DRC_HD = { nfl: "nfl", nba: "nba", wnba: "wnba", nhl: "nhl", mlb: "mlb", ncaaf: "college-football", ncaam: "mens-college-basketball", ncaaw: "womens-college-basketball" };
  function drcStar(x) {
    var r = el("div", "td-r"), f = el("span", "td-f"), m = el("div", "td-m"), t = nwTeam(x.team, x.lg);
    if (DRC_HD[x.lg] && /^\d+$/.test(x.id || "")) tdFace(f, DRC_HD[x.lg] + "/players/full/" + x.id, t); else if (t) { f.className += " lg"; f.appendChild(teamBadge(t)); }
    r.appendChild(f); m.appendChild(el("b", null, x.name)); m.appendChild(el("p", null, x.line)); m.appendChild(el("p", "drc-w", [dvLgName(x.lg), dvShort(x.team), x.result + (x.opp ? " vs " + x.opp : "")].join(" · "))); r.appendChild(m); return r;
  }
  function dvRecap(wrap, top) {
    if (top) try { bpCard(wrap); } catch (e) { console.error(e); }   // yesterday's best plays lead the page (294-best-plays.js, DJ's account only until he says yes)
    if (top) try { cuCard(wrap); } catch (e) { console.error(e); }   // Catch Up stories lead the page (293-catch-up.js, Slate Labs)
    var R = drcGet(); if (!R || R.top !== top) return false;
    var d = R.doc, key = "recap-" + R.day, open = !!dv.open[key], hid = !state.showScores && !open, c = dvCard("grp drc"), p = dvPart(c), gs = (d.games || []).filter(function (x) { return x && x.ev && x.text; }), st = (d.stars || []).filter(function (x) { return x && x.name && x.line; });
    p.appendChild(dvHead("all", null, fmtDate(R.day, { weekday: "long", month: "long", day: "numeric" }), "Day recap", "gold"));
    if (hid) p.appendChild(el("p", "dv-tx mu", "The day's games are over. The recap has the scores, and scores are hidden."));
    else { p.appendChild(el("h3", "dv-hl", d.title)); p.appendChild(el("p", "dv-tx", d.text)); }
    if (open && gs.length) { var a = dvPart(c); a.appendChild(el("h4", "drc-h", "How the big ones went")); gs.forEach(function (x) { a.appendChild(drcRow(x)); }); }
    if (open && st.length) { var b = dvPart(c); b.appendChild(el("h4", "drc-h", "Best players of the day")); st.forEach(function (x) { b.appendChild(drcStar(x)); }); }
    var e = open && (gs.length || st.length) ? dvPart(c) : p; if (!hid && d.at) e.appendChild(el("p", "dv-gen", "Generated by Slate " + nlTime(Date.parse(d.at))));
    if (hid || gs.length || st.length) { var bt = el("button", "dv-runm", open ? "Show less" : hid ? "Show the recap" : "Read the full recap"); bt.type = "button"; bt.setAttribute("aria-expanded", open ? "true" : "false"); bt.addEventListener("click", function () { dv.open[key] = !open; keepScroll(renderNews); }); e.appendChild(bt); }
    wrap.appendChild(c); return true;
  }
