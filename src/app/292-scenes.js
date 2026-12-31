  // ---------- Daily visuals: a scene behind Today's Slate (DJ, Dec 27, 2026) ----------
  // DJ liked the Christmas snow and wants "fun visual ideas like that ... that would rotate per day", built "one at a time",
  // seen in the app and approved by him before they're added to the slate. So each scene below has ok: false until he says
  // yes; until then only the admin account can see it, with Preview in Settings > Look and text size > Slate Labs.
  // A scene finds its own reason in the day's games: find(games) answers { score, g, why } or null, and the highest score is
  // the day's scene. What a scene is picked for must be the same for everyone, so choose it once on the server (see gotd below),
  // never from one person's slate. To approve one: ok: true. No scene while it snows (021-snow.js), in Simple mode, or on another day.
  // 3.310.0 (DJ, same day: "should play when the user scrolls to have the chiefs game shown on their slate. It freezes, the
  // visual plays, and highlights the game and says something like game of the day ... whatever reasoning Slate had for
  // choosing it"): a scene plays the first time its game's card is in view, once a day. The page glides that card into place
  // and holds still for about 5 seconds; a tap anywhere skips. Then the slate is back to normal, with only the
  // "Game of the day" label on the card (DJ, Dec 29: "remove the spotlights lighting on my slate page"; two soft beams used to stay).
  // It never starts under a finger. While it plays, redraws wait (render, renderLineup) and one follows it.
  // Drawing is CSS animation (styles/140-scenes.css); the only script while it plays keeps the page and the light on the card.
  var SCENES = {
    lights: { name: "Stadium lights", ok: true, find: scnBigGame, draw: scnLights, ms: 5200,
      art: "M5 3h14v8H5zM9.7 3v8M14.3 3v8M5 7h14M12 11v10M8.5 21h7" },
    // the same Game of the day, in basketball's own look; it goes ahead of the lights (DJ said yes Dec 29)
    intro: { name: "Arena intro", ok: true, find: function (gs, any) { var r = scnBigGame(gs); if (!r || (!any && BX_SPORT[r.g.league] !== "bball")) return null; r.score = 2; return r; }, draw: function (b, x, y) { scnMeet(b, x, y, false); }, ms: 5200,
      art: "M4 21L9 7h6l5 14M12 3v4M9 7L5 4M15 7l4-3" },
    // and in football's (DJ said yes Dec 30)
    clash: { name: "Helmet clash", ok: true, find: function (gs, any) { var r = scnBigGame(gs); if (!r || (!any && BX_SPORT[r.g.league] !== "football")) return null; r.score = 2; return r; }, draw: function (b, x, y) { scnMeet(b, x, y, true); }, ms: 5200,
      art: "M4 15C2 7 8 3 13 4c5 .5 7.5 4 7.5 8H13l-1 5c-3 2-6 1-8-2zM13 12l1 6h5l1-6" },
    // whatever the sport, on New Year's Eve and New Year's Day (DJ said yes Dec 31)
    year: { name: "New Year's fireworks", ok: true, find: function (gs, any) { var r = scnBigGame(gs); if (!r || (!any && !/-(12-31|01-01)$/.test(todayInHome()))) return null; r.score = 3; return r; }, draw: scnYear, ms: 5200,
      art: "M12 21v-6M12 11V7M12 11l-4-2M12 11l4-2M12 11l-3 3M12 11l3 3M12 3v1M5 6l1 .7M19 6l-1 .7M4 12h1M19 12h1" }
  };
  var SCN = { id: "", pick: null, played: false, seen: false, play: null, late: false, down: false, moved: false, upAt: 0, since: 0, io: null, wait: 0 };
  function scnGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function scnSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  function scnTry() { var k = scnGet("slate-scene-try"); return k && SCENES[k] && !SCENES[k].ok && isAdmin() ? k : ""; }
  // the Game of the day: one pick for everybody, made once each morning by scripts/slates.py (game_of_day) and kept all day, with
  // the records it was picked on (DJ, Dec 27, 2026). The page never picks: it only looks for that game among the games it's given,
  // so nothing plays when it isn't on your slate, or before the morning's pick is in.
  var SCN_WHY = { records: function (g) { var n = info(g).name; return "Best pair of records in " + (/^(NFL|NBA|WNBA|NHL)$/.test(n) ? "the " : "") + n + " today"; }, ranked: function (g) { return g.awayRank && g.homeRank ? "Ranked matchup, No. " + g.awayRank + " vs. No. " + g.homeRank : "Two ranked teams"; }, winning: function () { return "Two winning teams"; },
    post: function () { return "Postseason game"; },
    playoff: function (g) { return SOCCER[g.league] && g.league !== "mls" ? "Knockout game" : "Playoff game"; }, prime: function () { return "NFL in primetime"; },  // by how big the game is (size_key in scripts/slates.py)
    top25: function (g) { var r = Math.min(g.awayRank || 99, g.homeRank || 99); return r < 26 ? "The No. " + r + " team in the country plays" : "A top 25 team plays"; }, pick: function () { return "Slate's pick of today's games"; } };  // 3.319.1: the days nothing better can be said
  // DJ, Dec 30, 2026: "Want a better explanation for game of the day visual. Like tomorrows should say College Football Playoff or something".
  // gotdOcc: the occasion, from ESPN's own name for the game (note), its round (stage) or the NFL's night; "" when it is an ordinary game.
  // gotdWhy: what every place that shows the Game of the day says: the occasion first, else the reason it was picked. " · " splits it in two lines on the visual
  var GOTD_RD = [[/quarter-?final|quarters/i, "quarterfinal"], [/semi-?final|semis\b/i, "semifinal"], [/knockout.round/i, "knockout round"], [/round.of.16/i, "round of 16"], [/round.of.32/i, "round of 32"], [/first.round|1st.round/i, "first round"], [/second.round|2nd.round/i, "second round"]];
  function gotdRound(s) { var r = GOTD_RD.filter(function (x) { return x[0].test(s); })[0]; return r ? r[1] : ""; }
  function gotdOcc(g, why) {
    var n = String(g.note || "").replace(/ (Pres\.|presented|powered) by .*$/i, ""), L = g.league, big = /^(post|playoff)$/.test(why) || !!g.post, m, rd = gotdRound(n), nm = info(g).name;
    var rk = g.awayRank && g.homeRank ? " \u00b7 No. " + g.awayRank + " vs. No. " + g.homeRank : "";
    if (L === "ncaaf") {
      if (/College Football Playoff|\bCFP\b/i.test(n)) { m = n.match(/(Fiesta|Cotton|Peach|Rose|Sugar|Orange) Bowl/i); return "College Football Playoff " + (/national championship/i.test(n) ? "national championship" : rd || "game") + (m ? " \u00b7 " + m[0] : ""); }
      if (/^FCS Championship/i.test(n)) return rd ? "FCS playoff " + rd : "FCS national championship";
      m = n.match(/(SEC|Big Ten|Big 12|ACC|American|Sun Belt|MAC|Mountain West|Pac-12|Conference USA|SWAC) Championship/); if (m) return m[0] + rk;
      return big ? (n || "Bowl game") + rk : "";
    }
    if (/^ncaa[mw]$/.test(L)) {
      if (/^(NCAA )?(Men's|Women's) Basketball Championship|^NCAA .*Tournament/i.test(n)) { m = n.match(/Sweet (16|Sixteen)|Elite (8|Eight)|Final Four|national championship/i); return "NCAA Tournament" + (m || rd ? ", " + (m ? m[0].replace(/^national championship$/i, "national championship") : rd) : "") + rk; }
      return big && n ? n.replace(/ - /g, ", ") + rk : "";
    }
    if (L === "nfl") {
      if (big) return /Super Bowl/i.test(n) ? n : /^[AN]FC /.test(n) ? n.replace(/ Playoffs?$/i, " playoff") : "NFL playoff game";
      if (why !== "prime") return "";
      var dt = new Date(g.start), wd = isNaN(dt) ? "" : new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "numeric", day: "numeric" }).format(dt), nov = wd.match(/^Thursday, 11\/(\d+)$/);
      return nov && nov[1] > 21 && nov[1] < 29 ? "NFL on Thanksgiving night" : /^(Sunday|Monday|Thursday)/.test(wd) ? wd.split(",")[0] + " Night Football" : "";
    }
    if (L === "nba" && /^NBA Cup/i.test(n)) return /Championship|Final$/i.test(n) ? "NBA Cup final" : rd ? "NBA Cup " + rd : "";
    if (L === "nhl" && !big) return /Winter Classic|Stadium Series/i.test(n) ? n : "";
    if (L === "mls") return !big || !n ? "" : n.split(" \u00b7 ").slice(0, 2).join(" \u00b7 ").replace("MLS Cup Playoffs", "MLS Cup playoffs");
    if (SOCCER[L]) {
      var st = String(g.stage || ""); if (why !== "playoff" || L === "intl" && !n) return "";
      rd = /^final$/i.test(st) ? "final" : gotdRound(st) || rd; return rd ? (L === "intl" ? n.split(" \u00b7 ")[0] : nm) + " " + rd : "";
    }
    if (!big || !n) return big ? nm + " playoffs" : "";
    return (/final|world series|[AN]L[CD]S|wild card|division|playoff/i.test(n) ? "" : nm + " playoffs \u00b7 ") + n.replace(/ - /g, ", ");
  }
  function gotdWhy(g, why) { return gotdOcc(g, why) || (SCN_WHY[why] || SCN_WHY.pick)(g); }
  // Dec 30, 2026 (DJ, on Explore's card: "Repeat info on this game of the day card"): a card says each thing once. gotdCard: the reason
  // without the ranks, which are beside the teams. gotdRest: what ESPN's name for the game adds to that reason ("" when nothing): of
  // "College Football Playoff Quarterfinal at the Vrbo Fiesta Bowl" nothing, of an NCAA Tournament game its region
  function gotdCard(g, why) { var o = gotdOcc(g, why); return o ? o.replace(/ \u00b7 No\. \d+ vs\. No\. \d+$/, "") : why === "ranked" ? "Ranked matchup" : why === "top25" ? "" : gotdWhy(g, why); }
  function gotdRest(note, said) {
    var key = function (x) { return x.toLowerCase().replace(/first/g, "1st").replace(/second/g, "2nd").replace(/[^a-z0-9]+/g, " ").trim().split(" ").map(function (w) { return w.replace(/s$/, ""); }); };
    var has = key(said + " at the a in of game" + (/^NCAA T/.test(said) ? " men women basketball championship" : /final$/.test(said) ? " championship" : / Bowl/.test(said) ? " classic" : "")), bowl = /\w+ Bowl/.exec(said);
    return note.replace(/ (pres\.|presented|powered) by .*$/i, "").split(/\s+[-\u00b7]\s+/).filter(function (p) {
      if (bowl) p = p.replace(new RegExp("at the .*(?=" + bowl[0] + ")"), "");   // the bowl's sponsor isn't news
      return key(p).some(function (w) { return w && has.indexOf(w) < 0; }); }).join(" \u00b7 ");
  }
  function scnBigGame(gs) {
    var p = state.slate && state.slate.gotd, g = p && p.id && gs.filter(function (x) { return x.id === p.id; })[0];
    if (!g) return null;
    var rec = function (sd) { return p[sd + "Record"] || ""; };
    return { score: 1, g: g, why: pairText(g, function (sd) { return short(g, sd) + (rec(sd) ? " (" + rec(sd) + ")" : ""); }, " at ") + ", " + timeText(g.start), title: "Game of the day",
      say: gotdWhy(g, p.why).split(" \u00b7 ").join("\n") + (rec("away") && rec("home") ? "\n" + (status(g).kind === "over" ? "Coming in: " : "") + pairText(g, function (sd) { return short(g, sd) + " " + rec(sd); }, ", ").replace(" vs ", ", ") : "") };
  }
  // the scene to show now: the one being previewed, or the best approved one with a reason today
  function scnPick() {
    if (state.date !== todayInHome() || !state.settingsLoaded || state.slateStatus !== "ready" || smOn()) return null;
    var t = scnTry(), mine = lineupGames(), r;
    // a preview still shows when the game isn't on your slate: it uses the day's best game, and says so
    if (t) { r = SCENES[t].find(mine, true); return { id: t, r: r || SCENES[t].find(games(), true), mine: !!r }; }  // true: a preview takes the day's game in any sport
    if (SNOW) return null;
    var top = null;
    Object.keys(SCENES).forEach(function (k) { if (!SCENES[k].ok) return; r = SCENES[k].find(mine); if (r && (!top || r.score > top.r.score)) top = { id: k, r: r, mine: true }; });
    return top;
  }
  function scnIcon(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + SCENES[k].art + '"/></svg>'; }
  // played already? A preview forgets when the app is closed, so each open shows it again; approved ones keep to once a day
  function scnKey() { return state.date + "|" + SCN.pick.id + "|" + (SCN.pick.r ? SCN.pick.r.g.id : ""); }
  function scnPlayed() { return SCN.played || (!scnTry() && scnGet("slate-scene-played") === scnKey()); }
  function scnDraw() {
    var p = SCN.pick, on = !!p, done = on && (REDUCED || scnPlayed());  // Reduce Motion: never plays, only the label
    SCN.id = on ? p.id : "";
    scnCard(done && p.r ? p.r.g : null); scnRoom(); scnWatch(on && !done); scnBar();
  }
  function scnRow1() { var g = SCN.pick && SCN.pick.r && SCN.pick.r.g; return g ? [].filter.call(document.querySelectorAll("#lineup-body .g.panel"), function (c) { return c.scnId === g.id; })[0] : null; }
  // DJ, Dec 28: "Game of the day slightly covers top buttons". The label sits on the card's top edge; when that card comes first,
  // under Friends, Suggestions and View, it moves down until the label clears them. From the start, so nothing jumps after the scene
  function scnRoom() {
    var c = scnRow1(), row = document.querySelector("#lineup-body .sl-sort-row"), b = row && row.querySelector(".sl-sort");
    if (!c || !b || !b.getClientRects().length || getComputedStyle(row).position === "fixed") return;
    var short = b.getBoundingClientRect().bottom + 6 - (c.getBoundingClientRect().top - (DESIGN === "marquee" ? 23 : c.closest(".sl2") ? 17 : 12)); if (short <= 0) return;
    var m = c.closest("#lineup-body.sl2") ? c.closest(".tgroups") : row.classList.contains("ride") ? null : c.closest(".tgroup"); m = m || c.parentElement;
    m.style.setProperty("padding-top", Math.ceil((parseFloat(getComputedStyle(m).paddingTop) || 0) + short) + "px", "important");
  }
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
    if (SCN.play || SCN.down || !(SCN.seen || SCN.force) || !SCN.pick || !SCN.pick.r || scnPlayed() || scnBusy()) return;
    var p = SCN.pick, card = scnRow1(), k = p.id, box = el("div", "scn scn-" + k + " play"), hole = el("i", "scn-hole"), cap = el("div", "scn-cap");
    SCN.played = true; SCN.force = false; if (!scnTry()) scnSet("slate-scene-played", scnKey()); if (SCN.io) { SCN.io.disconnect(); SCN.io = null; }
    var old = $("scene"); if (old) old.remove();
    box.id = "scene"; cap.setAttribute("role", "status"); cap.appendChild(el("b", null, p.r.title)); p.r.say.split("\n").forEach(function (x) { cap.appendChild(el("span", null, x)); });
    box.appendChild(hole); box.appendChild(cap); document.body.appendChild(box); document.documentElement.setAttribute("data-scene", "play");
    // where the card should stop: under the lamps and the words, and still clear of the bottom of the screen
    var from = window.scrollY, H = window.innerHeight, r = card ? card.getBoundingClientRect() : null;
    if (r && r.width < window.innerWidth - 60) { cap.style.left = r.left + "px"; cap.style.right = window.innerWidth - r.right + "px"; }  // two pages or two columns: the words stay over their card
    // a short screen with a tall card (unfolded Duo, largest text): the lines under the title share one, so the words still fit above the card
    if (r && H - 24 - r.height - cap.offsetHeight - 14 < 118) { var ln = [].slice.call(cap.querySelectorAll("span")); if (ln[1]) { ln[0].textContent = ln.map(function (x) { return x.textContent; }).join(" \u00b7 "); ln.slice(1).forEach(function (x) { x.remove(); }); } }
    var least = H < 600 ? 108 : 118; if (r && H - 24 - r.height - cap.offsetHeight - 14 < least) cap.classList.add("tight");
    // a card too tall to share the screen with the words runs off the bottom instead of under them
    var capH = cap.offsetHeight, top = 138 + capH + 14;
    if (r) top = Math.max(least + capH + 14, Math.min(top, H - 24 - r.height));
    var max = Math.max(0, document.documentElement.scrollHeight - H), to = r ? Math.max(0, Math.min(max, from + r.top - top)) : from, at = r ? r.top + from - to : H * .55, pad = DESIGN === "marquee" ? 8 : 0,  /* its cards have no box of their own */
       h = r ? r.height : 0;
    if (r) { hole.style.left = r.left - pad + "px"; hole.style.width = r.width + pad * 2 + "px"; hole.style.height = h + pad * 2 + "px"; hole.style.borderRadius = getComputedStyle(card).borderRadius; }
    else hole.classList.add("none");
    cap.style.top = (!r ? 150 : at - capH - 14 >= least - 1 ? at - capH - 14 : Math.min(at + h + 14, H - capH - 12)) + "px";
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
    clearTimeout(me.end); SCN.play = null; document.documentElement.removeAttribute("data-scene");
    me.box.id = ""; me.box.classList.add("gone"); if (now) me.box.remove(); else setTimeout(function () { me.box.remove(); }, 500);
    if (SCN.late) { SCN.late = false; render(); } else scnDraw();
  }
  // a redraw waits for the end; leaving the slate ends it
  var renderScn = render; render = function () { if (SCN.play) { if (state.view === "lineup") { SCN.late = true; return; } scnEnd(SCN.play, true); } return renderScn.apply(this, arguments); };
  // the game that gave the day its scene: a label on its card
  function scnCard(g) {
    document.querySelectorAll("#lineup-body .scn-card").forEach(function (x) { x.remove(); });
    if (!g) return;
    document.querySelectorAll("#lineup-body .g.panel").forEach(function (c) {
      if (c.scnId !== g.id) return;
      // DJ: "Plays once in a day, but ... they should be able to trigger it again": its label on the card plays it again
      if (REDUCED) { c.appendChild(el("span", "scn-card scn-tag plain", SCN.pick.r.title)); return; }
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

  // ---- Arena intro: the house lights drop, a spotlight in each team's color sweeps in, and the two logos meet over the hardwood ----
  function scnDuel(g) {  // [left team, right team]: side and color. The floor and the light around the card use them too
    var pc = {}; try { pc = pairColors(g); } catch (e) {}
    var d = sideOrder(g).map(function (sd, i) { var gray = function (x) { var v = parseInt(x.slice(1), 16), m = [v >> 16, v >> 8 & 255, v & 255]; return Math.max.apply(0, m) - Math.min.apply(0, m) < 40; }, h = hexOk(pc[sd]) ? pc[sd] : i ? "#7fa8ff" : "#ffd27f", alt = g[sd + "Alt"];
      if (gray(h) && hexOk(alt) && !gray(alt) && lum(alt) > .12) h = alt;  // black and gold Iowa gets a gold light, not a gray one
      var n = parseInt(h.slice(1), 16); return { sd: sd, h: h, c: [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return Math.round(v + (255 - v) * .18); }).join(",") }; });
    document.documentElement.style.setProperty("--scn-l", d[0].c); document.documentElement.style.setProperty("--scn-r", d[1].c);
    return d;
  }
  function scnMark(c, g, sd) {  // the logo made for dark backgrounds; the regular one if that fails; the team's letters if neither loads
    var look = teamLook(g[sd]), seg = logoSeg(g[sd + "Logo"]) || (look && look[0]) || "", big = function (dark) { return logoUrl(seg, dark).replace("w=96&h=96", "w=240&h=240"); };
    var letters = function () { [].forEach.call(c.querySelectorAll("img"), function (x) { x.remove(); }); c.appendChild(el("b", null, abbr(g, sd))); };
    if (!seg) { letters(); return c; }
    var im = document.createElement("img"), dark = LOGO_PICK[seg] !== "l"; im.alt = ""; im.draggable = false;
    im.onerror = function () { if (dark) { dark = false; im.src = big(false); } else letters(); };
    im.src = big(dark); c.appendChild(im); return c;
  }
  // a helmet in the team's color with its logo on the side, facing the other one. The drawing is ours, the same for every team
  function scnHelm(g, t, k) {
    var c = el("div", "scn-helm" + (k ? " flip" : "")), alt = g[t.sd + "Alt"], id = "scnh" + k; if (!hexOk(alt) || colorDist(alt, t.h) < 90) alt = lum(t.h) > .6 ? "#20242e" : "#ffffff";
    c.innerHTML = '<svg viewBox="0 0 130 110" aria-hidden="true"><defs><radialGradient id="' + id + '" cx=".42" cy=".2" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".3" stop-color="#fff" stop-opacity=".08"/><stop offset=".62" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient><clipPath id="' + id + 'c"><path d="M13 66C5 32 30 7 63 7c30 0 47 21 47 46l-29 5c-7 2-8 7-8 13 0 7-1 13-5 19-11 7-32 7-44-3-6-5-9-12-11-21z"/></clipPath></defs>' +
      '<path d="M22 86c12 11 34 12 46 4l5-14 8 14c-3 6-7 9-13 10-17 4-36-1-46-14z" fill="#141821"/>' +
      '<g clip-path="url(#' + id + 'c)"><rect width="130" height="110" class="sh"/><path d="M8 52C14 22 36 9 63 9c24 0 40 13 46 35" fill="none" stroke-width="9" class="st"/><rect width="130" height="110" fill="url(#' + id + ')"/></g>' +
      '<circle cx="66" cy="73" r="4.5" fill="#0b0e15"/>' +
      '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M79 62l39 3c3 11 1 23-7 31l-32-6M78 76l41 3M97 64l3 29M118 65l-8-9" stroke="#0b0e15" stroke-width="8"/><path d="M79 62l39 3c3 11 1 23-7 31l-32-6M78 76l41 3M97 64l3 29M118 65l-8-9" stroke="#c9d2e0" stroke-width="4.2"/></g></svg>';
    c.querySelector(".sh").style.fill = t.h; c.querySelector(".st").style.stroke = alt;
    c.appendChild(scnMark(el("div", "scn-decal"), g, t.sd)); return c;
  }
  // where a scene can draw: y is the line for the logos, over the words (or under them when the words are below the card)
  function scnPlace(box, cy) {
    var g = SCN.pick.r.g, hole = box.firstChild, cap = box.querySelector(".scn-cap"), W = window.innerWidth, H = window.innerHeight;
    var h = parseFloat(hole.style.height) || 0, w = parseFloat(hole.style.width) || Math.min(W - 32, 420), mid = h ? parseFloat(hole.style.left) + w / 2 : W / 2, capY = parseFloat(cap.style.top), above = !h || capY < cy;
    if (h && above) { capY = Math.max(108, cy - h / 2 - 14 - cap.offsetHeight); cap.style.top = capY + "px"; }
    return { g: g, duel: scnDuel(g), cap: cap, W: W, H: H, h: h, w: w, mid: mid, capY: capY, y: above ? Math.max(56, capY - 56) : Math.min(H - 60, capY + cap.offsetHeight + 56), add: function (n) { box.insertBefore(n, cap); return n; } };
  }
  // the two sides come in from the edges and meet over the card: logos in spotlights (basketball), or helmets that collide on the turf (football)
  function scnMeet(box, cx, cy, clash) {
    var rnd = function (a, b) { return a + Math.random() * (b - a); }, p = scnPlace(box, cy), g = p.g, duel = p.duel, cap = p.cap, W = p.W, h = p.h, w = p.w, mid = p.mid, capY = p.capY, y = p.y, add = p.add;
    var floor = add(el("i", "scn-floor" + (clash ? " turf" : ""))); floor.style.top = (h ? cy + h / 2 : capY + cap.offsetHeight) + 18 + "px"; floor.appendChild(el("i"));
    for (var i = 0; i < 36; i++) { var f = add(el("i", "scn-phone")); f.style.left = rnd(1, 99) + "%"; f.style.top = rnd(8, Math.max(40, y + 40)) + "px"; f.style.animationDelay = rnd(0, 1.6) + "s"; }
    if (!clash) [[-.04, 0], [1.04, 1], [.3, 1], [.7, 0]].forEach(function (b, k) {  // four spotlights: they search the dark, then settle on the logos
      var s = add(el("i", "scn-spot")), x = W * b[0], a = Math.atan2(x - (mid + (b[1] ? 48 : -48)), y + 46) * 180 / Math.PI;
      s.style.left = x + "px"; s.style.setProperty("--c", duel[b[1]].c); s.style.setProperty("--a", a + "deg"); s.style.setProperty("--b", a + (k % 2 ? -1 : 1) * rnd(38, 60) + "deg"); s.style.setProperty("--d", a + (k % 2 ? 1 : -1) * rnd(18, 30) + "deg");
    });
    duel.forEach(function (t, k) {
      if (clash) for (var q = 0; q < 9; q++) {  // smoke in the team's color, rolling in behind its helmet
        var m = add(el("i", "scn-smoke")); m.style.left = (k ? mid + rnd(30, W / 2) : mid - rnd(30, W / 2)) + "px"; m.style.top = y + rnd(10, 70) + "px"; m.style.setProperty("--c", q % 3 ? t.c : "255,255,255"); m.style.setProperty("--s", rnd(110, 210) + "px"); m.style.setProperty("--dx", (k ? -1 : 1) * rnd(10, 70) + "px"); m.style.animationDelay = rnd(.1, 1.1) + "s";
      }
      var c = add(clash ? scnHelm(g, t, k) : scnMark(el("div", "scn-crest"), g, t.sd)), off = clash ? 56 : 50; c.style.left = mid + (k ? off : -off) + "px"; c.style.top = y + "px"; c.style.setProperty("--c", t.c); c.style.setProperty("--in", (k ? 1 : -1) * (W / 2 + 120) + "px"); c.style.setProperty("--hit", (k ? 1 : -1) * -14 + "px");
    });
    var hit = add(el("i", "scn-hit")); hit.style.left = mid + "px"; hit.style.top = y + "px";
    for (var j = 0; j < 44; j++) {  // sparks: a burst where they meet, then a fountain from each side of the card
      var sp = add(el("i", "scn-spark")), burst = j < 20, side = j % 2, v = burst ? { x: 0, y: 0, dx: rnd(-150, 150), dy: rnd(-90, 60), at: 1.42 } : { x: (side ? 1 : -1) * (w / 2 - 14), y: 0, dx: rnd(-34, 34), dy: rnd(-190, -80), at: rnd(1.5, 2.6) };
      sp.style.left = mid + v.x + "px"; sp.style.top = (burst || !h ? y : cy - h / 2) + "px"; sp.style.setProperty("--dx", v.dx + "px"); sp.style.setProperty("--dy", v.dy + "px"); sp.style.setProperty("--c", rnd(0, 1) < .4 ? "255,255,255" : duel[side].c); sp.style.animationDelay = v.at + "s";
    }
  }

  // ---- New Year's fireworks: rockets in the two teams' colors go up behind the card, and the new year lights up between the logos ----
  function scnYear(box, cx, cy) {
    var rnd = function (a, b) { return a + Math.random() * (b - a); }, p = scnPlace(box, cy), W = p.W, H = p.H, top = p.h ? cy - p.h / 2 : p.capY + p.cap.offsetHeight, foot = p.h ? cy + p.h / 2 : top;
    var cv = document.createElement("canvas"), x = cv.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1); cv.className = "scn-sky"; cv.width = W * dpr; cv.height = Math.max(1, top * dpr); cv.style.height = top + "px"; p.add(cv);
    var sea = p.h && H - foot > 60 ? document.createElement("canvas") : null, deep = Math.min(H - foot - 14, top * .7), sx = sea && sea.getContext("2d");  // the same sky on the water under the card, at half the detail
    if (sea) { sea.className = "scn-sea"; sea.width = W / 2; sea.height = deep / 2; sea.style.top = foot + 14 + "px"; sea.style.height = deep + "px"; var dark = p.add(el("i", "scn-deep")); dark.style.top = foot + 10 + "px"; p.add(sea); }
    var gold = "255,205,110", L = p.duel[0].c, R = p.duel[1].c, ref = Math.min(W, 620), shells = [];
    // when it bursts (seconds), how far from the middle (-1 to 1), height, color, size, kind (1 = gold willow that hangs and falls)
    [[.75, -.62, .3, L, 1], [1.05, .62, .24, R, 1], [1.45, 0, .34, gold, .8], [1.75, -.85, .62, R, .7], [1.95, .85, .58, L, .7], [2.35, -.45, .12, L, .95], [2.55, .5, .16, R, .95], [2.9, .9, .5, gold, .85, 1], [3.05, -.9, .46, gold, .85, 1], [3.4, -.3, .2, R, 1.05], [3.5, .32, .2, L, 1.05], [3.75, 0, .08, gold, 1.25, 1]].forEach(function (d) {
      var s = { at: d[0], x: p.mid + d[1] * Math.min(W / 2, ref * .5), y: Math.max(24, d[2] * top), c: d[3], fall: d[5], bits: [], sway: rnd(-26, 26) }, n = d[5] ? 54 : 76, v = ref * .3 * d[4];
      for (var i = 0; i < n; i++) { var u = rnd(-1, 1), a = rnd(0, 6.283), q = Math.sqrt(1 - u * u), k = rnd(.88, 1.06) * v * (i % 4 ? 1 : .55); s.bits.push({ x: Math.cos(a) * q * k, y: Math.sin(a) * q * k, w: i % 4 ? 0 : 1, f: rnd(0, 6.283), l: rnd(.8, 1.1) }); }
      shells.push(s);
    });
    var end = function (a, t) { return 1 - Math.exp(-a * t); };
    function paint(t) {
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, top); x.globalCompositeOperation = "lighter"; x.lineCap = "round";
      x.save(); x.beginPath(); x.rect(0, 0, W, top - 3); x.clip();  // the card stays clear: they go off behind it
      shells.forEach(function (s) {
        var up = (t - s.at + .7) / .7, d = t - s.at;
        if (up > 0 && up < 1) {  // the climb, with its tail
          for (var j = 0; j < 9; j++) { var e = Math.max(0, up - j * .028), h = 1 - Math.pow(1 - e, 2.2), px = s.x + s.sway * (1 - h), py = top + 10 + (s.y - top - 10) * h; x.fillStyle = "rgba(255,226,170," + (.95 - j * .1) + ")"; x.beginPath(); x.arc(px, py, 1.9 - j * .16, 0, 7); x.fill(); }
          return;
        }
        var life = s.fall ? 2 : 1.45; if (d < 0 || d > life) return;
        if (d < .4) { var gr = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, 150), al = 1 - d / .4; gr.addColorStop(0, "rgba(255,255,255," + .85 * al + ")"); gr.addColorStop(.18, "rgba(" + s.c + "," + .5 * al + ")"); gr.addColorStop(1, "rgba(" + s.c + ",0)"); x.fillStyle = gr; x.fillRect(s.x - 150, s.y - 150, 300, 300); }
        var drag = s.fall ? 2.6 : 3, g = s.fall ? 46 : 30, back = Math.max(0, d - (s.fall ? .34 : .13)), a1 = end(drag, d), a0 = end(drag, back);
        // lines of one color and nearly one brightness are drawn together: a few strokes a burst instead of 76
        var set = {}, tips = d < .7 ? new Path2D() : null;
        s.bits.forEach(function (b) {
          var q = d / (life * b.l); if (q >= 1) return;
          var al = Math.pow(1 - q, .8); if (q > .5) al *= .55 + .45 * Math.sin(t * 34 + b.f);
          var X = s.x + b.x * a1, Y = s.y + b.y * a1 + g * d * d, key = (b.w ? "255,255,255," : s.c + ",") + (Math.ceil(al * 6) / 6).toFixed(2), l = set[key] || (set[key] = new Path2D());
          l.moveTo(s.x + b.x * a0, s.y + b.y * a0 + g * back * back); l.lineTo(X, Y); if (tips) tips.rect(X - 1.3, Y - 1.3, 2.6, 2.6);
        });
        x.lineWidth = s.fall ? 1.3 : 1.9; for (var key in set) { x.strokeStyle = "rgba(" + key + ")"; x.stroke(set[key]); }
        if (tips) { x.fillStyle = "rgba(255,255,255," + (1 - d / .7).toFixed(2) + ")"; x.fill(tips); }
      });
      x.restore();
      if (sea) { sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, sea.width, sea.height); sx.setTransform(1, 0, 0, -1, 0, sea.height); sx.drawImage(cv, 0, 0, sea.width, sea.height); }
    }
    var run = cv.getAnimations && cv.getAnimations()[0], t0 = performance.now();
    (function step() { if (!cv.isConnected) return; paint((run && run.currentTime != null ? run.currentTime : performance.now() - t0) / 1000); requestAnimationFrame(step); })();
    var off = Math.min(116, p.w / 2 - 42);
    p.duel.forEach(function (t, k) { var c = p.add(scnMark(el("div", "scn-crest"), p.g, t.sd)); c.style.left = p.mid + (k ? off : -off) + "px"; c.style.top = p.y + "px"; c.style.setProperty("--c", t.c); c.style.animationDelay = k ? "1.1s" : ".8s"; });
    var yr = p.add(el("b", "scn-year", String(+todayInHome().slice(0, 4) + (todayInHome().slice(5, 7) === "12" ? 1 : 0)))); yr.style.left = p.mid + "px"; yr.style.fontSize = Math.min(50, (off * 2 - 92) / 2.1) + "px"; yr.style.top = p.y + "px";
  }

  // ---- the preview, for the admin account only ----
  function scnPreview(k) {
    scnSet("slate-scene-try", k); SCN.played = false; if (SCN.play) scnEnd(SCN.play, true);
    if (state.date !== todayInHome()) setDate(todayInHome());
    setView("lineup");
  }
  // Play again, from the strip or the label on the card: right away, wherever the page is (the card glides into view)
  function scnAgain() {
    SCN.played = false; SCN.force = true; scnSet("slate-scene-played", ""); render();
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
    var b = $("scn-bar"), t = scnTry(), k = t || (!slBan() && scnNew()), mode = t ? "try" : "new";
    if (!k || smOn() || state.date !== todayInHome() || !state.settingsLoaded || state.slateStatus !== "ready") { if (b) b.remove(); return; }
    if (b && b.scnMode !== mode + k) { b.remove(); b = null; }
    if (!b) {
      b = el("div", "scn-bar"); b.id = "scn-bar"; b.scnMode = mode + k;
      var tx = el("div", "scn-bar-t"); tx.appendChild(el("b")); tx.appendChild(el("span")); b.appendChild(tx);
      (t ? [["Play again", scnAgain], ["Done", function () { scnSet("slate-scene-try", ""); scnSet("slate-scene-later", t); SCN.played = false; render(); }]]
        : [["Preview", function () { scnPreview(k); }], ["Later", function () { scnSet("slate-scene-later", k); scnBar(); }]]).forEach(function (x) {
        var c = el("button", "scn-bar-b", x[0]); c.type = "button"; c.addEventListener("click", x[1]); b.appendChild(c);
      });
      document.body.appendChild(b);
    }
    b.querySelector("b").textContent = (t ? "Preview: " : "New visual: ") + SCENES[k].name;
    b.querySelector("span").textContent = !t ? "Only you see this" : scnWhy(SCN.pick) + (REDUCED ? ". Reduce Motion is on, so only the label shows" : "");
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
  window.addEventListener("storage", function (e) { if (e.key === "slate-scene-try") { SCN.played = false; render(); } });
