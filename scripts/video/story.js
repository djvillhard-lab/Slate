// Slate in a minute (3.265.0): the app being used, filmed by scripts/shots.py --video. Nothing is drawn over the app but
// a tap circle; the words go above the phone in stage.html. Returns the steps (mark: when each headline starts) and the
// taps (where the camera looks), in seconds from the start. docs/pages/tour.md.
new Promise(function (done) {
  var D = document, T0 = performance.now(), marks = [], taps = [], miss = [];
  function now() { return (performance.now() - T0) / 1000; }
  function q(s) { var l = D.querySelectorAll(s); for (var i = 0; i < l.length; i++) { var r = l[i].getBoundingClientRect(); if (r.width > 2 && r.height > 2) return l[i]; } return null; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var st = D.createElement("style");
  st.textContent = ".vid-tap{position:fixed;z-index:400;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(255,255,255,.3);border:3px solid #fff;box-shadow:0 0 0 6px rgba(95,208,124,.35);pointer-events:none;transition:transform .3s,opacity .3s}" +
    ".vh,.vh-side,.vh-in,#tour-card,.frd-card,#toast{display:none!important}";
  D.head.appendChild(st);
  function mark(k, h, s, f) { marks.push({ t: now(), k: k, h: h, s: s || "", f: f }); }
  function look(y) { taps.push({ t: now(), y: y }); }
  function tap(sel) {
    var e = typeof sel === "string" ? q(sel) : sel;
    if (!e) { miss.push(String(sel)); return wait(300); }
    var r = e.getBoundingClientRect(), c = D.createElement("div"); c.className = "vid-tap";
    c.style.left = (r.left + r.width / 2) + "px"; c.style.top = (r.top + r.height / 2) + "px"; c.style.transform = "scale(1.5)"; c.style.opacity = "0";
    D.documentElement.appendChild(c); look(r.top + r.height / 2);
    return wait(30).then(function () { c.style.transform = "scale(1)"; c.style.opacity = "1"; return wait(550); })
      .then(function () { c.style.transform = "scale(.8)"; e.click(); return wait(250); })
      .then(function () { c.style.opacity = "0"; setTimeout(function () { c.remove(); }, 400); });
  }
  function scrollBy(y, ms) { var y0 = window.scrollY, t0 = performance.now(); return new Promise(function (r) { (function f(n) { var k = Math.min(1, (n - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; window.scrollTo(0, y0 + y * e); if (k < 1) requestAnimationFrame(f); else r(); })(t0); }); }
  function menuBtn(t) { return Array.prototype.filter.call(D.querySelectorAll("#sl-menu button"), function (b) { return b.textContent.trim() === t; })[0]; }
  function go(v) { if (window.SlateApp && window.SlateApp.go) window.SlateApp.go(v); }
  var H = innerHeight;
  Promise.resolve()
  .then(function () { mark("Your slate", "Tonight's games, picked for you.", "Built from your slate rules, so it's unique to you.", 0); look(H * .3); return wait(1600); })
  .then(function () { return scrollBy(240, 1400); }).then(function () { return wait(400); }).then(function () { return scrollBy(-240, 800); })
  .then(function () { mark("Quick look", "Tap a game for a quick look.", "The line, players to watch, then the live score."); return tap("#lineup-body .g"); })
  .then(function () { return wait(500); })
  .then(function () { var t = q("#lineup-body .tray"); if (t) { var r = t.getBoundingClientRect(); look(r.top + r.height / 2); if (r.bottom > H - 110) return scrollBy(r.bottom - H + 150, 800); } })
  .then(function () { return wait(1500); })
  .then(function () { mark("Full matchup", "Full matchup has it all.", "The preview, a live play by play, then the box score."); return tap("#lineup-body .tray-fm > *"); })
  .then(function () { look(H * .3); return wait(1300); }).then(function () { return scrollBy(380, 1500); }).then(function () { return wait(700); })
  .then(function () { mark("Getting around", "Back takes you to your slate.", "Top left on every page you open."); return tap("#dock-back"); })
  .then(function () { return wait(500); })
  .then(function () { var t = q("#lineup-body .tray"), g = t && t.closest(".g"), m = g && g.querySelector(".g-main"); if (m) m.click(); window.scrollTo(0, 0); return wait(700); })
  .then(function () { mark("Change the day", "Arrows change the day.", "Look back at last night, or ahead to tomorrow."); return tap('#n3-dr .n3-dra[aria-label="Previous day"]'); })
  .then(function () { return wait(2700); }).then(function () { return tap('#n3-dr .n3-dra[aria-label="Next day"]'); }).then(function () { return wait(900); })
  .then(function () { window.scrollTo(0, 0); mark("View", "View changes the look.", "Four designs, light or dark, and text size."); return tap("#lineup-body .sl-sort"); })
  .then(function () { return wait(900); }).then(function () { return tap(menuBtn("Glass")); })
  .then(function () { return wait(1100); }).then(function () { return tap(menuBtn("Marquee")); })
  .then(function () { return wait(1100); }).then(function () { return tap(menuBtn("Press Box")); })
  .then(function () { return wait(1100); }).then(function () { return tap(menuBtn("Classic")); })
  .then(function () { return wait(700); }).then(function () { return tap("#lineup-body .sl-sort"); }).then(function () { return wait(400); })
  .then(function () { mark("Suggestions", "✦ finds what you missed.", "Good games your rules didn't pick. Tap + to add one."); return tap("#lineup-body .ssg-btn:not(.ds-quick):not(.frd-btn)"); })
  .then(function () { look(H * .45); return wait(2300); }).then(function () { return tap("#sheet-ssg .ssg-x"); }).then(function () { return wait(400); })
  .then(function () { mark("Friends", "See what friends are watching.", "Add a friend by username, then see each other's slate."); return tap("#lineup-body .frd-btn"); })
  .then(function () { look(H * .45); return wait(2300); }).then(function () { return tap("#sheet-frd .ssg-x"); }).then(function () { return wait(400); })
  .then(function () { mark("Board", "Board: scores on your Lock Screen.", "Your slate's games in one live scoreboard."); return tap("#n3-bd"); })
  .then(function () { look(H * .7); return wait(2200); }).then(function () { return tap("#btn-x-board"); }).then(function () { return wait(400); })
  .then(function () { mark("Explore", "Explore is on the left.", "The day in sports, and Make Picks on the best games."); return tap('#n3-bar [data-p="news"]'); })
  .then(function () { look(H * .3); return wait(1500); }).then(function () { return tap(".dv-tabs button:nth-child(2)"); })
  .then(function () { look(H * .35); return wait(1800); })
  .then(function () { mark("All games", "All games is on the right.", "Every game today, league by league."); return tap('#n3-bar [data-p="games"]'); })
  .then(function () { look(H * .3); return wait(2200); })
  .then(function () { mark("More pages", "Tap the lit hammer for more.", "Box Office, On TV, Teams and Standings."); return tap('#n3-bar [data-p="lineup"]'); })
  .then(function () { return wait(800); }).then(function () { return tap('#n3-bar [data-p="lineup"]'); })
  .then(function () { look(H); return wait(2200); })
  .then(function () { return tap('#n3-bar [data-p="lineup"]'); }).then(function () { return wait(500); })
  .then(function () { mark("Settings", "Settings holds the rest.", "Slate rules, alerts, the look, and this video."); return tap("#l-btn-settings, #btn-settings"); })
  .then(function () { look(H * .35); return wait(2400); })
  .then(function () { done(JSON.stringify({ end: now(), marks: marks, taps: taps, miss: miss })); }, function (e) { done(JSON.stringify({ error: String(e), miss: miss })); });
});
