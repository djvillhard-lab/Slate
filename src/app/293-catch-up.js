  // ===== Catch Up stories (4.46.0, Slate Labs) =====
  // DJ, Dec 31, 2026: wants something to do when no games are on, "a more instagram story based method". He picked Catch Up stories, then
  // "Build it in Slate Labs": only the admin account, with the switch in Settings > Look and text size > Slate Labs on. A card on top of
  // Explore opens the day's finished games full screen: the final, its best ESPN clips, Box Office's top player, then the next game.
  // Nothing is fetched until Start, then one ESPN summary a game, the one on screen and the next. Notes: docs/pages/catch-up.md.
  var CU = { on: false, list: [], data: {}, g: 0, s: 0, left: 0, t: 0, tick: 0 }, CU_MAX = 6;
  function cuPref() { try { return isAdmin() && localStorage.getItem("slate-labs-catch") === "1"; } catch (e) { return false; } }
  function cuKey(g) { return g.league + "|" + [abbr(g, "away"), abbr(g, "home")].join("|"); }
  function cuSeen(day) { try { var x = JSON.parse(localStorage.getItem("slate-cu") || "null"); return x && x.day === day && Array.isArray(x.seen) ? x.seen : []; } catch (e) { return []; } }
  function cuMark(g) { var s = cuSeen(CU.day), k = cuKey(g); if (s.indexOf(k) === -1) { s.push(k); try { localStorage.setItem("slate-cu", JSON.stringify({ day: CU.day, seen: s })); } catch (e) {} } }
  function cuMuted() { try { return localStorage.getItem("slate-cu-sound") !== "1"; } catch (e) { return true; } }
  // a day's finished games, once each: the Game of the day, then your slate, then the day's big games (the day recap's list when the day has passed)
  function cuGames(day) {
    var out = [], got = {}, add = function (g) { if (!g || got[cuKey(g)] || out.length >= CU_MAX || !bxBase(g.league)) return; got[cuKey(g)] = 1; out.push(g); };
    var fin = function (g) { var s = g.rgSc || scoreOf(g); return status(g).kind === "over" && !!s && s.state === "post"; };
    if (day === state.date) { var d = dvGotd(); lineupGames().filter(fin).sort(function (a, b) { return d ? (b.id === d.g.id) - (a.id === d.g.id) : 0; }).forEach(add); }
    var p = "newsdeep/recap-" + day; nwSub(p); (((nw.docs[p] || {}).games) || []).forEach(function (x) { if (x && x.ev && x.away) add(drcGame(x)); });
    dvBigs(day).forEach(function (o) { var g = o.game || o.rg; if (g && fin(g)) add(g); });
    return out;
  }
  // today once two games are over; before 3 PM, yesterday's
  function cuDay() {
    var t = todayInHome(), a = cuGames(t); if (a.length > 1) return { day: t, list: a };
    if (hourInHome() < 15) { var y = shiftDate(t, -1), b = cuGames(y); if (b.length > 1) return { day: y, list: b }; }
    return null;
  }
  function cuCard(wrap) {
    if (!cuPref() || smOn()) return; var D = cuDay(); if (!D) return;
    var g0 = D.list[0], seen = cuSeen(D.day), fresh = D.list.filter(function (g) { return seen.indexOf(cuKey(g)) === -1; }).length, n = D.list.length;
    var c = dvCard("cu-card", nlHex(g0.awayColor), nlHex(g0.homeColor)), past = D.day !== todayInHome();
    c.appendChild(el("h3", null, "Catch up on " + (past ? "yesterday" : hourInHome() >= 18 ? "tonight" : "today")));
    c.appendChild(el("p", null, (fresh && fresh < n ? fresh + " new of " + n + " games" : n + " games") + ". Scores, big plays and the best players."));
    var r = el("div", "cu-duos"); D.list.forEach(function (g) { var s = el("span"); cuSides(g).forEach(function (sd) { s.appendChild(cuBadge(g, sd)); }); r.appendChild(s); }); c.appendChild(r);
    c.appendChild(dvBtn(fresh ? (fresh < n ? "Keep going" : "Start") : "Watch again", "", true, function () { cuOpen(D); })); wrap.appendChild(c);
  }
  function cuSides(g) { return dvSoc(g.league) ? ["home", "away"] : ["away", "home"]; }
  function cuBadge(g, sd) { return badgeFor(abbr(g, sd), g[sd], nlHex(g[sd + "Color"])); }

  // ----- one game's story, from ESPN's game summary -----
  function cuLoad(i) {
    var g = CU.list[i]; if (!g) return null; var k = cuKey(g), c = CU.data[k]; if (c) return c;
    c = CU.data[k] = { g: g };
    (g.rgEv ? Promise.resolve(g.rgEv) : bxFindEvent(g)).then(function (ev) { return ev ? rkFetch(bxApi(g.league, "summary?event=" + ev)) : null; }).then(function (sum) {
      try { Object.assign(c, cuStory(g, sum)); } catch (e) { console.error(e); c.bad = true; }
    }, function () { c.bad = true; }).then(function () { if (c.bad) delete CU.data[k]; if (CU.on && CU.list[CU.g] === g) { if (c.bad) { CU.list.splice(CU.g, 1); } cuDraw(); } });
    return c;
  }
  function cuStory(g, sum) {
    var cp = ((((sum || {}).header || {}).competitions) || [])[0]; if (!cp) return { bad: true };
    var sc = {}; (cp.competitors || []).forEach(function (k) { sc[k.homeAway] = Number(k.score); }); if (isNaN(sc.away) || isNaN(sc.home)) return { bad: true };
    var hl = null; try { hl = hlCompute(g.league, sum); } catch (e) {}
    // ESPN's headline without its "No. 24": the poll and the playoff ranking can differ from the rank on Slate's cards
    var art = String((sum.article || {}).headline || "").replace(/\bNo\. \d+ /g, ""), win = sc.home >= sc.away ? "home" : "away", lose = win === "home" ? "away" : "home";
    var star = boRows(g, sum)[0] || null, plays = cuPlays(g, sum), vs = (sum.videos || []).filter(function (v) { return !/game highlights|full highlights/i.test(v.headline || "") && !kpPre(g, v); });
    var best = vs.map(function (v, i) { var x = scClip(v), p = x && cuMatch(x.h, plays); return x && { v: x, i: i, p: p, n: cuRank(x, p, star, win) }; }).filter(Boolean).sort(function (a, b) { return b.n - a.n || a.i - b.i; }).slice(0, 3).sort(function (a, b) { return a.i - b.i; });
    return { ok: true, sc: sc, title: art.replace(/(\d)-(\d)/g, "$1\u2011$2") || (hl && hl.text) || dvShort(g[win]) + (sc.home === sc.away ? " and " + dvShort(g[lose]) + " draw" : " beat " + dvShort(g[lose])), pic: cuPic(g, sum), clips: best, star: star,
      name: cuName((((cp.notes || [])[0]) || {}).headline || g.note) };
  }
  // the photo: one ESPN took for a story that names one of the teams since the game began, else the still from the game's own highlights
  function cuPic(g, sum) {
    var st = Date.parse(g.start) || 0, hit = (((sum.news || {}).articles) || []).map(function (a) {
      var h = " " + normT(a.headline) + " ", own = ["away", "home"].some(function (sd) { return [dvShort(g[sd]), short(g, sd)].some(function (n) { n = normT(n); return n.length > 2 && h.indexOf(" " + n + " ") !== -1; }); });
      var im = (a.images || []).filter(function (m) { return /^https:\/\/a\.espncdn\.com\/photo\//.test(m.url || ""); })[0]; return own && im && Date.parse(a.published) > st ? im.url : "";
    }).filter(Boolean)[0];
    if (hit) return { u: hit, big: true };
    var i = ((sum.article || {}).images || [])[0] || {}, u = scOk(i.url, /(^|\.)(akamaized\.net|espncdn\.com)$/); if (!u) { var v = (sum.videos || []).map(scClip).filter(Boolean)[0]; u = v && v.th; }
    return u ? { u: u } : null;
  }
  // scoring plays with the score after each, as ESPN has them (football and hockey: the sports whose clips name one play)
  function cuPlays(g, sum) {
    var sp = BX_SPORT[g.league], list = sp === "football" ? sum.scoringPlays : sp === "hockey" ? (sum.plays || []).filter(function (p) { return p.scoringPlay; }) : [], a0 = 0, h0 = 0;
    return (list || []).map(function (p) {
      var tx = String(p.text || ""), n = Number((p.period || {}).number) || 0, ck = String((p.clock || {}).displayValue || ""), m = sp === "football" ? /^(.+?) (\d+) Yds? /i.exec(tx) : /^(.+?) Goal\b/.exec(tx), by = /\bpass from ([^(]+?)\s*(\(|$)/i.exec(tx);
      var o = { who: m ? normT(m[1]) : "", by: by ? normT(by[1]) : "", yd: sp === "football" && m ? Number(m[2]) : 0, n: n, a: Number(p.awayScore), h: Number(p.homeScore), a0: a0, h0: h0, late: n >= (sp === "hockey" ? 3 : 4) }; a0 = o.a; h0 = o.h;
      if (sp === "hockey") { var t = /^(\d+):(\d\d)$/.exec(ck), s = t ? 1200 - (t[1] * 60 + Number(t[2])) : -1; ck = n <= 3 && s >= 0 ? Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2) : ""; }   // ESPN counts hockey's clock up
      o.when = n > (sp === "hockey" ? 3 : 4) ? "Overtime" : ["", "1st", "2nd", "3rd", "4th"][n] + (sp === "hockey" ? " period" : " quarter") + (ck ? ", " + ck + " left" : ""); return o;
    });
  }
  // the one scoring play a clip's headline can mean, or null: a score is never put on a clip by guessing
  function cuMatch(head, plays) {
    var h = " " + normT(String(head).replace(/[’']s?\b/g, "")) + " ", has = function (w) { return !!w && h.indexOf(" " + w + " ") !== -1; }, last = function (w) { return w.split(" ").pop(); };
    if (!/\b(tds?|touchdown|goal|score[sd]?|lamp|net[s]?|end zone|house|pay dirt|tallies|punches|walks it in)\b/.test(h) || /\b(save|robs|denies|stop|fumble|interception|loss)\b/.test(h)) return null;
    var yd = /\b(\d+) (yard|yards|yd)\b/.exec(h), c = plays.filter(function (p) { return has(p.who) || (yd && has(p.by)); });
    if (!c.length) c = plays.filter(function (p) { return p.who && has(last(p.who)); });
    if (yd) c = c.filter(function (p) { return p.yd === Number(yd[1]); });
    return c.length === 1 ? c[0] : null;
  }
  function cuRank(x, p, star, win) {
    var n = 0, h = x.h; if (!x.play) n -= 4;
    if (/game[- ]winn|go-ahead|winner|buzzer|overtime|\bOT\b|seal|secure|ices/i.test(h)) n += 4;
    if (/field goal|extra point|penalt|injur/i.test(h)) n -= 3; if (/monstrous|massive|wild|huge|safety|poster|big-time/i.test(h)) n += 1;
    if (star && normT(h).indexOf(normT(star.name).split(" ").pop()) !== -1) n += 2;
    if (p) { var d = win === "home" ? 1 : -1, was = (p.h0 - p.a0) * d, now = (p.h - p.a) * d; n += 1 + (p.late ? 2 : 0) + (was <= 0 && now > 0 ? 3 : 0) + (p.yd >= 40 ? 2 : 0); }
    return n;
  }

  function cuLg(g) { return el("span", "dv-lg", (LEAGUES[g.league] || {}).tag || dvLgName(g.league)); }
  function cuName(n) { return String(n || "").replace(/\s+(presented|pres\.?) by .*$/i, "").replace(/^College Football Playoff /i, "CFP "); }   // the event without its sponsor line

  // ----- the player -----
  function cuOpen(D) {
    if (CU.on) return; CU.on = true; CU.day = D.day; CU.list = D.list.slice(); CU.data = {}; CU.s = 0;
    var seen = cuSeen(D.day); CU.g = Math.max(0, D.list.findIndex(function (g) { return seen.indexOf(cuKey(g)) === -1; }));
    var b = el("div", "cu"); b.id = "cu"; b.tabIndex = -1; b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true"); b.setAttribute("aria-label", "Catch up");
    CU.bars = el("div", "cu-bars"); CU.hd = el("div", "cu-hd"); CU.st = el("div", "cu-st"); CU.ft = el("div", "cu-ft"); [CU.st, CU.bars, CU.hd, CU.ft].forEach(function (x) { b.appendChild(x); });
    var btn = function (t, fn) { var x = el("button", "cu-b", t); x.type = "button"; x.addEventListener("click", fn); return x; };
    CU.ft.appendChild(btn("Close", cuClose)); CU.dots = el("div", "cu-dots"); CU.ft.appendChild(CU.dots);
    CU.snd = btn("", function () { try { localStorage.setItem("slate-cu-sound", cuMuted() ? "1" : "0"); } catch (e) {} CU.v.muted = cuMuted(); cuSnd(); }); CU.ft.appendChild(CU.snd);
    CU.nx = btn("Next game", function () { cuGo(CU.g >= CU.list.length ? 0 : CU.g + 1); }); CU.ft.appendChild(CU.nx);
    // one video for every clip: iOS lets it start by itself once a tap has started it
    var v = CU.v = document.createElement("video"); v.playsInline = true; v.setAttribute("playsinline", ""); v.muted = cuMuted(); v.preload = "auto";
    v.addEventListener("timeupdate", function () { if (CU.clip && v.duration) cuBar(v.currentTime / v.duration); });
    v.addEventListener("ended", function () { if (CU.clip) cuStep(1); });
    v.addEventListener("error", function () { if (!CU.clip || !v.getAttribute("src")) return; var n = CU.st.querySelector(".cu-no"); if (n) n.hidden = false; CU.clip = null; cuTimer(6000); });
    document.body.appendChild(b); document.documentElement.classList.add("cu-on"); cuTouch(b); b.focus({ preventScroll: true });
    CU.key = function (e) { if (e.key === "Escape") cuClose(); else if (e.key === "ArrowRight") cuStep(1); else if (e.key === "ArrowLeft") cuStep(-1); }; document.addEventListener("keydown", CU.key);
    CU.vis = function () { if (document.hidden) cuPause(); else cuResume(); }; document.addEventListener("visibilitychange", CU.vis);
    CU.watch = setInterval(function () { if (state.view !== "news") cuClose(); }, 500);   // the iPhone app's own buttons can change the page under it
    cuDraw();
  }
  function cuClose() {
    if (!CU.on) return; CU.on = false; clearTimeout(CU.t); clearInterval(CU.watch); CU.clip = null; CU.v.pause(); CU.v.removeAttribute("src"); CU.v.load();
    document.removeEventListener("keydown", CU.key); document.removeEventListener("visibilitychange", CU.vis); document.documentElement.classList.remove("cu-on"); var b = $("cu"); if (b) b.remove(); CU.data = {};
    if (state.view === "news") keepScroll(renderNews);
  }
  function cuSnd() { CU.snd.textContent = cuMuted() ? "Sound off" : "Sound on"; CU.snd.setAttribute("aria-pressed", cuMuted() ? "false" : "true"); }
  function cuCount() { var c = CU.data[cuKey(CU.list[CU.g])]; return 1 + ((c && c.clips) || []).length + (c && c.star ? 1 : 0); }
  function cuGo(i) { CU.g = Math.max(0, Math.min(CU.list.length, i)); CU.s = 0; cuDraw(); }
  function cuStep(d) {
    if (CU.g >= CU.list.length) { if (d < 0) cuGo(CU.list.length - 1); return; }
    CU.s += d; if (CU.s >= cuCount()) return cuGo(CU.g + 1); if (CU.s < 0) return cuGo(CU.g - 1); cuDraw();
  }
  function cuBar(x) { var i = CU.bars.children[CU.s]; if (i) i.firstChild.style.transform = "scaleX(" + Math.min(1, x) + ")"; }
  function cuTimer(ms) { clearTimeout(CU.t); CU.len = ms; CU.left = ms; CU.at = Date.now(); if (!document.hidden) cuRun(); else CU.stop = true; }
  function cuRun() { CU.at = Date.now(); var i = CU.bars.children[CU.s]; if (i) { i = i.firstChild; i.style.transition = "none"; i.style.transform = "scaleX(" + (1 - CU.left / CU.len) + ")"; void i.offsetWidth; i.style.transition = "transform " + CU.left + "ms linear"; i.style.transform = "scaleX(1)"; } CU.t = setTimeout(function () { cuStep(1); }, CU.left); }
  function cuPause() { if (CU.stop) return; CU.stop = true; if (CU.clip) CU.v.pause(); else if (CU.left) { clearTimeout(CU.t); CU.left = Math.max(1, CU.left - (Date.now() - CU.at)); var i = CU.bars.children[CU.s]; if (i) { i.firstChild.style.transition = "none"; cuBar(1 - CU.left / CU.len); } } }
  function cuResume() { if (!CU.stop) return; CU.stop = false; if (!CU.on) return; if (CU.clip) cuPlay(); else if (CU.left) cuRun(); }
  function cuPlay() { var p = CU.v.play(); if (p && p.catch) p.catch(function () { if (!CU.v.muted) { CU.v.muted = true; CU.v.play().catch(function () {}); } }); }
  function cuTouch(b) {
    var d = null; ["touchstart", "touchmove", "touchend", "touchcancel"].forEach(function (k) { b.addEventListener(k, function (e) { e.stopPropagation(); }, { passive: true }); });   // never a page swipe
    b.addEventListener("pointerdown", function (e) { if (e.target.closest("button,a") || !e.isPrimary) return; d = { x: e.clientX, y: e.clientY, t: Date.now() }; cuPause(); });
    b.addEventListener("pointerup", function (e) {
      if (!d) return; var x = e.clientX - d.x, y = e.clientY - d.y, held = Date.now() - d.t > 350; d = null;
      if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y)) { CU.stop = false; return cuGo(CU.g + (x < 0 ? 1 : -1)); } if (y > 90) { CU.stop = false; return cuClose(); }
      if (held || Math.abs(x) + Math.abs(y) > 14) return cuResume(); CU.stop = false; var r = b.getBoundingClientRect(); cuStep(e.clientX - r.left < r.width * 0.3 ? -1 : 1);
    });
    b.addEventListener("pointercancel", function () { if (d) { d = null; cuResume(); } });
  }
  function cuImg(u, next, none) { var i = document.createElement("img"); i.alt = ""; i.addEventListener("error", function () { if (next && next !== i.src) { i.src = next; next = ""; } else { i.remove(); if (none) none(); } }); i.src = u; return i; }
  function cuScore(g, a, h) {
    var w = el("div", "cu-sc"); cuSides(g).forEach(function (sd) { var me = sd === "away" ? a : h, op = sd === "away" ? h : a, r = el("div", me < op ? "lo" : ""); r.appendChild(cuBadge(g, sd)); r.appendChild(el("b", null, dvShort(g[sd]))); r.appendChild(el("strong", null, String(me))); w.appendChild(r); }); return w;
  }
  function cuDraw() {
    clearTimeout(CU.t); CU.clip = null; CU.left = 0; CU.stop = false; CU.v.pause(); var end = CU.g >= CU.list.length, g = CU.list[CU.g], c = end ? null : cuLoad(CU.g); if (!end && c.ok) cuLoad(CU.g + 1);
    var S = CU.st, tx = el("div", "cu-tx"); S.textContent = ""; S.className = "cu-st"; CU.hd.textContent = ""; CU.bars.textContent = ""; CU.dots.textContent = ""; cuSnd();
    CU.list.forEach(function (x, i) { var b = el("button", i === CU.g ? "on" : i < CU.g ? "was" : ""); b.type = "button"; b.setAttribute("aria-label", dvShort(x.away) + " at " + dvShort(x.home)); b.appendChild(el("i")); b.addEventListener("click", function () { cuGo(i); }); CU.dots.appendChild(b); });
    CU.nx.textContent = end ? "Start over" : CU.g === CU.list.length - 1 ? "Finish" : "Next game"; CU.snd.hidden = end; if (end) return cuEnd(S);
    CU.hd.appendChild(cuLg(g)); CU.hd.appendChild(el("span", null, (c.ok && c.name) || (dvSoc(g.league) ? dvShort(g.home) + " vs " + dvShort(g.away) : dvShort(g.away) + " at " + dvShort(g.home))));
    if (!c.ok) { S.classList.add("wait"); S.appendChild(el("p", null, "Loading the game\u2026")); return; }
    for (var i = 0, n = cuCount(); i < n; i++) { var s = el("i"); s.appendChild(el("i")); if (i < CU.s) s.firstChild.style.transform = "scaleX(1)"; CU.bars.appendChild(s); }
    cuMark(g); S.style.setProperty("--c1", nlHex(g.awayColor) || "transparent"); S.style.setProperty("--c2", nlHex(g.homeColor) || "transparent");
    var k = c.clips[CU.s - 1];
    if (CU.s === 0) {
      var ph = el("div", "cu-ph" + (c.pic && c.pic.big ? " big" : "")), logos = function () { ph.className = "cu-ph no"; cuSides(g).forEach(function (sd) { ph.appendChild(cuBadge(g, sd)); }); };
      if (c.pic) ph.appendChild(cuImg(c.pic.big ? c.pic.u.replace(/_\d+x\d+_\d+-\d+\.jpg$/, "_1296x729_16-9.jpg") : c.pic.u, c.pic.u, logos)); else logos(); S.appendChild(ph);
      tx.appendChild(el("h2", null, c.title)); tx.appendChild(cuScore(g, c.sc.away, c.sc.home)); S.appendChild(tx); cuTimer(7000);
    } else if (k) {
      S.classList.add("clip"); var f = el("div", "cu-v"); f.appendChild(CU.v); var no = el("p", "cu-no", "This clip won't play here."); no.hidden = true; f.appendChild(no); S.appendChild(f);
      if (k.p) tx.appendChild(el("p", "cu-k", k.p.when)); tx.appendChild(el("h2", null, k.v.h)); if (k.p) tx.appendChild(cuScore(g, k.p.a, k.p.h));
      if (k.v.web) { var a = el("a", "cu-a", "Open on ESPN"); a.href = k.v.web; a.target = "_blank"; a.rel = "noopener"; a.addEventListener("click", function (e) { if (inApp()) { e.preventDefault(); nativePost({ t: "open", url: k.v.web }); } }); tx.appendChild(a); } S.appendChild(tx);
      CU.v.poster = k.v.th || ""; CU.v.muted = cuMuted(); CU.v.src = k.v.mp4; CU.clip = k; if (document.hidden) CU.stop = true; else cuPlay();
    } else {
      var x = c.star, sd = x.sd || "home", t = el("div", "cu-who"), hd = qlHead(g, x.id); t.style.setProperty("--c1", nlHex(g[sd + "Color"]) || "var(--raise)"); if (hd) t.appendChild(cuImg(hd)); S.appendChild(t);
      tx.appendChild(el("p", "cu-k", "Best player, by Box Office")); tx.appendChild(el("h2", null, x.name)); tx.appendChild(el("p", null, [x.pos, dvShort(g[sd])].filter(Boolean).join(" \u00b7 ")));
      var nb = el("div", "cu-n"); x.line.split(" \u00b7 ").slice(0, 3).forEach(function (l) { var m = /^([\d.,\/:+-]+) (.+)$/.exec(l), d = el("div"); d.appendChild(el("b", null, m ? m[1] : l)); d.appendChild(el("span", null, m ? m[2] : "")); nb.appendChild(d); }); tx.appendChild(nb); S.appendChild(tx); cuTimer(7000);
    }
  }
  function cuEnd(S) {
    S.classList.add("end"); var w = el("div", "cu-tx"), t = todayInHome(), day = CU.day === t ? shiftDate(t, 1) : t, nx = dvBigs(day).filter(function (o) { return dvState(o) === "pre"; }).sort(function (a, b) { return a.ms - b.ms; }).slice(0, 5); w.appendChild(el("h2", null, "You're caught up"));
    if (nx.length) { w.appendChild(el("p", null, (day === t ? "Today" : "Tomorrow") + "'s big games")); nx.forEach(function (o) { var g = o.game || o.rg, r = el("div", "cu-x"), m = el("span"); cuSides(g).forEach(function (sd) { r.appendChild(cuBadge(g, sd)); }); m.appendChild(el("b", null, dvSoc(g.league) ? dvShort(g.home) + " vs " + dvShort(g.away) : dvShort(g.away) + " at " + dvShort(g.home))); m.appendChild(el("small", null, [(LEAGUES[g.league] || {}).tag, cuName(g.note)].filter(Boolean).join(" \u00b7 "))); r.appendChild(m); r.appendChild(el("strong", null, timeText(g.start))); w.appendChild(r); }); }
    w.appendChild(dvBtn("Make picks", "", true, function () { cuClose(); dv.lg = ""; dv.tab = "play"; renderNews(true); window.scrollTo(0, 0); })); S.appendChild(w);
  }

  // ----- Settings > Look and text size > Slate Labs -----
  var cuSettings0 = renderSettings;
  renderSettings = function () { cuSettings0(); cuRow(); };
  function cuRow() {
    var box = $("l5-set"), sw = $("cu-sw"); if (!box) return;   // only the admin account has the Slate Labs card
    if (!sw) {
      var r = el("div", "l5-set-r"), tx = el("div", "l5-set-t"); tx.appendChild(el("b", null, "Catch Up stories")); tx.appendChild(el("p", "hint", "A card on top of Explore that plays the day's finished games like stories: the score, the big plays and the best player."));
      sw = el("button", "switch"); sw.type = "button"; sw.id = "cu-sw"; sw.setAttribute("role", "switch"); sw.setAttribute("aria-label", "Catch Up stories"); sw.appendChild(el("span", "knob"));
      sw.addEventListener("click", function () { var on = !cuPref(); try { if (on) localStorage.setItem("slate-labs-catch", "1"); else localStorage.removeItem("slate-labs-catch"); } catch (e) {} cuRow(); toast(on ? "Catch Up is on top of Explore" : "Catch Up is off"); });
      r.appendChild(tx); r.appendChild(sw); box.appendChild(r);
    }
    sw.setAttribute("aria-checked", cuPref() ? "true" : "false");
  }
