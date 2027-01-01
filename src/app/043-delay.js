  // ---------- a game on a delay, everywhere in Slate (4.61.5) ----------
  // DJ (Jan 1, 2027): "Don't show 'delayed' for live games with delay on. Looks like the game itself is delayed. Just update that score and such on a 30
  // second delay or whatever is set". So every page shows the game as normal, as it stood the delay ago, and never anything newer. One place does it:
  //   scores   scoreRaw (040-live.js) answers dhScore: what the scoreboard said at least the delay ago, or ESPN's game summary when that's further along
  //   ESPN     rkFetch (120-box-office.js) hands out dhSum for a game's summary and dhEv for a scoreboard, so box scores, leaders, one-liners,
  //            Box Office and Explore all read the same held copy. A page that fetches ESPN itself passes its events through dhEv.
  // The Live feed keeps its own line of updates (fdTake, 145-live-feed.js). The Lock Screen, Board, widget and alerts stay live (DJ's pick): laState0 reads scReal.
  var DH = {}, dhT = null, dhAt = 0;
  // is this game's real score still ahead of what may be shown?
  function scHeld(id) {
    if (!id || !fdDelay(id) || state.date < todayInHome()) return false;
    var H = DH[id]; if (H && H.fin) return false;
    var s = (scReal(id) || {}).state; if (s !== "in" && s !== "post") return (((bx.live[id] || {}).data) || {}).state === "in";
    if (s === "post" && !H) { var g = dhGame(id), t = g ? Date.parse(g.start) : 0; if (t && Date.now() - t > 6 * 3600000) return false; }  // over long ago
    return true;
  }
  function dhGame(id) { return games().filter(function (g) { return g.id === id; })[0] || null; }
  function dhOf(id) { return DH[id] || (DH[id] = { S: [], B: [], look: 0, v: null, sum: null }); }
  function dhSig(v) { return [v.state, v.a, v.h, v.detail, v.sit, v.pos, v.ra, v.rh].join("|"); }
  // the newest entry that is old enough; it never steps back when the delay is turned up
  function dhDue(list, d) { var p = null, now = Date.now(); list.forEach(function (x) { if (x.t <= now - d && (!p || x.t >= p.t)) p = x; }); if (p) list.splice(0, list.indexOf(p) + 1); return p; }
  function dhScore(id) {
    var H = dhOf(id), d = fdDelay(id) * 1000, r = scReal(id), now = Date.now();
    if (r && r !== H.ref && (r.state === "in" || r.state === "post")) { H.ref = r; var sg = dhSig(r), l = H.S[H.S.length - 1]; if ((l ? l.sg : H.sg) !== sg) H.S.push({ t: now, v: Object.assign({}, r), sg: sg }); if (H.S.length > 80) H.S.splice(0, H.S.length - 80); }
    var p = dhDue(H.S, d); if (p) { H.v = p.v; H.sg = p.sg; }
    dhSumNow(id);
    if (H.S.length) { var nx = H.S[0].t + d; if (!dhT || nx < dhAt) { clearTimeout(dhT); dhAt = nx; dhT = setTimeout(function () { dhT = null; liveRender(); }, Math.max(250, nx - now + 50)); } }
    var g = dhGame(id), v = H.v, s = H.sum && g ? dhFromSum(g, H) : null;
    if (s && (!v || s.state === "post" && v.state !== "post" || s.state === v.state && s.state === "in" && dhAhead(g, s, v))) v = s;
    // 4.76.1 (DJ: "the score is still incorrect"): ESPN took a football score back (a flag, a replay). The delay never shows more points than the game really has
    if (v && g && r && r.state === v.state && v.state === "in" && BX_SPORT[g.league] === "football" && r.a != null && r.h != null && (+v.a > +r.a || +v.h > +r.h)) v = Object.assign({}, v, { a: Math.min(+v.a, +r.a), h: Math.min(+v.h, +r.h) });
    if (v && v.state === "post") H.fin = true;
    return v || SC_HOLD;
  }
  function dhAhead(g, a, b) { return (a.p || 0) === (b.p || 0) && a.ck === b.ck && BX_SPORT[g.league] !== "baseball" ? (a.a || 0) + (a.h || 0) > (b.a || 0) + (b.h || 0) : fastLiveAhead(g, a, b); }
  // the score, clock and period in a held summary, in the scoreboard's shape
  function dhFromSum(g, H) {
    if (H.fromS === H.sum) return H.from; H.fromS = H.sum;
    var c = (((H.sum.header || {}).competitions || [])[0]) || {}, st = c.status || {}, ty = st.type || {}, v = { state: ty.state, p: Number(st.period) || 0, detail: ty.shortDetail || ty.detail || "", ld: [], live: true };
    (c.competitors || []).forEach(function (k) { v[k.homeAway === "home" ? "h" : "a"] = Number(k.score) || 0; });
    var m = /^(\d+)(?::(\d+(?:\.\d+)?))?/.exec(String(st.displayClock || "")); v.ck = m ? Number(m[1]) * 60 + (Number(m[2]) || 0) : 0;
    return (H.from = v.state === "in" || v.state === "post" ? v : null);
  }
  // "14:19 - 2nd", as ESPN writes it, for a copy put together from the plays
  function dhDetail(lg, st) {
    var sp = BX_SPORT[lg], p = Number(st.period) || 0, ck = String(st.displayClock || ""), o = ["", "1st", "2nd", "3rd", "4th"][p]; if (sp === "soccer") return ck; if (sp === "baseball") return o || (p ? p + "th" : "");
    var half = sp === "bball" && hpHalves(lg), reg = half ? 2 : sp === "hockey" ? 3 : 4; if (p > reg) o = (p - reg > 1 ? p - reg : "") + "OT"; if (!o) return ck;
    if (/^0?0:00/.test(ck) || ck === "0.0") return p === reg / 2 && sp !== "hockey" ? "Halftime" : "End of " + o;
    return ck ? ck + " - " + o : o;
  }
  // ESPN's newest summary goes in; the newest one old enough to show comes out (null while nothing is). Plays that came in between two looks are
  // placed by their own time, the same way the Live feed does it (fdCatchUp)
  function dhSum(g, sum) {
    if (!sum || !g || !fdDelay(g.id) || state.date < todayInHome()) return sum;
    var st = (((((sum.header || {}).competitions || [])[0] || {}).status || {}).type || {}).state, H = DH[g.id]; if (st !== "in" && st !== "post" || H && H.fin) return sum;
    if (st === "post" && !H && Date.now() - Date.parse(g.start) > 6 * 3600000) return sum;
    H = dhOf(g.id); var now = Date.now(), B = H.B, sg = fdSig(sum), away = H.look && now - H.look > 12000 ? H.look : 0, first = !H.look; H.look = now;
    if (H.sum && !B.length) B.push({ t: 0, sum: H.raw || H.sum, sig: H.sig });  // where it left off
    if (away || first) { try { fdCatchUp(g, sum, B, away, now); } catch (e) {} }
    if (!B.length || B[B.length - 1].sig !== sg) B.push({ t: now, sum: sum, sig: sg });
    if (B.length > 40) B.splice(0, B.length - 40);
    return dhSumNow(g.id);
  }
  function dhSumNow(id) {
    var H = DH[id]; if (!H) return null; var p = dhDue(H.B, fdDelay(id) * 1000), g = dhGame(id) || {}, nw = (H.B[H.B.length - 1] || {}).sum; if (p && p.sig !== H.sig) { H.sig = p.sig; H.raw = p.sum; H.sum = dhClean(g.league, p.sum); H.nw = null; }
    // points ESPN has taken back since come off this copy too (fdFresh, 145-live-feed.js)
    if (nw && nw !== H.nw && H.sum) { H.nw = nw; H.sum = fdFresh(g, H.sum, nw); }
    return H.sum;
  }
  // a copy cut back to an earlier play still carries ESPN's newest player numbers for the feed to sort out: the other pages get the ones from back then
  function dhClean(lg, sum) {
    if (!sum.held) return sum;
    var o = Object.assign({}, sum), c = Object.assign({}, ((sum.header || {}).competitions || [])[0]), st = c.status || {}, ty = st.type || {};
    o.boxscore = (sum.boxWas || {}).boxscore || {}; delete o.allPlays; delete o.held; delete o.boxWas; o.leaders = sum.leaders || [];
    if (o.rosters) o.rosters = o.rosters.map(function (t) { return Object.assign({}, t, { roster: (t.roster || []).map(function (p) { return Object.assign({}, p, { stats: [], subbedIn: false, subbedOut: false, plays: [] }); }) }); });
    if (!ty.shortDetail) c.status = Object.assign({}, st, { type: Object.assign({}, ty, { shortDetail: dhDetail(lg, st), detail: dhDetail(lg, st) }) });
    o.header = Object.assign({}, sum.header, { competitions: [c] }); return o;
  }
  // today's game on a delay between these two teams (name or abbreviation, either order), or null. No league = any
  function dhPair(lg, a, b) {
    var m = fdDelayMap(), ids = Object.keys(m); if (!ids.length) return null;
    var nz = function (x) { return String(x || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }, A = [].concat(a).map(nz).filter(Boolean), B = [].concat(b).map(nz).filter(Boolean);
    return games().filter(function (g) {
      if (lg && g.league !== lg || !m[g.id]) return false; var is = function (X, sd) { var n = [nz(g[sd]), nz(abbr(g, sd)), nz(g[sd + "Abbr"])]; return X.some(function (x) { return n.indexOf(x) !== -1; }); };
      return is(A, "away") && is(B, "home") || is(A, "home") && is(B, "away");
    })[0] || null;
  }
  function dhTeams(c) { return ((c || {}).competitors || []).map(function (k) { var t = k.team || {}; return [t.displayName, t.abbreviation]; }); }
  function scHeldPair(lg, a, b) { var g = dhPair(lg, a, b); return !!g && scHeld(g.id); }
  function scHeldEv(lg, e) { var g = dhEvGame(lg, e); return !!g && scHeld(g.id); }
  function dhEvGame(lg, e) { if (!Object.keys(fdDelayMap()).length) return null; var t = dhTeams(((e || {}).competitions || [])[0]), g = t.length === 2 ? dhPair(lg, t[0], t[1]) : null; return g && Math.abs(Date.parse(e.date) - Date.parse(g.start)) < 12 * 3600000 ? g : null; }
  // a scoreboard or schedule event as it stood the delay ago: score, clock and state from scoreRaw, nothing else from the game so far
  function dhEv(lg, e) {
    var g = dhEvGame(lg, e), c = g && e.competitions[0], st = g && ((c.status || e.status || {}).type || {}).state; if (!g || st !== "in" && st !== "post" || state.date < todayInHome()) return e;
    var v = scHeld(g.id) ? scoreRaw(g.id) : (scReal(g.id) || {}).state === "post" ? null : SC_HOLD; if (!v || v.state === "post") return e;
    var was = c.status || e.status || {}, s2 = Object.assign({}, was, { period: v.p || 0, clock: v.ck || 0, displayClock: "", type: Object.assign({}, was.type, { id: "2", name: "STATUS_IN_PROGRESS", state: "in", completed: false, description: "In Progress", detail: v.detail, shortDetail: v.detail }) });
    var c2 = Object.assign({}, c, { status: s2, situation: undefined, details: [], leaders: [], headlines: [], competitors: (c.competitors || []).map(function (k) { var n = v.hold ? "" : String(k.homeAway === "home" ? v.h : v.a); return Object.assign({}, k, { score: k.score && typeof k.score === "object" ? { value: n === "" ? undefined : Number(n), displayValue: n } : n, winner: false, linescores: [], leaders: [], statistics: [], shootoutScore: undefined }); }) });
    return Object.assign({}, e, { status: s2, competitions: [c2] });
  }
  // everything rkFetch reads from ESPN goes through here
  function dhIn(url, j) {
    if (!j || !Object.keys(fdDelayMap()).length) return j;
    if (/\/summary\?/.test(url)) { var t = dhTeams(((j.header || {}).competitions || [])[0]), g = t.length === 2 ? dhPair("", t[0], t[1]) : null, ev = g && (g.rgEv || (bx.live[g.id] || {}).ev || (scReal(g.id) || {}).ev); return g && (!ev || String(ev) === String((j.header || {}).id)) ? dhSum(g, j) : j; }
    return Array.isArray(j.events) && /\/scoreboard/.test(url) ? Object.assign({}, j, { events: j.events.map(function (e) { return dhEv("", e); }) }) : j;
  }
  // a delay just turned on or off. What is on the page now has been seen, so it stays until the delay catches up with it
  function dhSet(id, was) {
    if (!fdDelay(id)) { delete DH[id]; return; } if (was) return;
    var H = DH[id] = null, v = scReal(id), sm = (bx.live[id] || {}).sum; H = dhOf(id); if (v && (v.state === "in" || v.state === "post")) { H.ref = v; H.v = Object.assign({}, v); H.sg = dhSig(v); if (v.state === "post") H.fin = true; }
    if (sm) { H.sum = H.raw = sm; H.sig = fdSig(sm); H.look = (bx.live[id].sumAt || Date.now()); }
  }
  // Box Office's rows for today's games on a delay, from the held copy of each game (the saved list is ahead of it)
  function dhRows(lg) { var out = []; if (Object.keys(fdDelayMap()).length) games().forEach(function (g) { if (g.league !== lg || !scHeld(g.id)) return; bxNeed(g); out = out.concat(boRows(g, (bx.live[g.id] || {}).sum)); }); return out; }
