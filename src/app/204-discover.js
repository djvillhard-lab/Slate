  // ---------- Discover: the feed that will take the News page's place (3.202.0, DJ Dec 1, 2026) ----------
  // DJ: "I have a new idea for the news tab ... a new 'Discover' page instead. I want it to be feed-based (like a social
  // media platform), and scrolling shows you different news, live games, upcoming games, previews, insights,
  // statistics ... The top of the page should include filter options ... It should default to a full explore page."
  // Seven rounds of mockups settled it (docs/pages/discover.md has every decision). For now only DJ sees it: a switch at
  // the top of News (admin only, kept on this phone) swaps News for Discover; News is untouched for everyone else.
  // It draws from what News already has (nlModel in 203-news-front.js: the shared write-up, ESPN's headlines, the live
  // scores) and adds games: picks and a leaderboard kept in one shared document a week (worker/play.js).
  // DJ's rules: vertical scrolling only, nothing cut off; every card says its league and team up top, except the parts
  // of one matchup or story, which sit together under one header; a game card's header is just the league tag; the
  // filters are the app's own (the glass tab row and the accent words under it); favorites wear the app's star; another
  // person's pick shows only once they have made it; headlines and breaking news come first; the rundown on top starts
  // closed and nobody generates it; the day's theme leads the default page and its games are drawn as matchups.
  var dv = { tab: "explore", sub: "all", run: false, brd: "week", mine: {}, busy: {}, ask: {}, shorts: null };
  var DV_PTS = { win: 10, cov: 10, live: 15, night: 50 };
  // 3.203.0 (DJ, after trying it: "make live for everyone, replace the current news page"): Discover is the page for everyone.
  // (3.202.0 kept it behind a switch only DJ saw; the old News page's code in 203-news-front.js is still there, unused.)
  function dvOn() { return true; }
  function dvSet(on) { try { if (on) localStorage.setItem("slate-discover", "1"); else localStorage.removeItem("slate-discover"); } catch (e) {} if (typeof n3Draw === "function") n3Draw(); renderNews(true); window.scrollTo(0, 0); }
  // the switch itself: on News it offers Discover, on Discover it goes back
  function dvSwitch(on) {
    return null;   // no switch since 3.203.0
    var b = el("button", "lo-btn dv-sw"); b.type = "button"; b.appendChild(el("span", null, on ? "Back to the News page" : "Try the new Discover page")); b.appendChild(icon("more"));
    b.addEventListener("click", function () { dvSet(!on); }); return b;
  }
  function dvMe() { var id = "dj"; try { id = localStorage.getItem("slate-user") || "dj"; } catch (e) {} return id; }
  function dvShort(full) {
    if (!dv.shorts) { dv.shorts = {}; (window.TEAM_LIST || []).forEach(function (r) { if (r[5]) dv.shorts[String(r[0]).toLowerCase()] = r[5]; }); }
    return dv.shorts[String(full || "").toLowerCase()] || full || "";
  }
  function dvFav(name, lg) { return isFav(name, lg); }
  function dvStar() { var s = el("span", "dv-star"); s.appendChild(icon("star")); s.setAttribute("aria-label", "One of your teams"); return s; }
  function dvLg(lg) { var t = LEAGUES[lg] ? LEAGUES[lg].tag || LEAGUES[lg].name : String(lg || "").toUpperCase(); return el("span", "dv-lg", t || "ALL"); }
  function dvKind(label, cls) { var k = el("span", "dv-kind" + (cls ? " " + cls : "")); k.appendChild(el("i")); k.appendChild(document.createTextNode(label)); return k; }
  // the one header every card starts with: league, then (unless it is a game card) the team, then what kind of post it is
  function dvHead(lg, t, name, kind, kcls, note) {
    var h = el("div", "dv-h"); h.appendChild(lg === "all" ? el("span", "dv-lg", "ALL") : dvLg(lg));
    if (t) h.appendChild(teamBadge(t));
    var nm = el("span", "dv-hn"); if (name) nm.appendChild(el("b", null, name)); if (t && dvFav(t.name, lg)) nm.appendChild(dvStar()); if (note) nm.appendChild(el("em", null, note)); h.appendChild(nm);
    if (kind) h.appendChild(dvKind(kind, kcls)); return h;
  }
  function dvSec(wrap, title, count, star) { var h = el("div", "dv-sec"), b = el("h3", null, title); if (star) b.appendChild(dvStar()); h.appendChild(b); if (count) h.appendChild(el("span", null, count)); wrap.appendChild(h); }
  function dvCard(cls, c1, c2) { var c = el("div", "dv-card" + (cls ? " " + cls : "")); if (c1) c.style.setProperty("--c1", c1); if (c2) c.style.setProperty("--c2", c2); if (c1 || c2) c.classList.add("tint"); return c; }
  function dvPart(card) { var s = el("div", "dv-part"); card.appendChild(s); return s; }
  function dvBtn(label, ic, main, fn) { var b = el("button", "dv-btn" + (main ? " main" : "")); b.type = "button"; if (ic) b.appendChild(icon(ic)); b.appendChild(el("span", null, label)); b.addEventListener("click", function (e) { e.stopPropagation(); fn(e); }); return b; }
  function dvRow() { return el("div", "dv-row"); }
  function dvClaude(label, text, clock) { text = dvClean(text, clock); if (!text) return el("span"); var c = el("div", "dv-cl"); c.appendChild(el("b", null, label)); c.appendChild(el("p", null, text)); return c; }
  function dvGoGame(g) { if (!g) return; var ow = nlOther(); if (ow && !document.documentElement.classList.contains("pn-fwd")) { ow.SlateApp.paneGo("game:" + g.id); return; } openMatchup(g); }
  function dvStoryTap(a, x) { a.addEventListener("click", function (e) { if (nlOpenStory(x, e)) return; if (!x.url) { e.preventDefault(); nlStoryShow(x); } }); }
  function dvAgo(ms) { var m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? "just now" : m < 60 ? m + "m ago" : m < 1440 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; }

  // ----- checks on what Claude wrote, run again as a card is drawn (3.203.3, DJ: "Review the process for creating these cards
  // and ensure they will be accurate and read correctly"). The server runs the same checks before a write-up is saved
  // (worker/cards.js); these cover write-ups saved before that and anything that slips by. A piece that fails is left out. -----
  var DV_END = /[.!?]["'”’)]?$/, DV_START = /^["'“‘(]?[A-Z0-9$]/, DV_ABBR = /(^|[\s(.])(No|St|vs|Jr|Sr|Dr|Mr|Mrs|Ms|Mt|Ft|Co|Inc|[A-Z])\.$/;
  // a clock time in the words: the card shows the start in the reader's own time zone, so "9 ET" would be wrong for most people
  var DV_CLOCK = /\b\d{1,2}(:\d{2})?\s*(a\.?m\.?|p\.?m\.?)?\s*(ET|EST|EDT|CT|CST|CDT|PT|PST|PDT|Eastern|Central|Pacific)\b|\b\d{1,2}(:\d{2})?\s*(a\.m\.|p\.m\.|AM|PM|am|pm)(?![a-z])|\b\d{1,2} o'clock\b|\b(tip|tips|tipoff|kickoff|kicks off|first pitch|puck drop|on [A-Z][A-Za-z0-9+ ]{1,14})\b[^.]{0,20}\bat \d{1,2}(:\d{2})?(?![\d-])/;
  function dvSents(t) { var out = [], re = /[.!?]["'”’)]?\s+(?=["'“‘(]?[A-Z0-9$])/g, from = 0, m; t = String(t || "").trim(); while ((m = re.exec(t))) { var end = m.index + m[0].length, piece = t.slice(from, end).trim(); if (DV_ABBR.test(piece)) continue; out.push(piece); from = end; } if (from < t.length) out.push(t.slice(from).trim()); return out; }
  // whole sentences only; "" when nothing usable is left. With clock (words on a game card or the day's theme), a sentence
  // that states a clock time is left out too; a deadline in a news story ("expires at 11:59 ET") stays.
  function dvClean(t, clock) { var out = dvSents(t).filter(function (s) { return s && DV_END.test(s) && !(clock && DV_CLOCK.test(s)); }).join(" "); return DV_START.test(out) ? out : ""; }
  // a number card needs a real figure (never a bare place such as "3rd"), a label and a sentence
  function dvOkNum(x) { var v = String(x.value || "").trim(); return /\d/.test(v) && !/^\d+(st|nd|rd|th)$/i.test(v) && String(x.title || "").length >= 8 && !!dvClean(x.text); }

  // ----- the games: picks and points (worker/play.js keeps the shared document) -----
  function dvWeek(ms) { var p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)), d = new Date(p + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
  function dvPath(wk) { return "newsdeep/play-" + (dvMe() === "tester" ? "test-" : "") + wk; }
  function dvDoc(wk) { var p = dvPath(wk || dvWeek(Date.now())); nwSub(p); return nw.docs[p] || null; }
  function dvPicks(doc) { var out = [], pk = (doc && doc.picks) || {}; Object.keys(pk).forEach(function (k) { if (pk[k] && pk[k].ev) out.push(pk[k]); }); return out; }
  // one pick against its final: true right, false wrong, null not decided (not final yet, a tie, a push, or made after the start)
  function dvRight(p, res) {
    var r = res && res[p.ev]; if (!r) return null; var a = Number(r.a), h = Number(r.h); if (isNaN(a) || isNaN(h)) return null;
    if (p.k !== "live" && p.st && Date.parse(p.at) >= Date.parse(p.st)) return null;
    if (p.k === "cov") { var m = p.f === "a" ? a - h : h - a; if (m === p.pts) return null; return (m > p.pts) === (p.s === "y"); }
    if (a === h) return null; return (a > h ? "a" : "h") === p.s;
  }
  function dvDayOf(iso) { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)); } catch (e) { return String(iso).slice(0, 10); } }
  // everyone's week: points, picks right and wrong, picks still open, and any perfect night (five or more winners in a day, all right)
  function dvScore(doc) {
    var by = {}, res = (doc && doc.res) || {};
    dvPicks(doc).forEach(function (p) {
      var u = by[p.u] || (by[p.u] = { u: p.u, n: p.n || p.u, pts: 0, right: 0, wrong: 0, open: 0, days: {}, list: [] }), ok = dvRight(p, res);
      u.list.push({ p: p, ok: ok });
      if (ok === true) { u.pts += DV_PTS[p.k] || 0; u.right++; } else if (ok === false) u.wrong++; else if (!res[p.ev]) u.open++;
      if (p.k === "win") { var d = u.days[dvDayOf(p.st || p.at)] || (u.days[dvDayOf(p.st || p.at)] = { n: 0, ok: 0, done: 0 }); d.n++; if (ok !== null || res[p.ev]) d.done++; if (ok === true) d.ok++; }
    });
    Object.keys(by).forEach(function (k) { var u = by[k]; u.nights = 0; Object.keys(u.days).forEach(function (d) { var x = u.days[d]; if (x.n >= 5 && x.done === x.n && x.ok === x.n) { u.nights++; u.pts += DV_PTS.night; } }); });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.pts - a.pts || b.right - a.right || String(a.n).localeCompare(String(b.n)); });
  }
  function dvMine(ev, kind) { var k = dvMe() + "|" + ev + "|" + kind, doc = dvDoc(), sv = doc && doc.picks && doc.picks[k]; return dv.mine[k] !== undefined ? dv.mine[k] : sv ? sv.s : ""; }
  function dvPost(body, done) {
    body.pass = slatePass();
    fetch("/api/play", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return [r.status, j]; }, function () { return [r.status, {}]; }); })
      .then(function (x) { done(x[0] < 300 && x[1] && x[1].ok ? null : (x[1] && x[1].error) || "Couldn't save that pick. Try again.", x[1]); }, function () { done("Couldn't reach Slate's server. Try again."); });
  }
  function dvPick(o, kind, side, extra) {
    if (!slatePass()) { toast("Log in to play the games"); return; }
    var k = dvMe() + "|" + o.ev + "|" + kind, was = dv.mine[k]; if (dv.busy[k]) return;
    dv.busy[k] = 1; dv.mine[k] = side; keepScroll(renderNews);
    var body = { action: "pick", ev: o.ev, lg: o.lg, kind: kind, side: side }; if (extra) { body.f = extra.f; body.pts = extra.pts; }
    dvPost(body, function (err) { delete dv.busy[k]; if (err) { if (was === undefined) delete dv.mine[k]; else dv.mine[k] = was; toast(err); } keepScroll(renderNews); });
  }
  // a finished game that people picked and nobody has asked the server to mark yet: ask once (the score is read from ESPN there)
  function dvSettle(doc, wk) {
    if (!doc || !slatePass()) return; var res = doc.res || {}, n = 0;
    dvPicks(doc).forEach(function (p) {
      if (res[p.ev] || n >= 3) return; var st = Date.parse(p.st) || 0, sb = nl.sb[p.ev], over = sb ? sb.state === "post" : st && Date.now() > st + 2 * 3600000;
      if (!over || (dv.ask[p.ev] && Date.now() - dv.ask[p.ev] < 5 * 60000)) return; dv.ask[p.ev] = Date.now(); n++;
      dvPost({ action: "settle", ev: p.ev, lg: p.lg, wk: wk }, function () {});
    });
  }
  // what other people picked on this game, only the ones who have picked
  function dvFriends(o, kind, names) {
    var doc = dvDoc(), me = dvMe(), box = el("div", "dv-fr"), n = 0;
    var mine = dvMine(o.ev, kind); if (mine) { n++; var m = el("p"); m.appendChild(el("i", "me", "You")); m.appendChild(document.createTextNode("You picked " + names[mine])); box.appendChild(m); }
    dvPicks(doc).forEach(function (p) { if (p.ev !== String(o.ev) || p.k !== kind || p.u === me || !names[p.s]) return; n++; var r = el("p"); r.appendChild(el("i", null, String(p.n || p.u).slice(0, 2))); r.appendChild(document.createTextNode((p.n || p.u) + " picked " + names[p.s])); box.appendChild(r); });
    return n ? box : null;
  }
  function dvPlay(part, title, pts, o, kind, opts, locked, extra) {
    var h = el("div", "dv-ph"); h.appendChild(el("span", "dv-play", "PLAY")); h.appendChild(el("b", null, title)); h.appendChild(el("span", "dv-pts", "+" + pts)); part.appendChild(h);
    var mine = dvMine(o.ev, kind), row = el("div", "dv-opts"), names = {};
    opts.forEach(function (op) {
      names[op[0]] = op[1]; var b = el("button", "dv-opt" + (mine === op[0] ? " on" : "")); b.type = "button"; if (op[3]) b.style.setProperty("--c", op[3]);
      if (op[2]) b.appendChild(op[2]); b.appendChild(el("span", null, op[1])); b.setAttribute("aria-pressed", mine === op[0] ? "true" : "false");
      if (locked) b.disabled = true; else b.addEventListener("click", function (e) { e.stopPropagation(); if (mine !== op[0]) dvPick(o, kind, op[0], extra); });
      row.appendChild(b);
    });
    part.appendChild(row); if (locked && !mine) part.appendChild(el("p", "dv-note", "Picks closed when the game started."));
    var fr = dvFriends(o, kind, names); if (fr) part.appendChild(fr);
  }

  // ----- a matchup, drawn the same everywhere: two stacked teams, and on the right the time, channel and line, or the score -----
  function dvSb(o) { if (o.ev && o.lg && (ESPN_URLS[o.lg] || []).length && o.ms && Date.now() > o.ms - 36 * 3600000 && Date.now() < o.ms + 30 * 3600000) { nl.sbWant[o.lg + "|" + nlSbDay(o.ms, 0)] = 1; } return nl.sb[o.ev] || null; }
  // 3.203.0 (DJ: "I want the team ranking to be small and in front of the team name"): the rank is a small number, not "No. 11"
  function dvMatch(o) {
    var sb = dvSb(o), g = o.game, live = sb ? sb.state === "in" : g ? status(g).kind === "live" : false, fin = sb ? sb.state === "post" : (o.as != null && o.as !== ""), sc = sb && sb.a !== "" ? sb : fin ? { a: o.as, h: o.hs, detail: "Final" } : null;
    var m = el("div", "dv-m" + (live ? " live" : fin ? " fin" : "")), left = el("div", "dv-mt");
    ["away", "home"].forEach(function (sd) {
      var a = sd === "away", r = el("div", "dv-tr"), rk = Number(a ? o.ak : o.hk) || 0, nm = el("span", "dv-tn"), full = a ? o.away : o.home;
      r.appendChild(badgeFor(a ? o.aa : o.ha, full, nlHex(a ? o.ac : o.hc)));
      var b = el("b"); if (rk) b.appendChild(el("i", "dv-rk", String(rk))); b.appendChild(document.createTextNode(dvShort(full))); if (dvFav(full, o.lg)) b.appendChild(dvStar()); nm.appendChild(b);
      var rec = a ? o.ar : o.hr; if (rec) nm.appendChild(el("em", null, rec)); r.appendChild(nm);
      if (sc && (live || fin)) r.appendChild(el("strong", null, String(a ? sc.a : sc.h)));
      left.appendChild(r);
    });
    m.appendChild(left);
    if (live || fin) { var stt = el("div", "dv-st"); stt.appendChild(el("b", live ? "live" : null, live ? (sc && sc.detail) || "Live" : (sc && /^final/i.test(sc.detail || "") ? sc.detail : "Final"))); var tv0 = (o.tv || [])[0]; if (live && tv0) stt.appendChild(el("span", null, tv0)); m.appendChild(stt); }
    else {
      var rt = el("div", "dv-mr"), st = new Date(o.ms), same = st.toDateString() === new Date().toDateString(); rt.appendChild(el("b", null, nlTime(o.ms)));
      if (!same) rt.appendChild(el("em", null, st.toLocaleDateString("en-US", { weekday: "short" }))); var tv = (o.tv || [])[0]; if (tv) rt.appendChild(el("span", "dv-tv", tv)); if (sb && sb.line) rt.appendChild(el("em", null, sb.line)); m.appendChild(rt);
    }
    return m;
  }
  function dvState(o) { var sb = nl.sb[o.ev], g = o.game; if (sb ? sb.state === "post" : (o.as != null && o.as !== "")) return "fin"; if (sb ? sb.state === "in" : g ? status(g).kind === "live" : false) return "live"; return o.ms && Date.now() >= o.ms ? "late" : "pre"; }
  // one game with everything about it under one header: the matchup, Claude's read, and its games to play
  function dvGame(o, kind, kcls, note, text, label) {
    var st = dvState(o), c = dvCard("grp" + (st === "live" ? " lv" : ""), nlHex(o.ac), nlHex(o.hc)), p = dvPart(c);
    p.appendChild(dvHead(o.lg, null, "", st === "live" ? "Live" : st === "fin" ? "Final" : kind, st === "live" ? "red" : st === "fin" ? "dim" : kcls, note || o.note || ""));
    var m = dvMatch(o); p.appendChild(m); if (o.game) { m.classList.add("tap"); m.addEventListener("click", function () { dvGoGame(o.game); }); }
    if (text) p.appendChild(dvClaude(label || "Why watch", text, true));
    var an = dvShort(o.away), hn = dvShort(o.home), bg = function (a) { return badgeFor(a ? o.aa : o.ha, a ? o.away : o.home, nlHex(a ? o.ac : o.hc)); };
    if (st === "pre" || st === "late" || dvMine(o.ev, "win")) { if (st !== "live" || dvMine(o.ev, "win")) dvPlay(dvPart(c), "Who wins?", DV_PTS.win, o, "win", [["a", an, bg(true), nlHex(o.ac)], ["h", hn, bg(false), nlHex(o.hc)]], st !== "pre"); }
    var sb = nl.sb[o.ev];
    if (sb && sb.fav && sb.pts && (st === "pre" || dvMine(o.ev, "cov"))) { var fn = sb.fav === "a" ? an : hn; dvPlay(dvPart(c), fn + " -" + sb.pts + ": cover the line?", DV_PTS.cov, o, "cov", [["y", "Yes, by more than " + sb.pts, null, nlHex(sb.fav === "a" ? o.ac : o.hc)], ["n", "No", null, nlHex(sb.fav === "a" ? o.hc : o.ac)]], st !== "pre", { f: sb.fav, pts: sb.pts }); }
    if (st === "live") { var d = sb ? Math.abs(Number(sb.a) - Number(sb.h)) : 99; if (sb && o.ev && d > 0 && d <= dvClose(o.lg)) dvPlay(dvPart(c), "Call it: who wins from here?", DV_PTS.live, o, "live", [["a", an, bg(true), nlHex(o.ac)], ["h", hn, bg(false), nlHex(o.hc)]], !!dvMine(o.ev, "live")); }
    var g = o.game, acts = dvRow(); if (st === "live" && g && typeof openFeed === "function" && LEAGUES[g.league] && /^(nfl|ncaaf|nba|wnba|ncaam|ncaaw|nhl|mlb|epl)$/.test(g.league)) acts.appendChild(dvBtn("Live feed", "more", true, function () { openFeed(g); }));
    if (g) acts.appendChild(dvBtn(st === "fin" ? "Box score" : st === "live" ? "Game page" : "Preview", "more", false, function () { dvGoGame(g); }));
    if (acts.childNodes.length) dvPart(c).appendChild(acts);
    return c;
  }
  // a live call is offered only while the game is close, so nobody collects points on a blowout (the server checks the same)
  function dvClose(lg) { return /^(nfl|ncaaf)$/.test(lg) ? 8 : /^(nba|wnba|ncaam|ncaaw)$/.test(lg) ? 10 : 1; }
  // an app game (the live list) in the shape the cards above draw
  function dvFromGame(g) {
    var sc = scoreOf(g) || {}, ms = Date.parse(g.start) || 0, ev = nl.sbBy[g.league + "|" + nlNorm(g.away) + "|" + nlNorm(g.home)] || "";
    if (!ev && (ESPN_URLS[g.league] || []).length && ms) nl.sbWant[g.league + "|" + nlSbDay(ms, 0)] = 1;   // ESPN's number for it comes with the scoreboard
    return { ev: String(ev), lg: g.league, away: g.away, home: g.home, aa: abbr(g, "away"), ha: abbr(g, "home"), ac: g.awayColor, hc: g.homeColor, ak: g.awayRank, hk: g.homeRank, ar: g.awayRecord, hr: g.homeRecord,
      tv: g.tv || [], ms: Date.parse(g.start) || 0, start: g.start, game: g, as: sc.state ? String(sc.a) : "", hs: sc.state ? String(sc.h) : "", liveSc: sc.state === "in" ? sc : null };
  }

  // ----- the rundown: the biggest stories lately and today, written with each pass of the News write-up, closed until tapped -----
  function dvRundown(wrap, M) {
    var doc = M.doc || {}, rd = doc.rundown, line, now = [], today = [];
    if (rd && rd.line) { line = rd.line; now = rd.now || []; today = rd.today || []; }
    else if (M.has) {   // a write-up from before 3.202.0 has no rundown of its own: the lead and the breakdowns stand in until the next pass
      var top = [M.lead].concat(M.stories).filter(function (x) { return x && !x.free; });
      line = top.slice(0, 3).map(function (x) { return x.title; }).join(". ") + (top.length ? "." : "");
      now = top.slice(0, 4).map(function (x) { return { lg: x.lg, team: x.team, head: x.title, text: x.text }; });
      today = M.previews.slice(0, 3).map(function (x) { return { lg: x.lg, team: "", head: x.title || (dvShort(x.away) + " at " + dvShort(x.home)), text: x.text }; });
    }
    line = dvClean(line); var okIt = function (x) { x = { lg: x.lg, team: x.team, head: x.head, text: dvClean(x.text) }; return x.head && x.text ? x : null; }; now = now.map(okIt).filter(Boolean); today = today.map(okIt).filter(Boolean);
    if (!line) return;
    var c = el("div", "dv-run" + (dv.run ? " open" : "")), h = el("button", "dv-runh"); h.type = "button"; h.setAttribute("aria-expanded", dv.run ? "true" : "false");
    h.appendChild(el("i")); h.appendChild(el("b", null, "The rundown")); if (doc.at) h.appendChild(el("span", null, "Updated " + nlTime(Date.parse(doc.at)))); var ch = icon("more"); h.appendChild(ch);
    h.addEventListener("click", function () { dv.run = !dv.run; keepScroll(renderNews); }); c.appendChild(h);
    if (!dv.run) { c.appendChild(el("p", "dv-runl", line)); var n = now.length + today.length; if (n) { var mo = el("button", "dv-runm", n + (n === 1 ? " story" : " stories") + ". Tap to read the full rundown."); mo.type = "button"; mo.addEventListener("click", function () { dv.run = true; keepScroll(renderNews); }); c.appendChild(mo); } }
    else {
      var part = function (title, list) {
        if (!list.length) return; c.appendChild(el("h4", null, title));
        list.forEach(function (x) { var it = el("div", "dv-runi"), hd = el("div", "dv-h"), t = x.team ? nwTeam(x.team, x.lg) : null; hd.appendChild(dvLg(x.lg)); if (t) hd.appendChild(teamBadge(t)); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, x.head)); hd.appendChild(nm); it.appendChild(hd); it.appendChild(el("p", null, x.text)); c.appendChild(it); });
      };
      part("The biggest stories right now", now); part("Today", today);
      if (doc.at) c.appendChild(el("p", "dv-gen", "Generated by Claude " + nlTime(Date.parse(doc.at)) + ". It rewrites itself through the day."));
    }
    wrap.appendChild(c);
  }
  // ----- the day's theme: the title over its photo, Claude's paragraph, and the day's games as matchups -----
  function dvTheme(wrap, M) {
    var F = M.page && M.page.feature; if (!F) return {};
    var c = dvCard("grp theme"), hero = el("div", "dv-th"), fp = nlFeaturePic(F, M), fi = fp ? nwImg(nwPic(fp.img, 800), "dv-thp") : null; if (fi) { hero.classList.add("ph"); hero.appendChild(fi); }
    var tx = el("div", "dv-tht"); tx.appendChild(el("span", null, fmtDate((typeof nwx !== "undefined" && nwx.past) || todayInHome(), { weekday: "long", month: "long", day: "numeric" }))); tx.appendChild(el("h2", null, (F.emoji ? F.emoji + " " : "") + F.title)); hero.appendChild(tx); c.appendChild(hero);
    var ftx = dvClean(F.text, true); if (ftx) { var p = dvPart(c); p.appendChild(el("p", "dv-tx", ftx)); if (M.doc && M.doc.at) p.appendChild(el("p", "dv-gen", "Generated by Claude " + nlTime(Date.parse(M.doc.at)))); }
    var shown = {};
    if (F.games.length) {
      var gp = dvPart(c), gh = el("div", "dv-h"); gh.appendChild(dvLg(F.lg || F.games[0].lg)); var gn = el("span", "dv-hn"); gn.appendChild(el("b", null, "The games")); gh.appendChild(gn); gh.appendChild(dvKind(String(F.games.length), "gold")); gp.appendChild(gh);
      F.games.forEach(function (o) { shown[o.ev] = 1; var bx = el("div", "dv-mb"); bx.style.setProperty("--c1", nlHex(o.ac) || "transparent"); bx.style.setProperty("--c2", nlHex(o.hc) || "transparent"); if (o.label) bx.appendChild(el("span", "dv-ml", o.label)); var m = dvMatch(o); bx.appendChild(m); if (o.game) { bx.classList.add("tap"); bx.addEventListener("click", function () { dvGoGame(o.game); }); } gp.appendChild(bx); });
    }
    wrap.appendChild(c); return shown;
  }
  // ----- headlines: the breaking story big with its photo, then photo tiles two across -----
  function dvBreaking(x) {
    var c = dvCard("grp brk", x.c), a = el(x.url ? "a" : "div", "dv-bk"); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } dvStoryTap(a, x);
    var im = x.img ? nwImg(nwPic(x.img, 800), "dv-ph16") : null; if (im) { var ph = el("div", "dv-phw"); ph.appendChild(im); if (x.kind === "breaking") ph.appendChild(el("span", "dv-flag", "BREAKING")); a.appendChild(ph); }
    var p = el("div", "dv-part"); p.appendChild(dvHead(x.lg, x.t, x.t ? dvShort(x.t.name) : "", !im && x.kind === "breaking" ? "Breaking" : dvAgo(x.ms), !im && x.kind === "breaking" ? "gold" : "dim"));
    p.appendChild(el("h3", "dv-big", x.title)); var bt = dvClean(x.text); if (bt) p.appendChild(el("p", "dv-tx mu", bt)); a.appendChild(p); c.appendChild(a); return c;
  }
  function dvTile(x) {
    var a = el(x.url ? "a" : "div", "dv-card dv-tile" + (x.c ? " tint" : "")); if (x.c) a.style.setProperty("--c1", x.c); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } dvStoryTap(a, x);
    var im = x.img ? nwImg(nwPic(x.img, 400), "dv-ph43") : null; if (im) a.appendChild(im);
    var b = el("div", "dv-tb"), h = el("div", "dv-h"); h.appendChild(dvLg(x.lg)); if (x.t) h.appendChild(teamBadge(x.t)); var nm = el("span", "dv-hn"); if (x.t) { nm.appendChild(el("b", null, dvShort(x.t.name))); if (dvFav(x.t.name, x.lg)) nm.appendChild(dvStar()); } h.appendChild(nm); b.appendChild(h);
    // 3.203.2 (DJ: "This united and Michigan cards don't read right"): a number card is the figure, then what it counts as its
    // label, then the sentence. Write-ups from before this version wrote the text as the rest of a sentence the figure
    // starts ("25" / "Come with seven rebounds..."), so a text that opens on a verb gets the figure back in front of it.
    if (x.value) { b.appendChild(el("strong", "dv-num", x.value)); b.appendChild(el("h4", "dv-numl", String(x.title).replace(/\bNo\. ?\d{1,2} (?=[A-Z])/g, ""))); if (x.text) { var half = /^(is|are|was|were|come|comes|came|go|goes|went|make|makes|made|mark|marks|tie|ties|lead|leads|rank|ranks|stand|stands|sit|sits|has|have|had|separate|separates|belong|belongs)\b/i.test(x.text), tp = el("p", "dv-tx mu"), xt = dvClean(x.text); if (half) { tp.appendChild(el("b", null, x.value + " ")); tp.appendChild(document.createTextNode(x.text.charAt(0).toLowerCase() + x.text.slice(1))); } else tp.textContent = xt; b.appendChild(tp); } }
    else b.appendChild(el("h4", null, x.title)); b.appendChild(el("em", "dv-ago", dvAgo(x.ms))); a.appendChild(b); return a;
  }
  function dvPairs(wrap, list) { for (var i = 0; i < list.length; i += 2) { var g = el("div", "dv-two" + (i + 1 >= list.length ? " one" : "")); g.appendChild(dvTile(list[i])); if (list[i + 1]) g.appendChild(dvTile(list[i + 1])); wrap.appendChild(g); } }
  // a story with Claude's short version under its photo
  function dvStory(x) {
    var c = dvCard("grp", x.c), a = el(x.url ? "a" : "div", "dv-bk"); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } dvStoryTap(a, x);
    var im = x.img ? nwImg(nwPic(x.img, 800), "dv-ph16") : null; if (im) a.appendChild(im);
    var p = el("div", "dv-part"); p.appendChild(dvHead(x.lg, x.t, x.t ? dvShort(x.t.name) : "", x.tag || "Story", "blue", dvAgo(x.ms))); p.appendChild(el("h3", "dv-hl", x.title));
    if (x.text) p.appendChild(dvClaude("The short version", x.text)); var wy = dvClean(x.why); if (wy) p.appendChild(el("p", "dv-tx mu", wy)); a.appendChild(p); c.appendChild(a); return c;
  }

  // ----- the games section and tab: your score, the leaderboard, what is open, what was settled, the rules -----
  function dvMeCard(rows) {
    var me = dvMe(), i = -1; rows.forEach(function (r, k) { if (r.u === me) i = k; }); var r = i >= 0 ? rows[i] : { pts: 0, right: 0, wrong: 0, open: 0 };
    var c = dvCard("me"), h = el("div", "dv-h"); h.appendChild(el("span", "dv-play", "GAMES")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "Your score this week")); h.appendChild(nm); h.appendChild(dvKind("Leaderboard", "gold")); c.appendChild(h);
    var g = el("div", "dv-me3"), cell = function (big, small) { var d = el("div"); d.appendChild(el("b", null, big)); d.appendChild(el("span", null, small)); g.appendChild(d); };
    cell(String(r.pts), "Points"); cell(i >= 0 ? ["1st", "2nd", "3rd"][i] || (i + 1) + "th" : "-", rows.length > 1 ? "of " + rows.length + " players" : "Rank"); cell(r.right + "-" + r.wrong, "Picks right");
    c.appendChild(g);
    var lead = rows[0], line = i < 0 ? "Make a pick on any game to get on the board." : i === 0 ? (rows[1] ? "You lead " + rows[1].n + " by " + (r.pts - rows[1].pts) + "." : "You are the first one on the board.") : lead.n + " leads by " + (lead.pts - r.pts) + ".";
    if (r.open) line += " " + r.open + (r.open === 1 ? " pick is" : " picks are") + " still open.";
    c.appendChild(el("p", "dv-tx", line)); c.classList.add("tap"); c.addEventListener("click", function () { dv.tab = "games"; renderNews(true); window.scrollTo(0, 0); }); return c;
  }
  function dvBoard(rows) {
    var me = dvMe(), c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", "ALL")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "Leaderboard")); nm.appendChild(el("em", null, dv.brd === "last" ? "Last week" : "This week")); h.appendChild(nm); h.appendChild(dvKind("Games", "gold")); c.appendChild(h);
    if (!rows.length) { c.appendChild(el("p", "dv-tx mu", dv.brd === "last" ? "Nobody played last week." : "Nobody has picked yet this week. The first pick takes first place.")); return c; }
    var top = Math.max(1, rows[0].pts);
    rows.forEach(function (r, i) { var d = el("div", "dv-lb" + (r.u === me ? " me" : "")); d.appendChild(el("b", "rk", String(i + 1))); d.appendChild(el("i", null, String(r.n).slice(0, 2))); var n = el("span", "nm"); n.appendChild(el("b", null, r.n + (r.u === me ? " (you)" : ""))); n.appendChild(el("em", null, r.right + " of " + (r.right + r.wrong) + " right" + (r.open ? ", " + r.open + " open" : "") + (r.nights ? ", " + r.nights + " perfect night" + (r.nights > 1 ? "s" : "") : ""))); d.appendChild(n); var bar = el("span", "bar"); bar.style.width = Math.round(8 + 52 * r.pts / top) + "px"; d.appendChild(bar); d.appendChild(el("strong", null, String(r.pts))); c.appendChild(d); });
    return c;
  }
  function dvResults(doc) {
    var me = dvMe(), res = (doc && doc.res) || {}, mine = dvPicks(doc).filter(function (p) { return p.u === me && res[p.ev] && dvRight(p, res) !== null; }).sort(function (a, b) { return String(b.st).localeCompare(String(a.st)); }).slice(0, 6);
    if (!mine.length) return null;
    var c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", "YOU")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "Your results")); h.appendChild(nm); h.appendChild(dvKind("Final", "dim")); c.appendChild(h);
    mine.forEach(function (p) { var ok = dvRight(p, res), r = res[p.ev], d = el("div", "dv-rs"); d.appendChild(dvLg(p.lg)); var n = el("span", "nm"); n.appendChild(el("b", null, p.aa + " " + r.a + ", " + p.ha + " " + r.h)); n.appendChild(el("em", null, (p.k === "cov" ? "Cover the line" : p.k === "live" ? "Live call" : "Who wins") + ": you " + (ok ? "called it" : "missed"))); d.appendChild(n); d.appendChild(el("span", ok ? "dv-pts" : "dv-pts no", ok ? "+" + DV_PTS[p.k] : "0")); c.appendChild(d); });
    return c;
  }
  function dvRules() {
    var c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", "ALL")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "How points work")); h.appendChild(nm); h.appendChild(dvKind("Rules", "gold")); c.appendChild(h);
    [["+" + DV_PTS.win, "Who wins, picked before the game starts"], ["+" + DV_PTS.cov, "Cover the line, picked before the game starts"], ["+" + DV_PTS.live, "A live call, made while the game is on and close"], ["+" + DV_PTS.night, "A perfect night: five or more winners in one day, all right"]].forEach(function (x) { var d = el("div", "dv-rs"); d.appendChild(el("span", "dv-pts", x[0])); var n = el("span", "nm"); n.appendChild(el("b", null, x[1])); d.appendChild(n); c.appendChild(d); });
    c.appendChild(el("p", "dv-tx mu", "The board starts over every Monday. Scores come from ESPN.")); return c;
  }

  function dvRender(body) {
    nl.sbWant = {}; var M = nlModel(), wrap = nlWrap(body, "nf dv"), me = dvMe();
    var tt = document.getElementById("title-t"); if (tt && state.view === "news") tt.textContent = "Discover";
    var isl = 0, root = document.documentElement;
    try { if (PANE) { if (root.classList.contains("pn-right")) isl = parseFloat(window.parent.document.documentElement.style.getPropertyValue("--strip-w")) || 0; } else if (root.classList.contains("side-col")) isl = parseFloat(root.style.getPropertyValue("--strip-w")) || 0; } catch (e) { isl = 0; }
    wrap.style.setProperty("--nf-isl", isl + "px");
    // the filters: the app's tab row, and its second row of accent words
    var nLive = nlLive().length, st = el("div", "strip dv-strip"); st.setAttribute("role", "group"); st.setAttribute("aria-label", "Filter Discover");
    [["explore", "Explore"], ["mine", "My teams"], ["live", "Live"], ["games", "Games"]].forEach(function (t) { var b = el("button", null); b.type = "button"; if (t[0] === "live" && nLive) b.appendChild(el("i", "dv-dot")); b.appendChild(document.createTextNode(t[1])); b.setAttribute("aria-pressed", dv.tab === t[0] ? "true" : "false"); b.addEventListener("click", function () { dv.tab = t[0]; dv.sub = "all"; renderNews(true); }); st.appendChild(b); });
    wrap.appendChild(st);
    if (dv.tab === "explore" || dv.tab === "games") { var ss = el("div", "substrip dv-sub"); (dv.tab === "games" ? [["week", "This week"], ["last", "Last week"]] : [["all", "All"], ["big", "Big games"], ["news", "News"], ["stats", "Stats"]]).forEach(function (t) { var cur = dv.tab === "games" ? dv.brd : dv.sub, b = el("button", null, t[1]); b.type = "button"; b.setAttribute("aria-pressed", cur === t[0] ? "true" : "false"); b.addEventListener("click", function () { if (dv.tab === "games") dv.brd = t[0]; else dv.sub = t[0]; renderNews(true); }); ss.appendChild(b); }); wrap.appendChild(ss); }
    var wk = dvWeek(Date.now()), doc = dvDoc(wk), rows = dvScore(doc); dvSettle(doc, wk);
    var sub = dv.tab === "explore" ? dv.sub : "", all = dv.tab === "explore" && sub === "all", any = false, none = function (t) { wrap.appendChild(el("p", "pv-none", t)); };

    if (dv.tab === "games") {
      var lw = dvWeek(Date.now() - 7 * 864e5), ld = dv.brd === "last" ? dvDoc(lw) : doc; if (dv.brd === "last") dvSettle(ld, lw);
      dvSec(wrap, "Leaderboard", ""); wrap.appendChild(dvBoard(dv.brd === "last" ? dvScore(ld) : rows)); if (dv.brd !== "last") wrap.appendChild(dvMeCard(rows));
      var open = M.page && M.page.feature ? M.page.feature.games.slice() : []; M.previews.forEach(function (o) { if (!open.some(function (x) { return x.ev === o.ev; })) open.push(o); });
      open = open.filter(function (o) { return dvState(o) === "pre"; }).sort(function (a, b) { return a.ms - b.ms; });
      if (dv.brd !== "last" && open.length) { dvSec(wrap, "Open to pick", open.length + (open.length === 1 ? " game" : " games")); open.forEach(function (o) { wrap.appendChild(dvGame(o, "Pick", "gold", "", "", "")); }); }
      var rs = dvResults(ld); if (rs) { dvSec(wrap, "Results", ""); wrap.appendChild(rs); }
      dvSec(wrap, "Rules", ""); wrap.appendChild(dvRules());
    } else {
      var favG = function (o) { return dvFav(o.away, o.lg) || dvFav(o.home, o.lg); }, favX = function (x) { return !!(x.t && dvFav(x.t.name, x.lg)); }, mineOnly = dv.tab === "mine";
      if (all) dvRundown(wrap, M);
      var shown = all || sub === "big" ? dvTheme(wrap, M) : {}; if (Object.keys(shown).length || (all && wrap.querySelector(".dv-run"))) any = true;
      // headlines
      var newsAll = [M.lead].concat(M.items.filter(function (x) { return !((x.kind === "number" || x.kind === "fun") && x.value); })).filter(Boolean), brk = M.brk.filter(function (x) { return x.img; })[0] || M.brk[0] || M.lead, used = {};
      if ((all || sub === "news") && brk) {
        var rest = newsAll.filter(function (x) { return x !== brk && x.img && !/fantasy|betting|\bodds\b|\bDFS\b|rankings:/i.test(x.title); }).slice(0, sub === "news" ? 12 : 4);
        dvSec(wrap, "Headlines", (rest.length + 1) + (rest.length ? " stories" : " story")); wrap.appendChild(dvBreaking(brk)); used[brk.title] = 1; rest.forEach(function (x) { used[x.title] = 1; }); dvPairs(wrap, rest); any = true;
      }
      // live now
      var lives = nlLive().map(function (x) { return dvFromGame(x.g); }).filter(function (o) { return !mineOnly || favG(o); });
      if ((all || dv.tab === "live" || mineOnly) && lives.length) { dvSec(wrap, "Live now", lives.length + (lives.length === 1 ? " game" : " games")); lives.slice(0, dv.tab === "live" ? 8 : 3).forEach(function (o) { wrap.appendChild(dvGame(o, "Live", "red", "", "", "")); }); any = true; }
      if (dv.tab === "live" && !lives.length) none("No games are on right now.");
      // big games: the theme's games and Claude's previews, each with its picks
      if (all || sub === "big" || mineOnly) {
        var F = M.page && M.page.feature, big = (F ? F.games : []).map(function (o) { return { o: o, text: o.text, label: "Why watch", kind: o.label || "Big game" }; });
        M.previews.forEach(function (o) { if (!big.some(function (b) { return b.o.ev === o.ev; })) big.push({ o: o, text: o.text, label: "What decides it", kind: "Preview" }); });
        big = big.filter(function (b) { return dvState(b.o) !== "fin" && (!mineOnly || favG(b.o)) && !lives.some(function (l) { return l.ev && l.ev === b.o.ev; }); }).slice(0, sub === "big" ? 12 : mineOnly ? 6 : 4);
        if (big.length) { dvSec(wrap, mineOnly ? "Your teams' games" : F && F.title ? "Play " + F.title.replace(/\s+(night|day)$/i, "") : "Tonight's big games", big.length + (big.length === 1 ? " game" : " games"), mineOnly); big.forEach(function (b) { wrap.appendChild(dvGame(b.o, b.kind, "gold", "", b.text, b.label)); }); any = true; }
      }
      // your teams: their news
      if (all || mineOnly) {
        var mine = [M.lead].concat(M.stories, M.items).filter(function (x) { return x && favX(x) && !used[x.title]; }).slice(0, mineOnly ? 10 : 2);
        if (mine.length) { dvSec(wrap, mineOnly ? "Your teams' news" : "Your teams", mine.length + (mine.length === 1 ? " story" : " stories"), true); mine.forEach(function (x) { used[x.title] = 1; wrap.appendChild(dvStory(x)); }); any = true; }
        if (mineOnly && !any) none(state.teams.length ? "Nothing on your teams yet today." : "Star a team on the Teams page and its games and news show here.");
      }
      // Claude's breakdowns
      if (all || sub === "news") { var more = M.stories.filter(function (x) { return !used[x.title]; }).slice(0, sub === "news" ? 8 : 3); if (more.length) { dvSec(wrap, "More on the stories", String(more.length)); more.forEach(function (x) { wrap.appendChild(dvStory(x)); }); any = true; } }
      // finished games, with Claude's recap
      if (all || sub === "big") { var rc = M.recaps.slice(0, sub === "big" ? 8 : 2); if (rc.length) { dvSec(wrap, "In the books", rc.length + (rc.length === 1 ? " final" : " finals")); rc.forEach(function (o) { wrap.appendChild(dvGame(o, "Final", "dim", "", o.text, o.title || "How it ended")); }); any = true; } }
      // numbers
      if (all || sub === "stats") { var nums = M.nums.filter(dvOkNum).slice(0, sub === "stats" ? 12 : 4); if (nums.length) { dvSec(wrap, "Stats", String(nums.length)); dvPairs(wrap, nums); any = true; } else if (sub === "stats") none("No numbers yet today."); }
      // the games
      if (all) { dvSec(wrap, "Games", ""); wrap.appendChild(dvMeCard(rows)); wrap.appendChild(dvBoard(rows)); var rs2 = dvResults(doc); if (rs2) wrap.appendChild(rs2); }
      if (!any && !mineOnly && dv.tab !== "live") none(M.loading ? "Loading Discover…" : "Nothing here yet today.");
      if (all && any) { var dn = el("div", "dv-done"); dn.appendChild(el("b", null, "You're caught up")); if (M.doc && M.doc.at) dn.appendChild(el("span", null, "Last written at " + nlTime(Date.parse(M.doc.at)) + ". It updates through the day.")); wrap.appendChild(dn); }
    }
    var sw = dvSwitch(true); if (sw) wrap.appendChild(sw);
    nlSbPoll();
    return true;
  }
