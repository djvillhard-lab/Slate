  // ---------- ESPN's fast feed (Dec 19, 2026, DJ: "anything faster than ESPN?") ----------
  // ESPN runs two public feeds. The site feed (scoreboard, summary) is what Slate reads for everything; ESPN's "core" feed
  // (sports.core.api.espn.com) carries the same clock, period and plays about 8 to 18 seconds sooner (measured Dec 19 on
  // live NFL, college football, NBA and college basketball games; docs/pages/data-use.md "Fast feed"). It sends CORS *,
  // so phones read it directly; nothing of Slate's sits in between. Used only for games that are live and on screen:
  // the Live feed's game (145-live-feed.js) and live slate or favorite games' cards (040-live.js), at most 6 of those.
  var FAST_N = {};  // event id -> how many plays ESPN's fast feed had last time, so the next look asks for the last page only
  var FAST_PAGE = 25, FAST_KEEP = {};
  function fastBase(lg, ev) { var p = bxBase(lg).split("/"); return p.length < 2 || !ev ? "" : "https://sports.core.api.espn.com/v2/sports/" + p[0] + "/leagues/" + p[1] + "/events/" + ev + "/competitions/" + ev; }
  function fastGet(url) {
    var ac = typeof AbortController === "function" ? new AbortController() : null, t = ac ? setTimeout(function () { ac.abort(); }, 6000) : null;
    return fetch(url, ac ? { cache: "no-store", signal: ac.signal } : { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { clearTimeout(t); return j; }, function () { clearTimeout(t); return null; });  // the limit covers the whole answer, not just its start
  }
  // the fast feed names teams and players by link ({"$ref": ".../teams/3?..."}); the site feed gives {"id": "3"}. Same shape otherwise.
  function fastNorm(o) {
    if (Array.isArray(o)) return o.map(fastNorm);
    if (!o || typeof o !== "object") return o;
    var c = {}; Object.keys(o).forEach(function (k) { if (k !== "$ref") c[k] = fastNorm(o[k]); });
    if (o.$ref && c.id == null) { var m = /\/(\d+)(?:\?|$)/.exec(String(o.$ref)); if (m) c.id = m[1]; }
    return c;
  }
  // the newest plays: the page holding play number `from` (1 = the first play) and, when ESPN has more pages now, the last one too
  function fastPlays(base, ev, from) {
    var n = from || FAST_N[ev] || 0, p = n ? Math.floor((n - 1) / FAST_PAGE) + 1 : 9999;
    var url = function (pg) { return base + "/plays?limit=" + FAST_PAGE + "&page=" + pg; };
    return fastGet(url(p)).then(function (j) {
      if (!j) return null;
      FAST_N[ev] = Number(j.count) || 0;
      var pc = Number(j.pageCount) || 0, items = j.items || [];
      if (pc > p || !items.length) return pc ? fastGet(url(pc)).then(function (k) { return k ? (pc === p + 1 ? items : []).concat(k.items || []) : items; }) : items;
      return items;
    }).then(function (items) { return items ? items.map(fastNorm) : null; });
  }
  // the newest play alone (for a card's score): one play per page, so page N is play N; about 2 KB instead of 25 plays
  function fastLast(base, ev) {
    var n = FAST_N["1|" + ev] || 9999, url = function (pg) { return base + "/plays?limit=1&page=" + pg; };
    return fastGet(url(n)).then(function (j) {
      if (!j) return null; var c = Number(j.count) || 0; FAST_N["1|" + ev] = c;
      return c && c !== n ? fastGet(url(c)) : j;
    }).then(function (j) { return j && j.items ? j.items.map(fastNorm) : null; });
  }
  // one look: { st: the status (clock, period, state), plays: the newest plays, oldest first } or null.
  // from = -1: the newest play only (cards)
  function fastPull(lg, ev, from, noPlays) {
    var base = fastBase(lg, ev); if (!base) return Promise.resolve(null);
    if (noPlays && from !== -1 && BX_SPORT[lg] === "soccer") return Promise.all([fastGet(base + "/status"), scCorePull(base, ev)]).then(function (r) { return { st: r[0] ? fastNorm(r[0]) : null, core: r[1] }; });  // the Live feed (151-soccer-detail.js)
    return Promise.all([fastGet(base + "/status"), noPlays ? null : from === -1 ? fastLast(base, ev) : fastPlays(base, ev, from)]).then(function (r) {
      // one missed answer must not take plays back off the page
      if (from !== -1 && !noPlays) { if (r[1]) FAST_KEEP[ev] = { at: Date.now(), plays: r[1] }; else if (FAST_KEEP[ev] && Date.now() - FAST_KEEP[ev].at < 30000) r[1] = FAST_KEEP[ev].plays; }
      return r[0] || r[1] ? { st: r[0] ? fastNorm(r[0]) : null, plays: r[1] || null } : null;
    });
  }
  // is status a at least as far into the game as status b? Clocks count down except soccer's; baseball has no clock
  function fastAhead(sp, a, b) {
    if (!a || !a.type) return false; if (!b || !b.type) return true;
    var sa = a.type.state, sb = b.type.state, rank = { pre: 0, "in": 1, post: 2 };
    if (rank[sa] !== rank[sb]) return (rank[sa] || 0) > (rank[sb] || 0);
    if (sa !== "in") return false;  // before and after the game the site feed has the fuller picture
    var pa = Number(a.period) || 0, pb = Number(b.period) || 0; if (pa !== pb) return pa > pb;
    if (sp === "baseball") return true;
    var ca = Number(a.clock), cb = Number(b.clock); if (isNaN(ca) || isNaN(cb)) return true;
    return sp === "soccer" ? ca >= cb : ca <= cb;
  }
  function fastSeq(p) { return Number((p || {}).sequenceNumber) || 0; }
  // Puts the fast feed's newer clock, score and plays into a game summary from the site feed (changes `sum` itself).
  // Plays go in only where they follow on from the summary's own last play without a gap. Soccer and baseball: clock only.
  // 4.65.6: a football play that starts a new drive (a kickoff, the first play after a punt or turnover) goes up at once too, in a drive of its own. It
  // used to wait for the site feed, so the clock moved on while the list stood still. The drive's yards and result come when the site feed has them.
  function fastMerge(sp, sum, fast) {
    if (!sum || !fast) return false;
    var comp = ((sum.header || {}).competitions || [])[0]; if (!comp) return false;
    var changed = false, old = comp.status || {};
    if (fast.st && fastAhead(sp, fast.st, old)) {
      var t = Object.assign({}, old.type || {}, fast.st.type || {}); delete t.statusPrimary; delete t.statusSecondary;
      comp.status = Object.assign({}, old, { clock: fast.st.clock, displayClock: fast.st.displayClock, period: fast.st.period, type: t });
      changed = old.displayClock !== fast.st.displayClock || old.period !== fast.st.period || (old.type || {}).state !== t.state || (old.type || {}).shortDetail !== t.shortDetail;
    }
    if (sp === "soccer") { try { changed = scCoreMerge(sum, fast.core) || changed; if (fast.core && fast.core.ids.length) scqStamp(sum, fast.core); } catch (e) {} return changed; }
    var list = null, cur = null, drs = sum.drives || {};
    if (sp === "bball" || sp === "hockey") list = sum.plays;
    else if (sp === "football") { cur = drs.current || (drs.previous || [])[(drs.previous || []).length - 1]; list = cur && cur.plays; }
    if (!list || !list.length || !fast.plays || !fast.plays.length) return changed;
    var last = fastSeq(list[list.length - 1]), lastId = String(list[list.length - 1].id || "");
    var drvOf = function (p) { var d = /\/drives\/(\d+)/.exec(String(((p.drive || {}).$ref) || "")) || []; return String((p.drive || {}).id || d[1] || ""); }, next = {};
    if (!fast.plays.some(function (p) { return String(p.id) === lastId || fastSeq(p) <= last; })) return changed;  // a gap: wait for the site feed
    var add = fast.plays.filter(function (p) {
      if (fastSeq(p) <= last) return false;
      var did = cur ? drvOf(p) : ""; if (cur && did !== String(cur.id)) { if (did && !(drs.previous || []).some(function (x) { return String(x.id) === did; })) next[p.id] = did; else return false; }
      return true;
    });
    // a new drive needs a team ESPN's summary already knows; the first one without it, and everything after, waits for the site feed
    var team = {}, stop = false; (drs.previous || []).concat(drs.current ? [drs.current] : []).forEach(function (d) { if (d && d.team && d.team.id != null) team[String(d.team.id)] = d.team; });
    add = add.filter(function (p) { if (next[p.id] && !team[String((p.team || {}).id || "")]) stop = true; return !stop; }).map(function (p) { var c = Object.assign({}, p); delete c.drive; delete c.probability; c.fast = 1; return c; });  // fast = newer than the summary's box score (hpBump)
    if (!add.length) return changed;
    add.forEach(function (p) {
      var did = next[p.id]; if (!did) { list.push(p); return; }
      if (String((drs.current || {}).id) !== did) {
        var was = drs.current; if (was && !(drs.previous || []).some(function (x) { return x.id === was.id; })) drs.previous = (drs.previous || []).concat([was]);
        drs.current = { id: did, team: team[String(p.team.id)], plays: [], description: "" };
      }
      drs.current.plays.push(p);
    });
    var nw = add[add.length - 1], A = Number(nw.awayScore), H = Number(nw.homeScore);
    if (!isNaN(A) && !isNaN(H) && !(sp === "hockey" && Number((nw.period || {}).number) > 4 && Number(((sum.header || {}).season || {}).type) !== 3)) {  // a shootout's plays count the shootout, not the game
      var ks = comp.competitors || [], tot = 0; ks.forEach(function (k) { tot += Number(k.score) || 0; });
      if (A + H >= tot) ks.forEach(function (k) { k.score = String(k.homeAway === "home" ? H : A); });  // never step a score back
    }
    return true;
  }
