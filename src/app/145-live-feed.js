  // ---------- Live feed (3.31.0): one live football game, play by play (after the Real app) ----------
  // A switcher of the other live games, the scorebug, the field (ball, line of scrimmage, line to gain) and every play, newest first,
  // from ESPN's game summary every 8 seconds while the page is open. Player lines are their game so far, from the same summary.
  var FD = { id: null, sum: null, at: 0, t: null, busy: false, seen: null, more: false };
  function feedBtn(g) {
    // 3.69.4 (DJ): a finished game keeps its feed. Nothing is saved by Slate: ESPN still serves every play, so the page reads it back
    var done = !feedLive(g), foot = BX_SPORT[g.league] === "football", socc = BX_SPORT[g.league] === "soccer";
    var b = el("button", "feed-go" + (done ? " feed-done" : "")); b.type = "button"; if (!done) b.appendChild(el("i", "lo-dot")); var t = el("span"); t.appendChild(el("b", null, done ? "Game feed" : "Live feed")); t.appendChild(el("em", null, socc ? (done ? "The goals and cards, or every event" : "Goals, cards, subs and shots as they happen") : BX_SPORT[g.league] === "hockey" ? (done ? "The goals and penalties, or every play" : "Goals, penalties, shots and hits as they happen") : BX_SPORT[g.league] === "baseball" ? (done ? "The scoring plays, or every at-bat" : "Every at-bat, with the count and who's on base") : !done ? "Every play as it happens" : foot ? "The scoring plays, or every play" : "Every play, from the final buzzer back")); b.appendChild(t); b.appendChild(icon("more"));
    b.setAttribute("aria-label", "Open the " + (done ? "game" : "live") + " feed for " + (socc ? g.home + " v " + g.away : g.away + " at " + g.home));
    b.addEventListener("click", function (e) { e.stopPropagation(); openFeed(g); }); return b;
  }
  function feedHas(g) { return !!g && !g.custom && (BX_SPORT[g.league] === "football" || BX_SPORT[g.league] === "bball" || BX_SPORT[g.league] === "soccer" || BX_SPORT[g.league] === "hockey" || BX_SPORT[g.league] === "baseball"); }  /* soccer since 3.87.0 (147-live-feed-soccer.js), hockey since 3.88.0 (148-live-feed-hockey.js) */
  function feedLive(g) { return feedHas(g) && status(g).kind === "live"; }
  function feedOk(g) { if (!feedHas(g)) return false; var k = status(g).kind; return k === "live" || k === "over"; }  // basketball since 3.37.0 (146-live-feed-hoops.js)
  // a finished football game opens on its scoring plays, a finished soccer match on its key events (3.87.0)
  function fdQuietStart(g) { var sp = BX_SPORT[g.league]; return (sp === "football" || sp === "soccer" || sp === "hockey" || sp === "baseball") && status(g).kind === "over"; }
  function feedGame() { var id = state.feedId; return id ? games().filter(function (x) { return x.id === id; })[0] || rgGame(id) : null; }   // or a past game opened from Make Picks, a schedule or Recent results (137-past-game.js)
  function openFeed(g, swiped) {
    if (!g) return; state.boxOpen = state.boxOpen || {}; state.boxOpen[g.id] = true;
    if (state.view !== "feed") { FD.from = g.id;
      // 3.70.0 (DJ): which live games the switcher and the swipe go through depends on where you opened the feed. All games on a league's tab: that league.
      // All games on All, Live or My teams: every live game. Anywhere else: your slate when the game is on it, else the game's league.
      FD.scope = state.view === "games" && LEAGUES[state.league] ? state.league : inLineup(g.id) ? "slate" : g.league; }  /* DJ, Nov 17: the "All" tab is gone, so All games' own ALL tab opens the feed on My slate or the game's league */  // 3.66.9: the game the page was opened from stays in the switcher  // opening the feed is asking to see the score
    if (state.feedId !== g.id) { var c0 = bx.live[g.id]; state.feedId = g.id; clearTimeout(FD.dt); FD.bufs = FD.bufs || {}; Object.keys(FD.bufs).forEach(function (k) { if (k !== g.id) delete FD.bufs[k]; });
      FD.sum = fdDelay(g.id) ? ((FD.last || {})[g.id] || null) : ((c0 && c0.sum) || null); /* a delayed game comes back where you left it, not at ESPN's latest */ FD.id = FD.sum ? g.id : null; FD.seen = null; FD.more = 0; FD.scOnly = fdQuietStart(g); FD.scBig = false; /* a finished football game opens on its scoring plays */ FD.sig = null; FD.err = 0; clearTimeout(FD.t); FD.t = null; }
    if (state.view === "feed") { renderFeed(); if (swiped) { /* fdHoldBar places the page */ } else { $("feed-body").style.minHeight = ""; if (isDuo) $("pane-r").scrollTop = 0; else window.scrollTo(0, 0); } } else { FD.more = 0; FD.scOnly = fdQuietStart(g); FD.scBig = false; openSub("feed"); }  // coming back to the page starts folded up
    feedPoll(true);
  }
  // how often the feed asks ESPN (3.36.0): every 4 seconds while a play could happen, slower at breaks, backing off after errors.
  // Straight from the phone to ESPN's public feed (nothing of ours in between), only while this page is open and on screen.
  function fdGet(url) {
    var ac = typeof AbortController === "function" ? new AbortController() : null, t = ac ? setTimeout(function () { ac.abort(); }, 7000) : null;  // a stuck request never holds up the next
    return fetch(url, ac ? { cache: "no-store", signal: ac.signal } : { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { clearTimeout(t); return j; }, function () { clearTimeout(t); return null; }).then(function (j) { return bxStarterQB(bxGoneLeaders(fdBoxTd(j)), url); });
  }
  function fdSig(sum) {  // what's on screen: the newest play, the clock, the score and the win probability
    var comp = ((sum.header || {}).competitions || [])[0] || {}, st = comp.status || {}, dr = sum.drives || {}, cur = dr.current || (dr.previous || [])[(dr.previous || []).length - 1] || {}, pl = (cur.plays || [])[(cur.plays || []).length - 1] || {};
    return [(dr.previous || []).length, cur.id, (cur.plays || []).length, pl.id, pl.awayScore, pl.homeScore, st.displayClock, st.period, (st.type || {}).state, (comp.competitors || []).map(function (k) { return k.score; }).join("-"), (sum.winprobability || []).length, (sum.plays || []).length, hpPid((sum.plays || [])[(sum.plays || []).length - 1] || {}), (sum.commentary || []).length, (sum.keyEvents || []).length, String(((((sum.boxscore || {}).teams || [])[0] || {}).statistics || []).map(function (x) { return x.displayValue; })), fdMark(sum)].join("|");
  }
  // ESPN goes back and corrects a play's words or a player's numbers with nothing else moving: one number for all of them, so the page redraws then too
  function fdMark(sum) {
    var h = 7, add = function (s) { s = String(s || ""); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; }, dr = sum.drives || {};
    (dr.previous || []).concat(dr.current ? [dr.current] : [], [{ plays: sum.plays || [] }]).forEach(function (d) { (d.plays || []).forEach(function (p) { var E = p.end || {}; add(p.text); add(p.statYardage); add(E.possessionText); add(E.shortDownDistanceText); }); });
    ((sum.boxscore || {}).players || []).forEach(function (t) { (t.statistics || []).forEach(function (gr) { (gr.athletes || []).forEach(function (r) { add((r.athlete || {}).id); add((r.stats || []).join(",")); }); }); });
    return h;
  }
  // ---- the delay (3.69.0, DJ: "It's faster than the game on TV") ----
  // Set per game from the page (0 to 90 seconds, in fives), remembered on this phone for that game only; a game nobody has set starts
  // with none. What ESPN sends is held and shown that many seconds after it arrived: the plays, the score bar, the timer, the box score.
  function fdDelays() { try { return JSON.parse(localStorage.getItem("slate-feed-delay") || "{}") || {}; } catch (e) { return {}; } }
  // read often (every score on every page asks, scHeld in 040-live.js), so the saved text is only taken apart when it changes. A delay counts for the day it
  // was set on: two teams that meet again tomorrow can share a game id
  var FD_DM = { s: null, m: {} };
  function fdDelayMap() {
    var s = ""; try { s = localStorage.getItem("slate-feed-delay") || ""; } catch (e) {} s = s + "|" + state.date; if (s === FD_DM.s) return FD_DM.m;
    var m = fdDelays(), on = {}; try { on = JSON.parse(localStorage.getItem("slate-feed-delay-day") || "{}") || {}; } catch (e) {}
    Object.keys(m).forEach(function (k) { if (on[k] && on[k] !== state.date) delete m[k]; }); FD_DM = { s: s, m: m }; return m;
  }
  function fdDelay(id) { var v = Number(fdDelayMap()[id]) || 0; return Math.max(0, Math.min(90, v)); }
  function fdSetDelay(id, secs) {
    var m = fdDelays(), was = fdDelay(id); secs = Math.max(0, Math.min(90, Math.round(secs / 5) * 5)); if (secs) m[id] = secs; else delete m[id];
    var live = {}; games().forEach(function (x) { live[x.id] = 1; }); Object.keys(m).forEach(function (k) { if (!live[k]) delete m[k]; });  // only today's games are kept
    try { var on = {}; Object.keys(m).forEach(function (k) { on[k] = state.date; }); localStorage.setItem("slate-feed-delay-day", JSON.stringify(on)); localStorage.setItem("slate-feed-delay", JSON.stringify(m)); } catch (e) {}
    dhSet(id, was); nl.sbAt = {};  // the other pages (043-delay.js); Explore's own scores are read again at the next look
    setTimeout(liveRender, 0);  // the slate beside the feed on an unfolded Duo
  }
  window.addEventListener("storage", function (e) { if (e.key === "slate-feed-delay") { var o = {}; try { o = JSON.parse(e.oldValue || "{}") || {}; } catch (x) {} games().forEach(function (g) { dhSet(g.id, o[g.id]); }); nl.sbAt = {}; liveRender(); } });  // set in the other page of an unfolded Duo
  function fdTake(g, sum) {
    FD.bufs = FD.bufs || {}; var B = FD.bufs[g.id] || (FD.bufs[g.id] = []), sg = fdSig(sum), now = Date.now(), L = fdLastAt(sum);
    FD.look = FD.look || {}; var heard = FD.look[g.id] || 0, away = heard && now - heard > 12000 ? heard : 0; FD.look[g.id] = now;  // away: when this page last heard from ESPN, if that's a while ago
    try { fdLagNote(g, L, !heard || away, now); } catch (e) {}
    if (away || (!heard && fdDelay(g.id))) { try { fdCatchUp(g, sum, B, away, now); } catch (e) {} }
    if (!B.length || B[B.length - 1].sig !== sg) B.push({ t: Date.now(), sum: sum, sig: sg });
    // when each newest play first reached this page, so the "Last play" timer can count the delay too (DJ, Nov 17)
    try { FD.keyAt = FD.keyAt || {}; var KA = FD.keyAt[g.id] || (FD.keyAt[g.id] = {}), kk = L.key; if (!KA[kk]) { KA[kk] = away && L.t ? Math.min(now, Math.max(away, L.t + fdLag(g.id))) : now; /* it came in while you were away */ var ks = Object.keys(KA); if (ks.length > 120) ks.sort(function (x, y) { return KA[x] - KA[y]; }).slice(0, ks.length - 120).forEach(function (k) { delete KA[k]; }); } } catch (e) {}
    if (B.length > 60) B.splice(0, B.length - 60);
    return fdRelease(g);
  }
  // Coming back to a delayed game (4.61.1, DJ: "Leaving this page and coming back didn't load the new plays"): nothing was collected while you were
  // away, so the page sat on the old plays until ESPN's first answer was itself as old as the delay. Now that answer is taken apart by ESPN's own
  // time on each play, and every play you missed goes in the line at the moment it would have come in. Nothing shows sooner than the delay allows.
  // The same goes for the first look after the app was closed or the page reloaded (DJ: "showed me touchdown before I saw it on tv"): it used to show
  // ESPN's newest at once. Whatever can't be placed in time is held for the whole delay.
  var FD_LAG = 45000;  // how long after a play's own time ESPN's feed usually has it (measured 25 to 45 seconds); the slow end, so nothing is early
  // 4.65.6 (DJ: "Still issues coming back to the live feed and no plays loading"): with ESPN's fast feed most plays are here 10 to 20 seconds after they
  // happen, so plays you missed went up half a minute later than they would have if you had stayed. Each game now keeps how long its last plays really
  // took to get here, and a missed play is placed by the slow end of those. Fewer than 4 timed plays: the old 45 seconds.
  var FD_LG = null;
  function fdLagAll() { if (!FD_LG) { try { FD_LG = JSON.parse(localStorage.getItem("slate-feed-lag") || "{}") || {}; } catch (e) { FD_LG = {}; } } return FD_LG; }
  function fdLagNote(g, L, skip, now) {
    FD.lagKey = FD.lagKey || {}; FD.lagT = FD.lagT || {}; var was = FD.lagKey[g.id], k0 = L.key.split("|")[1]; FD.lagKey[g.id] = k0; if (skip || !was || was === k0 || !L.t || L.t <= (FD.lagT[g.id] || 0)) { FD.lagT[g.id] = Math.max(FD.lagT[g.id] || 0, L.t || 0); return; } FD.lagT[g.id] = L.t;
    var s = now - L.t; if (s < 0 || s > 150000) return;  // longer than that is ESPN adding an old play
    var A = fdLagAll(), o = A[g.id] && A[g.id].v ? A[g.id] : (A[g.id] = { v: [] }); o.at = now; o.v.push(Math.round(s)); if (o.v.length > 12) o.v.shift();
    Object.keys(A).forEach(function (k) { if (now - (A[k].at || 0) > 86400000) delete A[k]; }); try { localStorage.setItem("slate-feed-lag", JSON.stringify(A)); } catch (e) {}
  }
  function fdLag(id) {
    var v = ((fdLagAll()[id] || {}).v || []).slice().sort(function (a, b) { return a - b; }); if (v.length < 4) return FD_LAG;
    return Math.max(12000, Math.min(FD_LAG, v[Math.ceil(v.length * 0.8) - 1] + 2000));
  }
  function fdCatchUp(g, sum, B, away, now) {
    var lag = fdLag(g.id), d = fdDelay(g.id) * 1000, was = B.length ? B[B.length - 1].sum : (FD.last || {})[g.id] || null; if (!d) return; if (!was) away = 0;
    var soc = BX_SPORT[g.league] === "soccer", dr = sum.drives || {}, one = sum;
    if (dr.current) one = Object.assign({}, sum, { drives: Object.assign({}, dr, { previous: (dr.previous || []).filter(function (x) { return x && x.id !== dr.current.id; }) }) });  // ESPN lists the drive in progress twice
    var list = function (s) { return soc ? s.commentary || [] : fxPlays(s); }, idOf = function (p) { return String(soc ? p.sequence : p.id || p.sequenceNumber || ""); };
    var ps = list(one), wp = was ? list(was) : [], last = wp.length ? idOf(wp[wp.length - 1]) : "", from = 0; if (!ps.length) return;
    ps.forEach(function (p, i) { if (last && idOf(p) === last) from = i + 1; }); if (!from && last) return;  // can't tell where you left off: wait out the delay as before
    var t = away + 1, due = was ? null : { n: 0, t: now - d }, add = [];  // n 0: nothing is old enough yet, so the game shows before its first play
    for (var i = from; i < ps.length; i++) {
      t = Math.min(now, Math.max(t, (Date.parse((soc ? (ps[i].play || {}) : ps[i]).wallclock || "") || 0) + lag));
      if (!(Date.parse((soc ? (ps[i].play || {}) : ps[i]).wallclock || "") > 0) && i === ps.length - 1) t = now;  // a newest play with no time of its own waits the whole delay
      if (t <= now - d) due = { n: i + 1, t: t }; else add.push({ n: i + 1, t: t });
    }
    if (due) add.unshift(due);
    add.forEach(function (a) {
      // 4.65.6: with every play old enough, ESPN's newest answer used to go in as it was, stamped with its last play's time. Its clock can be a play ahead of the
      // list, so 0:50 showed 6 seconds after it happened on a 40 second delay (DJ, Jan 1). The clock now comes from the last play too; ESPN's own waits the delay.
      var c = soc ? fdSocCut(sum, ps, a.n) : fxCut(g, one, a.n), full = a.n === ps.length && fdEven(sum, ps[a.n - 1], ps, soc); if (!c) return;
      if (full && now - a.t > d + 300000 && ((((((sum.header || {}).competitions || [])[0] || {}).status || {}).type) || {}).state === "post") c = sum;  // over a while ago
      else if (full) {
        var c1 = ((c.header || {}).competitions || [])[0] || {}, c0 = ((sum.header || {}).competitions || [])[0] || {}, s1 = c1.status || {}, t1 = s1.type || {}; if (!t1.shortDetail) s1 = Object.assign({}, s1, { type: Object.assign({}, t1, { shortDetail: dhDetail(g.league, s1), detail: dhDetail(g.league, s1) }) });
        c = Object.assign({}, sum, { header: Object.assign({}, sum.header, { competitions: [Object.assign({}, c0, { status: s1 })] }) });
      } else {  // the numbers that don't come from the plays stay as they were when you left, until the delay lets the new ones through
        var bs = sum.boxscore || {}, old = was || {}; c.held = true; c.boxWas = old.boxWas || (was ? was : { boxscore: {} }); c.leaders = old.leaders || []; c.videos = old.videos || []; c.boxscore = Object.assign({}, bs, { teams: (old.boxscore || {}).teams || [] });
      }
      FD.keyAt = FD.keyAt || {}; (FD.keyAt[g.id] = FD.keyAt[g.id] || {})[fdLastAt(c).key] = a.t;
      B.push({ t: a.t, sum: c, sig: "cut" + a.n + "|" + fdSig(c) });
    });
  }
  // does ESPN's score match its newest play? If not, the score is ahead of the plays and would give the next one away
  function fdEven(sum, p, ps, soc) {
    var at = soc ? fdSocAt(sum, ps) : { away: Number(p.awayScore), home: Number(p.homeScore) }, ok = !!at;
    ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (k) { if (at && Number(k.score) !== at[k.homeAway === "home" ? "home" : "away"]) ok = false; });
    return ok;
  }
  // soccer's events carry no score: it's read from ESPN's own "Goal! A 1, B 0." line. null when it can't be read, and then the page waits
  function fdSocAt(sum, ps) {
    var nm = {}, at = { away: 0, home: 0 }, ok = true;
    ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (k) { var t = k.team || {}; [t.displayName, t.name, t.shortDisplayName, t.location].forEach(function (n) { if (n) nm[scNorm(n)] = k.homeAway === "home" ? "home" : "away"; }); });
    ps.forEach(function (c) { var p = c.play || {}, tx = String(c.text || ""), m = /(?:Goal!|Own Goal by [^.]+\.)\s+(.+?) (\d+), (.+?) (\d+)\./.exec(tx), a = m && nm[scNorm(m[1])], b = m && nm[scNorm(m[3])];
      if (a && b && a !== b) { at[a] = +m[2]; at[b] = +m[4]; ok = true; } else if (p.scoringPlay || /^(goal|own goal)/i.test(tx)) ok = false; });
    return ok ? at : null;
  }
  function fdSocCut(sum, ps, n) {
    var kept = ps.slice(0, n), at = fdSocAt(sum, kept); if (!at) return null;
    var comp = ((sum.header || {}).competitions || [])[0] || {}, l = kept[n - 1] || {}, ids = {}; kept.forEach(function (c) { if (c.play) ids[String(c.play.id)] = 1; });
    var ck = (l.time || {}).displayValue || "", c2 = Object.assign({}, comp, { details: [], competitors: (comp.competitors || []).map(function (k) { return Object.assign({}, k, { score: String(at[k.homeAway === "home" ? "home" : "away"]), winner: false, shootoutScore: undefined }); }),
      status: Object.assign({}, comp.status || {}, { displayClock: ck, type: { state: "in", completed: false, name: "STATUS_IN_PROGRESS", shortDetail: ck, detail: ck } }) });
    return Object.assign({}, sum, { commentary: kept, keyEvents: (sum.keyEvents || []).filter(function (k) { return ids[String(k.id)]; }), header: Object.assign({}, sum.header, { competitions: [c2] }) });
  }
  // puts the newest update that is old enough on the page; true when what's shown changed. It never steps backwards: after the delay
  // is turned up, the page holds where it is until the game catches up
  function fdRelease(g) {
    clearTimeout(FD.dt); FD.bufs = FD.bufs || {}; FD.last = FD.last || {};
    var B = FD.bufs[g.id] || [], d = fdDelay(g.id) * 1000, now = Date.now(), pick = null;
    B.forEach(function (e) { if (e.t <= now - d) pick = e; });
    if (!pick && !d && !(FD.id === g.id && FD.sum)) pick = B[0] || null;  // the first look at a game shows what ESPN has now. Never with a delay on: that gave away a touchdown when the app came back (DJ, Jan 1)
    if (pick) B.splice(0, B.indexOf(pick));
    var changed = false;
    if (pick && (FD.id !== g.id || FD.sig !== pick.sig || !FD.sum)) { FD.sum = pick.sum; FD.sig = pick.sig; FD.id = g.id; FD.last[g.id] = pick.sum; changed = true; }
    var nx = null; B.forEach(function (e) { if (e !== pick && e.t > now - d && (nx == null || e.t < nx)) nx = e.t; });
    if (nx != null && state.view === "feed") FD.dt = setTimeout(function () { var g2 = feedGame(); if (g2 && g2.id === g.id && state.view === "feed" && fdRelease(g2)) renderFeed(true); }, Math.max(250, nx + d - now + 30));
    return changed;
  }
  // The delay control (3.69.3, DJ). A "Delay" pill on the "Last play" line opens and closes a slider under it: 0 to 90 seconds in steps of 5, with Off beside it.
  // Closed, the pill shows the delay ("Delay 30s") and an × next to it turns it off in one tap. History: + and − (3.69.0) were too fiddly; always-showing chips (3.69.2) couldn't be hidden.
  // 4.44.0 (DJ): − and + are back beside the slider, 5 seconds a tap, around the delay's own number (they took "From the start"'s place).
  function fdKeepY(fn) { var sc = isDuo ? $("pane-r") : null, y = sc ? sc.scrollTop : (window.scrollY || 0); fn(); if (sc) sc.scrollTop = y; else window.scrollTo(0, y); }
  function fdDelayPick(g, v, close) { fdSetDelay(g.id, v); fdRelease(g); if (close) FD.dlOpen = null; fdKeepY(renderFeed); }
  function fdDelayCtl(g) {
    var d = fdDelay(g.id), open = FD.dlOpen === g.id, w = el("span", "fd-dlw"), b = el("button", "fd-scf fd-dlb" + (d ? " on" : ""), d ? "Delay " + d + "s" : "Delay"); b.type = "button";
    b.setAttribute("aria-expanded", open ? "true" : "false");
    b.addEventListener("click", function () { FD.dlOpen = open ? null : g.id; fdKeepY(renderFeed); });
    w.appendChild(b);
    if (d > 0 && !open) { var x = el("button", "fd-scf fd-dlx", "×"); x.type = "button"; x.setAttribute("aria-label", "Turn the delay off"); x.addEventListener("click", function () { fdDelayPick(g, 0, true); }); w.appendChild(x); }
    return w;
  }
  function fdDelayRow(g) {
    if (FD.dlOpen !== g.id) return null;
    var d = fdDelay(g.id), w = el("div", "fd-dlrow"), off = el("button", "fd-dlc" + (d ? "" : " on"), "Off"); off.type = "button";
    off.addEventListener("click", function () { fdDelayPick(g, 0, true); });
    var r = document.createElement("input"); r.type = "range"; r.className = "fd-dlr"; r.min = "0"; r.max = "90"; r.step = "5"; r.value = String(d); r.setAttribute("aria-label", "Delay the feed, in seconds");
    var v = el("b", "fd-dlv" + (d ? " on" : ""), d ? d + "s" : "Off");
    r.addEventListener("input", function () { var n = +r.value || 0; v.textContent = n ? n + "s" : "Off"; v.classList.toggle("on", n > 0); off.classList.toggle("on", !n);
      var pill = document.querySelector("#feed-body .fd-dlb"); if (pill) { pill.textContent = n ? "Delay " + n + "s" : "Delay"; pill.classList.toggle("on", n > 0); } });
    r.addEventListener("change", function () { fdDelayPick(g, +r.value || 0, false); });  /* the slider stays open; the pill closes it */
    /* sliding sideways here must not swipe to the next game or go Back */
    ["touchstart", "touchmove"].forEach(function (n) { w.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    var pm = el("span", "fd-dlpm"), step = function (by, sign, say) { var b = el("button", "fd-dlc fd-dls", sign); b.type = "button"; b.setAttribute("aria-label", say); b.disabled = by < 0 ? d <= 0 : d >= 90;
      b.addEventListener("click", function () { fdDelayPick(g, fdDelay(g.id) + by, false); }); return b; };
    pm.appendChild(step(-5, "\u2212", "5 seconds less delay")); pm.appendChild(v); pm.appendChild(step(5, "+", "5 seconds more delay"));
    w.appendChild(off); w.appendChild(r); w.appendChild(pm);
    return w;
  }
  function feedPoll(now) {
    clearTimeout(FD.t); FD.t = null;
    if (state.view !== "feed") return;
    var g = feedGame(); if (!g) return;
    if (document.hidden) return;  // the visibilitychange listener picks it up the moment the page is back
    if (FD.busy && Date.now() - (FD.busyAt || 0) < 15000) return; FD.busy = true; FD.busyAt = Date.now(); var run = FD.run = (FD.run || 0) + 1;  // a look older than that is lost (iOS can drop it when you leave the app); the next one takes over
    var cur = bx.live[g.id] || (bx.live[g.id] = {});
    // Dec 19, 2026 (DJ): ESPN's fast feed (041-espn-fast.js) is asked at the same time; its newer clock, score and plays go into the summary
    (cur.ev ? Promise.resolve(cur.ev) : bxFindEvent(g)).then(function (ev) { if (!ev) return null; cur.ev = ev; var sp = BX_SPORT[g.league];
      return Promise.all([fdGet(bxSummaryUrl(g.league, ev)), status(g).kind === "live" ? fastPull(g.league, ev, cur.rawN && FAST_N[ev] ? Math.min(cur.rawN, FAST_N[ev]) : cur.rawN || FAST_N[ev] || 0, !(sp === "bball" || sp === "hockey" || sp === "football")) : null]).then(function (r) { if (r[0]) cur.rawN = fdPlayCount(r[0]); if (r[0] && r[1]) { try { fastMerge(sp, r[0], r[1]); } catch (e) {} } try { fdTrue(r[0]); } catch (e) {} return r[0]; }); }).then(function (sum) {
      if (run !== FD.run) return; FD.busy = false; if (state.feedId !== g.id) return feedPoll();
      var changed = true;
      if (sum) { FD.err = 0; FD.at = Date.now(); cur.sum = dhSum(g, sum) || cur.sum; cur.sumAt = Date.now(); changed = fdTake(g, sum); try { if (BX_SPORT[g.league] === "hockey" && status(g).kind === "live") hkIceAsk(g, sum); } catch (e) {} try { rdAsk(g, cur.ev, cur.rawN); } catch (e) {} /* 3.314.0: Slate's analysis */ }
      else FD.err = (FD.err || 0) + 1;
      if (state.view === "feed" && changed) renderFeed(true);  // nothing new: leave the page alone
      var st = ((((sum || {}).header || {}).competitions || [])[0] || {}).status || {}, k = (st.type || {}).state, det = String((st.type || {}).shortDetail || st.type && st.type.detail || "");
      var brk = /half|end of|delay/i.test(det) || /End Period|End of Half/i.test(String(((((sum || {}).drives || {}).current || {}).plays || []).slice(-1).map(function (p) { return (p.type || {}).text; })[0] || ""));
      var wait = !sum ? Math.min(60000, 6000 * Math.pow(2, Math.min(FD.err, 4))) : k === "post" ? 120000 : k === "pre" ? 30000 : brk ? 12000 : BX_SPORT[g.league] === "soccer" ? 8000 : 4000;  /* soccer's commentary moves slower than a play clock */
      if (state.view === "feed") FD.t = setTimeout(feedPoll, wait);
      if (sum) fdPrefetch(g);
    }, function () { if (run !== FD.run) return; FD.busy = false; FD.err = (FD.err || 0) + 1; if (state.view === "feed") FD.t = setTimeout(feedPoll, Math.min(60000, 6000 * Math.pow(2, Math.min(FD.err, 4)))); });
  }
  // where to start reading ESPN's fast feed: the last play the page already has (a summary from the last look), so the newest plays join on without a gap
  function fdPlayCount(sum) {
    var c = 0; if (sum && sum.plays && sum.plays.length) c = sum.plays.length;
    else if (sum && sum.drives) { ((sum.drives.previous || []).concat(sum.drives.current ? [sum.drives.current] : [])).forEach(function (d) { c += (d.plays || []).length; }); }
    return c;
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && state.view === "feed") { if (Date.now() - (FD.busyAt || 0) > 2000) FD.busy = false; /* don't wait on a look from before you left */ feedPoll(); } });
  (function () {
    var mark = function () { if (state.view === "feed") FD.scrollAt = Date.now(); };
    window.addEventListener("scroll", mark, { passive: true }); var pr = $("pane-r"); if (pr) pr.addEventListener("scroll", mark, { passive: true });
    // 3.73.1 (DJ: "the score banner gets stuck sometimes when scrolling"): when the thing under your finger is redrawn mid-touch, the browser sends the
    // touch's end only to that removed element, never to the document. The page then believed a finger was still down forever: updates stopped (a stale
    // clock) and the pull-down below stayed pulled (a gap above the banner). So the end is also listened for on the touched element itself, every
    // new touch first lets go of anything left over, and a "finger down" older than 10 seconds no longer holds updates back.
    var fdLetGo = function () { FD.touch = false; fdPeekEnd(); };
    document.addEventListener("touchstart", function (e) { fdPeekEnd(); FD.touch = true; FD.touchAt = Date.now();
      var t = e.target; if (t && t.addEventListener) ["touchend", "touchcancel"].forEach(function (n) { t.addEventListener(n, function () { if (!document.documentElement.contains(t)) fdLetGo(); }, { passive: true, once: true }); });
    }, { passive: true, capture: true });
    document.addEventListener("touchmove", function () { FD.touchAt = Date.now(); }, { passive: true, capture: true });
    // the folded Duo (3.36.6): the clock and Wi-Fi can sit on the right end of the pinned score bar. Pulling down while it's
    // pinned slides the bar down below them (at most 56 points); it springs back when you let go. At the top of the page,
    // the page itself pulls down (iOS's bounce)
    var pk = null;
    function fdPeekEnd() { if (!pk) return; var b = pk.bug, on = pk.on; pk = null; if (!on) return; b.style.transition = "transform .25s cubic-bezier(.2,.8,.2,1)"; b.style.transform = ""; setTimeout(function () { b.style.transition = ""; }, 260); }
    document.addEventListener("touchstart", function (e) {
      var h = document.documentElement;
      if (state.view !== "feed" || e.touches.length !== 1 || !h.hasAttribute("data-native") || !h.classList.contains("side-col") || h.classList.contains("duo")) return;
      var bug = document.querySelector("#feed-body .fd-bug"); if (!bug) return;
      var top = parseFloat($("view-feed").style.getPropertyValue("--fd-top")) || 0, y = (isDuo ? $("pane-r").scrollTop : window.scrollY) || 0;
      if (y > 0 && bug.getBoundingClientRect().top <= top + 1.5) pk = { bug: bug, x0: e.touches[0].clientX, y0: e.touches[0].clientY };
      else if (y <= 0) pk = { bug: $("feed-body"), x0: e.touches[0].clientX, y0: e.touches[0].clientY };  // at the top: the whole page slides down (iOS's own bounce doesn't always)
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (!pk || FD.drag) return; var d = e.touches[0].clientY - pk.y0, ax = Math.abs(e.touches[0].clientX - pk.x0);
      // a finger swiping sideways always drifts a little down too, and that used to nudge the score bar down and back on every swipe (DJ, Dec 31)
      if (!pk.on) { if (ax > 8 && ax > d) { pk = null; return; } if (d < 12 || d < ax * 1.3) return; pk.on = true; pk.y0 += 12; d -= 12; }
      pk.bug.style.transition = "none"; pk.bug.style.transform = d > 0 ? "translate3d(0," + Math.min(56, d * 0.6) + "px,0)" : "";
    }, { passive: true });
    ["touchend", "touchcancel"].forEach(function (n) { document.addEventListener(n, fdPeekEnd, { passive: true }); });
    ["touchend", "touchcancel"].forEach(function (n) { document.addEventListener(n, function () { FD.touch = false; mark(); }, { passive: true, capture: true }); });
  })();
  function fdPrefetch(g) {
    var list = fdList(g), i = -1; list.forEach(function (x, j) { if (x.id === g.id) i = j; });
    (list.length > 1 && i >= 0 ? [fdNext(list, i, -1), fdNext(list, i, 1)] : []).forEach(function (n) {
      if (!n) return; var c = bx.live[n.id] || (bx.live[n.id] = {}); if (c.pf || (c.sum && Date.now() - (c.sumAt || 0) < 60000)) return; c.pf = 1;
      (c.ev ? Promise.resolve(c.ev) : bxFindEvent(n)).then(function (ev) { if (!ev) return null; c.ev = ev; return rkFetch(bxSummaryUrl(n.league, ev)); })
        .then(function (sm) { c.pf = 0; if (sm) { c.sum = sm; c.sumAt = Date.now(); } }, function () { c.pf = 0; });
    });
  }
  // the players in a game's box score, found by the short names in ESPN's play text ("F.Mendoza", "J.Smith-Njigba")
  function fdIndex(sum) {
    var ix = { byLast: {} };
    ((sum.boxscore || {}).players || []).forEach(function (t) { var tid = String((t.team || {}).id || "");
      (t.statistics || []).forEach(function (gr) { var lab = gr.labels || [];
        (gr.athletes || []).forEach(function (r) { var a = r.athlete || {}, id = String(a.id || ""); if (!id) return;
          var k = fdKey(a.lastName || String(a.displayName || "").split(" ").slice(1).join(" ")), L = ix.byLast[k] || (ix.byLast[k] = []), P = L.filter(function (x) { return x.id === id; })[0];
          if (!P) { P = { id: id, name: a.displayName || "", first: a.firstName || a.displayName || "", jer: a.jersey || "", tid: tid, pos: (a.position || {}).abbreviation || "", st: {} }; L.push(P); }
          var v = {}; lab.forEach(function (l, i) { v[l] = (r.stats || [])[i]; }); P.st[gr.name] = v; }); }); });
    return ix;
  }
  // last names of two words or more ("R.Vander Zee", DJ, Jan 1, 2027: his catch read "Pass complete"): the play readers take one word after the initial, so the names the box
  // score itself has are joined in the text first ("R.VanderZee"; fdKey leaves out spaces anyway). Only exact names, so nobody is guessed
  function fdJoin(ix, t) {
    if (!ix.multi) { ix.multi = []; Object.keys(ix.byLast).forEach(function (k) { ix.byLast[k].forEach(function (P) {
      var w = String(P.name).replace(/\s+(Jr|Sr|II|III|IV|V)\.?$/, "").split(" ").slice(1); while (w.length > 1 && fdKey(w.join(" ")) !== k) w.shift();
      if (w.length > 1) { var j = w.join(""); ix.multi.push([new RegExp("(\\. ?)" + w.map(function (x) { return x.replace(/[^A-Za-z'\-]/g, "\\$&"); }).join(" ?") + "(?![A-Za-z'\\-])", "gi"), "$1" + j.charAt(0).toUpperCase() + j.slice(1).replace(/\./g, "")]); } }); }); }
    return ix.multi.reduce(function (x, m) { return x.replace(m[0], m[1]); }, String(t || ""));
  }
  // "F. Mendoza", "J. Smith-Njigba": the first initial and the rest of the name
  function fdShort(P) { var w = String(P.name || "").split(" "); return w.length > 1 ? w[0].charAt(0) + ". " + w.slice(1).join(" ") : P.name || ""; }
  // the player's position from ESPN: the box score when it has it, else the team's roster (asked once per team, kept with Box Office's)
  function fdPos(P, lg) {
    if (P.pos) return P.pos; if (P.id && FPOS[P.id]) return FPOS[P.id];
    if (P.tid && !FPOS_ASK[lg + P.tid] && RK_PATH[lg]) {
      FPOS_ASK[lg + P.tid] = 1;
      rkFetch(rkUrl(lg, "teams/" + P.tid + "/roster", "")).then(function (j) {
        var n = 0; ((j && j.athletes) || []).forEach(function (grp) { (grp.items || []).forEach(function (a) { var p = (a.position || {}).abbreviation; if (a.id && p) { FPOS[a.id] = p; n++; } }); });
        try { localStorage.setItem("slate-fpos", JSON.stringify(FPOS)); } catch (e) {}
        if (n && state.view === "feed") renderFeed(true);
      });
    }
    return "";
  }
  function fdKey(last) { return String(last || "").toLowerCase().replace(/[\s,]+(jr|sr|ii|iii|iv|v)\.?$/, "").replace(/[^a-z]/g, ""); }  // "Washington Jr." and "Washington" match
  function fdFind(ix, init, last, offTid) {
    var L = (ix.byLast[fdKey(last)] || []).filter(function (P) { return String(P.first).toLowerCase().indexOf(String(init).toLowerCase()) === 0; });
    return L.length > 1 ? (L.filter(function (P) { return P.tid === offTid; })[0] || L[0]) : L[0] || null;
  }
  // 3.177.0 (DJ: "I don't think I want player stats to continue to update on past live feed plays"): a player's stat line stays live only on
  // his newest play. On every older play it keeps what it read when that play was his newest (ESPN's own box numbers, saved per game on this
  // phone). A play from before the feed was first opened has no saved line, so it shows none rather than a later total.
  // 3.182.2 (DJ: "Don't have team rankings/seeds on live feeds"): the team's ranking (the same number the slate and All games show, from ESPN)
  // sits beside its badge on the score bar and in front of its letters on the game switcher. No ranking = nothing added.
  function fdRk(g, sd) { var r = Number(g && g[sd + "Rank"]); return r > 0 && r < 100 ? r : 0; }
  // 3.182.3 (DJ: "Need it to be smaller and bottom corner of the logo"): on the score bar the ranking is a small tag on the logo's bottom corner
  // (the logo is wrapped in .fd-lg to hold it), no longer a loose number beside the record.
  function fdRkAdd(nm, g, sd) { var r = fdRk(g, sd), tm = nm.parentNode, bd = tm && tm.firstChild; if (!r || !bd || bd === nm) return;
    var lg = el("span", "fd-lg"); tm.insertBefore(lg, bd); lg.appendChild(bd); var tg = el("em", "fd-rk", String(r)); tg.setAttribute("aria-hidden", "true"); lg.appendChild(tg);
    nm.setAttribute("aria-label", "Number " + r + " " + (nm.getAttribute("aria-label") || "")); }
  var FZ = { id: null, snap: {}, latest: {}, on: false, dirty: false };
  function fdFzStart(g) {
    var id = String((g && g.id) || "");
    if (FZ.id !== id) { FZ.id = id; FZ.snap = {}; try { FZ.snap = JSON.parse(localStorage.getItem("slate-fd-fz-" + id) || "{}") || {}; } catch (e) { FZ.snap = {}; } }
    FZ.latest = {}; FZ.on = !!id; FZ.dirty = false;
  }
  // called newest play first, for every play (also the ones a filter hides): the first play seen for a player is his newest
  function fdFzMark(key, pid) { if (FZ.on && key && pid && FZ.latest[key] == null) FZ.latest[key] = pid; }
  function fdFzLine(pid, key, live) {
    if (FD.sum && FD.sum.held) return "";  // catching up behind a delay (fdCatchUp): the box score's numbers run ahead of it, so only lines counted up to the play show
    if (!FZ.on || !key || !pid || FZ.latest[key] == null) return live;
    var k = pid + "|" + key;
    if (FZ.latest[key] === pid) { if (live && FZ.snap[k] !== live) { FZ.snap[k] = live; FZ.dirty = true; } return live; }
    return FZ.snap[k] || "";
  }
  function fdFzEnd() {
    var was = FZ.on; FZ.on = false; if (!was || !FZ.dirty) return;
    try {
      localStorage.setItem("slate-fd-fz-" + FZ.id, JSON.stringify(FZ.snap));
      var ids = []; try { ids = JSON.parse(localStorage.getItem("slate-fd-fz-ids") || "[]") || []; } catch (e) { ids = []; }
      ids = ids.filter(function (x) { return x !== FZ.id; }); ids.push(FZ.id);
      while (ids.length > 4) localStorage.removeItem("slate-fd-fz-" + ids.shift());
      localStorage.setItem("slate-fd-fz-ids", JSON.stringify(ids));
    } catch (e) {}
  }
  function fdLine(P, first) {
    var s = P.st, n = function (v) { return parseFloat(v) || 0; }, part = {}, yd = function (x) { return x.YDS != null ? ", " + x.YDS + " yds" : ""; };
    if (s.passing && n(String(s.passing["C/ATT"]).split("/")[1])) { var p = s.passing; part.passing = p["C/ATT"] + yd(p) + (n(p.TD) ? ", " + p.TD + " TD" : "") + (n(p.INT) ? ", " + p.INT + " INT" : ""); }
    if (s.rushing && n(s.rushing.CAR)) { var r = s.rushing; part.rushing = r.CAR + " car" + yd(r) + (n(r.TD) ? ", " + r.TD + " rush TD" : ""); }
    // 3.68.10 (DJ: receivers on incompletions showed no stats): a receiver with targets and no catch yet reads "0 rec, 2 tgt"; when the
    // play is a pass to him, his targets are added to his catches and yards
    if (s.receiving && (n(s.receiving.REC) || n(s.receiving.TGTS))) { var c = s.receiving, tg = c.TGTS != null && n(c.TGTS) ? ", " + n(c.TGTS) + " tgt" : "";
      part.receiving = n(c.REC) ? c.REC + " rec" + yd(c) + (n(c.TD) ? ", " + c.TD + " rec TD" : "") + (first === "receiving" ? tg : "") : "0 rec" + tg; }
    if (s.defensive && (n(s.defensive.TOT) || n(s.defensive.SACKS))) { var d = s.defensive; part.defensive = (d.TOT != null ? n(d.TOT) + " tkl" + (n(d.SACKS) ? ", " : "") : "") + (n(d.SACKS) ? d.SACKS + " sk" : ""); }
    if (s.interceptions && n(s.interceptions.INT)) part.interceptions = s.interceptions.INT + " INT";
    if (s.kicking && s.kicking.FG) part.kicking = "FG " + s.kicking.FG + (s.kicking.XP ? ", XP " + s.kicking.XP : "");
    var order = [first, "passing", "rushing", "receiving", "interceptions", "defensive", "kicking"], out = [];
    order.forEach(function (k) { if (k && part[k] && out.indexOf(part[k]) < 0) out.push(part[k]); });
    // nobody is shown without a line: a player the box score has nothing for yet in what this play is about has none of it so far
    if (!out.length) return first === "receiving" ? "0 rec" : first === "rushing" ? "0 car" : first === "passing" ? "0/0, 0 yds" : first === "defensive" ? "0 tkl" : first === "interceptions" ? "0 INT" : "";
    return out.slice(0, 2).join(" · ");
  }
  // the NFL's own team codes in ESPN's play text, turned into the ones on the scoreboard (3.73.1, DJ: "Timeout BLT" should read BAL)
  var FD_NFL_AB = { BLT: "BAL", HST: "HOU", CLV: "CLE", ARZ: "ARI" };
  function fdAb(t) { return String(t || "").replace(/\b(BLT|HST|CLV|ARZ)\b/g, function (m) { return FD_NFL_AB[m]; }); }
  // 3.170.1 (DJ: "intended for Goff ... don't seem right"): the NFL opens some plays with a note that isn't the play, "L.Borom reported in as eligible."
  // or "J.Fields in at QB.". Read as part of the play, its name was taken for the passer and the passer for the target. The note comes off first.
  // A replay review: when the call was reversed, the NFL writes the first ruling, then the review, then the play as it now stands. Only that last
  // part is the play. When the call was upheld the review sentence is dropped.
  function fdRev(t) { t = String(t || ""); var k = t.search(/and the play was REVERSED\.?/i); if (k >= 0) { var rest = t.slice(k).replace(/^and the play was REVERSED\.?\s*/i, ""); if (/[A-Za-z]{3}/.test(rest)) t = rest; }
    return t.replace(/(^|\.)\s*(?:The Replay Official reviewed|[A-Z][A-Za-z ]*? challenged)[^.]*?(?:[Uu]pheld|UPHELD|[Cc]onfirmed|CONFIRMED|stands|STANDS)\.\s*(?:The ruling on the field (?:stands|is confirmed)\.?\s*)?/g, "$1 ").replace(/\((?:Timeout #\d[^)]*)\)\s*/gi, " ").replace(/\s*\.?\s*\*\* Injury Update:[^*]*$/i, "").replace(/\b(ran|pushed|out of bounds|goes) ob\b/g, function (_, w) { return w === "ran" ? "ran out of bounds" : w === "pushed" ? "pushed out of bounds" : w + " out of bounds"; }); }
  function fdPre(t) { return fdRev(t).replace(/(?:[A-Z][a-z]{0,2}\.(?:St\. ?)?[A-Za-z'\-]+|#?\d+(?:-[A-Z][a-z]{0,2}\.[A-Za-z'\-]+)?)(?:,? (?:and )?(?:[A-Z][a-z]{0,2}\.(?:St\. ?)?[A-Za-z'\-]+|#?\d+))* (?:reported in as eligible|reports? as eligible|in at (?:QB|quarterback))\.\s*/gi, " ").replace(/Direct snap to [A-Z][a-z]{0,2}\.[A-Za-z'\-]+\.\s*/gi, " "); }
  function fdClean(t) { return fdAb(fdPre(t)).replace(/^\s+/, "").replace(/^\s*\(\d{1,2}:\d\d\)\s*/, "").replace(/^\s*\((?:No Huddle|Shotgun|No Huddle, Shotgun|[A-Za-z ]*formation)[^)]*\)\s*/i, "").trim(); }
  // ESPN's play text, cleaned up (3.36.8): one short line per part, in plain sentence case. "B.Purdy pass short right to
  // C.McCaffrey for 66 yards, TOUCHDOWN. TWO-POINT CONVERSION ATTEMPT. ... ATTEMPT SUCCEEDS.PENALTY on DAL-J.Porter, ..."
  // becomes "Purdy pass short right to McCaffrey, 66 yds" and "2-pt good: Purdy to McCaffrey". Penalties are left to the Flag tag.
  function fdLines(raw, title) {
    var t = fdPre(raw).replace(/\s+/g, " ").replace(/\bSt\. (?=[A-Z])/g, "St\u0001").trim(); if (!t) return [];  /* "A.St. Brown" is one name, not the end of a sentence */
    var nm = function (x) { return String(x || "").replace(/\b[A-Z][a-z]{0,2}\.(?=[A-Z])/g, ""); };  // "B.Purdy" -> "Purdy"
    var low = function (x) { return String(x).replace(/\b[A-Z][A-Z'\-]{3,}\b/g, function (w) { return w.toLowerCase(); }); };  // TOUCHDOWN -> touchdown (team abbreviations stay)
    var cap = function (x) { x = x.trim(); return x.charAt(0).toUpperCase() + x.slice(1); };
    var out = [], m, NM = "[A-Z][a-z]{0,2}\\.[A-Za-z'\\-]+";
    t = t.replace(new RegExp(",?\\s*Center-" + NM + ",\\s*Holder-" + NM + "\\.?", "gi"), "").replace(/(\d+) yards? field goal/gi, "$1-yard field goal");
    // the two-point try, the extra point and penalties come off the end first
    var two = /TWO-POINT CONVERSION ATTEMPT\.?\s*(.*?)(ATTEMPT (?:SUCCEEDS|FAILS))\.?/i.exec(t);
    if (two) { var tw = two[1].replace(/\.$/, ""), how = (m = /([A-Z][a-z]{0,2}\.[A-Za-z'\-]+) pass to ([A-Z][a-z]{0,2}\.[A-Za-z'\-]+)/.exec(tw)) ? nm(m[1]) + " to " + nm(m[2]) : (m = /([A-Z][a-z]{0,2}\.[A-Za-z'\-]+) (?:rush|left|right|up)/.exec(tw)) ? nm(m[1]) + " run" : "";
      t = t.replace(two[0], " "); var twoLine = "2-pt " + (/SUCCEEDS/i.test(two[2]) ? "good" : "no good") + (how ? ": " + how : ""); }
    var xp = /([A-Z][a-z]{0,2}\.[A-Za-z'\-]+) extra point is (GOOD|NO GOOD|BLOCKED)[^.]*\.?/i.exec(t), xpLine = "";
    if (xp) { t = t.replace(xp[0], " "); xpLine = "Extra point " + xp[2].toLowerCase() + " (" + nm(xp[1]) + ")"; }
    t = t.replace(new RegExp("PENALTY on [A-Z]{2,4}(?:-" + NM + ")?,.*?(?:enforced (?:at [A-Z]{2,4} \\d+|between downs)|declined|offsetting|(?=PENALTY)|$)(?:\\s*-\\s*No Play)?\\.?", "gi"), " ");
    t = t.replace(/\[[^\]]*\]/g, "").replace(/\((?:[A-Z][a-z]{0,2}\.[A-Za-z'\-]+(?:[;,]\s*)?)+\)/g, "");  // tacklers, in brackets or parentheses
    // the rest, a sentence at a time
    t.split(/\.\s+(?=[A-Z])|\.(?=[A-Z]{2})/).forEach(function (seg) {
      seg = seg.replace(/\s+,/g, ",").replace(/\s{2,}/g, " ").replace(/[\s.,]+$/, "").trim(); if (!seg || /^-?\s*No Play$/i.test(seg)) return;
      seg = seg.replace(/ for (-?\d+) yards?,? TOUCHDOWN/i, ", $1 yds, touchdown").replace(/ for (-?\d+) yards?/i, ", $1 yds").replace(/ (\d+) yards?/g, " $1 yds");
      seg = seg.replace(/\s*FUMBLES,?\s*(?:\([^)]*\))?,?\s*/i, ", fumble, ").replace(/^, /, "").replace(/recovered by ([A-Z]{2,4})-([A-Z][a-z]{0,2}\.[A-Za-z'\-]+)/i, function (_, tm, p) { return "recovered by " + tm + " (" + nm(p) + ")"; });
      seg = seg.replace(/\b([A-Z]{2,4})-([A-Z][a-z]{0,2}\.[A-Za-z'\-]+)/g, "$2 ($1)");  // "DET-T.Ratledge was injured" -> "Ratledge (DET) was injured"
      seg = cap(low(nm(seg)));
      // "Gibbs left tackle, 1 yds" read like a position (DJ): the direction of a run is said as one, and one yard is "1 yd"
      seg = seg.replace(/^(\S+(?: \S+)?) (left|right) (tackle|guard|end)\b/, function (_, who, sd2, gap) { return who + (/scrambles$/.test(who) ? " " : " runs ") + (gap === "end" ? "around " : gap === "guard" ? "behind " : "off ") + sd2 + " " + gap; }).replace(/^(\S+(?: \S+)?) up the middle\b/, function (_, who) { return who + (/scrambles$/.test(who) ? "" : " runs") + " up the middle"; }).replace(/(^|[^\d])(-?1) yds\b/g, "$1$2 yd");
      seg = seg.replace(/\u0001/g, ". ").replace(/,? Center-[A-Za-z.'\-]+/g, "");
      if (seg && seg !== title) out.push(seg);
    });
    if (out.length && /No Play/i.test(String(raw))) out[0] = "No play: " + out[0];  // wiped out by a penalty
    if (xpLine) out.push(xpLine); if (two) out.push(twoLine);
    return out;
  }
  // a play's title in plain words, its players (up to two) and which box-score line each one leads with
  function fdRead(pl, ix) {
    var ty = String((pl.type || {}).text || ""), tx = fdJoin(ix, fdClean(pl.text)), y = Number(pl.statYardage) || 0, offTid = String(((pl.start || {}).team || {}).id || "");
    var ya = function (v) { v = Math.abs(v); return v + (v === 1 ? " yd" : " yds"); };  // short, like the lines under it (3.36.8)
    var inParens = /sack/i.test(ty), names = [], seen = {};
    var src = inParens ? tx : tx.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
    // 4.25.3 (DJ): college writes the defender into the throw, "thrown to UTH43 QB hurried by #8 E.Day". He isn't the target, so he comes out first
    if (/^pass (incompletion|reception)|passing touchdown/i.test(ty)) src = src.replace(/(?:broken up|(?:QB )?hurried|hit|tipped|deflected|defended) by (?:(?:,|;| and)?\s*(?:#?\d+ )?[A-Z][A-Za-z]{0,2}\.\s?[A-Z][A-Za-z'\-]+(?: (?:Jr|Sr|II|III|IV|V)\b\.?)?)+/g, " ");
    src.replace(/\b([A-Z][a-z]{0,2})\.((?:St\. ?)?[A-Z][A-Za-z'\-]+)/g, function (m, i, l) { var P = fdFind(ix, i, l, offTid); if (P && !seen[P.id]) { seen[P.id] = 1; names.push(P); } return m; });
    var ln = function (P) { return P ? String(P.name).split(" ").slice(1).join(" ").replace(/\s+(Jr|Sr|II|III|IV|V)\.?$/, "") || P.name : ""; };
    var a = names[0], b = names[1], tn = "", m, out = { title: ty || "Play", ps: [], kind: "", offTid: offTid };
    // a pass: the passer and the target come from "X pass ... to Y" itself, not from the order the names turn up in
    if (/pass/i.test(ty) && !/interception/i.test(ty)) { var NM2 = "([A-Z][a-z]{0,2})\\.((?:St\\. ?)?[A-Z][A-Za-z'\\-]+)", pm = new RegExp(NM2 + " pass (?:incomplete )?[^.]*? (?:to|intended for) (?:#\\d+ )?" + NM2).exec(src);
      if (pm) { tn = pm[4]; if (/^(Van|Vander|Von|De|Del|Der|La|Le|El)$/.test(tn)) tn += (/^ [A-Z][a-z]+/.exec(src.slice(pm.index + pm[0].length)) || [""])[0]; var pa2 = fdFind(ix, pm[1], pm[2], offTid), pb2 = fdFind(ix, pm[3], pm[4], offTid); if (pa2 && pb2 && pa2.id !== pb2.id) { a = pa2; b = pb2; } }
      if (a && b && a.tid !== b.tid) b = null; }  // a pass is never meant for the other team
    // an interception: the second name in the text is the receiver the pass was meant for. The man who caught it is the one after "INTERCEPTED by"
    // (before 3.170.1 the card said "Intercepted by" the intended receiver).
    if (/interception/i.test(ty)) { var im = /INTERCEPTED by ([A-Z][a-z]{0,2})\.((?:St\. ?)?[A-Z][A-Za-z'\-]+)/i.exec(src), IP = im ? fdFind(ix, im[1], im[2], "") || fdFind(ix, im[1], im[2], offTid) : null; b = IP && (!a || IP.id !== a.id) ? IP : null; }
    var lead = function (P, k) { if (P) out.ps.push({ P: P, k: k }); };
    if (/^(End Period|End of Half|End of Game|Two-minute warning|Official Timeout|Timeout|End of Regulation)/i.test(ty)) { out.note = true; out.title = /two-minute/i.test(ty) ? "Two-minute warning" : /timeout/i.test(ty) ? (/official/i.test(ty) ? "TV timeout" : "Timeout" + ((m = /Timeout #\d+ by ([A-Z]{2,4})/i.exec(tx)) ? " " + m[1] : "")) : tx.replace(/^END /, "End of ").replace(/QUARTER/i, "quarter").replace(/HALF/i, "half").replace(/GAME/i, "game"); return out; }
    if (/Passing Touchdown/i.test(ty)) { out.kind = "score"; out.title = "TD: " + (a && b ? ln(a) + " to " + ln(b) + ", " : "pass, ") + ya(y); lead(a, "passing"); lead(b, "receiving"); }
    else if (/Rushing Touchdown/i.test(ty)) { out.kind = "score"; out.title = "TD: " + (a ? ln(a) + " run, " : "run, ") + ya(y); lead(a, "rushing"); }
    else if (/Touchdown/i.test(ty)) { out.kind = "score"; out.title = /interception/i.test(ty) ? "Pick six!" : /fumble/i.test(ty) ? "Fumble return touchdown!" : /punt|kick/i.test(ty) ? "Return touchdown!" : "Touchdown!"; lead(b || a, /interception/i.test(ty) ? "interceptions" : "defensive"); out.teamP = b || a || null; if (!out.teamP && /interception|fumble/i.test(ty)) out.def = true; }
    else if (/Pass Reception/i.test(ty)) { out.title = (a && b ? ln(a) + " to " + ln(b) : "Pass complete") + (y > 0 ? " for " + ya(y) : y < 0 ? ", loss of " + ya(y) : ", no gain"); lead(a, "passing"); lead(b, "receiving"); }
    else if (/spiked the ball/i.test(tx)) { out.title = "Spike to stop the clock"; lead(a, "passing"); }
    else if (/\bkneels\b/i.test(tx)) { out.title = (a ? ln(a) + " kneels" : "Kneel-down"); }
    else if (/Pass Incompletion/i.test(ty)) { out.title = "Incomplete" + (b || tn ? ", intended for " + (b ? ln(b) : tn) : ""); lead(a, "passing"); lead(b, "receiving"); }
    else if (/^Rush/i.test(ty)) { out.title = a ? ln(a) + (y > 0 ? " runs for " + ya(y) : y < 0 ? " loses " + ya(y) : ", no gain") : (y > 0 ? "Run for " + ya(y) : y < 0 ? "Run, loss of " + ya(y) : "Run, no gain"); lead(a, "rushing"); }
    else if (/Sack/i.test(ty)) { out.title = (a ? ln(a) + " sacked" : "Sack") + (y < 0 ? " for a loss of " + ya(y) : "") + (/fumble/i.test(ty) ? ", fumble" : ""); if (/fumble/i.test(ty)) out.kind = "turn"; lead(a, "passing"); lead(b, "defensive"); out.def = true; }
    else if (/Interception/i.test(ty)) { out.kind = "turn"; out.title = "Intercepted" + (b ? " by " + ln(b) : ""); lead(a, "passing"); lead(b, "interceptions"); out.def = true; }
    else if (/Fumble/i.test(ty)) { out.kind = /opp/i.test(ty) ? "turn" : ""; out.title = "Fumble" + (/opp/i.test(ty) ? ", recovered by the defense" : ", recovered by the offense"); lead(a, "rushing"); if (/opp/i.test(ty)) out.def = true; }
    else if (/Field Goal Good/i.test(ty)) { out.kind = "score"; out.title = "Field goal is good" + ((m = /(\d+) yard field goal/i.exec(tx)) ? " from " + m[1] + " yards" : ""); lead(a, "kicking"); }
    else if (/Field Goal|Blocked/i.test(ty) && /miss|block|no good/i.test(ty + tx)) { out.title = (/block/i.test(ty + tx) ? "Field goal blocked" : "Field goal missed") + ((m = /(\d+) yard field goal/i.exec(tx)) ? " from " + m[1] + " yards" : ""); lead(a, "kicking"); }
    else if (/Safety/i.test(ty)) { out.kind = "score"; out.title = "Safety!"; out.def = true; }
    else if (/Punt/i.test(ty)) { out.title = "Punt" + ((m = /punts (\d+) yards?/i.exec(tx)) ? ", " + m[1] + " yards" : "") + (/touchback/i.test(tx) ? ", touchback" : /fair catch/i.test(tx) ? ", fair catch" : /MUFFS/.test(tx) ? ", muffed" : ""); }
    else if (/Kickoff/i.test(ty) && /kicks onside/i.test(tx)) { out.title = "Onside kick"; out.noTeam = true; }
    else if (/Kickoff/i.test(ty)) { out.title = "Kickoff" + (/touchback/i.test(tx) ? ", touchback" : y > 0 && b ? ", " + ln(b) + " returns it " + ya(y) : ""); out.noTeam = true; }
    else if (/Penalty/i.test(ty) || /PENALTY on/.test(tx)) { out.title = (m = /PENALTY on ([A-Z]{2,4})-[^,]*, ([^,]+), (\d+) yards?/.exec(tx)) ? "Penalty on " + fdAb(m[1]) + ": " + fdPenShort(m[2]) + ", " + m[3] + " yards" : "Penalty"; if (/NULLIFIED/.test(tx)) out.title += " (play wiped out)"; out.noTeam = true; }
    else if (/Extra Point|Two-Point|2pt/i.test(ty)) { out.title = ty; }
    return out;
  }
  // ---- the story of each play (DJ, Nov 26: "more creativity and flair to live plays ... more than the basic sentence") ----
  // Football, worked out from ESPN's own plays and drives, nothing estimated. Per play: a banner for the big moments (a score, a turnover, a gain of
  // 20+ yards) in the team's color, the play traced on a thin field (where it started and how far it went), and one line of what it means:
  // "Cuts it to 3", "Caps an 8-play, 75-yard drive in 4:12", "Allen's 2nd TD pass today", "Longest play of the game".
  var FD_FLAIR_FOOT = true;  // DJ chose basketball first (Nov 26), then "Every sport" the same day (3.165.0): football's banner, field tracer and story line are on
  function fdPoss(n) { n = String(n || ""); return n + (/s$/i.test(n) ? "'" : "'s"); }
  function fdStory(drives, g, sideOf, ix) {
    var out = {}, pa = 0, ph = 0, cnt = {}, best = 0, bump = function (k) { cnt[k] = (cnt[k] || 0) + 1; return cnt[k]; };
    var ln = function (P) { return P ? String(P.name).split(" ").slice(1).join(" ").replace(/\s+(Jr|Sr|II|III|IV|V)\.?$/, "") || P.name : ""; };
    var other = function (sd) { return sd === "away" ? "home" : sd === "home" ? "away" : ""; };
    var snap = function (p) { return /^Rush|^Pass|Sack|Interception|Fumble/i.test(String((p.type || {}).text || "")) && !/no play/i.test(String(p.text || "")); };
    drives.forEach(function (d) {
      var dp = d.plays || [], lastSc = -1; dp.forEach(function (pl, k) { if (pl.scoringPlay) lastSc = k; });
      dp.forEach(function (pl, k) {
        var pid = String(pl.id || pl.sequenceNumber || ""), ty = String((pl.type || {}).text || ""), tx = String(pl.text || ""), y = Number(pl.statYardage) || 0;
        var aS = pl.awayScore != null ? Number(pl.awayScore) : pa, hS = pl.homeScore != null ? Number(pl.homeScore) : ph, dA = aS - pa, dH = hS - ph;
        var rd = fdRead(pl, ix), S = pl.start || {}, offSd = sideOf[rd.offTid] || "", noPlay = /no play/i.test(tx), st = { lines: [] };
        if (rd.note) { pa = aS; ph = hS; return; }
        var scSd = dA > 0 && dH <= 0 ? "away" : dH > 0 && dA <= 0 ? "home" : "", pts = dA + dH;
        if (scSd && pts > 0) {
          var word = /Field Goal/i.test(ty) ? "Field goal" : /Safety/i.test(ty) ? "Safety" : pts >= 6 ? "Touchdown" : "Points";
          st.ban = { sd: scSd, word: word, big: "+" + pts, lv: word === "Touchdown" ? "td" : "sc" };
          var l0 = pa > ph ? "away" : ph > pa ? "home" : "", l1 = aS > hS ? "away" : hS > aS ? "home" : "", mg = Math.abs(aS - hS);
          if (!pa && !ph) st.lines.push("First points of the game");
          else if (l0 && l0 === l1) st.lines.push(l1 === scSd ? "Lead grows to " + mg : "Cuts it to " + mg);  // a lead change or a tie is already a tag
          var dm = /(\d+) plays?, (-?\d+) yards?, (\d+:\d\d)/.exec(String(d.description || ""));

          var P0 = (rd.ps[0] || {}).P, P1 = (rd.ps[1] || {}).P, n;
          if (/Passing Touchdown/i.test(ty) && P0) { n = bump("ptd" + P0.id); if (n >= 2) st.lines.push(fdPoss(ln(P0)) + " " + ordN(n) + " TD pass today"); }
          if (/Passing Touchdown/i.test(ty) && P1) { n = bump("rtd" + P1.id); if (n >= 2) st.lines.push(fdPoss(ln(P1)) + " " + ordN(n) + " TD catch today"); }
          if (/Rushing Touchdown/i.test(ty) && P0) { n = bump("utd" + P0.id); if (n >= 2) st.lines.push(fdPoss(ln(P0)) + " " + ordN(n) + " rushing TD today"); }
          if (/Field Goal Good/i.test(ty) && P0) { n = bump("fg" + P0.id); if (n >= 2) st.lines.push(fdPoss(ln(P0)) + " " + ordN(n) + " field goal today"); }
        } else if (rd.kind === "turn" && offSd && !noPlay) {
          var ds = other(offSd); st.ban = { sd: ds, word: "Turnover", sub: short(g, ds) + " ball" };
          var nt = bump("tk" + ds); if (nt >= 2) st.lines.push(fdPoss(short(g, ds)) + " " + ordN(nt) + " takeaway today");
          var QB = /Interception/i.test(ty) ? (rd.ps[0] || {}).P : null; if (QB) { var ni = bump("int" + QB.id); if (ni >= 2) st.lines.push(fdPoss(ln(QB)) + " " + ordN(ni) + " interception today"); }
        } else if (y >= 20 && /^Rush|Pass Reception/i.test(ty) && !noPlay && offSd) st.ban = { sd: offSd, word: "Big play", big: y + " yds", lv: "big" };
        else if (/Field Goal/i.test(ty) && /miss|block/i.test(ty) && !noPlay && offSd) {  // DJ (Jan 1, 2027): a missed field goal is a big play too. The distance is from ESPN's sentence: its own number is 0 on NFL blocks
          var fb = /block/i.test(ty), fy = /(\d+) yard field goal|field goal attempt from (\d+) yard/i.exec(tx); st.ban = { sd: fb ? other(offSd) : offSd, word: fb ? "Field goal blocked" : "Missed field goal", big: fy ? (fy[1] || fy[2]) + " yds" : "", lv: "big" };
          if (fb) st.ban.sub = "by " + short(g, other(offSd));
        }
        if (/Sack/i.test(ty) && !noPlay) { var SK = (rd.ps[1] || {}).P; if (SK) { var ns = bump("sk" + SK.id); if (ns >= 2) st.lines.push(fdPoss(ln(SK)) + " " + ordN(ns) + " sack today"); } }
        if (/^Rush|Pass Reception|Passing Touchdown|Rushing Touchdown/i.test(ty) && !noPlay && y > 0) { if (y >= 20 && y > best) st.lines.push("Longest play of the game so far"); if (y > best) best = y; }
        var yte = Number(S.yardsToEndzone);
        if (/^Rush|Pass Reception|Sack|Passing Touchdown|Rushing Touchdown/i.test(ty) && !noPlay && offSd && S.yardsToEndzone != null && yte >= 0 && yte <= 100)
          st.tr = { x0: offSd === "away" ? 100 - yte : yte, dir: offSd === "away" ? 1 : -1, y: y, sd: offSd, from: String(S.possessionText || "") };
        // the fun line: which kind of play this is, worked out from the play's own type, down, distance and yards
        if (st.ban || st.tr || st.lines.length) out[pid] = st;
        pa = aS; ph = hS;
      });
    });
    return out;
  }
  // the moment banner across the top of a big play's box: the team's chip, what happened, and the number (points, or yards on a big play)
  // 4.42.1 (DJ: "need more of a visual distinction between big play and touchdown/field goal"): football's banners come in steps (b.lv, looks in
  // 134-feed-extras.css): "td" the loudest, "sc" any other score, "big" a thin tinted strip with no logo. Other sports send no step and look as before.
  // 4.65.2: a logo the same color as its banner (Iowa's gold hawk on gold) gets a disc in the card's color behind it, the background that version
  // of the logo is made for. Read once per logo and color: under a quarter of its pixels standing out from the banner counts as lost.
  var FD_PLATE = {};
  function fdBanPlate(b, c) {
    var im = b.querySelector(".badge-logo"); if (!im || !hexOk(c)) return;
    var look = function () {
      var k = im._u + c, v = parseInt(c.slice(1), 16), W = 32, n = 0, out = 0;
      if (FD_PLATE[k] == null) { try { var cv = document.createElement("canvas"); cv.width = cv.height = W; var cx = cv.getContext("2d"); cx.drawImage(im, 0, 0, W, W); var d = cx.getImageData(0, 0, W, W).data;
        for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 199) { n++; if (Math.abs(d[i] - (v >> 16)) + Math.abs(d[i + 1] - (v >> 8 & 255)) + Math.abs(d[i + 2] - (v & 255)) > 110) out++; }
        if (n > 8) FD_PLATE[k] = out < n * 0.25; } catch (e) {} }
      b.classList.toggle("fd-plate", !!FD_PLATE[k]);
    };
    if (im.complete && im.naturalWidth) look(); im.addEventListener("load", look);
  }
  function fdBanner(g, b) {
    var c = badgeColor(g, b.sd) || "#2a3442", w = el("div", "fd-ban"); w.style.setProperty("--ban", c); w.style.setProperty("--ban-ink", fdNumInk(c));
    if (b.lv !== "big") { var lb = badgeFor(abbr(g, b.sd), g[b.sd], g[b.sd + "Color"], g[b.sd + "Alt"]); w.appendChild(lb); fdBanPlate(lb, c); }
    var t = el("span", "fd-ban-t"); t.appendChild(el("b", null, b.word)); t.appendChild(el("span", null, b.sub || short(g, b.sd))); w.appendChild(t);
    if (b.big) w.appendChild(el("strong", "fd-ban-n", b.big));
    return w;
  }
  // 3.167.0 (DJ picked "Every sport" for the new play cards): hockey, soccer and baseball draw their own cards, so this adds the flair to a finished
  // card: the team-color banner on top (the header's score goes when the banner already shows it, DJ: "repetitive") and one story line under the play.
  function fdFlair(card, g, st) {
    if (!st) return;
    if (st.ban) { card.classList.add("fd-moment"); card.insertBefore(fdBanner(g, st.ban), card.firstChild);
      if (/^\d+-\d+$/.test(st.ban.big || "")) { var ps0 = card.querySelector(".fd-psc"); if (ps0) ps0.parentNode.removeChild(ps0); } }
    if (st.lines && st.lines.length) { var aft = card.querySelector(".bb-pit") || card.querySelector(".fd-px") || card.querySelector(".fd-pt"); if (aft) aft.parentNode.insertBefore(el("p", "fd-story", st.lines[0]), aft.nextSibling); }
  }
  function fdLeadWord(d0, d1, tie) { return d1 === 0 ? tie : (d0 === 0 || (d0 > 0) !== (d1 > 0)) ? "Takes the lead" : ""; }
  // 3.171.1 (DJ: "On the live yardage line graphic, use team logos in end zones"): the team's logo sits in its end zone, on the field at the top
  // and on each play's thin field. The end zone goes dark with an edge in the team's color so any logo reads; if the logo isn't known or doesn't
  // load, the end zone stays as it was (team color, and the letters on the big field).
  function fdEzLogo(ez, g, sd, size) {
    var hit = null; try { hit = teamLook(g[sd]); } catch (e) { hit = null; } if (!hit || !hit[0]) return;
    var tc = badgeColor(g, sd) || "#555", keepTx = ez.textContent, keepCss = ez.style.cssText, im = document.createElement("img");
    im.alt = ""; im.decoding = "async"; im.draggable = false; im.style.cssText = "width:" + size + "px;height:" + size + "px;object-fit:contain;display:block;margin:auto";
    im.onerror = function () { ez.textContent = keepTx; ez.style.cssText = keepCss; };
    im.src = logoUrl(hit[0], themeIsDark());
    ez.textContent = ""; ez.setAttribute("aria-label", abbr(g, sd));
    ez.style.cssText = keepCss + ";writing-mode:horizontal-tb;transform:none;opacity:1;display:grid;place-items:center;background:color-mix(in srgb, " + tc + " 30%, #0c1117);" + (sd === "away" ? "border-right" : "border-left") + ":2px solid " + tc + ";box-sizing:border-box";
    ez.appendChild(im);
  }
  // the play on a thin field: the away team's end zone on the left, like the field at the top. A gain in the team's color, a loss in red.
  // the same scale as the big field under the score bar (end zones 8%, 0.84% a yard), so a yard line sits in the same place on both and on every play (DJ, Jan 1, 2027)
  function fdTracer(g, tr) {
    var at = function (v) { return (8 + Math.max(0, Math.min(100, v)) * 0.84) + "%"; }, x1 = Math.max(0, Math.min(100, tr.x0 + tr.dir * tr.y)), lo = Math.min(tr.x0, x1), hi = Math.max(tr.x0, x1);
    var w = el("div", "fd-tr"); w.setAttribute("role", "img"); w.setAttribute("aria-label", (tr.y >= 0 ? "Gain of " : "Loss of ") + Math.abs(tr.y) + " yards" + (tr.from ? " from the " + tr.from : ""));
    ["away", "home"].forEach(function (sd) { var ez = el("i", "fd-tr-ez fd-tr-" + sd); ez.style.background = badgeColor(g, sd) || "var(--raise)"; fdEzLogo(ez, g, sd, 11); w.appendChild(ez); });
    for (var k = 1; k < 10; k++) { var yl = el("i", "fd-tr-yl"); yl.style.left = at(k * 10); w.appendChild(yl); }
    var run = el("i", "fd-tr-run" + (tr.y < 0 ? " loss" : "")); run.style.left = at(lo); run.style.width = (hi - lo) * 0.84 + "%"; run.style.transformOrigin = x1 >= tr.x0 ? "left" : "right"; if (tr.y >= 0) run.style.background = fdTint(g, tr.sd); w.appendChild(run);
    var a = el("i", "fd-tr-dot fd-tr-from"); a.style.left = at(tr.x0); w.appendChild(a);
    var b = el("i", "fd-tr-dot fd-tr-to" + (tr.y < 0 ? " loss" : "")); b.style.left = at(x1); if (tr.y >= 0) b.style.background = fdTint(g, tr.sd); w.appendChild(b);
    return w;
  }
  // one football play's box (3.72.0: its own function so the quick look's Scoring can show the same boxes)
  function fdPlayCard(g, pl, rd, pid, sideOf, tags, isNew, sty, then) {
    var card = el("div", "fd-play" + (rd.kind ? " fd-k-" + rd.kind : "") + (isNew ? " fd-new" : "") + (sty && sty.ban ? " fd-moment" : "")); card.setAttribute("data-id", pid);
    if (sty && sty.ban) { if (sty.ban.lv) { card.classList.add("fd-lv-" + sty.ban.lv); card.style.setProperty("--fd-lv", fdTint(g, sty.ban.sd)); } card.appendChild(fdBanner(g, sty.ban)); }
    // 3.70.1 (DJ: make it obvious which team made the play, like basketball): the card's left edge is that team's color. The offense by default;
    // the defense for a sack, interception, fumble it recovered or safety; the scorer's team on a return touchdown. Penalties and kickoffs get none.
    if (!rd.noTeam) { var osd = sideOf[rd.offTid] || "", tsd = rd.teamP ? sideOf[rd.teamP.tid] || "" : rd.def && osd ? (osd === "away" ? "home" : "away") : osd; if (tsd) card.style.setProperty("--fd-team", fdTint(g, tsd)); }
    var ph = el("div", "fd-ph"), q = ((pl.period || {}).number) || 0, ss = pl.start || {};
    ph.appendChild(el("span", null, (q ? (q > 4 ? "OT" : "Q" + q) + " " : "") + ((pl.clock || {}).displayValue || "") + (ss.down ? " · " + (ss.downDistanceText || ss.shortDownDistanceText || "") : "")));
    var scs = el("span", "fd-psc"); scs.textContent = abbr(g, "away") + " " + (pl.awayScore != null ? pl.awayScore : "") + "  " + abbr(g, "home") + " " + (pl.homeScore != null ? pl.homeScore : ""); ph.appendChild(scs);
    card.appendChild(ph);
    var tg = tags[String(pl.id || pl.sequenceNumber || "")]; if (tg && sty && sty.ban) tg = tg.filter(function (x) { return x.t !== "Big play"; }); if (tg && tg.length) { var tw = el("div", "fd-tags"); tg.forEach(function (x) { tw.appendChild(el("span", "fd-tag" + (x.c ? " " + x.c : ""), fdTagText(x.t))); }); card.appendChild(tw); }
    card.appendChild(fdTitle(rd.title));
    if (sty && sty.tr) card.appendChild(fdTracer(g, sty.tr));
    var lines = fdLines(fdClean(pl.text), rd.title), sw = ""; try { sw = fdWords(pl, FD_SPOTS); } catch (e) { sw = ""; }
    // ESPN's line shows first on a play that has just arrived; Slate's own sentence takes its place 3 seconds later. Older plays show Slate's sentence right away.
    var wcT = pl.wallclock ? Date.parse(pl.wallclock) : 0;  // only a play that really just happened waits; older plays uncovered by a filter or "Show more" read in Slate's words at once
    if (sw && isNew && !FD_WD_AT[pid] && (!wcT || Date.now() - wcT < 120000)) FD_WD_AT[pid] = Date.now();
    var swLeft = sw && FD_WD_AT[pid] ? 3000 - (Date.now() - FD_WD_AT[pid]) : 0, pxT = sw && (swLeft <= 0 || !lines.length) ? sw : lines.join(" · ");
    if (pxT) { var px = el("div", "fd-px"), pxp = el("p", null, pxT); px.appendChild(pxp); card.appendChild(px);
      if (sw && pxT !== sw) { pxp.style.transition = "opacity .25s ease"; setTimeout(function () { pxp.style.opacity = "0"; setTimeout(function () { pxp.textContent = sw; pxp.style.opacity = "1"; }, 260); }, swLeft); } }  /* 3.177.0 (DJ: "too many lines of text on each play"): the extra point, the fumble and the rest follow on the same line */
    // 3.177.0 (DJ: compact them slightly): what the play meant and the fun line share one line. The fun line still comes in 3 seconds later, at the end.
    if (sty && sty.lines.length) card.appendChild(el("p", "fd-story", sty.lines.join(" · ")));
    var plw = el("div", "fd-pls"); rd.ps.forEach(function (o) { var psd = sideOf[o.P.tid] || "away", row = el("div", "fd-pl"); row.appendChild(fdJersey(g, psd, o.P)); var nmw = el("span", "fd-pn"); nmw.appendChild(el("b", null, fdShort(o.P))); var pos = fdPos(o.P, g.league); if (pos) nmw.appendChild(el("em", "fd-pos", pos)); var lnx = then && then(pid, o.P, o.k) || fdFzLine(pid, String(o.P.id || o.P.name || ""), fdLine(o.P, o.k)); if (lnx) nmw.appendChild(el("i", null, lnx)); row.appendChild(nmw); plw.appendChild(row); }); if (plw.firstChild) card.appendChild(plw);
    return card;
  }
  // the quick look's Scoring (3.72.0, DJ: "match the score boxes from the live feed"): every scoring play as the feed's box,
  // oldest first, from the summary the quick look already has. Football only for now.
  function fdScoringList(g, sum) {
    if (!sum || BX_SPORT[g.league] !== "football") return null;
    var comp = ((sum.header || {}).competitions || [])[0] || {}, sideOf = {};
    (comp.competitors || []).forEach(function (k) { sideOf[String((k.team || {}).id || "")] = k.homeAway === "home" ? "home" : "away"; });
    var dr = sum.drives || {}, seen = {}, allPlays = [];
    (dr.previous || []).concat(dr.current ? [dr.current] : []).forEach(function (d) { if (!d || !d.id || seen[d.id]) return; seen[d.id] = 1; (d.plays || []).forEach(function (p2) { allPlays.push(p2); }); });
    if (!allPlays.length) return null;
    FZ.on = false;
    var ix = fdIndex(sum), tags = fdTags(allPlays, sum, g, sideOf), list = el("div", "fd-list scs-fd"), n = 0;
    allPlays.forEach(function (pl, k) { var rd = fdRead(pl, ix); if (rd.kind !== "score") return; n++; list.appendChild(fdPlayCard(g, pl, rd, String(pl.id || pl.sequenceNumber || k), sideOf, tags, false)); });
    return n ? list : null;
  }
  // a team's color that shows on a dark card: black or near-black gives way to the team's second color (or a neutral gray)
  // 3.72.1: then pushed toward white (dark themes) or black (Sunday Paper) until it stands at 4.5:1 against the card, with the slate one-liners' helper
  // (hlInk, 150-game-row.js). White and yellow teams were nearly invisible on Sunday Paper.
  function fdTint(g, sd) { var c = badgeColor(g, sd), a2 = g[sd + "Alt"], base = c && lum(c) >= 0.06 ? c : hexOk(a2) && lum(a2) >= 0.06 ? a2 : "#8A94A6"; return hexOk(base) ? hlInk(base) : base; }
  // the number on a jersey: black or white, whichever reads better on that team's color (3.72.1; a plain brightness cutoff left 17 teams hard to read)
  function fdNumInk(c) { return hexOk(c) ? (hlContrast(c, "#111111") >= hlContrast(c, "#ffffff") ? "#111" : "#fff") : "#fff"; }
  // 3.70.0 (DJ: "look more like a football jersey"): the player's number on a football jersey in the team's color (wide shoulders, short sleeves, a V neck),
  // in place of the numbered circle. Basketball's is hpJersey, a tank top.
  // 3.77.2 (DJ: "bring the player headshots into the live feed instead of the jersey icon"): the player's ESPN headshot in a circle of the team's color,
  // the same pictures as the box score and Box Office. The jersey with the number stays as the stand-in: it shows until the picture loads, and for good
  // when ESPN has none (FD_FACE remembers which, so the page doesn't flicker on every update).
  var FD_FACE = {};
  function fdFace(g, sd, P, jersey) {
    var dir = BX_HEAD[g.league], id = P && P.id ? String(P.id) : "";
    if (!id || !dir || dir === "soccer" || FD_FACE[id] === 0) return jersey;
    var c = badgeColor(g, sd) || "#2a3442", w = el("span", "fd-face" + (FD_FACE[id] === 1 ? " has" : "")); w.style.setProperty("--fc", c); w.setAttribute("aria-hidden", "true");
    w.appendChild(jersey);
    var im = document.createElement("img"); im.alt = ""; im.decoding = "async";
    im.onload = function () { FD_FACE[id] = 1; w.classList.add("has"); }; im.onerror = function () { FD_FACE[id] = 0; im.remove(); };
    im.src = "https://a.espncdn.com/combiner/i?img=/i/headshots/" + dir + "/players/full/" + id + ".png&w=96&h=70"; w.appendChild(im);
    return w;
  }
  function fdJersey(g, sd, P) { return fdFace(g, sd, P, fdJerseyOnly(g, sd, P)); }
  function fdJerseyOnly(g, sd, P) {
    var c = badgeColor(g, sd) || "#555", ink = fdNumInk(c), j = el("span", "fd-jer fd-jer-fb"), n = String(P.jer || "");
    j.style.cssText = "position:relative;flex:none;width:30px;height:27px;display:grid;place-items:center;background:none;border-radius:0;box-shadow:none";
    j.innerHTML = '<svg viewBox="0 0 30 27" width="30" height="27" style="position:absolute;inset:0;width:30px;height:27px" aria-hidden="true"><path d="M10 1.5H12.6Q15 5 17.4 1.5H20L28 5.2L28.6 12L23.6 13V24.6Q23.6 25.5 22.7 25.5H7.3Q6.4 25.5 6.4 24.6V13L1.4 12L2 5.2Z" fill="' + c + '" stroke="rgba(127,127,127,.7)" stroke-width="1" stroke-linejoin="round"/><path d="M2.3 9.2L6.4 10M27.7 9.2L23.6 10" fill="none" stroke="' + ink + '" stroke-opacity=".55" stroke-width="1.4"/></svg>';
    var nb = el("b", null, n || "•"); nb.style.cssText = "position:relative;margin-top:4px;font-size:" + (n.length > 1 ? "10.5" : "11.5") + "px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;color:" + ink; j.appendChild(nb);
    j.setAttribute("aria-hidden", "true"); return j;
  }
  // Watching the game from its feed (DJ). 3.70.1 had an "On ESPN" row with a Watch button under the score bar; 3.72.1 (DJ, with a screenshot): the
  // channel sits under the quarter inside the score bar with a small play arrow, and tapping it opens the app (watchLink, as on the cards).
  // The first channel Slate can open; a channel it can't open shows as plain text. Live games only.
  function fdWatch(g, over) {
    if (over) return null; var tv = (g.tv || []).filter(Boolean); if (!tv.length) return null;
    var n = oneTv(tv, function (x) { return !!watchOptions(x).length; }), lbl = NET_SHORT[n || oneTv(tv)] || n || oneTv(tv);
    var a = n ? watchLink(n, "fd-mw", "\u25B6 " + lbl, g) : null; if (a) a.addEventListener("click", function (e) { e.stopPropagation(); });
    return a || el("span", "fd-mw fd-mw-x", lbl);
  }
  // halftime (3.70.0, DJ): a red dot and "HT", on the score bar and on the game's box in the switcher. ESPN says "End of 2nd Quarter" for a moment
  // before "Halftime" (and "End of 1st Half" in men's college basketball); all of those read HT.
  function fdIsHT(det, lg) { det = String(det || ""); return /half ?time/i.test(det) || /^end of (the )?1st half/i.test(det) || (!hpHalves(lg) && /^end of (the )?2nd/i.test(det)); }
  function fdHT(tag) { var b = el(tag, "fd-ht"); b.appendChild(el("span", "fd-htd")); b.appendChild(document.createTextNode("HT")); b.setAttribute("aria-label", "Halftime"); return b; }
  // 3.162.0 (DJ: "I want box score to be a button, rather than show beneath the live feed" ... "Box score should replace leaders"): the Box score
  // button on the "Last play" line, for every sport. It took the Leaders button's place (fdLeaders above is no longer drawn) and opens the box
  // score right under the line; the box score no longer sits under the plays. Open or closed is remembered on this phone, for every sport.
  function fdBoxOpen() { if (fdWide()) return true; /* unfolded sideways: always open beside the plays (DJ, Dec 9) */ try { return localStorage.getItem("slate-feed-box") === "1"; } catch (e) { return false; } }
  // 3.169.0 (DJ: "Football should have a 'drive result' during live game so I can see the result of all past team drives quickly"): a Drives
  // button on the bar. Open, it lists every drive, newest first, one line each: the team, when and where it started, ESPN's "7 plays, 53 yards, 3:45"
  // and the result (Touchdown, Field Goal, Punt, Fumble...). The drive still going leads the list. Opening it closes the box score, and the other way round.
  function fdDrvOpen() { try { return localStorage.getItem("slate-feed-drives") === "1"; } catch (e) { return false; } }
  function fdDrvHook(list, g, drives, sideOf, curId) {
    if (!drives || !drives.length) return;
    var fb = list.querySelector(".fd-bar"); if (!fb) { fb = el("div", "fd-bar"); fb.appendChild(el("p", "fd-ago", "")); list.insertBefore(fb, list.firstChild); }
    var on = fdDrvOpen(), db = el("button", "fd-scf fd-drb" + (on ? " on" : ""), "Drives"); db.type = "button"; db.setAttribute("aria-expanded", on ? "true" : "false");
    db.addEventListener("click", function () { try { localStorage.setItem("slate-feed-drives", on ? "0" : "1"); if (!on) localStorage.setItem("slate-feed-box", "0"); } catch (e) {} fdKeepY(renderFeed); });
    fb.insertBefore(db, fb.querySelector(".fd-dlw"));
    if (!on) return;
    var w = el("div", "fd-field fd-drv"); w.setAttribute("data-id", "drives"); w.style.cssText = "padding:10px 12px;margin-bottom:8px";
    var h = el("h3", "fd-boxh", "Drives"); h.style.margin = "0 0 4px"; w.appendChild(h);
    for (var i = drives.length - 1; i >= 0; i--) {
      var d = drives[i], sd = sideOf[String((d.team || {}).id || "")] || "", res = d.displayResult || "", cur = !res && curId && d.id === curId, st = d.start || {}, q = Number((st.period || {}).number) || 0;
      if (!res && !cur) continue;
      var r = el("div", "fd-drive"); r.style.cssText = "margin:0;padding:7px 0;" + (w.children.length > 1 ? "border-top:1px solid var(--line, rgba(127,127,127,.18))" : "");
      if (sd) r.appendChild(badgeFor(abbr(g, sd), g[sd], g[sd + "Color"], g[sd + "Alt"]));
      var t = el("span", "fd-dt"), when = (q ? (q > 4 ? "OT" : "Q" + q) + " " : "") + ((st.clock || {}).displayValue || "");
      t.appendChild(el("b", null, (sd ? abbr(g, sd) : "Drive") + (when.trim() ? " · " + when.trim() : "") + (st.text ? " · from " + st.text : "")));
      if (d.description) t.appendChild(el("span", null, d.description)); r.appendChild(t);
      r.appendChild(el("em", "fd-res" + (cur ? "" : d.isScore ? " sc" : /fumble|interception|downs|safety/i.test(res) ? " to" : ""), cur ? "Going now" : res));
      w.appendChild(r);
    }
    if (w.children.length < 2) w.appendChild(el("p", "pv-none", "No drives yet."));
    var aft = list.querySelector(".fd-dlrow") || fb; list.insertBefore(w, aft.nextSibling);
  }
  // 3.232.5 (DJ, Dec 11: "When I hit box score ... I want to see basically the whole box score without having to scroll very far"): while the
  // box score is open (not the unfolded sideways split, where it sits beside the plays), #view-feed gets fd-bxon and 121-feed-box-compact.css
  // slims the score bar, hides the win-probability/field cards and tightens the team switch, totals and player rows.
  function fdBxMode(on) {  /* 3.232.6: the class now only tightens the box itself, nothing above it */ var vf = document.getElementById("view-feed"); if (vf) vf.classList.toggle("fd-bxon", !!on); }
  function fdLdHook(list, g, sum) {
    fdBxMode(false);
    var bx = null; try { bx = feedBox(g, sum); } catch (e) { bx = null; } if (!bx) return;
    var fb = list.querySelector(".fd-bar"); if (!fb) { fb = el("div", "fd-bar"); fb.appendChild(el("p", "fd-ago", "")); list.insertBefore(fb, list.firstChild); }
    var on = fdBoxOpen(), lb = el("button", "fd-scf fd-ldb fd-bxb" + (on ? " on" : ""), BX_SPORT[g.league] === "soccer" ? "Lineup" : "Box score");  /* DJ, Dec 2: in soccer it opens the lineups, so it says so */ lb.type = "button"; lb.setAttribute("aria-expanded", on ? "true" : "false");
    lb.addEventListener("click", function () { try { localStorage.setItem("slate-feed-box", on ? "0" : "1"); if (!on) localStorage.setItem("slate-feed-drives", "0"); } catch (e) {} fdKeepY(renderFeed); });
    fb.insertBefore(lb, fb.querySelector(".fd-dlw"));
    if (on) { fdBxMode(!fdWide()); var aft = list.querySelector(".fd-dlrow") || fb, nx = aft.nextSibling; while (nx && nx.classList && nx.classList.contains("sc-stats")) nx = nx.nextSibling; list.insertBefore(bx, nx); }
  }
  // 3.162.0 (DJ: "highlighting specific players or stats to catch the users eye"): in the feed's box score, each column's best number on the
  // team is lit in the accent, and the player with the most of them gets a tinted row and a word on why ("Double-double", "Team high: 24 PTS").
  // Only numbers already in the box score are compared; columns where more isn't better (minutes, fouls, turnovers, plus-minus, rates) are left alone.
  var FD_BX_SKIP = /^(MIN|TO|PF|F|\+\/-|PIM|#P|PC|P|PC-ST|ERA|AVG|OBP|SLG|OPS|FC|YC|RC|OF|LOB|BB|K|ER|R|H|HR|INT|SACKS|SCK|LOST|FUM|GA|TOI|PN|GV|FL|OG|QBR|RTG|LONG|LNG|AB|GP|GS)$/i;
  function fdBoxShine(root, sport) {
    Array.prototype.forEach.call(root.querySelectorAll(".bxp-list"), function (grp) {
      var rows = Array.prototype.slice.call(grp.querySelectorAll(".bxp")); if (rows.length < 2) return;
      var gname = grp.getAttribute("data-grp") || "", pit = /pitch/i.test(gname), defn = /defen|goal/i.test(gname);
      var val = function (c) { var b = c.querySelector("b"), t = b && b.firstChild ? String(b.firstChild.nodeValue || "") : ""; var m = /^(-?\d+(?:\.\d+)?)(?:[-\/]\d+)?$/.exec(t.trim()); return m ? parseFloat(m[1]) : null; };
      var lab = function (c) { var i = c.querySelector("i"); return i ? i.textContent.trim() : ""; };
      var best = {}, hits = rows.map(function () { return []; });
      rows.forEach(function (r) { Array.prototype.forEach.call(r.querySelectorAll(".bxp-c"), function (c) { var L = lab(c), v = val(c); if (!L || v == null || v <= 0) return;
        var skip = FD_BX_SKIP.test(L) && !((pit && /^(K|IP)$/i.test(L)) || (!pit && sport === "baseball" && /^(H|HR|R)$/i.test(L)) || (defn && /^(INT|SACKS|SCK)$/i.test(L))); if (skip) return;
        if (!best[L] || v > best[L].v) best[L] = { v: v, n: 1 }; else if (v === best[L].v) best[L].n++; }); });
      rows.forEach(function (r, ri) { Array.prototype.forEach.call(r.querySelectorAll(".bxp-c"), function (c) { var L = lab(c), v = val(c), B = best[L]; if (B && v === B.v && B.n <= 2 && v >= (/^(PTS|YDS)$/i.test(L) ? 2 : 1)) { c.classList.add("bx-hi"); hits[ri].push({ L: L, v: v, t: c.querySelector("b").firstChild.nodeValue }); } }); });
      var top = -1; hits.forEach(function (h, i) { if (h.length >= 2 && (top < 0 || h.length > hits[top].length)) top = i; });
      var chip = function (r, txt) { var nm = r.querySelector(".bxp-nm"); if (nm) { var e = el("span", "bx-chip", txt); var st = nm.querySelector(".bxp-star"); nm.insertBefore(e, st || null); } };
      if (sport === "bball") rows.forEach(function (r, ri) { var n10 = 0; Array.prototype.forEach.call(r.querySelectorAll(".bxp-c"), function (c) { if (/^(PTS|REB|AST|STL|BLK)$/i.test(lab(c)) && val(c) >= 10) n10++; });
        if (n10 >= 2) { r.classList.add("bx-star"); chip(r, n10 >= 3 ? "Triple-double" : "Double-double"); if (ri === top) top = -1; } });
      if (top >= 0) { var h0 = hits[top].filter(function (x) { return /^(PTS|YDS|G|H|K|SV|TD|REC|SOG|SH|ST)$/i.test(x.L); })[0] || hits[top][0]; rows[top].classList.add("bx-star"); chip(rows[top], "Team high: " + h0.t.trim() + " " + h0.L); }
    });
  }
  // the live games in the switcher's order: your slate's first, then by start time
  function fdIn(x, sc) { return feedLive(x) && (sc === "all" || (sc === "slate" ? inLineup(x.id) : x.league === sc)); }
  // Focus view hides the league tabs, so a league left on there (from All games, or a tab tapped before) quietly kept the swipe to that league. In Focus
  // view the swipe goes through every live game on your slate (DJ, Dec 31). With fewer than two of those, the league's live games join in. This never
  // depends on the game on screen, so the order is the same both ways. "My games" still wins: those are games you picked yourself.
  function fdScopes() {
    var sc = FD.scope || "slate"; if (sc === "slate" || !document.documentElement.classList.contains("fd-cmp")) return [sc];
    return games().filter(function (x) { return fdIn(x, "slate"); }).length > 1 ? ["slate"] : ["slate", sc];
  }
  // the next game that way; past the last one comes the first again, so a swipe never hits a wall (DJ, Dec 31: "gets stuck")
  function fdNext(list, i, step) { return list[(i + step + list.length) % list.length]; }
  function fdList(g) {
    if (fd3On()) return fd3List(g);  // "My games" (154-feed-three.js): only the games you picked
    // The switcher and the swipe go between the live games (football and basketball) in the chosen filter, plus the game on screen and the one
    // you opened the page from. History: your teams' games (3.66.9), then the slate's (3.68.4, DJ), then filters for any league (3.70.0, DJ).
    var from = FD.from || "", scs = fdScopes();  /* 3.81.3: after a filter is picked nothing is pinned first. Before, the game on screen jumped to the front after every swipe, so a swipe right never had a game to go back to */
    var ids = {}, list = games().filter(function (x) { if (ids[x.id] || !(scs.some(function (sc) { return fdIn(x, sc); }) || x.id === g.id || x.id === from)) return false; ids[x.id] = 1; return true; });
    if (g.rg && !ids[g.id]) list.push(g);   // a past game isn't in the day's games
    list.sort(function (a, b) { return ((b.id === from) - (a.id === from)) || byStart(a, b); });
    return list;
  }
  // the filters above the switcher (3.70.0): My slate, All live, then each league with a live game that has a feed. Picking one whose games
  // don't include the game on screen opens its first game.
  function fdFilters(g) {
    var mine = fd3On(), sc = FD.scope || "slate", lgs = {}, opts = [["slate", "My slate"]]; if (sc === "all") sc = FD.scope = "slate";  /* DJ, Nov 17: no "All" tab */
    games().forEach(function (x) { if (feedLive(x)) lgs[x.league] = 1; });
    if (LEAGUES[sc]) lgs[sc] = 1;
    Object.keys(LEAGUES).forEach(function (k) { if (lgs[k]) opts.push([k, LEAGUES[k].tag || LEAGUES[k].name]); });
    var w = el("div", "fd-strip fd-filt"); w.setAttribute("role", "group"); w.setAttribute("aria-label", "Which live games to show");
    var mt = fd3Tab(mine); if (mt) w.appendChild(mt);
    opts.forEach(function (o) {
      var n = games().filter(function (x) { return fdIn(x, o[0]); }).length, b = el("button", "cf-tab" + (n ? "" : " cf-empty"), o[1]); b.type = "button"; b.setAttribute("aria-pressed", !mine && sc === o[0] ? "true" : "false");
      b.addEventListener("click", function () { if (!fd3On() && FD.scope === o[0]) return; fd3Set(false); FD.scope = o[0]; FD.from = null;
        var l = games().filter(function (x) { return fdIn(x, o[0]); }).sort(byStart);
        if (l.length && !l.some(function (x) { return x.id === g.id; })) openFeed(l[0]); else fdKeepY(renderFeed); });
      w.appendChild(b); });
    var old = document.querySelector("#feed-body .fd-filt"), x0 = old ? old.scrollLeft : 0; if (x0) requestAnimationFrame(function () { w.scrollLeft = x0; });
    return w;
  }
  // a sideways swipe on the page moves to the next (left) or previous (right) game in the switcher; false when there's none that way
  function fdSwipe(step) {
    var g = feedGame(); if (!g) return false;
    var list = fdList(g), i = -1; list.forEach(function (x, j) { if (x.id === g.id) i = j; });
    var n = i < 0 || list.length < 2 ? null : fdNext(list, i, step); if (!n) return true;  /* 3.81.3 (DJ): no swipe-back from the live feed. Saying "handled" here keeps the swipe code from going Back when there is only one game; the page just springs back. Back is the Back button. */
    fdHoldBar(function () { openFeed(n, true); }); fdSlideIn(step > 0 ? "l" : "r"); return true;
  }
  function fdAlone() { var g = feedGame(); return !g || fdList(g).length < 2; }  // no other game to swipe to
  // What slides with the finger: the plays. Whatever is pinned (the score bar, and Focus view's field) stays still and only changes its contents (DJ, Dec 31,
  // third report: "still not smooth and glitching the score header"). Moving a pinned bar sideways while the page also jumped to its top is what flashed.
  function fdPinned(c) { return /sticky/.test(getComputedStyle(c).position); }
  function fdKids() { var b = $("feed-body"); return b ? Array.prototype.filter.call(b.children, function (c) { return !c.classList.contains("fd-strip") && !fdPinned(c); }) : []; }
  function fdBarEl() { return document.querySelector("#feed-body > .fd-top, #feed-body > .fd-bug"); }
  // Change game with the score bar at the same spot on the screen. Pinned, it stays pinned with the new game's newest plays right under it; the page
  // used to go to its very top, which dropped the bar down below the game chips.
  function fdHoldBar(fn) {
    var b = $("feed-body"), sc = isDuo ? $("pane-r") : null, old = fdBarEl(), at = old ? old.getBoundingClientRect().top : 0;
    var y = function () { return sc ? sc.scrollTop : window.scrollY || 0; }, vh = sc ? sc.clientHeight : window.innerHeight;
    b.style.minHeight = (y() + vh) + "px";  // the page is never shorter than where you are, or the phone scrolls it by itself
    fn(); var bar = fdBarEl(), to = 0;
    if (old && bar) { bar.style.position = "static"; to = Math.max(0, Math.round(bar.getBoundingClientRect().top + y() - at)); bar.style.position = ""; }
    if (Math.abs(y() - to) > 1) { if (sc) sc.scrollTop = to; else window.scrollTo(0, to); }
    b.style.minHeight = (to + vh) + "px";
  }
  function fdSlideIn(dir) { if (REDUCED) return; FD.scrollAt = Date.now();  /* the first update waits for the slide to finish (like after a scroll); it used to redraw the page halfway in, and the banner jumped */ fdKids().forEach(function (c) { c.classList.remove("fd-in-l", "fd-in-r"); void c.offsetWidth; c.classList.add(dir === "l" ? "fd-in-l" : "fd-in-r"); });
    Array.prototype.forEach.call($("feed-body").children, function (c) { if (fdPinned(c)) c.classList.add("fd-swap"); }); }
  // the score on this page moves only when the scoring play itself is in the play-by-play (3.35.3): ESPN's header (and the
  // scoreboard) can update first. If the play still hasn't come through after 90 seconds, the header's score shows anyway.
  // 4.25.3 (DJ): the score on every play, made right before anything is drawn from it (the same rules as evenScores in worker/read-past.js).
  // ESPN sometimes files a play with a later score or an old one on it: a 2-yard run at Miami-Utah carried the touchdown that came four plays later.
  // A score never goes down, so the longest run of plays that agree is kept and the odd ones take the score before them. On the newest plays, more than a
  // conversion's points with no scoring play beside them wait until three plays agree. In a shootout ESPN's plays count the shootout, not the game:
  // they keep the game's score, and the count goes to pl.so ({ a, h }), counted from the goals. Done once per update (sum.trueN)
  function fdTrue(sum) {
    if (!sum) return sum; var dr = sum.drives || {}, ds = (dr.previous || []).concat(dr.current ? [dr.current] : []), foot = ds.length > 0, seen = {}, P = [], head = ((sum.header || {}).competitions || [])[0] || {};
    (foot ? [].concat.apply([], ds.map(function (d) { return d.plays || []; })) : sum.plays || []).forEach(function (p) { var id = p && (p.id || p.sequenceNumber); if (!id || p.awayScore == null || p.homeScore == null) return; if (seen[id]) { seen[id].push(p); return; } seen[id] = [p]; P.push(p); });
    if (!P.length || sum.trueN === P.length) return sum; sum.trueN = P.length;
    if (foot) { try { fdYards(ds); } catch (e) {} }  // one answer for a play's yards (144)
    if (foot && !sum.held && !sum.allPlays) { try { fdCredit(sum, ds, (((head.status || {}).type) || {}).state !== "post"); } catch (e) {} }  // the right name when ESPN's box score has corrected its play text (144)
    var per = function (p) { return Number((p.period || {}).number) || 0; }, reg = Number(((sum.header || {}).season || {}).type) !== 3, hockey = !foot && P.some(function (p) { return /^(period start|face ?off)/i.test((p.type || {}).text || ""); });
    if (hockey && reg) { var so = P.filter(function (p) { return per(p) > 4; }), gm = P.filter(function (p) { return per(p) <= 4; }), end = gm[gm.length - 1], c = { away: 0, home: 0 };
      if (so.length && end) { so.forEach(function (p) { var t = String((p.team || {}).id || ""), k = (head.competitors || []).filter(function (x) { return String((x.team || {}).id || "") === t; })[0]; if (k && /^goal$/i.test((p.type || {}).text || "")) c[k.homeAway]++; p.so = { a: c.away, h: c.home }; p.awayScore = end.awayScore; p.homeScore = end.homeScore; }); P = gm; } }
    var was = P.map(function (p) { return [p.awayScore, p.homeScore]; });
    ["awayScore", "homeScore"].forEach(function (k) {
      var v = P.map(function (p) { return Number(p[k]) || 0; }); if (!v.some(function (n, i) { return i && n < v[i - 1]; })) return;
      var len = [], from = [], e = 0, i, j, b, ok = {}, last = 0; for (i = 0; i < v.length; i++) { b = -1; for (j = i - 1; j >= 0; j--) if (v[j] <= v[i] && (b < 0 || len[j] > len[b])) b = j; from[i] = b; len[i] = b < 0 ? 1 : len[b] + 1; if (len[i] >= len[e]) e = i; }
      for (i = e; i >= 0; i = from[i]) ok[i] = 1; P.forEach(function (p, n) { if (ok[n]) last = v[n]; else p[k] = last; });
    });
    // a timeout can also be listed just ahead of the touchdown it followed: a non-scoring play that jumps waits for the scoring play right after it
    if (foot) for (var k = 1; k < P.length; k++) { var x = P[k], w = P[k - 1], tot = function (p) { return Number(p.awayScore) + Number(p.homeScore); }, up = Number(x.awayScore) > Number(w.awayScore) ? "awayScore" : "homeScore";
      if (tot(x) - tot(w) < 3 || x.scoringPlay || P.slice(Math.max(1, k - 3), k).some(function (y) { return y.scoringPlay && tot(y) === tot(P[P.indexOf(y) - 1]); })) continue;
      if (k >= P.length - 3 || P.slice(k + 1, k + 5).some(function (y) { return y.scoringPlay && Number(y[up]) > Number(w[up]) && tot(y) - tot(w) < 9; })) { x.awayScore = w.awayScore; x.homeScore = w.homeScore; } }
    // 4.45.1 (DJ): right after a touchdown ESPN can call the extra point good, then missed, and leave both in the text: the one that fits the points stays
    if (foot) P.forEach(function (p, i) { var t = String(p.text || ""); if (!p.scoringPlay || !/, for a TD\b/.test(t)) return; var pts = Number(p.awayScore) + Number(p.homeScore) - (i ? Number(P[i - 1].awayScore) + Number(P[i - 1].homeScore) : 0), rx = /\s*\([^()]*\b(?:kick|PAT|conversion)\b[^()]*\)/gi, all = t.match(rx) || [];
      if (all.length > 1) { var fit = all.filter(function (x) { return /miss|fail|block|no good/i.test(x) === (pts <= 6); }).pop(); t = t.replace(rx, "") + (fit || ""); }
      t = t.replace(/\b([A-Z][a-z]{0,2})\. (?=[A-Z])/g, "$1."); seen[p.id || p.sequenceNumber].forEach(function (q) { q.text = t; }); });   // "N. Bennett" -> "N.Bennett", the way every other play writes a name
    P.forEach(function (p, i) { if (was[i][0] !== p.awayScore || was[i][1] !== p.homeScore) seen[p.id || p.sequenceNumber].forEach(function (q) { q.awayScore = p.awayScore; q.homeScore = p.homeScore; }); });
    return sum;
  }
  function fdSumScore(id, sum) {
    if (!sum) return null; fdTrue(sum); var comp = ((sum.header || {}).competitions || [])[0] || {}, hd = {};
    (comp.competitors || []).forEach(function (k) { hd[k.homeAway === "home" ? "h" : "a"] = Number(k.score); });
    if (hd.a == null || isNaN(hd.a) || hd.h == null || isNaN(hd.h)) return null;
    var dr = sum.drives || {}, ds = (dr.previous || []).concat(dr.current ? [dr.current] : []), p = null;
    if (!ds.length && sum.plays) ds = [{ plays: sum.plays }];  // basketball: one flat list of plays
    ds.forEach(function (d) { (d.plays || []).forEach(function (pl) { if (pl.awayScore != null && pl.homeScore != null) p = { a: Number(pl.awayScore), h: Number(pl.homeScore), so: pl.so }; }); });
    FD.hold = FD.hold || {};
    if (p && p.so && ((comp.status || {}).type || {}).state === "in") { delete FD.hold[id]; return p; }  // a shootout: the game's score stands until it's over
    if (!p || p.so || (p.a === hd.a && p.h === hd.h)) { delete FD.hold[id]; return hd; }
    var key = hd.a + "-" + hd.h, H = FD.hold[id]; if (!H || H.k !== key) H = FD.hold[id] = { k: key, at: Date.now() };
    if (Date.now() - H.at > 90000) return hd;
    if (!FD.ht) FD.ht = setTimeout(function () { FD.ht = null; if (state.view === "feed") renderFeed(true); }, 91000 - (Date.now() - H.at));  // let the header's score through on time
    return p;
  }
  function fdStrip(g) {
    var ids = {}, list = fdList(g);
    if (!list.length) return null;  // shown even for one game (3.36.7): the page keeps the same shape, and the score box stays clear of the folded Duo's clock
    var w = el("div", "fd-strip"); w.setAttribute("role", "tablist"); w.setAttribute("aria-label", "Live games");
    list.forEach(function (x) { if (ids[x.id]) return; ids[x.id] = 1;
      var on = x.id === g.id, b = el("button", "fd-chip" + (on ? " on" : "")); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", on ? "true" : "false");
      var v = scoreRaw(x.id) || {}, c1 = bx.live[x.id], fs = c1 && c1.sum && Date.now() - (c1.sumAt || 0) < 120000 ? fdSumScore(x.id, c1.sum) : null;
      if (fs) v = { a: fs.a, h: fs.h, detail: v.detail };  // the same held score as the page below
      if (fdDelay(x.id)) { var dsum = on && FD.id === x.id ? FD.sum : (FD.last || {})[x.id], dfs = dsum ? fdSumScore(x.id, dsum) : null, dst = dsum ? ((((dsum.header || {}).competitions || [])[0] || {}).status || {}).type || {} : {};
        v = dfs ? { a: dfs.a, h: dfs.h, detail: dst.shortDetail || dst.detail || "Live" } : v.hold ? { detail: "Live" } : v; }  // 3.69.0: no score ahead of the delay
      var show = boxShown(x) && v.a != null && !isNaN(v.a);
      sideOrder(x).forEach(function (sd) { var r = el("span", "fd-cr"); if (fdRk(x, sd)) r.appendChild(el("em", "fd-rk", String(fdRk(x, sd)))); r.appendChild(el("b", null, abbr(x, sd))); if (show) r.appendChild(el("span", null, String(sd === "away" ? v.a : v.h))); b.appendChild(r); });  // soccer: home first (3.130.5)
      var qd = String(v.detail || "").replace(/^(\d{1,2}:\d{2}(?:\.\d)?)\s*-\s*(.+)$/, "$2 $1");  /* 3.77.4 (DJ): the quarter reads first, "4th 8:39", same as the score bar */
      b.appendChild(fdIsHT(v.detail, x.league) ? fdHT("i") : el("i", null, qd || "Live"));
      var xo = sideOrder(x); b.setAttribute("aria-label", x[xo[0]] + sep(x) + x[xo[1]] + (show ? ", " + (xo[0] === "home" ? v.h + " to " + v.a : v.a + " to " + v.h) : "") + ", " + (v.detail || "live"));
      if (!on) b.addEventListener("click", function () { openFeed(x); });
      w.appendChild(b); });
    // the switcher keeps its place between updates. When the chosen game changes (a tap, a swipe, the first look), the row moves so the
    // chosen game is whole and the game before it shows whole on its left (DJ, Nov 17: the highlighted box was cut off at the left edge
    // and the game you just left was gone). When both don't fit, the chosen game sits at the right so most of the one before it shows.
    var old = document.querySelector("#feed-body .fd-strip:not(.fd-filt)"), x0 = old ? old.scrollLeft : null, moved = FD.stripOn !== g.id || Date.now() - (FD.stripAt || 0) < 700 /* a redraw in the middle of the slide finishes it */; if (FD.stripOn !== g.id) FD.stripAt = Date.now(); FD.stripOn = g.id;
    requestAnimationFrame(function () { if (x0 != null) w.scrollLeft = x0; var c = w.querySelector(".fd-chip.on"); if (!c || w.scrollWidth <= w.clientWidth) return;
      var pad = parseFloat(getComputedStyle(w).paddingLeft) || 16, padR = parseFloat(getComputedStyle(w).paddingRight) || 16, pv = c.previousElementSibling;
      var cx = c.offsetLeft - w.offsetLeft;  /* from the row's own left edge, so the first game lines up with the page on the upright unfolded Duo too (4.25.2) */
      var l = cx - pad, r = cx + c.offsetWidth + padR - w.clientWidth, to = null;
      if (moved || x0 == null) { to = pv && c.offsetLeft + c.offsetWidth - pv.offsetLeft + pad + padR <= w.clientWidth ? pv.offsetLeft - w.offsetLeft - pad : pv ? r + (padR > 20 ? 0 : 44) /* both don't fit: the chosen game sits at the right (leaving a peek of the next one where no island covers that corner), so as much as possible of the game before it shows */ : l; to = Math.max(r, Math.min(l, to)); }
      else if (w.scrollLeft > l || w.scrollLeft < r) to = w.scrollLeft > l ? l : r;
      if (to == null) return; to = Math.max(0, to);
      if (x0 == null) w.scrollLeft = to; else w.scrollTo({ left: to, behavior: REDUCED ? "auto" : "smooth" }); });
    return w;
  }
  // the score banner while a game's plays are still loading (a quick second swipe): teams, score and clock from the scoreboard, in the same
  // spot, so the banner never drops out between two games. Same rules as the chips above: no score ahead of the delay or when scores are hidden.
  function fdWaitBug(g) {
    var bug = el("div", "fd-bug"), v = scoreRaw(g.id) || {}, show = !fdDelay(g.id) && boxShown(g) && v.a != null && !isNaN(v.a), o = sideOrder(g);
    o.forEach(function (sd, i) {
      var tm = el("div", "fd-tm fd-tm-" + (i ? "home" : "away")); tm.appendChild(badgeFor(abbr(g, sd), g[sd], g[sd + "Color"], g[sd + "Alt"]));
      var sc = el("b", "fd-sc", show ? String(sd === "away" ? v.a : v.h) : "\u2013");
      if (i) { bug.appendChild(sc); bug.appendChild(tm); return; }
      bug.appendChild(tm); bug.appendChild(sc);
      var mid = el("div", "fd-mid"), ck = el("span", "fd-ck"), m = /^(\d{1,2}:\d{2}(?:\.\d)?)\s*-\s*(.+)$/.exec(String(v.detail || ""));
      if (show && fdIsHT(v.detail, g.league)) mid.appendChild(fdHT("b")); else { if (show && m) ck.appendChild(el("i", null, m[2])); ck.appendChild(el("b", null, show ? (m ? m[1] : String(v.detail || "")) : "")); mid.appendChild(ck); }
      bug.appendChild(mid); });
    return bug;
  }
  // play tags (3.35.0), all from ESPN's play data: the most important first, three at most so a row stays readable
  // Slate's own wording for a football play (DJ, Nov 28: ESPN's sentence first so the play is never held up, then "edited and made slate
  // specific", clear, informative and fun). Built only from what ESPN's sentence says: who, where, how far, who made the stop. Nothing is
  // guessed, so a sentence this can't read fully (a flag, a fumble, an older format) returns "" and the card keeps ESPN's cleaned-up line.
  // College games send "#13 A.Simmons pass complete short left to #0 N.Montgomery caught at OKLA09, for 13 yards to the OKLA00 TOUCHDOWN".
  function fdSpotMap(allPlays) {
    var votes = {}, map = {};
    allPlays.forEach(function (pl) { if (pl.isTurnover) return; var E = pl.end || {}, pm = /^([A-Z&]{1,6}) (\d{1,2})$/.exec(String(E.possessionText || "")), all = String(pl.text || "").match(/to the [A-Za-z&]{1,8} ?\d{1,2}\b/g);
      if (!pm || !all || /PENALTY|return/i.test(String(pl.text || ""))) return; var tm = /to the ([A-Za-z&]{1,8}) ?(\d{1,2})$/.exec(all[all.length - 1]);
      if (tm && Number(tm[2]) === Number(pm[2]) && Number(pm[2]) !== 50) { var k = tm[1].toUpperCase(); votes[k] = votes[k] || {}; votes[k][pm[1]] = (votes[k][pm[1]] || 0) + 1; } });
    Object.keys(votes).forEach(function (k) { var best = "", n = 0; Object.keys(votes[k]).forEach(function (a) { if (votes[k][a] > n) { n = votes[k][a]; best = a; } }); map[k] = best; });
    return map;
  }
  function fdWordsPick(pid, list) { var h = 0; String(pid).split("").forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return list[h % list.length]; }
  // The NFL's play sentences ("(Shotgun) J.Goff pass short right to A.St. Brown to DET 45 for 8 yards (T.Diggs).") in Slate's words (DJ, Nov 30:
  // "nfl plays should get same treatment"). Same rules as the college version: only what the sentence says, and "" for anything not read in full.
  function fdWordsNfl(pl) {
    var pid = String(pl.id || pl.sequenceNumber || ""), t = fdClean(pl.text).replace(/\s+/g, " ").replace(/\bWAS (?=\d)/g, "WSH ").replace(/\bSt\. (?=[A-Z])/g, "St\u0001");
    if (!t || /PENALTY|Penalty on|FUMBLES|MUFFS|Lateral|BLOCKED|TWO-POINT|REVERSED|Aborted|didn't try|onside|kneels|spiked|safety/i.test(t)) return "";
    t = t.replace(/,? (?:Center|Holder)-[A-Z][a-z]{0,2}\.[A-Za-z'\-]+/g, "").replace(/\s*The (?:touchback|ball spot) was assisted by replay\.?/gi, "").replace(/\s*[A-Z]{2,4}-[A-Z][a-z]{0,2}\.[^.]*? was injured during the play\.?/g, "").trim();
    var N = "[A-Z][a-z]{0,2}\\.((?:St\u0001)?[A-Z][A-Za-z'\\-]*(?: [A-Z][a-z]+)?)", SP = "((?:[A-Z]{2,4} )?-?\\d{1,2})", HOW = "(to|pushed out of bounds at|ran out of bounds at|pushed ob at|ran ob at)", GAIN = "(-?\\d+) yards?|no gain";
    var nm = function (x) { return String(x || "").replace(/\u0001/g, ". ").trim(); };
    var spot = function (s) { s = String(s || "").trim(); return /^50$/.test(s) ? "midfield" : s; };
    var toThe = function (s) { s = spot(s); return s === "midfield" ? " to midfield" : " to the " + s; };
    var atThe = function (s) { s = spot(s); return s === "midfield" ? " at midfield" : " at the " + s; };
    var yd = function (n) { n = Math.abs(Number(n)); return n + (n === 1 ? " yard" : " yards"); };
    var pick = function (list) { return fdWordsPick(pid, list); }, art = function (n) { return /^(8|11|18|8\d)$/.test(String(n)) ? "an" : "a"; };
    var inEz = function (s) { return /-\d|(^| )0$/.test(String(s || "")); };
    var S = pl.start || {}, E = pl.end || {}, td = /TOUCHDOWN/.test(t);
    var first = !td && !pl.isTurnover && Number(S.down) > 0 && Number(E.down) === 1 && String((E.team || {}).id || "") === String((S.team || {}).id || "x");
    var people = function (x) { var out = []; String(x || "").replace(new RegExp(N, "g"), function (_, n) { out.push(nm(n)); return _; }); return out; };
    var stop = function (tk) { if (!tk.length) return ""; return tk.length === 1 ? " " + tk[0] + pick([" makes the tackle.", " makes the stop.", " brings him down."]) : " " + tk[0] + " and " + tk[1] + pick([" make the stop.", " bring him down.", " combine on the tackle."]); };
    var tail = function (how, tk) { return (how && how !== "to" ? (/^pushed/.test(how) && tk.length ? " " + tk[0] + " pushes him out of bounds." : " Out of bounds.") : stop(tk)) + (first ? pick([" First down.", " Moves the chains.", " Fresh set of downs."]) : ""); };
    var pat = function () { var k = new RegExp(N + " extra point is (GOOD|No Good|Blocked)", "i").exec(t); if (k) return /^good$/i.test(k[2]) ? " " + nm(k[1]) + " adds the extra point." : " " + nm(k[1]) + "'s extra point is " + (/block/i.test(k[2]) ? "blocked." : "no good.");
      return fdPatEspn(pl); };
    var side = function (depth, dir) { return depth === "deep" ? (dir === "middle" ? "deep over the middle" : "deep down the " + dir + " side") : (dir === "middle" ? "over the short middle" : "short to the " + dir); };
    var m;
    // a completed pass, or a touchdown pass
    if ((m = new RegExp("^" + N + " pass (short|deep) (left|right|middle) to " + N + " for (\\d+) yards?, TOUCHDOWN").exec(t)))
      return nm(m[1]) + " " + pick(["finds", "hits", "connects with", "throws to"]) + " " + nm(m[4]) + " " + side(m[2], m[3]) + " for " + art(m[5]) + " " + m[5] + "-yard touchdown." + pat();
    if ((m = new RegExp("^" + N + " pass (short|deep) (left|right|middle) to " + N + " " + HOW + " " + SP + " for (?:" + GAIN + ")(?: \\(([^)]*)\\))?(?: \\[[^\\]]*\\])?\\.?$").exec(t))) {
      var head = nm(m[1]) + " " + pick(["finds", "hits", "connects with", "throws to"]) + " " + nm(m[4]) + " " + side(m[2], m[3]), y = m[7] == null ? 0 : Number(m[7]), tk = people(m[8]);
      return head + (y > 0 ? " for " + yd(y) + toThe(m[6]) + "." : y < 0 ? ", but it loses " + yd(y) + toThe(m[6]).replace(/^ to/, ", back to") + "." : " for no gain" + atThe(m[6]) + ".") + tail(m[5], tk);
    }
    if ((m = new RegExp("^" + N + " pass incomplete (short|deep) (left|right|middle)(?: to " + N + ")?(?: \\(([^)]*)\\))?(?: \\[([^\\]]*)\\])?\\.?$").exec(t))) {
      var bu = people(m[5]), hu = people(m[6]);
      return nm(m[1]) + "'s " + (m[2] === "deep" ? "deep ball" : "short throw") + (!m[3] ? "" : m[3] === "middle" ? " over the middle" : m[2] === "deep" ? " down the " + m[3] + " side" : " to the " + m[3]) + (m[4] ? " for " + nm(m[4]) : "") + pick([" falls incomplete.", " is incomplete.", " hits the turf."]) + (bu.length ? " " + bu[0] + pick([" breaks it up.", " gets a hand on it."]) : "") + (hu.length ? " " + hu[0] + " hurried the throw." : "");
    }
    // a run: "left end", "right tackle", "left guard", "up the middle", and a quarterback's scramble
    var WAY = "(?:(left|right) (end|tackle|guard)|up the (middle))", way = function (a, b, c) { return c ? "up the middle" : b === "end" ? "around the " + a + " end" : b === "tackle" ? "off " + a + " tackle" : "behind the " + a + " guard"; };
    if ((m = new RegExp("^" + N + "( scrambles)? " + WAY + " for (\\d+) yards?, TOUCHDOWN").exec(t)))
      return nm(m[1]) + (m[2] ? " scrambles " : pick([" runs it in ", " takes it in ", " scores "])) + way(m[3], m[4], m[5]) + (m[2] ? " and scores" : "") + " from " + yd(m[6]) + " out. Touchdown." + pat();
    if ((m = new RegExp("^" + N + "( scrambles)? " + WAY + " " + HOW + " " + SP + " for (?:" + GAIN + ")(?: \\(([^)]*)\\))?(?: \\[[^\\]]*\\])?\\.?$").exec(t))) {
      var rb = nm(m[1]), w = way(m[3], m[4], m[5]), y2 = m[8] == null ? 0 : Number(m[8]), tk2 = people(m[9]);
      if (y2 < 0) return rb + (m[2] ? " scrambles " + w + " and loses " + yd(y2) : pick([" is dropped for a loss of ", " is stopped behind the line, a loss of "]) + Math.abs(y2) + " on a run " + w) + toThe(m[7]).replace(/^ to/, ", back to") + "." + tail(m[6], tk2);
      if (!y2) return rb + (m[2] ? " scrambles " + w + " for no gain." : pick([" is stopped for no gain ", " gets nothing "]) + w + ".") + tail(m[6], tk2);
      return rb + (m[2] ? " scrambles " : y2 >= 15 ? pick([" breaks loose ", " breaks free "]) : pick([" runs ", " carries it ", " takes it "])) + w + " for " + yd(y2) + toThe(m[7]) + "." + tail(m[6], tk2);
    }
    if ((m = new RegExp("^" + N + " sacked (?:ob |out of bounds )?at " + SP + " for (-?\\d+) yards?(?: \\(([^)]*)\\))?(?: \\[[^\\]]*\\])?\\.?$").exec(t))) {
      var q = nm(m[1]), ls = Math.abs(Number(m[3])), tk3 = people(m[4]), at = atThe(m[2]);
      if (!ls) return tk3.length ? tk3[0] + " sacks " + q + at + " for no loss." : "";
      return tk3.length === 1 ? tk3[0] + pick([" sacks ", " gets to ", " brings down "]) + q + " for a loss of " + ls + at + "." : tk3.length ? tk3[0] + " and " + tk3[1] + " share the sack of " + q + ", a loss of " + ls + at + "." : q + " is sacked for a loss of " + ls + at + ".";
    }
    if ((m = new RegExp("^" + N + " pass (short|deep) (left|right|middle)(?: intended for " + N + ")? INTERCEPTED by " + N + "(?: \\[[^\\]]*\\])?(?: \\([^)]*\\))? at " + SP + "\\.\\s*(.*)$").exec(t))) {
      var df = nm(m[5]), s5 = df + pick([" intercepts ", " picks off "]) + nm(m[1]) + (inEz(m[6]) ? " in the end zone" : atThe(m[6])) + (m[4] ? ", on a throw meant for " + nm(m[4]) : ""), rest = m[7];
      var r5 = new RegExp("^" + N + " " + HOW + " " + SP + " for (?:" + GAIN + ")(?: \\(([^)]*)\\))?(?: \\[[^\\]]*\\])?\\.?$").exec(rest), t5 = new RegExp("^" + N + " for (\\d+) yards?, TOUCHDOWN").exec(rest);
      if (t5) return s5 + ". He takes it back " + yd(t5[2]) + " for a touchdown." + pat();
      if (/^Touchback\.?$/i.test(rest)) return s5 + ". Touchback.";
      if (r5) return s5 + "." + (r5[4] != null && Number(r5[4]) > 0 ? " He returns it " + yd(r5[4]) + toThe(r5[3]) + "." : "");
      return rest ? "" : s5 + ".";
    }
    if ((m = new RegExp("^" + N + " punts (\\d+) yards to (?:" + SP + "|(end zone))(, Touchback|, fair catch by " + N + "|, downed by [A-Z]{2,4}(?:-" + N + ")?|, out of bounds)?\\.?\\s*(.*)$").exec(t))) {
      var s6 = nm(m[1]) + " punts " + yd(m[2]) + (m[4] ? " into the end zone" : toThe(m[3])) + ".", ex = m[5] || "", rest6 = m[8];
      if (/Touchback/.test(ex)) s6 += " Touchback."; else if (/fair catch/.test(ex)) s6 += " Fair catch by " + nm(m[6]) + "."; else if (/downed/.test(ex)) s6 += " Downed there" + (m[7] ? " by " + nm(m[7]) : "") + "."; else if (/out of bounds/.test(ex)) s6 += " Out of bounds.";
      if (!rest6) return s6;
      var r6 = new RegExp("^" + N + " " + HOW + " " + SP + " for (?:" + GAIN + ")(?: \\(([^)]*)\\))?(?: \\[[^\\]]*\\])?\\.?$").exec(rest6), t6 = new RegExp("^" + N + " for (\\d+) yards?, TOUCHDOWN").exec(rest6);
      if (t6) return s6 + " " + nm(t6[1]) + " takes it back " + yd(t6[2]) + " for a touchdown." + pat();
      if (!r6) return "";
      return s6 + " " + nm(r6[1]) + (r6[4] != null && Number(r6[4]) > 0 ? " returns it " + yd(r6[4]) + toThe(r6[3]) + "." : r6[4] != null ? " loses " + yd(r6[4]) + " on the return." : " is stopped right there.") + (r6[2] !== "to" ? " Out of bounds." : stop(people(r6[5])));
    }
    if ((m = new RegExp("^" + N + " kicks (\\d+) yards from " + SP + " to (?:landing zone to )?(?:" + SP + "|(end zone))(, Touchback(?: to the " + SP + ")?)?\\.?\\s*(.*)$").exec(t))) {
      var kk = nm(m[1]), rest7 = m[8];
      if (m[6]) return rest7 ? "" : kk + pick(["'s kickoff is a touchback.", " kicks it deep for a touchback."]);
      var r7 = new RegExp("^" + N + " " + HOW + " " + SP + " for (?:" + GAIN + ")(?: \\(([^)]*)\\))?(?: \\[[^\\]]*\\])?\\.?$").exec(rest7), t7 = new RegExp("^" + N + " for (\\d+) yards?, TOUCHDOWN").exec(rest7);
      if (t7) return nm(t7[1]) + " takes " + kk + "'s kickoff back " + yd(t7[2]) + " for a touchdown." + pat();
      if (!r7 || r7[4] == null) return "";
      return kk + " kicks off " + yd(m[2]) + (m[5] || inEz(m[4]) ? " into the end zone" : toThe(m[4])) + ". " + nm(r7[1]) + " returns it " + yd(r7[4]) + toThe(r7[3]) + "." + (r7[2] !== "to" ? " Out of bounds." : stop(people(r7[5])));
    }
    if ((m = new RegExp("^" + N + " (\\d+) yard field goal is (GOOD|No Good)(?:, (Wide Right|Wide Left|Short|Hit (?:Right|Left) Upright|Hit Crossbar))?\\.?$").exec(t))) {
      if (m[3] === "GOOD") return nm(m[1]) + pick([" is good from " + m[2] + " yards.", " knocks it through from " + m[2] + " yards.", "'s " + m[2] + "-yard field goal is good."]);
      var why = m[4] ? (/^Wide/.test(m[4]) ? ", " + m[4].toLowerCase() : m[4] === "Short" ? ", short" : ", off the " + m[4].replace(/^Hit /, "").toLowerCase()) : "";
      return nm(m[1]) + pick([" misses from " + m[2] + " yards", "'s " + m[2] + "-yard try is no good"]) + why + ".";
    }
    return "";
  }
  // what happened after a touchdown (DJ, Dec 19: a Boise State touchdown card never said the two-point try failed). The play text is read first;
  // when its wording isn't one we know, ESPN's own pointAfterAttempt on the play says which try it was and whether it counted (value 0 = no points).
  function fdPatTwo(who, pass, ok) { return who ? " " + who + (pass ? "'s two-point pass " : "'s two-point run ") + (ok ? "is good." : "fails.") : (ok ? " The two-point try is good." : " The two-point try fails."); }
  function fdPatEspn(pl) { var a = (pl && pl.pointAfterAttempt) || {}, tx = String(a.text || ""), ok = Number(a.value) > 0; if (!tx) return "";
    if (/two|2pt|2-pt/i.test(tx)) return fdPatTwo("", false, ok);
    if (/extra|pat|kick/i.test(tx)) return ok ? " The extra point is good." : /block/i.test(tx) ? " The extra point is blocked." : " The extra point is no good.";
    return ""; }
  function fdWords(pl, map) {
    var raw = String(pl.text || "").replace(/\s+/g, " ").trim(), pid = String(pl.id || pl.sequenceNumber || "");
    if (!/#\d+ [A-Z]/.test(raw)) { try { return fdWordsNfl(pl); } catch (e) { return ""; } }
    if (!/#\d+ [A-Z]/.test(raw) || /PENALTY|NO PLAY|fumble|muffed|nullified|lateral|recovered|blocked|declined/i.test(raw)) return "";
    var t = raw.replace(/^\(\d{1,2}:\d\d\)\s*/, "").replace(/^(?:No Huddle-Shotgun|No Huddle|Shotgun)\s+/i, "").replace(/\.?\s*#\d+ [^#]*? injured on the play/gi, "").replace(/\s*Timeout [A-Za-z&.' ]+, clock \d\d:\d\d/g, "").replace(/, ((?:Jr|Sr)\.?|II|III|IV)(?=[ ,;)]|$)/g, " $1");
    var P = "#\\d+ (?:[A-Z][a-z]{0,2}\\.)?([A-Z][A-Za-z'\\-. ]*?)", SP = "([A-Za-z&]{1,8}) ?(\\d{1,2})";
    var nm = function (x) { return String(x || "").trim().replace(/\s+(Jr|Sr)\.?$/, "").replace(/\s+(II|III|IV|V)$/, ""); };
    var spot = function (tok, n) { n = Number(n); if (n === 50) return "midfield"; var a = map[String(tok).toUpperCase()]; return a ? a + " " + n : ""; };
    var toThe = function (tok, n) { var s = spot(tok, n); return s ? (s === "midfield" ? " to midfield" : " to the " + s) : ""; };
    var atThe = function (tok, n) { var s = spot(tok, n); return s ? (s === "midfield" ? " at midfield" : " at the " + s) : ""; };
    var yd = function (n) { n = Number(n); return n + (n === 1 ? " yard" : " yards"); };
    var pick = function (list) { return fdWordsPick(pid, list); };
    var td = /TOUCHDOWN/.test(t), first = /1ST DOWN/i.test(t), oob = /, out of bounds/i.test(t);
    // who made the stop: the last "(#7 D.Brooks; #8 J.Shaw)" that isn't the holder and snapper of a kick
    var tk = [], tm0 = t.match(/\((#\d+ [^()]*)\)/g) || []; tm0.forEach(function (x) { if (/^\(H:/.test(x)) return; tk = []; x.replace(new RegExp(P + "(?=[;,)]|$)", "g"), function (_, n) { tk.push(nm(n)); return _; }); });
    var stop = function (him) { if (!tk.length) return ""; return tk.length === 1 ? " " + tk[0] + pick([" makes the tackle.", " makes the stop.", " brings " + him + " down."]) : " " + tk[0] + " and " + tk[1] + pick([" make the stop.", " bring " + him + " down.", " combine on the tackle."]); };
    var pat = function () { var k = new RegExp(P + " kick attempt (good|failed|no good|blocked)", "i").exec(t); if (k) return /good/i.test(k[2]) && !/no good/i.test(k[2]) ? " " + nm(k[1]) + " adds the extra point." : " " + nm(k[1]) + "'s extra point is " + (/block/i.test(k[2]) ? "blocked." : "no good.");
      var two = new RegExp(P + " (pass|rush|run) attempt (good|succeeds|successful|failed|fails|no good)", "i").exec(t); if (two) return fdPatTwo(nm(two[1]), /pass/i.test(two[2]), /^(good|succeeds|successful)$/i.test(two[3]));
      return fdPatEspn(pl); };
    var tail = function (him) { return (oob ? " Out of bounds." : stop(him)) + (first && !td ? pick([" First down.", " Moves the chains.", " Fresh set of downs."]) : ""); };
    var side = function (depth, dir) { if (!dir) return depth; dir = dir.toLowerCase(); return depth === "deep" ? (dir === "middle" ? "deep over the middle" : "deep down the " + dir + " side") : (dir === "middle" ? "over the short middle" : "short to the " + dir); };
    var m;
    if ((m = new RegExp("^" + P + " pass complete (short|deep)(?: (left|right|middle))? to " + P + "(?: caught at " + SP + ")?,* for (\\d+) yards?( loss)? to the " + SP).exec(t))) {
      var qb = nm(m[1]), wr = nm(m[4]), y = Number(m[7]), loss = !!m[8], where = side(m[2], m[3]);
      var head = qb + " " + pick(["finds", "hits", "connects with", "throws to"]) + " " + wr + " " + where;
      if (td) return head + (Number(m[6]) === 0 ? " in the end zone." : atThe(m[5], m[6]) + ", and " + wr + pick([" takes it in.", " gets into the end zone.", " does the rest."])) + " " + (/^(8|11|18|8\d)$/.test(String(y)) ? "An " : "A ") + y + "-yard touchdown." + pat();
      if (loss) return head + ", but it loses " + yd(y) + toThe(m[9], m[10]) + "." + tail("him");
      if (!y) return head + " for no gain." + tail("him");
      return head + " for " + yd(y) + toThe(m[9], m[10]) + "." + tail("him");
    }
    if ((m = new RegExp("^" + P + " pass incomplete (short|deep)(?: (left|right|middle))?(?: to " + P + ")?(?= thrown| broken| QB|,|$)").exec(t))) {
      var q2 = nm(m[1]), w2 = m[4] ? nm(m[4]) : "", bu = new RegExp("broken up by " + P + "(?= QB|,|$)").exec(t), hu = new RegExp("QB hurried by " + P + "(?=,| broken|$)").exec(t);
      return q2 + "'s " + (m[2] === "deep" ? "deep ball" : "short throw") + (!m[3] ? "" : m[3] === "middle" ? " over the middle" : m[2] === "deep" ? " down the " + m[3] + " side" : " to the " + m[3]) + (w2 ? " for " + w2 : "") + pick([" falls incomplete.", " is incomplete.", " hits the turf."]) + (bu ? " " + nm(bu[1]) + pick([" breaks it up.", " gets a hand on it."]) : "") + (hu ? " " + nm(hu[1]) + " hurried the throw." : "");
    }
    if ((m = new RegExp("^" + P + " pass incomplete, Spike").exec(t))) return nm(m[1]) + " spikes it to stop the clock.";
    if ((m = new RegExp("^Kneel down by " + P + " at ").exec(t))) return nm(m[1]) + " takes a knee.";
    if ((m = new RegExp("^" + P + " rush (left|right|middle) for (\\d+) yards?(?: (gain|loss))? to the " + SP).exec(t))) {
      var rb = nm(m[1]), y3 = Number(m[3]), way = m[2] === "middle" ? "up the middle" : "to the " + m[2];
      if (td) return rb + pick([" runs it in ", " takes it in ", " scores "]) + way + " from " + yd(y3) + " out. Touchdown." + pat();
      if (m[4] === "loss" && y3) return rb + pick([" is dropped for a loss of ", " is stopped behind the line, a loss of "]) + y3 + " on a run " + way + toThe(m[5], m[6]).replace(/^ to/, ", back to") + "." + tail("him");
      if (!y3) return rb + pick([" is stopped for no gain ", " gets nothing "]) + way + "." + tail("him");
      return rb + (y3 >= 15 ? pick([" breaks loose ", " breaks free "]) : pick([" runs ", " carries it ", " takes it "])) + way + " for " + yd(y3) + toThe(m[5], m[6]) + "." + tail("him");
    }
    if ((m = new RegExp("^" + P + " sacked for loss of (\\d+) yards? to the " + SP).exec(t))) {
      var q4 = nm(m[1]), ls = Number(m[2]), at4 = atThe(m[3], m[4]);
      return tk.length === 1 ? tk[0] + pick([" sacks ", " gets to ", " brings down "]) + q4 + " for a loss of " + ls + at4 + "." : tk.length ? tk[0] + " and " + tk[1] + " share the sack of " + q4 + ", a loss of " + ls + at4 + "." : q4 + " is sacked for a loss of " + ls + at4 + ".";
    }
    if ((m = new RegExp("^" + P + " pass intercepted by " + P + " at " + SP).exec(t))) {
      var q5 = nm(m[1]), df = nm(m[2]), rt = new RegExp(P + " return (\\d+) yards? to the " + SP).exec(t), bu5 = new RegExp("broken up by " + P + "(?= QB| #|,|$)").exec(t), hu5 = new RegExp("QB hurried by " + P + "(?= #|,| broken|$)").exec(t);
      var s5 = df + pick([" intercepts ", " picks off "]) + q5 + (Number(m[4]) === 0 ? " in the end zone" : atThe(m[3], m[4]));
      if (rt && Number(rt[2]) > 0) s5 += td ? " and takes it back " + yd(rt[2]) + " for a touchdown." + pat() : " and returns it " + yd(rt[2]) + toThe(rt[3], rt[4]) + ".";
      else s5 += /Touchback/i.test(t) ? " for a touchback." : ".";
      return s5 + (bu5 && nm(bu5[1]) !== df ? " " + nm(bu5[1]) + " got a hand on the pass." : "") + (hu5 ? " " + nm(hu5[1]) + " hurried the throw." : "");
    }
    if ((m = new RegExp("^" + P + " punt (\\d+) yards? to the " + SP).exec(t))) {
      var s6 = nm(m[1]) + " punts " + yd(m[2]) + (Number(m[4]) === 0 ? " into the end zone" : toThe(m[3], m[4])) + ".", fc = new RegExp("fair catch by " + P + " at").exec(t), r6 = new RegExp(P + " return (-?\\d+) yards? to the " + SP).exec(t);
      if (td) return "";
      if (fc) s6 += " Fair catch by " + nm(fc[1]) + "."; else if (r6) s6 += " " + nm(r6[1]) + (Number(r6[2]) > 0 ? " returns it " + yd(r6[2]) + toThe(r6[3], r6[4]) + "." : " is stopped right there.") + stop("him"); else if (/Touchback/i.test(t)) s6 += " Touchback."; else if (oob) s6 += " Out of bounds."; else if (/downed/i.test(t)) s6 += " Downed there.";
      return s6;
    }
    if ((m = new RegExp("^" + P + " kickoff (\\d+) yards? to the " + SP).exec(t))) {
      var kk = nm(m[1]), r7 = new RegExp(P + " return (-?\\d+) yards? to the " + SP).exec(t), fc7 = new RegExp("fair catch by " + P + " at").exec(t);
      if (/Touchback/i.test(t)) return kk + pick(["'s kickoff is a touchback.", " kicks it deep for a touchback."]);
      if (td && r7) return r7 ? nm(r7[1]) + " takes " + kk + "'s kickoff back " + yd(r7[2]) + " for a touchdown." + pat() : "";
      var s7 = kk + " kicks off " + yd(m[2]) + (Number(m[4]) === 0 ? " to the goal line" : toThe(m[3], m[4])) + ".";
      if (fc7) s7 += " Fair catch by " + nm(fc7[1]) + "."; else if (r7) s7 += " " + nm(r7[1]) + " returns it " + yd(r7[2]) + toThe(r7[3], r7[4]) + "." + (oob ? " Out of bounds." : stop("him"));
      return s7;
    }
    if ((m = new RegExp("^" + P + " field goal attempt from (\\d+) yards? (GOOD|NO GOOD)").exec(t))) return m[3] === "GOOD" ? nm(m[1]) + pick([" is good from " + m[2] + " yards.", " knocks it through from " + m[2] + " yards.", "'s " + m[2] + "-yard field goal is good."]) : nm(m[1]) + pick([" misses from " + m[2] + " yards.", "'s " + m[2] + "-yard try is no good."]);
    return "";
  }
  // ESPN sometimes files a touchdown under the plain play type for a while ("Pass Reception" with scoringType touchdown): DJ saw a touchdown
  // pass tagged "Stopped on 3rd". The type is put right once, here, so the headline, the tags and the story all read it as a touchdown.
  function fdNorm(allPlays) {
    // ESPN can post a touchdown with 0 yards and fix it minutes later ("TD: Carr to Flanagan, 0 yds"). A touchdown covers the whole way to the goal line, so the spot it started from has the yards
    allPlays.forEach(function (pl) { var y = Number((pl.start || {}).yardsToEndzone); if (/^(Passing|Rushing) Touchdown/i.test(String((pl.type || {}).text || "")) && !Number(pl.statYardage) && y > 0 && y < 100) pl.statYardage = y; });
    allPlays.forEach(function (pl) { var ty = String((pl.type || {}).text || ""); if (!pl.type || /Touchdown/i.test(ty) || String((pl.scoringType || {}).name || "").toLowerCase() !== "touchdown") return;
      pl.type.text = /^Pass Reception$/i.test(ty) ? "Passing Touchdown" : /^Rush$/i.test(ty) ? "Rushing Touchdown" : ty + " Touchdown"; });
  }
  var FD_SPOTS = {}, FD_WD_AT = {};
  function fdTags(allPlays, sum, g, sideOf) {
    fdNorm(allPlays); FD_SPOTS = fdSpotMap(allPlays);
    var out = {}, wpBy = {}, prevWp = null, pa = 0, ph = 0, ix = null;
    (sum.winprobability || []).forEach(function (w) { if (w && w.playId != null && w.homeWinPercentage != null) wpBy[String(w.playId)] = w.homeWinPercentage; });
    allPlays.forEach(function (pl) {
      var pid = String(pl.id || pl.sequenceNumber || ""), ty = String((pl.type || {}).text || ""), tx = String(pl.text || ""), y = Number(pl.statYardage) || 0;
      var S = pl.start || {}, E = pl.end || {}, sd = Number(S.down) || 0, offT = String((S.team || {}).id || ""), endT = String((E.team || {}).id || ""), off = sideOf[offT] || "";
      var t = [], add = function (pri, txt, cls) { t.push({ p: pri, t: txt, c: cls || "" }); };
      var aS = pl.awayScore != null ? Number(pl.awayScore) : pa, hS = pl.homeScore != null ? Number(pl.homeScore) : ph;
      var lead0 = pa > ph ? "away" : ph > pa ? "home" : "", lead1 = aS > hS ? "away" : hS > aS ? "home" : "";
      if ((aS !== pa || hS !== ph) && lead1 !== lead0) { if (lead1) add(1, abbr(g, lead1) + " takes the lead", "hot"); else add(1, "Ties it", "hot"); }
      pa = aS; ph = hS;
      var isPen = /penalty/i.test(ty) || /PENALTY on/.test(tx), noPlay = /no play/i.test(tx) || /^penalty$/i.test(ty);
      if ((/^Rush|Rushing Touchdown/i.test(ty) && y >= 20) || (/Pass Reception|Passing Touchdown/i.test(ty) && y >= 25)) add(2, "Big play", "hot");
      // 4.62.1 (DJ: "Yes, on punter throws only"): a punter throwing on 4th down. The NFL's text says "(Punt formation)"; college's doesn't, so there the ball must be too far
      // out for a field goal (the punter often holds on those). Runs and sacks get no tag
      var fk = sd === 4 && !noPlay && /([A-Z][a-z]{0,2})\.\s?([A-Z][A-Za-z'\-]+)(?: (?:Jr|Sr|II|III|IV|V)\b\.?)? pass\b/.exec(fdJoin(ix = ix || fdIndex(sum), tx.split(/\(Original Play:/i)[0]));
      if (fk && (g.league === "nfl" ? /\(Punt formation\)/i.test(tx) : Number(S.yardsToEndzone) >= 45)) { ix = ix || fdIndex(sum); var fp = fdFind(ix, fk[1], fk[2], offT); if (fp && fdPos(fp, g.league) === "P") add(0, "Fake punt", "hot"); }
      var firstDown = sd && E.down === 1 && endT && endT === offT && !/Touchdown|Field Goal|Punt|Kickoff/i.test(ty);
      if (sd >= 3 && /Rush|Pass|Sack|Scramble|Touchdown/i.test(ty) && !noPlay) {
        if (firstDown || /Passing Touchdown|Rushing Touchdown/i.test(ty)) add(3, "Converted on " + ordN(sd), "good");
        else if (!/Touchdown/i.test(ty) && !(E.down === 1 && endT === offT)) add(3, "Stopped on " + ordN(sd), "bad");
      } else if (firstDown) add(7, "1st down");
      var w = wpBy[pid]; if (w != null) { if (prevWp != null && Math.abs(w - prevWp) >= 0.10) { var up = w > prevWp ? "home" : "away"; add(4, "+" + Math.round(Math.abs(w - prevWp) * 100) + "% " + abbr(g, up), "swing"); } prevWp = w; }
      if (isPen && !/^penalty$/i.test(ty)) { var m = /PENALTY on [^,]+,\s*([^,]+?),\s*(\d+)\s*yards?/i.exec(tx), dec = /declined/i.test(tx), offs = /offsetting/i.test(tx);
        add(5, "Flag" + (m ? ": " + fdPenShort(m[1]) + (dec ? ", declined" : offs ? ", offsetting" : ", " + m[2] + " yds") : offs ? ": offsetting" : ""), "flag"); }
      var yte = Number(S.yardsToEndzone); if (sd && yte > 0 && yte <= 20) add(6, "Red zone", "rz");
      var per = Number((pl.period || {}).number) || 0, ck = String((pl.clock || {}).displayValue || ""), cm = /^(\d+):(\d+)/.exec(ck);
      if ((per === 2 || per === 4) && cm && +cm[1] * 60 + +cm[2] <= 120 && !/timeout|end |two-minute/i.test(ty)) add(8, "Two-minute drill");
      // one line of tags: these two repeat on card after card and the card's own clock and spot already say them, so they only show when nothing else does
      if (t.length > 1) { var tk = t.filter(function (x) { return x.t !== "Red zone" && x.t !== "Two-minute drill"; }); t = tk.length ? tk : t.filter(function (x) { return x.t === "Red zone"; }); }
      if (pid && t.length) out[pid] = t.sort(function (a, b) { return a.p - b.p; }).slice(0, 3);
    });
    return out;
  }
  // Unfolded Duo held sideways, one full-screen page (DJ, Dec 8, 2026: "Create a new layout for the live feed for horizontal unfolded duo"; he
  // picked B on Dec 9): the score bar and the game chips share one row that stays on screen, the plays fill the left and the box score is always
  // open on the right (the Box score button goes away there). Drives (football) and match stats (soccer, baseball) open above the box score.
  // The split is made here, after each sport has drawn its page and before the reader's place is put back. Its look: styles/097-panes.css.
  // Dec 2026 (DJ: "This unnecessary roughness tag is too long"): the flag tag uses a short, plain name for the penalty
  var FD_PEN_SHORT = [[/unnecessary roughness/i, "Roughness"], [/unsportsmanlike conduct/i, "Unsportsmanlike"], [/roughing the passer/i, "Roughing passer"],
    [/roughing the kicker/i, "Roughing kicker"], [/running into the kicker/i, "Ran into kicker"], [/defensive pass interference/i, "Def. PI"],
    [/offensive pass interference/i, "Off. PI"], [/defensive holding/i, "Def. holding"], [/offensive holding/i, "Holding"],
    [/illegal block above the waist/i, "Illegal block"], [/illegal use of hands/i, "Illegal hands"], [/intentional grounding/i, "Grounding"],
    [/neutral zone infraction/i, "Neutral zone"], [/horse collar/i, "Horse collar"], [/ineligible (receiver|player) downfield/i, "Ineligible downfield"],
    [/illegal forward pass/i, "Illegal pass"], [/face ?mask/i, "Face mask"], [/defensive offside/i, "Offside"], [/illegal formation/i, "Formation"],
    [/delay of game/i, "Delay of game"], [/disqualification/i, "Ejection"], [/targeting/i, "Targeting"]];
  function fdPenShort(n) {
    n = String(n || "").replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
    for (var i = 0; i < FD_PEN_SHORT.length; i++) if (FD_PEN_SHORT[i][0].test(n)) return FD_PEN_SHORT[i][1];
    n = n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();  // "False Start" reads "False start"
    var w = n.split(" "); return w.length > 2 ? w.slice(0, 2).join(" ") : n;
  }
  function fdWide() { var r = document.documentElement; return !!PANE && r.classList.contains("in-pane") && r.classList.contains("pn-full") && !r.classList.contains("fd-cmp") && window.innerWidth >= 640 && window.innerWidth > window.innerHeight * 1.15; }
  function fdSplit(body) {
    if (!fdWide() || body.querySelector(":scope > .fd-split")) return null;
    var list = body.querySelector(":scope > .fd-list"); if (!list) return null;
    var bug = body.querySelector(":scope > .fd-bug"), strip = body.querySelector(":scope > .fd-strip:not(.fd-filt)");
    if (bug) { var top = el("div", "fd-top"); body.insertBefore(top, bug); top.appendChild(bug); if (strip) top.appendChild(strip); }
    var split = el("div", "fd-split"), side = el("div", "fd-side");
    Array.prototype.slice.call(list.children).forEach(function (c) {
      if (/(^| )(fd-bar|fd-dlrow)( |$)/.test(c.className)) body.insertBefore(c, list);  /* the Last play line and its buttons stay across the page */
      else if (/(^| )(fd-box|fd-ld)( |$)/.test(c.className)) side.appendChild(c);
      else if (/(^| )(fd-drv|sc-stats)( |$)/.test(c.className)) side.insertBefore(c, side.querySelector(".fd-box, .fd-ld")); });  /* 3.221.1: Drives and Stats go above the box score (they landed under it, off the screen) */
    body.insertBefore(split, list); split.appendChild(list); if (side.firstChild) split.appendChild(side);
    var tp = body.querySelector(":scope > .fd-top"); if (tp) body.style.setProperty("--fd-toph", tp.offsetHeight + "px");
    return split;
  }
  (function () {  // turning the phone, unfolding, the layout button or the focus view: draw the page again in the layout that fits
    var chk = function () { if (state.view !== "feed") return; var b = $("feed-body"); if (!b || !b.querySelector(":scope > .fd-list, :scope > .fd-split")) return; if (fdWide() !== !!b.querySelector(":scope > .fd-split")) renderFeed(); };
    window.addEventListener("resize", function () { setTimeout(chk, 120); });
    new MutationObserver(chk).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  })();
  // 3.81.3 (DJ: "when a new play comes in... it gets added to the top, meaning I have to scroll back up to see it"): after a redraw, put the page back where the reader was.
  // On the newest play: the list's top stays put, so the new play shows where the last one was. Deeper in older plays: nothing moves, and a "↑ 1 new play" pill under the score bar takes you up.
  function fdSettle(body, g, anchor, aTop, sc) {
    try { fxDecorate(body, g); } catch (e) {}  // Dec 2026: Live feed extras (153-feed-extras.js): Since you left and the rest
    try { xcDecorate(body, g); } catch (e) {}  // 3.240.0: Explain this call (151-explain-call.js), before the page puts the reader's place back
    try { rdDraw(body, g); } catch (e) {}  // 3.314.0: Slate's analysis (154-slates-read.js)
    fdSplit(body);
    var nw = body.querySelectorAll(".fd-list .fd-new").length;
    if (FD.unseenId !== g.id) { FD.unseenId = g.id; FD.unseen = 0; }
    if (anchor === ".fd-list") FD.unseen = 0; else if (anchor) FD.unseen = (FD.unseen || 0) + nw; else FD.unseen = 0;  /* an anchor means the page was scrolled */
    var bug = body.querySelector(".fd-bug"), list = body.querySelector(".fd-list");
    if (FD.unseen > 0 && bug && list) {
      var p = el("button", "fd-newpill", "\u2191 " + FD.unseen + (FD.unseen === 1 ? " new play" : " new plays")); p.type = "button";
      var gone = function () { FD.unseen = 0; if (p.parentNode) p.remove(); (sc || window).removeEventListener("scroll", chk); };
      var chk = function () { if (!p.isConnected) return (sc || window).removeEventListener("scroll", chk); if (list.getBoundingClientRect().top > bug.getBoundingClientRect().bottom - 30) gone(); };
      p.addEventListener("click", function (e) { e.stopPropagation(); var d = list.getBoundingClientRect().top - bug.getBoundingClientRect().bottom - 10; gone(); (sc || window).scrollBy({ top: d, behavior: REDUCED ? "auto" : "smooth" }); });
      setTimeout(function () { if (p.isConnected) (sc || window).addEventListener("scroll", chk, { passive: true }); }, 400);  /* after the redraw has put the page back, or its own scroll would clear the pill */
      bug.appendChild(p);
    }
    // put the reader's place back right away, in the same step as the redraw (it used to wait a frame), then once more in case something settled late
    var back = function () { var n2 = body.querySelector(anchor); if (!n2) return; var dlt = n2.getBoundingClientRect().top - aTop; if (Math.abs(dlt) > 1) { if (sc) sc.scrollTop += dlt; else window.scrollBy(0, dlt); } };
    if (anchor) { back(); requestAnimationFrame(back); }
  }
  // The lines between plays (a half starting or ending, added time, a stoppage, a two-minute warning) used to be loose gray text.
  // DJ (Nov 17): each gets its own box with an emoji and a short title, the sentence underneath, like every other play.
  // Only wording changes here: every fact is from ESPN's own sentence.
  function fdNoteRead(text) {
    var t = String(text || "").replace(/\s+/g, " ").trim(), m, o = { emoji: "📣", title: "", sub: "", tone: "" };
    var rest = function (re) { return t.replace(re, "").replace(/^[\s,.:-]+/, "").replace(/\.$/, ""); };
    var ord = function (n) { n = String(n).toLowerCase(); return ({ "1": "1st", "2": "2nd", "3": "3rd", "4": "4th", first: "1st", second: "2nd", third: "3rd", fourth: "4th" })[n] || n; };
    if (/^first half begins/i.test(t)) { o.emoji = "🟢"; o.title = "Kickoff"; o.sub = rest(/^first half begins/i); o.tone = "go"; }
    else if (/^second half begins/i.test(t)) { o.emoji = "▶️"; o.title = "Second half under way"; o.sub = rest(/^second half begins/i); o.tone = "go"; }
    else if (/^first half ends/i.test(t)) { o.emoji = "☕"; o.title = "Halftime"; o.sub = rest(/^first half ends/i); o.tone = "end"; }
    else if (/^second half ends/i.test(t)) { o.emoji = "\uD83D\uDD14"; o.title = "Second half over"; o.sub = rest(/^second half ends/i); o.tone = "end"; }
    else if (/^match ends/i.test(t)) { o.emoji = "🏁"; o.title = "Full time"; o.sub = rest(/^(second half ends|match ends)/i); o.tone = "end"; }
    else if ((m = /^(first|second) half extra time (begins|ends)/i.exec(t))) { var b1 = /begins/i.test(m[2]); o.emoji = b1 ? "⏩" : (/second/i.test(m[1]) ? "🏁" : "⏸️"); o.title = "Extra time, " + m[1].toLowerCase() + " half " + (b1 ? "under way" : "over"); o.sub = rest(/^(first|second) half extra time (begins|ends)/i); o.tone = b1 ? "go" : "end"; }
    else if (/^penalty shootout begins/i.test(t)) { o.emoji = "🥅"; o.title = "Penalty shootout"; o.sub = rest(/^penalty shootout begins/i); o.tone = "go"; }
    else if (/^penalty shootout ends/i.test(t)) { o.emoji = "🏁"; o.title = "Shootout over"; o.sub = rest(/^penalty shootout ends/i); o.tone = "end"; }
    else if ((m = /announced (\d+) minutes? of added time/i.exec(t))) { o.emoji = "⏱️"; o.title = m[1] === "0" ? "No added time" : "+" + m[1] + " added time"; o.sub = m[1] === "0" ? "The fourth official added nothing" : m[1] + (m[1] === "1" ? " minute" : " minutes") + " added by the fourth official"; o.tone = "clock"; }
    else if (/^delay over/i.test(t)) { o.emoji = "▶️"; o.title = "Back under way"; o.sub = rest(/^delay over/i); o.tone = "go"; }
    else if (/^delay in match/i.test(t)) { var inj = /injur/i.test(t); o.emoji = inj ? "🩹" : "⏸️"; o.title = inj ? "Stopped for an injury" : "Play stopped"; o.sub = t.replace(/\.$/, ""); o.tone = "stop"; }
    else if (/drinks break|cooling break|hydration/i.test(t)) { o.emoji = "💧"; o.title = "Drinks break"; o.sub = t.replace(/\.$/, ""); o.tone = "stop"; }
    else if (/^lineups are announced/i.test(t)) { o.emoji = "📋"; o.title = "Lineups are in"; o.sub = rest(/^lineups are announced( and players are warming up)?/i) || "Players are warming up"; }
    else if (/\bVAR\b/.test(t)) { o.emoji = "📺"; o.title = "VAR"; o.sub = t.replace(/\.$/, ""); o.tone = "clock"; }
    else if (/^two-minute warning/i.test(t)) { o.emoji = "⏱️"; o.title = "Two-minute warning"; o.tone = "clock"; }
    else if (/^tv timeout/i.test(t)) { o.emoji = "📺"; o.title = "TV timeout"; o.tone = "stop"; }
    else if (/^(end of game|game end|end game)/i.test(t)) { o.emoji = "🏁"; o.title = "Final"; o.tone = "end"; }
    else if (/^end of regulation/i.test(t)) { o.emoji = "⏩"; o.title = "End of regulation"; o.sub = "Overtime is next"; o.tone = "end"; }
    else if (/^end of (the )?(1st |first )?half/i.test(t)) { o.emoji = "☕"; o.title = "Halftime"; o.tone = "end"; }
    else if ((m = /^end of (?:the )?(\w+) (quarter|period)/i.exec(t))) { o.emoji = "🔔"; o.title = "End of the " + ord(m[1]) + " " + m[2].toLowerCase(); o.tone = "end"; }
    else if ((m = /^end (?:of )?(quarter|period) (\d)\b/i.exec(t))) { o.emoji = "🔔"; o.title = "End of the " + ord(m[2]) + " " + m[1].toLowerCase(); o.tone = "end"; }  /* NFL: "END QUARTER 3" (Dec 2026) */
    else if ((m = /^start of (?:the )?(\w+) (quarter|period)/i.exec(t)) || (m = /^(\w+) (period) start/i.exec(t))) { o.emoji = "▶️"; o.title = ord(m[1]) + " " + m[2].toLowerCase() + " under way"; o.tone = "go"; }
    else if ((m = /^(top|bottom) of the (\w+) inning/i.exec(t))) { var tp = /top/i.test(m[1]); o.emoji = tp ? "\uD83D\uDD3C" : "\uD83D\uDD3D"; o.title = (tp ? "Top of the " : "Bottom of the ") + m[2]; o.tone = "go"; }
    else if ((m = /^middle of the (\w+) inning/i.exec(t))) { o.emoji = "\uD83D\uDD04"; o.title = "Middle of the " + m[1]; o.tone = "end"; }
    else if ((m = /^end of the (\w+) inning/i.exec(t))) { o.emoji = "\uD83D\uDD14"; o.title = "End of the " + m[1]; o.tone = "end"; }
    else if (/^period start/i.test(t)) { o.emoji = "▶️"; o.title = "Period under way"; o.tone = "go"; }
    else if (/^(period end|end of period|end period)/i.test(t)) { o.emoji = "🔔"; o.title = "End of the period"; o.tone = "end"; }
    else if (/^shootout start/i.test(t)) { o.emoji = "🥅"; o.title = "Shootout"; o.tone = "go"; }
    else if (/^shootout end/i.test(t)) { o.emoji = "🏁"; o.title = "Shootout over"; o.tone = "end"; }
    else { var cut = t.search(/[.,]\s/); o.title = (cut > 8 && cut < 46 ? t.slice(0, cut) : t).replace(/\.$/, ""); o.sub = o.title.length < t.replace(/\.$/, "").length ? t.replace(/\.$/, "") : ""; }
    if (o.sub && o.sub.toLowerCase() === o.title.toLowerCase()) o.sub = "";
    return o;
  }
  function fdNoteCard(text, isNew, pid, left, right) {
    var rd = fdNoteRead(text), c = el("div", "fd-play fd-k-note" + (rd.tone ? " fd-n-" + rd.tone : "") + (isNew ? " fd-new" : "")); if (pid) c.setAttribute("data-id", pid);
    if (left || right) { var ph = el("div", "fd-ph"); ph.appendChild(el("span", null, left || "")); if (right) ph.appendChild(el("span", "fd-psc", right)); c.appendChild(ph); }
    c.appendChild(el("p", "fd-pt", rd.emoji + " " + rd.title)); if (rd.sub) c.appendChild(el("p", "fd-px", rd.sub));
    return c;
  }
  function fdIsland() {
  // 3.93.4: in the unfolded Duo's right pane the island sits over this pane's top right. The host page knows its width.
  // 3.94.1: which side this pane is on is the host's pn-right class on our <html> (288-panes.js), so the spacing follows a swap at once.
  if (!PANE) return; var w = 0;
  try { var fe = window.frameElement, pw = window.parent; if (fe) w = parseFloat(pw.document.documentElement.style.getPropertyValue("--strip-w")) || 0; } catch (e) { w = 0; }
  var v = $("view-feed"); if (!v) return; v.classList.toggle("fd-isl", w > 0); v.style.setProperty("--fd-isl", w + "px");
}
function renderFeed(fromPoll) {
    var body = $("feed-body"); if (!body) return;
    // an update never rebuilds the page under a moving finger or mid-scroll (it would stop the scroll and jolt the score bar): it waits for stillness
    if (FD.touch && Date.now() - (FD.touchAt || 0) > 10000) FD.touch = false;
    if (fromPoll && (FD.drag || FD.touch || Date.now() - (FD.scrollAt || 0) < 700)) { clearTimeout(FD.rt); FD.rt = setTimeout(function () { renderFeed(true); }, 300); return; }
    if (state.view !== "feed") { try { fxLeave(); } catch (e) {} FD.more = 0; FD.scOnly = false; if (body.firstChild) body.textContent = ""; body.style.minHeight = "";  // leaving the page: earlier plays fold back up (3.43.1)
      clearTimeout(FD.t); FD.t = null; return; }
    var g = feedGame();
    if (!g) { fxStepOff(); body.textContent = ""; body.appendChild(el("div", "notice", "That game isn't on today's list anymore.")); return; }
    if (FD.id !== g.id || !FD.t) setTimeout(function () { if (!FD.t) feedPoll(); }, 0);
    // keep the reader's place: when new plays land on top, the play at the top of the screen stays where it was
    var sc = isDuo ? $("pane-r") : null, y0 = sc ? sc.scrollTop : (window.scrollY || 0), anchor = null, aTop = 0;
    // 3.41.2: a play, a basketball line or the box score below can be the anchor
    if (fromPoll && y0 > 60) { var cs = body.querySelectorAll(".fd-play[data-id], .hp-row[data-id], .fd-box[data-id]");  var bg0 = body.querySelector(".fd-bug"), lim = Math.max(140, bg0 ? bg0.getBoundingClientRect().bottom + 8 : 0), l0 = body.querySelector(".fd-list"), first = l0 ? l0.querySelector(".fd-play[data-id], .hp-row[data-id]") : null;
      for (var i = 0; i < cs.length; i++) { var rc = cs[i].getBoundingClientRect(); if (rc.bottom > lim) {
        // 3.81.3 (DJ): parked on the newest play, the list's top holds its place, so a new play lands right there in view. Deeper in the plays, the play you're reading holds still and a pill says what's new.
        if (cs[i] === first) { anchor = ".fd-list"; aTop = l0.getBoundingClientRect().top; } else { anchor = '[data-id="' + cs[i].getAttribute("data-id") + '"]'; aTop = rc.top; } break; } } }
    // Emptying the page made it short for a moment, so the browser scrolled to the very top and back on every update: the pinned score bar dropped and came
    // back (DJ, Dec 31: "glitching the score header"). Keeping the height means the page never moves.
    if (y0 > 0) body.style.minHeight = (y0 + (sc ? sc.clientHeight : window.innerHeight)) + "px";
    body.textContent = "";
    fdIsland();
    body.appendChild(fdFilters(g));
    var strip = fdStrip(g); if (strip) body.appendChild(strip);
    var sum = FD.id === g.id ? FD.sum : null;
    if (sum && FX.stepOn(g)) sum = fxCut(g, sum, FX.step.n);  // Dec 2026: step-through (153-feed-extras.js) draws the game only up to the play you're on
    if (!sum) { fxStepOff(); body.appendChild(fdWaitBug(g)); body.appendChild(el("p", "pv-none bx-wait fd-wait", fdDelay(g.id) && Date.now() - ((FD.look || {})[g.id] || 0) < 20000 ? "Holding the game for your " + fdDelay(g.id) + "-second delay." : "Loading the play-by-play…")); ldSign(body, "feed"); return; }
    if (BX_SPORT[g.league] === "soccer") return scFeed(body, g, sum, anchor, aTop, sc);  // 3.87.0: soccer, in 147-live-feed-soccer.js
    if (BX_SPORT[g.league] === "baseball") return bbFeed(body, g, sum, anchor, aTop, sc);  // baseball, in 149-live-feed-baseball.js
    if (BX_SPORT[g.league] === "hockey") return hkFeed(body, g, sum, anchor, aTop, sc);  // 3.88.0: hockey, in 148-live-feed-hockey.js
    if (BX_SPORT[g.league] === "bball") return hpFeed(body, g, sum, anchor, aTop, sc);  // basketball draws its own court and plays
    var comp = ((sum.header || {}).competitions || [])[0] || {}, st = (comp.status || {}).type || {}, sideOf = {}, abOf = {}, scoreOf = {}, recOf = {};
    (comp.competitors || []).forEach(function (k) { var id = String((k.team || {}).id || ""), sd = k.homeAway === "home" ? "home" : "away"; sideOf[id] = sd; abOf[String((k.team || {}).abbreviation || "").toUpperCase()] = sd; scoreOf[sd] = k.score; recOf[sd] = ((k.record || [])[0] || {}).summary || ""; });
    var ix = fdIndex(sum), drives = [], byId = {};
    var dr = sum.drives || {}; (dr.previous || []).concat(dr.current ? [dr.current] : []).forEach(function (d) { if (!d || !d.id) return; if (byId[d.id] != null) drives[byId[d.id]] = d; else { byId[d.id] = drives.length; drives.push(d); } });
    var allPlays = []; drives.forEach(function (d) { (d.plays || []).forEach(function (p2) { allPlays.push(p2); }); });
    var tags = fdTags(allPlays, sum, g, sideOf), story = {}; if (FD_FLAIR_FOOT) { try { story = fdStory(drives, g, sideOf, ix); } catch (e) { story = {}; } }
    var last = allPlays[allPlays.length - 1] || null, over = st.state === "post";
    // possession and the spot: the latest play's end (a score or kickoff leaves no down to show)
    var spot = null; for (var j = allPlays.length - 1; j >= 0 && !spot; j--) { var e = allPlays[j].end || {}; if (e.possessionText || e.yardLine != null) spot = { e: e, p: allPlays[j] }; }
    // between quarters' halves (halftime, end of regulation) nobody has the ball yet: no spot, no possession mark
    if (last && /End Period|End of Half|End of Game|End of Regulation/i.test(String((last.type || {}).text || "")) && /half|end/i.test(String(st.shortDetail || st.detail || ""))) spot = null;
    var posTid = spot ? String(((spot.e.team || {}).id) || ((((spot.p.start || {}).team) || {}).id) || "") : "", posSide = sideOf[posTid] || "";
    // the scorebug
    var shown = fdSumScore(g.id, sum); if (shown) { scoreOf.away = shown.a; scoreOf.home = shown.h; }
    var bug = el("div", "fd-bug"), aS = Number(scoreOf.away), hS = Number(scoreOf.home);
    ["away", "mid", "home"].forEach(function (sd) {
      if (sd === "mid") { var mid = el("div", "fd-mid"); var per = Number((comp.status || {}).period) || 0, ht = !over && fdIsHT(st.shortDetail || st.detail, g.league);
        var sd0 = spot && !over ? Number(spot.e.down) || 0 : 0;
        if (ht) mid.appendChild(fdHT("b")); else { var ck = el("span", "fd-ck"); /* 3.75.2 (DJ): the quarter sits on the clock's line, not under it */ if (!over) ck.appendChild(el("i", null, per > 4 ? "OT" : per ? ordN(per) : "")); /* 3.77.2 (DJ): the quarter reads first, "4th 9:51" */ ck.appendChild(el("b", null, over ? "Final" : st.state === "pre" ? timeText(g.start) : ((comp.status || {}).displayClock || ""))); mid.appendChild(ck); } var mw = fdWatch(g, over); if (mw) mid.appendChild(mw); bug.appendChild(mid); return; }
      var tm = el("div", "fd-tm fd-tm-" + sd); tm.appendChild(badgeFor(abbr(g, sd), g[sd], g[sd + "Color"], g[sd + "Alt"]));
      // compact: the badge, then the record with the ball beside whoever has it (the full name is in the badge's label)
      var nm = el("b", null, recOf[sd] || ""); nm.setAttribute("aria-label", short(g, sd) + (recOf[sd] ? ", " + recOf[sd] : "")); tm.appendChild(nm); fdRkAdd(nm, g, sd);
      var scn = el("b", "fd-sc" + (over && (sd === "away" ? aS < hS : hS < aS) ? " trail" : ""), String(scoreOf[sd] != null ? scoreOf[sd] : "–"));
      if (sd === "away") { bug.appendChild(tm); bug.appendChild(scn); } else { bug.appendChild(scn); bug.appendChild(tm); }
    });
    // The game's situation, on its own centered line at the bottom of the score bar (3.75.2, DJ: "a spot that's obvious for a user following the
    // live feed to know the current down and yard line"): a pill with the football, the team that has the ball in its color, the down and distance
    // and the yard line, e.g. "LAC  4th & 1 at BAL 17". History: under the clock (3.36), beside the record (3.73.1), under that team's score (3.74.1).
    if (!over && posSide && spot && Number(spot.e.down) && spot.e.shortDownDistanceText) {  /* only on a real down: between a score and the kickoff ESPN still says the scoring team has the ball */ var E0 = spot.e, sit = el("div", "fd-sit"), sbl = el("i", "fd-ball"), tmN = el("b", "fd-sit-t", abbr(g, posSide)); tmN.style.color = fdTint(g, posSide); sit.style.setProperty("--fd-team", fdTint(g, posSide));
      var pt0 = String(E0.possessionText || "").replace(/^([A-Z]{2,4})/, function (a2) { return abOf[a2] ? abbr(g, abOf[a2]) : a2; }), dn0 = Number(E0.down) && E0.shortDownDistanceText ? String(E0.shortDownDistanceText) : "";
      sit.appendChild(sbl); sit.appendChild(tmN); sit.appendChild(el("span", "fd-sit-d", dn0 ? dn0 + (pt0 ? " at " + pt0 : "") : "ball" + (pt0 ? " at " + pt0 : "")));
      sit.setAttribute("aria-label", abbr(g, posSide) + " has the ball" + (dn0 ? ", " + dn0 : "") + (pt0 ? " at " + pt0 : "")); bug.appendChild(sit); }
    body.appendChild(bug);
    // the scorebug stays on screen under the top bar while the plays scroll
    var hdr = document.querySelector("#pane-r > header.top"); $("view-feed").style.setProperty("--fd-top", (hdr ? hdr.offsetHeight : 0) + "px");
    // the field: the away team's end zone on the left; the ball, the line of scrimmage and the yellow line to gain
    if (!over && spot) {
      var E = spot.e, pt = String(E.possessionText || ""), pm = /^([A-Z]{2,4})\s+(\d+)$/.exec(pt), x = null;
      if (pm && abOf[pm[1]]) x = abOf[pm[1]] === "away" ? +pm[2] : 100 - +pm[2]; else if (/^50$/.test(pt)) x = 50;
      var fld = el("div", "fd-field");
      var dd = el("div", "fd-dd"), down = Number(E.down) || 0;
      dd.appendChild(el("b", null, down ? String(E.shortDownDistanceText || "") : (last && /kickoff/i.test(((last.type || {}).text) || "") ? "Kickoff" : " ")));
      dd.appendChild(el("span", null, pt ? (posSide ? abbr(g, posSide) + " ball · " : "") + pt.replace(/^([A-Z]{2,4})/, function (a2) { return abOf[a2] ? abbr(g, abOf[a2]) : a2; }) : ""));
      var y2e = Number(E.yardsToEndzone); if (down && y2e > 0 && y2e <= 20) dd.appendChild(el("em", "fd-rz", "Red zone"));
      if (!down) fld.appendChild(dd);  /* 3.73.1 (DJ: too much above the plays on the folded Duo): the down and distance is in the score bar now, and the field shows the spot */
      var pitch = el("div", "fd-pitch"); pitch.setAttribute("aria-hidden", "true");
      // 3.177.0 (DJ: "Yard lines are messed up and not lined up here"): the yard lines were a striped background that was sized wrong (a line every 7%
      // of the field, not every 8.4%), so they drifted away from the numbers under them and from the ball. Each line is now its own mark, placed with
      // the same sum as the numbers, the ball and the line to gain.
      pitch.style.backgroundImage = "none";
      for (var yk = 0; yk <= 10; yk++) { var yln = el("i"); yln.style.cssText = "position:absolute;top:0;bottom:0;width:1px;margin-left:-.5px;background:rgba(255,255,255," + (yk === 5 ? ".3" : ".16") + ");left:" + (8 + yk * 8.4) + "%"; pitch.appendChild(yln); }
      ["away", "home"].forEach(function (sd) { var ez = el("span", "fd-ez fd-ez-" + sd, abbr(g, sd)); ez.style.background = badgeColor(g, sd) || "var(--raise)"; if (lum(badgeColor(g, sd) || "#333333") > 0.62) ez.style.color = "#111"; fdEzLogo(ez, g, sd, 18); pitch.appendChild(ez); });
      var at = function (v) { return (8 + Math.max(0, Math.min(100, v)) * 0.84) + "%"; };
      if (x != null) {
        var dir = posSide === "away" ? 1 : -1, dist = Number(E.distance) || 0;
        if (down && dist) { var tg = x + dir * dist, lo = Math.min(x, tg), hi = Math.max(x, tg), band = el("span", "fd-band"); band.style.left = at(lo); band.style.width = (Math.min(100, hi) - Math.max(0, lo)) * 0.84 + "%"; pitch.appendChild(band); if (tg > 0 && tg < 100) { var ltg = el("span", "fd-ltg"); ltg.style.left = at(tg); pitch.appendChild(ltg); } }
        var los = el("span", "fd-los"); los.style.left = at(x); pitch.appendChild(los);
        var ball = el("span", "fd-fb"); ball.style.left = at(x); pitch.appendChild(ball);
      }
      fld.appendChild(pitch);
      var yl = el("div", "fd-yl"); yl.setAttribute("aria-hidden", "true"); ["G", "10", "20", "30", "40", "50", "40", "30", "20", "10", "G"].forEach(function (t2, k2) { var s3 = el("span", null, t2); s3.style.left = at(k2 * 10); yl.appendChild(s3); }); fld.appendChild(yl);
      fld.setAttribute("aria-label", (down ? E.shortDownDistanceText + ", " : "") + "ball on the " + pt);
      body.appendChild(fld);
    }
    var wpHost = body.lastChild && body.lastChild.classList.contains("fd-field") ? body.lastChild : body;  // win probability sits in the field's card
    // ESPN's win probability after the latest play
    var wp = (sum.winprobability || [])[(sum.winprobability || []).length - 1];
    if (!over && wp && wp.homeWinPercentage != null) {
      var hp = Math.round(wp.homeWinPercentage * 100), ap = 100 - hp, wr = el("div", "fd-wp");
      wr.appendChild(el("span", null, abbr(g, "away") + " " + ap + "%"));
      var bar = el("span", "fd-wpb"), ba = el("i"), bh = el("i"); ba.style.width = ap + "%"; ba.style.background = fdTint(g, "away"); bh.style.width = hp + "%"; bh.style.background = fdTint(g, "home"); bar.appendChild(ba); bar.appendChild(bh); wr.appendChild(bar);
      wr.appendChild(el("span", null, hp + "% " + abbr(g, "home")));
      wr.setAttribute("aria-label", "ESPN win probability: " + abbr(g, "away") + " " + ap + " percent, " + abbr(g, "home") + " " + hp + " percent");
      var wl = el("p", "fd-wpl hp-wpl1", "Win prob. (ESPN)"); wr.classList.add("hp-wp1"); wr.insertBefore(wl, wr.firstChild); wpHost.appendChild(wr);  /* one row, like basketball */
    }
    // the plays, newest first, under their drives
    // 3.69.1 (DJ): the Scoring button shows only the scoring plays (all of them, under their drives)
    var scOnly = !!FD.scOnly, isScore = function (p) { return fdRead(p, ix).kind === "score" || FD.scBig && !!(story[String(p.id || p.sequenceNumber || "")] || {}).ban; };  // scBig: "Scores + big plays" (157-feed-filter.js)
    var list = el("div", "fd-list"), shown = 0, cap = scOnly ? 1e9 : 8 * (1 + (+FD.more || 0)), fresh = FD.seen ? FD.seen : null, seenNow = {};
    var then = null; try { then = fdThen(sum.allPlays || allPlays, ix, !over, g.league === "cfb"); } catch (e) { then = null; }
    fdFzStart(g);
    for (var fzd = drives.length - 1; fzd >= 0; fzd--) { var fzp = drives[fzd].plays || []; for (var fzi = fzp.length - 1; fzi >= 0; fzi--) { var fzid = String(fzp[fzi].id || fzp[fzi].sequenceNumber || ""); if (!fzid) continue; try { fdRead(fzp[fzi], ix).ps.forEach(function (o) { fdFzMark(String(o.P.id || o.P.name || ""), fzid); }); } catch (e) {} } }
    for (var di = drives.length - 1; di >= 0 && shown < cap; di--) {
      var d2 = drives[di], dsd = sideOf[String((d2.team || {}).id || "")] || "", isCur = dr.current && d2.id === dr.current.id && !over && !d2.displayResult && (!posSide || dsd === posSide);  // a punt or turnover ends it before ESPN opens the next drive
      var pls = (d2.plays || []).slice().reverse(); if (scOnly) { pls = pls.filter(isScore); if (!pls.length) continue; }
      var dh = el("div", "fd-drive"); if (dsd) dh.appendChild(badgeFor(abbr(g, dsd), g[dsd], g[dsd + "Color"], g[dsd + "Alt"]));
      var dt = el("span", "fd-dt"); dt.appendChild(el("b", null, isCur ? "Current drive" : (dsd ? abbr(g, dsd) + " drive" : "Drive"))); if (d2.description) dt.appendChild(el("span", null, d2.description)); dh.appendChild(dt);
      var res = d2.displayResult || ""; if (res && !isCur) dh.appendChild(el("em", "fd-res" + (d2.isScore ? " sc" : /fumble|interception|downs/i.test(res) ? " to" : ""), res));
      // 3.314.1 (DJ: "Move end of quarter summary outside of the current drive"): the end of a quarter stands on its own. The drive's heading goes in just
      // before its first play, and a drive the break cut in two gets a second, shorter heading for the plays from before it.
      var headed = 0, open = false, head = function () { if (open) return; open = true; if (!headed++) { list.appendChild(dh); return; }
        var h2 = el("div", "fd-drive"); if (dsd) h2.appendChild(badgeFor(abbr(g, dsd), g[dsd], g[dsd + "Color"], g[dsd + "Alt"])); var t2 = el("span", "fd-dt"); t2.appendChild(el("b", null, dsd ? abbr(g, dsd) + " drive" : "Drive")); t2.appendChild(el("span", null, "Earlier in this drive")); h2.appendChild(t2); list.appendChild(h2); };
      if (!pls.length) head();
      for (var pi = 0; pi < pls.length && shown < cap; pi++) {
        var pl = pls[pi], rd = fdRead(pl, ix), pid = String(pl.id || pl.sequenceNumber || (di + "-" + pi)); seenNow[pid] = 1;
        var isNew = fresh && !fresh[pid], qEnd = rd.note && /^End (Period|of )/i.test(String((pl.type || {}).text || "")); if (qEnd) open = false; else head();
        if (rd.note && /timeout/i.test(rd.title)) {  // 3.81.3 (DJ): a timeout is a red box, the same as in the basketball feed, not a loose gray line
          var tab = (/^Timeout ([A-Z]{2,4})$/.exec(rd.title) || [])[1], tsd0 = tab ? (abbr(g, "away") === fdAb(tab) ? "away" : abbr(g, "home") === fdAb(tab) ? "home" : "") : "";
          var tc = el("div", "fd-play fd-k-to" + (isNew ? " fd-new" : "")), tq = ((pl.period || {}).number) || 0, th = el("div", "fd-ph"); tc.setAttribute("data-id", pid);
          th.appendChild(el("span", null, (tq ? (tq > 4 ? "OT" : "Q" + tq) + " " : "") + ((pl.clock || {}).displayValue || "") + (tsd0 ? " \u00b7 " + abbr(g, tsd0) : "")));
          if (pl.awayScore != null && pl.homeScore != null) th.appendChild(el("span", "fd-psc", abbr(g, "away") + " " + pl.awayScore + "  " + abbr(g, "home") + " " + pl.homeScore));
          tc.appendChild(th); tc.appendChild(fdTitle(tsd0 ? "Timeout, " + short(g, tsd0) : tab ? "Timeout, " + fdAb(tab) : rd.title)); list.appendChild(tc); continue; }
        if (rd.note) { var nq = ((pl.period || {}).number) || 0; list.appendChild(fdNoteCard(rd.title, isNew, pid, (nq ? (nq > 4 ? "OT" : "Q" + nq) + " " : "") + ((pl.clock || {}).displayValue || ""), pl.awayScore != null && pl.homeScore != null ? abbr(g, "away") + " " + pl.awayScore + "  " + abbr(g, "home") + " " + pl.homeScore : "")); if (qEnd) list.lastChild.classList.add("fd-qend"); continue; }
        shown++;
        var card = fdPlayCard(g, pl, rd, pid, sideOf, tags, isNew, story[pid], then);
        list.appendChild(card);
      }
    }
    if (!allPlays.length) list.appendChild(el("p", "pv-none", st.state === "pre" ? "Plays show up here once the game kicks off." : "No plays yet."));
    else if (scOnly && !shown) list.appendChild(el("p", "pv-none", FD.scBig ? "No scores or big plays yet." : "No scoring plays yet."));
    fdAgo(list, sum, st.state === "in", g); body.appendChild(list);
    // 3.73.1 (DJ: the top of the page left no room for plays on the folded Duo): the leaders card is folded away behind a Leaders button on the
    // "Last play" line, and opens right under that line. Open or closed is remembered on this phone.
    if (allPlays.length) { try { fdDrvHook(list, g, drives, sideOf, !over && dr.current ? dr.current.id : ""); } catch (e) {} fdLdHook(list, g, sum); }
    fdMoreRow(list, !scOnly && allPlays.length > shown && shown >= cap, scOnly);
    body.appendChild(el("p", "pv-at fd-at", over ? "Final" : "Updates every few seconds while this page is open"));
    fdFzEnd();
    FD.seen = Object.assign(FD.seen || {}, seenNow);
    fdSettle(body, g, anchor, aTop, sc);
  }
