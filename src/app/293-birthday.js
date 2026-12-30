  // ---------- LeBron's birthday (DJ, Dec 30, 2026) ----------
  // "a banner that says to press it and it'll be a LeBron head popup saying happy birthday with a fun visual". Today's slate, that
  // day only, for everyone. His face is ESPN's own headshot, never edited: the cake, balloons, chalk and confetti are drawn around
  // it. "Toss the chalk" (or a tap on him) is his pregame routine. Everything here can go after the day (docs/pages/slate.md).
  var BD_DAY = "2026-12-30", BD_IMG = "https://a.espncdn.com/i/headshots/nba/players/full/1966.png", BD_KEY = "slate-bday-lbj";
  function bdGet() { try { return localStorage.getItem(BD_KEY) || ""; } catch (e) { return ""; } }
  function bdSet(v) { try { localStorage.setItem(BD_KEY, v); } catch (e) {} }
  // first: the call for the front of the line. Once opened, the banner goes to the back of it, so the others get their turn and
  // the popup can still be opened again. Closing the banner puts it away for good
  // 4.20.x (DJ: "for everyone today"): ahead of every other banner until opened, and at the top of Simple mode (sm), which has no others
  function bdCard(first, sm) {
    var was = bdGet(); if (todayInHome() !== BD_DAY || smOn() !== !!sm || tour.open || was === "hid" || (!sm && !!was === !!first)) return null;
    var c = el("div", "app-upd"), go = el("button", "au-go bd-go"), im = el("img"), sp = el("span"), x = el("button", "au-x", "\u2715"); c.id = "bday-card"; if (first) c.classList.add("bd-1"); go.type = x.type = "button";
    im.alt = ""; im.src = BD_IMG; im.addEventListener("error", function () { im.remove(); }); go.appendChild(im);
    sp.appendChild(el("b", null, "It's LeBron's birthday")); sp.appendChild(el("em", null, "Tap for a surprise.")); go.appendChild(sp);
    go.addEventListener("click", bdOpen);
    x.setAttribute("aria-label", "Hide this banner"); x.addEventListener("click", function () { bdSet("hid"); c.remove(); });
    c.appendChild(go); c.appendChild(x); return c;
  }
  window.addEventListener("storage", function (e) { if (e.key === BD_KEY && e.newValue === "hid" && $("bday-card")) $("bday-card").remove(); });  // the open Duo's other page
  function bdBall(n, x, cls) { return '<g class="' + cls + '"><path d="M' + x + ' 128q-9 40 2 78t-4 62" fill="none" stroke="#e8c877" stroke-width="1.5"/><text x="' + x + '" y="126" text-anchor="middle">' + n + "</text></g>"; }
  function bdArt() {
    var s = "", i, x;
    for (i = 0; i < 7; i++) { x = 50 + i * 40; s += '<g><rect x="' + (x - 3) + '" y="238" width="6" height="30" rx="2" fill="' + (i % 2 ? "#e01234" : "#fff") + '"/><path class="bd-fl" style="animation-delay:-' + i * .23 + 's" d="M' + x + ' 220c7 9 5 16 0 16s-7-7 0-16z" fill="#ffc93c"/></g>'; }
    var drip = "M14 268", w = [22, 34, 18, 30, 24, 36, 20, 32, 22, 30, 18, 26];
    w.forEach(function (d) { drip += "v" + d + "a13 9 0 0 0 26 0v-" + d; });
    var balls = ""; for (i = 0; i < 5; i++) { x = 66 + i * 52; balls += '<g fill="none" stroke="#5b2408" stroke-width="1.6"><circle cx="' + x + '" cy="336" r="11" fill="#e8772e"/><path d="M' + (x - 11) + " 336h22M" + x + " 325v22M" + (x - 8) + " 328q8 8 0 16M" + (x + 8) + ' 328q-8 8 0 16"/></g>'; }
    return '<svg viewBox="0 0 340 360" aria-hidden="true"><defs><linearGradient id="bd-au" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#f2bf3f"/><stop offset=".55" stop-color="#c98a14"/><stop offset="1" stop-color="#ffdf7e"/></linearGradient><clipPath id="bd-cut"><path d="M0-60h340v328H0z"/></clipPath></defs>' +
      bdBall(4, 52, "bd-bl") + bdBall(2, 290, "bd-bl b") + '<g clip-path="url(#bd-cut)"><image class="bd-man" href="' + BD_IMG + '" x="8" y="56" width="324" height="235"/></g>' + s +
      '<path d="M14 268h312v84q0 8-8 8H22q-8 0-8-8z" fill="#1d428a"/>' + balls + '<path d="' + drip + 'z" fill="#fff"/></svg>';
  }
  // confetti from both ends of the cake, away from his face, or a chalk cloud with confetti through it
  function bdToss(chalk) {
    var st = document.querySelector("#bday .bd-stage"); if (!st || REDUCED) return;
    var rnd = function (a, b) { return a + Math.random() * (b - a); }, cols = ["#e01234", "#ffffff", "#f2bf3f", "#4f83e6"], n = chalk ? 64 : 44;
    for (var i = 0; i < n; i++) {
      var puff = chalk && i < 34, p = el("i", puff ? "bd-puff" : "bd-conf"), a = rnd(-1, 1), v = puff ? { s: rnd(26, 84) + "px", dx: a * 190 + "px", dy: rnd(-300, -90) + "px" } : { x: (i % 2 ? 44 : -44) + "%", dx: (i % 2 ? 1 : -1) * rnd(-90, 60) + "px", up: rnd(-420, -170) + "px", dy: rnd(60, 260) + "px", r: rnd(-900, 900) + "deg", c: cols[i % 4] };
      for (var k in v) p.style.setProperty("--" + k, v[k]);
      p.style.animationDelay = rnd(0, puff ? .25 : .45) + "s"; p.addEventListener("animationend", function () { this.remove(); }); st.appendChild(p);
    }
  }
  function bdOpen() {
    if ($("bday")) return;
    var b = el("div", "sheet-backdrop open"), st = el("div", "bd-stage"), t = el("h3", null, "Happy birthday, LeBron"), ft = el("div", "bd-foot"), toss = el("button", "bd-toss", "Toss the chalk"), x = el("button", "bd-x", "Close");
    b.id = "bday"; t.id = "bday-t"; toss.type = x.type = "button"; b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true"); b.setAttribute("aria-labelledby", "bday-t");
    st.innerHTML = bdArt(); var man = st.querySelector(".bd-man"); man.addEventListener("error", function () { man.remove(); });
    b.appendChild(el("i", "bd-rays")); b.appendChild(t); b.appendChild(el("p", null, "42 today, in his 24th NBA season"));
    // his team's game that day, from the day's own list
    var g = games().filter(function (q) { return q.league === "nba" && /76ers/.test(q.away + q.home) && status(q).kind !== "over"; })[0];
    if (g) b.appendChild(el("p", "bd-gm", pairText(g, function (sd) { return short(g, sd); }, " at ") + (status(g).kind === "live" ? ", on now" : ", " + timeText(g.start) + (state.date === BD_DAY ? " today" : ""))));
    if (!REDUCED) ft.appendChild(toss); ft.appendChild(x); b.appendChild(st); b.appendChild(ft); document.body.appendChild(b);
    var end = function () { document.removeEventListener("keydown", key); b.remove(); if (state.view === "lineup") keepScroll(renderLineup); }, key = function (e) { if (e.key === "Escape") end(); };
    document.addEventListener("keydown", key); x.addEventListener("click", end); toss.addEventListener("click", function () { bdToss(true); }); st.addEventListener("click", function () { bdToss(true); });
    b.addEventListener("touchmove", function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    if (!bdGet()) bdSet("seen"); b.tabIndex = -1; b.focus({ preventScroll: true }); setTimeout(function () { bdToss(false); }, 650);
  }
