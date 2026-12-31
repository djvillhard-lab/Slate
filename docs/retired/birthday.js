// LeBron's birthday banner and popup (DJ, Dec 30, 2026; Web 4.20.0 to 4.20.4). Shown that day only, taken out Dec 31 to free room
// ("Remove it tomorrow"). To bring it back, for him or someone else:
// 1. Put the code below in src/app/293-birthday.js and the styles at the end in src/styles/147-birthday.css, with a
//    {{styles/147-birthday.css}} line in src/shell.html.
// 2. Set BD_DAY, and update the age and season line, the headshot (BD_IMG), the balloons, the team (its game and cake color), and use a new BD_KEY,
//    so people who closed the last one see it.
// 3. In renderLineup (170-slate-page.js) put "td && bdCard()" first in the banner list. In smHome (287-simple.js), before the live/next/done
//    lists: var bd = state.date === t && bdCard(true); if (bd) body.appendChild(bd);
// 4. DESIGN.md, Motion: a popup someone opens for fun may move for as long as it is open.

  // ---------- LeBron's birthday (DJ, Dec 30, 2026) ----------
  // "a banner that says to press it and it'll be a LeBron head popup saying happy birthday with a fun visual". Today's slate, that
  // day only, for everyone. His face is ESPN's own headshot, never edited: the cake, balloons, chalk and confetti are drawn around
  // it. "Toss the chalk" (or a tap on him) is his pregame routine. Everything here can go after the day (docs/pages/slate.md).
  var BD_DAY = "2026-12-30", BD_IMG = "https://a.espncdn.com/i/headshots/nba/players/full/1966.png", BD_KEY = "slate-bday-lbj";
  function bdGet() { try { return localStorage.getItem(BD_KEY) || ""; } catch (e) { return ""; } }
  function bdSet(v) { try { localStorage.setItem(BD_KEY, v); } catch (e) {} }
  // DJ, same day: "for everyone today" and "Keep the LeBron banner until it's closed by the user". So it's ahead of every other
  // banner all day, opened or not, until its x is tapped, and at the top of Simple mode too (sm)
  function bdCard(sm) {
    if (todayInHome() !== BD_DAY || smOn() !== !!sm || tour.open || bdGet() === "hid") return null;
    var c = el("div", "app-upd bd-1"), go = el("button", "au-go bd-go"), im = el("img"), sp = el("span"), x = el("button", "au-x", "\u2715"); c.id = "bday-card"; go.type = x.type = "button";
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
    var end = function () { document.removeEventListener("keydown", key); b.remove(); }, key = function (e) { if (e.key === "Escape") end(); };
    document.addEventListener("keydown", key); x.addEventListener("click", end); toss.addEventListener("click", function () { bdToss(true); }); st.addEventListener("click", function () { bdToss(true); });
    b.addEventListener("touchmove", function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    b.tabIndex = -1; b.focus({ preventScroll: true }); setTimeout(function () { bdToss(false); }, 650);
  }

/* ---- styles/147-birthday.css ----
// LeBron's birthday, Dec 30, 2026 (293-birthday.js): the banner's little photo and the popup. Can go after the day. 
.bd-go img { width: 44px; height: 44px; flex: none; border-radius: 50%; object-fit: cover; object-position: 50% 30%; background: #1d428a; }
#bday { flex-direction: column; align-items: center; justify-content: center; overflow: hidden; box-sizing: border-box; padding: calc(max(16px, env(safe-area-inset-top, 0px)) + 28px) 16px calc(max(16px, env(safe-area-inset-bottom, 0px)) + 8px) 16px; background: radial-gradient(circle at 50% 55%, #1c3f86, #081229 75%) !important; color: #fff; text-align: center; outline: 0; animation: bdIn .25s ease-out; z-index: 46 !important; }
#bday > * { position: relative; }
#bday h3 { margin: 0; font-size: 28px; line-height: 1.1; font-weight: 800; font-stretch: 112%; color: #fff; }
#bday p { margin: 6px 0 0; font-size: 15px; font-weight: 700; color: #d5def0; }
#bday .bd-gm { margin-top: 2px; font-size: 13px; }
#bday .bd-rays { position: absolute; left: 50%; top: 55%; width: 220vmax; height: 220vmax; margin: -110vmax 0 0 -110vmax; background: repeating-conic-gradient(rgba(242,191,63,.17) 0 9deg, transparent 9deg 24deg); -webkit-mask-image: radial-gradient(#000, transparent 42%); mask-image: radial-gradient(#000, transparent 42%); animation: bdSpin 80s linear infinite; }
.bd-stage { flex: 0 1 460px; min-height: 0; width: 100%; max-width: 430px; margin-top: 12px; cursor: pointer; }
.bd-stage svg { display: block; width: 100%; height: 100%; overflow: visible; }
.bd-stage text { font: 900 118px var(--font); fill: url(#bd-au); stroke: #9a6508; stroke-width: 2; }
.bd-man { animation: bdMan .9s cubic-bezier(.2,1.5,.4,1) .25s both; }
.bd-bl { animation: bdUp .9s ease-out both, bdBob 3.4s ease-in-out 1s infinite alternate; }
.bd-bl.b { animation-delay: .15s, 1.6s; }
.bd-fl { transform-box: fill-box; transform-origin: 50% 100%; animation: bdFl .5s ease-in-out infinite alternate; }
.bd-stage i { position: absolute; left: 50%; pointer-events: none; opacity: 0; }
.bd-puff { top: 72%; width: var(--s); height: var(--s); margin: calc(var(--s) / -2); border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,.85), rgba(255,255,255,.3) 45%, transparent 70%); animation: bdPuff 1.7s ease-out; }
.bd-conf { top: 72%; left: calc(50% + var(--x)) !important; width: 8px; height: 13px; border-radius: 1px; background: var(--c); animation: bdConf 2.6s linear; }
.bd-foot { display: flex; gap: 8px; width: 100%; max-width: 430px; margin-top: 16px; }
.bd-foot button { flex: 1; min-height: 48px; border-radius: 16px; font: 800 16px var(--font); color: #fff; background: rgba(255,255,255,.14); border: 1px solid rgba(255,255,255,.28); }
.bd-foot .bd-toss { flex: 2; background: #fff; color: #10275a; }
@keyframes bdIn { from { opacity: 0; } }
@keyframes bdSpin { to { transform: rotate(360deg); } }
@keyframes bdMan { from { transform: translateY(250px); } }
@keyframes bdUp { from { opacity: 0; transform: translateY(260px); } }
@keyframes bdBob { from { transform: rotate(-1.5deg); } to { transform: translateY(-9px) rotate(1.5deg); } }
@keyframes bdFl { from { transform: scale(.85,.8) rotate(-4deg); } to { transform: scale(1.05,1.15) rotate(4deg); } }
@keyframes bdPuff { 0% { opacity: 0; transform: scale(.3); } 18% { opacity: .95; } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(2.1); } }
@keyframes bdConf { 0% { opacity: 1; transform: none; animation-timing-function: cubic-bezier(.1,.7,.4,1); } 35% { opacity: 1; transform: translate(calc(var(--dx) * .7), var(--up)) rotate(calc(var(--r) * .4)); animation-timing-function: cubic-bezier(.5,0,.9,.7); } 85% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) rotate(var(--r)); } }
// first in line that day, even before a new iPhone version; bigger words in Simple mode 
#view-lineup:has(.bd-1) > #app-upd { display: none; }
#lineup-body > .bd-1.app-upd { display: flex !important; }
#sm .bd-1 { margin: 0; } #sm .bd-1 b { font-size: 1.3em; } #sm .bd-1 em { font-size: 1.1em; }
*/
