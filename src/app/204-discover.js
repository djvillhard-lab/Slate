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
  var dv = { tab: "home", lg: "", lgMore: false, lgAll: {}, tune: false, run: false, pv: "today", bd: {}, whoAll: false, rowsAll: false, mine: {}, busy: {}, ask: {}, shorts: null, why: {}, whyT: 0, who: "", bw: "", open: {}, pd: "", at: "", schT: 0, schN: 0 };
  // 3.204.0 (DJ: "I like the option of picking winner for less points than picking the right spread, and add over under line for
  // each game too"): the winner is the easy pick, the spread and the total pay double. "live" is a 3.202.0 live call, still counted.
  // 3.219.0 (DJ chose "Points by the line", the Bochner Pool scale): a right winner pays 2 to 5 by the line (big favorite 2,
  // small favorite 3, small underdog 4, big underdog or a draw 5), the spread and the total 3. Games that started before
  // DV_NEW were priced on the old scale and are read through it (dvWorth). The same as playWorth in worker/play.js.
  var DV_PTS = { win: 3, cov: 3, ou: 3, live: 3, sweep: 5, night: 15 }, DV_SWEEP = 3, DV_NIGHT = 5, DV_NIGHT_FROM = "2027-01-01", DV_NEW = "2026-12-06T09:00:00Z";
  function dvPay(v, start, draw) { if (start && String(start) < DV_NEW) return draw ? 5 : Number(v) <= 5 ? 2 : 4; return Number(v) || (draw ? 5 : DV_PTS.win); }
  // 3.203.0 (DJ, after trying it: "make live for everyone, replace the current news page"): Discover is the page for everyone.
  // (3.202.0 kept it behind a switch only DJ saw; the old News page's code is gone since 3.312.3.)
  function dvOn() { return true; }
  function dvMe() { var id = "dj"; try { id = localStorage.getItem("slate-user") || "dj"; } catch (e) {} return id; }
  function dvShort(full) {
    if (!dv.shorts) { dv.shorts = {}; (window.TEAM_LIST || []).forEach(function (r) { if (r[5]) dv.shorts[String(r[0]).toLowerCase()] = r[5]; }); }
    return dv.shorts[String(full || "").toLowerCase()] || full || "";
  }
  function dvFav(name, lg) { return isFav(name, lg); }
  function dvStar() { var s = el("span", "dv-star"); s.appendChild(icon("star")); s.setAttribute("aria-label", "One of your teams"); return s; }
  function dvLg(lg) { return el("span", "dv-lg", dvLgName(lg) || "ALL"); }
  function dvKind(label, cls) { var k = el("span", "dv-kind" + (cls ? " " + cls : "")); k.appendChild(el("i")); k.appendChild(document.createTextNode(label)); return k; }
  // the one header every card starts with: league, then (unless it is a game card) the team, then what kind of post it is
  function dvHead(lg, t, name, kind, kcls, note) {
    var h = el("div", "dv-h"); h.appendChild(lg === "all" ? el("span", "dv-lg", "ALL") : dvLg(lg));
    if (t) h.appendChild(teamBadge(t));
    var nm = el("span", "dv-hn"); if (name) nm.appendChild(el("b", null, name)); if (t && dvFav(t.name, lg)) nm.appendChild(dvStar()); if (note) nm.appendChild(el("em", null, note)); h.appendChild(nm);
    if (kind) h.appendChild(dvKind(kind, kcls)); return h;
  }
  var DV_SPORTS = [["Football", ["nfl", "ncaaf"]], ["Basketball", ["nba", "ncaam", "ncaaw", "wnba"]], ["Baseball", ["mlb"]], ["Hockey", ["nhl"]], ["Soccer", ["epl", "ucl", "uel", "facup", "mls", "laliga", "seriea", "bundesliga", "ligue1", "intl"]]];
  function dvSec(wrap, title, count, star) { var h = el("div", "dv-sec"), b = el("h3", null, title); if (star) b.appendChild(dvStar()); h.appendChild(b); if (count) h.appendChild(el("span", null, count)); wrap.appendChild(h); }
  function dvCard(cls, c1, c2) { var c = el("div", "dv-card" + (cls ? " " + cls : "")); if (c1) c.style.setProperty("--c1", c1); if (c2) c.style.setProperty("--c2", c2); if (c1 || c2) c.classList.add("tint"); return c; }
  function dvPart(card) { var s = el("div", "dv-part"); card.appendChild(s); return s; }
  function dvBtn(label, ic, main, fn) { var b = el("button", "dv-btn" + (main ? " main" : "")); b.type = "button"; if (ic) b.appendChild(icon(ic)); b.appendChild(el("span", null, label)); b.addEventListener("click", function (e) { e.stopPropagation(); fn(e); }); return b; }
  function dvRow() { return el("div", "dv-row"); }
  function dvClaude(label, text, clock) { text = dvClean(text, clock); if (!text) return el("span"); var c = el("div", "dv-cl"); c.appendChild(el("b", null, label)); c.appendChild(el("p", null, text)); return c; }
  function dvGoGame(g) { if (!g) return; if (g.rg) { rgOpen(g); return; } var ow = nlOther(); if (ow && !document.documentElement.classList.contains("pn-fwd")) { ow.SlateApp.paneGo("game:" + g.id); return; } openMatchup(g); }
  function dvStoryTap(a, x) { a.addEventListener("click", function (e) { if (nlOpenStory(x, e)) return; if (!x.url) { e.preventDefault(); nlStoryShow(x); } }); }
  // 3.223.3 (DJ: "very small, every news card should contain a small tag for ESPN or The Athletic"): where a story comes
  // from, by the source the feed gave or its link. "" for a story with neither (one from a search or a game's numbers).
  function dvSrcName(x) { var u = String(x.url || ""), s = String(x.src || x.source || ""); return /athletic/i.test(s) || /nytimes\.com\/athletic|theathletic\.com/i.test(u) ? "The Athletic" : /espn/i.test(s) || /espn\.com/i.test(u) ? "ESPN" : ""; }
  // 3.266.4 (DJ, Dec 17, of The Athletic FC's edition on Explore: "Can you make that known on the card here?"): an edition of
  // one of The Athletic's newsletters says so: "Newsletter" in the card's top row, the newsletter's own name as its source,
  // and its name where a photo would go. Found by the edition's link or its feed line, the same marks worker/newsletters.js uses.
  var DV_NL = [["The Athletic FC", /athletic-fc-newsletter|Athletic FC newsletter/i], ["The Pulse", /-the-pulse\/|The Pulse(?: Newsletter|, The Athletic)/], ["The Bounce", /-the-bounce\/|^The Bounce:/],
    ["The Windup", /-the-windup\/|Welcome to The Windup/], ["Money Call", /-moneycall\/|sports business newsletter/], ["Peak", /\/\d{4}\/\d\d\/\d\d\/[^ ]*-peak\//], ["Prime Tire", /prime-tire|Prime Tire/],
    ["Full Time", /-full-time\/|Welcome to Full Time/], ["No Offseason", /-no-offseason\/|Welcome to No Offseason/]];
  function dvNl(x) { if (dvSrcName(x) !== "The Athletic") return ""; var u = String(x.url || ""), t = String(x.title || ""), d = String(x.desc || x.text || ""); for (var i = 0; i < DV_NL.length; i++) if (DV_NL[i][1].test(u) || DV_NL[i][1].test(t) || DV_NL[i][1].test(d)) return DV_NL[i][0]; return ""; }
  function dvSrc(x, ago) { var n = dvNl(x) || dvSrcName(x), e = el("em", "dv-ago"); if (n) e.appendChild(el("span", "dv-src", n)); if (ago) e.appendChild(document.createTextNode(ago)); return n || ago ? e : null; }
  function dvAgo(ms) { var m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? "just now" : m < 60 ? m + "m ago" : m < 1440 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; }

  // ----- checks on what Claude wrote, run again as a card is drawn (3.203.3, DJ: "Review the process for creating these cards
  // and ensure they will be accurate and read correctly"). The server runs the same checks before a write-up is saved
  // (worker/cards.js); these cover write-ups saved before that and anything that slips by. A piece that fails is left out. -----
  var DV_END = /[.!?]["'”’)]?$/, DV_START = /^["'“‘(]?[A-Z0-9$]/, DV_ABBR = /(^|[\s(.])(No|St|vs|Jr|Sr|Dr|Mr|Mrs|Ms|Mt|Ft|Co|Inc|Jan|Feb|Mar|Apr|Aug|Sept|Sep|Oct|Nov|Dec|[A-Z])\.$/;
  // a clock time in the words: the card shows the start in the reader's own time zone, so "9 ET" would be wrong for most people
  var DV_CLOCK = /\b\d{1,2}(:\d{2})?\s*(a\.?m\.?|p\.?m\.?)?\s*(ET|EST|EDT|CT|CST|CDT|PT|PST|PDT|Eastern|Central|Pacific)\b|\b\d{1,2}(:\d{2})?\s*(a\.m\.|p\.m\.|AM|PM|am|pm)(?![a-z])|\b\d{1,2} o'clock\b|\b(tip|tips|tipoff|kickoff|kicks off|first pitch|puck drop|on [A-Z][A-Za-z0-9+ ]{1,14})\b[^.]{0,20}\bat \d{1,2}(:\d{2})?(?![\d-])/;
  function dvSents(t) { var out = [], re = /[.!?]["'”’)]?\s+(?=["'“‘(]?[A-Z0-9$])/g, from = 0, m; t = String(t || "").trim(); while ((m = re.exec(t))) { var end = m.index + m[0].length, piece = t.slice(from, end).trim(); if (DV_ABBR.test(piece)) continue; out.push(piece); from = end; } if (from < t.length) out.push(t.slice(from).trim()); return out; }
  // whole sentences only; "" when nothing usable is left. With clock (words on a game card or the day's theme), a sentence
  // that states a clock time is left out too; a deadline in a news story ("expires at 11:59 ET") stays.
  // a game's live status ("Iowa and Tennessee are in the second quarter") is stale once the game ends: such a sentence is left
  // out, also from write-ups saved before the worker checked for it (DJ, Dec 19, 2026; worker/cards.js LIVE)
  var DV_LIVE = /\b(is|are)\s+(still\s+)?(live|under ?way|in progress|going on)\b|\b(is|are)\s+(tied\s+)?(in|into|at)\s+(the\s+)?(halftime|half|(first|second|third|fourth|1st|2nd|3rd|4th|final|opening)\s+(quarter|half|period|inning))\b|\b(lead|leads|trail|trails)\b[^.]{0,60}\b(in|into|at)\s+(the\s+)?(halftime|(first|second|third|fourth|1st|2nd|3rd|4th|final)\s+(quarter|half|period|inning))\b/i;
  function dvClean(t, clock) { var out = dvSents(t).filter(function (s) { return s && DV_END.test(s) && !(clock && DV_CLOCK.test(s)) && !DV_LIVE.test(s); }).join(" "); return DV_START.test(out) ? out : ""; }
  // Claude writing about Slate itself ("The app shows live status, so tap through..."): left out of write-ups saved before the
  // worker checked for it (Dec 21 review; the same two rules as APP and APPN in worker/cards.js, keep them in step). News that
  // names an app ("NBA app", "a new streaming app") stays. Run once on each write-up as it is read (nlModel, 203-news-front.js).
  var DV_APP = /\btap (through|here|any|each|(on )?(a|the) (game|card))\b|(^|[,;] |\b(so|and|then|just) )(keep|check|open|leave) (the|this|your) app\b|\b(the|this) app (shows|lists|tracks|has|marks|updates)\b[^.]{0,30}\b(live|status|scores?|start times?|box scores?)\b|\bthe Slate app\b/i,
    DV_APPN = /\b(an?|new|its|their|streaming|mobile|betting|team|league)( [\w-]+)? apps?\b|\b(?!(The|This|Your|Slate|Keep|Check|Open|Leave)\b)[A-Z][\w+&]*(['\u2019]s)? [Aa]pps?\b/;
  function dvNoApp(v, about) {
    if (v && typeof v === "object") { Object.keys(v).forEach(function (k) { var x = v[k]; if (typeof x === "string") { if (DV_APP.test(x) && !DV_APPN.test((v.title || v.head || about || "") + " " + x)) v[k] = dvSents(x).filter(function (s) { return !DV_APP.test(s); }).join(" "); } else dvNoApp(x, v.title || v.head || about); }); }
  }
  // a number card needs a real figure (never a bare place such as "3rd"), a label and a sentence
  function dvOkNum(x) { var v = String(x.value || "").trim(); return /\d/.test(v) && !/^\d+(st|nd|rd|th)$/i.test(v) && String(x.title || "").length >= 8 && !!dvClean(x.text); }

  // ----- the games: picks and points (worker/play.js keeps the shared document) -----
  var dvCtF = null; function dvCt() { return dvCtF || (dvCtF = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" })); }   // one date reader, kept: making one is slow
  function dvWeek(ms) { var p = dvCt().format(new Date(ms)), d = new Date(p + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
  function dvPath(wk) { return "users/play-" + wk; }
  // 3.329.0 (DJ, Dec 29: people see only their friends on Make Picks): the picks are private now. The server answers with this
  // person's own cut of a week and of the totals (worker/play.js, boardFor). Asked when something on screen needs it, again
  // after 5 minutes (30 for an earlier week) or once a game is marked; no timer. undefined = still loading.
  function dvDoc(wk) {
    wk = wk || dvWeek(dv.at ? Date.parse(dv.at + "T18:00:00Z") : Date.now()); var p = dvPath(wk), b = dv.bd[wk] || (dv.bd[wk] = { at: 0 }), now = Date.now();
    if (!slatePass()) return null;
    if (!b.busy && now - b.at > (wk === dvWeek(now) ? 5 : 30) * 60000) {
      b.busy = true; b.at = now;
      dvPost({ action: "board", wk: wk }, function (err, j) { b.busy = false; if (err || !j || !j.doc) { b.at = Date.now() - (wk === dvWeek(now) ? 4.5 : 29.5) * 60000; b.err = 1; if (!nw.docs[p] && state.view === "news") keepScroll(renderNews); return; } b.err = 0; nw.docs[p] = j.doc; nw.docs[dvPath("stats")] = j.stats; if (state.view === "news") keepScroll(renderNews); if (bellOn()) { bellPicks(); bellPaint(); } });   // the bell's Make Picks alert waits for these
    }
    return nw.docs[p];
  }
  function dvPicks(doc) { var out = [], pk = (doc && doc.picks) || {}; Object.keys(pk).forEach(function (k) { if (pk[k] && pk[k].ev && pk[k].k !== "lock") out.push(pk[k]); }); return out; }
  // the lock (3.204.0, DJ: "Allow for a user lock where they can pick any game and have their pick for that game boosted in
  // score"): one game a day whose points count double. It is kept beside the picks as "<user>|lock|<day>".
  function dvLocks(doc) { var out = {}, pk = (doc && doc.picks) || {}; Object.keys(pk).forEach(function (k) { var x = pk[k]; if (x && x.k === "lock" && x.ev && !(x.st && Date.parse(x.at) >= Date.parse(x.st))) out[x.u + "|" + x.ev] = 1; }); return out; }
  function dvLockEv() { if (!dv.at && dv.mine.lock !== undefined) return dv.mine.lock; var doc = dvDoc(), x = doc && doc.picks && doc.picks[dvMe() + "|lock|" + dvDay()]; return x ? String(x.ev || "") : ""; }
  function dvAgain(wk) { var b = dv.bd[wk || dvWeek(Date.now())]; if (b) b.at = 0; }
  function dvLockSet(o) {
    if (!slatePass()) { toast("Log in to make picks"); return; } if (dv.busy.lock) return; var was = dv.mine.lock, on = dvLockEv() !== String(o.ev);
    dv.busy.lock = 1; dv.mine.lock = on ? String(o.ev) : ""; keepScroll(renderNews);
    dvPost({ action: "lock", ev: o.ev, lg: o.lg, day: dvDay(), on: on }, function (err) { delete dv.busy.lock; dvAgain(); if (err) { if (was === undefined) delete dv.mine.lock; else dv.mine.lock = was; toast(err); } keepScroll(renderNews); });
  }
  // what one pick is worth if it is right: the winner pays what the list said for that side, and a locked game counts double
  function dvWorth(p, locks) { var b = p.st && p.st < DV_NEW ? (p.k !== "win" ? 3 : p.s === "d" ? 5 : Number(p.w) <= 5 ? 2 : 4) : (p.k === "win" ? Number(p.w) : 0) || DV_PTS[p.k] || 0; return b * (locks && locks[p.u + "|" + p.ev] ? 2 : 1); }
  function dvSoc(lg) { return /^soccer\//.test((ESPN_URLS[lg] || [""])[0]); }
  // one pick against its final: true right, false wrong, null not decided (not final yet, a push, a tie where a tie can't be
  // picked, or made after the start). The same rule as pickRight in worker/play.js: keep the two in step.
  function dvRight(p, res) {
    var r = res && res[p.ev]; if (!r) return null; var a = Number(r.a), h = Number(r.h); if (isNaN(a) || isNaN(h)) return null;
    if (p.k !== "live" && p.st && Date.parse(p.at) >= Date.parse(p.st)) return null;
    if (p.k === "cov") { var m = p.f === "a" ? a - h : h - a; if (m === p.pts) return null; return (m > p.pts) === (p.s === "y"); }
    if (p.k === "ou") { if (a + h === p.t) return null; return (a + h > p.t) === (p.s === "o"); }
    if (a === h) return p.s === "d" ? true : dvSoc(p.lg) ? false : null;
    return (a > h ? "a" : "h") === p.s;
  }
  // 3.209.0 (DJ: "When scrolling make picks tab, I want it obvious which picks I got wrong and which picks I got right"):
  // a finished game's score (the settled result, or the scoreboard's final until settle writes it), which side of each pick
  // won, and how my picks on it came out
  function dvFinal(o, doc) {
    var ev = String(o.ev), r = doc && doc.res && doc.res[ev]; if (r) return r; if (dvState(o) !== "fin") return null;
    var sb = nl.sb[ev], a = sb && sb.state === "post" ? sb.a : o.as, h = sb && sb.state === "post" ? sb.h : o.hs;
    return a === "" || a == null || h === "" || h == null || isNaN(Number(a)) || isNaN(Number(h)) ? null : { a: a, h: h };
  }
  function dvAnswer(kind, r, sg, lg) {
    var a = Number(r.a), h = Number(r.h);
    if (kind === "win") return a > h ? "a" : h > a ? "h" : dvSoc(lg) ? "d" : "";
    if (kind === "cov") { if (!sg || !sg.pts) return ""; var m = sg.fav === "a" ? a - h : h - a; return m === sg.pts ? "" : m > sg.pts ? "y" : "n"; }
    if (kind === "ou") return !sg || !sg.tot || a + h === sg.tot ? "" : a + h > sg.tot ? "o" : "u";
    return "";
  }
  function dvOutcome(o, doc) {
    var r = dvFinal(o, doc); if (!r) return null;
    var ev = String(o.ev), rr = {}, me = dvMe(), locks = dvLocks(doc), out = { r: r, right: 0, wrong: 0, pts: 0, by: {} }; rr[ev] = r;
    dvPicks(doc).forEach(function (p) { if (p.u !== me || String(p.ev) !== ev) return; var ok = dvRight(p, rr); out.by[p.k] = { ok: ok, pts: ok ? dvWorth(p, locks) : 0 }; if (ok === true) { out.right++; out.pts += dvWorth(p, locks); } else if (ok === false) out.wrong++; });
    return out;
  }
  // the day a pick counts for: the day its game was really played (the final's st), or the day it has moved to (MVD, 012-espn-once.js)
  function dvPkDay(p, res) { var r = res && res[p.ev], m = MVD[p.ev]; return dvDayOf((r && r.st) || (!r && m && m.start) || p.st || p.at); }
  function dvDayOf(iso) { try { return dvCt().format(new Date(iso)); } catch (e) { return String(iso).slice(0, 10); } }
  // everyone's week: points, picks right and wrong by kind, picks still open, and each day's bonus
  // (dvBonus). The same sums as scoreWeek in worker/play.js, which keeps each finished week in newsdeep/play-stats.
  // 4.53.6 (DJ: "Perfect night should be every single pick correct, for a bigger bonus"): one bonus a day at most. "night": DV_NIGHT or more picks of any
  // kind, all right. "sweep": DV_SWEEP or more winners, all right, which was the perfect night until Jan 1, 2027. dayBonus in worker/play.js is the same rule.
  function dvBonus(day, d) { return day >= DV_NIGHT_FROM && d.all >= DV_NIGHT && d.right === d.all ? "night" : d.n >= DV_SWEEP && d.ok === d.n ? "sweep" : ""; }
  // a finished week's kept totals: before the split every bonus was stored as nights, and all of them were today's sweep
  function dvKept(r) { var old = r.sweeps == null; return { nights: old ? 0 : r.nights || 0, sweeps: old ? r.nights || 0 : r.sweeps }; }
  function dvScore(doc) {
    var by = {}, res = (doc && doc.res) || {}, locks = dvLocks(doc);
    dvPicks(doc).forEach(function (p) {
      var u = by[p.u] || (by[p.u] = { u: p.u, n: p.n || p.u, pts: 0, right: 0, wrong: 0, open: 0, nights: 0, sweeps: 0, win: [0, 0], cov: [0, 0], ou: [0, 0], days: {} }), ok = dvRight(p, res), k = p.k === "live" ? "win" : p.k;
      if (ok === true) { u.pts += dvWorth(p, locks); u.right++; if (u[k]) u[k][0]++; } else if (ok === false) { u.wrong++; if (u[k]) u[k][1]++; } else if (!res[p.ev]) u.open++;
      var dk = dvPkDay(p, res), d = u.days[dk] || (u.days[dk] = { n: 0, ok: 0, all: 0, right: 0 });
      d.all++; if (ok === true) d.right++; if (p.k === "win") { d.n++; if (ok === true) d.ok++; }
    });
    Object.keys(by).forEach(function (k) { var u = by[k]; Object.keys(u.days).forEach(function (d) { var b = dvBonus(d, u.days[d]); if (b) { u[b + "s"]++; u.pts += DV_PTS[b]; } }); });
    return dvSort(Object.keys(by).map(function (k) { return by[k]; }));
  }
  // 3.211.0-3.218.0 ranked by percent right with a minimum (DV_MIN, now unused); 3.219.0 went back to points, on the line.
  // skipping): the boards rank by the share of decided picks that were right. Only someone with at least DV_MIN decided
  // picks (DV_MIN_ALL on the all-time board) gets a rank; the rest are listed under them, unranked. Ties: more right, then
  // more points. Points stay on the board as the second number.
  var DV_MIN = 10;
  function dvPct(r) { var n = r.right + r.wrong; return n ? r.right / n : 0; }
  // 3.219.0: most points wins (Bochner Pool); percent right is shown beside it. Ties: more right, then the better percent.
  function dvSort(rows) {
    rows.forEach(function (r) { r.q = true; });
    return rows.sort(function (a, b) { return b.pts - a.pts || b.right - a.right || dvPct(b) - dvPct(a) || String(a.n).localeCompare(String(b.n)); });
  }
  function dvPctTx(r) { return r.right + r.wrong ? Math.round(100 * dvPct(r)) + "%" : "-"; }
  // every week so far added up: finished weeks from the kept totals, this week as it stands
  function dvAllTime(rows) {
    var st = dvStatDoc(), cur = dvWeek(Date.now()), by = {};
    var add = function (id, r, wk) { var u = by[id] || (by[id] = { u: id, n: r.n || id, pts: 0, right: 0, wrong: 0, open: 0, nights: 0, sweeps: 0, win: [0, 0], cov: [0, 0], ou: [0, 0], weeks: 0, best: 0, done: 0, won: 0 }); u.n = r.n || u.n; u.pts += r.pts || 0; u.right += r.right || 0; u.wrong += r.wrong || 0; u.open += r.open || 0; u.nights += r.nights || 0; u.sweeps += r.sweeps || 0; ["win", "cov", "ou"].forEach(function (k) { if (r[k]) { u[k][0] += r[k][0] || 0; u[k][1] += r[k][1] || 0; } }); u.weeks++; if ((r.pts || 0) > u.best) u.best = r.pts || 0; };
    Object.keys((st && st.w) || {}).forEach(function (wk) { if (wk === cur) return; var w = st.w[wk] || {}; var tb = Math.max.apply(null, [1].concat(Object.keys(w).map(function (id) { return (w[id] || {}).pts || 0; }))); Object.keys(w).forEach(function (id) { var r = w[id] || {}, kb = dvKept(r); add(id, { n: r.n, pts: r.pts, right: r.r, wrong: r.w, nights: kb.nights, sweeps: kb.sweeps, win: r.win, cov: r.cov, ou: r.ou }, wk); if (Object.keys(w).length > 1) { by[id].done++; if (r.pts === tb) by[id].won++; } }); });
    rows.forEach(function (r) { add(r.u, r, cur); });
    return dvSort(Object.keys(by).map(function (k) { return by[k]; }));
  }
  // ----- the day's list (3.204.0, DJ: "every user should have the same games and picks to choose from - only the best of the
  // day"): up to five games from the day's write-up, kept by the server with ESPN's spread and total as they stood when each
  // game went on the list, so everyone picks against the same numbers (worker/play.js, daySlate) -----
  // dv.at: an earlier day while its card is being drawn (dvPast), empty otherwise. Everything that asks for "the day" (the list,
  // the week's picks, the lock) then answers for that day, so an old game's card is the same card as today's
  function dvDay() { return dv.at || dvDayOf(new Date().toISOString()); }
  // the Game of the day on the day's list: the server marks it (g.gd = why it was picked). The two days that had one before the list
  // kept it (4.6.0) are named here
  var DV_GD = { "401873153": "records", "401873155": "winning" };
  function dvGdWhy(o) { var g = o.ev ? dvListed(o.ev) : null; return g ? g.gd || DV_GD[g.ev] || "" : ""; }
  function dvList() {
    var p = "newsdeep/play-day-" + dvDay(); nwSub(p); var d = nw.docs[p], gs = (d && d.games) || [], now = Date.now();
    // ask the server to make or fill the list: when there is none yet, it is short, or a game still to come has no line
    var gp = state.date === todayInHome() && state.slate && state.slate.gotd;  // the pick can change during the day: then ask again
    var want = !dv.at && d !== undefined && slatePass() && (!d || !d.gdid || !d.po || (gp && gp.id && gp.id !== d.gdid) || gs.length !== 5 || gs.some(function (g) { return !g.lined && Date.parse(g.start) > now; }));
    if (want && now - (dv.ask.list || 0) > 10 * 60000) { dv.ask.list = now; dvPost({ action: "slate" }, function () {}); }
    return gs;
  }
  function dvListed(ev) { var gs = dvList(); for (var i = 0; i < gs.length; i++) if (gs[i].ev === String(ev)) return gs[i]; return null; }
  function dvMine(ev, kind) { var k = dvMe() + "|" + ev + "|" + kind, doc = dvDoc(), sv = doc && doc.picks && doc.picks[k]; return dv.mine[k] !== undefined ? dv.mine[k] : sv ? sv.s : ""; }
  // ----- the picks banner on Today's Slate (DJ, Dec 29: "If a user hasn't made their picks for the day yet, add a banner") -----
  // Up while a game on today's list is still to start and none of today's games has a pick from you. Tapping it, closing it
  // or making a pick ends it until tomorrow (the day is remembered on this phone). It waits for the saved picks to load, so
  // it never flashes for someone who already picked. The day's list is made the first time a phone asks (daySlate, worker/play.js), so with no
  // list yet it asks at each draw, at most every 10 minutes (dvList); with one, once a day. Until 4.79.4 it asked once per app open, so a phone left open overnight got no list.
  // Only picks made today count: a game that moved here from another day brings its old pick along (the Rose Bowl, Jan 2, 2027).
  // all: for the bell's list, where closing the old banner doesn't count (4.52.3)
  function dvNudge(all) {
    var day = dvDay(), seen = day; try { seen = localStorage.getItem("slate-picks-hid"); } catch (e) {}
    if ((seen === day && !all) || !slatePass() || smOn() || tour.open || (dvDoc(), nw.docs[dvPath(dvWeek(Date.now()))]) === undefined) return null;
    var gs = (nw.docs["newsdeep/play-day-" + day] || {}).games || []; if (!gs.length || dv.ask.nd !== day) { dv.ask.nd = day; gs = dvList(); }
    var wk = dvDoc(), made = function (g, k) { var s = dvMine(g.ev, k), x = ((wk && wk.picks) || {})[dvMe() + "|" + g.ev + "|" + k]; return !!s && (!x || !x.at || dvDayOf(x.at) === day || x.s !== s); }, n = gs.filter(function (g) { return Date.parse(g.start) > Date.now(); }).length;
    if (!n || gs.some(function (g) { return made(g, "win") || made(g, "cov") || made(g, "ou"); })) return null;
    var c = el("div", "app-upd"), go = el("button", "au-go"), sp = el("span"), x = el("button", "au-x", "\u2715"); c.id = "picks-card";
    var off = function () { try { localStorage.setItem("slate-picks-hid", day); } catch (e) {} c.remove(); };
    go.type = x.type = "button"; go.appendChild(icon("bell")); sp.appendChild(el("b", null, "Make today's picks")); sp.appendChild(el("em", null, n + (n === 1 ? " game" : " games") + " still open. Tap to pick.")); go.appendChild(sp);
    go.addEventListener("click", function () { off(); dv.pv = "today"; dv.pd = ""; nl.story = null; tourExplore("play"); tourGo("news"); });
    x.setAttribute("aria-label", "Hide until tomorrow"); x.addEventListener("click", off);
    c.appendChild(go); c.appendChild(x); return c;
  }
  // the open Duo's other page: closing it on one closes it on both
  window.addEventListener("storage", function (e) { if (e.key === "slate-picks-hid" && $("picks-card")) $("picks-card").remove(); });
  function dvPost(body, done) {
    body.pass = slatePass();
    fetch("/api/play", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return [r.status, j]; }, function () { return [r.status, {}]; }); })
      .then(function (x) { done(x[0] < 300 && x[1] && x[1].ok ? null : (x[1] && x[1].error) || "Couldn't save that pick. Try again.", x[1]); }, function () { done("Couldn't reach Slate's server. Try again."); });
  }
  function dvPick(o, kind, side) {
    if (!slatePass()) { toast("Log in to make picks"); return; }
    var k = dvMe() + "|" + o.ev + "|" + kind, was = dv.mine[k]; if (dv.busy[k]) return;
    dv.busy[k] = 1; dv.mine[k] = side; keepScroll(renderNews);
    dvPost({ action: "pick", ev: o.ev, lg: o.lg, kind: kind, side: side, day: dvDay() }, function (err, j) { delete dv.busy[k]; var dc = !err && j && j.pick && nw.docs[dvPath(j.wk)]; if (dc && dc.picks) dc.picks[k] = j.pick; if (err) { if (was === undefined) delete dv.mine[k]; else dv.mine[k] = was; toast(err); } keepScroll(renderNews); });
  }
  // a finished game that people picked and nobody has asked the server to mark yet: ask once (the score is read from ESPN there)
  function dvSettle(doc, wk) {
    if (!doc || !slatePass()) return; var res = doc.res || {}, n = 0;
    // my picks, and games other people picked (doc.due: just the game, never who), so everyone's results get marked
    dvPicks(doc).filter(function (p) { return !p.hid; }).concat(doc.due || []).forEach(function (p) {
      if (res[p.ev] || n >= 3) return; var mv = MVD[p.ev], st = Date.parse((mv && mv.start) || p.st) || 0, sb = nl.sb[p.ev], over = sb ? sb.state === "post" : st && Date.now() > st + 2 * 3600000;
      if (!over || (dv.ask[p.ev] && Date.now() - dv.ask[p.ev] < 5 * 60000)) return; dv.ask[p.ev] = Date.now(); n++;
      dvPost({ action: "settle", ev: p.ev, lg: p.lg, wk: wk }, function (err, j) { if (err || !j || !j.done) return; dvAgain(wk); if (state.view === "news") keepScroll(renderNews); });
    });
  }
  // what other people picked on this game, only the ones who have picked
  function dvFriends(o, kind, names) {
    var doc = dvDoc(), me = dvMe(), box = el("div", "dv-fr"), n = 0;
    var mine = dvMine(o.ev, kind); if (mine) { n++; var m = el("p"); m.appendChild(el("i", "me", "You")); m.appendChild(document.createTextNode("You picked " + names[mine])); box.appendChild(m); }
    // 3.207.0 (DJ: "Users shouldn't see other users picks until after the game is completed"): other people's picks on a game
    // show only once it is final
    var done = !!((doc && doc.res) || {})[String(o.ev)] || dvState(o) === "fin";
    dvPicks(doc).forEach(function (p) { if (!done || p.ev !== String(o.ev) || p.k !== kind || p.u === me || !names[p.s]) return; n++; var r = el("p"); r.appendChild(el("i", null, String(p.n || p.u).slice(0, 2))); r.appendChild(document.createTextNode((p.n || p.u) + " picked " + names[p.s])); box.appendChild(r); });
    return n ? box : null;
  }
  function dvPlay(part, title, pts, o, kind, opts, locked, fin) {
    // fin (3.209.0): the game is final; mine is marked right (green) or wrong (red), and the side that won gets a green edge
    var mine = dvMine(o.ev, kind), got = fin && mine && fin.by[kind], ans = fin ? fin.ans[kind] : "";
    var h = el("div", "dv-ph"); h.appendChild(el("span", "dv-play", "PICK")); h.appendChild(el("b", null, title));
    if (got && got.ok === true) h.appendChild(el("span", "dv-verdict ok", "\u2713 Right +" + got.pts)); else if (got && got.ok === false) h.appendChild(el("span", "dv-verdict no", "\u2717 Wrong")); else if (got && fin) h.appendChild(el("span", "dv-verdict", "Push")); else if (pts && !fin) h.appendChild(el("span", "dv-pts", "+" + pts));
    part.appendChild(h);
    var row = el("div", "dv-opts"), names = {};
    opts.forEach(function (op) {
      var hit = got && mine === op[0] && got.ok === true, miss = got && mine === op[0] && got.ok === false;
      names[op[0]] = op[1]; var b = el("button", "dv-opt" + (mine === op[0] ? " on" : "") + (hit ? " hit" : miss ? " miss" : fin && ans === op[0] ? " ans" : "")); b.type = "button"; if (op[3]) b.style.setProperty("--c", op[3]);
      if (hit || miss) b.appendChild(el("i", "dv-mk", hit ? "\u2713" : "\u2717"));
      if (op[2]) b.appendChild(op[2]); b.appendChild(el("span", null, op[1])); if (op[4]) b.appendChild(el("i", "dv-op", "+" + op[4])); b.setAttribute("aria-pressed", mine === op[0] ? "true" : "false");
      if (locked) b.disabled = true; else b.addEventListener("click", function (e) { e.stopPropagation(); if (mine !== op[0]) dvPick(o, kind, op[0]); });
      row.appendChild(b);
    });
    part.appendChild(row); if (locked && !mine) part.appendChild(el("p", "dv-note", fin ? "No pick made." : "Closed when the game started."));
    var fr = dvFriends(o, kind, names); if (fr) part.appendChild(fr);
  }

  // ----- a matchup, drawn the same everywhere: two stacked teams, and on the right the time, channel and line, or the score -----
  function dvSb(o) { if (o.ev && o.lg && (ESPN_URLS[o.lg] || []).length && o.ms && Date.now() > o.ms - 36 * 3600000 && Date.now() < o.ms + 30 * 3600000) { nl.sbWant[o.lg + "|" + nlSbDay(o.ms, 0)] = 1; } return nl.sb[o.ev] || null; }
  // 3.203.0 (DJ: "I want the team ranking to be small and in front of the team name"): the rank is a small number, not "No. 11"
  function dvMatch(o) {
    var sb = dvSb(o), g = o.game, live = sb ? sb.state === "in" : g ? status(g).kind === "live" : false, fin = sb ? sb.state === "post" : (o.as != null && o.as !== ""), sc = sb && sb.a !== "" ? sb : fin ? { a: o.as, h: o.hs, detail: "Final" } : null;
    var m = el("div", "dv-m" + (live ? " live" : fin ? " fin" : "")), left = el("div", "dv-mt");
    // 3.247.1 (DJ: "Manchester United is not the home team"): soccer lists the home team first, like the rest of the app
    (dvSoc(o.lg) ? ["home", "away"] : ["away", "home"]).forEach(function (sd) {
      var a = sd === "away", r = el("div", "dv-tr"), rk = Number(a ? o.ak : o.hk) || 0, nm = el("span", "dv-tn"), full = a ? o.away : o.home;
      r.appendChild(badgeFor(a ? o.aa : o.ha, full, nlHex(a ? o.ac : o.hc)));
      var b = el("b"); if (rk) b.appendChild(el("i", "dv-rk", String(rk))); b.appendChild(document.createTextNode(dvShort(full))); if (dvFav(full, o.lg)) b.appendChild(dvStar()); nm.appendChild(b);
      var rec = dvRecNow(o, a); if (rec) nm.appendChild(el("em", null, rec)); r.appendChild(nm);
      if (sc && (live || fin)) r.appendChild(el("strong", null, String(a ? sc.a : sc.h)));
      left.appendChild(r);
    });
    m.appendChild(left);
    if (live || fin) { var stt = el("div", "dv-st"); stt.appendChild(el("b", live ? "live" : null, live ? (sc && sc.detail) || "Live" : (sc && /^final/i.test(sc.detail || "") ? sc.detail : "Final"))); var tv0 = oneTv(o.tv); if (live && tv0) stt.appendChild(el("span", null, tv0)); m.appendChild(stt); }
    else {
      var rt = el("div", "dv-mr"), st = new Date(o.ms), same = st.toDateString() === new Date().toDateString(); rt.appendChild(el("b", null, nlTime(o.ms)));
      if (!same) rt.appendChild(el("em", null, st.toLocaleDateString("en-US", { weekday: "short" }))); var tv = oneTv(o.tv); if (tv) rt.appendChild(el("span", "dv-tv", tv)); var sg = dvListed(o.ev), ln = sg ? [sg.pts ? (sg.fav === "a" ? o.aa : o.ha) + " -" + sg.pts : "", sg.tot ? "O/U " + sg.tot : ""].filter(Boolean).join(" · ") : sb && sb.line; if (ln) rt.appendChild(el("em", null, ln)); m.appendChild(rt);
    }
    return m;
  }
  // the team's record as of now (Dec 21 review: 7-6 and 9-4 stood beside a final score): of the write-up's, the app's own and the
  // scoreboard's, the one with the most games played. An older day's write-up keeps the records it was written with.
  function dvRecNow(o, a) {
    var best = String((a ? o.ar : o.hr) || ""), n = function (r) { return String(r).split("-").reduce(function (t, x) { return t + (Number(x) || 0); }, 0); };
    if (o.ms > Date.now() - 36 * 3600000) [o.game && o.game[a ? "awayRecord" : "homeRecord"], REC_NOW[recKey(o.lg, a ? o.away : o.home)]].forEach(function (r) { if (r && n(r) > n(best)) best = String(r); });
    return best;
  }
  // words written before a game ended are a preview of it: once it's final they're out of date
  function dvStale(o) { return dvState(o) === "fin" && !(o.as != null && o.as !== ""); }
  // a finished game in the slate's own free words (100-highlights.js), or null when the app doesn't carry the game. Its box score
  // is asked for once; the page is drawn again when the line comes in (bxRedraw, 110-box-score.js).
  function dvEndLine(o) {
    var g = o.game || games().filter(function (y) { return y.league === o.lg && teamMatch(o.away, y.away, o.lg) && teamMatch(o.home, y.home, o.lg); })[0]; if (!g || status(g).kind !== "over") return null;
    var l = hlNode(g); if (!l) { dv.end = dv.end || {}; dv.end[g.id] = 1; bxNeed(g); } return l;
  }
  // "Final: Patriots 23, Chiefs 20", the winner first
  function dvEndScore(o) {
    var sb = nl.sb[o.ev], s = sb && sb.a !== "" ? sb : o.game ? scoreOf(o.game) : null; if (!s || s.a == null || s.a === "") return "";
    var t = [[dvShort(o.away), Number(s.a)], [dvShort(o.home), Number(s.h)]]; if (t[1][1] > t[0][1] || t[0][1] === t[1][1] && dvSoc(o.lg)) t.reverse();
    return "Final: " + t[0][0] + " " + t[0][1] + ", " + t[1][0] + " " + t[1][1];
  }
  function dvState(o) { var sb = nl.sb[o.ev], g = o.game; if (sb ? sb.state === "post" : (o.as != null && o.as !== "")) return "fin"; if (sb ? sb.state === "in" : g ? status(g).kind === "live" : false) return "live"; return o.ms && Date.now() >= o.ms ? "late" : "pre"; }
  // one game with everything about it under one header: the matchup, Claude's read, and its games to play
  // 3.218.0 (DJ: "show up to 6 live matchup cards, same design as on slate page ... Same for today's big games ... Can use the
  // color gradients though"): Home's Live now and big games are the slate's own game card (150-game-row.js), on the two
  // teams' colors. null when the game is not one the app has loaded (the old card is used then).
  // 3.319.0 (DJ, Dec 28, 2026: "What is game of the day today for slate? It should be shown/tagged in the explore page"): the
  // server's one pick for the day (gotd on slates/<day>, scripts/slates.py), the same one the slate's visual uses. The page never
  // picks. Remembered, so browsing another day on the slate doesn't take it off Explore.
  function dvGotd() { if (nw.gd === undefined) { var x = dvGotd0(); if (state.view !== "news") return x; nw.gd = x; } return nw.gd; }   // once a draw (renderNews clears it)
  function dvGotd0() {
    var t = todayInHome(), p = state.date === t && state.slate && state.slate.gotd, g = p && p.id ? games().filter(function (x) { return x.id === p.id; })[0] : null;
    if (g) dv.gotd = { day: t, p: p, g: g };
    return dv.gotd && dv.gotd.day === t ? dv.gotd : null;
  }
  function dvIsGotd(o) {
    if (dvGdWhy(o)) return true; var d = dvGotd(), g = d && d.g; if (!g) return false; if (o.game) return o.game.id === g.id;
    return o.lg === g.league && Math.abs((o.ms || Date.parse(o.start) || 0) - Date.parse(g.start)) < 12 * 3600000 && teamMatch(o.away, g.away, o.lg) && teamMatch(o.home, g.home, o.lg);
  }
  function dvGotdGame() { var d = dvGotd(); if (!d) return null; var o = dvFromGame(d.g); if (state.date !== d.day) o.game = null; return o; }
  // a listed game as the reason reads it: the app's own copy of the game when it is today's, else what the list keeps (gn: ESPN's name for the game, gs: its round)
  function dvGdGame(o) {
    var d = dvGotd(), x = o.ev && dvListed(o.ev) || o;
    if (d && d.g.league === o.lg && teamMatch(o.away, d.g.away, o.lg) && teamMatch(o.home, d.g.home, o.lg) && Math.abs(Date.parse(x.start) - Date.parse(d.g.start)) < 12 * 3600000) return d.g;
    return { league: o.lg, note: x.gn || "", stage: x.gs || "", start: x.start, awayRank: x.ak || 0, homeRank: x.hk || 0 };
  }
  function dvGotdTag(o) { var d = dvGotd(), w = o ? dvGdWhy(o) : "", r = el("div", "dv-gotd"); r.appendChild(el("span", null, "Game of the day")); var y = dv.at ? "" : w ? gotdCard(dvGdGame(o), w) : gotdCard(d.g, d.p.why); if (y) r.appendChild(el("em", null, y)); return r; }
  function dvSlateCard(o) {
    var g = o.game || games().filter(function (y) { return y.league === o.lg && teamMatch(o.away, y.away, o.lg) && teamMatch(o.home, y.home, o.lg); })[0]; if (!g) return null; var r = gameRow(g, "lineup", { peek: true }); r.classList.add("dv-sg");
    r.style.setProperty("--c1", nlHex(o.ac || g.awayColor) || "transparent"); r.style.setProperty("--c2", nlHex(o.hc || g.homeColor) || "transparent");
    var sg = o.ev ? dvList().filter(function (x) { return x.ev === o.ev; })[0] : null; if (sg && sg.tag) { var tg = el("span", "dv-crown", sg.tag);  r.insertBefore(tg, r.firstChild); }
    if (dvIsGotd({ game: g })) {
      // Dec 30, 2026 (DJ: "Repeat info on this game of the day card"): what the tag says isn't said again on the league line or in the corner
      var gt = dvGotdTag(), say = (gt.querySelector("em") || {}).textContent || "", nt = r.querySelector(".g-lg .nt"), rest = say && nt ? gotdRest(g.note, say) : null, ct = r.querySelector(".ctag"); r.insertBefore(gt, r.firstChild);
      if (rest) nt.textContent = noteShort(rest); else if (rest === "") { nt.textContent = info(g).name; r.querySelectorAll(".lgn, .lgt").forEach(function (x) { x.remove(); }); }
      if (say === "Ranked matchup" && ct && ct.textContent === "Ranked") { ct.remove(); r.classList.remove("tagged"); }
    }
    return r;
  }
  // ----- the day's big games (slates/big, scripts/slates.py big_days): five a day, in the Game of the day's own order, the same for everyone
  // (DJ, Dec 29, 2026: "These sections in explore don't make much sense with what is shown"). Today's are the slate's own games. Tomorrow's
  // aren't loaded, so each is made from the list under its own id: teams that meet two days running never show today's score -----
  function dvBigs(day) {
    nwSub("slates/big"); var b = nw.docs["slates/big"], d = b && b.days && b.days[day], own = {}; if (day === state.date) games().forEach(function (g) { own[g.id] = g; });
    return ((d && d.games) || []).map(function (x) {
      var g = own[x.id], id = "rg-big-" + day + "-" + x.id, o; if (g) { o = dvFromGame(g); if (x.ev) o.ev = x.ev; return o; }
      g = RG.games[id] = Object.assign(RG.games[id] || {}, x, { id: id, rg: true }); fixGameColors(g); o = dvFromGame(g); if (x.ev) o.ev = g.rgEv = x.ev;
      if (day === todayInHome()) { o.game = null; o.rg = g; }   // today's while the slate shows another day: Explore's own card has the score
      return o;
    });
  }
  function dvGame(o, kind, kcls, note, text, label, play) {
    var st = dvState(o), c = dvCard("grp" + (st === "live" ? " lv" : ""), nlHex(o.ac), nlHex(o.hc)), p = dvPart(c);
    p.appendChild(dvHead(o.lg, null, "", st === "live" ? "Live" : st === "fin" ? "Final" : kind, st === "live" ? "red" : st === "fin" ? "dim" : kcls, note || o.note || ""));
    // 3.242.0 (DJ): the weather icon, as on every game card; on Explore's own cards it sits in the header, left of the tag (046-weather.js)
    var dwg = o.game || games().filter(function (y) { return y.league === o.lg && teamMatch(o.away, y.away, o.lg) && teamMatch(o.home, y.home, o.lg); })[0], dwx = dwg && st !== "fin" ? wxOf(dwg) : null; if (dwx) { var dk = p.querySelector(".dv-h > .dv-kind"), di = wxIcon(dwx, "dv-wx"); di.setAttribute("role", "img"); di.setAttribute("aria-label", "Weather: " + dwx.say); di.title = dwx.say; if (dk) dk.parentNode.insertBefore(di, dk); else p.querySelector(".dv-h").appendChild(di); }
    var m = dvMatch(o); p.appendChild(m); if (o.game && !(st === "fin" && !play)) { m.classList.add("tap"); m.addEventListener("click", function () { dvGoGame(o.game); }); } else if (o.rg) { m.classList.add("tap"); m.addEventListener("click", function () { dvGoGame(o.rg); }); }
    // 3.217.0 (DJ: "on the make picks tab, I want a quick read on the matchup and a quick preview for each team, shown before the
    // available picks"): the write-up's notes on each Make Picks game (worker/index.js pnotes, by ESPN game): the matchup read
    // takes the place of the preview text, then how each team comes in. Finished games drop them (the result says it all).
    var pn = play && st !== "fin" ? (dv.pn || {})[String(o.ev)] : null, pr = pn && dvClean(pn.read, true), pa = pn && dvClean(pn.a, true), ph = pn && dvClean(pn.h, true);
    // 3.217.1: a note about the write-up itself ("no head-to-head result in the facts") or filler ("on paper") is hidden
    var pnBad = /\b(the facts|in the facts|searches|on paper)\b/i; if (pnBad.test(pr)) pr = ""; if (pnBad.test(pa)) pa = ""; if (pnBad.test(ph)) ph = "";
    if (pr) { text = pr; label = "The matchup"; }
    if (text && dvStale(o)) { text = ""; var el0 = dvEndLine(o); if (el0) p.appendChild(el0); }   // Dec 21 review: a preview never sits under a final score
    if (text) p.appendChild(dvClaude(label || "Why watch", text, true));
    if (pa || ph) {
      var tp = el("div", "dv-tp"); tp.appendChild(el("b", null, "How they come in"));
      (dvSoc(o.lg) ? [[false, ph], [true, pa]] : [[true, pa], [false, ph]]).forEach(function (x) { if (!x[1]) return; var a = x[0], r = el("div", "dv-tpr"); r.style.setProperty("--c1", nlHex(a ? o.ac : o.hc) || "transparent"); var hd = el("div", "dv-tph"); hd.appendChild(badgeFor(a ? o.aa : o.ha, a ? o.away : o.home, nlHex(a ? o.ac : o.hc))); hd.appendChild(el("strong", null, dvShort(a ? o.away : o.home))); r.appendChild(hd); r.appendChild(el("p", null, x[1])); tp.appendChild(r); });
      p.appendChild(tp);
    }
    if (pn && (pr || pa || ph) && pn.w) p.appendChild(el("p", "dv-gen", "Generated by Slate " + nlTime(Date.parse(pn.w))));
    // 3.204.0: three picks, only on the games of the day's list, each closed once the game starts. Soccer: a draw can be picked
    // and there is no spread (ESPN's "spread" there is half a goal, which is just who wins).
    var sg = dvListed(o.ev), lockOn = sg && dvLockEv() === String(o.ev);
    // 3.207.1 (DJ: "If Manchester United is playing, it should ALWAYS be a game of the day for everyone and get a tag saying
    // biggest club in the world"): the server puts the game on the list with its tag (worker/play.js, unitedGame)
    if (sg && sg.tag) { var tg = el("span", "dv-crown", sg.tag); p.insertBefore(tg, m); }
    if (dvIsGotd(o)) p.insertBefore(dvGotdTag(o), m);
    if (sg && o.ev && play) {
      var an = dvShort(o.away), hn = dvShort(o.home), bg = function (a) { return badgeFor(a ? o.aa : o.ha, a ? o.away : o.home, nlHex(a ? o.ac : o.hc)); }, shut = st !== "pre", unit = dvSoc(o.lg) || o.lg === "nhl" ? "goals" : o.lg === "mlb" ? "runs" : "points", x2 = lockOn ? 2 : 1;
      // 3.209.0: a finished game with my picks on it wears the result on the whole card: green all right, red all wrong,
      // both colors split by how many were right, with a banner on top saying it in words
      var fin = null, oc = st === "fin" ? dvOutcome(o, dvDoc()) : null;
      if (oc) { fin = { by: oc.by, ans: { win: dvAnswer("win", oc.r, sg, o.lg), cov: dvAnswer("cov", oc.r, sg, o.lg), ou: dvAnswer("ou", oc.r, sg, o.lg) } }; var nn = oc.right + oc.wrong; if (nn) {
        var cls = !oc.wrong ? "ok" : !oc.right ? "no" : "mix", bn = el("div", "dv-res " + cls); c.classList.add("res", "res-" + cls); c.style.setProperty("--rp", Math.round(100 * oc.right / nn) + "%");
        bn.appendChild(el("i", null, cls === "ok" ? "\u2713" : cls === "no" ? "\u2717" : oc.right + "/" + nn));
        bn.appendChild(el("b", null, cls === "ok" ? (nn === 1 ? "Your pick was right" : "All " + nn + " picks right") : cls === "no" ? (nn === 1 ? "Your pick was wrong" : "All " + nn + " picks wrong") : oc.right + " right, " + oc.wrong + " wrong"));
        bn.appendChild(el("span", null, oc.pts ? "+" + oc.pts : "0 pts")); c.insertBefore(bn, c.firstChild);
      } }
      var wa = dvPay(sg.wa, sg.start) * x2, wh = dvPay(sg.wh, sg.start) * x2, wo = [["a", an, bg(true), nlHex(o.ac), wa], ["h", hn, bg(false), nlHex(o.hc), wh]]; if (sg.soc) { wo.reverse(); wo.splice(1, 0, ["d", "Draw", null, "", dvPay(sg.wd, sg.start, true) * x2]); }
      dvPlay(dvPart(c), "Who wins?", 0, o, "win", wo, shut, fin);
      if (sg.pts && sg.fav) { var fa = sg.fav === "a"; dvPlay(dvPart(c), "Against the spread", DV_PTS.cov * x2, o, "cov", [["y", (fa ? an : hn) + " -" + sg.pts, bg(fa), nlHex(fa ? o.ac : o.hc)], ["n", (fa ? hn : an) + " +" + sg.pts, bg(!fa), nlHex(fa ? o.hc : o.ac)]], shut, fin); }
      if (sg.tot) dvPlay(dvPart(c), "Total " + unit + ": over or under " + sg.tot + "?", DV_PTS.ou * x2, o, "ou", [["o", "Over " + sg.tot, null, ""], ["u", "Under " + sg.tot, null, ""]], shut, fin);
      // the lock: one game a day, its points doubled; it can move until the locked game starts
      var cur = dvLockEv(), curG = cur && cur !== String(o.ev) ? dvListed(cur) : null, stuck = curG && Date.parse(curG.start) <= Date.now(), lp = dv.at && !lockOn ? el("div") : dvPart(c), lb = el("button", "dv-lock" + (lockOn ? " on" : "")); lb.type = "button";
      // 4.9.0 (DJ, Dec 29: "Change the lock button on picks to be more obvious. Once one is selected as the lock, fade out the others"): a
      // padlock and "x2" on the accent; with a lock set the others fade but still work, so the lock can move until its game starts
      if (!lockOn && (cur || shut)) lb.classList.add("off");
      var li = icon("card"), lt = el("span"); li.firstChild.setAttribute("d", "M5.5 11h13v9.5h-13zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11"); lb.appendChild(li); lt.appendChild(el("b", null, lockOn ? "Locked in" : "Lock this game"));
      lt.appendChild(el("em", null, lockOn ? (shut ? "Points on this game count double." : "Points here count double. Tap to take it off.") : shut ? "Closed when the game started." : stuck ? "Your lock is on a game that has started." : curG ? "Your lock is on " + dvVs(curG) + "." : "One a day. Right picks here pay double.")); lb.appendChild(lt); lb.appendChild(el("i", null, "x2"));
      lb.setAttribute("aria-pressed", lockOn ? "true" : "false"); if (shut || stuck) lb.disabled = true; else lb.addEventListener("click", function (e) { e.stopPropagation(); dvLockSet(o); });
      if (lockOn) c.classList.add("locked"); lp.appendChild(lb);
    }
    var g = o.game || o.rg, acts = dvRow(); if (sg && !play && st === "pre") acts.appendChild(dvBtn(dvMine(o.ev, "win") || dvMine(o.ev, "cov") || dvMine(o.ev, "ou") ? "Your picks" : "Make your picks", "more", true, function () { dv.tab = "play"; dv.jump = String(o.ev); renderNews(true); })); if (st === "live" && g && typeof openFeed === "function" && LEAGUES[g.league] && /^(nfl|ncaaf|nba|wnba|ncaam|ncaaw|nhl|mlb|epl)$/.test(g.league)) acts.appendChild(dvBtn("Live feed", "more", true, function () { openFeed(g); }));
    // 3.248.2 (DJ, Dec 13: "Remove the box score button and allow selecting the game to see the full matchup recap"): a
    // finished game off Make Picks has no button; the whole card opens the matchup page, which shows the post-game recap
    if (st === "fin" && !play) { var fg = g || dwg; if (fg) { c.classList.add("tap"); c.setAttribute("role", "button"); c.setAttribute("tabindex", "0"); c.setAttribute("aria-label", "Open the recap: " + dvShort(o.away) + " at " + dvShort(o.home)); c.addEventListener("click", function () { dvGoGame(fg); }); c.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); dvGoGame(fg); } }); } }
    else if (g) acts.appendChild(dvBtn(st === "fin" ? "Box score" : st === "live" ? "Game page" : "Preview", "more", false, function () { dvGoGame(g); }));
    if (acts.childNodes.length) dvPart(c).appendChild(acts);
    return c;
  }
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
      today = M.previews.slice(0, 3).map(function (x) { return { lg: x.lg, team: "", head: x.title || (dvSoc(x.lg) ? dvShort(x.home) + " vs " + dvShort(x.away) : dvShort(x.away) + " at " + dvShort(x.home)), text: x.text }; });
    }
    line = dvClean(line); var okIt = function (x) { x = { lg: x.lg, team: x.team, head: x.head, text: dvClean(x.text) }; return x.head && x.text ? x : null; }; now = now.map(okIt).filter(Boolean); today = today.map(okIt).filter(Boolean);
    if (!line) return;
    var c = el("div", "dv-run" + (dv.run ? " open" : "")), h = el("button", "dv-runh"); h.type = "button"; h.setAttribute("aria-expanded", dv.run ? "true" : "false");
    h.appendChild(el("i")); h.appendChild(el("b", null, dv.run ? "The rundown" : "Top headlines")); if (doc.at) h.appendChild(el("span", null, "Updated " + nlTime(Date.parse(doc.at)))); var ch = icon("more"); h.appendChild(ch);
    h.addEventListener("click", function () { dv.run = !dv.run; keepScroll(renderNews); }); c.appendChild(h);
    if (!dv.run) {
      // 3.222.0 (DJ, Dec 11, of The Athletic's Top Headlines: "I really like this basic bullet point section of top headlines
      // today ... replaces the current paragraph"): the day's top headlines, one plain line each, where the paragraph was.
      // The write-up's own headlines, biggest first: the lead, the story breakdowns, then the newest quick ones. Tap one to read it.
      var seenH = {}, heads = [M.lead].concat(M.stories || [], (M.items || []).filter(function (x) { return !x.free && !((x.kind === "number" || x.kind === "fun") && x.value); }), (M.items || []).filter(function (x) { return x.free; }))
        .filter(function (x) { if (!x || !x.title) return false; var k = nlNorm(x.title); if (seenH[k]) return false; seenH[k] = 1; return true; }).slice(0, 8);
      if (heads.length >= 3) { var ul = el("ul", "dv-heads"); heads.forEach(function (x) { var li = el("li"), a = el(x.url ? "a" : "button", null, x.title); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } else a.type = "button"; dvStoryTap(a, x); li.appendChild(a); ul.appendChild(li); }); c.appendChild(ul); }
      else c.appendChild(el("p", "dv-runl", line));
      var n = now.length + today.length; if (n) { var mo = el("button", "dv-runm", "Tap to read the full rundown."); mo.type = "button"; mo.addEventListener("click", function () { dv.run = true; keepScroll(renderNews); }); c.appendChild(mo); } }
    else {
      var part = function (title, list) {
        if (!list.length) return; c.appendChild(el("h4", c.querySelector("h4") ? "dv-runsec" : null, title));
        list.forEach(function (x) { var it = el("div", "dv-runi"), hd = el("div", "dv-h"), t = x.team ? nwTeam(x.team, x.lg) : null; var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, x.head)); if (t) hd.appendChild(teamBadge(t)); hd.appendChild(nm); hd.appendChild(dvLg(x.lg)); it.appendChild(hd); it.appendChild(el("p", null, x.text)); c.appendChild(it); });   // 3.222.1 (DJ): the headline first, flush left; the team and league tag at the top right
      };
      part("The biggest stories right now", now); part("Happening today", today);   // DJ, Dec 11: a bare "Today" read as stray text; the logo sits before the headline again, the league tag stays right
      if (doc.at) c.appendChild(el("p", "dv-gen", "Generated by Slate " + nlTime(Date.parse(doc.at)) + ". It rewrites itself through the day."));
    }
    wrap.appendChild(c);
  }
  // the top of one of the day's games (DJ, Jan 1, 2027: "Game of the day should be tag on the right top corner. And playoff line or event
  // line should show for all of these games"): league, the write-up's label and the Game of the day tag in one row, then the playoff
  // round or event under it, in the game cards' short words (noteShort). Nothing is said twice; a game without an event has no line
  function dvDayTop(bx, o, tag) {
    var g = o.game || games().filter(function (y) { return y.league === o.lg && teamMatch(o.away, y.away, o.lg) && teamMatch(o.home, y.home, o.lg); })[0], gt = dvIsGotd(o) ? dvGotdTag() : null, say = gt && gt.querySelector("em");
    var lab = o.label || "", ev = (g && noteShort(g.note)) || (say ? say.textContent : ""), ws = function (t) { return String(t).toLowerCase().replace(/college football playoff/g, "cfp").split(/[^a-z0-9]+/).filter(Boolean); };
    var inside = function (a, b) { b = ws(b); return ws(a).every(function (w) { return b.indexOf(w) >= 0; }); };
    if (lab && ev) { if (inside(lab, ev + " game " + dvLgName(o.lg))) lab = ""; else if (inside(ev, lab)) { ev = lab; lab = ""; } }
    var lb = lab ? el("span", "dv-ml", lab) : null;   // beside the tag there is no room for it: it goes under the row
    if (tag || lab || gt) { var r = el("div", "dv-mlr" + (gt ? " gd" : "")); if (tag) r.appendChild(tag); if (lb && !gt) r.appendChild(lb); if (gt) { if (say) say.remove(); r.appendChild(gt); } bx.appendChild(r); if (lb && gt) bx.appendChild(lb); }
    if (ev) bx.appendChild(el("span", "dv-mev", ev));
  }
  // ----- the day's theme: the title over its photo, Claude's paragraph, and the day's games as matchups -----
  // a wide page (the open Duo) cuts a square photo down to a strip with no face in it: ESPN's wide copy of it goes there, the square one when there is none
  // 4.58.1 (DJ, Jan 1, 2027: "The explore header picture glitches when I swipe to that page"): the top photo is saved on the phone (slate-hero:
  // the last two, as a folded and an open Duo use different ones) and made ready just after Slate opens, so it comes in with the page.
  // decoding "sync" keeps it from blinking when the page is shown or redrawn; one that isn't here yet fades in
  var HERO = (function () { try { return JSON.parse(localStorage.getItem("slate-hero") || "{}") || {}; } catch (e) { return {}; } })();
  function dvHero(im, k, src) {
    im.decoding = "sync"; var h = HERO[k]; if (h && /^data:image\/jpeg;base64,/.test(h.d)) { im.src = h.d; return; }
    if (/^https:\/\/a\.espncdn\.com\//.test(src)) im.crossOrigin = "anonymous";   // so the copy can be made
    im.classList.add("hero-in"); im.onload = function () { im.onload = null; im.classList.remove("hero-in"); if (im._next) { im._next = false; nwRedraw(); } setTimeout(function () { dvHeroKeep(im, k); }, 1500); }; im.src = src;
  }
  function dvHeroKeep(im, k) {
    try {
      var cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext("2d").drawImage(im, 0, 0);
      var d = cv.toDataURL("image/jpeg", 0.85); if (d.length > 250000) return; HERO[k] = { d: d, at: Date.now() };
      Object.keys(HERO).sort(function (a, b) { return HERO[b].at - HERO[a].at; }).slice(2).forEach(function (x) { delete HERO[x]; });
      localStorage.setItem("slate-hero", JSON.stringify(HERO));
    } catch (e) {}
  }
  // is this story's photo loaded? If not, it starts loading and the page is drawn again when it's here
  function dvHeroReady(u) { var im = dvThemeImg(u, null); if (!im || im.dead || (im.complete && im.naturalWidth)) return true; im._next = true; return false; }
  setTimeout(function () { Object.keys(HERO).forEach(function (k) { var i = k.indexOf("|"), im = nwImg(k.slice(i + 1), k.slice(0, i)); if (im && im.decode) im.decode().catch(function () {}); }); }, 600);
  function dvThemeImg(u, ph) {
    var one = function () { return nwImg(nwPic(u, 800), "dv-thp", ph); }, w = u.replace(/_\d+x\d+_1-1\./, "_1296x729_16-9.");
    return dvWide() && w !== u ? nwImg(nwPic(w, 800), "dv-thp sq", one) : one();
  }
  // the line under the day's title: why this photo is here (nlPicSays), or which game the two logos are for. A story from an
  // earlier day says its date; with scores hidden, a headline that gives a result is left out
  function dvCap(p, fp, F) {
    p.textContent = ""; if (fp && fp.wait) return;
    if (fp) {
      var say = fp.fin && !state.showScores ? "" : fp.say || "", d = fp.at && !isNaN(Date.parse(fp.at)) ? (homeFmts(), homeFmt.format(new Date(fp.at))) : "", old = d && d < shiftDate(todayInHome(), -1) ? fmtDate(d, { month: "short", day: "numeric" }) : "";
      if (!fp.who && !say) return; p.appendChild(el("i", null, "Photo" + (old ? ", " + old : "") + ": ")); if (fp.who) p.appendChild(el("b", null, fp.who + (say ? ". " : ""))); p.appendChild(document.createTextNode(say)); return;
    }
    var o = dvThemeGame(F), s = o && dvSoc(o.lg), nt = o ? String(o.note || "") : ""; if (!o) return;
    p.textContent = (dvIsGotd(o) ? "Game of the day: " : "") + dvShort(s ? o.home : o.away) + " vs. " + dvShort(s ? o.away : o.home) + (nt && nt.length < 36 ? ", " + nt : "");
  }
  function dvThemeGame(F) { var gs = F.games; return gs.filter(function (g) { return F.main && g.ev === F.main; })[0] || gs.filter(dvIsGotd)[0] || gs[0] || (F.lg ? null : dvGotdGame()); }
  // no photo for the day's card: the two logos of its main game, each on its team's color; no game at all, the league's logo
  function dvThemePh(F) {
    var o = dvThemeGame(F); if (!o) return F.lg ? dvLogoPh({ lg: F.lg }, "dv-thp") : null;
    var d = el("div", "dv-thp dv-ph2"); d.setAttribute("aria-hidden", "true");
    (dvSoc(o.lg) ? ["h", "a"] : ["a", "h"]).forEach(function (s) { var c = nlHex(o[s + "c"]), b = el("span", "dv-phlogo"); if (c) b.style.setProperty("--c1", c); b.appendChild(badgeFor(o[s + "a"], s === "a" ? o.away : o.home, c)); d.appendChild(b); });
    return d;
  }
  function dvTheme(wrap, M) {
    var F = M.page && M.page.feature; if (!F) { dvRundown(wrap, M); return {}; }
    var c = dvCard("grp theme"), hero = el("div", "dv-th"), fp = nlFeaturePic(F, M), cap = el("p", "dv-cap"), ph = function () { dvCap(cap, null, F); return dvThemePh(F); }; dvCap(cap, fp, F); var fi = fp && fp.img ? dvThemeImg(fp.img, ph) : fp && fp.wait ? el("div", "dv-thp") : ph(); if (fi) { hero.classList.add("ph"); hero.appendChild(fi); }
    var tx = el("div", "dv-tht"); tx.appendChild(el("span", null, fmtDate((typeof nwx !== "undefined" && nwx.past) || todayInHome(), { weekday: "long", month: "long", day: "numeric" }))); tx.appendChild(el("h2", null, (F.emoji ? F.emoji + " " : "") + F.title)); tx.appendChild(cap); hero.appendChild(tx); c.appendChild(hero);
    // the lead game is over and the paragraph was written before that: the final score and the slate's own line take its place
    // (Dec 21 review: it still said "The Chiefs host the Patriots" after New England won 23-20)
    var fl = F.games.filter(function (o) { return F.main ? o.ev === F.main : F.games.length === 1; })[0], fe = fl && dvStale(fl) ? dvEndScore(fl) : "";
    if (fe) { var fp1 = dvPart(c), fn = dvEndLine(fl); fp1.classList.add("dv-end"); fp1.appendChild(el("h3", "dv-hl", fe)); if (fn) fp1.appendChild(fn); }
    var ftx = fe ? "" : dvClean(F.text, true); if (ftx) { var p = dvPart(c); p.appendChild(el("p", "dv-tx", ftx)); if (M.doc && M.doc.at) p.appendChild(el("p", "dv-gen", "Updated by Slate " + nlTime(Date.parse(M.doc.at)))); }
    // DJ, Dec 26: Top headlines sit right under the day's headline and write-up; the day's games follow in a card of their own
    wrap.appendChild(c); dvRundown(wrap, M);
    // the Game of the day is always among the day's games: tagged where the write-up put it, or added at the end (a named day's own sport stays first)
    var shown = {}, tg0 = F.games.some(dvIsGotd) ? null : dvGotdGame(), tgs = tg0 ? F.games.concat([tg0]) : F.games;
    if (tgs.length) {
      c = dvCard("grp theme"); wrap.appendChild(c); var gp = dvPart(c), gh = el("div", "dv-h"); var lgs = {}; tgs.forEach(function (o) { lgs[o.lg] = 1; }); var mixed = Object.keys(lgs).length > 1, both = lgs.ncaam && lgs.ncaaw;
      // 3.204.5 (DJ: "the games in sec/acc challenge finale section are not quite clear that they are CBB vs womens"): when the
      // theme's games come from more than one league, each game wears its own league tag, spelled out for men's and women's
      var tagOf = function (o) { return both && o.lg === "ncaam" ? el("span", "dv-lg", "Men's CBB") : both && o.lg === "ncaaw" ? el("span", "dv-lg", "Women's CBB") : dvLg(o.lg); };
      if (!mixed) gh.appendChild(dvLg(F.lg || tgs[0].lg)); var gn = el("span", "dv-hn"); gn.appendChild(el("b", null, "The day's games")); gh.appendChild(gn); gh.appendChild(dvKind(String(tgs.length), "gold")); gp.appendChild(gh);
      tgs.forEach(function (o) { shown[o.ev] = 1; var bx = el("div", "dv-mb"); bx.style.setProperty("--c1", nlHex(o.ac) || "transparent"); bx.style.setProperty("--c2", nlHex(o.hc) || "transparent"); dvDayTop(bx, o, mixed ? tagOf(o) : null); var m = dvMatch(o); bx.appendChild(m); if (o.game) { bx.classList.add("tap"); bx.addEventListener("click", function () { dvGoGame(o.game); }); } gp.appendChild(bx); });
    }
    return shown;
  }
  // ----- headlines: the breaking story big with its photo, then photo tiles two across -----
  function dvBreaking(x) {
    var c = dvCard("grp brk", x.c), a = el(x.url ? "a" : "div", "dv-bk"); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } dvStoryTap(a, x);
    var im = dvPic(x, 800, "dv-ph16"); { var ph = el("div", "dv-phw"); ph.appendChild(im); if (x.kind === "breaking") ph.appendChild(el("span", "dv-flag", "BREAKING")); a.appendChild(ph); }
    var p = el("div", "dv-part"); p.appendChild(dvHead(x.lg, x.t, x.t ? dvShort(x.t.name) : "", dvAgo(x.ms), "dim"));
    p.appendChild(el("h3", "dv-big", x.title)); var bt = dvClean(x.text); if (bt) p.appendChild(el("p", "dv-tx mu", bt)); var bs = dvSrc(x, ""); if (bs) p.appendChild(bs); a.appendChild(p); c.appendChild(a); var slb = slLearnBtn(x); if (slb) c.appendChild(slb); return c;   // 3.262.0: Learn more (208-story-learn.js)
  }
  function dvTile(x) {
    var a = el(x.url ? "a" : "div", "dv-card dv-tile" + (x.c ? " tint" : "")); if (x.c) a.style.setProperty("--c1", x.c); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } dvStoryTap(a, x);
    if (x.img || !x.value) a.appendChild(dvPic(x, 400, "dv-ph43"));
    var b = el("div", "dv-tb"), h = el("div", "dv-h"); h.appendChild(dvLg(x.lg)); if (x.t) h.appendChild(teamBadge(x.t)); var nm = el("span", "dv-hn"); if (x.t) { nm.appendChild(el("b", null, dvShort(x.t.name))); if (dvFav(x.t.name, x.lg)) nm.appendChild(dvStar()); } h.appendChild(nm); if (dvNl(x)) h.appendChild(dvKind("Newsletter", "gold")); b.appendChild(h);
    // 3.203.2 (DJ: "This united and Michigan cards don't read right"): a number card is the figure, then what it counts as its
    // label, then the sentence. Write-ups from before this version wrote the text as the rest of a sentence the figure
    // starts ("25" / "Come with seven rebounds..."), so a text that opens on a verb gets the figure back in front of it.
    if (x.value) { b.appendChild(el("strong", "dv-num", x.value)); b.appendChild(el("h4", "dv-numl", String(x.title).replace(/\bNo\. ?\d{1,2} (?=[A-Z])/g, ""))); if (x.text) { var half = /^(is|are|was|were|come|comes|came|go|goes|went|make|makes|made|mark|marks|tie|ties|lead|leads|rank|ranks|stand|stands|sit|sits|has|have|had|separate|separates|belong|belongs)\b/i.test(x.text), tp = el("p", "dv-tx mu"), xt = dvClean(x.text); if (half) { tp.appendChild(el("b", null, x.value + " ")); tp.appendChild(document.createTextNode(x.text.charAt(0).toLowerCase() + x.text.slice(1))); } else tp.textContent = xt; b.appendChild(tp); } }
    // 3.204.0 (DJ: "can you do more than just show the headline? Can you do a short summary for each"): the first sentence or
    // two of the write-up's own summary (ESPN's own line for a headline Claude has not written up yet, without its teaser
    // sentences: questions, exclamations, "we"), never a repeat of the headline
    else { b.appendChild(el("h4", null, x.title)); var sm = dvSents(dvClean(x.text)); if (x.free) sm = sm.filter(function (q) { return !/[?!]$/.test(q) && !/\b(we|we're|we'll|we've|our|us|I|my|here's|here are)\b/i.test(q); }); var sum = sm[0] || ""; if (sum && sum.length < 90 && sm[1]) sum += " " + sm[1]; if (sum && nlNorm(sum) !== nlNorm(x.title)) b.appendChild(el("p", "dv-tx mu", sum)); }
    var sg = dvSrc(x, dvAgo(x.ms)), slb = slLearnBtn(x); if (slb) sg.appendChild(slb); b.appendChild(sg); a.appendChild(b); return a;
  }
  // 3.243.4 (DJ, Dec 12, the unfolded Duo sideways: "Tiles ... are too big. The pictures are too big and it's not using the
  // screen real estate well"): on a wide page (700 points and up) the photo tiles run three across and game cards two
  // across (dvGrid); the photo sizes for it are in 103-news-front.css under the same width.
  function dvWide() { return (nw.w || window.innerWidth) >= 700; }
  // 3.248.2 (DJ, Dec 13: "Align the stats/numbers shown here so it's easier to follow and see them all while scrolling"): tiles
  // side by side share their rows (CSS subgrid, .dv-two in 103-news-front.css): photo, header, figure or headline, label, text,
  // source line, so the numbers and headlines sit level across a row. Tiles of a kind go together (number cards with number
  // cards, photo tiles with photo tiles) where the list allows; a photoless tile beside a photo tile gets its team's logo on
  // the team color in the photo's place (dvLogoPh), so its figure still lines up with the other's.
  function dvKey(x) { return (x.value ? "n" : "s") + (x.img ? "p" : ""); }
  function dvRows(list, n) {
    var left = list.slice(), out = [];
    while (left.length) { var row = [left.shift()], k = dvKey(row[0]); for (var j = 0; j < left.length && row.length < n; ) { if (dvKey(left[j]) === k) row.push(left.splice(j, 1)[0]); else j++; } while (row.length < n && left.length) row.push(left.shift()); out.push(row); }
    return out;
  }
  // a story's picture: its photo, else (or when the photo won't load) its team's logo, else its league's
  function dvPic(x, w, cls) { var ph = function () { return dvLogoPh(x, cls); }; return x.img ? nwImg(nwPic(x.img, w), cls, ph) : ph(); }
  function dvLogoPh(x, cls) { var d = el("div", (cls || "dv-ph43") + " dv-phlogo"), lg = function () { return dvLg(x.lg); }; if (x.c) d.style.setProperty("--c1", x.c); var nl = dvNl(x); if (nl) { d.classList.add("nled"); d.appendChild(el("em", null, "Newsletter")); d.appendChild(el("b", null, nl)); } else if (x.t) d.appendChild(teamBadge(x.t)); else d.appendChild(AG_LOGO[x.lg] ? nwImg("https://a.espncdn.com/combiner/i?img=/i/" + (themeIsDark() && AG_LOGO_DARK[x.lg] || AG_LOGO[x.lg]) + ".png&w=200&h=200", "dv-lgim", lg) : lg()); d.setAttribute("aria-hidden", "true"); return d; }
  function dvPairs(wrap, list) { var n = dvWide() ? 3 : 2; dvRows(list, n).forEach(function (row) { var g = el("div", "dv-two" + (row.length === 1 ? " one" : "") + (n === 3 && row.length > 1 ? " three" : "")), pic = row.length > 1 && row.some(function (x) { return !!x.img; }); row.forEach(function (x) { var t = dvTile(x); if (pic && !t.querySelector(".dv-ph43")) t.insertBefore(dvLogoPh(x), t.firstChild); g.appendChild(t); }); wrap.appendChild(g); }); }
  function dvGrid(wrap, cards) { if (!dvWide() || cards.length < 2) { cards.forEach(function (c) { wrap.appendChild(c); }); return; } var g = el("div", "dv-grid"); cards.forEach(function (c) { g.appendChild(c); }); wrap.appendChild(g); }
  // a story with Claude's short version under its photo
  function dvStory(x) {
    var c = dvCard("grp", x.c), a = el(x.url ? "a" : "div", "dv-bk"); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } dvStoryTap(a, x);
    a.appendChild(dvPic(x, 800, "dv-ph16"));
    var p = el("div", "dv-part"); p.appendChild(dvHead(x.lg, x.t, x.t ? dvShort(x.t.name) : "", x.tag || "Story", "blue", dvAgo(x.ms))); p.appendChild(el("h3", "dv-hl", x.title));
    if (x.text) p.appendChild(dvClaude("The short version", x.text)); var wy = dvClean(x.why); if (wy) p.appendChild(el("p", "dv-tx mu", wy)); var ss = dvSrc(x, ""); if (ss) p.appendChild(ss); a.appendChild(p); c.appendChild(a); c.appendChild(scSlot(x, "dv-sc")); var slb = slLearnBtn(x); if (slb) c.appendChild(slb); return c;
  }

  // ----- the games section and tab: your score, the leaderboard, what is open, what was settled, the rules -----
  function dvRec(r) { return r[0] + "-" + r[1]; }
  // your record since the games began: every week added up, by kind of pick
  function dvStats(all, who) {
    var me = dvMe(), id = who || me, i = -1; all.forEach(function (r, k) { if (r.u === id) i = k; }); if (i < 0) return null; var r = all[i], own = id === me;
    var c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", own ? "YOU" : String(r.n).slice(0, 3))); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, own ? "Your record" : r.n + "'s record")); nm.appendChild(el("em", null, "All time")); h.appendChild(nm); h.appendChild(dvKind("Stats", "gold")); c.appendChild(h);
    var g = el("div", "dv-me3"), cell = function (big, small) { var d = el("div"); d.appendChild(el("b", null, big)); d.appendChild(el("span", null, small)); g.appendChild(d); };
    cell(String(r.pts), "Points"); cell(r.right + "-" + r.wrong, "Right-wrong"); cell(dvPctTx(r), "Picks right"); c.appendChild(g);
    [["Winners", dvRec(r.win)], ["Against the spread", dvRec(r.cov)], ["Over/under", dvRec(r.ou)], ["Perfect nights", String(r.nights)], ["Winners sweeps", String(r.sweeps)], ["Best week", r.best + " points"], ["Weeks won", r.done ? r.won + " of " + r.done + " finished" : "-"]].forEach(function (x) { var d = el("div", "dv-rs"); var n = el("span", "nm"); n.appendChild(el("b", null, x[0])); d.appendChild(n); d.appendChild(el("strong", "dv-sv", x[1])); c.appendChild(d); });
    return c;
  }
  // the leaderboard. pick (Today only): tapping a person opens their By week. who: the person whose results are on screen, lit;
  // on By week and All time the names row on top (dvWhoRow) is the one place to switch, so rows there are not buttons
  function dvBoard(rows, sub, pick, who) {
    var me = dvMe(), c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", "ALL")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "Leaderboard")); nm.appendChild(el("em", null, sub)); h.appendChild(nm); h.appendChild(dvKind("Games", "gold")); c.appendChild(h);
    if (!rows.length) { c.appendChild(el("p", "dv-tx mu", "No picks from you or your friends yet.")); return c; }
    rows.forEach(function (r, i) {
      if (rows.length > 12 && i >= 10 && !dv.rowsAll && r.u !== me && r.u !== who) return;
      var sel = who === r.u, d = el(pick ? "button" : "div", "dv-lb" + (r.u === me ? " me" : "") + (sel ? " dv-on" : ""));
      if (pick) { d.type = "button"; d.addEventListener("click", function () { dv.who = r.u === me ? "" : r.u; dv.pv = "week"; dv.bw = ""; renderNews(true); window.scrollTo(0, 0); }); }
      d.appendChild(el("b", "rk", String(i + 1))); d.appendChild(el("i", null, String(r.n).slice(0, 2))); var n = el("span", "nm"); n.appendChild(el("b", null, r.n + (r.u === me ? " (you)" : ""))); n.appendChild(el("em", null, r.right + "-" + r.wrong + (r.open ? " \u00b7 " + r.open + " open" : "") + (r.nights ? " \u00b7 " + r.nights + " \u2605" : ""))); d.appendChild(n); var bar = el("span", "bar"); bar.style.width = Math.round(8 + 52 * Math.max(0, r.pts) / Math.max(1, rows[0].pts)) + "px"; d.appendChild(bar); var pt = el("strong", null, String(r.pts)); pt.appendChild(el("small", null, "pts")); d.appendChild(pt); c.appendChild(d); });
    if (rows.length > 12) { var mr = dvRow(); mr.appendChild(dvBtn(dv.rowsAll ? "Show fewer" : "Show all " + rows.length, "", false, function () { dv.rowsAll = !dv.rowsAll; keepScroll(renderNews); })); c.appendChild(mr); }
    // 3.224.0 (DJ, Dec 11: "Think it says based on percentage when that's not true"): the board ranks by points only (3.219.0)
    c.appendChild(el("p", "dv-note", "Ranked by points. Underdogs pay more than favorites, so the most right picks doesn't always lead." + (rows.some(function (r) { return r.nights; }) ? " \u2605 counts perfect nights." : "") + (pick && rows.length > 1 ? " Tap a person to see their weeks." : "")));
    if (rows.length === 1 && rows[0].u === me) c.appendChild(el("p", "dv-note", "Only your friends show here. To add someone, tap the two-people button on Today's Slate. They'll show up once they say yes and make a pick."));
    return c;
  }
  // 3.325.0 (DJ, Dec 29: "It's difficult to view how I did on my picks over the week and by week"): results have their own
  // views on Make Picks (dv.pv: today, week, all). By week = every week side by side as bars (dvWeekBars), then the chosen
  // week: totals, by kind of pick, and one row a day that opens to its games (dvBreakdown). Picks on games that aren't final
  // stay hidden for other people (DJ, Dec 2), shown only as a count.
  function dvStatDoc() { return nw.docs[dvPath("stats")]; }  // comes with every week (dvDoc)
  function dvWeekName(wk) { var e = new Date(wk + "T12:00:00Z"); e.setUTCDate(e.getUTCDate() + 6); e = e.toISOString().slice(0, 10); return fmtDate(wk, { month: "short", day: "numeric" }) + " \u2013 " + fmtDate(e, e.slice(5, 7) === wk.slice(5, 7) ? { day: "numeric" } : { month: "short", day: "numeric" }); }
  function dvWeeks() { var st = dvStatDoc(), out = Object.keys((st && st.w) || {}), cur = dvWeek(Date.now()); if (out.indexOf(cur) < 0) out.push(cur); return out.sort(); }
  function dvNth(i) { return ["1st", "2nd", "3rd"][i] || (i + 1) + "th"; }
  // one finished week's board from the kept totals (this week's is scored from its picks)
  function dvWeekRows(wk, rows) {
    if (wk === dvWeek(Date.now())) return rows; var st = dvStatDoc(), w = (st && st.w && st.w[wk]) || {};
    return dvSort(Object.keys(w).map(function (id) { var r = w[id] || {}; return { u: id, n: r.n || id, pts: r.pts || 0, right: r.r || 0, wrong: r.w || 0, nights: dvKept(r).nights }; }));
  }
  function dvCells(list) { var g = el("div", "dv-me3"); list.forEach(function (x) { var d = el("div"); d.appendChild(el("b", null, x[0])); d.appendChild(el("span", null, x[1])); g.appendChild(d); }); return g; }
  function dvWhoHead(title, sub, own, name) { var h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", own ? "YOU" : String(name).slice(0, 3))); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, title)); nm.appendChild(el("em", null, sub)); h.appendChild(nm); return h; }
  // 3.328.2 (DJ, Dec 29: tapping a person on the leaderboard at the bottom to change the stats above it was confusing): whose
  // results these are, picked on top; everything under it is that person's. You first, then the all-time order.
  function dvWhoRow(all, who) {
    var me = dvMe(), row = el("div", "dv-lgrow dv-whos"); row.setAttribute("role", "group"); row.setAttribute("aria-label", "Whose results"); row.appendChild(el("em", null, "Results for"));
    // with more than four friends: the top three (and whoever is picked), then More for everyone
    var list = all.filter(function (r) { return r.u !== me; }), cut = list.length > 4 && !dv.whoAll, few = cut ? list.filter(function (r, i) { return i < 3 || r.u === who; }) : list;
    var add = function (n, on, fn) { var b = el("button", "csp-c dv-lgc" + (on ? " on" : "")); b.type = "button"; b.appendChild(el("span", null, n)); b.addEventListener("click", fn); row.appendChild(b); return b; };
    [{ u: me, n: "You" }].concat(few).forEach(function (r) { var on = r.u === who; add(r.n, on, function () { dv.whoAll = false; dv.who = r.u === me ? "" : r.u; keepScroll(renderNews); }).setAttribute("aria-pressed", on ? "true" : "false"); });
    if (list.length > 4) add(cut ? "More" : "Less", false, function () { dv.whoAll = cut; keepScroll(renderNews); }).setAttribute("aria-expanded", cut ? "false" : "true");
    return row;
  }
  function dvWeekBars(who, name, wk, rows) {
    var own = who === dvMe(), ws = dvWeeks(), wi = Math.max(0, ws.indexOf(wk)), n = dvWide() ? 8 : 5, from = Math.min(wi, Math.max(0, ws.length - n)), top = 1;
    var c = dvCard(); c.appendChild(dvWhoHead(own ? "Your weeks" : name + "'s weeks", "Points each week", own, name));
    var go = function (to) { dv.bw = to; keepScroll(renderNews); };
    var list = ws.slice(from, from + n).map(function (w) { var b = dvWeekRows(w, rows), i = -1; b.forEach(function (r, k) { if (r.u === who) i = k; }); var r = i < 0 ? null : b[i]; if (r && r.pts > top) top = r.pts; return { wk: w, r: r, i: i, n: b.length }; });
    var g = el("div", "dv-wbs"); g.style.setProperty("--n", Math.max(4, list.length));
    list.forEach(function (x) {
      var r = x.r, b = el("button", "dv-wb"), on = x.wk === wk, d = fmtDate(x.wk, { month: "short", day: "numeric" }); b.type = "button"; if (on) b.setAttribute("aria-current", "true");
      b.setAttribute("aria-label", dvWeekName(x.wk) + ": " + (r ? r.pts + " points, " + r.right + " right, " + r.wrong + " wrong" + (x.n > 1 ? ", " + dvNth(x.i) : "") : "no picks"));
      var t = el("span", "t"); t.appendChild(el("b", null, r ? String(r.pts) : "-")); var bar = el("i"); bar.style.height = Math.round(r ? 4 + 60 * r.pts / top : 2) + "px"; t.appendChild(bar); b.appendChild(t);
      b.appendChild(el("strong", null, x.wk === dvWeek(Date.now()) ? "Now" : d)); b.appendChild(el("em", null, r ? r.right + "-" + r.wrong : "")); b.appendChild(el("em", null, r && x.n > 1 ? dvNth(x.i) : ""));
      b.addEventListener("click", function () { go(x.wk); }); g.appendChild(b);
    });
    c.appendChild(g);
    var nav = el("div", "dv-wk"), mk = function (tx, to, lab) { var b = el("button", "dv-wkb", tx); b.type = "button"; b.setAttribute("aria-label", lab); if (!to) b.disabled = true; else b.addEventListener("click", function () { go(to); }); return b; };
    nav.appendChild(mk("\u2039", ws[wi - 1], "Week before")); nav.appendChild(el("span", null, dvWeekName(wk))); nav.appendChild(mk("\u203a", ws[wi + 1], "Week after")); c.appendChild(nav);
    return c;
  }
  function dvPickWhat(p) { return p.k === "cov" ? (p.s === "y" ? (p.f === "a" ? p.aa : p.ha) + " -" + p.pts : (p.f === "a" ? p.ha : p.aa) + " +" + p.pts) : p.k === "ou" ? (p.s === "o" ? "Over " : "Under ") + p.t : p.k === "live" ? "Live call, " + (p.s === "a" ? p.aa : p.ha) : p.s === "d" ? "Draw" : (p.s === "a" ? p.aa : p.ha) + " to win"; }
  // a finished game for the past picks cards: league, both teams' logos and the final score, the winner bold; soccer home first
  function dvScoreLine(p, r, lk) {
    var g = el("div", "dv-psl"), soc = dvSoc(p.lg), sides = soc ? ["h", "a"] : ["a", "h"], ra = Number(r.a), rh = Number(r.h);
    g.appendChild(dvLg(p.lg));
    sides.forEach(function (sd, i) {
      var ab = String((sd === "a" ? p.aa : p.ha) || "?"), sc = sd === "a" ? r.a : r.h, won = sd === "a" ? ra > rh : rh > ra, t = el("span", "tm" + (won ? " w" : ra === rh ? "" : " l"));
      var bd = badgeFor(ab, dvTeamName(p.lg, ab, sd === "a" ? p.an : p.hn)); bd.setAttribute("aria-hidden", "true");
      if (i) { t.appendChild(el("b", "sc", String(sc))); t.appendChild(el("span", "ab", ab)); t.appendChild(bd); } else { t.appendChild(bd); t.appendChild(el("span", "ab", ab)); t.appendChild(el("b", "sc", String(sc))); }
      g.appendChild(t); if (!i) g.appendChild(el("span", "dash", "\u2013"));
    });
    if (lk) g.appendChild(el("span", "lk", "Lock x2"));
    return g;
  }
  // a team's full name from its abbreviation, for its logo: the pick's own name (saved since 3.333.0), else the app's team
  // list for that league, else the abbreviation, which draws the plain colored chip
  var DV_TL = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", wnba: "WNBA", epl: "Premier League", mls: "MLS", laliga: "La Liga", seriea: "Serie A", bundesliga: "Bundesliga", ligue1: "Ligue 1", ncaaf: "College", ncaam: "College", ncaaw: "College" };  // the team list's league names
  function dvTeamName(lg, ab, nm) {
    if (nm) return nm; var tl = DV_TL[lg] || "", u = String(ab || "").toUpperCase(), hit = u && tl && typeof teamIndex === "function" ? teamIndex().filter(function (t) { return t.lg === tl && String(t.abbr || "").toUpperCase() === u; }) : [];
    return hit.length === 1 ? hit[0].name : ab;  // two teams with one abbreviation: no guess, the plain chip
  }
  function dvLgName(lg) { return LEAGUES[lg] ? LEAGUES[lg].tag || LEAGUES[lg].name : String(lg || "").toUpperCase(); }
  // the chosen week: totals, by kind, then a row a day; a day opens to its games, each pick with what it paid and why
  function dvBreakdown(doc, me, name, wk) {
    var own = me === dvMe(), res = (doc && doc.res) || {}, locks = dvLocks(doc), all = dvPicks(doc).filter(function (p) { return p.u === me; }), KO = ["win", "live", "cov", "ou"];
    var c = dvCard(); c.appendChild(dvWhoHead(own ? "Your week" : name + "'s week", dvWeekName(wk), own, name));
    if (!doc) {
      var q = dv.bd[wk], bad = q && q.err && !q.busy; c.appendChild(el("p", "dv-tx mu", !slatePass() ? "Log in to make picks." : bad ? "Couldn't load this week." : "Loading this week\u2026"));
      if (bad) { var tr = dvRow(); tr.appendChild(dvBtn("Try again", "", false, function () { dvAgain(wk); keepScroll(renderNews); })); c.appendChild(tr); } return c;
    }
    var bd = dvScore(doc), at = -1; bd.forEach(function (r, k) { if (r.u === me) at = k; });
    if (at < 0) { c.appendChild(el("p", "dv-tx mu", (own ? "You didn't" : name + " didn't") + " make picks this week.")); return c; }
    var row = bd[at];
    c.appendChild(dvCells([[String(row.pts), "Points"], [row.right + "-" + row.wrong, "Right-wrong"], bd.length > 1 ? [dvNth(at), "of " + bd.length + " players"] : [dvPctTx(row), "Picks right"]]));
    c.appendChild(dvCells([[dvRec(row.win), "Winners"], [dvRec(row.cov), "Spread"], [dvRec(row.ou), "Over/under"]])).classList.add("sm");
    var done = all.filter(function (p) { return res[p.ev]; }).sort(function (a, b) { return String(a.st).localeCompare(String(b.st)) || String(a.ev).localeCompare(String(b.ev)) || KO.indexOf(a.k) - KO.indexOf(b.k); });
    if (!done.length) c.appendChild(el("p", "dv-tx mu", "No finished games yet this week."));
    // 3.333.0 (Drew's feedback, Dec 29: "I would like a better picture way to look back at my old picks and see how they did"):
    // a card a day, newest first, always open: each game with both logos and the final score, then each pick as a green or red
    // chip with what it paid. Two or more leagues in the week get a league row on top (dv.blg); it only hides games, so a
    // day's record and points then count the games shown, and a day's bonus shows on All only.
    var lgs = []; done.forEach(function (p) { if (lgs.indexOf(p.lg) < 0) lgs.push(p.lg); });
    var blg = lgs.indexOf(dv.blg) >= 0 ? dv.blg : "";
    if (lgs.length > 1) {
      var lr = el("div", "dv-lgrow dv-whos dv-pls"); lr.setAttribute("role", "group"); lr.setAttribute("aria-label", "League");  // the same chips as the names row above
      [""].concat(lgs).forEach(function (lg) { var b = el("button", "csp-c dv-lgc" + (lg === blg ? " on" : "")); b.type = "button"; b.appendChild(el("span", null, lg ? dvLgName(lg) : "All")); b.setAttribute("aria-pressed", lg === blg ? "true" : "false"); b.addEventListener("click", function () { dv.blg = lg; keepScroll(renderNews); }); lr.appendChild(b); });
      c.appendChild(lr);
    }
    var days = {}; done.forEach(function (p) { if (blg && p.lg !== blg) return; var dk = dvPkDay(p, res); (days[dk] = days[dk] || []).push(p); });
    Object.keys(days).sort().reverse().forEach(function (dk) {
      var list = days[dk], wn = 0, wok = 0, an = 0, ok = 0, no = 0, sum = 0, ms = el("span", "dv-mks"), body = el("div", "dv-pdb"), ev = "", tile = null, chips = null; ms.setAttribute("aria-hidden", "true");
      list.forEach(function (p) {
        var rt = dvRight(p, res), r = res[p.ev], lk = !!locks[p.u + "|" + p.ev], pts = rt === true ? dvWorth(p, locks) : 0; sum += pts; if (rt === true) ok++; else if (rt === false) no++;
        if (p.k === "win" && rt === true) wok++;
        ms.appendChild(el("i", rt === true ? "ok" : rt === false ? "no" : ""));
        if (p.ev !== ev) { ev = p.ev; tile = el("div", "dv-pg" + (lk ? " lk" : "")); tile.appendChild(dvScoreLine(p, r, lk)); chips = el("div", "dv-pcs"); tile.appendChild(chips); body.appendChild(tile); }
        var cp = el("span", "dv-pc " + (rt === true ? "ok" : rt === false ? "no" : "px")); cp.appendChild(el("i", null, rt === true ? "\u2713" : rt === false ? "\u2717" : "\u2013"));
        cp.appendChild(el("b", null, dvPickWhat(p))); cp.appendChild(el("em", null, rt === true ? "+" + pts : rt === null ? (p.k !== "live" && p.st && Date.parse(p.at) >= Date.parse(p.st) ? "too late" : "push") : "0"));
        cp.setAttribute("aria-label", dvPickWhat(p) + ", " + (rt === true ? "right, " + pts + " points" : rt === false ? "wrong" : "no points")); chips.appendChild(cp);
      });
      all.forEach(function (p) { if (dvPkDay(p, res) === dk) { an++; if (p.k === "win") wn++; } });
      var bn = blg ? "" : dvBonus(dk, { n: wn, ok: wok, all: an, right: ok }), pn = bn === "night"; if (bn) { sum += DV_PTS[bn]; var pnc = el("div", "dv-pg pn"); pnc.appendChild(el("b", null, pn ? "\u2605 Perfect night" : "Winners sweep")); pnc.appendChild(el("span", null, pn ? "All " + an + " picks right" : "All " + wn + " winners right")); pnc.appendChild(el("em", null, "+" + DV_PTS[bn])); body.appendChild(pnc); }
      var day = el("div", "dv-pd"), h = el("div", "dv-pdh"), nm = el("span", "nm");
      nm.appendChild(el("b", null, fmtDate(dk, { weekday: "short", month: "short", day: "numeric" }))); nm.appendChild(ms); h.appendChild(nm);
      h.appendChild(el("span", "rc", ok + "-" + no + (pn ? " \u2605" : ""))); var pt = el("strong", null, String(sum)); pt.appendChild(el("small", null, "pts")); h.appendChild(pt);
      day.appendChild(h); day.appendChild(body); c.appendChild(day);
    });
    var left = all.length - done.length, note = []; if (done.length) note.push("Newest day first. Green picks were right, red were wrong." + (row.nights ? " \u2605 is a perfect night, +" + DV_PTS.night + "." : "")); if (left) note.push(left + (left === 1 ? " pick" : " picks") + " on games still to finish" + (own ? "." : ", shown once each game is final."));
    if (note.length) c.appendChild(el("p", "dv-note", note.join(" ")));
    return c;
  }
  // one card of By week or All time: if it can't be drawn it says so and why, and the cards under it still show
  function dvTry(wrap, fn) {
    var c; try { c = fn(); } catch (e) { c = dvCard(); c.appendChild(el("p", "dv-tx mu", "This part couldn't be shown.")); c.appendChild(el("p", "dv-note", String((e && e.message) || e).slice(0, 140))); }
    if (c) wrap.appendChild(c);
  }
  function dvRules() {
    var c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", "ALL")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "How it works")); h.appendChild(nm); h.appendChild(dvKind("Rules", "gold")); c.appendChild(h);
    c.appendChild(el("p", "dv-tx", "Points by the line, the scale the Bochner Pool uses: a right pick on an underdog pays more than one on a favorite, using ESPN's line when the game goes on the list. Most points wins the board. A wrong or skipped pick scores 0."));
    [["+2", "Who wins: a big favorite"], ["+3", "Who wins: a small favorite or a toss-up"], ["+4", "Who wins: a small underdog"], ["+5", "Who wins: a big underdog, or a draw in soccer"], ["+3", "Against the spread. A push scores nothing"], ["+3", "Over or under the total"], ["x2", "Your lock: one game a day where every pick's points count double"], ["+" + DV_PTS.night, "Perfect night: every pick you make in a day is right, with at least " + DV_NIGHT + " picks"], ["+" + DV_PTS.sweep, "Winners sweep: every Who wins pick in a day is right, with at least " + DV_SWEEP + ". A perfect night pays its bonus instead"]].forEach(function (x) { var d = el("div", "dv-rs"); d.appendChild(el("span", "dv-pts", x[0])); var n = el("span", "nm"); n.appendChild(el("b", null, x[1])); d.appendChild(n); c.appendChild(d); });
    c.appendChild(el("p", "dv-tx mu", "Each team's button shows what it pays. A big favorite or underdog is one the line has at more than about -165 or +140, close to a 3-point spread in the NFL. Everyone gets the same games each day, up to five of the day's best, with College Football Playoff games first. A pick or the lock can be changed until the game starts. Other people's picks on a game show once it is final. The weekly board starts over every Monday, and every week counts toward the all-time board. Games before Dec 6 were scored on the old scale and count on this one."));
    return c;
  }

  // 4.6.0 (DJ, Dec 29, of Drew's feedback: "easily wants to be able to go back to yesterday and see how his picks did, maybe same look as
  // the grid that you see right away"): Yesterday and earlier days open in the same card and the same grid (dvPast)
  function dvVs(g) { return g.soc ? dvShort(g.home) + " vs " + dvShort(g.away) : dvShort(g.away) + " at " + dvShort(g.home); }
  // ----- Submit (4.9.0, DJ, Dec 29: "Remind users to select a lock if they fill out their picks and submit. They still can submit without one,
  // but get a reminder. Same for if they don't make one of their 15 picks"). Every pick is saved the moment it's tapped, so Submit
  // never holds anything back: it checks the card once and says it's in. Remembered for the day on this phone.
  function dvLeft() {
    var now = Date.now(), out = []; dvList().forEach(function (g) {
      if (Date.parse(g.start) <= now) return; var k = [];   // a game that has started can't be picked, so it isn't missing
      if (!dvMine(g.ev, "win")) k.push("winner"); if (g.pts && g.fav && !dvMine(g.ev, "cov")) k.push("spread"); if (g.tot && !dvMine(g.ev, "ou")) k.push("over/under"); out.push({ g: g, k: k });
    }); return out;
  }
  function dvSubmit() {
    if (!slatePass()) { toast("Log in to make picks"); return; }
    if (Object.keys(dv.busy).length) { toast("Still saving your last pick. Try again in a second."); return; }
    var open = dvLeft(), miss = open.filter(function (x) { return x.k.length; }), n = miss.reduce(function (t, x) { return t + x.k.length; }, 0), noLock = !dvLockEv() && open.length;
    var bd = el("div", "sheet-backdrop"), shut = function () { bd.remove(); document.removeEventListener("keydown", esc); }, esc = function (e) { if (e.key === "Escape") shut(); };
    var send = function () { shut(); try { localStorage.setItem("slate-picks-sub", dvDay()); } catch (e) {} toast("Picks submitted"); keepScroll(renderNews); };
    if (!n && !noLock) { send(); return; }
    bd.id = "sheet-dvs"; bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "dvs-t"); bd.addEventListener("click", function (e) { if (e.target === bd) shut(); });
    var sh = el("div", "sheet dv-sub"), t = el("h3", null, n ? n + (n === 1 ? " pick" : " picks") + " left" + (noLock ? ", and no lock" : "") : "No lock yet"); t.id = "dvs-t"; sh.appendChild(t);
    miss.forEach(function (x) { var p = el("p"); p.appendChild(el("b", null, dvVs(x.g))); p.appendChild(document.createTextNode(x.k.join(", "))); sh.appendChild(p); });
    if (noLock) { var l = el("p"); l.appendChild(el("b", null, "Your lock")); l.appendChild(document.createTextNode("Lock one game and its points count double.")); sh.appendChild(l); }
    var row = dvRow(); row.appendChild(dvBtn("Submit anyway", "", false, send));
    row.appendChild(dvBtn(n ? "Finish picks" : "Choose a lock", "", true, function () { shut(); var c = document.getElementById("dv-g-" + (miss[0] || open[0]).g.ev); if (!n && c) c = c.querySelector(".dv-lock"); if (c) c.scrollIntoView({ block: n ? "start" : "center", behavior: "smooth" }); }));
    sh.appendChild(row); bd.appendChild(sh); document.body.appendChild(bd); document.addEventListener("keydown", esc); void bd.offsetWidth; bd.classList.add("open"); row.lastChild.focus({ preventScroll: true });
  }
  function dvSubCard() {
    var done = ""; try { done = localStorage.getItem("slate-picks-sub"); } catch (e) {} done = done === dvDay();
    var c = dvCard("me"), n = dvLeft().reduce(function (t, x) { return t + x.k.length; }, 0);
    c.appendChild(el("p", "dv-tx", done ? "Your picks are in. You can change them until each game starts." : "Picks save as you tap them. You can change them until each game starts.")); var rw = dvRow(); rw.appendChild(dvBtn(done ? (n ? "Submit again" : "Submitted") : "Submit picks", done && !n ? "check" : "", !done, dvSubmit)); c.appendChild(rw); return c;
  }
  // confetti over yesterday's picks (DJ, Dec 29: "When a user goes to yesterday's picks and was positive, create a confetti animation"): more
  // right than wrong with every pick decided. Once each time you tap into it; never with Reduce Motion. Takes no taps, gone in 3 seconds
  function dvConfetti() {
    if (REDUCED || $("dv-conf")) return; var cv = el("canvas"), x = cv.getContext("2d"), W = window.innerWidth, H = window.innerHeight, r = Math.min(2, window.devicePixelRatio || 1), t0 = 0;
    cv.id = "dv-conf"; cv.setAttribute("aria-hidden", "true"); cv.width = W * r; cv.height = H * r; x.scale(r, r); document.body.appendChild(cv);
    var C = ["#ffd84d", "#2BB673", "#ff5a4e", "#4da3ff", "#ffffff", "#b57bff"], P = []; for (var i = 0; i < 130; i++) P.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.6, v: H * (0.45 + Math.random() * 0.35), w: 6 + Math.random() * 6, s: Math.random() * 6.3, k: 2 + Math.random() * 5, c: C[i % C.length] });
    var step = function (t) {
      t0 = t0 || t; var s = (t - t0) / 1000; if (s > 3 || !cv.isConnected || state.view !== "news") { cv.remove(); return; }
      x.clearRect(0, 0, W, H); x.globalAlpha = Math.min(1, (3 - s) * 2);
      P.forEach(function (p) { x.save(); x.translate(p.x + Math.sin(s * 2 + p.s) * 24, p.y + p.v * s); x.rotate(p.s + s * p.k); x.scale(1, Math.cos(s * p.k + p.s)); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.w / 3, p.w, p.w * 0.66); x.restore(); });
      requestAnimationFrame(step);
    }; requestAnimationFrame(step); setTimeout(function () { cv.remove(); }, 6000);
  }
  function dvShift(day, n) { return new Date(Date.parse(day + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10); }
  function dvDayNav() {
    var day = dvDay(), today = dvDayOf(new Date().toISOString()), row = dvRow(); row.classList.add("dv-dn");
    var name = function (d) { return d === today ? "Today" : d === dvShift(today, -1) ? "Yesterday" : fmtDate(d, { weekday: "short", month: "short", day: "numeric" }); };
    var add = function (d, tx) { row.appendChild(dvBtn(tx, "", false, function () { dv.pd = d === today ? "" : d; dv.conf = d === dvShift(today, -1); keepScroll(renderNews); })); };
    if (day > "2026-12-02") add(dvShift(day, -1), "\u2039 " + name(dvShift(day, -1)));   // the first day with a list
    if (day < today) add(dvShift(day, 1), name(dvShift(day, 1)) + " \u203a");
    return row;
  }
  // the day's games as tiles, each with its score and how your picks on it stand or came out; a tap goes to its card. The Game of the day
  // is the big one on top (DJ: "it can be featured in that grid since 5 matchups doesn't fit nicely"), the rest sit two across. With an odd
  // number left, one more runs the full width: United's game if it's there, else the last one
  function dvPgrid(listed, doc) {
    var lockEv = dvLockEv(), box = el("div", "dv-dots"), top = listed.filter(function (o) { return dvGdWhy(o); })[0], rest = listed.filter(function (o) { return o !== top; });
    var wide = rest.length % 2 ? rest.filter(function (o) { return dvListed(o.ev).tag; })[0] || rest[rest.length - 1] : null;
    (top ? [top] : []).concat(wide && dvListed(wide.ev).tag ? [wide] : [], rest.filter(function (o) { return !(o === wide && dvListed(o.ev).tag); })).forEach(function (o) {
      var g = dvListed(o.ev), n = 1 + (g.pts && g.fav ? 1 : 0) + (g.tot ? 1 : 0), m = 0, big = o === top, st = dvState(o), oc = dvOutcome(o, doc), on = oc ? oc.right + oc.wrong : 0, sb = nl.sb[o.ev], sc = oc ? oc.r : st === "live" && sb ? sb : null;
      ["win", "cov", "ou"].forEach(function (k) { if (dvMine(g.ev, k)) m++; });
      var d = el("button", "dv-dotg" + (big ? " gd" : "") + (o === wide ? " wd" : "") + (on ? (!oc.wrong ? " ok" : !oc.right ? " no" : " mix") : dv.at || oc ? "" : m >= n ? " full" : m ? " part" : "") + (lockEv === g.ev ? " lk" : "")); d.type = "button";
      if (on) d.style.setProperty("--rp", Math.round(100 * oc.right / on) + "%");
      if (big) d.appendChild(el("em", null, "Game of the day"));
      var t = el("span", "tms"); (g.soc ? ["h", "a"] : ["a", "h"]).forEach(function (sd) {
        var a = sd === "a", x = el("span", "tm" + (sc && Number(sc[sd]) < Number(sc[a ? "h" : "a"]) ? " l" : "")); x.appendChild(badgeFor(a ? o.aa : o.ha, a ? o.away : o.home, nlHex(a ? o.ac : o.hc)));
        x.appendChild(el("b", null, big ? dvShort(a ? o.away : o.home) : a ? o.aa : o.ha)); if (sc) x.appendChild(el("strong", null, String(sc[sd]))); t.appendChild(x);
      }); d.appendChild(t);
      d.appendChild(el("span", "fo", on ? (!oc.wrong ? "\u2713 " : !oc.right ? "\u2717 " : "") + oc.right + " of " + on + " right" : (st === "live" ? "Live \u00b7 " : st === "pre" ? nlTime(o.ms) + " \u00b7 " : "") + (m ? m + "/" + n + " picks" : st === "pre" ? "0/" + n + " picks" : "No picks")));
      d.addEventListener("click", function () { var c = document.getElementById("dv-g-" + g.ev); if (c) c.scrollIntoView({ block: "start", behavior: "smooth" }); }); box.appendChild(d);
    });
    return box;
  }
  // an earlier day on Make Picks: its card, then its games with every pick marked. Runs with dv.at set to that day
  function dvPast(wrap) {
    var day = dv.at, wk = dvWeek(Date.parse(day + "T18:00:00Z")), doc = dvDoc(), gs = dvList(), me = dvMe(), yes = day === dvShift(dvDayOf(new Date().toISOString()), -1), L = nw.docs["newsdeep/play-day-" + day];
    if (wk >= dvWeek(Date.now() - 7 * 864e5)) dvSettle(doc, wk);
    var res = {}, list = gs.map(function (g) {
      var o = { ev: g.ev, lg: g.lg, away: g.away, home: g.home, aa: g.aa, ha: g.ha, ac: g.ac, hc: g.hc, ak: g.ak, hk: g.hk, ar: g.ar, hr: g.hr, tv: g.tv || [], start: g.start, ms: Date.parse(g.start) || 0, game: null }, r = ((doc && doc.res) || {})[g.ev], sb = nl.sb[g.ev];
      if (!r && sb && sb.state === "post") r = { a: sb.a, h: sb.h }; if (!r && !sb && (ESPN_URLS[g.lg] || []).length) nl.sbWant[g.lg + "|" + nlSbDay(o.ms, 0)] = 1;   // nobody picked it, so its final was never kept: read once from ESPN
      if (r) {
        res[g.ev] = r; o.as = r.a; o.hs = r.h;
        o.rg = { id: "rg-" + g.lg + "-" + g.ev, rg: true, rgEv: g.ev, league: g.lg, start: g.start, away: g.away, home: g.home, awayAbbr: g.aa, homeAbbr: g.ha, awayShort: dvShort(g.away), homeShort: dvShort(g.home), awayColor: nlHex(g.ac), homeColor: nlHex(g.hc), note: rgDay(o.ms), rgSc: { a: r.a, h: r.h, state: "post", detail: "Final" } };
      }
      return o;
    });
    // that day's picks alone, scored like a week: points, right and wrong, the day's bonus
    var pk = {}; Object.keys((doc && doc.picks) || {}).forEach(function (k) { var x = doc.picks[k]; if (x && x.u === me && (x.k === "lock" ? x.day === day : dvPkDay(x, (doc && doc.res) || {}) === day)) pk[k] = x; });
    var r = dvScore({ picks: pk, res: res })[0], lk = dvListed(dvLockEv()), wait = L === undefined || (slatePass() && doc === undefined);
    var c = dvCard("me hero"), h = el("div", "dv-h"), nm = el("span", "dv-hn"); h.appendChild(el("span", "dv-play", "PLAY")); nm.appendChild(el("b", null, yes ? "Yesterday's picks" : "Past picks")); nm.appendChild(el("em", null, fmtDate(day, { weekday: "long", month: "short", day: "numeric" }))); h.appendChild(nm); c.appendChild(h); c.appendChild(dvDayNav());
    c.appendChild(el("h2", "dv-hero", wait ? "Loading\u2026" : !gs.length ? "No games that day" : !r ? "You didn't make picks" : !(r.right + r.wrong) && r.open ? "Waiting on finals" : r.right + " right, " + r.wrong + " wrong"));
    if (list.length) c.appendChild(dvPgrid(list, doc));
    if (r) {
      var bits = []; if (r.nights) bits.push("\u2605 Perfect night, +" + DV_PTS.night + "."); else if (r.sweeps) bits.push("Winners sweep, +" + DV_PTS.sweep + "."); if (lk) bits.push("Your lock: " + dvVs(lk) + ", double points."); if (r.open) bits.push(r.open + (r.open === 1 ? " pick" : " picks") + " still to be decided.");
      if (bits.length) c.appendChild(el("p", "dv-tx", bits.join(" ")));
      c.appendChild(dvCells([[String(r.pts), "Points"], [r.right + "-" + r.wrong, "Right-wrong"], [dvPctTx(r), "Picks right"]]));
    }
    wrap.appendChild(c);
    if (dv.conf && !wait && !(r && r.open)) { dv.conf = false; if (yes && r && r.right > r.wrong) dvConfetti(); }
    if (list.length) { dvSec(wrap, yes ? "Yesterday's games" : fmtDate(day, { weekday: "long" }) + "'s games", ""); list.forEach(function (o, i) { var x = dvGame(o, "Game " + (i + 1) + " of " + list.length, "dim", "", "", "", true); x.id = "dv-g-" + o.ev; wrap.appendChild(x); }); }
  }

  // the top of Play games: today's card at a glance
  function dvPlayHero(listed, doc, rows) {
    var me = dvMe(), now = Date.now(), gs = dvList(), made = 0, can = 0, open = 0, riding = 0, locks = dvLocks(doc), res = (doc && doc.res) || {}, lockEv = dvLockEv(), lg = lockEv ? dvListed(lockEv) : null;
    gs.forEach(function (g) { var n = 1 + (g.pts && g.fav ? 1 : 0) + (g.tot ? 1 : 0); can += n; ["win", "cov", "ou"].forEach(function (k) { if (dvMine(g.ev, k)) made++; }); if (Date.parse(g.start) > now) open++; });
    dvPicks(doc).forEach(function (p) { if (p.u === me && !res[p.ev] && dvListed(p.ev)) riding += dvWorth(p, lockEv === p.ev ? (function () { var o = {}; o[me + "|" + p.ev] = 1; return o; })() : locks); });
    var c = dvCard("me hero"), h = el("div", "dv-h"); h.appendChild(el("span", "dv-play", "PLAY")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "Today's card")); nm.appendChild(el("em", null, fmtDate(dvDay(), { weekday: "long", month: "short", day: "numeric" }))); h.appendChild(nm); c.appendChild(h); c.appendChild(dvDayNav());
    c.appendChild(el("h2", "dv-hero", !gs.length ? "Today's games are on the way" : !open ? "Picks are closed for today" : made >= can ? "All your picks are in" : made ? made + " of " + can + " picks made" : gs.length + (gs.length === 1 ? " game" : " games") + ", " + can + " picks"));
    if (gs.length) {
      c.appendChild(dvPgrid(listed, doc));
      var first = gs.filter(function (g) { return Date.parse(g.start) > now; })[0], bits = [];
      if (first) bits.push("Next game starts " + nlTime(Date.parse(first.start)) + "."); if (riding) bits.push(riding + " points riding on your picks.");
      bits.push(lg ? "Your lock: " + dvVs(lg) + ", double points." : open ? "No lock yet. Lock one game and its points count double." : "");
      c.appendChild(el("p", "dv-tx", bits.filter(Boolean).join(" ")));
    } else c.appendChild(el("p", "dv-tx", slatePass() ? "The day's best games go up with the morning write-up, the same games and lines for everyone." : "Log in to make picks."));
    var i = -1; rows.forEach(function (r, k) { if (r.u === me) i = k; }); var nq = rows.filter(function (r) { return r.q; }).length;
    var g3 = el("div", "dv-me3"), cell = function (big, small) { var d = el("div"); d.appendChild(el("b", null, big)); d.appendChild(el("span", null, small)); g3.appendChild(d); }, r = i >= 0 ? rows[i] : { pts: 0, right: 0, wrong: 0 }, need = DV_MIN - r.right - r.wrong;
    cell(String(r.pts), "Points this week"); cell(i >= 0 ? ["1st", "2nd", "3rd"][i] || (i + 1) + "th" : "-", rows.length > 1 ? "of " + rows.length + " players" : "Rank"); cell(r.right + "-" + r.wrong, "Right-wrong"); c.appendChild(g3);
    return c;
  }
  // My teams: one section for each team the person has starred, with its game today and what is being written about it
  // 3.204.2 (DJ: "I want a why watch section for each of My teams games that day too"): a game the write-up has no words for
  // gets the slate's own line for it (100-highlights.js: built from ESPN's numbers for that game, free), or the news note
  // about it. The line is fetched the first time it is asked for, so the page is drawn again once or twice while it comes in.
  function dvWhy(g) {
    if (!g || status(g).kind !== "upcoming" || typeof pvNeed !== "function") return "";
    var p = PV[g.id]; if (!p || (!p.busy && !p.queued && Date.now() - p.at > 30 * 60000)) { try { pvNeed(g); } catch (e) {} p = PV[g.id]; }
    var tx = p && p.text && !p.fb && !pvBlandHead(p.text, pvNames(g)) && !pvRecOff(g, p.recs) ? p.text : "";
    if (!tx) { var n = null; try { n = pvNote(g); } catch (e) {} if (n && n.sc >= 60) tx = n.text; }
    if (!tx && p && (p.busy || p.queued) && (dv.why[g.id] || 0) < 3 && !dv.whyT) { dv.why[g.id] = (dv.why[g.id] || 0) + 1; dv.whyT = setTimeout(function () { dv.whyT = 0; if (state.view === "news" && dv.tab === "home" && dv.lg) keepScroll(renderNews); }, 2500); }
    tx = String(tx || "").trim().split(/;\s+/).map(function (q) { q = q.trim(); return q ? q.charAt(0).toUpperCase() + q.slice(1) + (/[.!?]$/.test(q) ? "" : ".") : ""; }).filter(Boolean).join(" ");
    return tx;
  }
  // 3.204.3 (DJ: "show each team as a dropdown and close them all by default (still show their next game beneath as 1-3
  // lines), order them in order of favorite teams elsewhere in app"): My teams is one closed dropdown per starred team, in the
  // Teams page's order. Closed, a team shows its next game in up to three lines; open, its game today with Why watch, its last
  // final, the stories about it and its numbers.
  function dvNextLines(t, g) {
    var out = [], lite = null; try { lite = tmLite(t); } catch (e) {}
    var d = lite && lite.d, e = lite && lite.espn, vs = function (home, name) { return (home ? "vs " : "at ") + name; };
    if (g) {
      var st = status(g), mineAway = teamMatch(g.away, t.name, t.lg), opp = dvShort(mineAway ? g.home : g.away), sc = state.showScores ? scoreOf(g) : null, o = dvFromGame(g), sb = o.ev ? dvSb(o) : null;
      var a = sc ? (mineAway ? sc.a : sc.h) : null, b = sc ? (mineAway ? sc.h : sc.a) : null;
      if (st.kind === "live") out.push(["live", "Live now " + vs(!mineAway, opp) + (sc ? ", " + a + "-" + b + (sc.detail ? " (" + sc.detail + ")" : "") : "")]);
      else if (st.kind === "over") out.push(["", "Final " + vs(!mineAway, opp) + (sc ? ": " + (a > b ? "won " : a < b ? "lost " : "tied ") + a + "-" + b : "")]);
      else out.push(["", "Today " + timeText(g.moved || g.start) + " " + vs(!mineAway, opp)]);
      var bits = []; if (oneTv(g.tv) && st.kind !== "over") bits.push(oneTv(g.tv)); if (st.kind === "upcoming" && sb && sb.line) bits.push(sb.line); if (bits.length) out.push(["mu", bits.join(" · ")]);
    }
    if (d && e) {
      var pick = function (ev) { var c = (ev.competitions || [])[0] || {}, me = null, op = null; (c.competitors || []).forEach(function (x) { if (String((x.team || {}).id) === String(e.id)) me = x; else op = x; }); return me && op ? { c: c, me: me, op: op, opn: (op.team || {}).shortDisplayName || (op.team || {}).displayName || "" } : null; };
      var nx = !g && d.next ? pick(d.next) : null;
      if (nx) {
        var dt = new Date(d.next.date), days = Math.round((new Date(dt.toDateString()) - new Date(new Date().toDateString())) / 864e5), when = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days > 0 && days < 7 ? dt.toLocaleDateString("en-US", { weekday: "long" }) : dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
        out.push(["", "Next: " + when + " " + timeText(d.next.date) + " " + vs(nx.me.homeAway === "home", nx.opn)]);
        var tv = []; (nx.c.broadcasts || []).forEach(function (bc) { var n = (bc.media || {}).shortName || ((bc.names || [])[0]); if (n && tv.indexOf(n) === -1) tv.push(n); }); if (tv.length) out.push(["mu", oneTv(tv)]);
      } else if (!g) out.push(["mu", "No games scheduled."]);
      var ls = d.last && !(g && status(g).kind === "over") ? pick(d.last) : null;
      if (ls && state.showScores && out.length < 3) { var sv = function (x) { return x.score && typeof x.score === "object" ? x.score.displayValue : x.score; }; out.push(["mu", "Last game: " + (ls.me.winner ? "won " : ls.op.winner ? "lost " : "tied ") + sv(ls.me) + "-" + sv(ls.op) + " " + vs(ls.me.homeAway === "home", ls.opn)]); }
    } else if (!g) out.push(["mu", lite && lite.err ? "Schedule unavailable." : "Loading the schedule…"]);
    // the schedule comes in after the page is drawn: draw My teams again once it has
    if (lite && lite.busy && !dv.schT && (dv.schN || 0) < 6) { dv.schN = (dv.schN || 0) + 1; dv.schT = setTimeout(function () { dv.schT = 0; if (state.view === "news" && dv.tab === "home" && dv.lg) keepScroll(renderNews); }, 2000); }
    return out.slice(0, 3);
  }
  // 3.250.0: the My Teams tab is gone; a league page shows the person's teams in that league with these same cards (lgs)
  function dvMineTab(wrap, M, none, lgs) {
    var favs = typeof myTeamList === "function" ? myTeamList() : [], used = {};
    if (lgs) favs = favs.filter(function (t) { return lgs.indexOf(t.lg) !== -1; });
    if (!favs.length) { if (none) none("Star a team on the Teams page and its games and news show here."); return false; }
    if (lgs) dvSec(wrap, favs.length === 1 ? "Your team" : "Your teams", String(favs.length), true);
    // 3.204.5 (DJ: "my teams are not in the same order as Teams page in app"): the Teams page's own rule (renderTeams in
    // 130-teams.js): the order set there with Edit order, otherwise the teams playing today first, by start time
    var ord = state.teamOrder || [], playing = {}; games().forEach(function (g) { favs.forEach(function (t) { if (g.league === t.lg && (teamMatch(g.away, t.name, t.lg) || teamMatch(g.home, t.name, t.lg))) playing[tmKey(t)] = new Date(g.moved || g.start).getTime(); }); });
    favs = favs.map(function (t, i) { var j = ord.indexOf(tmKey(t)); return [ord.length ? (j === -1 ? 1e3 + i : j) : (playing[tmKey(t)] || 9e15 + i), t]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
    var pool = [M.lead].concat(M.stories, M.items).filter(Boolean), today = state.date === todayInHome() ? games() : [], gms = ((M.page && M.page.feature && M.page.feature.games) || []).concat(M.previews, M.recaps);
    favs.forEach(function (t) {
      var key = t.lg + "|" + t.name.toLowerCase(), open = !!dv.open[key], col = !!(t.known && t.known.lg === "College"), is = function (name, lg) { return (!lg || lg === t.lg || (col && /^ncaa/.test(lg))) && teamMatch(name, t.name, lg || t.lg); }, tmk = t.known || nwTeam(t.name, t.lg);
      var mine = today.filter(function (g) { return is(g.away, g.league) || is(g.home, g.league); }), g0 = mine.filter(function (g) { return status(g).kind !== "over"; })[0] || mine[0] || null;
      var c = dvCard("dv-tm" + (open ? " open" : ""), tmk && tmk.c1 ? nlHex(tmk.c1) : ""), hb = el("button", "dv-tmh"); hb.type = "button"; hb.setAttribute("aria-expanded", open ? "true" : "false");
      hb.appendChild(tmk ? teamBadge(tmk) : badgeFor(t.name.slice(0, 3).toUpperCase(), t.name));
      var nm = el("span", "dv-tmn"), b = el("b", null, dvShort(t.name)); b.appendChild(dvStar()); nm.appendChild(b); nm.appendChild(el("em", null, (LEAGUES[t.lg] || {}).tag || "")); hb.appendChild(nm);
      hb.addEventListener("click", function () { dv.open[key] = !open; keepScroll(renderNews); }); c.appendChild(hb);
      var nl2 = el("div", "dv-tml"); dvNextLines(t, g0).forEach(function (x) { var p = el("p", x[0] || null); if (x[0] === "live") p.appendChild(el("i", "rk-dot")); p.appendChild(document.createTextNode(x[1])); nl2.appendChild(p); }); c.appendChild(nl2);
      // 3.204.5 (DJ: "Each team in My Teams tab should show next game with the why watch. Beneath is a show more button to see
      // full game preview and news/stories related to the team. Collapsible again"): Why watch for the next game sits on the
      // closed card; Show more opens the rest and turns into Show less
      var same = function (x, g) { return x.lg === g.league && teamMatch(x.away, g.away, g.league) && teamMatch(x.home, g.home, g.league); }, why = "";
      if (g0 && status(g0).kind !== "over") { var w0 = gms.filter(function (x) { return same(x, g0) && !(x.as != null && x.as !== ""); })[0]; why = w0 && w0.text ? dvClean(w0.text, true) : dvWhy(g0); }
      else if (!g0) { var up = gms.filter(function (x) { return !(x.as != null && x.as !== "") && (is(x.away, x.lg) || is(x.home, x.lg)); })[0]; if (up && up.text) why = dvClean(up.text, true); }
      if (why) c.appendChild(dvClaude("Why watch", why, true));
      var mb = el("button", "dv-more"); mb.type = "button"; mb.appendChild(el("span", null, open ? "Show less" : "Show more")); mb.appendChild(el("i", "dv-chev")); mb.setAttribute("aria-expanded", open ? "true" : "false"); mb.addEventListener("click", function () { dv.open[key] = !open; keepScroll(renderNews); });
      if (!open) { c.appendChild(mb); wrap.appendChild(c); return; }
      wrap.appendChild(c);
      var cards = [], seenEv = {};
      mine.forEach(function (g) { var o = dvFromGame(g), w = gms.filter(function (x) { return (x.ev && x.ev === o.ev) || (x.lg === g.league && teamMatch(x.away, g.away, g.league) && teamMatch(x.home, g.home, g.league)); })[0]; if (o.ev) seenEv[o.ev] = 1; if (w && w.ev) seenEv[w.ev] = 1; var fin0 = w && w.as != null && w.as !== ""; cards.push(dvGame(w ? Object.assign({}, w, { game: g }) : o, "Today", "gold", "", fin0 ? w.text : g === g0 && why ? "" : w && w.text ? w.text : dvWhy(g), fin0 ? (w.title || "How it ended") : "Why watch")); });
      gms.forEach(function (o) { if (!o.ev || seenEv[o.ev] || !(is(o.away, o.lg) || is(o.home, o.lg))) return; seenEv[o.ev] = 1; var fin = o.as != null && o.as !== ""; cards.push(dvGame(o, fin ? "Final" : "Up next", fin ? "dim" : "gold", "", o.text, fin ? (o.title || "How it ended") : "Why watch")); });
      var st = pool.filter(function (x) { return x.t && is(x.t.name, x.lg) && !used[x.title]; }).slice(0, 4), nums = st.filter(function (x) { return x.value && dvOkNum(x); }), news = st.filter(function (x) { return !x.value; });
      cards.forEach(function (x) { wrap.appendChild(x); });
      news.forEach(function (x, i) { used[x.title] = 1; if (i === 0) wrap.appendChild(dvStory(x)); }); if (news.length > 1) dvPairs(wrap, news.slice(1));
      if (nums.length) { nums.forEach(function (x) { used[x.title] = 1; }); dvPairs(wrap, nums); }
      if (!cards.length && !news.length && !nums.length) wrap.appendChild(el("p", "pv-none", "No game today and nothing new on " + dvShort(t.name) + "."));
      var row = dvRow(); row.appendChild(dvBtn(dvShort(t.name) + " team page", "more", false, function () { openTeam(t.name, t.lg); })); wrap.appendChild(row);
      var end = el("div", "dv-tmend"); end.appendChild(mb); wrap.appendChild(end);
    });
  }

  // ----- 3.250.0: league and sport pages (DJ, Dec 15). dv.lg is "" (Home), a league key ("nba") or a sport ("sp:basketball"). -----
  function dvSpOf(k) { return DV_SPORTS.filter(function (sp) { return "sp:" + sp[0].toLowerCase() === k; })[0] || null; }
  function dvLgsOf(k) { if (!k) return null; if (k === "darts") return [k]; var sp = dvSpOf(k); if (sp) { var l = sp[1].filter(function (x) { return !!LEAGUES[x]; }); return l.length ? l : null; } return LEAGUES[k] ? [k] : null; }
  function dvLgName(k) { if (k === "darts") return "Darts"; var sp = dvSpOf(k); return sp ? sp[0] : LEAGUES[k] ? LEAGUES[k].name : ""; }
  function dvLgTag(k) { if (k === "darts") return "Darts"; var sp = dvSpOf(k); return sp ? sp[0] : LEAGUES[k] ? LEAGUES[k].tag || LEAGUES[k].name : ""; }
  function dvToday() { return state.date === todayInHome() ? games() : []; }
  function dvGo(k) { dv.tab = "home"; dv.lg = k || ""; dv.lgMore = false; renderNews(true); window.scrollTo(0, 0); }
  // the leagues on the row, best first: the person's More leagues, leagues with their teams, leagues with games on now, leagues
  // with games today, then the leagues the write-up covers. Hidden leagues stay off the row (they are still under More).
  function dvBarOrder() {
    var gs = dvToday(), cnt = {}, live = {}, fav = {}, out = [], i = 0;
    gs.forEach(function (g) { cnt[g.league] = (cnt[g.league] || 0) + 1; if (status(g).kind === "live") live[g.league] = 1; });
    (typeof myTeamList === "function" ? myTeamList() : []).forEach(function (t) { fav[t.lg] = 1; });
    DV_SPORTS.forEach(function (sp) { sp[1].forEach(function (lg) { if (!LEAGUES[lg]) return; var w = (fav[lg] ? 300 : 0) + (live[lg] ? 200 : 0) + (cnt[lg] ? 100 + Math.min(cnt[lg], 40) : 0) + (NL_LGS.indexOf(lg) !== -1 ? 20 : 0) - i++ * 0.01; if (w >= 20) out.push([w, lg]); }); });
    if (!dartsLate()) { if (dartsOn()) live.darts = 1; out.push([1000, "darts"]); }   // 4.47.0: World Darts leads the row during the tournament (210-darts-page.js)
    return { list: out.sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; }), live: live };
  }
  // one row, never scrolled sideways (DJ's rule for Explore): as many chips as fit, the chosen league always among them
  function dvLgBar(isl) {
    var o = dvBarOrder(), w = document.documentElement.clientWidth || window.innerWidth || 360, z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--z")) || 1;
    var room = Math.max(4, Math.min(9, Math.floor(((w - (isl || 0)) / z - 32 + 6) / (54 + 6)))), n = Math.max(1, room - 2), pick = o.list.slice(0, n);
    if (dv.lg && pick.indexOf(dv.lg) === -1) { if (pick.length >= n) pick.pop(); pick.push(dv.lg); }
    var bar = el("div", "dv-lgbar"); bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Leagues"); bar.style.setProperty("--n", String(pick.length + 2));
    var chip = function (label, on, fn, dot) { var b = el("button", "csp-c dv-lgc" + (on ? " on" : "")); b.type = "button"; b.appendChild(el("span", null, label)); if (dot) { var d = el("i", "dv-lgdot"); d.setAttribute("aria-label", "Live now"); b.appendChild(d); } b.setAttribute("aria-pressed", on ? "true" : "false"); b.addEventListener("click", fn); bar.appendChild(b); return b; };
    chip("All", dv.tab === "home" && !dv.lg && !dv.lgMore, function () { dvGo(""); });
    pick.forEach(function (k) { var lgs = dvLgsOf(k) || [], lv = lgs.some(function (l) { return o.live[l]; }); chip(dvLgTag(k), dv.tab === "home" && dv.lg === k, function () { if (dv.tab === "home" && dv.lg === k) return; dvGo(k); }, lv); });
    var mb = chip("More", dv.lgMore, function () { dv.lgMore = !dv.lgMore; keepScroll(renderNews); if (dv.lgMore) window.scrollTo(0, 0); }); mb.classList.add("dv-lgm"); mb.appendChild(el("i", "dv-chev")); mb.setAttribute("aria-expanded", dv.lgMore ? "true" : "false");
    return bar;
  }
  // More: every league by sport, and each sport's own page.
  // 4.51.0 (DJ: "It's confusing this menu and having to select world darts instead of a pill"): only pills open a page. A sport's name is
  // a plain heading; a sport with several leagues has an "All soccer" pill first
  function dvLgSheet() {
    var o = dvBarOrder(), c = dvCard("dv-lgsh"), sport = function (name, pills) {
      var row = el("div", "dv-lgrow"); c.appendChild(el("h4", "dv-lgsp", name));
      pills.forEach(function (p) { var b = el("button", "csp-c dv-lgc" + (dv.lg === p[0] ? " on" : "")); b.type = "button"; b.setAttribute("data-lg", p[0]); b.appendChild(el("span", null, p[1])); if (o.live[p[0]]) b.appendChild(el("i", "dv-lgdot")); b.addEventListener("click", function () { dvGo(p[0]); }); row.appendChild(b); });
      c.appendChild(row);
    };
    DV_SPORTS.forEach(function (sp) {
      var k = sp[0].toLowerCase(), lgs = sp[1].filter(function (l) { return !!LEAGUES[l]; }); if (!lgs.length) return;
      sport(sp[0], (lgs.length > 1 ? [["sp:" + k, "All " + k]] : []).concat(lgs.map(function (lg) { return [lg, LEAGUES[lg].name]; })));
    });
    sport("Darts", [["darts", "World Championship"]]);
    return c;
  }
  // under Home, a way into each league with something today
  function dvLgEnd(wrap) {
    var o = dvBarOrder(), gs = dvToday(), ls = o.list.filter(function (lg) { return gs.some(function (g) { return g.league === lg; }); }).slice(0, 8); if (!ls.length) return;
    dvSec(wrap, "By league", ""); var row = el("div", "dv-lgrow end"); ls.forEach(function (lg) { var b = el("button", "csp-c dv-lgc"); b.type = "button"; b.appendChild(el("span", null, LEAGUES[lg].name)); if (o.live[lg]) b.appendChild(el("i", "dv-lgdot")); b.addEventListener("click", function () { dvGo(lg); }); row.appendChild(b); }); wrap.appendChild(row);
  }
  // the league and sport pages themselves: 206-league-page.js (dvLgPage, 3.254.0)

  function dvRender(body) {
    nl.sbWant = {}; var M = nlModel(), wrap = nlWrap(body, "nf dv"); dv.pn = (M.doc && M.doc.pnotes) || {};
    var tt = document.getElementById("title-t"); if (tt && state.view === "news") tt.textContent = "Explore";
    var isl = 0, root = document.documentElement;
    try { if (PANE) { if (root.classList.contains("pn-right")) isl = parseFloat(window.parent.document.documentElement.style.getPropertyValue("--strip-w")) || 0; } else if (root.classList.contains("side-col")) isl = parseFloat(root.style.getPropertyValue("--strip-w")) || 0; } catch (e) { isl = 0; }
    wrap.style.setProperty("--nf-isl", isl + "px");
    // 3.204.0 (DJ: "remove the secondary filters on the explore page. There should be Home, My Teams, and Play Games as the
    // three main filter options"): the app's tab row, three tabs, nothing under it.
    // 3.204.4 (DJ: "move away from the pill style filter and make it three tabs"): three equal tabs across the page, the
    // chosen one underlined in the accent color, pinned under the top bar
    // 3.250.0 (DJ, Dec 15: "Remove my teams tab in the explore page. Design a filter always showing with quick access to explore
    // pages for specific leagues/sports"; "Default to homepage"): two tabs, Home and Make Picks, and under them, pinned with
    // them, the league row (dvLgBar): All (Home), the person's busiest leagues, and More for every league and each sport
    if (dv.tab === "mine") dv.tab = "home";
    if (!/^(home|play)$/.test(dv.tab)) dv.tab = "home"; if (dv.tab === "home") dv.pd = "";
    if (dv.lg && !dvLgsOf(dv.lg)) dv.lg = "";
    var pin = el("div", "dv-pin"), st = el("div", "dv-tabs"); st.setAttribute("role", "group"); st.setAttribute("aria-label", "Explore");
    [["home", "Home"], ["play", "Make Picks"]].forEach(function (t) { var on = dv.tab === t[0], b = el("button", null, t[1]); b.type = "button"; b.setAttribute("aria-pressed", on ? "true" : "false"); b.addEventListener("click", function () { if (on && !dv.lg && !dv.lgMore) return; dv.tab = t[0]; dv.lg = ""; dv.lgMore = false; renderNews(true); window.scrollTo(0, 0); }); st.appendChild(b); });
    pin.appendChild(st);
    // 4.4.1 (DJ, Dec 29: "Make picks tab doesn't need the filters up top"): the league row is Home's only
    if (dv.tab === "home") pin.appendChild(dvLgBar(isl)); wrap.appendChild(pin);
    if (dv.lgMore) wrap.appendChild(dvLgSheet());
    // 3.204.2 (DJ: "the filter on explore page should stay top of the page when scrolling"): pinned just under the top bar
    var hd = document.querySelector("#pane-r > header.top") || document.querySelector("header.top"); wrap.style.setProperty("--dv-top", (hd && getComputedStyle(hd).position === "sticky" ? hd.offsetHeight : 0) + "px");
    var wk = dvWeek(Date.now()), doc = dvDoc(wk), rows = dvScore(doc); dvSettle(doc, wk);
    var any = false, none = function (t) { wrap.appendChild(el("p", "pv-none", t)); };
    // the day's list as cards: the write-up's own words and the app's game ride along when it has them
    var mby = {}; ((M.page && M.page.feature && M.page.feature.games) || []).concat(M.previews).forEach(function (o) { if (o.ev && !mby[o.ev]) mby[o.ev] = o; });
    var listed = dvList().map(function (g) { var o = mby[g.ev]; return o || { ev: g.ev, lg: g.lg, away: g.away, home: g.home, aa: g.aa, ha: g.ha, ac: g.ac, hc: g.hc, ak: g.ak, hk: g.hk, ar: g.ar, hr: g.hr, tv: g.tv || [], start: g.start, ms: Date.parse(g.start) || 0, game: null }; });

    if (dv.tab === "play") {
      // Play games (DJ: "easy and fun for users to go through the day's best games and make their picks"): today's card on
      // top, then one card a game in start order with its three picks and the lock, then the boards and the record
      if (dv.jump) { dv.pv = "today"; dv.pd = ""; }
      if (dv.pd >= dvDay()) dv.pd = "";
      var seg = el("div", "dv-seg"), cur = wk, allT = dvAllTime(rows); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Make Picks");
      [["today", "Today"], ["week", "By week"], ["all", "All time"]].forEach(function (t) { var b = el("button", null, t[1]); b.type = "button"; b.setAttribute("aria-pressed", dv.pv === t[0] ? "true" : "false"); b.addEventListener("click", function () { if (dv.pv === t[0]) return; dv.pv = t[0]; dv.bw = ""; dv.pd = ""; if (t[0] === "today") dv.who = ""; renderNews(true); window.scrollTo(0, 0); }); seg.appendChild(b); }); wrap.appendChild(seg);
      // 3.207.0 (DJ): anyone's results can be opened
      var whoR = allT.filter(function (r) { return r.u === dv.who; })[0]; if (!whoR) dv.who = ""; var who = dv.who || dvMe(), whoN = whoR ? whoR.n : "You";
      if (dv.pv !== "today" && allT.some(function (r) { return r.u !== dvMe(); })) wrap.appendChild(dvWhoRow(allT, who));
      if (dv.pv === "week") {
        var bw = dv.bw || cur, bd = bw === cur ? doc : dvDoc(bw); if (bw === dvWeek(Date.now() - 7 * 864e5)) dvSettle(bd, bw);
        dvTry(wrap, function () { return dvWeekBars(who, whoN, bw, rows); }); dvTry(wrap, function () { return dvBreakdown(bd, who, whoN, bw); }); if (bd || bw !== cur) dvTry(wrap, function () { return dvBoard(bd ? dvScore(bd) : dvWeekRows(bw, rows), dvWeekName(bw), false, who); });
      } else if (dv.pv === "all") {
        dvTry(wrap, function () { return dvStats(allT, dv.who); }); dvTry(wrap, function () { return dvBoard(allT, "All time", false, who); });
      } else if (dv.pd) {
        dv.at = dv.pd; try { dvPast(wrap); } finally { dv.at = ""; }
      } else {
      wrap.appendChild(dvPlayHero(listed, doc, rows));
      if (listed.length) {
        dvSec(wrap, "Today's games", "The same for everyone");
        listed.forEach(function (o, i) { var c = dvGame(o, "Game " + (i + 1) + " of " + listed.length, "gold", "", o.text || "", o.label ? "Why watch" : "What decides it", true); c.id = "dv-g-" + o.ev; wrap.appendChild(c); });
        if (dvLeft().length) wrap.appendChild(dvSubCard());
      }
      dvSec(wrap, "Leaderboard", ""); wrap.appendChild(dvBoard(rows, "This week", true));
      dvSec(wrap, "Rules", ""); wrap.appendChild(dvRules());
      }
      if (dv.jump) { var jt = document.getElementById("dv-g-" + dv.jump); dv.jump = ""; if (jt) setTimeout(function () { jt.scrollIntoView({ block: "start" }); }, 60); }
    } else if (dv.lg) {
      if (dv.lg === "darts") dartsPage(wrap); else dvLgPage(wrap, M, listed, none);
    } else {
      // Home: the same for everyone; the league row on top opens one league (the More / Normal / Hide choices went Dec 27, DJ)
      // 4.0.7: the day's card used to arrive on top of Live now and push it down the page. Until the day's page has been read (3
      // seconds at most) empty cards hold the spot, then everything is drawn at once
      if ((M.doc === undefined || drcWait()) && db && !dv.late) {
        var sk = el("div", "sk-l"); sk.setAttribute("role", "status"); sk.setAttribute("aria-label", "Loading Explore\u2026"); [320, 180].forEach(function (h) { var s = el("div", "sk"); s.style.height = h + "px"; sk.appendChild(s); }); wrap.appendChild(ldSign(sk, "explore"));
        if (!dv.lateT) dv.lateT = setTimeout(function () { dv.late = true; nwRedraw(); }, 3000);
        nlSbPoll(); return true;
      }
      if (dvRecap(wrap, true)) any = true;   // 4.26.0: the day recap (209-day-recap.js) leads the page once the day's games are over
      var shown = dvTheme(wrap, M); if (dvRecap(wrap, false)) any = true; if (Object.keys(shown).length || wrap.querySelector(".dv-run")) any = true;
      if (scDayCard(wrap)) any = true;   // 4.60.0: a video picked by hand for the day (207-story-clips.js)
      // headlines
      var newsAll = [M.lead].concat(M.items.filter(function (x) { return !((x.kind === "number" || x.kind === "fun") && x.value); })).filter(Boolean), brk = M.brk.filter(function (x) { return x.img; })[0] || M.brk[0] || M.lead, used = {};
      if (brk) {
        var rest = newsAll.filter(function (x) { return x !== brk && x.img && !/fantasy|betting|\bodds\b|\bDFS\b|rankings:/i.test(x.title); });
        // the stories Claude has summarized come first, newest first, then ESPN's newest headlines
        rest = rest.filter(function (x) { return !x.free; }).concat(rest.filter(function (x) { return x.free; })).slice(0, 6);
        dvSec(wrap, "Headlines", (rest.length + 1) + (rest.length ? " stories" : " story")); wrap.appendChild(dvBreaking(brk)); used[brk.title] = 1; rest.forEach(function (x) { used[x.title] = 1; }); dvPairs(wrap, rest); any = true;
      }
      dvDaily(wrap, 0);   // 4.21.0: the day's own cards, one between each part of the page (205-today.js)
      // live now
      var lives = nlLive().map(function (x) { return dvFromGame(x.g); }).filter(Boolean), gotdUp = function (a, b) { return (dvIsGotd(b) ? 1 : 0) - (dvIsGotd(a) ? 1 : 0); }; lives.sort(gotdUp);   // the Game of the day leads its list
      if (lives.length) { dvSec(wrap, "Live now", lives.length + (lives.length === 1 ? " game" : " games")); dvGrid(wrap, lives.slice(0, 6).map(function (o) { return dvSlateCard(o) || dvGame(o, "Live", "red", "", "", ""); })); any = true; }
      // the day's big games (dvBigs). Today's stay all day with their scores: the Game of the day first, then what is still to finish, then the
      // finals. One already up in Live now isn't shown twice, the count says so. Days turn over with the slate's day
      var tdy = todayInHome(), fin = function (o) { return o.game ? status(o.game).kind === "over" : dvState(o) === "fin"; }, bigUp = {};
      [[tdy, "Today's big games"], [shiftDate(tdy, 1), "Tomorrow's big games"]].forEach(function (x) {
        var all = dvBigs(x[0]), part = all.filter(function (o) { return !lives.slice(0, 6).some(function (l) { return l.game && o.game && l.game.id === o.game.id; }); }), up = all.length - part.length;
        part.sort(function (a, b) { return gotdUp(a, b) || fin(a) - fin(b); }); part.forEach(function (o) { bigUp[o.ev || "-"] = 1; });
        if (part.length) { dvSec(wrap, x[1], all.length + (all.length === 1 ? " game" : " games") + (up ? ", " + up + " live above" : "")); dvGrid(wrap, part.map(function (o) { return dvSlateCard(o) || dvGame(o, "Big game", "gold", "", "", ""); })); any = true; }
      });
      dvDaily(wrap, 1);
      // Claude's breakdowns
      var more = M.stories.filter(function (x) { return !used[x.title]; }).slice(0, 4); if (more.length) { dvSec(wrap, "More on the stories", String(more.length)); dvGrid(wrap, more.map(dvStory)); any = true; }
      dvDaily(wrap, 2);
      // finished games, with Claude's recap
      var rc = M.recaps.filter(function (o) { return !bigUp[o.ev]; }).slice(0, 3); if (rc.length) { dvSec(wrap, "In the books", rc.length + (rc.length === 1 ? " final" : " finals")); dvGrid(wrap, rc.map(function (o) { return dvGame(o, "Final", "dim", "", o.text, o.title || "How it ended"); })); any = true; }
      dvDaily(wrap, 3);
      // numbers
      var nums = M.nums.filter(dvOkNum).slice(0, 6); if (nums.length) { dvSec(wrap, "Stats", String(nums.length)); dvPairs(wrap, nums); any = true; }
      dvDaily(wrap, 4);
      // the games: the week's board, the same for everyone, and a way in
      dvSec(wrap, "Make picks", ""); wrap.appendChild(dvBoard(rows, "This week")); var pr = dvRow(); pr.appendChild(dvBtn(listed.length ? "Make today's picks" : "Make picks", "more", true, function () { dv.tab = "play"; renderNews(true); window.scrollTo(0, 0); })); wrap.appendChild(pr);
      if (!any) none(M.loading ? "Loading Explore…" : "Nothing here yet today.");
      if (any) dvLgEnd(wrap);
      if (any) { var dn = el("div", "dv-done"); dn.appendChild(el("b", null, "You're caught up")); if (M.doc && M.doc.at) dn.appendChild(el("span", null, "Last written at " + nlTime(Date.parse(M.doc.at)) + ". It updates through the day.")); wrap.appendChild(dn); }
    }
    nlSbPoll();
    return true;
  }
