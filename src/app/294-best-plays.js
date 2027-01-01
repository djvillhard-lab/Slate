  // ===== Best plays of the day (4.49.0) =====
  // DJ, Dec 31, 2026: "Slate builds a series of the best plays from the previous day, users watch them all and rank their favorites. Get
  // this working for me and then I'll approve before we release it". Until he does, only the admin account sees it (bpOn here, FOR_ALL in
  // worker/best-plays.js). A card on top of Explore: watch the plays full screen like stories, tap the heart on the good ones, put up to
  // five in order, then see how everyone's rankings add up. Uses Catch Up's look and pieces (293-catch-up.js). Notes: docs/pages/best-plays.md.
  var BP = { d: null, at: 0, busy: false, on: false, i: 0, mode: "", pick: [], t: 0 }, BP_MAX = 5;
  function bpOn() { return isAdmin() && !!slatePass(); }
  function bpPost(body, done) {
    body.pass = slatePass();
    fetch("/api/best-plays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (j) { done(j && j.ok ? j : null, j && j.error); }, function () { done(null, "Couldn't reach Slate's server. Try again."); });
  }
  // asked when Explore is opened, at most every 10 minutes; a failed ask waits a minute
  function bpLoad() {
    if (BP.busy || Date.now() - BP.at < (BP.d ? 600000 : 60000)) return; BP.busy = true;
    bpPost({ action: "get" }, function (j) { BP.busy = false; BP.at = Date.now(); if (!j || BP.on) return; var was = JSON.stringify(BP.d); BP.d = j; if (JSON.stringify(j) !== was && state.view === "news") keepScroll(renderNews); });
  }
  // what this phone remembers of a series: the plays seen and the hearts, in the order they were tapped
  function bpMem() { try { var x = JSON.parse(localStorage.getItem("slate-bp") || "null"); if (x && BP.d && x.day === BP.d.day) return { seen: x.seen || [], fav: x.fav || [] }; } catch (e) {} return { seen: [], fav: [] }; }
  function bpKeep(m) { try { localStorage.setItem("slate-bp", JSON.stringify({ day: BP.d.day, seen: m.seen, fav: m.fav })); } catch (e) {} }
  function bpPlays() { return (BP.d && BP.d.plays) || []; }
  function bpPlay(id) { return bpPlays().filter(function (p) { return p.id === id; })[0]; }
  function bpYest() { return BP.d.day === shiftDate(todayInHome(), -1); }
  function bpDay(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" }); }
  function bpTh(p) { var t = el("span", "bp-th"); if (/^https:/.test(p.th || "")) t.appendChild(cuImg(p.th)); return t; }
  // the game in Slate's own shape, for the badges and the score rows
  function bpG(p) { return { league: p.lg, away: p.a.n, home: p.h_.n, awayShort: p.a.s, homeShort: p.h_.s, awayAbbr: p.a.ab, homeAbbr: p.h_.ab, awayColor: p.a.c, homeColor: p.h_.c, start: p.start, note: p.note }; }
  // the top play so far: most points, then most first places
  function bpOrder() { var by = (BP.d.all || {}).by || {}; return bpPlays().filter(function (p) { return by[p.id]; }).sort(function (x, y) { return by[y.id][0] - by[x.id][0] || by[y.id][1] - by[x.id][1]; }); }

  function bpCard(wrap) {
    if (!bpOn() || smOn()) return; bpLoad(); var P = bpPlays(); if (!P.length) return;
    var m = bpMem(), left = P.filter(function (p) { return m.seen.indexOf(p.id) === -1; }).length, done = BP.d.mine.length > 0, secs = P.reduce(function (n, p) { return n + (p.d || 20); }, 0);
    var c = dvCard("cu-card bp-card"); c.appendChild(el("h3", null, bpYest() ? "Yesterday's best plays" : "Best plays, " + bpDay(BP.d.day)));
    var top = done && bpOrder()[0];
    c.appendChild(el("p", null, top ? (BP.d.all.n > 1 ? "No. 1 so far, from " + BP.d.all.n + " rankings: " : "Your No. 1: ") + top.h : left === P.length ? P.length + " plays, about " + Math.max(1, Math.round(secs / 60)) + " minutes. Watch them, then rank your favorites." : left ? left + " of " + P.length + " plays left to watch." : "You've seen all " + P.length + ". Now rank your favorites."));
    var r = el("div", "bp-four"); (top ? bpOrder().concat(P.filter(function (p) { return bpOrder().indexOf(p) === -1; })) : P).slice(0, 4).forEach(function (p) { r.appendChild(bpTh(p)); }); c.appendChild(r);
    c.appendChild(dvBtn(done ? "See the ranking" : left === P.length ? "Watch" : left ? "Keep watching" : "Rank your favorites", "", true, function () { bpOpen(done ? "res" : left ? "play" : "rank"); }));
    if (!done && BP.d.last) c.appendChild(el("p", "bp-last", "No. 1 from " + bpDay(BP.d.last.day) + ": " + BP.d.last.h));
    wrap.appendChild(c);
  }

  // ----- full screen: the plays, the ranking, the results -----
  function bpOpen(mode) {
    if (BP.on || !BP.d) return; BP.on = true; BP.mode = mode; var m = bpMem(), P = bpPlays();
    BP.i = Math.max(0, P.findIndex(function (p) { return m.seen.indexOf(p.id) === -1; })); BP.pick = (BP.d.mine.length ? BP.d.mine : m.fav).filter(bpPlay).slice(0, BP_MAX);
    var b = BP.box = el("div", "cu bp"); b.id = "bp"; b.tabIndex = -1; b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true"); b.setAttribute("aria-label", "Best plays");
    BP.st = el("div", "cu-st"); BP.bars = el("div", "cu-bars"); BP.hd = el("div", "cu-hd"); BP.ft = el("div", "cu-ft"); [BP.st, BP.bars, BP.hd, BP.ft].forEach(function (x) { b.appendChild(x); });
    // one video for every clip: iOS lets it start by itself once a tap has started it
    var v = BP.v = document.createElement("video"); v.playsInline = true; v.setAttribute("playsinline", ""); v.muted = cuMuted(); v.preload = "auto";
    v.addEventListener("timeupdate", function () { var i = BP.bars.children[BP.i]; if (BP.mode === "play" && v.duration && i) i.firstChild.style.transform = "scaleX(" + Math.min(1, v.currentTime / v.duration) + ")"; });
    v.addEventListener("ended", function () { if (BP.mode === "play") bpStep(1); });
    v.addEventListener("error", function () { var n = BP.st.querySelector(".cu-no"); if (BP.mode === "play" && v.getAttribute("src") && n) n.hidden = false; });
    document.body.appendChild(b); document.documentElement.classList.add("cu-on"); bpTouch(b); b.focus({ preventScroll: true });
    BP.key = function (e) { if (e.key === "Escape") bpClose(); else if (BP.mode === "play" && e.key === "ArrowRight") bpStep(1); else if (BP.mode === "play" && e.key === "ArrowLeft") bpStep(-1); }; document.addEventListener("keydown", BP.key);
    BP.vis = function () { if (BP.mode !== "play") return; if (document.hidden) v.pause(); else bpGo(); }; document.addEventListener("visibilitychange", BP.vis);
    BP.watch = setInterval(function () { if (state.view !== "news") bpClose(); }, 500);   // the iPhone app's own buttons can change the page under it
    bpDraw();
  }
  function bpClose() {
    if (!BP.on) return; BP.on = false; clearInterval(BP.watch); BP.v.pause(); BP.v.removeAttribute("src"); BP.v.load();
    document.removeEventListener("keydown", BP.key); document.removeEventListener("visibilitychange", BP.vis); document.documentElement.classList.remove("cu-on"); BP.box.remove();
    if (state.view === "news") keepScroll(renderNews);
  }
  function bpGo() { var p = BP.v.play(); if (p && p.catch) p.catch(function () { if (!BP.v.muted) { BP.v.muted = true; BP.v.play().catch(function () {}); } }); }
  function bpStep(d) { var n = BP.i + d; if (n < 0) { BP.v.currentTime = 0; return bpGo(); } if (n >= bpPlays().length) { BP.mode = BP.d.mine.length ? "res" : "rank"; return bpDraw(); } BP.i = n; bpDraw(); }
  function bpTouch(b) {
    var d = null; ["touchstart", "touchmove", "touchend", "touchcancel"].forEach(function (k) { b.addEventListener(k, function (e) { e.stopPropagation(); }, { passive: true }); });   // never a page swipe
    b.addEventListener("pointerdown", function (e) { if (BP.mode !== "play" || e.target.closest("button,a") || !e.isPrimary) return; d = { x: e.clientX, y: e.clientY, t: Date.now() }; BP.v.pause(); });
    b.addEventListener("pointerup", function (e) {
      if (!d) return; var x = e.clientX - d.x, y = e.clientY - d.y, held = Date.now() - d.t > 350; d = null;
      if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y)) return bpStep(x < 0 ? 1 : -1); if (y > 90) return bpClose();
      if (held || Math.abs(x) + Math.abs(y) > 14) return bpGo(); var r = b.getBoundingClientRect(); bpStep(e.clientX - r.left < r.width * 0.3 ? -1 : 1);
    });
    b.addEventListener("pointercancel", function () { if (d) { d = null; bpGo(); } });
  }
  function bpBtn(t, fn, cls) { var x = el("button", "cu-b" + (cls ? " " + cls : ""), t); x.type = "button"; x.addEventListener("click", fn); return x; }
  function bpDraw() {
    BP.v.pause(); [BP.st, BP.bars, BP.hd, BP.ft].forEach(function (x) { x.textContent = ""; }); BP.st.className = "cu-st"; BP.ft.appendChild(bpBtn("Close", bpClose));
    if (BP.mode === "play") bpClip(); else if (BP.mode === "rank") bpRank(); else bpRes();
  }
  function bpClip() {
    var P = bpPlays(), p = P[BP.i], g = bpG(p), m = bpMem(), S = BP.st, tx = el("div", "cu-tx"), at = p.sa !== undefined;
    if (m.seen.indexOf(p.id) === -1) { m.seen.push(p.id); bpKeep(m); }
    P.forEach(function (x, i) { var s = el("i"); s.appendChild(el("i")); if (i < BP.i) s.firstChild.style.transform = "scaleX(1)"; BP.bars.appendChild(s); });
    BP.hd.appendChild(cuLg(g)); BP.hd.appendChild(el("span", null, cuName(p.note) || (dvSoc(p.lg) ? p.h_.s + " vs " + p.a.s : p.a.s + " at " + p.h_.s)));
    S.classList.add("clip"); var f = el("div", "cu-v"), no = el("p", "cu-no", "This clip won't play here."); no.hidden = true; f.appendChild(BP.v); f.appendChild(no); S.appendChild(f);
    tx.appendChild(el("p", "cu-k", "Play " + (BP.i + 1) + " of " + P.length + (at ? " \u00b7 " + p.when : ""))); tx.appendChild(el("h2", null, p.h)); if (p.why) tx.appendChild(el("p", "bp-why", p.why.replace(/(\d)-(\d)/g, "$1\u2011$2")));
    var fin = el("p", "bp-fin"); cuSides(g).forEach(function (sd, i) { var t = sd === "away" ? p.a : p.h_; if (i) fin.appendChild(el("i", null, "\u00b7")); fin.appendChild(cuBadge(g, sd)); fin.appendChild(el("b", null, t.s + " " + t.p)); }); fin.appendChild(el("span", null, p.fin)); tx.appendChild(fin); S.appendChild(tx);
    var snd = bpBtn("", function () { try { localStorage.setItem("slate-cu-sound", cuMuted() ? "1" : "0"); } catch (e) {} BP.v.muted = cuMuted(); say(); }), say = function () { snd.textContent = cuMuted() ? "Sound off" : "Sound on"; snd.setAttribute("aria-pressed", cuMuted() ? "false" : "true"); }; say(); BP.ft.appendChild(snd);
    BP.ft.appendChild(el("span", "bp-gap"));
    var h = bpBtn("", function () { var k = BP.pick.indexOf(p.id); if (k !== -1) BP.pick.splice(k, 1); else if (BP.pick.length >= BP_MAX) return toast("You have " + BP_MAX + " favorites. Take a heart off one first."); else BP.pick.push(p.id); var q = bpMem(); q.fav = BP.pick.slice(); bpKeep(q); heart(); }, "bp-heart"), heart = function () { var on = BP.pick.indexOf(p.id) !== -1; h.textContent = (on ? "\u2665" : "\u2661") + " Favorite"; h.setAttribute("aria-pressed", on ? "true" : "false"); }; heart(); BP.ft.appendChild(h);
    BP.ft.appendChild(bpBtn(BP.i === P.length - 1 ? (BP.d.mine.length ? "Ranking" : "Rank") : "Next", function () { bpStep(1); }, "bp-next"));
    BP.v.poster = p.th || ""; BP.v.muted = cuMuted(); BP.v.src = p.mp4; if (!document.hidden) bpGo();
  }
  function bpRow(p, tap, label) {
    var r = el("div", "bp-row"), w = el("button", "bp-w"), t = el("button", "bp-t"); w.type = t.type = "button"; w.setAttribute("aria-label", "Watch: " + p.h); w.appendChild(bpTh(p));
    w.addEventListener("click", function () { BP.i = bpPlays().indexOf(p); BP.mode = "play"; bpDraw(); }); t.appendChild(el("b", null, p.h)); if (label) t.appendChild(el("small", null, label)); if (tap) t.addEventListener("click", tap); else t.disabled = true;
    r.appendChild(w); r.appendChild(t); return r;
  }
  function bpRank() {
    BP.st.classList.add("list"); var w = el("div", "cu-tx"); w.appendChild(el("h2", null, "Rank your favorites")); w.appendChild(el("p", null, "Tap your No. 1 first, then up to four more. Tap a play again to take it off.")); BP.st.appendChild(w);
    var rows = [], save = bpBtn("", function () {
      if (!BP.pick.length || BP.saving) return; BP.saving = true; save.disabled = true; save.textContent = "Saving\u2026";
      bpPost({ action: "rank", day: BP.d.day, r: BP.pick }, function (j, err) { BP.saving = false; if (!j) { toast(err || "Couldn't save your ranking. Try again."); if (BP.on && BP.mode === "rank") mark(); return; } BP.d.mine = j.mine; BP.d.all = j.all; BP.d.friends = j.friends; if (BP.on) { BP.mode = "res"; bpDraw(); } });
    }, "bp-next");
    var mark = function () { rows.forEach(function (x) { var k = BP.pick.indexOf(x.p.id); x.n.textContent = k === -1 ? "" : String(k + 1); x.r.classList.toggle("on", k !== -1); x.r.querySelector(".bp-t").setAttribute("aria-pressed", k === -1 ? "false" : "true"); }); save.disabled = !BP.pick.length; save.textContent = BP.pick.length ? "Save my top " + BP.pick.length : "Save"; };
    bpPlays().forEach(function (p) {
      var n = el("span", "bp-n"), r = bpRow(p, function () { var k = BP.pick.indexOf(p.id); if (k !== -1) BP.pick.splice(k, 1); else if (BP.pick.length >= BP_MAX) return toast("That's five. Tap one to take it off first."); else BP.pick.push(p.id); var q = bpMem(); q.fav = BP.pick.slice(); bpKeep(q); mark(); }, (LEAGUES[p.lg] || {}).tag + " \u00b7 " + p.a.s + (dvSoc(p.lg) ? " vs " : " at ") + p.h_.s);
      r.querySelector(".bp-t").appendChild(n); rows.push({ p: p, n: n, r: r }); w.appendChild(r);
    });
    BP.ft.appendChild(el("span", "bp-gap")); BP.ft.appendChild(save); mark();
  }
  function bpRes() {
    BP.st.classList.add("list"); var A = BP.d.all || { n: 0, by: {} }, O = bpOrder(), w = el("div", "cu-tx"), solo = A.n < 2; w.appendChild(el("h2", null, solo ? "Your ranking" : "Everyone's ranking"));
    w.appendChild(el("p", null, solo ? "You're the first to rank this set. It adds up with everyone else's as they come in." : A.n + " people so far. A first place is worth 5 points, a fifth place 1."));
    O.forEach(function (p, i) {
      var k = BP.d.mine.indexOf(p.id), b = A.by[p.id], fr = (BP.d.friends || []).filter(function (f) { return f.r.indexOf(p.id) !== -1; }).map(function (f) { return f.n + " No. " + (f.r.indexOf(p.id) + 1); });
      var r = bpRow(p, null, solo ? "" : [b[0] + (b[0] === 1 ? " point" : " points"), k === -1 ? "" : "You No. " + (k + 1)].concat(fr).filter(Boolean).join(" \u00b7 ")); r.insertBefore(el("span", "bp-n", String(i + 1)), r.firstChild); r.classList.add("res"); w.appendChild(r);
    });
    BP.st.appendChild(w); BP.ft.appendChild(el("span", "bp-gap")); BP.ft.appendChild(bpBtn("Watch again", function () { BP.i = 0; BP.mode = "play"; bpDraw(); })); BP.ft.appendChild(bpBtn("Change", function () { BP.pick = BP.d.mine.slice(); BP.mode = "rank"; bpDraw(); }, "bp-next"));
  }
