  // ---- Live feed: what moved the win chance (DJ, Jan 1, 2027; he picked "Chart with the plays that moved it") ----
  // Tapping the win probability bar opens ESPN's win chance after every play, across the whole width: the home team's chance runs up, the
  // away team's down, 50% is the dashed middle. Up to three plays that moved it most are numbered on the line and named under it; a tap goes
  // to the play. Everything comes from the summary the feed itself was drawn from, so a delay on the feed holds here too: never fetch here.
  var FX_SWING = 0.025;   // the smallest move worth naming (it shows as 3 points)
  function fxWpOpen() { try { return localStorage.getItem("slate-feed-wpline") === "1"; } catch (e) { return false; } }
  // the home team's chance after each play. ESPN now and then sends one wild number that the next play takes straight back (a kneel-down at
  // 100%, then 50%): those points are left out, so they are neither drawn nor named.
  function fxWpPoints(sum) {
    var byId = {}, w = []; fxPlays(sum).forEach(function (p) { byId[String(p.id || "")] = p; });
    (sum.winprobability || []).forEach(function (x) { var h = x.homeWinPercentage == null ? NaN : Number(x.homeWinPercentage), p = byId[String(x.playId)]; if (!isNaN(h) && p) w.push({ h: h, p: p, id: String(x.playId) }); });
    return w.filter(function (x, i) {
      if (!i || i === w.length - 1) return true; var a = x.h - w[i - 1].h, b = w[i + 1].h - x.h;
      return !(Math.abs(a) > 0.12 && a * b < 0 && Math.abs(b) > 0.6 * Math.abs(a));
    });
  }
  function fxWpSwings(w) {
    var out = []; for (var i = 1; i < w.length; i++) {
      var p = w[i].p, ty = String((p.type || {}).text || ""), d = w[i].h - w[i - 1].h;
      if (Math.abs(d) < FX_SWING || /^end\b|timeout|^kickoff$|coin toss|two-minute|review|challenge|substitution|jump ?ball/i.test(ty) || /\bkneel/i.test(String(p.text || ""))) continue;
      out.push({ i: i, d: d, a: w[i - 1].h, b: w[i].h, p: p, id: w[i].id });
    }
    return out.sort(function (x, y) { return Math.abs(y.d) - Math.abs(x.d); }).slice(0, 3).sort(function (x, y) { return x.i - y.i; });
  }
  // the play in the feed's own words: football's card title; basketball's with the player in front
  function fxWpTitle(g, p, ix) {
    var t = ""; try { if (BX_SPORT[g.league] === "football") t = fdRead(p, ix).title; else { var r = hpRead(p, ix), n = r.P ? fdShort(r.P) : ""; t = n && r.title.indexOf(n) < 0 ? n + ": " + r.title.charAt(0).toLowerCase() + r.title.slice(1) : r.title; } } catch (e) {}
    return t || String(p.text || "");
  }
  function fxWpPer(g, q) { var half = g.league === "ncaam", reg = half ? 2 : 4; return q > reg ? (q > reg + 1 ? q - reg : "") + "OT" : half ? (q === 1 ? "1st half" : "2nd half") : "Q" + q; }
  function fxWpChart(g, w, sw) {
    var n = w.length, H = 100, X = function (i) { return i * 100 / (n - 1); }, Y = function (h) { return (1 - h) * H; }, pc = function (v) { return v.toFixed(2) + "%"; };
    var box = el("div", "fx-wpbox"), plot = el("div", "fx-wpplot"), now = w[n - 1].h, lead = now >= 0.5 ? "home" : "away";
    var NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), mk = function (to, tag, at) { var e = document.createElementNS(NS, tag); Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); to.appendChild(e); return e; };
    svg.setAttribute("viewBox", "0 0 100 " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("class", "fx-wpsvg"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Win chance through the game, from ESPN. " + abbr(g, lead) + " now " + Math.round((lead === "home" ? now : 1 - now) * 100) + " percent.");
    var thin = { stroke: "var(--line)", "stroke-width": 1, "vector-effect": "non-scaling-stroke" };
    [0, 50, 100].forEach(function (y) { mk(svg, "line", Object.assign({ x1: 0, x2: 100, y1: y, y2: y }, thin, y === 50 ? { "stroke-dasharray": "3 4" } : {})); });
    // each quarter's stretch, named under it (a stretch too short for its name goes without)
    var per = []; w.forEach(function (x, i) { var q = fxPer(x.p), reg = g.league === "ncaam" ? 2 : 4, k = Math.min(q, reg + 1); if (q && (!per.length || k > per[per.length - 1].k)) per.push({ k: k, i: i }); });
    var names = el("div", "fx-wpq");
    per.forEach(function (a, j) { var x0 = X(a.i), x1 = j + 1 < per.length ? X(per[j + 1].i) : 100;
      if (j) mk(svg, "line", Object.assign({ x1: x0, x2: x0, y1: 0, y2: H }, thin));
      if (x1 - x0 < (g.league === "ncaam" ? 18 : 8)) return; var s = el("span", null, fxWpPer(g, a.k)); s.style.left = pc((x0 + x1) / 2); names.appendChild(s); });
    // the line in the color of the team that's ahead: one copy clipped to each half
    var pts = w.map(function (x, i) { return X(i).toFixed(2) + "," + Y(x.h).toFixed(2); }).join(" ");
    ["home", "away"].forEach(function (sd) {
      var half = document.createElementNS(NS, "svg"), top = sd === "home"; Object.entries({ x: 0, y: top ? 0 : 50, width: 100, height: 50, viewBox: "0 " + (top ? 0 : 50) + " 100 50", preserveAspectRatio: "none", overflow: "hidden" }).forEach(function (a) { half.setAttribute(a[0], a[1]); });
      var c = fdTint(g, sd); svg.appendChild(half);
      mk(half, "polygon", { points: "0,50 " + pts + " 100,50", fill: c, opacity: 0.2 });
      mk(half, "polyline", { points: pts, fill: "none", stroke: c, "stroke-width": 2.5, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" });
    });
    plot.appendChild(svg);
    ["home", "away"].forEach(function (sd) { var t = el("b", "fx-wpt " + sd, abbr(g, sd)); t.style.color = fdTint(g, sd); plot.appendChild(t); });
    // the numbers on the line; two that would sit on top of each other are moved apart sideways
    var at = sw.map(function (s) { return { x: X(s.i), y: Y(s.b) }; }), near = 6.5;
    for (var k = 1; k < at.length; k++) if (at[k].x - at[k - 1].x < near && Math.abs(at[k].y - at[k - 1].y) < 20) at[k].x = at[k - 1].x + near;
    for (k = at.length - 1; k >= 0; k--) { var max = k === at.length - 1 ? 98 : Math.abs(at[k + 1].y - at[k].y) < 20 ? at[k + 1].x - near : 98; if (at[k].x > max) at[k].x = max; }
    sw.forEach(function (s, j) { var m = el("i", "fx-wpn", String(j + 1)), c = fdTint(g, s.d > 0 ? "home" : "away"); m.setAttribute("aria-hidden", "true"); m.style.cssText = "left:" + pc(at[j].x) + ";top:" + pc(at[j].y); m.style.background = c; m.style.color = fdNumInk(c); plot.appendChild(m); });
    var ax = el("div", "fx-wpax"); ax.setAttribute("aria-hidden", "true"); ["100%", "50%", "100%"].forEach(function (t) { ax.appendChild(el("span", null, t)); });
    box.appendChild(plot); box.appendChild(ax); box.appendChild(names); return box;
  }
  function fxWinLine(body, g, sum) {
    var wr = body.querySelector(".fd-wp"); if (!wr) return; var w = fxWpPoints(sum); if (w.length < 3) return;
    var open = fxWpOpen(); wr.classList.add("fx-wptap"); wr.setAttribute("role", "button"); wr.setAttribute("tabindex", "0"); wr.setAttribute("aria-expanded", open ? "true" : "false");
    wr.title = open ? "Hide what moved the win chance" : "Show what moved the win chance";
    var flip = function (e) { if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation(); try { localStorage.setItem("slate-feed-wpline", open ? "0" : "1"); } catch (x) {} fdKeepY(renderFeed); };
    wr.addEventListener("click", flip); wr.addEventListener("keydown", flip);
    if (!open) return;
    var sw = fxWpSwings(w), ix = sw.length ? (BX_SPORT[g.league] === "football" ? fdIndex(sum) : hpIndex(sum)) : null;
    var card = el("div", "fx-wpc"); card.appendChild(el("b", "fx-wph", "What moved it")); card.appendChild(fxWpChart(g, w, sw));
    sw.forEach(function (s, j) {
      var sd = s.d > 0 ? "home" : "away", c = fdTint(g, sd), of = function (h) { return Math.round((sd === "home" ? h : 1 - h) * 100); }, q = fxPer(s.p), ck = String((s.p.clock || {}).displayValue || "");
      var ot = q > (g.league === "ncaam" ? 2 : 4), when = (g.league === "ncaam" && !ot ? (q === 1 ? "1st" : "2nd") : fxWpPer(g, q)) + (ck && !(ot && /^0:00$/.test(ck)) ? " " + ck : "");
      var b = el("button", "fx-wpr"); b.type = "button"; var m = el("i", "fx-wpn", String(j + 1)); m.style.background = c; m.style.color = fdNumInk(c); b.appendChild(m);
      var t = el("span", "fx-wpw"); t.appendChild(el("b", null, fxWpTitle(g, s.p, ix))); t.appendChild(el("span", null, when + " \u00b7 " + abbr(g, sd) + " " + of(s.a) + "% to " + of(s.b) + "%")); b.appendChild(t);
      var up = el("strong", null, abbr(g, sd) + " +" + (of(s.b) - of(s.a))); up.style.color = c; b.appendChild(up);
      b.addEventListener("click", function (e) { e.stopPropagation(); fxGoPlay(body, s.id); }); card.appendChild(b);
    });
    if (!sw.length) card.appendChild(el("p", "fx-wpk", "No single play has moved it 3 points yet."));
    wr.parentNode.insertBefore(card, wr.nextSibling);
  }
