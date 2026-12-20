  // ---------- Live feed extras (DJ, Dec 19, 2026: "implement everything, including the extras") ----------
  // Nine ideas DJ picked from the Live feed ideas page. Each draws on top of the feed every sport already builds (145-149),
  // called from fdSettle after each redraw, like Explain this call. Only ESPN's own numbers, or counts of ESPN's plays.
  var FX = { seen: {}, snap: {} };
  function fxStore(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "{}") || {}; localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return {}; } }
  function fxScore(sum) {  // the score in ESPN's summary, { a, h }
    var comp = ((sum && sum.header || {}).competitions || [])[0] || {}, o = {};
    (comp.competitors || []).forEach(function (k) { o[k.homeAway === "home" ? "h" : "a"] = Number(k.score) || 0; });
    return o.a == null || o.h == null ? null : o;
  }
  function fxAgo(t) { var m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : Math.floor(m / 60) + " hr " + (m % 60 ? (m % 60) + " min " : "") + "ago"; }
  function fxScroll(node, sc) {  // bring a node to just under the pinned score bar
    var bug = document.querySelector("#feed-body .fd-bug"), top = bug ? bug.getBoundingClientRect().bottom + 10 : 80;
    var d = node.getBoundingClientRect().top - top; (sc || window).scrollBy({ top: d, behavior: REDUCED ? "auto" : "smooth" });
  }

  // 1. Since you left. Coming back to a game (more than 30 seconds away from it) shows a pill with what happened since your last look,
  // counted from the feed's own plays and ESPN's score; tapping it jumps to a "You left here" line at the last play you saw.
  function fxSince(body, g, sum) {
    var list = body.querySelector(".fd-list"); if (!list || !sum) return;
    var first = list.querySelector(".fd-play[data-id]"), now = Date.now(), sc0 = fxScore(sum), lastSeen = FX.seen[g.id] || 0;
    if (now - lastSeen > 30000) {  // a new visit: what the phone saved last time becomes this visit's mark
      var was = fxStore("slate-feed-left")[g.id];
      FX.snap[g.id] = was && was.pid && first && was.pid !== first.getAttribute("data-id") && now - was.t > 60000 ? was : null;
    }
    FX.seen[g.id] = now;
    if (first && sc0 && !FD.scOnly && !FX.stepOn(g)) {  // remember where this phone is (not while a filter or step-through hides plays)
      var all = fxStore("slate-feed-left"); all[g.id] = { pid: first.getAttribute("data-id"), a: sc0.a, h: sc0.h, t: now };
      var ks = Object.keys(all).sort(function (x, y) { return all[y].t - all[x].t; }); ks.slice(12).forEach(function (k) { delete all[k]; }); fxStore("slate-feed-left", all);
    }
    var S = FX.snap[g.id]; if (!S || FD.scOnly) return;
    var cards = list.querySelectorAll(".fd-play[data-id]"), n = 0, mark = null;
    for (var i = 0; i < cards.length; i++) { if (cards[i].getAttribute("data-id") === S.pid) { mark = cards[i]; break; } n++; }
    var line = el("div", "fx-left", "You left here \u00b7 " + fxAgo(S.t));
    if (mark) mark.parentNode.insertBefore(line, mark.previousElementSibling && mark.previousElementSibling.classList.contains("fd-drive") && mark.previousElementSibling.nextElementSibling === mark ? mark.previousElementSibling : mark);
    if (S.done || !n) return;
    var soc = BX_SPORT[g.league] === "soccer", da = sc0 ? sc0.a - S.a : 0, dh = sc0 ? sc0.h - S.h : 0;
    var what = !sc0 || (da <= 0 && dh <= 0) ? "no scoring" : soc ? abbr(g, "home") + " " + Math.max(0, dh) + "\u2013" + Math.max(0, da) + " " + abbr(g, "away") : abbr(g, "away") + " " + Math.max(0, da) + "\u2013" + Math.max(0, dh) + " " + abbr(g, "home");
    var pill = el("button", "fx-since", "\u2193 Since you left: " + n + (mark ? "" : "+") + (n === 1 && mark ? " play" : " plays") + " \u00b7 " + what); pill.type = "button";
    pill.setAttribute("aria-label", "Since you left: " + n + (mark ? "" : " or more") + " plays, " + what + ". Jump to where you left off.");
    pill.addEventListener("click", function (e) { e.stopPropagation(); S.done = true; pill.remove(); var sc = isDuo ? $("pane-r") : null, to = list.querySelector(".fx-left") || list.lastElementChild; if (to) fxScroll(to, sc); });
    list.insertBefore(pill, list.querySelector(".fd-play[data-id], .fd-drive") || null);
  }
  FX.stepOn = function () { return false; };


  // 2. Quarter recap cards. The box at the end of a quarter or period (ESPN's "End Period" / "End of Half" play) also says who won
  // that period and by how much, and a row of three counts from that period's plays: basketball top scorer, shooting, lead changes;
  // football turnovers (ESPN's isTurnover), scoring plays, lead changes; hockey shots on goal, penalties, lead changes.
  function fxPlays(sum) { var dr = sum.drives || {}, out = []; if (dr.previous || dr.current) { (dr.previous || []).concat(dr.current ? [dr.current] : []).forEach(function (d) { (d.plays || []).forEach(function (p) { out.push(p); }); }); return out; } return (sum.plays || []).slice(); }
  function fxSides(sum) { var o = {}; ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (k) { o[String((k.team || {}).id || "")] = k.homeAway === "home" ? "home" : "away"; }); return o; }
  function fxNames(sum) { var o = {}; ((sum.boxscore || {}).players || []).forEach(function (t) { (t.statistics || []).forEach(function (s) { (s.athletes || []).forEach(function (a) { var A = a.athlete || {}; if (A.id) o[String(A.id)] = A.shortName || A.displayName || ""; }); }); }); return o; }
  function fxPer(p) { return Number((p.period || {}).number) || 0; }
  function fxRecap(g, sum, plays, per) {
    var sp = BX_SPORT[g.league], sideOf = fxSides(sum), a0 = 0, h0 = 0, a1 = null, h1 = null, lead = 0, lc = 0, n = { away: {}, home: {} }, pts = {};
    plays.forEach(function (p) {
      var q = fxPer(p), A = Number(p.awayScore), H = Number(p.homeScore); if (p.awayScore == null || isNaN(A) || isNaN(H)) return;
      if (q < per) { a0 = A; h0 = H; } if (q <= per) { a1 = A; h1 = H; }
      if (q !== per) { if (q < per) lead = A > H ? 1 : A < H ? -1 : lead; return; }
      var l = A > H ? 1 : A < H ? -1 : 0; if (l && lead && l !== lead) lc++; if (l) lead = l;
      var sd = sideOf[String((p.team || {}).id || "")] || sideOf[String((((p.start || {}).team) || {}).id || "")] || "", ty = String((p.type || {}).text || ""), c = sd ? n[sd] : null;
      if (sp === "bball") { if (p.shootingPlay && !hpFT(p) && c) { c.fga = (c.fga || 0) + 1; if (p.scoringPlay) c.fgm = (c.fgm || 0) + 1; }
        if (p.scoringPlay) { var id = String((((p.participants || [])[0] || {}).athlete || {}).id || ""); if (id) pts[id] = (pts[id] || 0) + (Number(p.scoreValue) || 0); } }
      else if (sp === "football") { if (p.isTurnover) { var off = sideOf[String((((p.start || {}).team) || {}).id || "")] || sd; if (off) n[off].to = (n[off].to || 0) + 1; } if (p.scoringPlay && c) c.sc = (c.sc || 0) + 1; }
      else if (sp === "hockey") { if (c && /^(shot|goal)$/i.test(ty)) c.sog = (c.sog || 0) + 1; if (c && /penalty/i.test(ty)) c.pen = (c.pen || 0) + 1; }
    });
    if (a1 == null) return null;
    var da = a1 - a0, dh = h1 - h0, word = sp === "hockey" ? "period" : sp === "bball" && hpHalves(g.league) ? "half" : "quarter", nm = ordN(per) + " " + word;
    if (per > (sp === "hockey" ? 3 : sp === "bball" && hpHalves(g.league) ? 2 : 4)) nm = "overtime";
    var head = da === dh ? "The " + nm + " was even, " + da + "\u2013" + dh : short(g, da > dh ? "away" : "home") + " won the " + nm + " " + Math.max(da, dh) + "\u2013" + Math.min(da, dh);
    var cells = [], two = function (k) { return (n.away[k] || 0) + " \u00b7 " + (n.home[k] || 0); }, ab = abbr(g, "away") + " \u00b7 " + abbr(g, "home");
    if (sp === "bball") {
      var best = null; Object.keys(pts).forEach(function (id) { if (!best || pts[id] > pts[best]) best = id; }); var nms = fxNames(sum);
      if (best && nms[best]) cells.push([nms[best], pts[best] + " pts in the " + word]);
      cells.push([(n.away.fgm || 0) + "-" + (n.away.fga || 0) + " \u00b7 " + (n.home.fgm || 0) + "-" + (n.home.fga || 0), "FG, " + ab]);
    } else if (sp === "football") { cells.push([two("to"), "Turnovers, " + ab]); cells.push([String((n.away.sc || 0) + (n.home.sc || 0)), (n.away.sc || 0) + (n.home.sc || 0) === 1 ? "scoring play" : "scoring plays"]); }
    else if (sp === "hockey") { cells.push([two("sog"), "Shots on goal, " + ab]); cells.push([two("pen"), "Penalties, " + ab]); }
    cells.push([String(lc), lc === 1 ? "lead change" : "lead changes"]);
    return { head: head, cells: cells };
  }
  function fxRecaps(body, g, sum) {
    var sp = BX_SPORT[g.league]; if (sp !== "bball" && sp !== "football" && sp !== "hockey") return;
    var plays = fxPlays(sum), byId = {}; plays.forEach(function (p) { byId[String(p.id || p.sequenceNumber || "")] = p; });
    Array.prototype.forEach.call(body.querySelectorAll(".fd-list .fd-play[data-id]"), function (card) {
      var p = byId[card.getAttribute("data-id")]; if (!p || !/^(End Period|End of Half|End of Regulation|End of (the )?\w+ (Quarter|Period|Half))/i.test(String((p.type || {}).text || "") + "|" + String(p.text || "").replace(/^.*\|/, "")) || /game/i.test(String((p.type || {}).text || ""))) return;
      var R = fxRecap(g, sum, plays, fxPer(p)); if (!R) return;
      var w = el("div", "fx-recap"); w.appendChild(el("p", "fx-rh", R.head)); var row = el("div", "fx-cells");
      R.cells.forEach(function (c) { var d = el("div"); d.appendChild(el("b", null, c[0])); d.appendChild(el("span", null, c[1])); row.appendChild(d); }); w.appendChild(row);
      card.classList.add("fx-hasrecap"); card.appendChild(w);
    });
  }

  function fxDecorate(body, g) {
    var sum = FD.id === g.id ? FD.sum : null; if (!sum || g.custom) return;
    try { fxSince(body, g, sum); } catch (e) {}
    try { fxRecaps(body, g, sum); } catch (e) {}
  }
