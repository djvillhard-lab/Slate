  // ===== Best plays of the day (4.49.0) =====
  // DJ, Dec 31, 2026: "Slate builds a series of the best plays from the previous day, users watch them all and rank their favorites. Get
  // this working for me and then I'll approve before we release it". Until he does, only the admin account sees it (bpOn here, FOR_ALL in
  // worker/best-plays.js). Opened from the bell: watch the plays full screen like stories, like the good ones, then pick up to
  // five in order from a list with each play's picture, and see how everyone's rankings add up. Notes: docs/pages/best-plays.md.
  var BP = { d: null, at: 0, busy: false, on: false, i: 0, mode: "", pick: [], t: 0 }, BP_MAX = 5;
  // small pieces kept from Catch Up stories, which this replaced (DJ had it removed Jan 1, 2027)
  function cuSides(g) { return dvSoc(g.league) ? ["home", "away"] : ["away", "home"]; }
  function cuBadge(g, sd) { return badgeFor(abbr(g, sd), g[sd], nlHex(g[sd + "Color"])); }
  function cuImg(u, next, none) { var i = document.createElement("img"); i.alt = ""; i.addEventListener("error", function () { if (next && next !== i.src) { i.src = next; next = ""; } else { i.remove(); if (none) none(); } }); i.src = u; return i; }
  function cuLg(g) { return el("span", "dv-lg", (LEAGUES[g.league] || {}).tag || dvLgName(g.league)); }
  function cuName(n) { return String(n || "").replace(/\s+(presented|pres\.?) by .*$/i, "").replace(/^College Football Playoff /i, "CFP "); }   // the event without its sponsor line
  ["slate-labs-catch", "slate-cu", "slate-cu-sound"].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
  function bpOn() { return !!BP && isAdmin() && !!slatePass(); }   // BP: the bell can ask while the app is still starting
  function bpPost(body, done) {
    body.pass = slatePass();
    fetch("/api/best-plays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (j) { done(j && j.ok ? j : null, j && j.error); }, function () { done(null, "Couldn't reach Slate's server. Try again."); });
  }
  // asked when the bell is drawn on the slate or its list is opened (bellPicks), at most every 10 minutes; a failed ask waits a minute
  function bpLoad() {
    if (!bpOn() || BP.busy || Date.now() - BP.at < (BP.d ? 600000 : 60000)) return; BP.busy = true;
    bpPost({ action: "get" }, function (j) { BP.busy = false; BP.at = Date.now(); if (!j || BP.on) return; BP.d = j; bellPaint(); });
  }
  // what this phone remembers of a series: the plays seen, the ones liked, and a ranking not saved yet
  function bpMem() { try { var x = JSON.parse(localStorage.getItem("slate-bp") || "null"); if (x && BP.d && x.day === BP.d.day && (x.fresh || "") === (BP.d.fresh || "")) return { seen: x.seen || [], fav: x.fav || [], pick: x.pick || [] }; } catch (e) {} return { seen: [], fav: [], pick: [] }; }
  function bpKeep(m) { try { localStorage.setItem("slate-bp", JSON.stringify({ day: BP.d.day, fresh: BP.d.fresh || "", seen: m.seen, fav: m.fav, pick: m.pick })); } catch (e) {} }
  function bpPlays() { return (BP.d && BP.d.plays) || []; }
  function bpList() { return BP.from === "pool" ? BP.show : bpPlays(); }   // what Previous and Next go through
  function bpPlay(id) { return bpPlays().filter(function (p) { return p.id === id; })[0]; }
  function bpYest() { return BP.d.day === shiftDate(todayInHome(), -1); }
  function bpDay(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" }); }
  function bpTh(p) { var t = el("span", "bp-th"), i; if (/^https:/.test(p.th || "")) { i = cuImg("data:,"); i.loading = "lazy"; i.src = p.th; t.appendChild(i); } return t; }
  // the game in Slate's own shape, for the badges and the score rows
  function bpG(p) { return { league: p.lg, away: p.a.n, home: p.h_.n, awayShort: p.a.s, homeShort: p.h_.s, awayAbbr: p.a.ab, homeAbbr: p.h_.ab, awayColor: p.a.c, homeColor: p.h_.c, start: p.start, note: p.note }; }
  // the top play so far: most points, then most first places
  function bpOrder() { var by = (BP.d.all || {}).by || {}; return bpPlays().filter(function (p) { return by[p.id]; }).sort(function (x, y) { return by[y.id][0] - by[x.id][0] || by[y.id][1] - by[x.id][1]; }); }

  // the bell's message (231-bell.js): up from the moment a new set is out for the day; once you've ranked it, it opens the ranking.
  // It is the only way in: DJ had the card taken off Explore (Jan 1, 2027)
  function bpBell() {
    if (!bpOn() || !bpPlays().length) return null;
    var P = bpPlays(), m = bpMem(), left = P.filter(function (p) { return m.seen.indexOf(p.id) === -1; }).length, done = BP.d.mine.length > 0, top = done && (bpOrder()[0] || bpPlay(BP.d.mine[0]));
    return { day: BP.d.day, done: done, t: (bpYest() ? "Yesterday's best plays" : "Best plays, " + bpDay(BP.d.day)) + (done ? "" : " are ready"),
      s: top ? (BP.d.all.n > 1 ? "No. 1 so far: " : "Your No. 1: ") + top.h : left === P.length ? P.length + " plays to watch, then pick your top five." : left ? left + " of " + P.length + " left to watch." : "You've seen them all. Pick your top five.",
      go: function () { bpOpen(done ? "res" : left ? "play" : "rank"); } };
  }

  // ----- DJ picks a day's ten himself, from every clip of the day (Jan 1, 2027: "Let me pick clips today for yesterday") -----
  // BP.pool = the server's answer; BP.lg = the filter; slate-bp-pool on the phone keeps the choices and what was watched until they're saved
  function bpPoolBell() {
    if (!bpOn() || !BP.d || !BP.d.choose || !bpPlays().length) return null; var n = bpPMem().pick.length, t = bpYest() ? "yesterday's" : bpDay(BP.d.day) + "'s";
    return { day: BP.d.day, t: "Pick " + t + " best plays yourself", s: BP.d.choose === 2 ? "Your picks are in. Tap to change them." : n ? n + " picked so far. Tap to keep going." : "Watch any clip from the day and choose up to ten.", go: bpPool };
  }
  function bpPMem() { try { var x = JSON.parse(localStorage.getItem("slate-bp-pool") || "null"); if (x && BP.d && x.day === BP.d.day) return { pick: x.pick || [], seen: x.seen || [], on: !!x.on }; } catch (e) {} return { pick: [], seen: [], on: false }; }
  function bpPKeep(m) { try { localStorage.setItem("slate-bp-pool", JSON.stringify({ day: BP.d.day, pick: m.pick, seen: m.seen, on: true })); } catch (e) {} }
  function bpPool() {
    bpOpen("pool"); if (!BP.on || BP.pool && BP.pool.day === BP.d.day) return;
    bpPost({ action: "pool", day: BP.d.day }, function (j, err) {
      if (!BP.on || BP.mode !== "pool") return; if (!j) { bpClose(); return toast(err || "Couldn't load the clips. Try again."); }
      j.clips.forEach(function (c) { var g = j.games[c.ev]; ["lg", "start", "note", "a", "h_", "fin"].forEach(function (k) { c[k] = g[k]; }); });
      BP.pool = j; var m = bpPMem(); if (!m.on && j.mine.length) { m.pick = j.mine.slice(); bpPKeep(m); } bpDraw();
    });
  }
  function bpPIn(c, f) { var J = BP.pool; return f === "sug" ? J.claude.indexOf(c.id) !== -1 || J.rules.indexOf(c.id) !== -1 : f === "mine" ? bpPMem().pick.indexOf(c.id) !== -1 : c.lg === f; }
  function bpPToggle(id) { var m = bpPMem(), k = m.pick.indexOf(id); if (k !== -1) m.pick.splice(k, 1); else if (m.pick.length >= 10) { toast("That's ten. Take one off first."); return; } else m.pick.push(id); bpPKeep(m); }
  function bpPDraw() {
    var J = BP.pool, w = el("div", "cu-tx"); BP.st.classList.add("list"); BP.hd.appendChild(el("h2", null, "Pick the ten")); BP.st.appendChild(w);
    if (!J) { w.appendChild(el("p", null, "Loading the day's clips\u2026")); return; }
    BP.lg = BP.lg || "sug"; var m = bpPMem(), lgs = []; J.clips.forEach(function (c) { if (lgs.indexOf(c.lg) === -1) lgs.push(c.lg); });
    lgs.sort(function (a, b) { var o = ["nfl", "ncaaf", "nba", "nhl"], x = o.indexOf(a), y = o.indexOf(b); return (x < 0 ? 9 : x) - (y < 0 ? 9 : y); });
    var fl = el("div", "bp-fl"); [["sug", "Suggested"], ["mine", "Your picks"]].concat(lgs.map(function (l) { return [l, (LEAGUES[l] || {}).tag || dvLgName(l)]; })).forEach(function (f) {
      var b = bpBtn(f[1] + " " + J.clips.filter(function (c) { return bpPIn(c, f[0]); }).length, function () { BP.lg = f[0]; bpDraw(); }); b.setAttribute("aria-pressed", BP.lg === f[0] ? "true" : "false"); b.dataset.f = f[0]; fl.appendChild(b); }); w.appendChild(fl);
    w.appendChild(el("p", null, BP.lg === "sug" ? "What Slate's two pickers chose. Tap a play to add it, or its picture to watch it." : BP.lg === "mine" ? "These become the day's set." : "Plays with more to them first, then the ordinary ones."));
    BP.show = J.clips.filter(function (c) { return bpPIn(c, BP.lg); }); if (!BP.show.length) w.appendChild(el("p", "bp-tell", "Nothing here yet."));
    var save = bpBtn("", function () {
      if (BP.saving) return; var r = bpPMem().pick.slice(); BP.saving = true; save.disabled = true; save.textContent = "Saving\u2026";
      bpPost({ action: "choose", day: BP.d.day, r: r }, function (j, err) { BP.saving = false; if (!j) { toast(err || "Couldn't save your plays. Try again."); if (BP.on && BP.mode === "pool") mark(); return; }
        BP.d.plays = j.plays; BP.d.mine = []; BP.d.all = BP.d.friends = undefined; BP.d.choose = 2; BP.pick = []; var q = bpMem(); q.pick = []; bpKeep(q); toast("Saved. Now rank your top five."); if (BP.on) { BP.mode = "rank"; bpDraw(); } });
    }, "bp-next"), rows = [];
    var mark = function () { var p = bpPMem().pick; rows.forEach(function (x) { var on = p.indexOf(x.id) !== -1; x.r.classList.toggle("on", on); x.n.textContent = on ? "\u2713" : ""; x.r.querySelector(".bp-t").setAttribute("aria-pressed", on ? "true" : "false"); });
      var mb = fl.querySelector('[data-f="mine"]'); mb.textContent = "Your picks " + p.length; save.disabled = p.length < 5; save.textContent = p.length < 5 ? "Pick " + (5 - p.length) + " more" : "Save these " + p.length; };
    BP.show.forEach(function (c) {
      var by = [J.claude.indexOf(c.id) !== -1 && "New picker", J.rules.indexOf(c.id) !== -1 && "Old rules"].filter(Boolean).join(" and "), n = el("span", "bp-n");
      var r = bpRow(c, function () { bpPToggle(c.id); mark(); }, [by, m.seen.indexOf(c.id) !== -1 && "Watched"].filter(Boolean).join(" \u00b7 ")); r.querySelector(".bp-t").appendChild(n); rows.push({ id: c.id, n: n, r: r }); w.appendChild(r);
    });
    BP.ft.appendChild(el("span", "bp-gap")); BP.ft.appendChild(save); mark();
  }

  // ----- full screen: the plays, the ranking, the results -----
  function bpOpen(mode) {
    if (BP.on || !BP.d) return; BP.on = true; BP.mode = mode; BP.view = state.view; var m = bpMem(), P = bpPlays();
    BP.i = Math.max(0, P.findIndex(function (p) { return m.seen.indexOf(p.id) === -1; })); BP.pick = BP.from = ""; BP.y = 0; BP.pick = (BP.d.mine.length ? BP.d.mine : m.pick).filter(bpPlay).slice(0, BP_MAX);
    var b = BP.box = el("div", "cu bp"); b.id = "bp"; b.tabIndex = -1; b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true"); b.setAttribute("aria-label", "Best plays");
    BP.st = el("div", "cu-st"); BP.bars = el("div", "cu-bars"); BP.hd = el("div", "cu-hd"); BP.ft = el("div", "cu-ft"); [BP.st, BP.bars, BP.hd, BP.ft].forEach(function (x) { b.appendChild(x); }); b.appendChild(bpBtn("Close", bpClose, "bp-x"));   // top right; Like in the left corner, then Previous and Next on the right (DJ, Jan 1, 2027)
    // one video for every clip: iOS lets it start by itself once a tap has started it
    var v = BP.v = document.createElement("video"); v.playsInline = true; v.setAttribute("playsinline", ""); v.controls = true; v.preload = "auto"; v.muted = bpQuiet();
    v.addEventListener("volumechange", function () { if (BP.held && v.muted) return; BP.held = false; try { localStorage.setItem("slate-bp-sound", v.muted ? "0" : "1"); } catch (e) {} bpAudio(); });
    v.addEventListener("timeupdate", function () { var i = BP.bars.children[BP.i]; if (BP.mode === "play" && v.duration && i) i.firstChild.style.transform = "scaleX(" + Math.min(1, v.currentTime / v.duration) + ")"; });
    v.addEventListener("ended", function () { if (BP.mode === "play") bpStep(1); });
    v.addEventListener("error", function () { var n = BP.st.querySelector(".cu-no"); if (BP.mode === "play" && v.getAttribute("src") && n) n.hidden = false; });
    document.body.appendChild(b); document.documentElement.classList.add("cu-on"); bpTouch(b); b.focus({ preventScroll: true });
    BP.key = function (e) { if (e.key === "Escape") bpClose(); else if (e.target === v) return; else if (BP.mode === "play" && e.key === "ArrowRight") bpStep(1); else if (BP.mode === "play" && e.key === "ArrowLeft") bpStep(-1); }; document.addEventListener("keydown", BP.key);
    BP.vis = function () { if (BP.mode !== "play") return; if (document.hidden) { BP.was = !v.paused; v.pause(); } else if (BP.was) bpGo(); }; document.addEventListener("visibilitychange", BP.vis);
    BP.watch = setInterval(function () { if (state.view !== BP.view) { BP.from = ""; bpClose(); } }, 500);   // the iPhone app's own buttons can change the page under it
    bpDraw();
  }
  function bpClose() {   // a clip from the list of every clip closes back to that list
    if (!BP.on) return; if (BP.from === "pool") { BP.mode = "pool"; return bpDraw(); } BP.on = BP.held = false; clearInterval(BP.watch); bpAudio(); BP.v.pause(); BP.v.removeAttribute("src"); BP.v.load();
    document.removeEventListener("keydown", BP.key); document.removeEventListener("visibilitychange", BP.vis); document.documentElement.classList.remove("cu-on"); BP.box.remove();
    bellPaint();
  }
  // Sound (DJ, Jan 1, 2027: "I also have no sound on the clips"): on from the first clip, since the tap on Watch starts it. The player's own sound
  // button turns it off or on, and that stays for every clip after. If iOS refuses to start a clip with sound, it starts muted (held) instead.
  function bpQuiet() { try { return localStorage.getItem("slate-bp-sound") === "0"; } catch (e) { return false; } }
  function bpAudio() { try { if (navigator.audioSession) navigator.audioSession.type = BP.on && !BP.v.muted ? "playback" : "auto"; } catch (e) {} }   // heard with the silent switch on, like other video apps
  function bpGo() {
    bpAudio(); var p = BP.v.play(); if (p && p.catch) p.catch(function (e) { if (!BP.on || !e || e.name !== "NotAllowedError" || BP.v.muted) return; BP.held = true; BP.v.muted = true; BP.v.play().catch(function () {}); });
  }
  function bpStep(d) { if (BP.from && BP.from !== "pool") { BP.mode = BP.from; return bpDraw(); } var n = BP.i + d; if (n < 0) { BP.v.currentTime = 0; return bpGo(); } if (n >= bpList().length) { if (BP.from) return bpClose(); BP.mode = BP.d.mine.length ? "res" : "rank"; return bpDraw(); } BP.i = n; bpDraw(); }
  function bpTouch(b) {
    var d = null; ["touchstart", "touchmove", "touchend", "touchcancel"].forEach(function (k) { b.addEventListener(k, function (e) { e.stopPropagation(); }, { passive: true }); });   // never a page swipe
    // the video is the phone's normal player, so nothing here takes its touches; beside it, a swipe changes plays and a swipe down closes
    b.addEventListener("pointerdown", function (e) { if (BP.mode !== "play" || e.target.closest("button,a,.cu-v") || !e.isPrimary) return; d = { x: e.clientX, y: e.clientY }; });
    b.addEventListener("pointerup", function (e) { if (!d) return; var x = e.clientX - d.x, y = e.clientY - d.y; d = null; if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y)) bpStep(x < 0 ? 1 : -1); else if (y > 90) bpClose(); });
    b.addEventListener("pointercancel", function () { d = null; });
  }
  function bpBtn(t, fn, cls) { var x = el("button", "cu-b" + (cls ? " " + cls : ""), t); x.type = "button"; x.addEventListener("click", fn); return x; }
  function bpDraw() {
    if (BP.mode !== "play") BP.from = ""; BP.v.pause(); [BP.st, BP.bars, BP.hd, BP.ft].forEach(function (x) { x.textContent = ""; }); BP.st.className = "cu-st";
    BP.box.querySelector(".bp-x").textContent = BP.from === "pool" ? "Back" : "Close";
    if (BP.mode === "play") bpClip(); else { if (BP.mode === "pool") bpPDraw(); else if (BP.mode === "rank") bpRank(); else bpRes(); BP.st.scrollTop = BP.y; BP.y = 0; }
  }
  function bpClip() {
    var pool = BP.from === "pool", P = bpList(), p = P[BP.i], g = bpG(p), m = pool ? bpPMem() : bpMem(), S = BP.st, tx = el("div", "cu-tx"), at = p.sa !== undefined;
    if (m.seen.indexOf(p.id) === -1) { m.seen.push(p.id); (pool ? bpPKeep : bpKeep)(m); }
    if (!pool) P.forEach(function (x, i) { var s = el("i"); s.appendChild(el("i")); if (i < BP.i) s.firstChild.style.transform = "scaleX(1)"; BP.bars.appendChild(s); });
    BP.hd.appendChild(cuLg(g)); BP.hd.appendChild(el("span", null, cuName(p.note) || (dvSoc(p.lg) ? p.h_.s + " vs " + p.a.s : p.a.s + " at " + p.h_.s)));
    S.classList.add("clip"); var f = el("div", "cu-v"), no = el("p", "cu-no", "This clip won't play here."); no.hidden = true; f.appendChild(BP.v); f.appendChild(no); S.appendChild(f);
    tx.appendChild(el("p", "cu-k", "Play " + (BP.i + 1) + " of " + P.length + (at ? " \u00b7 " + p.when : ""))); tx.appendChild(el("h2", null, p.h)); if (p.say || p.why) tx.appendChild(el("p", "bp-why", (p.say || p.why).replace(/(\d)-(\d)/g, "$1\u2011$2")));
    var fin = el("p", "bp-fin"); cuSides(g).forEach(function (sd, i) { var t = sd === "away" ? p.a : p.h_; if (i) fin.appendChild(el("i", null, "\u00b7")); fin.appendChild(cuBadge(g, sd)); fin.appendChild(el("b", null, t.s + " " + t.p)); }); fin.appendChild(el("span", null, p.fin)); tx.appendChild(fin); S.appendChild(tx);
    var pv = bpBtn("Previous", function () { bpStep(-1); }); pv.disabled = !BP.i;
    if (pool) { var pk = bpBtn("", function () { bpPToggle(p.id); pm(); }, "bp-heart"), pm = function () { var on = bpPMem().pick.indexOf(p.id) !== -1; pk.textContent = on ? "\u2713 Picked" : "+ Pick"; pk.setAttribute("aria-pressed", on ? "true" : "false"); }; pm(); [pk, el("span", "bp-gap"), pv, bpBtn(BP.i === P.length - 1 ? "Done" : "Next", function () { bpStep(1); }, "bp-next")].forEach(function (x) { BP.ft.appendChild(x); }); }
    else {
    var h = bpBtn("", function () { var q = bpMem(), k = q.fav.indexOf(p.id); if (k !== -1) q.fav.splice(k, 1); else q.fav.push(p.id); bpKeep(q); heart(); }, "bp-heart"), heart = function () { var on = bpMem().fav.indexOf(p.id) !== -1; h.textContent = on ? "\u2665 Liked" : "\u2661 Like"; h.setAttribute("aria-pressed", on ? "true" : "false"); }; heart(); BP.ft.appendChild(h); BP.ft.appendChild(el("span", "bp-gap")); if (!BP.from) BP.ft.appendChild(pv);
    BP.ft.appendChild(bpBtn(BP.from ? "Back to list" : BP.i === P.length - 1 ? (BP.d.mine.length ? "Ranking" : "Pick top 5") : "Next", function () { bpStep(1); }, "bp-next"));
    }
    BP.v.poster = p.th || ""; BP.v.src = p.mp4; if (!document.hidden) bpGo();
  }
  // one play in a list: its picture (tap to watch it again, then back here), the headline, and enough about the moment to remember it by
  function bpRow(p, tap, label) {
    var r = el("div", "bp-row"), w = el("button", "bp-w"), t = el(tap ? "button" : "div", "bp-t"), g = bpG(p), th = bpTh(p), sd = cuSides(g).map(function (k) { var x = k === "away" ? p.a : p.h_; return x.s + " " + x.p; }); w.type = "button"; w.setAttribute("aria-label", "Watch again: " + p.h);
    if (!th.firstChild) { th.classList.add("no"); cuSides(g).forEach(function (k) { th.appendChild(cuBadge(g, k)); }); } th.appendChild(el("i", "bp-pl")); w.appendChild(th);
    w.addEventListener("click", function () { BP.y = BP.st.scrollTop; BP.from = BP.mode; BP.i = bpList().indexOf(p); BP.mode = "play"; bpDraw(); });
    t.appendChild(el("b", null, p.h)); var tell = [p.say || p.why, p.when].filter(Boolean).join(" \u00b7 "); if (tell) t.appendChild(el("small", "bp-tell", tell.replace(/(\d)-(\d)/g, "$1\u2011$2"))); t.appendChild(el("small", null, (LEAGUES[p.lg] || {}).tag + " \u00b7 " + sd.join(", "))); if (label) t.appendChild(el("small", "bp-pts", label));
    if (tap) { t.type = "button"; t.addEventListener("click", tap); } r.appendChild(w); r.appendChild(t); return r;
  }
  function bpRank() {
    BP.st.classList.add("list"); var w = el("div", "cu-tx"); BP.hd.appendChild(el("h2", null, "Pick your top plays")); w.appendChild(el("p", null, "Tap your No. 1 first, then up to four more. Tap a picture to watch it again.")); BP.st.appendChild(w);
    var rows = [], save = bpBtn("", function () {
      if (!BP.pick.length || BP.saving) return; BP.saving = true; save.disabled = true; save.textContent = "Saving\u2026";
      bpPost({ action: "rank", day: BP.d.day, r: BP.pick }, function (j, err) { BP.saving = false; if (!j) { toast(err || "Couldn't save your ranking. Try again."); if (BP.on && BP.mode === "rank") mark(); return; } BP.d.mine = j.mine; BP.d.all = j.all; BP.d.friends = j.friends; if (BP.on) { BP.mode = "res"; bpDraw(); } });
    }, "bp-next");
    var mark = function () { rows.forEach(function (x) { var k = BP.pick.indexOf(x.p.id); x.n.textContent = k === -1 ? "" : String(k + 1); x.r.classList.toggle("on", k !== -1); x.r.querySelector(".bp-t").setAttribute("aria-pressed", k === -1 ? "false" : "true"); }); save.disabled = !BP.pick.length; save.textContent = BP.pick.length ? "Save my top " + BP.pick.length : "Save"; };
    var add = function (p) {
      var n = el("span", "bp-n"), r = bpRow(p, function () { var k = BP.pick.indexOf(p.id); if (k !== -1) BP.pick.splice(k, 1); else if (BP.pick.length >= BP_MAX) return toast("That's five. Tap one to take it off first."); else BP.pick.push(p.id); var q = bpMem(); q.pick = BP.pick.slice(); bpKeep(q); mark(); });
      r.querySelector(".bp-t").appendChild(n); rows.push({ p: p, n: n, r: r }); w.appendChild(r);
    }, liked = bpMem().fav, L = bpPlays().filter(function (p) { return liked.indexOf(p.id) !== -1; }), O = bpPlays().filter(function (p) { return liked.indexOf(p.id) === -1; });
    if (L.length) w.appendChild(el("h3", "bp-h", "You liked")); L.forEach(add); if (L.length && O.length) w.appendChild(el("h3", "bp-h", "The rest")); O.forEach(add);
    BP.ft.appendChild(el("span", "bp-gap")); BP.ft.appendChild(save); mark();
  }
  function bpRes() {
    BP.st.classList.add("list"); var A = BP.d.all || { n: 0, by: {} }, O = bpOrder(), w = el("div", "cu-tx"), solo = A.n < 2; BP.hd.appendChild(el("h2", null, solo ? "Your ranking" : "Everyone's ranking"));
    w.appendChild(el("p", null, solo ? "You're the first to rank this set. It adds up with everyone else's as they come in." : A.n + " people so far. A first place is worth 5 points, a fifth place 1."));
    O.forEach(function (p, i) {
      var k = BP.d.mine.indexOf(p.id), b = A.by[p.id], fr = (BP.d.friends || []).filter(function (f) { return f.r.indexOf(p.id) !== -1; }).map(function (f) { return f.n + " No. " + (f.r.indexOf(p.id) + 1); });
      var r = bpRow(p, null, solo ? "" : [b[0] + (b[0] === 1 ? " point" : " points"), k === -1 ? "" : "You No. " + (k + 1)].concat(fr).filter(Boolean).join(" \u00b7 ")); r.insertBefore(el("span", "bp-n", String(i + 1)), r.firstChild); r.classList.add("res"); w.appendChild(r);
    });
    BP.st.appendChild(w); BP.ft.appendChild(el("span", "bp-gap")); BP.ft.appendChild(bpBtn("Watch again", function () { BP.i = 0; BP.mode = "play"; bpDraw(); })); BP.ft.appendChild(bpBtn("Change", function () { BP.pick = BP.d.mine.slice(); BP.mode = "rank"; bpDraw(); }, "bp-next"));
  }
