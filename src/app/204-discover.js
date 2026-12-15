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
  var dv = { tab: "home", lg: "", lgMore: false, lgAll: {}, tune: false, run: false, brd: "week", mine: {}, busy: {}, ask: {}, shorts: null, why: {}, whyT: 0, who: "", bw: "", open: {}, schT: 0, schN: 0 };
  // 3.204.0 (DJ: "I like the option of picking winner for less points than picking the right spread, and add over under line for
  // each game too"): the winner is the easy pick, the spread and the total pay double. "live" is a 3.202.0 live call, still counted.
  // 3.219.0 (DJ chose "Points by the line", the Bochner Pool scale): a right winner pays 2 to 5 by the line (big favorite 2,
  // small favorite 3, small underdog 4, big underdog or a draw 5), the spread and the total 3. Games that started before
  // DV_NEW were priced on the old scale and are read through it (dvWorth). The same as playWorth in worker/play.js.
  var DV_PTS = { win: 3, cov: 3, ou: 3, live: 3, night: 5 }, DV_NIGHT = 3, DV_NEW = "2026-12-06T09:00:00Z";
  function dvPay(v, start, draw) { if (start && String(start) < DV_NEW) return draw ? 5 : Number(v) <= 5 ? 2 : 4; return Number(v) || (draw ? 5 : DV_PTS.win); }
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
  // ----- 3.237.0 (DJ, Dec 12: "I want users to specify sports/leagues that they care about and ones they don't, so that their
  // explore page is specific to what they like"; on the cards he chose a button on Explore only). Each league is More,
  // Normal (nothing saved) or Hide. Home only: More leagues come first in every list, Hide leagues are left out, except
  // a story or game about one of the person's own teams, which always shows. Kept on the phone (slate-explore-lg) and
  // with the account (prefs/explore), so it follows the person to another phone.
  var DV_SPORTS = [["Football", ["nfl", "ncaaf"]], ["Basketball", ["nba", "ncaam", "ncaaw", "wnba"]], ["Baseball", ["mlb"]], ["Hockey", ["nhl"]], ["Soccer", ["epl", "ucl", "uel", "facup", "mls", "laliga", "seriea", "bundesliga", "ligue1", "intl"]]];
  var dvLgs = null, dvLgPulled = false;
  function dvLgClean(o) { var out = {}; if (o && typeof o === "object") Object.keys(o).forEach(function (k) { if (LEAGUES[k] && (o[k] === "more" || o[k] === "hide")) out[k] = o[k]; }); return out; }
  function dvLgMap() {
    if (!dvLgs) { try { dvLgs = dvLgClean(JSON.parse(localStorage.getItem("slate-explore-lg") || "{}")); } catch (e) { dvLgs = {}; } }
    if (!dvLgPulled && db && uid && state.isOwner) {   // the account's copy, once: it wins over this phone's, so a new phone starts with the person's picks
      dvLgPulled = true;
      db.doc("prefs/explore").get().then(function (ps) { if (!ps.exists) return; var m = dvLgClean((ps.data() || {}).lg); if (JSON.stringify(m) !== JSON.stringify(dvLgs)) { dvLgs = m; try { localStorage.setItem("slate-explore-lg", JSON.stringify(m)); } catch (e) {} if (state.view === "news") keepScroll(renderNews); } }, function () {});
    }
    return dvLgs;
  }
  function dvLv(lg) { return dvLgMap()[lg] || ""; }
  function dvLgSet(lg, v) {
    var m = dvLgMap(); if (v) m[lg] = v; else delete m[lg];
    try { localStorage.setItem("slate-explore-lg", JSON.stringify(m)); } catch (e) {}
    if (db && uid && state.isOwner) db.doc("prefs/explore").set({ lg: m, updatedAt: new Date().toISOString() }).then(function () {}, function () { toast("Couldn't save your Explore leagues."); });
  }
  function dvOkItem(x) { return !!x && (dvLv(x.lg) !== "hide" || !!(x.t && dvFav(x.t.name, x.lg))); }
  function dvOkGame(o) { return !!o && (dvLv(o.lg) !== "hide" || dvFav(o.away, o.lg) || dvFav(o.home, o.lg)); }
  function dvFirst(list) { return list.filter(function (x) { return dvLv(x.lg) === "more"; }).concat(list.filter(function (x) { return dvLv(x.lg) !== "more"; })); }
  // Home's model with the person's leagues applied; the same object back when nothing is picked
  function dvTuned(M) {
    var m = dvLgMap(); if (!Object.keys(m).length) return M;
    var T = Object.assign({}, M), it = function (l) { return dvFirst((l || []).filter(dvOkItem)); }, gm = function (l) { return dvFirst((l || []).filter(dvOkGame)); };
    T.lead = dvOkItem(M.lead) ? M.lead : null; T.items = it(M.items); T.brk = it(M.brk); T.stories = it(M.stories); T.nums = it(M.nums); T.previews = gm(M.previews); T.recaps = gm(M.recaps);
    var F = M.page && M.page.feature;
    if (F) { var fg = F.games.filter(dvOkGame), drop = F.games.length ? !fg.length : dvLv(F.lg) === "hide"; T.page = Object.assign({}, M.page, { feature: drop ? null : Object.assign({}, F, { games: fg, stories: (F.stories || []).filter(function (x) { return dvLv(x.lg) !== "hide"; }) }) }); }
    var rd = M.doc && M.doc.rundown;
    if (rd) { var rl = function (l) { return dvFirst((l || []).filter(function (x) { return dvLv(x.lg) !== "hide" || !!(x.team && dvFav(x.team, x.lg)); })); }; T.doc = Object.assign({}, M.doc, { rundown: Object.assign({}, rd, { now: rl(rd.now), today: rl(rd.today) }) }); }
    return T;
  }
  // the button at the top of Home and, opened, the list: every league with More, Normal and Hide
  function dvTune(wrap) {
    var m = dvLgMap(), nm = Object.keys(m).filter(function (k) { return m[k] === "more"; }).length, nh = Object.keys(m).filter(function (k) { return m[k] === "hide"; }).length;
    var row = el("div", "dv-tune"), sum = el("span", null, !nm && !nh ? "Showing every league" : [nm ? nm + " first" : "", nh ? nh + " hidden" : ""].filter(Boolean).join(" · ")), b = el("button", "dv-tuneb" + (dv.tune ? " on" : "")); b.type = "button"; b.id = "dv-tune";
    b.appendChild(el("span", null, dv.tune ? "Done" : "Your leagues")); b.setAttribute("aria-expanded", dv.tune ? "true" : "false"); b.addEventListener("click", function () { dv.tune = !dv.tune; keepScroll(renderNews); });
    row.appendChild(b); row.appendChild(sum); wrap.appendChild(row);   // the button on the left: on the folded Duo the right end of this row is under the clock
    if (!dv.tune) return;
    var c = el("div", "dv-card dv-tunep"); c.appendChild(el("p", "dv-tx mu", "Choose what Explore Home shows. More puts a league first, Hide leaves it out. Your own teams always show."));
    DV_SPORTS.forEach(function (sp) {
      c.appendChild(el("h4", null, sp[0]));
      sp[1].forEach(function (lg) { if (!LEAGUES[lg]) return; var r = el("div", "dv-tuner"), cur = m[lg] || ""; r.appendChild(el("b", null, LEAGUES[lg].name)); var sg = el("div", "dv-tunes"); sg.setAttribute("role", "group"); sg.setAttribute("aria-label", LEAGUES[lg].name);
        [["more", "More"], ["", "Normal"], ["hide", "Hide"]].forEach(function (o) { var x = el("button", o[0] || "norm", o[1]); x.type = "button"; x.setAttribute("aria-pressed", cur === o[0] ? "true" : "false"); x.addEventListener("click", function () { if (cur === o[0]) return; dvLgSet(lg, o[0]); keepScroll(renderNews); }); sg.appendChild(x); });
        r.appendChild(sg); c.appendChild(r); });
    });
    if (nm || nh) { var rs = el("button", "dv-runm", "Show every league again"); rs.type = "button"; rs.addEventListener("click", function () { Object.keys(m).forEach(function (k) { delete m[k]; }); dvLgSet("", ""); keepScroll(renderNews); }); c.appendChild(rs); }
    wrap.appendChild(c);
  }
  function dvSec(wrap, title, count, star) { var h = el("div", "dv-sec"), b = el("h3", null, title); if (star) b.appendChild(dvStar()); h.appendChild(b); if (count) h.appendChild(el("span", null, count)); wrap.appendChild(h); }
  function dvCard(cls, c1, c2) { var c = el("div", "dv-card" + (cls ? " " + cls : "")); if (c1) c.style.setProperty("--c1", c1); if (c2) c.style.setProperty("--c2", c2); if (c1 || c2) c.classList.add("tint"); return c; }
  function dvPart(card) { var s = el("div", "dv-part"); card.appendChild(s); return s; }
  function dvBtn(label, ic, main, fn) { var b = el("button", "dv-btn" + (main ? " main" : "")); b.type = "button"; if (ic) b.appendChild(icon(ic)); b.appendChild(el("span", null, label)); b.addEventListener("click", function (e) { e.stopPropagation(); fn(e); }); return b; }
  function dvRow() { return el("div", "dv-row"); }
  function dvClaude(label, text, clock) { text = dvClean(text, clock); if (!text) return el("span"); var c = el("div", "dv-cl"); c.appendChild(el("b", null, label)); c.appendChild(el("p", null, text)); return c; }
  function dvGoGame(g) { if (!g) return; var ow = nlOther(); if (ow && !document.documentElement.classList.contains("pn-fwd")) { ow.SlateApp.paneGo("game:" + g.id); return; } openMatchup(g); }
  function dvStoryTap(a, x) { a.addEventListener("click", function (e) { if (nlOpenStory(x, e)) return; if (!x.url) { e.preventDefault(); nlStoryShow(x); } }); }
  // 3.223.3 (DJ: "very small, every news card should contain a small tag for ESPN or The Athletic"): where a story comes
  // from, by the source the feed gave or its link. "" for a story with neither (one from a search or a game's numbers).
  function dvSrcName(x) { var u = String(x.url || ""), s = String(x.src || x.source || ""); return /athletic/i.test(s) || /nytimes\.com\/athletic|theathletic\.com/i.test(u) ? "The Athletic" : /espn/i.test(s) || /espn\.com/i.test(u) ? "ESPN" : ""; }
  function dvSrc(x, ago) { var n = dvSrcName(x), e = el("em", "dv-ago"); if (n) e.appendChild(el("span", "dv-src", n)); if (ago) e.appendChild(document.createTextNode(ago)); return n || ago ? e : null; }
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
  function dvClean(t, clock) { var out = dvSents(t).filter(function (s) { return s && DV_END.test(s) && !(clock && DV_CLOCK.test(s)); }).join(" "); return DV_START.test(out) ? out : ""; }
  // a number card needs a real figure (never a bare place such as "3rd"), a label and a sentence
  function dvOkNum(x) { var v = String(x.value || "").trim(); return /\d/.test(v) && !/^\d+(st|nd|rd|th)$/i.test(v) && String(x.title || "").length >= 8 && !!dvClean(x.text); }

  // ----- the games: picks and points (worker/play.js keeps the shared document) -----
  function dvWeek(ms) { var p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)), d = new Date(p + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
  function dvPath(wk) { return "newsdeep/play-" + (dvMe() === "tester" ? "test-" : "") + wk; }
  function dvDoc(wk) { var p = dvPath(wk || dvWeek(Date.now())); nwSub(p); return nw.docs[p] || null; }
  function dvPicks(doc) { var out = [], pk = (doc && doc.picks) || {}; Object.keys(pk).forEach(function (k) { if (pk[k] && pk[k].ev && pk[k].k !== "lock") out.push(pk[k]); }); return out; }
  // the lock (3.204.0, DJ: "Allow for a user lock where they can pick any game and have their pick for that game boosted in
  // score"): one game a day whose points count double. It is kept beside the picks as "<user>|lock|<day>".
  function dvLocks(doc) { var out = {}, pk = (doc && doc.picks) || {}; Object.keys(pk).forEach(function (k) { var x = pk[k]; if (x && x.k === "lock" && x.ev && !(x.st && Date.parse(x.at) >= Date.parse(x.st))) out[x.u + "|" + x.ev] = 1; }); return out; }
  function dvLockEv() { if (dv.mine.lock !== undefined) return dv.mine.lock; var doc = dvDoc(), x = doc && doc.picks && doc.picks[dvMe() + "|lock|" + dvDay()]; return x ? String(x.ev || "") : ""; }
  function dvLockSet(o) {
    if (!slatePass()) { toast("Log in to make picks"); return; } if (dv.busy.lock) return; var was = dv.mine.lock, on = dvLockEv() !== String(o.ev);
    dv.busy.lock = 1; dv.mine.lock = on ? String(o.ev) : ""; keepScroll(renderNews);
    dvPost({ action: "lock", ev: o.ev, lg: o.lg, day: dvDay(), on: on }, function (err) { delete dv.busy.lock; if (err) { if (was === undefined) delete dv.mine.lock; else dv.mine.lock = was; toast(err); } keepScroll(renderNews); });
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
  function dvDayOf(iso) { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)); } catch (e) { return String(iso).slice(0, 10); } }
  // everyone's week: points, picks right and wrong by kind, picks still open, and any perfect night (DV_NIGHT or more winners
  // in a day, all right). The same sums as scoreWeek in worker/play.js, which keeps each finished week in newsdeep/play-stats.
  function dvScore(doc) {
    var by = {}, res = (doc && doc.res) || {}, locks = dvLocks(doc);
    dvPicks(doc).forEach(function (p) {
      var u = by[p.u] || (by[p.u] = { u: p.u, n: p.n || p.u, pts: 0, right: 0, wrong: 0, open: 0, nights: 0, win: [0, 0], cov: [0, 0], ou: [0, 0], days: {} }), ok = dvRight(p, res), k = p.k === "live" ? "win" : p.k;
      if (ok === true) { u.pts += dvWorth(p, locks); u.right++; if (u[k]) u[k][0]++; } else if (ok === false) { u.wrong++; if (u[k]) u[k][1]++; } else if (!res[p.ev]) u.open++;
      if (p.k === "win") { var dk = dvDayOf(p.st || p.at), d = u.days[dk] || (u.days[dk] = { n: 0, ok: 0 }); d.n++; if (ok === true) d.ok++; }
    });
    Object.keys(by).forEach(function (k) { var u = by[k]; Object.keys(u.days).forEach(function (d) { var x = u.days[d]; if (x.n >= DV_NIGHT && x.ok === x.n) { u.nights++; u.pts += DV_PTS.night; } }); });
    return dvSort(Object.keys(by).map(function (k) { return by[k]; }));
  }
  // 3.211.0-3.218.0 ranked by percent right with a minimum (DV_MIN, now unused); 3.219.0 went back to points, on the line.
  // skipping): the boards rank by the share of decided picks that were right. Only someone with at least DV_MIN decided
  // picks (DV_MIN_ALL on the all-time board) gets a rank; the rest are listed under them, unranked. Ties: more right, then
  // more points. Points stay on the board as the second number.
  var DV_MIN = 10, DV_MIN_ALL = 25;
  function dvPct(r) { var n = r.right + r.wrong; return n ? r.right / n : 0; }
  // 3.219.0: most points wins (Bochner Pool); percent right is shown beside it. Ties: more right, then the better percent.
  function dvSort(rows) {
    rows.forEach(function (r) { r.q = true; });
    return rows.sort(function (a, b) { return b.pts - a.pts || b.right - a.right || dvPct(b) - dvPct(a) || String(a.n).localeCompare(String(b.n)); });
  }
  function dvPctTx(r) { return r.right + r.wrong ? Math.round(100 * dvPct(r)) + "%" : "-"; }
  // every week so far added up: finished weeks from the kept totals, this week as it stands
  function dvAllTime(rows) {
    var p = "newsdeep/play-" + (dvMe() === "tester" ? "test-" : "") + "stats"; nwSub(p); var st = nw.docs[p], cur = dvWeek(Date.now()), by = {};
    var add = function (id, r, wk) { var u = by[id] || (by[id] = { u: id, n: r.n || id, pts: 0, right: 0, wrong: 0, open: 0, nights: 0, win: [0, 0], cov: [0, 0], ou: [0, 0], weeks: 0, best: 0 }); u.n = r.n || u.n; u.pts += r.pts || 0; u.right += r.right || 0; u.wrong += r.wrong || 0; u.open += r.open || 0; u.nights += r.nights || 0; ["win", "cov", "ou"].forEach(function (k) { if (r[k]) { u[k][0] += r[k][0] || 0; u[k][1] += r[k][1] || 0; } }); u.weeks++; if ((r.pts || 0) > u.best) u.best = r.pts || 0; };
    Object.keys((st && st.w) || {}).forEach(function (wk) { if (wk === cur) return; var w = st.w[wk] || {}; Object.keys(w).forEach(function (id) { var r = w[id] || {}; add(id, { n: r.n, pts: r.pts, right: r.r, wrong: r.w, nights: r.nights, win: r.win, cov: r.cov, ou: r.ou }, wk); }); });
    rows.forEach(function (r) { add(r.u, r, cur); });
    return dvSort(Object.keys(by).map(function (k) { return by[k]; }));
  }
  // ----- the day's list (3.204.0, DJ: "every user should have the same games and picks to choose from - only the best of the
  // day"): up to five games from the day's write-up, kept by the server with ESPN's spread and total as they stood when each
  // game went on the list, so everyone picks against the same numbers (worker/play.js, daySlate) -----
  function dvDay() { return dvDayOf(new Date().toISOString()); }
  function dvList() {
    var p = "newsdeep/play-day-" + dvDay(); nwSub(p); var d = nw.docs[p], gs = (d && d.games) || [], now = Date.now();
    // ask the server to make or fill the list: when there is none yet, it is short, or a game still to come has no line
    var want = d !== undefined && slatePass() && (!d || gs.length < 5 || gs.some(function (g) { return !g.lined && Date.parse(g.start) > now; }));
    if (want && now - (dv.ask.list || 0) > 10 * 60000) { dv.ask.list = now; dvPost({ action: "slate" }, function () {}); }
    return gs;
  }
  function dvListed(ev) { var gs = dvList(); for (var i = 0; i < gs.length; i++) if (gs[i].ev === String(ev)) return gs[i]; return null; }
  function dvMine(ev, kind) { var k = dvMe() + "|" + ev + "|" + kind, doc = dvDoc(), sv = doc && doc.picks && doc.picks[k]; return dv.mine[k] !== undefined ? dv.mine[k] : sv ? sv.s : ""; }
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
    dvPost({ action: "pick", ev: o.ev, lg: o.lg, kind: kind, side: side, day: dvDay() }, function (err) { delete dv.busy[k]; if (err) { if (was === undefined) delete dv.mine[k]; else dv.mine[k] = was; toast(err); } keepScroll(renderNews); });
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
      var rec = a ? o.ar : o.hr; if (rec) nm.appendChild(el("em", null, rec)); r.appendChild(nm);
      if (sc && (live || fin)) r.appendChild(el("strong", null, String(a ? sc.a : sc.h)));
      left.appendChild(r);
    });
    m.appendChild(left);
    if (live || fin) { var stt = el("div", "dv-st"); stt.appendChild(el("b", live ? "live" : null, live ? (sc && sc.detail) || "Live" : (sc && /^final/i.test(sc.detail || "") ? sc.detail : "Final"))); var tv0 = (o.tv || [])[0]; if (live && tv0) stt.appendChild(el("span", null, tv0)); m.appendChild(stt); }
    else {
      var rt = el("div", "dv-mr"), st = new Date(o.ms), same = st.toDateString() === new Date().toDateString(); rt.appendChild(el("b", null, nlTime(o.ms)));
      if (!same) rt.appendChild(el("em", null, st.toLocaleDateString("en-US", { weekday: "short" }))); var tv = (o.tv || [])[0]; if (tv) rt.appendChild(el("span", "dv-tv", tv)); var sg = dvListed(o.ev), ln = sg ? [sg.pts ? (sg.fav === "a" ? o.aa : o.ha) + " -" + sg.pts : "", sg.tot ? "O/U " + sg.tot : ""].filter(Boolean).join(" · ") : sb && sb.line; if (ln) rt.appendChild(el("em", null, ln)); m.appendChild(rt);
    }
    return m;
  }
  function dvState(o) { var sb = nl.sb[o.ev], g = o.game; if (sb ? sb.state === "post" : (o.as != null && o.as !== "")) return "fin"; if (sb ? sb.state === "in" : g ? status(g).kind === "live" : false) return "live"; return o.ms && Date.now() >= o.ms ? "late" : "pre"; }
  // one game with everything about it under one header: the matchup, Claude's read, and its games to play
  // 3.218.0 (DJ: "show up to 6 live matchup cards, same design as on slate page ... Same for today's big games ... Can use the
  // color gradients though"): Home's Live now and big games are the slate's own game card (150-game-row.js), on the two
  // teams' colors. null when the game is not one the app has loaded (the old card is used then).
  function dvSlateCard(o) {
    var g = o.game || games().filter(function (y) { return y.league === o.lg && teamMatch(o.away, y.away, o.lg) && teamMatch(o.home, y.home, o.lg); })[0]; if (!g) return null; var r = gameRow(g, "lineup"); r.classList.add("dv-sg");
    r.style.setProperty("--c1", nlHex(o.ac || g.awayColor) || "transparent"); r.style.setProperty("--c2", nlHex(o.hc || g.homeColor) || "transparent");
    var sg = o.ev ? dvList().filter(function (x) { return x.ev === o.ev; })[0] : null; if (sg && sg.tag) { var tg = el("span", "dv-crown", sg.tag);  r.insertBefore(tg, r.firstChild); }
    return r;
  }
  function dvGame(o, kind, kcls, note, text, label, play) {
    var st = dvState(o), c = dvCard("grp" + (st === "live" ? " lv" : ""), nlHex(o.ac), nlHex(o.hc)), p = dvPart(c);
    p.appendChild(dvHead(o.lg, null, "", st === "live" ? "Live" : st === "fin" ? "Final" : kind, st === "live" ? "red" : st === "fin" ? "dim" : kcls, note || o.note || ""));
    // 3.242.0 (DJ): the weather icon, as on every game card; on Explore's own cards it sits in the header, left of the tag (046-weather.js)
    var dwg = o.game || games().filter(function (y) { return y.league === o.lg && teamMatch(o.away, y.away, o.lg) && teamMatch(o.home, y.home, o.lg); })[0], dwx = dwg && st !== "fin" ? wxOf(dwg) : null; if (dwx) { var dk = p.querySelector(".dv-h > .dv-kind"), di = wxIcon(dwx, "dv-wx"); di.setAttribute("role", "img"); di.setAttribute("aria-label", "Weather: " + dwx.say); di.title = dwx.say; var dk = p.querySelector(".dv-h > .dv-kind"); if (dk) dk.parentNode.insertBefore(di, dk); else p.querySelector(".dv-h").appendChild(di); }
    var m = dvMatch(o); p.appendChild(m); if (o.game && !(st === "fin" && !play)) { m.classList.add("tap"); m.addEventListener("click", function () { dvGoGame(o.game); }); }
    // 3.217.0 (DJ: "on the make picks tab, I want a quick read on the matchup and a quick preview for each team, shown before the
    // available picks"): the write-up's notes on each Make Picks game (worker/index.js pnotes, by ESPN game): the matchup read
    // takes the place of the preview text, then how each team comes in. Finished games drop them (the result says it all).
    var pn = play && st !== "fin" ? (dv.pn || {})[String(o.ev)] : null, pr = pn && dvClean(pn.read, true), pa = pn && dvClean(pn.a, true), ph = pn && dvClean(pn.h, true);
    // 3.217.1: a note about the write-up itself ("no head-to-head result in the facts") or filler ("on paper") is hidden
    var pnBad = /\b(the facts|in the facts|searches|on paper)\b/i; if (pnBad.test(pr)) pr = ""; if (pnBad.test(pa)) pa = ""; if (pnBad.test(ph)) ph = "";
    if (pr) { text = pr; label = "The matchup"; }
    if (text) p.appendChild(dvClaude(label || "Why watch", text, true));
    if (pa || ph) {
      var tp = el("div", "dv-tp"); tp.appendChild(el("b", null, "How they come in"));
      (dvSoc(o.lg) ? [[false, ph], [true, pa]] : [[true, pa], [false, ph]]).forEach(function (x) { if (!x[1]) return; var a = x[0], r = el("div", "dv-tpr"); r.style.setProperty("--c1", nlHex(a ? o.ac : o.hc) || "transparent"); var hd = el("div", "dv-tph"); hd.appendChild(badgeFor(a ? o.aa : o.ha, a ? o.away : o.home, nlHex(a ? o.ac : o.hc))); hd.appendChild(el("strong", null, dvShort(a ? o.away : o.home))); r.appendChild(hd); r.appendChild(el("p", null, x[1])); tp.appendChild(r); });
      p.appendChild(tp);
    }
    if (pn && (pr || pa || ph) && pn.w) p.appendChild(el("p", "dv-gen", "Generated by Claude " + nlTime(Date.parse(pn.w))));
    // 3.204.0: three picks, only on the games of the day's list, each closed once the game starts. Soccer: a draw can be picked
    // and there is no spread (ESPN's "spread" there is half a goal, which is just who wins).
    var sg = dvListed(o.ev), lockOn = sg && dvLockEv() === String(o.ev);
    // 3.207.1 (DJ: "If Manchester United is playing, it should ALWAYS be a game of the day for everyone and get a tag saying
    // biggest club in the world"): the server puts the game on the list with its tag (worker/play.js, unitedGame)
    if (sg && sg.tag) { var tg = el("span", "dv-crown", sg.tag); p.insertBefore(tg, m); }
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
      var cur = dvLockEv(), curG = cur && cur !== String(o.ev) ? dvListed(cur) : null, stuck = curG && Date.parse(curG.start) <= Date.now(), lp = dvPart(c), lb = el("button", "dv-lock" + (lockOn ? " on" : "")); lb.type = "button";
      lb.appendChild(el("b", null, lockOn ? "LOCKED" : "LOCK")); lb.appendChild(el("span", null, lockOn ? (shut ? "Your lock. Points on this game count double." : "Your lock: double points here. Tap to take it off.") : shut ? "Closed when the game started." : stuck ? "Your lock is on a game that has started." : "Make this your lock for double points."));
      lb.setAttribute("aria-pressed", lockOn ? "true" : "false"); if (shut || stuck) lb.disabled = true; else lb.addEventListener("click", function (e) { e.stopPropagation(); dvLockSet(o); });
      if (lockOn) c.classList.add("locked"); lp.appendChild(lb);
    }
    var g = o.game, acts = dvRow(); if (sg && !play && st === "pre") acts.appendChild(dvBtn(dvMine(o.ev, "win") || dvMine(o.ev, "cov") || dvMine(o.ev, "ou") ? "Your picks" : "Make your picks", "more", true, function () { dv.tab = "play"; dv.jump = String(o.ev); renderNews(true); })); if (st === "live" && g && typeof openFeed === "function" && LEAGUES[g.league] && /^(nfl|ncaaf|nba|wnba|ncaam|ncaaw|nhl|mlb|epl)$/.test(g.league)) acts.appendChild(dvBtn("Live feed", "more", true, function () { openFeed(g); }));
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
      if (doc.at) c.appendChild(el("p", "dv-gen", "Generated by Claude " + nlTime(Date.parse(doc.at)) + ". It rewrites itself through the day."));
    }
    wrap.appendChild(c);
  }
  // ----- the day's theme: the title over its photo, Claude's paragraph, and the day's games as matchups -----
  function dvTheme(wrap, M) {
    var F = M.page && M.page.feature; if (!F) return {};
    var c = dvCard("grp theme"), hero = el("div", "dv-th"), fp = nlFeaturePic(F, M), fi = fp && fp.img ? nwImg(nwPic(fp.img, 800), "dv-thp") : fp && fp.wait ? el("div", "dv-thp") : null; if (fi) { hero.classList.add("ph"); hero.appendChild(fi); }
    var tx = el("div", "dv-tht"); tx.appendChild(el("span", null, fmtDate((typeof nwx !== "undefined" && nwx.past) || todayInHome(), { weekday: "long", month: "long", day: "numeric" }))); tx.appendChild(el("h2", null, (F.emoji ? F.emoji + " " : "") + F.title)); hero.appendChild(tx); c.appendChild(hero);
    var ftx = dvClean(F.text, true); if (ftx) { var p = dvPart(c); p.appendChild(el("p", "dv-tx", ftx)); if (M.doc && M.doc.at) p.appendChild(el("p", "dv-gen", "Generated by Claude " + nlTime(Date.parse(M.doc.at)))); }
    var shown = {};
    if (F.games.length) {
      var gp = dvPart(c), gh = el("div", "dv-h"); var lgs = {}; F.games.forEach(function (o) { lgs[o.lg] = 1; }); var mixed = Object.keys(lgs).length > 1, both = lgs.ncaam && lgs.ncaaw;
      // 3.204.5 (DJ: "the games in sec/acc challenge finale section are not quite clear that they are CBB vs womens"): when the
      // theme's games come from more than one league, each game wears its own league tag, spelled out for men's and women's
      var tagOf = function (o) { return both && o.lg === "ncaam" ? el("span", "dv-lg", "Men's CBB") : both && o.lg === "ncaaw" ? el("span", "dv-lg", "Women's CBB") : dvLg(o.lg); };
      if (!mixed) gh.appendChild(dvLg(F.lg || F.games[0].lg)); var gn = el("span", "dv-hn"); gn.appendChild(el("b", null, "The games")); gh.appendChild(gn); gh.appendChild(dvKind(String(F.games.length), "gold")); gp.appendChild(gh);
      F.games.forEach(function (o) { shown[o.ev] = 1; var bx = el("div", "dv-mb"); bx.style.setProperty("--c1", nlHex(o.ac) || "transparent"); bx.style.setProperty("--c2", nlHex(o.hc) || "transparent"); if (mixed) { var mr = el("div", "dv-mlr"); mr.appendChild(tagOf(o)); if (o.label) mr.appendChild(el("span", "dv-ml", o.label)); bx.appendChild(mr); } else if (o.label) bx.appendChild(el("span", "dv-ml", o.label)); var m = dvMatch(o); bx.appendChild(m); if (o.game) { bx.classList.add("tap"); bx.addEventListener("click", function () { dvGoGame(o.game); }); } gp.appendChild(bx); });
    }
    wrap.appendChild(c); return shown;
  }
  // ----- headlines: the breaking story big with its photo, then photo tiles two across -----
  function dvBreaking(x) {
    var c = dvCard("grp brk", x.c), a = el(x.url ? "a" : "div", "dv-bk"); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } dvStoryTap(a, x);
    var im = x.img ? nwImg(nwPic(x.img, 800), "dv-ph16") : null; if (im) { var ph = el("div", "dv-phw"); ph.appendChild(im); if (x.kind === "breaking") ph.appendChild(el("span", "dv-flag", "BREAKING")); a.appendChild(ph); }
    var p = el("div", "dv-part"); p.appendChild(dvHead(x.lg, x.t, x.t ? dvShort(x.t.name) : "", !im && x.kind === "breaking" ? "Breaking" : dvAgo(x.ms), !im && x.kind === "breaking" ? "gold" : "dim"));
    p.appendChild(el("h3", "dv-big", x.title)); var bt = dvClean(x.text); if (bt) p.appendChild(el("p", "dv-tx mu", bt)); var bs = dvSrc(x, ""); if (bs) p.appendChild(bs); a.appendChild(p); c.appendChild(a); return c;
  }
  function dvTile(x) {
    var a = el(x.url ? "a" : "div", "dv-card dv-tile" + (x.c ? " tint" : "")); if (x.c) a.style.setProperty("--c1", x.c); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } dvStoryTap(a, x);
    var im = x.img ? nwImg(nwPic(x.img, 400), "dv-ph43") : null; if (im) a.appendChild(im);
    var b = el("div", "dv-tb"), h = el("div", "dv-h"); h.appendChild(dvLg(x.lg)); if (x.t) h.appendChild(teamBadge(x.t)); var nm = el("span", "dv-hn"); if (x.t) { nm.appendChild(el("b", null, dvShort(x.t.name))); if (dvFav(x.t.name, x.lg)) nm.appendChild(dvStar()); } h.appendChild(nm); b.appendChild(h);
    // 3.203.2 (DJ: "This united and Michigan cards don't read right"): a number card is the figure, then what it counts as its
    // label, then the sentence. Write-ups from before this version wrote the text as the rest of a sentence the figure
    // starts ("25" / "Come with seven rebounds..."), so a text that opens on a verb gets the figure back in front of it.
    if (x.value) { b.appendChild(el("strong", "dv-num", x.value)); b.appendChild(el("h4", "dv-numl", String(x.title).replace(/\bNo\. ?\d{1,2} (?=[A-Z])/g, ""))); if (x.text) { var half = /^(is|are|was|were|come|comes|came|go|goes|went|make|makes|made|mark|marks|tie|ties|lead|leads|rank|ranks|stand|stands|sit|sits|has|have|had|separate|separates|belong|belongs)\b/i.test(x.text), tp = el("p", "dv-tx mu"), xt = dvClean(x.text); if (half) { tp.appendChild(el("b", null, x.value + " ")); tp.appendChild(document.createTextNode(x.text.charAt(0).toLowerCase() + x.text.slice(1))); } else tp.textContent = xt; b.appendChild(tp); } }
    // 3.204.0 (DJ: "can you do more than just show the headline? Can you do a short summary for each"): the first sentence or
    // two of the write-up's own summary (ESPN's own line for a headline Claude has not written up yet, without its teaser
    // sentences: questions, exclamations, "we"), never a repeat of the headline
    else { b.appendChild(el("h4", null, x.title)); var sm = dvSents(dvClean(x.text)); if (x.free) sm = sm.filter(function (q) { return !/[?!]$/.test(q) && !/\b(we|we're|we'll|we've|our|us|I|my|here's|here are)\b/i.test(q); }); var sum = sm[0] || ""; if (sum && sum.length < 90 && sm[1]) sum += " " + sm[1]; if (sum && nlNorm(sum) !== nlNorm(x.title)) b.appendChild(el("p", "dv-tx mu", sum)); }
    b.appendChild(dvSrc(x, dvAgo(x.ms))); a.appendChild(b); return a;
  }
  // 3.243.4 (DJ, Dec 12, the unfolded Duo sideways: "Tiles ... are too big. The pictures are too big and it's not using the
  // screen real estate well"): on a wide page (700 points and up) the photo tiles run three across and game cards two
  // across (dvGrid); the photo sizes for it are in 103-news-front.css under the same width.
  function dvWide() { return window.innerWidth >= 700; }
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
  function dvLogoPh(x) { var d = el("div", "dv-ph43 dv-phlogo"); if (x.c) d.style.setProperty("--c1", x.c); if (x.t) d.appendChild(teamBadge(x.t)); else d.appendChild(dvLg(x.lg)); d.setAttribute("aria-hidden", "true"); return d; }
  function dvPairs(wrap, list) { var n = dvWide() ? 3 : 2; dvRows(list, n).forEach(function (row) { var g = el("div", "dv-two" + (row.length === 1 ? " one" : "") + (n === 3 && row.length > 1 ? " three" : "")), pic = row.length > 1 && row.some(function (x) { return !!x.img; }); row.forEach(function (x) { var t = dvTile(x); if (pic && !t.querySelector(".dv-ph43")) t.insertBefore(dvLogoPh(x), t.firstChild); g.appendChild(t); }); wrap.appendChild(g); }); }
  function dvGrid(wrap, cards) { if (!dvWide() || cards.length < 2) { cards.forEach(function (c) { wrap.appendChild(c); }); return; } var g = el("div", "dv-grid"); cards.forEach(function (c) { g.appendChild(c); }); wrap.appendChild(g); }
  // a story with Claude's short version under its photo
  function dvStory(x) {
    var c = dvCard("grp", x.c), a = el(x.url ? "a" : "div", "dv-bk"); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } dvStoryTap(a, x);
    var im = x.img ? nwImg(nwPic(x.img, 800), "dv-ph16") : null; if (im) a.appendChild(im);
    var p = el("div", "dv-part"); p.appendChild(dvHead(x.lg, x.t, x.t ? dvShort(x.t.name) : "", x.tag || "Story", "blue", dvAgo(x.ms))); p.appendChild(el("h3", "dv-hl", x.title));
    if (x.text) p.appendChild(dvClaude("The short version", x.text)); var wy = dvClean(x.why); if (wy) p.appendChild(el("p", "dv-tx mu", wy)); var ss = dvSrc(x, ""); if (ss) p.appendChild(ss); a.appendChild(p); c.appendChild(a); return c;
  }

  // ----- the games section and tab: your score, the leaderboard, what is open, what was settled, the rules -----
  function dvRec(r) { return r[0] + "-" + r[1]; }
  // your record since the games began: every week added up, by kind of pick
  function dvStats(all, who) {
    var me = dvMe(), id = who || me, i = -1; all.forEach(function (r, k) { if (r.u === id) i = k; }); if (i < 0) return null; var r = all[i], own = id === me;
    var c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", own ? "YOU" : String(r.n).slice(0, 3))); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, own ? "Your record" : r.n + "'s record")); nm.appendChild(el("em", null, "All time")); h.appendChild(nm); h.appendChild(dvKind("Stats", "gold")); c.appendChild(h);
    var g = el("div", "dv-me3"), cell = function (big, small) { var d = el("div"); d.appendChild(el("b", null, big)); d.appendChild(el("span", null, small)); g.appendChild(d); };
    cell(String(r.pts), "Points"); cell(r.right + "-" + r.wrong, "Right-wrong"); cell(dvPctTx(r), "Picks right"); c.appendChild(g);
    [["Winners", dvRec(r.win)], ["Against the spread", dvRec(r.cov)], ["Over/under", dvRec(r.ou)], ["Perfect nights", String(r.nights)], ["Best week", r.best + " points"], ["Weeks played", String(r.weeks)]].forEach(function (x) { var d = el("div", "dv-rs"); var n = el("span", "nm"); n.appendChild(el("b", null, x[0])); d.appendChild(n); d.appendChild(el("strong", "dv-sv", x[1])); c.appendChild(d); });
    return c;
  }
  function dvBoard(rows, when, pick) {
    var me = dvMe(), c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", "ALL")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "Leaderboard")); nm.appendChild(el("em", null, when === "last" ? "Last week" : when === "all" ? "All time" : "This week")); h.appendChild(nm); h.appendChild(dvKind("Games", "gold")); c.appendChild(h);
    if (!rows.length) { c.appendChild(el("p", "dv-tx mu", when === "last" ? "Nobody played last week." : "Nobody has picked yet.")); return c; }
    var lastQ = -1; rows.forEach(function (r, k) { if (r.q) lastQ = k; });
    rows.forEach(function (r, i) {
      var d = el(pick ? "button" : "div", "dv-lb" + (r.u === me ? " me" : "") + (pick && (dv.who || me) === r.u ? " sel" : "")); if (pick) { d.type = "button"; d.setAttribute("aria-pressed", (dv.who || me) === r.u ? "true" : "false"); d.addEventListener("click", function () { dv.who = r.u === me ? "" : r.u; keepScroll(renderNews); var t = document.getElementById("dv-rec"); if (t) setTimeout(function () { var t2 = document.getElementById("dv-rec"); if (t2) t2.scrollIntoView({ block: "start", behavior: "smooth" }); }, 80); }); } if (!r.q) d.classList.add("nq"); d.appendChild(el("b", "rk", r.q ? String(i + 1) : "-")); d.appendChild(el("i", null, String(r.n).slice(0, 2))); var n = el("span", "nm"); n.appendChild(el("b", null, r.n + (r.u === me ? " (you)" : ""))); n.appendChild(el("em", null, r.right + "-" + r.wrong + (r.open ? " \u00b7 " + r.open + " open" : "") + (r.nights ? " \u00b7 " + r.nights + " perfect night" + (r.nights > 1 ? "s" : "") : ""))); d.appendChild(n); var bar = el("span", "bar"); bar.style.width = Math.round(8 + 52 * Math.max(0, r.pts) / Math.max(1, rows[0].pts)) + "px"; d.appendChild(bar); var pt = el("strong", null, String(r.pts)); pt.appendChild(el("small", null, "pts")); d.appendChild(pt); c.appendChild(d); });
    // 3.224.0 (DJ, Dec 11: "Think it says based on percentage when that's not true"): the board ranks by points only (3.219.0);
    // the row no longer shows a percent, the number on the right says pts, and this line says how it ranks
    c.appendChild(el("p", "dv-note", "Ranked by points. Underdogs pay more than favorites, so the most right picks doesn't always lead." + (pick && rows.length > 1 ? " Tap a person to see their week, pick by pick." : "")));
    return c;
  }
  // 3.224.0 (DJ, Dec 11: "for each week, allow users to see other users scoring breakdowns in full"): one person's week, pick by
  // pick, every finished game (3.207.0 showed the last nine): what they picked, what it pays and why, right or wrong, the
  // lock's double, perfect nights, adding up to their board total. Arrows step through every week played. Picks on games that
  // aren't final stay hidden for other people (DJ, Dec 2), shown only as a count.
  function dvWeekName(wk) { return "Week of " + fmtDate(wk, { month: "short", day: "numeric" }); }
  function dvWeeks() { var st = nw.docs["newsdeep/play-" + (dvMe() === "tester" ? "test-" : "") + "stats"], out = Object.keys((st && st.w) || {}), cur = dvWeek(Date.now()); if (out.indexOf(cur) < 0) out.push(cur); return out.sort(); }
  function dvWhyPays(p) {
    if (p.k === "cov") return "against the spread"; if (p.k === "ou") return "over/under"; if (p.k === "live") return "live call";
    if (p.st && p.st < DV_NEW) return "old scale";
    var w = Number(p.w) || DV_PTS.win; return p.s === "d" ? "a draw" : w <= 2 ? "big favorite" : w === 3 ? "favorite or toss-up" : w === 4 ? "underdog" : "big underdog";
  }
  function dvBreakdown(doc, who, wk) {
    var me = who || dvMe(), own = me === dvMe(), res = (doc && doc.res) || {}, locks = dvLocks(doc), whoN = "", all = dvPicks(doc).filter(function (p) { return p.u === me; });
    all.forEach(function (p) { if (p.n) whoN = p.n; }); var name = whoN || me;
    var c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", own ? "YOU" : String(name).slice(0, 3))); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, own ? "Your week" : name + "'s week")); h.appendChild(nm); h.appendChild(dvKind("Scoring", "gold")); c.appendChild(h);
    // week arrows: every week that has a board
    var ws = dvWeeks(), wi = ws.indexOf(wk), nav = el("div", "dv-wk"), mk = function (tx, to, lab) { var b = el("button", "dv-wkb", tx); b.type = "button"; b.setAttribute("aria-label", lab); if (!to) b.disabled = true; else b.addEventListener("click", function () { dv.bw = to; keepScroll(renderNews); }); return b; };
    nav.appendChild(mk("‹", wi > 0 ? ws[wi - 1] : (wi < 0 && ws.length ? ws[ws.length - 1] : ""), "Week before")); nav.appendChild(el("span", null, dvWeekName(wk))); nav.appendChild(mk("›", wi >= 0 && wi < ws.length - 1 ? ws[wi + 1] : "", "Week after")); c.appendChild(nav);
    if (!doc) { c.appendChild(el("p", "dv-tx mu", "Loading this week…")); return c; }
    var row = (dvScore(doc).filter(function (r) { return r.u === me; })[0]) || { pts: 0, right: 0, wrong: 0, open: 0, nights: 0 };
    var g = el("div", "dv-me3"), cell = function (big, small) { var d = el("div"); d.appendChild(el("b", null, big)); d.appendChild(el("span", null, small)); g.appendChild(d); };
    cell(String(row.pts), "Points"); cell(row.right + "-" + row.wrong, "Right-wrong"); cell(String(row.nights), row.nights === 1 ? "Perfect night" : "Perfect nights"); c.appendChild(g);
    var done = all.filter(function (p) { return res[p.ev]; }).sort(function (a, b) { return String(a.st).localeCompare(String(b.st)) || String(a.ev).localeCompare(String(b.ev)) || ["win", "live", "cov", "ou"].indexOf(a.k) - ["win", "live", "cov", "ou"].indexOf(b.k); });
    if (!done.length) c.appendChild(el("p", "dv-tx mu", all.length ? "No finished games yet this week." : (own ? "You didn't" : name + " didn't") + " make picks this week."));
    var days = {}; done.forEach(function (p) { var dk = dvDayOf(p.st || p.at); (days[dk] = days[dk] || []).push(p); });
    Object.keys(days).sort().forEach(function (dk) {
      var list = days[dk], wn = 0, wok = 0, sum = 0; c.appendChild(el("div", "dv-bdd", fmtDate(dk, { weekday: "short", month: "short", day: "numeric" })));
      list.forEach(function (p) {
        var ok = dvRight(p, res), r = res[p.ev], lk = !!locks[p.u + "|" + p.ev], pts = ok === true ? dvWorth(p, locks) : 0, d = el("div", "dv-rs"); d.appendChild(dvLg(p.lg)); sum += pts;
        if (p.k === "win") { wn++; if (ok === true) wok++; }
        var n = el("span", "nm"); n.appendChild(el("b", null, dvSoc(p.lg) ? p.ha + " " + r.h + ", " + p.aa + " " + r.a : p.aa + " " + r.a + ", " + p.ha + " " + r.h));
        var what = p.k === "cov" ? (p.s === "y" ? (p.f === "a" ? p.aa : p.ha) + " -" + p.pts : (p.f === "a" ? p.ha : p.aa) + " +" + p.pts) : p.k === "ou" ? (p.s === "o" ? "Over " : "Under ") + p.t : p.k === "live" ? "Live call, " + (p.s === "a" ? p.aa : p.ha) : p.s === "d" ? "Draw" : (p.s === "a" ? p.aa : p.ha) + " to win";
        var base = dvWorth(p, null), why = dvWhyPays(p) + ", pays " + base + (lk ? ", lock x2" : "");
        n.appendChild(el("em", null, what + " · " + why + ": " + (ok === true ? "right" : ok === false ? "wrong" : p.k !== "live" && p.st && Date.parse(p.at) >= Date.parse(p.st) ? "made after the start, no points" : "push, no points"))); d.appendChild(n);
        d.appendChild(el("span", ok === true ? "dv-pts" : "dv-pts no", ok === true ? "+" + pts : "0")); c.appendChild(d);
      });
      if (wn >= DV_NIGHT && wok === wn) { var pn = el("div", "dv-rs"); var nn = el("span", "nm"); nn.appendChild(el("b", null, "Perfect night")); nn.appendChild(el("em", null, wok + " of " + wn + " winners right")); pn.appendChild(el("span", "dv-pts", "★")); pn.appendChild(nn); pn.appendChild(el("span", "dv-pts", "+" + DV_PTS.night)); c.appendChild(pn); sum += DV_PTS.night; }
      c.appendChild(el("div", "dv-bds", "Day total: " + sum + (sum === 1 ? " point" : " points")));
    });
    var open = all.length - done.length; if (open) c.appendChild(el("p", "dv-note", open + (open === 1 ? " pick" : " picks") + " on games still to finish" + (own ? "." : ", shown once each game is final.")));
    if (done.length) c.appendChild(el("div", "dv-bdt", "Week total: " + row.pts + " points"));
    if (!own) { var bk = dvRow(); bk.appendChild(dvBtn("Back to your week", "more", false, function () { dv.who = ""; keepScroll(renderNews); })); c.appendChild(bk); }
    return c;
  }
  function dvRules() {
    var c = dvCard(), h = el("div", "dv-h"); h.appendChild(el("span", "dv-lg", "ALL")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "How it works")); h.appendChild(nm); h.appendChild(dvKind("Rules", "gold")); c.appendChild(h);
    c.appendChild(el("p", "dv-tx", "Points by the line, the scale the Bochner Pool uses: a right pick on an underdog pays more than one on a favorite, using ESPN's line when the game goes on the list. Most points wins the board. A wrong or skipped pick scores 0."));
    [["+2", "Who wins: a big favorite"], ["+3", "Who wins: a small favorite or a toss-up"], ["+4", "Who wins: a small underdog"], ["+5", "Who wins: a big underdog, or a draw in soccer"], ["+3", "Against the spread. A push scores nothing"], ["+3", "Over or under the total"], ["x2", "Your lock: one game a day where every pick's points count double"], ["+" + DV_PTS.night, "A perfect night: " + DV_NIGHT + " or more winners picked in one day, all right"]].forEach(function (x) { var d = el("div", "dv-rs"); d.appendChild(el("span", "dv-pts", x[0])); var n = el("span", "nm"); n.appendChild(el("b", null, x[1])); d.appendChild(n); c.appendChild(d); });
    c.appendChild(el("p", "dv-tx mu", "Each team's button shows what it pays. A big favorite or underdog is one the line has at more than about -165 or +140, close to a 3-point spread in the NFL. Everyone gets the same games each day, up to five of the day's best. A pick or the lock can be changed until the game starts. Other people's picks on a game show once it is final. The weekly board starts over every Monday, and every week counts toward the all-time board. Games before Dec 6 were scored on the old scale and count on this one."));
    return c;
  }

  // the top of Play games: today's card at a glance
  function dvPlayHero(listed, doc, rows) {
    var me = dvMe(), now = Date.now(), gs = dvList(), made = 0, can = 0, open = 0, riding = 0, locks = dvLocks(doc), res = (doc && doc.res) || {}, lockEv = dvLockEv(), lg = lockEv ? dvListed(lockEv) : null;
    gs.forEach(function (g) { var n = 1 + (g.pts && g.fav ? 1 : 0) + (g.tot ? 1 : 0); can += n; ["win", "cov", "ou"].forEach(function (k) { if (dvMine(g.ev, k)) made++; }); if (Date.parse(g.start) > now) open++; });
    dvPicks(doc).forEach(function (p) { if (p.u === me && !res[p.ev] && dvListed(p.ev)) riding += dvWorth(p, lockEv === p.ev ? (function () { var o = {}; o[me + "|" + p.ev] = 1; return o; })() : locks); });
    var c = dvCard("me hero"), h = el("div", "dv-h"); h.appendChild(el("span", "dv-play", "PLAY")); var nm = el("span", "dv-hn"); nm.appendChild(el("b", null, "Today's card")); nm.appendChild(el("em", null, fmtDate(dvDay(), { weekday: "long", month: "short", day: "numeric" }))); h.appendChild(nm); c.appendChild(h);
    c.appendChild(el("h2", "dv-hero", !gs.length ? "Today's games are on the way" : !open ? "Picks are closed for today" : made >= can ? "All your picks are in" : made ? made + " of " + can + " picks made" : gs.length + (gs.length === 1 ? " game" : " games") + ", " + can + " picks"));
    if (gs.length) {
      // one mark per game: how many of its picks are made
      var dots = el("div", "dv-dots"); listed.forEach(function (o, i2) { var g = dvListed(o.ev), n = 1 + (g.pts && g.fav ? 1 : 0) + (g.tot ? 1 : 0), m = 0; ["win", "cov", "ou"].forEach(function (k) { if (dvMine(g.ev, k)) m++; }); var oc = dvOutcome(o, doc), on = oc ? oc.right + oc.wrong : 0, d = el("button", "dv-dotg" + (on ? (!oc.wrong ? " ok" : !oc.right ? " no" : " mix") : m >= n ? " full" : m ? " part" : "") + (lockEv === g.ev ? " lk" : "")); d.type = "button"; if (on) d.style.setProperty("--rp", Math.round(100 * oc.right / on) + "%"); d.appendChild(el("b", null, g.soc ? o.ha + " v " + o.aa : o.aa + " @ " + o.ha)); d.appendChild(el("span", null, on ? (!oc.wrong ? "\u2713 " : !oc.right ? "\u2717 " : "") + oc.right + "/" + on + " right" : m + "/" + n)); d.addEventListener("click", function () { var t = document.getElementById("dv-g-" + g.ev); if (t) t.scrollIntoView({ block: "start", behavior: "smooth" }); }); dots.appendChild(d); });
      c.appendChild(dots);
      var first = gs.filter(function (g) { return Date.parse(g.start) > now; })[0], bits = [];
      if (first) bits.push("Next game starts " + nlTime(Date.parse(first.start)) + "."); if (riding) bits.push(riding + " points riding on your picks.");
      bits.push(lg ? "Your lock: " + (lg.soc ? dvShort(lg.home) + " vs " + dvShort(lg.away) : dvShort(lg.away) + " at " + dvShort(lg.home)) + ", double points." : open ? "No lock yet. Lock one game and its points count double." : "");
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
      var bits = []; if ((g.tv || [])[0] && st.kind !== "over") bits.push(g.tv[0]); if (st.kind === "upcoming" && sb && sb.line) bits.push(sb.line); if (bits.length) out.push(["mu", bits.join(" · ")]);
    }
    if (d && e) {
      var pick = function (ev) { var c = (ev.competitions || [])[0] || {}, me = null, op = null; (c.competitors || []).forEach(function (x) { if (String((x.team || {}).id) === String(e.id)) me = x; else op = x; }); return me && op ? { c: c, me: me, op: op, opn: (op.team || {}).shortDisplayName || (op.team || {}).displayName || "" } : null; };
      var nx = !g && d.next ? pick(d.next) : null;
      if (nx) {
        var dt = new Date(d.next.date), days = Math.round((new Date(dt.toDateString()) - new Date(new Date().toDateString())) / 864e5), when = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days > 0 && days < 7 ? dt.toLocaleDateString("en-US", { weekday: "long" }) : dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
        out.push(["", "Next: " + when + " " + timeText(d.next.date) + " " + vs(nx.me.homeAway === "home", nx.opn)]);
        var tv = []; (nx.c.broadcasts || []).forEach(function (bc) { var n = (bc.media || {}).shortName || ((bc.names || [])[0]); if (n && tv.indexOf(n) === -1) tv.push(n); }); if (tv.length) out.push(["mu", tv.slice(0, 2).join(", ")]);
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
  function dvLgsOf(k) { if (!k) return null; var sp = dvSpOf(k); if (sp) { var l = sp[1].filter(function (x) { return !!LEAGUES[x]; }); return l.length ? l : null; } return LEAGUES[k] ? [k] : null; }
  function dvLgName(k) { var sp = dvSpOf(k); return sp ? sp[0] : LEAGUES[k] ? LEAGUES[k].name : ""; }
  function dvLgTag(k) { var sp = dvSpOf(k); return sp ? sp[0] : LEAGUES[k] ? LEAGUES[k].tag || LEAGUES[k].name : ""; }
  function dvToday() { return state.date === todayInHome() ? games() : []; }
  function dvGo(k) { dv.tab = "home"; dv.lg = k || ""; dv.lgMore = false; dv.tune = false; renderNews(true); window.scrollTo(0, 0); }
  // the leagues on the row, best first: the person's More leagues, leagues with their teams, leagues with games on now, leagues
  // with games today, then the leagues the write-up covers. Hidden leagues stay off the row (they are still under More).
  function dvBarOrder() {
    var gs = dvToday(), cnt = {}, live = {}, fav = {}, out = [], i = 0;
    gs.forEach(function (g) { cnt[g.league] = (cnt[g.league] || 0) + 1; if (status(g).kind === "live") live[g.league] = 1; });
    (typeof myTeamList === "function" ? myTeamList() : []).forEach(function (t) { fav[t.lg] = 1; });
    DV_SPORTS.forEach(function (sp) { sp[1].forEach(function (lg) { if (!LEAGUES[lg] || dvLv(lg) === "hide") return; var w = (dvLv(lg) === "more" ? 1000 : 0) + (fav[lg] ? 300 : 0) + (live[lg] ? 200 : 0) + (cnt[lg] ? 100 + Math.min(cnt[lg], 40) : 0) + (NL_LGS.indexOf(lg) !== -1 ? 20 : 0) - i++ * 0.01; if (w >= 20) out.push([w, lg]); }); });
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
  // More: every league by sport, each sport's own page, and the Your leagues settings
  function dvLgSheet() {
    var o = dvBarOrder(), c = dvCard("dv-lgsh");
    DV_SPORTS.forEach(function (sp) {
      var lgs = sp[1].filter(function (l) { return !!LEAGUES[l]; }); if (!lgs.length) return;
      var hk = "sp:" + sp[0].toLowerCase(), h = el("button", "dv-lgsp" + (dv.lg === hk ? " on" : "")); h.type = "button"; h.appendChild(el("b", null, sp[0])); h.appendChild(el("span", null, lgs.length > 1 ? "All " + sp[0].toLowerCase() : "")); h.appendChild(icon("more")); h.addEventListener("click", function () { dvGo(hk); }); c.appendChild(h);
      var row = el("div", "dv-lgrow"); lgs.forEach(function (lg) { var b = el("button", "csp-c dv-lgc" + (dv.lg === lg ? " on" : "") + (dvLv(lg) === "hide" ? " off" : "")); b.type = "button"; b.appendChild(el("span", null, LEAGUES[lg].name)); if (o.live[lg]) b.appendChild(el("i", "dv-lgdot")); b.addEventListener("click", function () { dvGo(lg); }); row.appendChild(b); }); c.appendChild(row);
    });
    var r = dvRow(); r.appendChild(dvBtn("Your leagues: choose what Home shows", "more", false, function () { dv.tab = "home"; dv.lg = ""; dv.lgMore = false; dv.tune = true; renderNews(true); window.scrollTo(0, 0); })); c.appendChild(r);
    return c;
  }
  // under Home, a way into each league with something today
  function dvLgEnd(wrap) {
    var o = dvBarOrder(), gs = dvToday(), ls = o.list.filter(function (lg) { return gs.some(function (g) { return g.league === lg; }); }).slice(0, 8); if (!ls.length) return;
    dvSec(wrap, "By league", ""); var row = el("div", "dv-lgrow end"); ls.forEach(function (lg) { var b = el("button", "csp-c dv-lgc"); b.type = "button"; b.appendChild(el("span", null, LEAGUES[lg].name)); if (o.live[lg]) b.appendChild(el("i", "dv-lgdot")); b.addEventListener("click", function () { dvGo(lg); }); row.appendChild(b); }); wrap.appendChild(row);
  }
  // a league's (or sport's) own Explore page: its headlines, live games, the person's teams, the rest of today's games,
  // Claude's breakdowns, finals and numbers. Everything comes from what Home already loads, plus the league's own ESPN and
  // Athletic headlines (nwFeed, cached 10 minutes, the same feed News uses). Nothing new is fetched for games.
  function dvLgPage(wrap, M, listed, none) {
    var key = dv.lg, lgs = dvLgsOf(key), has = function (lg) { return lgs.indexOf(lg) !== -1; }, sport = !!dvSpOf(key), any = false, now = Date.now();
    var gs = dvToday().filter(function (g) { return has(g.league); }), byStart = function (a, b) { return (Date.parse(a.moved || a.start) || 0) - (Date.parse(b.moved || b.start) || 0); };
    var live = gs.filter(function (g) { return status(g).kind === "live"; }), up = gs.filter(function (g) { return status(g).kind === "upcoming"; }).sort(byStart), over = gs.filter(function (g) { return status(g).kind === "over"; }).sort(byStart).reverse();
    var hd = el("div", "dv-lgh"); if (!sport && typeof agLogo === "function") hd.appendChild(agLogo(key));
    var tt = el("div"); tt.appendChild(el("h2", null, dvLgName(key))); tt.appendChild(el("span", null, [live.length ? live.length + " live" : "", up.length ? up.length + " to come" : "", over.length ? over.length + (over.length === 1 ? " final" : " finals") : ""].filter(Boolean).join(" · ") || "No games today")); hd.appendChild(tt);
    if (live.length) hd.classList.add("lv"); wrap.appendChild(hd);
    var card = function (g) { return dvSlateCard({ game: g, lg: g.league, ac: g.awayColor, hc: g.homeColor, ev: "" }) || dvGame(dvFromGame(g), "Game", "gold", "", "", ""); };
    var more = function (k, n, total, label) { if (total <= n) return; var r = dvRow(); r.appendChild(dvBtn(dv.lgAll[k] ? "Show less" : "Show all " + total + " " + label, "more", false, function () { dv.lgAll[k] = !dv.lgAll[k]; keepScroll(renderNews); })); wrap.appendChild(r); };
    // headlines: what the write-up says about these leagues first, then the leagues' own newest headlines
    var seen = {}, heads = [], push = function (x) { var k2 = String(x.title || "").toLowerCase(); if (!k2 || seen[k2] || (x.url && seen[x.url])) return; seen[k2] = 1; if (x.url) seen[x.url] = 1; heads.push(x); };
    [M.lead].concat(M.brk, M.items).forEach(function (x) { if (x && has(x.lg) && !x.value && !x.free) push(x); });
    lgs.forEach(function (lg) {
      var c = nw.feeds[lg]; if (!c || (!c.busy && now - c.at > 10 * 60000)) nwFeed(lg).then(nwRedraw, function () {});
      ((c && c.items) || []).forEach(function (a) { var ms = Date.parse(a.at) || 0; if (a.kind === "Media" || /highlights$/i.test(a.title) || now - ms > 3 * 864e5) return; var t = (typeof ncTeamOf === "function" ? ncTeamOf(a) : null) || nwFindTeam(a.title, lg); push({ kind: a.kind === "HeadlineNews" && now - ms < 6 * 3600000 ? "breaking" : "news", lg: lg, title: a.title, text: a.desc && a.desc.length > 20 ? String(a.desc).replace(/^\s*[—-]\s*/, "") : "", url: a.url, src: a.src, at: a.at, img: a.img || "", free: true, t: t, c: (t && nlHex(t.c1)) || "", ms: ms || now }); });
    });
    heads = heads.filter(function (x) { return !x.free; }).concat(heads.filter(function (x) { return x.free; }).sort(function (a, b) { return b.ms - a.ms; }));
    if (heads.length) {
      var top = heads.filter(function (x) { return x.img; })[0] || heads[0], rest = heads.filter(function (x) { return x !== top; }), n0 = dv.lgAll[key + "|h"] ? 14 : 6;
      dvSec(wrap, "Headlines", ""); wrap.appendChild(dvBreaking(top)); dvPairs(wrap, rest.slice(0, n0)); more(key + "|h", 6, Math.min(rest.length, 14), "headlines"); any = true;
    }
    if (live.length) { var nl0 = dv.lgAll[key + "|l"] ? 16 : 6; dvSec(wrap, "Live now", live.length + (live.length === 1 ? " game" : " games")); dvGrid(wrap, live.slice(0, nl0).map(card).filter(Boolean)); more(key + "|l", 6, Math.min(live.length, 16), "live games"); any = true; }
    if (dvMineTab(wrap, M, null, lgs) !== false) any = true;
    if (up.length) { var nu = dv.lgAll[key + "|u"] ? 16 : 6; dvSec(wrap, "Still to come", up.length + (up.length === 1 ? " game" : " games")); dvGrid(wrap, up.slice(0, nu).map(card).filter(Boolean)); more(key + "|u", 6, Math.min(up.length, 16), "games"); any = true; }
    var pk = listed.filter(function (o) { return has(o.lg) && dvState(o) === "pre"; });
    if (pk.length) { var pr = dvRow(); pr.appendChild(dvBtn("Make picks on " + pk.length + (pk.length === 1 ? " game" : " games") + " here", "more", true, function () { dv.tab = "play"; dv.lg = ""; dv.jump = String(pk[0].ev); renderNews(true); })); wrap.appendChild(pr); }
    var st2 = M.stories.filter(function (x) { return has(x.lg); }).slice(0, 4); if (st2.length) { dvSec(wrap, "More on the stories", String(st2.length)); dvGrid(wrap, st2.map(dvStory)); any = true; }
    var rc = M.recaps.filter(function (o) { return has(o.lg); }), rcd = {}; rc.forEach(function (o) { if (o.game) rcd[o.game.id] = 1; });
    var fins = rc.map(function (o) { return dvGame(o, "Final", "dim", "", o.text, o.title || "How it ended"); }).concat(over.filter(function (g) { return !rcd[g.id]; }).map(card).filter(Boolean));
    if (fins.length) { var nf = dv.lgAll[key + "|f"] ? 16 : 6; dvSec(wrap, "In the books", fins.length + (fins.length === 1 ? " final" : " finals")); dvGrid(wrap, fins.slice(0, nf)); more(key + "|f", 6, Math.min(fins.length, 16), "finals"); any = true; }
    var nums = M.nums.filter(function (x) { return has(x.lg) && dvOkNum(x); }).slice(0, 6); if (nums.length) { dvSec(wrap, "Stats", String(nums.length)); dvPairs(wrap, nums); any = true; }
    var sl = lgs.filter(function (lg) { return typeof SDG_LGS !== "undefined" && SDG_LGS.indexOf(lg) !== -1; });
    if (sl.length) { var sr = dvRow(); sr.classList.add("dv-lgst"); sl.forEach(function (lg) { sr.appendChild(dvBtn((sl.length > 1 ? LEAGUES[lg].tag + " " : "") + "Standings", "more", false, function () { openStandings(lg); })); }); wrap.appendChild(sr); }
    if (!any) none(M.loading ? "Loading " + dvLgName(key) + "…" : "No " + dvLgName(key) + " games or news today.");
  }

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
    if (!/^(home|play)$/.test(dv.tab)) dv.tab = "home";
    if (dv.lg && !dvLgsOf(dv.lg)) dv.lg = "";
    var pin = el("div", "dv-pin"), st = el("div", "dv-tabs"); st.setAttribute("role", "group"); st.setAttribute("aria-label", "Explore");
    [["home", "Home"], ["play", "Make Picks"]].forEach(function (t) { var on = dv.tab === t[0], b = el("button", null, t[1]); b.type = "button"; b.setAttribute("aria-pressed", on ? "true" : "false"); b.addEventListener("click", function () { if (on && !dv.lg && !dv.lgMore) return; dv.tab = t[0]; dv.lg = ""; dv.lgMore = false; renderNews(true); window.scrollTo(0, 0); }); st.appendChild(b); });
    pin.appendChild(st); pin.appendChild(dvLgBar(isl)); wrap.appendChild(pin);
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
      wrap.appendChild(dvPlayHero(listed, doc, rows));
      if (listed.length) {
        dvSec(wrap, "Today's games", "The same for everyone");
        listed.forEach(function (o, i) { var c = dvGame(o, "Game " + (i + 1) + " of " + listed.length, "gold", "", o.text || "", o.label ? "Why watch" : "What decides it", true); c.id = "dv-g-" + o.ev; wrap.appendChild(c); });
      }
      var lw = dvWeek(Date.now() - 7 * 864e5), ld = dv.brd === "last" ? dvDoc(lw) : doc, allT = dvAllTime(rows); if (dv.brd === "last") dvSettle(ld, lw);
      dvSec(wrap, "Leaderboard", "");
      var seg = el("div", "dv-seg"); seg.setAttribute("role", "group"); [["week", "This week"], ["last", "Last week"], ["all", "All time"]].forEach(function (t) { var b = el("button", null, t[1]); b.type = "button"; b.setAttribute("aria-pressed", dv.brd === t[0] ? "true" : "false"); b.addEventListener("click", function () { dv.brd = t[0]; dv.bw = ""; keepScroll(renderNews); }); seg.appendChild(b); }); wrap.appendChild(seg);
      wrap.appendChild(dvBoard(dv.brd === "last" ? dvScore(ld) : dv.brd === "all" ? allT : rows, dv.brd, true));
      // 3.207.0 (DJ: "On leaderboard, allow users to select other users to see their stats"): tap a person on the board and the
      // record and results under it are theirs (finished games only); tap yourself, or the button, to come back
      if (dv.who && !allT.some(function (r) { return r.u === dv.who; })) dv.who = "";
      // 3.224.0: the person's week, pick by pick (any week, by its arrows), then their all-time record
      var bw = dv.bw || (dv.brd === "last" ? lw : dvWeek(Date.now())), bd = bw === dvWeek(Date.now()) ? doc : bw === lw ? dvDoc(lw) : dvDoc(bw); if (bw !== dvWeek(Date.now())) dvSettle(bd, bw);
      var bk2 = dvBreakdown(bd, dv.who, bw); bk2.id = "dv-rec"; wrap.appendChild(bk2);
      var sc = dvStats(allT, dv.who); if (sc) wrap.appendChild(sc);
      dvSec(wrap, "Rules", ""); wrap.appendChild(dvRules());
      if (dv.jump) { var jt = document.getElementById("dv-g-" + dv.jump); dv.jump = ""; if (jt) setTimeout(function () { jt.scrollIntoView({ block: "start" }); }, 60); }
    } else if (dv.lg) {
      dvLgPage(wrap, M, listed, none);
    } else {
      // Home: the same write-up for everyone, shaped by the person's own leagues (dvTuned)
      dvTune(wrap); M = dvTuned(M); var tuned = Object.keys(dvLgMap()).length > 0;
      dvRundown(wrap, M);
      var shown = dvTheme(wrap, M); if (Object.keys(shown).length || wrap.querySelector(".dv-run")) any = true;
      // headlines
      var newsAll = [M.lead].concat(M.items.filter(function (x) { return !((x.kind === "number" || x.kind === "fun") && x.value); })).filter(Boolean), brk = M.brk.filter(function (x) { return x.img; })[0] || M.brk[0] || M.lead, used = {};
      if (brk) {
        var rest = newsAll.filter(function (x) { return x !== brk && x.img && !/fantasy|betting|\bodds\b|\bDFS\b|rankings:/i.test(x.title); });
        // the stories Claude has summarized come first, newest first, then ESPN's newest headlines
        rest = rest.filter(function (x) { return !x.free; }).concat(rest.filter(function (x) { return x.free; })).slice(0, 6);
        dvSec(wrap, "Headlines", (rest.length + 1) + (rest.length ? " stories" : " story")); wrap.appendChild(dvBreaking(brk)); used[brk.title] = 1; rest.forEach(function (x) { used[x.title] = 1; }); dvPairs(wrap, rest); any = true;
      }
      // live now
      var lives = dvFirst(nlLive().map(function (x) { return dvFromGame(x.g); }).filter(dvOkGame));
      if (lives.length) { dvSec(wrap, "Live now", lives.length + (lives.length === 1 ? " game" : " games")); dvGrid(wrap, lives.slice(0, 6).map(function (o) { return dvSlateCard(o) || dvGame(o, "Live", "red", "", "", ""); })); any = true; }
      // the day's games: the pick 'em list first, then the other big ones
      var F = M.page && M.page.feature, big = listed.map(function (o) { return { o: o, text: o.text, label: o.label ? "Why watch" : "What decides it", kind: "Pick 'em" }; });
      (F ? F.games : []).forEach(function (o) { if (!big.some(function (b) { return b.o.ev === o.ev; })) big.push({ o: o, text: o.text, label: "Why watch", kind: o.label || "Big game" }); });
      M.previews.forEach(function (o) { if (!big.some(function (b) { return b.o.ev === o.ev; })) big.push({ o: o, text: o.text, label: "What decides it", kind: "Preview" }); });
      if (tuned) { big = big.filter(function (b) { return dvOkGame(b.o); }); big = big.filter(function (b) { return dvLv(b.o.lg) === "more"; }).concat(big.filter(function (b) { return dvLv(b.o.lg) !== "more"; })); }
      big = big.filter(function (b) { return dvState(b.o) !== "fin" && !lives.some(function (l) { return l.ev && l.ev === b.o.ev; }); }).slice(0, 6);
      // 3.209.0 (DJ, 9:59 PM CT: "This says today's games but I think they are tomorrow. Need to know the devices time zone"):
      // the late write-ups preview the next day's games, so the games are split by the phone's own calendar day: today's
      // under "Today's big games", tomorrow's under "Tomorrow's big games", anything later left out
      var dayN = function (ms) { var d = new Date(ms), t = new Date(); d.setHours(12, 0, 0, 0); t.setHours(12, 0, 0, 0); return Math.round((d - t) / 864e5); };
      [[0, "Today's big games"], [1, "Tomorrow's big games"]].forEach(function (x) {
        var part = big.filter(function (b) { var ms = b.o.ms || Date.parse(b.o.start) || 0; return ms ? dayN(ms) === x[0] || (x[0] === 0 && dayN(ms) < 0) : x[0] === 0; });
        if (part.length) { dvSec(wrap, x[1], part.length + (part.length === 1 ? " game" : " games")); dvGrid(wrap, part.map(function (b) { return dvSlateCard(b.o) || dvGame(b.o, b.kind, "gold", "", b.text, b.label); })); any = true; }
      });
      // Claude's breakdowns
      var more = M.stories.filter(function (x) { return !used[x.title]; }).slice(0, 4); if (more.length) { dvSec(wrap, "More on the stories", String(more.length)); dvGrid(wrap, more.map(dvStory)); any = true; }
      // finished games, with Claude's recap
      var rc = M.recaps.slice(0, 3); if (rc.length) { dvSec(wrap, "In the books", rc.length + (rc.length === 1 ? " final" : " finals")); dvGrid(wrap, rc.map(function (o) { return dvGame(o, "Final", "dim", "", o.text, o.title || "How it ended"); })); any = true; }
      // numbers
      var nums = M.nums.filter(dvOkNum).slice(0, 6); if (nums.length) { dvSec(wrap, "Stats", String(nums.length)); dvPairs(wrap, nums); any = true; }
      // the games: the week's board, the same for everyone, and a way in
      dvSec(wrap, "Make picks", ""); wrap.appendChild(dvBoard(rows, "week")); var pr = dvRow(); pr.appendChild(dvBtn(listed.length ? "Make today's picks" : "Make picks", "more", true, function () { dv.tab = "play"; renderNews(true); window.scrollTo(0, 0); })); wrap.appendChild(pr);
      if (!any) none(M.loading ? "Loading Explore…" : "Nothing here yet today.");
      if (any) dvLgEnd(wrap);
      if (any) { var dn = el("div", "dv-done"); dn.appendChild(el("b", null, "You're caught up")); if (M.doc && M.doc.at) dn.appendChild(el("span", null, "Last written at " + nlTime(Date.parse(M.doc.at)) + ". It updates through the day.")); wrap.appendChild(dn); }
    }
    nlSbPoll();
    return true;
  }
