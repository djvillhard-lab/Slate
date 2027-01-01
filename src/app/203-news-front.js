  // ---------- News: the Front Page (3.139.0, DJ Nov 25, 2026) ----------
  // DJ: "Remove the tabs. Keep just front page. Make this page the same for every user and update on a schedule. No
  // generation or customization. ... I want this to be more about Claude and slate than anything ... I liked the design
  // that included the pills at the top to filter the information shown below. I think there should be a news homepage,
  // but those pill type selections to further filter the information shown."
  // So News is one page for everyone, drawn from the shared doc newsdeep/<day>-w-wire that Claude writes on a schedule
  // (worker/newswire.js, every 3 hours 6 AM to midnight Central): a lead, story breakdowns, previews of the games coming up, recaps of the ones
  // that ended, a snapshot of each league, numbers and fun facts. The pills on top filter it: Home, Breaking, Up next,
  // Recaps, Numbers, and one per league. Nothing here calls Claude. ESPN's and The Athletic's own headlines (free) fill
  // in what has been published since the last write, and the whole page before the day's first one.
  // History: 3.136.0-3.138.0 tried eight layouts as tabs (203-news-lab.js); DJ picked the combined one. docs/pages/news.md.
    var nl = { wx: {}, f: "home", prev: null, last: 0, story: null, back: null, all: false, open: false };
  function nlPath(day) { return "newsdeep/" + (day || todayInHome()) + "-w-wire"; }
  function nlDayBefore(iso) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }
  function nlHex(v) { v = String(v || ""); return hexOk(v) ? v : hexOk("#" + v) ? "#" + v : ""; }
  function nlTime(ms) { return timeText(new Date(ms).toISOString()); }
  // ----- the model every layout draws from -----
  function nlFeedItem(url) { var it = null; if (url) Object.keys(nw.feeds).some(function (k) { it = nwItem(k, url); return !!it; }); return it; }
  function nlWords(t) { return normT(t).split(" ").filter(function (w) { return w.length > 3; }); }
  // the photo's caption shares a name with ESPN's headline and nothing with ours
  function nlOffPic(it, x) { var c = nlWords(it.inm), n = nlWords(x.title), e = nlWords(it.title); return c.some(function (w) { return e.indexOf(w) !== -1; }) && !c.some(function (w) { return n.indexOf(w) !== -1; }); }
  // another ESPN photo in the league's feed of a person our headline names (full name, or a long first or last name); "" = none
  function nlNamePic(x) {
    var nm = String(x.title).match(/[A-Z][\w'.-]+ [A-Z][\w'.-]+/g) || [], hit = "";
    (((nw.feeds[x.lg] || {}).items) || []).some(function (a) {
      if (!/\/photo\//.test(a.img || "") || nlWords(a.inm).length > 5) return false; var c = " " + normT(a.inm) + " ";
      return nm.some(function (n) { n = normT(n); if (nwFindTeam(n, x.lg)) return false; if (c.indexOf(" " + n + " ") !== -1 || n.split(" ").some(function (w) { return w.length > 7 && c.indexOf(" " + w + " ") !== -1; })) hit = a.img; return !!hit; });
    });
    return hit;
  }
  var NL_LGS = ["nfl", "nba", "ncaaf", "ncaam", "nhl", "mlb", "epl", "ncaaw"];   // the same leagues the server writes about
  function nlModel() {
    // 3.144.2 (DJ: "News doesn't need the day picker. Should only show the updated news for the current time"): always today
    nwfLoad(); var today = todayInHome(), past = false, path = nlPath(today); nwSub(path);
    var ok = function (d) { return !!(d && d.at && ((d.items || []).length || d.lead)); };
    // 3.148.1: the app's day turns over at 4 AM, the server's pages at midnight Central. Between the two the page for the
    // new calendar day may already exist (a write-up after midnight), so the newer of the two is the one shown.
    var cal = todayInHome(); try { cal = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); } catch (e) {}
    if (cal > today) { var cp = nlPath(cal); nwSub(cp); if (ok(nw.docs[cp]) && (!ok(nw.docs[path]) || nw.docs[cp].at > nw.docs[path].at)) path = cp; }
    var doc = nw.docs[path], has = ok(doc), wr = doc && doc.writing, busy = !!(wr && wr.at && !wr.error && Date.now() - Date.parse(wr.at) < 10 * 60000);
    // after midnight, before the day's first write: last night's page stays up
    if (!past && !has && doc !== undefined) { var yp = nlPath(nlDayBefore(today)); nwSub(yp); if (ok(nw.docs[yp])) { doc = nw.docs[yp]; has = true; } }
    var lgs = NL_LGS.filter(function (k2) { return LEAGUES[k2] && bxBase(k2); }), per = {}, loading = doc === undefined, now = Date.now();
    if (past) lgs = [];
    lgs.forEach(function (lg) { var c = nw.feeds[lg]; if (!c || (!c.busy && now - c.at > 10 * 60000)) nwFeed(lg).then(nwFeedIn, function () {}); if (c && c.items) per[lg] = c.items; else loading = true; });
    var fill = function (x) {   // the photo, team and color for one entry
      var it = nlFeedItem(x.url); if (it && it.img) x.img = it.img;
      var ct = x.team ? nwTeam(x.team, x.lg) : null, tt = ct ? nwFindTeam(x.title, x.lg) : null;
      if (ct && tt && tt !== ct && nwFindTeam(x.title, x.lg, [ct])) ct = nwFindTeam(x.title, x.lg, [ct, tt]) || ct;   // 3.218.0: the headline names both teams: the one it names first is the card's team
      // DJ, Dec 30: "Why is this story showing sixers?" (the Warriors-Wizards trade, linked to ESPN's story on LeBron's reaction): a
      // headline Slate wrote names its own team before ESPN's tags do, and keeps ESPN's photo only when it isn't of ESPN's other angle
      var ht = x.free ? null : nwFindTeam(x.title, x.lg), et = it ? ncTeamOf(it) : null; x.t = ct || ht || et;
      if (it && it.img && ht && et && et !== ht && et !== ct && nlOffPic(it, x)) x.img = nlNamePic(x);
      if (!x.img) x.img = nlNamePic(x);   // no photo of its own: one of a person the headline names
      if (x.value && x.kind !== "fun" && x.kind !== "breaking") x.kind = "number";   // Claude sometimes files a number under "news"
      x.c = (x.t && nlHex(x.t.c1)) || ""; x.ms = Date.parse(x.at) || now; return x;
    };
    var free = function (a) { return fill({ kind: a.kind === "HeadlineNews" && now - (Date.parse(a.at) || 0) < 6 * 3600000 ? "breaking" : "news", tag: "", lg: a.lg, team: "", title: a.title, text: a.desc && a.desc.length > 20 ? String(a.desc).replace(/^\s*[—-]\s*/, "") : "", value: "", url: a.url, src: a.src, at: a.at, free: true }); };
    var items = [], seen = {}, add = function (x) { var key = x.url || x.title; if (seen[key] || seen[String(x.title).toLowerCase()]) return; seen[key] = 1; seen[String(x.title).toLowerCase()] = 1; items.push(x); };
    var lead = null, stories = [], wrote = function (x) { return !x.free; }, isNum = function (x) { return (x.kind === "number" || x.kind === "fun") && !!x.value; };
    if (has) {
      dvNoApp(doc);   // sentences about the app itself are left out (204-discover.js)
      if (doc.lead) { lead = fill(Object.assign({}, doc.lead)); seen[lead.url || lead.title] = 1; }
      stories = (doc.stories || []).map(function (x) { var y = fill(Object.assign({}, x)); seen[y.url || y.title] = 1; seen[String(y.title).toLowerCase()] = 1; return y; });
      (doc.items || []).forEach(function (x) { add(fill(Object.assign({}, x))); });
      // 3.140.5 (DJ: "The wire in news should go back all through the day"): Claude's entries only reach back as far as
      // its passes chose to, so the rest of today's stories from ESPN and The Athletic (since midnight, and anything
      // newer than the last pass) fill the wire in as they are. They are marked free: the top of the page stays Claude's.
      var mid = new Date(); mid.setHours(0, 0, 0, 0); var from = mid.getTime();
      lgs.forEach(function (lg) { (per[lg] || []).forEach(function (a) { var ts = Date.parse(a.at) || 0; if (ts >= from && ts <= now + 60000 && a.kind !== "Media" && !/highlights$/i.test(a.title)) add(free(a)); }); });
    } else {
      var pool = [];
      lgs.forEach(function (lg) { var n = 0; (per[lg] || []).forEach(function (a) { if (a.kind === "Media" || /highlights$/i.test(a.title) || now - (Date.parse(a.at) || 0) > 30 * 3600000) return; if (a.kind === "HeadlineNews" || n++ < 4) pool.push(a); }); });
      pool.forEach(function (a) { add(free(a)); });
    }
    items.sort(function (a, b) { return b.ms - a.ms; });
    if (!has) items = items.slice(0, 26);
    if (!lead) { lead = items.filter(function (x) { return x.img && x.kind !== "number" && x.kind !== "fun"; })[0] || items[0] || null; }
    if (lead) items = items.filter(function (x) { return x !== lead; });
    // a page written before 3.143.0 has no breakdowns of its own: Claude's five newest entries stand in until the next write
    if (has && !stories.length) { stories = items.filter(function (x) { return wrote(x) && !isNum(x); }).slice(0, 5); items = items.filter(function (x) { return stories.indexOf(x) === -1; }); }
    // Claude's previews (games still to come) and recaps (finished), each with the app's own game when it has one
    var gs = games(), own = function (x) { x.game = x.id ? gs.filter(function (y) { return String(y.id) === String(x.id); })[0] || null : null; x.ms = Date.parse(x.start) || 0; return x; };
    var recaps = has ? (doc.recaps || []).map(function (x) { return own(Object.assign({}, x)); }) : [], done = {}; recaps.forEach(function (x) { done[x.ev] = 1; });
    var previews = has ? (doc.previews || []).map(function (x) { return own(Object.assign({}, x)); }).filter(function (x) { return !done[x.ev] && (past || x.ms > now - 4 * 3600000) && !(x.game && status(x.game).kind === "over") && !(nl.sb[x.ev] && nl.sb[x.ev].state === "post"); }) : [];
    // 3.163.0: the page Claude designed for this write-up (theme, its own sections, names, order); games in it get the app's game
    var page = has && doc.page && typeof doc.page === "object" ? { feature: doc.page.feature && doc.page.feature.title ? Object.assign({}, doc.page.feature, { games: (doc.page.feature.games || []).map(function (y) { return own(Object.assign({}, y)); }), stories: (doc.page.feature.stories || []).map(function (y) { var z = fill(Object.assign({}, y)); seen[z.url || z.title] = 1; return z; }) }) : null, theme: doc.page.theme || null, emoji: doc.page.emoji || {}, titles: doc.page.titles || {}, order: Array.isArray(doc.page.order) ? doc.page.order : [], specials: (Array.isArray(doc.page.specials) ? doc.page.specials : []).map(function (sp) { return Object.assign({}, sp, { items: (sp.items || []).map(function (y) { var o = Object.assign({}, y); return o.ev ? own(o) : o; }) }); }) } : null;
    // 3.144.2 (DJ: "anything new since last generation, or since last time I viewed the page, should show some sort of
    // indicator"): what was written or published after this person last had News open, kept on this phone. The marks stay
    // for the visit and are gone on the next one (a visit ends once News has been off screen for two minutes).
    if (nl.prev == null || now - nl.last > 120000) { var sv = null; try { sv = JSON.parse(localStorage.getItem("slate-newsseen") || "null"); } catch (e) {} nl.prev = nl.prev == null ? (sv && Number(sv.t)) || 0 : nl.last; }
    nl.last = now; try { localStorage.setItem("slate-newsseen", JSON.stringify({ d: todayInHome(), t: now })); } catch (e) {}
    var isNew = function (x) { return nl.prev > 0 && Math.max(x.free ? x.ms : 0, Date.parse(x.w) || (x.free ? 0 : x.ms)) > nl.prev; };
    items.concat(stories, lead ? [lead] : [], previews, recaps).forEach(function (x) { x.nw = isNew(x); });
    // Just In: breaking headlines exactly as ESPN and The Athletic publish them, the moment they are in the feed (no wait for Claude)
    var brk = items.filter(function (x) { return x.kind === "breaking" && (past || now - x.ms < 8 * 3600000); });
    return { doc: doc, has: has, busy: busy, past: past, page: page, lead: lead, stories: stories, brk: brk, items: items, previews: previews, recaps: recaps, nums: items.filter(function (x) { return (x.kind === "number" || x.kind === "fun") && x.value; }),
      news: items.filter(function (x) { return !((x.kind === "number" || x.kind === "fun") && x.value); }), top: (has ? items.filter(wrote) : items).filter(function (x) { return !((x.kind === "number" || x.kind === "fun") && x.value); }), leagues: has ? (doc.leagues || []).filter(function (x) { return LEAGUES[x.key] && (x.text || x.line); }) : [], nNew: items.concat(stories, lead ? [lead] : [], previews, recaps).filter(function (x) { return x.nw; }).length, loading: loading, per: per, lgs: lgs };
  }
  // ----- shared pieces -----
  // 3.143.0 (DJ: "I don't like the section titles"): every section title in one place
  var NL_KIND = { breaking: ["Breaking", "🚨"], number: ["Number", "🔢"], fun: ["Did you know", "🎲"] };
  function nlPill(text, cls, em) { var p = el("span", "nl-pill" + (cls ? " " + cls : "")); if (em) p.appendChild(nwEm(em)); p.appendChild(document.createTextNode(text)); return p; }
  function nlTags(x, dark) {
    var r = el("div", "nl-kr"), kd = NL_KIND[x.kind], tag = kd ? kd[0] : x.tag || "";
    if (tag) r.appendChild(nlPill(tag, dark ? "dk" : x.kind === "breaking" ? "red" : kd ? "acc" : "", kd ? kd[1] : nwCatEm(tag)));
    var lt = (LEAGUES[x.lg] || {}).tag; if (lt) r.appendChild(nlPill(lt, dark ? "dk" : "", ""));
    if (x.nw) r.appendChild(nlPill("New", dark ? "dk" : "acc", ""));
    return r;
  }
  function nlLink(x, cls) { var a = el(x.url ? "a" : "div", cls); if (x.url) { a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; } if (x.c) a.style.setProperty("--c", x.c); a.addEventListener("click", function (e) { nlOpenStory(x, e); }); return a; }
  function nlSrc(x) { return x.url ? el("span", "nl-src", "Read it on " + (x.src || "ESPN") + " ›") : null; }
  function nlImg(x, cls, w) { return x.img ? nwImg(nwPic(x.img, w || 400), cls) : null; }
  function nlH(title, right, em) { var h = el("div", "nl-h"), tb = el("b", null, title); if (em) { tb.insertBefore(nwEm(em), tb.firstChild); h.classList.add("em"); } h.appendChild(tb); if (right) h.appendChild(typeof right === "string" ? el("span", null, right) : right); return h; }
  // a text entry: tags, headline, summary, link, and a thumbnail on the right
  function nlEntry(x, cls) {
    var a = nlLink(x, "nl-e" + (cls ? " " + cls : "")), top = nlTags(x); if (x.t) top.insertBefore(teamBadge(x.t), top.firstChild); top.appendChild(el("span", "nl-tm", nlTime(x.ms))); a.appendChild(top);
    if ((x.kind === "number" || x.kind === "fun") && x.value) { a.classList.add("num"); a.appendChild(el("b", "n", x.value)); var d = el("div"); d.appendChild(el("h4", null, x.title)); if (x.text) d.appendChild(el("p", null, x.text)); a.appendChild(d); return a; }
    var d2 = el("div"); d2.appendChild(el("h4", null, x.title)); if (x.text) d2.appendChild(el("p", null, x.text)); var s = nlSrc(x); if (s) d2.appendChild(s); a.appendChild(d2);
    var im = nlImg(x, "th", 240); if (im) a.appendChild(im);
    return a;
  }
  function nlWrap(body, cls) {
    var pad = 16, n = body; while (n && n !== document.body) { var pl = parseFloat(getComputedStyle(n).paddingLeft) || 0; if (pl >= 8) { pad = pl; break; } n = n.parentNode; }
    var wrap = el("div", "nl " + cls); wrap.style.setProperty("--pad", pad + "px"); body.appendChild(wrap); return wrap;
  }
  // ----- the unfolded Duo (3.138.0, DJ picked "Yes, tap opens on the other half"): the wire stays on its half and a
  // tapped story or game opens on the other half, replacing what was there. Close puts that half back. -----
  function nlOther() { if (!PANE) return null; try { var f = window.parent.document.getElementById(PANE === "a" ? "pn-b" : "pn-a"), w = f && f.contentWindow; return w && w.SlateApp && w.SlateApp.newsStory ? w : null; } catch (e) { return null; } }
  function nlOpenStory(x, e) {
    var w = nlOther(); if (!w) return false; if (e) { e.preventDefault(); e.stopPropagation(); }
    w.SlateApp.newsStory(JSON.stringify({ kind: x.kind, tag: x.tag, lg: x.lg, team: x.team, title: x.title, text: x.text, value: x.value, url: x.url, src: x.src, img: x.img, at: x.at, ms: x.ms, c: x.c, free: x.free, why: x.why, next: x.next })); return true;
  }
  function nlStoryShow(x) { if (!nl.story) { nl.back = state.view === "news" ? "news" : pnRouteOf(); nl.y = paneY(); } nl.story = x; if (state.view !== "news") openSub("news"); else renderNews(true); window.scrollTo(0, 0); }
  function nlStoryClose() { var r = nl.back || "news"; nl.story = null; nl.back = null; if (r === "news") { renderNews(true); bkLand(nl.y || 0); return; } if (state.backTo) { try { if (PANE) window.parent.slatePaneWake(PANE, r); } catch (e) {} bkPop(); } else if (window.SlateApp && window.SlateApp.paneGo) window.SlateApp.paneGo(r); else renderNews(true); }
  setTimeout(function () { if (window.SlateApp) window.SlateApp.newsStory = function (json) { try { nlStoryShow(JSON.parse(json)); } catch (e) {} }; }, 0);
  // the story on its own half. Returns true when it drew.
  // 3.149.2 (DJ: "Only need one back button. Match the layout and design and placement of other places it is used in the
  // app"): an opened story or section is a page you opened, so the app's own Back button shows (bottom right, in place
  // of the bar; goBack calls nwCloseDeep in 200-news.js, which closes the story, then the section). Where the app's Back
  // is not on screen (the left half of the unfolded Duo has no bar or Back of its own), News draws the same round button.
  function nlOpen() { return !!nl.story || nl.f !== "home"; }
  function nlChrome() { var sg = (nl.story ? "s" : "") + nl.f; if (nl.csig === sg) return; nl.csig = sg; if (typeof n3Draw === "function") n3Draw(); if (typeof renderBack === "function") renderBack(); }
  function nlFab(fn) { var b = el("button", "nf-fab"); b.type = "button"; b.setAttribute("aria-label", "Back"); b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'; b.addEventListener("click", fn); return b; }
  function nlStoryRender(body) {
    var x = nl.story; if (!x) return false;
    // 3.148.1 (DJ got stuck here: Close sat top right, under the Dynamic Island): Back is on the left, away from the island,
    // and again as a button under the thumb that stays on screen
    var wrap = nlWrap(body, "nl-sv"), bar = el("div", "nl-svbar"); bar.appendChild(el("b", null, "News story")); wrap.appendChild(bar); nlChrome();
    var dbk = $("dock-back"); if (!dbk || !dbk.offsetWidth) wrap.appendChild(nlFab(nlStoryClose));
    var num = (x.kind === "number" || x.kind === "fun") && x.value, im = !num && x.img ? nwImg(nwPic(x.img, 800), "nl-svp") : null; if (im) wrap.appendChild(im);
    var art = el("div", "nl-sva"); if (x.c) art.style.setProperty("--c", x.c);
    var top = nlTags(x); top.appendChild(el("span", "nl-tm", nlTime(x.ms || Date.now()))); art.appendChild(top);
    if (num) art.appendChild(el("b", "nl-svn", x.value));
    art.appendChild(el("h3", null, x.title)); if (x.text) art.appendChild(el("p", null, x.text));
    var sdp = nlDeep(x); if (sdp) art.appendChild(sdp);
    art.appendChild(scSlot(x));
    if (!x.free) art.appendChild(el("span", "nl-svg", "Summary generated by Slate"));
    if (x.url) { var a = el("a", "nl-svb", "Read the full story on " + (x.src || "ESPN") + " ›"); a.href = safeUrl(x.url); a.target = "_blank"; a.rel = "noopener"; art.appendChild(a); }
    wrap.appendChild(art);
    var M = nlModel(), more = [M.lead].concat(M.stories, M.items).filter(function (y) { return y && y.lg === x.lg && y.title !== x.title; }).slice(0, 5);
    if (more.length) {
      wrap.appendChild(nlH("More from " + ((LEAGUES[x.lg] || {}).tag || "the wire"))); var mw = el("div", "nl-w1");
      more.forEach(function (y) { var e = nlEntry(y, "bleed"); e.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopImmediatePropagation(); nl.story = y; renderNews(true); window.scrollTo(0, 0); }, true); mw.appendChild(e); });
      wrap.appendChild(mw);
    }
    return true;
  }
  function nlDeep(x) {
    if (!x.why && !x.next) return null; var d = el("div", "nf-dp");
    [["Why it matters", x.why], ["What's next", x.next]].forEach(function (r) { if (!r[1]) return; var p = el("p"); p.appendChild(el("b", null, r[0])); p.appendChild(document.createTextNode(r[1])); d.appendChild(p); });
    return d;
  }
  // ----- a game Claude previewed or recapped: the two teams in their colors (ESPN's names, time and score), then Claude's words -----
  // 3.172.4 (DJ: "News anytime showing scores should be updated. Whether live or completed, should show accurate score and
  // time left"): every game card on News reads ESPN's scoreboard for its own game (by ESPN's event number, so it works for
  // games the slate doesn't carry too). While News is open, the scoreboards of games that have started and aren't final
  // are read again every 20 seconds; the card shows the live score with the time left, then the final.
  nl.sb = {}; nl.sbWant = {}; nl.sbAt = {}; nl.sbBy = {};
  function nlNorm(x) { return String(x || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  var nlEtF = null;
  function nlSbDay(ms, add) { var p = (nlEtF || (nlEtF = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }))).format(new Date(ms + (add || 0) * 86400000)); return p.replace(/-/g, ""); }
  function nlSbPoll() {
    if (!window.SLATE_SELF || state.view !== "news" || document.hidden) return;
    Object.keys(nl.sbWant).forEach(function (k) {
      if (Date.now() - (nl.sbAt[k] || 0) < 19000) return; nl.sbAt[k] = Date.now();
      var lg = k.split("|")[0], days = k.split("|")[1];
      ESPN_URLS[lg].forEach(function (u) {
        var q = u.split("&"), url = "https://site.api.espn.com/apis/site/v2/sports/" + q[0] + "/scoreboard?dates=" + days + (q.length > 1 ? "&" + q.slice(1).join("&") : "");
        rkFetch(url).then(function (d) {
          var ch = recLearn(lg, (d || {}).events); ((d || {}).events || []).forEach(function (e) {
            var c = (e.competitions || [])[0] || {}, cs = c.competitors || [], A = cs.filter(function (x) { return x.homeAway === "away"; })[0], H = cs.filter(function (x) { return x.homeAway === "home"; })[0], st = ((c.status || e.status || {}).type) || {};
            if (!A || !H) return; var v = { a: String(A.score == null ? "" : A.score), h: String(H.score == null ? "" : H.score), state: st.state || "", detail: st.shortDetail || st.detail || "" }, old = nl.sb[e.id];
            if (v.state !== "pre" && scHeldEv(lg, e)) { v.a = v.h = ""; v.state = "in"; v.detail = "Delayed"; }  // behind a delay (040-live.js)
            // 3.202.0, for Discover: the spread, and who is playing (so a live game from the app's own list can be matched to ESPN's
            // event number). 3.204.0 (DJ: "there's an issue with the soccer spread - seemed to have taken the moneyline odds"): the
            // spread comes from ESPN's own spread field and its favorite flag. The "details" text read before is the moneyline in
            // soccer and hockey ("CHE -160"), which showed as a 160-point spread. Soccer shows no spread at all.
            var od = (c.odds || [])[0] || {}, sp = Math.abs(Number(od.spread)), fv = od.homeTeamOdds && od.homeTeamOdds.favorite === true ? "h" : od.awayTeamOdds && od.awayTeamOdds.favorite === true ? "a" : "", aab = String((A.team || {}).abbreviation || ""), hab = String((H.team || {}).abbreviation || "");
            if (st.state === "pre" && !/^soccer\//.test(q[0]) && fv && sp > 0 && sp <= 45 && Math.round(sp * 2) === sp * 2) { v.fav = fv; v.pts = sp; v.line = (fv === "a" ? aab : hab) + " -" + sp; }
            nl.sbBy[lg + "|" + nlNorm((A.team || {}).displayName) + "|" + nlNorm((H.team || {}).displayName)] = e.id;
            if (!old || old.a !== v.a || old.h !== v.h || old.state !== v.state || old.detail !== v.detail || old.line !== v.line) { nl.sb[e.id] = v; if (v.state !== "pre" || (old && old.state !== "pre") || (dvOn() && (!old || old.line !== v.line))) ch = true; }
          });
          if (ch) nwRedraw();
        });
      });
    });
  }
  // 4.10.1: the day's page is read once a day a few seconds after Slate opens, when this phone has no copy yet, so the first
  // look at Explore each day doesn't wait for it. Kept by the phone; nothing is read when a copy is already there.
  if (window.SLATE_SELF) setTimeout(function () { var d = db && !document.hidden && db.doc(nlPath()), k = d && d.peek && d.peek(); if (d && d.peek && (!k || !k.exists)) d.get().catch(function () {}); }, 4000);
  if (window.SLATE_SELF) { setInterval(nlSbPoll, 20000); document.addEventListener("visibilitychange", function () { if (!document.hidden) { nl.sbAt = {}; nlSbPoll(); } }); }
  // the biggest games being played right now, biggest first: your teams, your slate, ranked teams, national TV, the
  // league, and a close game late. Scores and clocks are the app's live ones (040-live.js), so they tick by themselves.
  var NL_LVW = { nfl: 5, nba: 3, ncaaf: 3, ncaam: 2, nhl: 2, mlb: 2 }, NL_LAST = { nfl: 4, ncaaf: 4, nba: 4, wnba: 4, ncaam: 2, ncaaw: 4, nhl: 3, mlb: 7 }, NL_NAT = /^(ABC|CBS|NBC|FOX|ESPN|ESPN2|TNT|TBS|FS1|Prime Video|Peacock|NFL Network|NBA TV|truTV|USA Net|USA)$/i;
  function nlLive() {
    if (state.date !== todayInHome()) return [];
    var out = []; games().forEach(function (g) {
      if (status(g).kind !== "live") return; var sc = scoreOf(g); if (!sc || sc.state !== "in") return;
      var ra = Number(g.awayRank) || 0, rh = Number(g.homeRank) || 0, d = Math.abs(sc.a - sc.h), hoops = /^(nba|wnba|ncaam|ncaaw)$/.test(g.league), fb = /^(nfl|ncaaf)$/.test(g.league);
      var late = (Number(sc.p) || 0) >= (NL_LAST[g.league] || 2), close = d <= (fb ? 8 : hoops ? 6 : 1);
      var w = (NL_LVW[g.league] || 2) + (ra && rh ? 4 : ra || rh ? 2 : 0) + (inLineup(g.id) ? 4 : 0) + (isFav(g.away, g.league) || isFav(g.home, g.league) ? 6 : 0) + ((g.tv || []).some(function (n) { return NL_NAT.test(n); }) ? 2 : 0) + (late && close ? 3 : 0);
      out.push({ g: g, sc: sc, w: w });
    });
    return out.sort(function (a, b) { return b.w - a.w || String(a.g.start).localeCompare(String(b.g.start)); }).slice(0, 8);
  }
  function nlPick(f) { nl.f = f; renderNews(true); var top = $("nw-body"); if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView(); }
  // 3.145.0 (DJ picked "Section button"): with the three-page bar on screen the sections live in its bottom-right button
  // (283-three-pages.js draws the button and its list from nlTabs); the pills on top stay only where that bar isn't shown
  function nlTabs() { return nl.story || dvOn() ? [] : (nl.opts || []).map(function (o) { return [o[0], o[1], o[3], !!o[4], nl.f === o[0]]; }); }
  function nlTabNow() { var t = ""; (nl.opts || []).forEach(function (o) { if (o[0] === nl.f && o[0] !== "home") t = o[1]; }); return t; }
  // the page. Always draws (returns true), so the old News below it in renderNews is no longer reached.
  // the photo for the day's theme, pulled out of nlRender in 3.202.0 so Discover's theme card picks the same one
  // a team's players by name, from ESPN's roster: kept on this phone for three days (slate-rost), so the day's photo is
  // right from the first draw; read again in the background when older. [] until a first read arrives (the page redraws then).
  nl.rost = nl.rost || {};
  function nlRostSaved() { try { return JSON.parse(localStorage.getItem("slate-rost") || "{}") || {}; } catch (e) { return {}; } }
  function nlRoster(lg, name) {
    var t = nwTeam(name, lg), k = lg + "|" + (t ? t.abbr : name); if (nl.rost[k]) return nl.rost[k].list;
    var sv = nlRostSaved()[k], fresh = sv && Array.isArray(sv.list) && sv.list.length && Date.now() - sv.at < 3 * 864e5;
    nl.rost[k] = { list: sv && Array.isArray(sv.list) ? sv.list : [], busy: false }; if (fresh || !t || !t.abbr || !bxBase(lg)) return nl.rost[k].list;
    nl.rost[k].busy = !nl.rost[k].list.length;   // only a team never read before holds the photo
    rkFetch(bxApi(lg, "teams/" + String(t.abbr).toLowerCase() + "/roster")).then(function (d) {
      var out = [], add = function (p) { var n = p && normT(p.displayName || p.fullName); if (n && n.indexOf(" ") !== -1) out.push(n); };
      ((d || {}).athletes || []).forEach(function (p) { if (p && Array.isArray(p.items)) p.items.forEach(add); else add(p); });
      var was = nl.rost[k].busy; nl.rost[k].busy = false;
      if (out.length) { nl.rost[k].list = out; try { var all = nlRostSaved(); all[k] = { at: Date.now(), list: out }; var ks = Object.keys(all); if (ks.length > 40) ks.sort(function (a, b) { return all[a].at - all[b].at; }).slice(0, ks.length - 40).forEach(function (x) { delete all[x]; }); localStorage.setItem("slate-rost", JSON.stringify(all)); } catch (e) {} }
      if (was) nwRedraw();
    }, function () { var was = nl.rost[k].busy; nl.rost[k].busy = false; if (was) nwRedraw(); });
    return nl.rost[k].list;
  }
  // DJ, Dec 11: "Why is the picture changing immediately when I go to that page". The photo was picked before the rosters
  // had arrived and picked again after. Now the pick for this card is remembered on the phone and shown at once; the first
  // time a roster is still on its way the photo's place is held empty ({ wait: true }) and only the final pick is drawn.
  // what the line on the photo says (DJ, Dec 31: "some sort of short line of text preview, to understand why the photo is shown"):
  // who: the person in it, only when ESPN's name for the photo is a plain name that its story or caption also uses;
  // say: the photo's own story, in Slate's shorter headline when it wrote one, else ESPN's. Nothing here is guessed
  function nlPicSays(a, M) {
    var n = String(a.inn || "").replace(/\[[^\]]*\]/g, " ").replace(/- Copy/i, "").trim(), all = " " + normT([a.title, a.desc, a.inm].join(" ")) + " ";
    var who = /^[A-Z][A-Za-z\u00C0-\u017F.'\u2019-]+( [A-Z][A-Za-z\u00C0-\u017F.'\u2019-]+){1,2}$/.test(n) && !/['\u2019]s\b|\b(Bowl|Cup|Stadium|Arena|Field|Center|Trophy|Logo|Classic|Fans|Photo|Celebration|Coach|Team|Playoff)\b/i.test(n) && !nwFindTeam(n, a.lg) && all.split(" " + normT(n) + " ").length > 2 ? n : "";
    var own = a.url && [M.lead].concat(M.stories, M.items).filter(function (x) { return x && !x.free && !x.value && x.url === a.url; })[0], say = String((own || a).title || "");
    if (who && (" " + normT(say) + " ").indexOf(" " + normT(who) + " ") !== -1) who = "";
    return { who: who, say: say, at: a.at || "", fin: a.kind === "Recap" || /\b(beats?|tops?|rall(y|ies)|routs?|wins?|defeats?|edges?|downs?|holds? off|upsets?|loss|loses?|falls?|victory|blowout|comeback|advances?|into|clinch\w*|eliminat\w*|semis|\d+-\d+)\b/i.test(say) };
  }
  function nlFeaturePic(F, M) {
    var best = nlFeaturePick(F, M), wait = Object.keys(nl.rost).some(function (k) { return nl.rost[k].busy; }) || (!best && nl.tfWait), key = "5|" + String((M.doc || {}).date || "") + "|" + F.title + "|" + (F.lg || ""), sv = null;
    try { sv = JSON.parse(localStorage.getItem("slate-fpic") || "null"); } catch (e) {}
    sv = sv && sv.k === key && sv.img ? sv : null;
    // DJ, Dec 31: "There should always be a relevant picture shown on explore page". The place is held 6 seconds at most, then
    // the card wears its game's two logos (dvThemePh) and keeps them for the visit, so the picture never switches
    if (nl.fpK !== key) { nl.fpK = key; nl.fpT = Date.now(); nl.fpOff = false; setTimeout(nwRedraw, 2600); setTimeout(nwRedraw, 6100); }
    if (wait && !sv) { if (Date.now() - nl.fpT < 6000) return { img: "", wait: true }; nl.fpOff = true; }
    if (wait) return sv;
    // headlines still coming in (4.58.1): the pick isn't final, so the photo on screen stays and a first one waits its turn (2.5 seconds
    // at most). A new pick takes over once its own photo has loaded, so the top of the page goes from one photo straight to the next
    var fb = Object.keys(nw.feeds).some(function (k) { return nw.feeds[k].busy; });
    if (!sv && fb && Date.now() - nl.fpT < 2500) return { img: "", wait: true };
    if (sv && best && best.img !== sv.img && (fb || !dvHeroReady(best.img))) return sv;
    if (best) best = Object.assign({ k: key, img: best.img }, nlPicSays(best, M));
    try { if (best && best.img) localStorage.setItem("slate-fpic", JSON.stringify(best)); } catch (e) {}
    return nl.fpOff ? null : best || sv;   // a story that has left the feed since keeps its photo
  }
  // 4.0.5 (DJ, of Santa and a giant egg over "Bowl Tuesday": "What is this picture???"): the photo came from a story on the
  // night before's Holiday Bowl, picked because its headline said "Bowl" and the photo was dated today. A card about a whole
  // day now only wears a photo of a team in one of its games: ESPN's caption names the team, or names a person the story's
  // headline ties to the team. Off-field news (transfers, the draft, hirings) never counts.
  var NL_OFF = /transfer|portal|\bdrafts?\b|declar|\bhir(e|es|ed|ing)\b|\bfir(e|es|ed|ing)\b|arrest|lawsuit|suspend|\bdie[sd]\b|death|surgery|out for|ranking|recruit/i;
  function nlNames(name, lg) {
    var t = nwTeam(name, lg), i = t && teamIndex().filter(function (x) { return x.name === t.name; })[0], o = [normT(name)]; if (i && i.s) o.push(i.s.replace(/ st$/, " state")); return o;
  }
  function nlSays(txt, names) {
    var x = " " + normT(txt).replace(/ s /g, " ") + " ";
    return names.some(function (n) { var m = n && new RegExp("(\\S*) " + n + " (?!state|tech|christian|southern|a and m|a m |ohio|san antonio|el paso|rio grande|arlington|bowl)").exec(x); return m && !/^(north|south|east|west|.*ern|central|new)$/.test(m[1]); });   // "Virginia" isn't West Virginia or Virginia Tech, and "Texas Bowl" isn't Texas (DJ, Jan 1: a Missouri-Baylor brawl on a card with Texas in the Rose Bowl)
  }
  // ESPN's own team tags settle it: a story tagged only with teams that aren't in these games is about another game (a long list is a roundup and says nothing)
  function nlNotOurs(a, gs) {
    var t = (a.teams || []).map(function (x) { return normT(x); }); if (!t.length || t.length > 8) return false;
    return !gs.some(function (g) { return [g.away, g.home].some(function (n) { return n && (t.indexOf(normT(n)) !== -1 || nlNames(n, g.lg).some(function (x) { return t.indexOf(x) !== -1; })); }); });
  }
  function nlShows(a, name, lg) {
    var names = nlNames(name, lg); if (NL_OFF.test(a.title)) return false; if (nlSays(a.inm, names)) return true;
    var who = normT(a.inm).split(" "), tt = " " + normT(a.title) + " ";
    return who.length < 9 && nlSays(a.title, names) && who.some(function (w) { return w.length > 3 && tt.indexOf(" " + w + " ") !== -1 && names.join(" ").indexOf(w) === -1 && !/^(football|basketball|college|game|bowl|season|coach|team)$/.test(w); });
  }
  // no such photo in the league's own feed: the teams' own ESPN stories from the last three weeks (first three games, read
  // once), best one about the very game (its bowl or event is in the headline)
  nl.tf = {}; nl.tfWait = false;
  function nlTeamPic(lg, gs, date) {
    var best = null, top = 0, end = Date.parse(date + "T12:00:00Z"); if (!bxBase(lg)) return null;
    gs.slice(0, 3).forEach(function (g) { [[g.away, g.aa], [g.home, g.ha]].forEach(function (t) {
      if (!t[0] || !t[1]) return; var k = lg + "|" + t[1], c = nl.tf[k];
      if (!c) { c = nl.tf[k] = { busy: true, list: [] }; rkFetch(bxApi(lg, "news?limit=25&team=" + encodeURIComponent(t[1]))).then(function (d) {
        c.list = ((d || {}).articles || []).map(function (a) { var im = (a.images || []).filter(function (m) { return m && /^https:\/\//.test(m.url || "") && !/stitcher/.test(m.url); })[0] || {}; return { title: String(a.headline || ""), desc: a.description || "", url: ((a.links || {}).web || {}).href || "", inn: im.name || "", lg: lg, teams: (a.categories || []).filter(function (x) { return x.type === "team" && x.description; }).map(function (x) { return x.description; }), at: a.published || "", img: im.url || "", inm: String(im.name || "").replace(/\[[^\]]*\]/g, " ") + " " + String(im.caption || "") }; });
        c.busy = false; nwRedraw();
      }); }
      if (c.busy) { nl.tfWait = true; return; }
      c.list.forEach(function (a) {
        var age = (end - Date.parse(a.at)) / 864e5; if (!a.img || !(age < 21) || /fantasy|betting|\bodds\b/i.test(a.title) || nlNotOurs(a, gs) || !nlShows(a, t[0], lg)) return;
        var nt = normT(g.note), sc = 2 + (hasTeam(t[0]) ? 4 : 0) + (nt && normT(a.title).indexOf(nt) !== -1 ? 3 : 0) + (/\/photo\//.test(a.img) ? 1 : 0) - Math.max(0, age) / 30;
        if (sc > top) { top = sc; best = a; }
      });
    }); });
    return nl.tfWait ? null : best;
  }
  function nlFeaturePick(F, M) {
    nl.tfWait = false;
    var fkey = (String(F.title).toLowerCase().match(/[a-z]{6,}/) || [""])[0], fwd = function (t) { return String(t || "").toLowerCase().split(" ").pop(); }, fbest = null, fsc = 0;
    var fesc = function (t) { return String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }, fin = function (txt, w) { return !!w && new RegExp("(^|[^a-z0-9])" + fesc(w) + "($|[^a-z0-9])").test(txt); };
    // 3.198.1 (DJ: "slate news uses football headline but a basketball picture"): the card said Monday Night in Tampa and
    // wore an NBA photo, because every featured game counted the same. The photo now has to be about the game the
    // headline is about: the one Claude names (F.main), else the game whose team or city is in the title. When the
    // title names no game, only the biggest league among the featured games is looked at, never a mix of sports.
    var ftl = " " + String(F.title).toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ", fnm = function (g) { return (g.away + " " + g.home).toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4 && !/^(state|city|saint|north|south|east|west|university|college|united|real|club)$/.test(w); }); };
    var fmain = F.games.filter(function (g) { return F.main && g.ev === F.main; }); if (!fmain.length) fmain = F.games.filter(function (g) { return fnm(g).some(function (w) { return ftl.indexOf(" " + w + " ") !== -1; }); });
    // 3.201.4 (DJ: "Once again, this picture makes no sense with the main news headline"): SEC/ACC Challenge Night, a college
    // basketball headline, wore the Knicks' title photo. The title named no team, so the old fallback took the "biggest"
    // league among the featured games, and the NBA outranked college basketball. The fallback is now the league Claude says
    // the headline is about (F.lg), else the league most of the featured games are in.
    // a card about a whole day (Boxing Day) shows that day: a photo taken today, best from a match report, beats an old file photo
    var fday = !fmain.length, ftd = "/photo/" + String((M.doc || {}).date || "").replace(/^(\d{4})-(\d\d)-(\d\d)$/, "$1/$2$3") + "/";
    if (!fmain.length) {
    var flgs = F.games.map(function (g) { return g.lg; }), flg = F.lg && flgs.indexOf(F.lg) !== -1 ? F.lg : "";
    if (!flg) { var fct = {}, ftop = 0, ftie = false; flgs.forEach(function (k) { fct[k] = (fct[k] || 0) + 1; }); Object.keys(fct).forEach(function (k) { if (fct[k] > ftop) { ftop = fct[k]; flg = k; ftie = false; } else if (fct[k] === ftop) ftie = true; });
      // an even split (New Year's Eve: two bowls, two NBA games) used to mean no photo; now the Game of the day's league, else the first listed
      if (ftie) { var ftg = F.games.filter(function (g) { return fct[g.lg] === ftop; }); flg = (ftg.filter(dvIsGotd)[0] || ftg[0]).lg; } }
    fmain = flg ? F.games.filter(function (g) { return g.lg === flg; }) : [];
    }
    // a story about the day by name: every telling word of the headline is in the story's own headline
    var said = " " + normT([F.text].concat(F.games.map(function (g) { return g.text; }), ((M.doc || {}).rundown || {}).line, (((M.doc || {}).rundown || {}).today || []).map(function (x) { return x.text; })).join(" ")) + " ";
    var fkw = ftl.trim().split(" ").filter(function (w) { return w.length >= 3 && !/^(the|and|for|day|night|today|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend|week|big|game|games|slate|full|all|its|with|from)$/.test(w); });
    fmain.map(function (g) { return g.lg; }).filter(function (k, ki, ka) { return k && ka.indexOf(k) === ki; }).forEach(function (lg) { (M.per[lg] || []).forEach(function (a) {
    if (!a.img || a.kind === "Media" || nlNotOurs(a, fmain.filter(function (g) { return g.lg === lg; }))) return; var bet = /fantasy|betting|\bodds\b|\bDFS\b/i.test(a.title);   // a betting story's photo is used only when it shows this person's team (below)
    var favs = fmain.filter(function (g) { return g.lg === lg; }).reduce(function (o, g) { [g.away, g.home].forEach(function (n) { if (n && hasTeam(n)) o.push({ n: n, who: nlRoster(lg, n), opp: nlRoster(lg, n === g.away ? g.home : g.away) }); }); return o; }, []);
    var nm = String(a.inm || "").toLowerCase(), tl = (a.title + " " + (a.events || []).join(" ")).toLowerCase(), tg = (a.teams || []).filter(function (t, ti, ta) { return ta.indexOf(t) === ti; }), sc = 0;
    if (tg.length > 4) tg = []; tg = tg.map(function (t) { return String(t).toLowerCase(); });
    var side = function (n) { n = String(n || "").toLowerCase(); if (!n) return 0; if (fin(nm, n) || fin(nm, fwd(n))) return 2; return tg.indexOf(n) !== -1 ? 1 : 0; };
    fmain.filter(function (g) { return g.lg === lg; }).forEach(function (g) { var x = side(g.away), y = side(g.home); sc = Math.max(sc, x && y ? (x === 2 && y === 2 ? 4 : 3) : Math.max(x, y)); });
    var ttl = " " + String(a.title).toLowerCase().replace(/[^a-z0-9]+/g, " ") + " "; if (fkw.length && fkw.every(function (w) { return ttl.indexOf(" " + w + " ") !== -1; })) sc += 3;
    // 3.226.3 (DJ: "Use a picture of Jayson Tatum and the Celtics for the NBA cup final headline"): when one of this person's
    // teams is in the game the card is about, a photo that shows that team wins: ESPN's own caption names the team or one of
    // its players (the team's roster from ESPN, read once). Only among photos already about the game (sc > 0), so the sport
    // never changes. A caption that also names the event (NBA Cup Finals) breaks a tie between two such photos.
    if (fday) { var dg = fmain.filter(function (g) { return g.lg === lg; }), shown = dg.some(function (g) { return nlShows(a, g.away, lg) || nlShows(a, g.home, lg); });
      if (!shown && !(a.kind === "Recap" && dg.some(function (g) { return [g.away, g.home].some(function (n) { return tg.indexOf(String(n).toLowerCase()) !== -1; }); }))) return; if (shown) sc = Math.max(sc, 2); }
    if (sc > 0 && favs.length) { var cap = " " + normT(a.inm || "") + " ", mine = favs.some(function (f) { return side(f.n) === 2 || f.who.some(function (w) { return cap.indexOf(" " + w + " ") !== -1; }); });
      if (mine) { sc += 4; if (favs.some(function (f) { return f.who.some(function (w) { return cap.indexOf(" " + w + " ") !== -1 && said.indexOf(" " + w + " ") !== -1; }); })) sc += 2;   // the player the write-up itself names (Jayson Tatum's Celtics)
        if (favs.some(function (f) { return f.opp.some(function (w) { return cap.indexOf(" " + w + " ") !== -1; }); })) sc += 2;   // and one that shows a player from each side is the matchup itself
        if (fkw.length && fkw.every(function (w) { return cap.indexOf(" " + w) !== -1; })) sc += 1; } else if (bet) return; }
    else if (bet) return;
    if (sc > 0 && fday && a.img.indexOf(ftd) !== -1) sc += a.kind === "Recap" ? 5 : 3;
    if (sc > fsc) { fsc = sc; fbest = a; }
    }); });
    if (!fbest && fmain.length && !(typeof nwx !== "undefined" && nwx.past)) {
      var dl = fmain[0].lg; if (M.lgs.indexOf(dl) !== -1 && !M.per[dl]) nl.tfWait = true;   // the league's own feed is still on its way: hold the photo's place
      else {
        var fdt = String((M.doc || {}).date || ""), fo = F.games.filter(function (g) { return g.lg !== dl; })[0]; fbest = nlTeamPic(dl, fmain, fdt);
        // a whole-day card: then the next league's games
        if (!fbest && !nl.tfWait && fday && fo) fbest = nlTeamPic(fo.lg, F.games.filter(function (g) { return g.lg === fo.lg; }), fdt);
      }
    }
    if (!fbest && !nl.tfWait && !F.games.length) fbest = (F.stories || []).filter(function (x) { return x.img; })[0] || null;   // a card of stories, no games
    return fbest;
  }
  // 3.202.0: with DJ's Discover switch on, the page is Discover (204-discover.js); otherwise News, with the switch under it for DJ
  function nlRender(body) {
    return dvRender(body);
  }
