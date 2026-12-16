new Promise(function (done) {
  var D = document, log = [];
  function q(s) { return D.querySelector(s); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var st = D.createElement("style");
  st.textContent = [
    ".vid-cap{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 10px);z-index:200;background:rgba(10,14,20,.94);border:1px solid var(--accent,#3fa35b);border-radius:8px;padding:12px 16px;color:#fff;font:600 21px/1.25 var(--font,inherit);box-shadow:0 10px 30px rgba(0,0,0,.5);transition:opacity .25s,transform .25s;pointer-events:none}",
    ".vid-cap b{display:block;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent,#3fa35b);margin-bottom:3px}",
    ".vid-cap.off{opacity:0;transform:translateY(-8px)}",
    ".vid-tap{position:fixed;z-index:201;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.35);border:3px solid #fff;pointer-events:none;transition:transform .35s,opacity .35s}",
    ".vid-card{position:fixed;inset:0;z-index:300;background:#0b0f14;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#fff;text-align:center;padding:30px;transition:opacity .5s}",
    ".vid-card h1{font:800 64px/1 var(--font,inherit);margin:0;letter-spacing:-.01em}",
    ".vid-card p{font:500 22px/1.35 var(--font,inherit);margin:0;color:#c9d1d9;max-width:320px}",
    ".vid-card i{width:64px;height:4px;background:var(--accent,#3fa35b);border-radius:2px}",
    ".vh,.vh-side,.vh-in,#tour-card,.frd-card{display:none!important}"
  ].join("\n");
  D.head.appendChild(st);
  var cap = D.createElement("div"); cap.className = "vid-cap off"; D.documentElement.appendChild(cap);
  function say(k, t) { cap.textContent = ""; var b = D.createElement("b"); b.textContent = k; cap.appendChild(b); cap.appendChild(D.createTextNode(t)); cap.classList.remove("off"); }
  function hush() { cap.classList.add("off"); }
  function tap(e) {
    if (!e) { log.push("missing tap"); return wait(300); }
    var r = e.getBoundingClientRect(), d = D.createElement("div"); d.className = "vid-tap";
    d.style.left = (r.left + r.width / 2) + "px"; d.style.top = (r.top + r.height / 2) + "px"; d.style.transform = "scale(1.4)"; d.style.opacity = "0";
    D.documentElement.appendChild(d);
    return wait(30).then(function () { d.style.transform = "scale(1)"; d.style.opacity = "1"; return wait(420); })
      .then(function () { d.style.transform = "scale(.8)"; e.click(); return wait(250); })
      .then(function () { d.style.opacity = "0"; setTimeout(function () { d.remove(); }, 400); });
  }
  function card(h, p, ms) {
    var c = D.createElement("div"); c.className = "vid-card";
    var t = D.createElement("h1"); t.textContent = h; c.appendChild(t); c.appendChild(D.createElement("i"));
    var pp = D.createElement("p"); pp.textContent = p; c.appendChild(pp); D.documentElement.appendChild(c);
    return wait(ms).then(function () { c.style.opacity = "0"; return wait(500); }).then(function () { c.remove(); });
  }
  function scrollBy(y, ms) { var y0 = window.scrollY, t0 = performance.now(); return new Promise(function (r) { (function f(now) { var k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; window.scrollTo(0, y0 + y * e); if (k < 1) requestAnimationFrame(f); else r(); })(t0); }); }
  function top() { window.scrollTo(0, 0); }
  function btnText(t) { return Array.prototype.filter.call(D.querySelectorAll("#sl-menu button"), function (b) { return b.textContent.trim() === t; })[0]; }
  function go(v) { if (window.SlateApp && window.SlateApp.go) window.SlateApp.go(v); }
  var p = card("Slate", "Tonight's games, picked for you.", 2600)
  .then(function () { say("Your slate", "Built from your slate rules, so it's unique to you."); return wait(1400); })
  .then(function () { return scrollBy(260, 1500); }).then(function () { return wait(500); }).then(function () { return scrollBy(-260, 900); })
  .then(function () { say("Quick look", "Tap any game for the line, players to watch and the live score."); return wait(600); })
  .then(function () { return tap(q("#lineup-body .g")); }).then(function () { return wait(400); })
  .then(function () { var t = q("#lineup-body .tray"); if (t) { var r = t.getBoundingClientRect(); if (r.bottom > innerHeight - 120) return scrollBy(r.bottom - innerHeight + 160, 900); } })
  .then(function () { return wait(1700); })
  .then(function () { say("Full matchup", "The preview, a live play by play, then the box score."); return tap(q("#lineup-body .tray-fm button, #lineup-body .tray-fm a, #lineup-body .tray-fm > *")); })
  .then(function () { return wait(1500); }).then(function () { return scrollBy(420, 1600); }).then(function () { return wait(900); })
  .then(function () { hush(); go("lineup"); return wait(500); })
  .then(function () { var t = q("#lineup-body .tray"), g = t && t.closest(".g"), m = g && g.querySelector(".g-main"); if (m) m.click(); else if (t) log.push("tray stays"); top(); return wait(500); })
  .then(function () { if (q("#lineup-body .tray")) log.push("tray still open"); })
  .then(function () { var c = q("#lineup-body .g-cw"); if (c) { var r = c.getBoundingClientRect(); window.scrollTo(0, window.scrollY + r.top - innerHeight * 0.55); } say("Watching too", "See when other Slate users have the same game."); return wait(2600); })
  .then(function () { top(); say("View", "Tap View to change how Slate looks."); return wait(900); })
  .then(function () { return tap(q("#lineup-body .sl-sort")); }).then(function () { return wait(1200); })
  .then(function () { say("Four designs", "Classic, Glass, Marquee and Press Box. Plus light or dark and text size."); return tap(btnText("Glass")); })
  .then(function () { return wait(1500); }).then(function () { return tap(btnText("Marquee")); })
  .then(function () { return wait(1500); }).then(function () { return tap(btnText("Press Box")); })
  .then(function () { return wait(1500); }).then(function () { return tap(btnText("Classic")); })
  .then(function () { return wait(900); }).then(function () { return tap(q("#lineup-body .sl-sort")); }).then(function () { return wait(500); })
  .then(function () { say("Suggestions", "Great games your rules didn't pick. Tap + to add one."); return tap(q("#lineup-body .ssg-btn:not(.ds-quick):not(.frd-btn)")); })
  .then(function () { return wait(2800); }).then(function () { return tap(q("#sheet-ssg .ssg-x")); }).then(function () { return wait(400); })
  .then(function () { say("Friends", "See what your friends are watching, and add their games to yours."); return tap(q("#lineup-body .frd-btn")); })
  .then(function () { return wait(2800); }).then(function () { return tap(q("#sheet-frd .ssg-x")); }).then(function () { return wait(400); })
  .then(function () { say("Board", "Your games, live on your Lock Screen."); return tap(q("#n3-bd")); })
  .then(function () { return wait(2600); }).then(function () { return tap(q("#btn-x-board")); }).then(function () { return wait(400); })
  .then(function () { say("Explore", "The day in sports, and Make Picks: call the winners and climb the leaderboard."); return tap(q('#n3-bar [data-p="news"]')); })
  .then(function () { return wait(1300); })
  .then(function () { var t = q(".dv-tabs button:nth-child(2)"); if (t) t.click(); top(); return wait(1800); })
  .then(function () { return scrollBy(300, 1400); }).then(function () { return wait(900); })
  .then(function () { say("All games", "Every game today, league by league."); return tap(q('#n3-bar [data-p="games"]')); })
  .then(function () { return wait(2600); })
  .then(function () { hush(); return card("Slate", "Never miss a game you care about.", 2800); })
  .then(function () { done("ok " + log.join(",")); }, function (e) { done("err " + e + " " + log.join(",")); });
});
