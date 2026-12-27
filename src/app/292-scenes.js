  // ---------- Daily visuals: a scene behind Today's Slate (DJ, Dec 27, 2026) ----------
  // DJ liked the Christmas snow and wants "fun visual ideas like that ... that would rotate per day", built "one at a time",
  // seen in the app and approved by him before they're added to the slate. So each scene below has ok: false until he says
  // yes; until then only the admin account can see it, with Preview in Settings > Look and text size > Slate Labs.
  // A scene finds its own reason in the day's games: find(games) answers { score, g, why } or null, and the highest score is
  // the day's scene. To approve one: ok: true. No scene while it snows (021-snow.js), in Simple mode, or on another day.
  // 3.310.0 (DJ, same day: "should play when the user scrolls to have the chiefs game shown on their slate. It freezes, the
  // visual plays, and highlights the game and says something like game of the day ... whatever reasoning Slate had for
  // choosing it"): a scene plays the first time its game's card is in view, once a day. The page glides that card into place
  // and holds still for about 5 seconds; a tap anywhere skips. Then a quiet picture stays for the day.
  // It never starts under a finger. While it plays, redraws wait (render, renderLineup) and one follows it.
  // Drawing is CSS animation (styles/140-scenes.css); the only script while it plays keeps the page and the light on the card.
  var SCENES = {
    lights: { name: "Stadium lights", ok: true, find: scnBigGame, draw: scnLights, still: scnLightsStill, ms: 5200, card: "scn-lit",
      art: "M5 3h14v8H5zM9.7 3v8M14.3 3v8M5 7h14M12 11v10M8.5 21h7" }
  };
  var SCN = { id: "", pick: null, played: false, seen: false, play: null, late: false, down: false, moved: false, upAt: 0, since: 0, io: null, wait: 0 };
  function scnGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function scnSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  function scnTry() { var k = scnGet("slate-scene-try"); return k && SCENES[k] && !SCENES[k].ok && isAdmin() ? k : ""; }
  function scnOff() { return scnGet("slate-scene-off") === "1"; }
  // a team's share of games won, from its record ("13-1", "22-12-2"); null before it has played 8
  function scnPct(g, sd) {
    var p = String(g[sd + "Record"] || "").split("-").map(Number); if (p.length < 2 || p.some(isNaN)) return null;
    var n = p.reduce(function (a, b) { return a + b; }, 0); return n >= 8 ? p[0] / n : null;
  }
  // the day's big game: two winning teams (60% or better each), the best pair by record; football counts a little extra
  // because each game is worth more. Soccer records leave out the table, so soccer isn't judged here. A final is over.
  function scnBigGame(gs) {
    var best = null;
    gs.forEach(function (g) {
      if (g.custom || BX_SPORT[g.league] === "soccer" || status(g).kind === "over") return;
      var a = scnPct(g, "away"), h = scnPct(g, "home"); if (a == null || h == null || Math.min(a, h) < .6 || (a + h) / 2 < .65) return;
      var s = (a + h) / 2 + (BX_SPORT[g.league] === "football" ? .06 : 0);
      if (!best || s > best.score) best = { score: s, g: g, avg: (a + h) / 2, why: pairText(g, function (sd) { return short(g, sd) + " (" + g[sd + "Record"] + ")"; }, " at ") + ", " + timeText(g.start) };
    });
    if (best) {
      // the reason in words, and only what the records say: is this really the best pair of records in its league that day?
      var lg = best.g.league, top = !games().some(function (g) { var a = scnPct(g, "away"), h = scnPct(g, "home"); return g.league === lg && g.id !== best.g.id && a != null && h != null && (a + h) / 2 >= best.avg; });
      var pr = pairText(best.g, function (sd) { return short(best.g, sd) + " " + best.g[sd + "Record"]; }, ", ").replace(" vs ", ", ");
      best.title = "Game of the day";
      best.say = (top ? "Best pair of records in the " + info(best.g).name + " today" : "Two winning teams") + "\n" + pr;
    }
    return best;
  }
  // the scene to show now: the one being previewed, or the best approved one with a reason today
  function scnPick() {
    if (state.date !== todayInHome() || !state.settingsLoaded || state.slateStatus !== "ready" || smOn()) return null;
    var t = scnTry(), mine = lineupGames(), r;
    // a preview still shows when the game isn't on your slate: it uses the day's best game, and says so
    if (t) { r = SCENES[t].find(mine); return { id: t, r: r || SCENES[t].find(games()), mine: !!r }; }
    if (SNOW) return null;
    var top = null;
    Object.keys(SCENES).forEach(function (k) { if (!SCENES[k].ok) return; r = SCENES[k].find(mine); if (r && (!top || r.score > top.r.score)) top = { id: k, r: r, mine: true }; });
    return top;
  }
  function scnIcon(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + SCENES[k].art + '"/></svg>'; }
  // the round button left of Friends, where the snowflake sits on a snowy day: turns the day's visual off and on
  function scnBtn() {
    if (!SCN.pick) return null;
    var k = SCN.pick.id, b = el("button", "ssg-btn snow-btn scn-btn"); b.type = "button"; b.innerHTML = scnIcon(k);
    b.setAttribute("aria-label", SCENES[k].name); b.setAttribute("aria-pressed", scnOff() ? "false" : "true");
    b.addEventListener("click", function (e) { e.stopPropagation(); slMenuClose(); scnSet("slate-scene-off", scnOff() ? "" : "1"); render(); });
    return b;
  }
  // played already? A preview forgets when the app is closed, so each open shows it again; approved ones keep to once a day
  function scnKey() { return state.date + "|" + SCN.pick.id + "|" + (SCN.pick.r ? SCN.pick.r.g.id : ""); }
  function scnPlayed() { return SCN.played || (!scnTry() && scnGet("slate-scene-played") === scnKey()); }
  function scnDraw() {
    var p = SCN.pick, on = !!(p && !scnOff()), box = $("scene"), k = on ? p.id : "";
    var still = on && (REDUCED || scnPlayed());  // the quiet picture, once it has played (Reduce Motion: from the start)
    if (box && (!still || SCN.id !== k)) { box.remove(); box = null; }
    SCN.id = k;
    document.documentElement.toggleAttribute("data-scene", on);
    if (still && !box) { box = el("div", "scn scn-" + k); box.id = "scene"; box.setAttribute("aria-hidden", "true"); SCENES[k].still(box); document.body.appendChild(box); }
    scnCard(still && p.r ? p.r.g : null); scnWatch(on && !still); scnBar();
  }
  function scnRow1() { var g = SCN.pick && SCN.pick.r && SCN.pick.r.g; return g ? [].filter.call(document.querySelectorAll("#lineup-body .g.panel"), function (c) { return c.scnId === g.id; })[0] : null; }
  // watch the game's card until most of it is on screen, between the header and the bottom bar
  function scnWatch(on) {
    if (SCN.io) { SCN.io.disconnect(); SCN.io = null; } SCN.seen = false; clearTimeout(SCN.wait);
    if (!on || !window.IntersectionObserver) return;
    var c = scnRow1();
    if (!c) { if (scnTry() && SCN.pick.r) { SCN.seen = true; scnGo(1200); } return; }  // a preview of a game that isn't on the slate: straight away
    SCN.io = new IntersectionObserver(function (es) { SCN.seen = es[es.length - 1].intersectionRatio >= .6; if (SCN.seen) { SCN.since = SCN.since || Date.now(); scnGo(0); } else { SCN.since = 0; clearTimeout(SCN.wait); } }, { rootMargin: "-90px 0px -80px 0px", threshold: [0, .6] });
    SCN.io.observe(c);
  }
  // start as soon as no finger is down. A tap keeps its 0.4 seconds (240-chrome.js), and a page just opened,
  // still filling in its cards, isn't taken for a scroll: untouched, the card has to sit in view for 3 seconds
  function scnGo(ms) {
    clearTimeout(SCN.wait); if (SCN.down) return;
    var quiet = SCN.moved ? 0 : SCN.upAt ? SCN.upAt + 450 - Date.now() : SCN.since + 3000 - Date.now();
    SCN.wait = setTimeout(scnPlay, Math.max(ms, quiet, 0));
  }
  function scnBusy() { return state.view !== "lineup" || document.hidden || state.openId || state.menuOpen || $("sl-menu") || document.querySelector(".sheet-backdrop.open") || document.documentElement.matches(".tour-on, .wl-on, .panes"); }
  // the lift is heard on the touched element too: a line redrawn under the finger is out of the page, and its touchend never reaches document
  function scnUp(e) {
    if (!SCN.down || (e.touches && e.touches.length)) return;
    SCN.down = false; SCN.upAt = Date.now(); if ((SCN.seen || SCN.force) && !SCN.play) scnGo(0);
  }
  document.addEventListener("touchstart", function (e) {
    SCN.down = true; SCN.moved = false; clearTimeout(SCN.wait);
    ["touchend", "touchcancel"].forEach(function (t) { e.target.addEventListener(t, scnUp, { passive: true, once: true }); });
  }, { passive: true, capture: true });
  window.addEventListener("scroll", function () { if (SCN.down || SCN.upAt) SCN.moved = true; }, { passive: true });
  ["touchend", "touchcancel"].forEach(function (t) { document.addEventListener(t, scnUp, { passive: true, capture: true }); });
  function scnPlay() {
    if (SCN.play || SCN.down || !(SCN.seen || SCN.force) || !SCN.pick || !SCN.pick.r || scnOff() || scnPlayed() || scnBusy()) return;
    var p = SCN.pick, card = scnRow1(), k = p.id, box = el("div", "scn scn-" + k + " play"), hole = el("i", "scn-hole"), cap = el("div", "scn-cap");
    SCN.played = true; SCN.force = false; if (!scnTry()) scnSet("slate-scene-played", scnKey()); if (SCN.io) { SCN.io.disconnect(); SCN.io = null; }
    var old = $("scene"); if (old) old.remove();
    box.id = "scene"; cap.setAttribute("role", "status"); cap.appendChild(el("b", null, p.r.title)); p.r.say.split("\n").forEach(function (x) { cap.appendChild(el("span", null, x)); });
    box.appendChild(hole); box.appendChild(cap); document.body.appendChild(box); document.documentElement.setAttribute("data-scene", "play");
    // where the card should stop: under the lamps and the words, and still clear of the bottom of the screen
    var from = window.scrollY, H = window.innerHeight, r = card ? card.getBoundingClientRect() : null, capH = cap.offsetHeight, top = 138 + capH + 14;
    if (r) top = Math.max(80, Math.min(top, H - 24 - r.height));
    var max = Math.max(0, document.documentElement.scrollHeight - H), to = r ? Math.max(0, Math.min(max, from + r.top - top)) : from, at = r ? r.top + from - to : H * .55, pad = DESIGN === "marquee" || DESIGN === "pressbox" ? 8 : 0,  /* their cards have no box of their own */
       h = r ? r.height : 0;
    if (r) { hole.style.left = r.left - pad + "px"; hole.style.width = r.width + pad * 2 + "px"; hole.style.height = h + pad * 2 + "px"; hole.style.borderRadius = getComputedStyle(card).borderRadius; }
    else hole.classList.add("none");
    cap.style.top = (!r ? 150 : at - capH - 14 >= 118 ? at - capH - 14 : Math.min(at + h + 14, H - capH - 12)) + "px";
    SCENES[k].draw(box, window.innerWidth / 2, at + h / 2);
    var t0 = performance.now(), me = SCN.play = { box: box, end: null };
    // glide there, then hold: a flick that is still coasting is brought back every frame
    (function step(now) {
      if (SCN.play !== me) return;
      var q = Math.min(1, Math.max(0, now - t0) / 420), y = from + (to - from) * (1 - Math.pow(1 - q, 3));
      if (q === 1 && card) y = Math.max(0, Math.min(document.documentElement.scrollHeight - H, window.scrollY + card.getBoundingClientRect().top - at));
      if (Math.abs(window.scrollY - y) > .5) window.scrollTo(0, y);
      if (card) hole.style.top = card.getBoundingClientRect().top - pad + "px";
      requestAnimationFrame(step);
    })(t0);
    // nothing under it can be scrolled, swiped or tapped; a tap ends it
    ["touchstart", "touchmove", "touchend", "pointerdown", "wheel"].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); if ((t === "touchmove" || t === "wheel") && e.cancelable) e.preventDefault(); }, { passive: false }); });
    box.addEventListener("click", function (e) { e.stopPropagation(); scnEnd(me); });
    me.end = setTimeout(function () { scnEnd(me); }, SCENES[k].ms);
  }
  function scnEnd(me, now) {
    if (SCN.play !== me) return;
    clearTimeout(me.end); SCN.play = null; document.documentElement.setAttribute("data-scene", "");
    me.box.id = ""; me.box.classList.add("gone"); if (now) me.box.remove(); else setTimeout(function () { me.box.remove(); }, 500);
    if (SCN.late) { SCN.late = false; render(); } else scnDraw();
  }
  // a redraw waits for the end; leaving the slate ends it
  var renderScn = render; render = function () { if (SCN.play) { if (state.view === "lineup") { SCN.late = true; return; } scnEnd(SCN.play, true); } return renderScn.apply(this, arguments); };
  // the game that gave the day its scene: its card on the slate wears the scene too
  function scnCard(g) {
    document.querySelectorAll("#lineup-body .scn-card").forEach(function (x) { x.remove(); });
    if (!g) return;
    document.querySelectorAll("#lineup-body .g.panel").forEach(function (c) {
      if (c.scnId !== g.id) return;
      var i = el("i", "scn-card " + SCENES[SCN.id].card); i.setAttribute("aria-hidden", "true"); c.appendChild(i);
      // DJ: "Plays once in a day, but ... they should be able to trigger it again": its label on the card plays it again
      if (REDUCED) return;
      var b = el("button", "scn-card scn-tag"); b.type = "button"; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15l12-7.5z"/></svg>'; b.appendChild(el("span", null, SCN.pick.r.title));
      b.setAttribute("aria-label", SCN.pick.r.title + ". Play " + SCENES[SCN.id].name + " again");
      b.addEventListener("click", function (e) { e.stopPropagation(); scnAgain(); }); c.appendChild(b);
    });
  }
  var gameRowScn = gameRow; gameRow = function (g) { var r = gameRowScn.apply(this, arguments); if (r) r.scnId = g.id; return r; };
  var renderLineupScn = renderLineup; renderLineup = function () { if (SCN.play) { SCN.late = true; return; } SCN.pick = scnPick(); var o = renderLineupScn.apply(this, arguments); scnDraw(); return o; };
  document.addEventListener("visibilitychange", function () { if (document.hidden) { if (SCN.play) scnEnd(SCN.play, true); } else if (SCN.seen) scnGo(600); });

  // ---- Stadium lights: night falls on all but the big game's card, the lamps strike and stutter on, and the beams find it ----
  function scnRay(x, y, a, cls) { var r = el("i", "scn-ray " + cls); r.style.setProperty("--x", x); r.style.setProperty("--y", y + "px"); r.style.setProperty("--a", a - 24 + "deg"); return r; }
  // what stays for the day: soft light from two lamps up out of sight
  function scnLightsStill(box) { box.appendChild(scnRay("8%", -70, 149, "stay")); box.appendChild(scnRay("92%", -70, 211, "stay")); }
  function scnLights(box, cx, cy) {  // cx, cy: the middle of the card
    var rnd = function (a, b) { return a + Math.random() * (b - a); }, W = window.innerWidth, hole = box.firstChild;
    var banks = W >= 620 ? [[11, 84, 1, .35], [89, 84, 1, .7], [35, 50, .62, 1], [65, 50, .62, 1.2]] : [[19, 84, .92, .35], [81, 84, .92, .8]];
    banks.forEach(function (b) {  // x %, y px, size, when it strikes (seconds)
      var ray = scnRay(b[0] + "%", b[1], Math.atan2(cx - W * b[0] / 100, b[1] - cy) * 180 / Math.PI, "beam"), t = el("div", "scn-bank");
      ray.style.setProperty("--at", b[3] + "s"); box.insertBefore(ray, hole.nextSibling);
      t.style.left = b[0] + "%"; t.style.top = b[1] + "px"; t.style.setProperty("--k", b[2]); t.style.setProperty("--tilt", (b[0] < 50 ? 1 : -1) * 7 + "deg"); t.style.setProperty("--at", b[3] + "s");
      t.appendChild(el("i", "scn-pole")); t.appendChild(el("i", "scn-halo"));
      var rack = el("div", "scn-rack");
      for (var i = 0; i < 18; i++) { var l = el("i", "scn-lamp"); l.style.animationDelay = b[3] + rnd(0, .4) + "s"; l.style.animationDuration = rnd(.6, 1.1) + "s"; rack.appendChild(l); }
      t.appendChild(rack); box.appendChild(t);
    });
    for (var j = 0; j < 20; j++) {  // dust drifting through the light
      var m = el("i", "scn-dust"), v = { x: rnd(4, 96) + "%", y: rnd(12, 78) + "%", s: rnd(1.5, 3.5) + "px", dx: rnd(-20, 20) + "px", dy: rnd(-34, -10) + "px", o: rnd(.25, .7), at: rnd(1.2, 2.2) + "s" };
      for (var q in v) m.style.setProperty("--" + q, String(v[q]));
      box.appendChild(m);
    }
  }

  // ---- the preview, for the admin account only ----
  function scnPreview(k) {
    scnSet("slate-scene-try", k); scnSet("slate-scene-off", ""); SCN.played = false; if (SCN.play) scnEnd(SCN.play, true);
    if (state.date !== todayInHome()) setDate(todayInHome());
    setView("lineup");
  }
  // Play again, from the strip or the label on the card: right away, wherever the page is (the card glides into view)
  function scnAgain() {
    SCN.played = false; SCN.force = true; scnSet("slate-scene-off", ""); scnSet("slate-scene-played", ""); render();
    var c = scnRow1(); if (c && !REDUCED) { var r = c.getBoundingClientRect(); if (r.top < 60 || r.bottom > window.innerHeight - 40) window.scrollTo(0, Math.max(0, window.scrollY + r.top - 200)); }
    if (SCN.io) { SCN.io.disconnect(); SCN.io = null; }
    if (!REDUCED) scnGo(450);
  }
  function scnWhy(p) {
    if (!p || !p.r) return "No game today calls for this one";
    var gm = pairText(p.r.g, function (sd) { return short(p.r.g, sd); }, " at ");
    return !p.mine ? gm + " isn't on your slate, so no card lights up" : scnPlayed() || REDUCED ? "Picked for " + gm : "Scroll to " + gm + " to see it";
  }
  // waiting for DJ's yes: a new visual is offered on the slate itself, so he doesn't have to look for it (3.308.1, DJ: "I don't
  // see the visual"). Later puts it away until the next new one; Slate Labs keeps it.
  function scnNew() {
    if (!isAdmin() || smOn()) return "";
    var ks = Object.keys(SCENES).filter(function (k) { return !SCENES[k].ok; }), k = ks[ks.length - 1];
    return k && scnGet("slate-scene-later") !== k ? k : "";
  }
  function scnBar() {
    var b = $("scn-bar"), t = scnTry(), k = t || scnNew(), mode = t ? "try" : "new";
    if (!k || smOn() || state.date !== todayInHome() || !state.settingsLoaded || state.slateStatus !== "ready") { if (b) b.remove(); return; }
    if (b && b.scnMode !== mode + k) { b.remove(); b = null; }
    if (!b) {
      b = el("div", "scn-bar"); b.id = "scn-bar"; b.scnMode = mode + k;
      var tx = el("div", "scn-bar-t"); tx.appendChild(el("b")); tx.appendChild(el("span")); b.appendChild(tx);
      (t ? [["Play again", scnAgain], ["Done", function () { scnSet("slate-scene-try", ""); scnSet("slate-scene-off", ""); scnSet("slate-scene-later", t); SCN.played = false; render(); }]]
        : [["Preview", function () { scnPreview(k); }], ["Later", function () { scnSet("slate-scene-later", k); scnBar(); }]]).forEach(function (x) {
        var c = el("button", "scn-bar-b", x[0]); c.type = "button"; c.addEventListener("click", x[1]); b.appendChild(c);
      });
      document.body.appendChild(b);
    }
    b.querySelector("b").textContent = (t ? "Preview: " : "New visual: ") + SCENES[k].name;
    b.querySelector("span").textContent = !t ? "Only you see this" : scnWhy(SCN.pick) + (REDUCED ? ". Reduce Motion is on, so only the still picture shows" : "");
  }
  var scnSettings0 = renderSettings;
  renderSettings = function () { scnSettings0(); scnRow(); };
  function scnRow() {
    var box = $("l5-set"), r = $("scn-row"); if (!box || r) return;  // only the admin account has the Slate Labs card
    r = el("div", "scn-set"); r.id = "scn-row";
    r.appendChild(el("b", null, "Daily visuals")); r.appendChild(el("p", "hint", "New visuals for Today's Slate. Nobody else sees one until you approve it."));
    var ks = Object.keys(SCENES).filter(function (k) { return !SCENES[k].ok; });
    if (!ks.length) r.querySelector(".hint").textContent = "Nothing is waiting for you. A new visual shows up here and on your slate.";
    ks.forEach(function (k) {
      var l = el("div", "l5-set-r"), n = el("span", "scn-set-n"), b = el("button", "scn-bar-b", "Preview"); n.innerHTML = scnIcon(k); n.appendChild(el("span", null, SCENES[k].name));
      b.type = "button"; b.setAttribute("aria-label", "Preview " + SCENES[k].name); b.addEventListener("click", function () { scnPreview(k); });
      l.appendChild(n); l.appendChild(b); r.appendChild(l);
    });
    box.appendChild(r);
  }
  // the open Duo's two pages are separate documents: a tap in one reaches the other here
  window.addEventListener("storage", function (e) { if (e.key === "slate-scene-try" || e.key === "slate-scene-off") { SCN.played = false; render(); } });
