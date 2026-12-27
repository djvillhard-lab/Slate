  // ---------- Daily visuals: a scene behind Today's Slate (DJ, Dec 27, 2026) ----------
  // DJ liked the Christmas snow and wants "fun visual ideas like that ... that would rotate per day", built "one at a time",
  // seen in the app and approved by him before they're added to the slate. So each scene below has ok: false until he says
  // yes; until then only the admin account can see it, with Preview in Settings > Look and text size > Slate Labs.
  // A scene finds its own reason in the day's games: find(games) answers { score, g, why } or null, and the highest score is
  // the day's scene. To approve one: ok: true. No scene while it snows (021-snow.js), in Simple mode, or on another day.
  // Drawing is CSS animation only (styles/140-scenes.css): it opens once, settles after a few seconds and then stands still.
  // The opening plays when the app is opened, and again when it comes back after an hour or more.
  var SCENES = {
    lights: { name: "Stadium lights", ok: false, find: scnBigGame, draw: scnLights, card: "scn-lit",
      art: "M5 3h14v8H5zM9.7 3v8M14.3 3v8M5 7h14M12 11v10M8.5 21h7" }
  };
  var SCN = { id: "", sig: "", pick: null, played: false, hidAt: 0 };
  function scnGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function scnSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  function scnTry() { var k = scnGet("slate-scene-try"); return k && SCENES[k] && isAdmin() ? k : ""; }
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
      if (!best || s > best.score) best = { score: s, g: g, why: pairText(g, function (sd) { return short(g, sd) + " (" + g[sd + "Record"] + ")"; }, " at ") + ", " + timeText(g.start) };
    });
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
    b.addEventListener("click", function (e) { e.stopPropagation(); slMenuClose(); scnSet("slate-scene-off", scnOff() ? "" : "1"); SCN.played = false; render(); });
    return b;
  }
  function scnDraw() {
    var p = SCN.pick, on = p && !scnOff(), box = $("scene"), k = on ? p.id : "";
    if (!on || SCN.id !== k || !SCN.played) { if (box) box.remove(); box = null; }
    SCN.id = k;
    document.documentElement.toggleAttribute("data-scene", !!on);
    if (on && !box && state.view === "lineup" && !document.hidden) {
      box = el("div", "scn scn-" + k + " open"); box.id = "scene"; box.setAttribute("aria-hidden", "true");
      SCENES[k].draw(box); SCN.played = true;
      // the last part of the opening is over: only the still picture stays
      box.addEventListener("animationend", function (e) { if (e.animationName === "scnEnd") { box.classList.remove("open"); box.querySelectorAll(".scn-once").forEach(function (x) { x.remove(); }); } });
      document.body.appendChild(box);
    }
    scnCard(on && p.r ? p.r.g : null); scnBar();
  }
  // the game that gave the day its scene: its card on the slate wears the scene too
  function scnCard(g) {
    document.querySelectorAll("#lineup-body .scn-card").forEach(function (x) { x.remove(); });
    if (!g) return;
    document.querySelectorAll("#lineup-body .g.panel").forEach(function (c) {
      if (c.scnId !== g.id) return;
      var i = el("i", "scn-card " + SCENES[SCN.id].card + (document.querySelector("#scene.open") ? " open" : "")); i.setAttribute("aria-hidden", "true"); c.appendChild(i);
    });
  }
  var gameRowScn = gameRow; gameRow = function (g) { var r = gameRowScn.apply(this, arguments); if (r) r.scnId = g.id; return r; };
  var renderLineupScn = renderLineup; renderLineup = function () { SCN.pick = scnPick(); var o = renderLineupScn.apply(this, arguments); scnDraw(); return o; };
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { SCN.hidAt = Date.now(); return; }
    if (SCN.hidAt && Date.now() - SCN.hidAt > 60 * 60000) SCN.played = false;
    if (!SCN.played && SCN.pick && state.view === "lineup") scnDraw();
  });

  // ---- Stadium lights: night falls, the lamps strike and stutter on tower by tower, and the page comes up under them ----
  function scnLights(box) {
    var rnd = function (a, b) { return a + Math.random() * (b - a); };
    box.appendChild(el("i", "scn-night scn-once"));
    var wide = window.innerWidth >= 620, banks = wide ? [[11, 84, 152, 1, .5], [89, 84, 208, 1, .85], [35, 50, 168, .62, 1.2], [65, 50, 192, .62, 1.45]] : [[19, 92, 150, .92, .5], [81, 92, 210, .92, .95]];
    banks.forEach(function (b) {  // x %, y px, where it points, size, when it strikes (seconds)
      var ray = el("i", "scn-ray"), t = el("div", "scn-bank scn-once");
      ray.style.setProperty("--x", b[0] + "%"); ray.style.setProperty("--y", b[1] + "px"); ray.style.setProperty("--a", b[2] - 24 + "deg"); ray.style.setProperty("--at", b[4] + "s");
      ray.classList.add("scn-once"); box.appendChild(ray);
      t.style.left = b[0] + "%"; t.style.top = b[1] + "px"; t.style.setProperty("--k", b[3]); t.style.setProperty("--tilt", (b[0] < 50 ? 1 : -1) * 7 + "deg"); t.style.setProperty("--at", b[4] + "s");
      t.appendChild(el("i", "scn-pole")); t.appendChild(el("i", "scn-halo"));
      var rack = el("div", "scn-rack");
      for (var i = 0; i < 18; i++) { var l = el("i", "scn-lamp"); l.style.animationDelay = b[4] + rnd(0, .55) + "s"; l.style.animationDuration = rnd(.7, 1.5) + "s"; rack.appendChild(l); }
      t.appendChild(rack); box.appendChild(t);
    });
    // what stays: the same light from two lamps up out of sight
    [["8%", 122], ["92%", 184]].forEach(function (b) { var r = el("i", "scn-ray stay"); r.style.setProperty("--x", b[0]); r.style.setProperty("--y", "-70px"); r.style.setProperty("--a", b[1] + 3 + "deg"); box.appendChild(r); });
    for (var j = 0; j < 22; j++) {  // dust drifting through the light, gone when the opening is
      var m = el("i", "scn-dust scn-once"), v = { x: rnd(4, 96) + "%", y: rnd(12, 78) + "%", s: rnd(1.5, 3.5) + "px", dx: rnd(-26, 26) + "px", dy: rnd(-46, -12) + "px", o: rnd(.25, .7), at: rnd(1.8, 4) + "s" };
      for (var q in v) m.style.setProperty("--" + q, String(v[q]));
      box.appendChild(m);
    }
    box.appendChild(el("i", "scn-end scn-once"));
  }

  // ---- the preview, for the admin account only ----
  function scnPreview(k) {
    scnSet("slate-scene-try", k); scnSet("slate-scene-off", ""); SCN.played = false;
    if (state.date !== todayInHome()) setDate(todayInHome());
    setView("lineup");
  }
  function scnWhy(p) { return !p || !p.r ? "No game today calls for this one" : p.r.why + (p.mine ? "" : ". Not on your slate, so no card is lit"); }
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
      (t ? [["Play again", function () { scnPreview(t); }], ["Done", function () { scnSet("slate-scene-try", ""); scnSet("slate-scene-off", ""); scnSet("slate-scene-later", t); SCN.played = false; render(); }]]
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
    Object.keys(SCENES).forEach(function (k) {
      var l = el("div", "l5-set-r"), n = el("span", "scn-set-n"), b = el("button", "scn-bar-b", "Preview"); n.innerHTML = scnIcon(k); n.appendChild(el("span", null, SCENES[k].name));
      b.type = "button"; b.setAttribute("aria-label", "Preview " + SCENES[k].name); b.addEventListener("click", function () { scnPreview(k); });
      l.appendChild(n); l.appendChild(b); r.appendChild(l);
    });
    box.appendChild(r);
  }
  // the open Duo's two pages are separate documents: a tap in one reaches the other here
  window.addEventListener("storage", function (e) { if (e.key === "slate-scene-try" || e.key === "slate-scene-off") { SCN.played = false; render(); } });
