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
  function fxScroll(node, sc) {  // bring a node to just under the pinned score bar
    var bug = document.querySelector("#feed-body .fd-bug"), top = bug ? bug.getBoundingClientRect().bottom + 10 : 80;
    var d = node.getBoundingClientRect().top - top; (sc || window).scrollBy({ top: d, behavior: REDUCED ? "auto" : "smooth" });
  }



  // 2. Quarter recap cards. The box at the end of a quarter or period (ESPN's "End Period" / "End of Half" play) also says who won
  // that period and by how much, and a row of three counts from that period's plays: basketball top scorer, shooting, lead changes;
  // football turnovers (ESPN's isTurnover), scoring plays, lead changes; hockey shots on goal, penalties, lead changes.
  function fxPlays(sum) { var dr = sum.drives || {}, out = []; if (dr.previous || dr.current) { (dr.previous || []).concat(dr.current ? [dr.current] : []).forEach(function (d) { (d.plays || []).forEach(function (p) { out.push(p); }); }); return out; } return (sum.plays || []).slice(); }
  function fxSides(sum) { var o = {}; ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (k) { o[String((k.team || {}).id || "")] = k.homeAway === "home" ? "home" : "away"; }); return o; }
  function fxPer(p) { return Number((p.period || {}).number) || 0; }
  // 3.280.3 (DJ: "Instead of quarter summaries, just show total stats"): the newest end-of-period card holds the game's totals so far,
  // ESPN's own team box score (not counted from plays), the better side lit, then each team's leading scorer (basketball) and
  // ESPN's lead changes. Older period cards get nothing.
  function fxTotals(g, sum) {
    sum = sum.boxWas || sum; var sp = BX_SPORT[g.league], sideOf = fxSides(sum), T = { away: null, home: null }, P = { away: null, home: null };
    (((sum.boxscore || {}).teams) || []).forEach(function (t) { var sd = sideOf[String((t.team || {}).id || "")]; if (!sd) return; var m = {}; (t.statistics || []).forEach(function (x) { if (!(x.name in m)) m[x.name] = String(x.displayValue == null ? "" : x.displayValue); }); T[sd] = m; });
    (((sum.boxscore || {}).players) || []).forEach(function (t) { var sd = sideOf[String((t.team || {}).id || "")]; if (sd) P[sd] = (t.statistics || [])[0] || null; });
    if (!T.away || !T.home) return null;
    var rows = [], f = function (v) { var x = parseFloat(String(v).replace(/,/g, "")); return isNaN(x) ? -1 : x; };
    var R = function (lab, k, low) { var a = T.away[k], h = T.home[k]; if (a == null || h == null || a === "" || h === "") return; rows.push([lab, a, h, f(a), f(h), low]); };
    var M = function (lab, k, sep) { var a = T.away[k], h = T.home[k]; if (!a || !h) return; var pa = a.split(sep || "-"), ph = h.split(sep || "-"); var ra = +pa[1] ? pa[0] / pa[1] : -1, rh = +ph[1] ? ph[0] / ph[1] : -1; rows.push([lab, a, h, ra, rh, false]); };
    var tm = function (v) { var m = /^(\d+):(\d{2})$/.exec(String(v || "")); return m ? +m[1] * 60 + +m[2] : -1; };
    var notes = [];
    if (sp === "bball") { M("FG", "fieldGoalsMade-fieldGoalsAttempted"); M("3PT", "threePointFieldGoalsMade-threePointFieldGoalsAttempted"); M("FT", "freeThrowsMade-freeThrowsAttempted"); R("Rebounds", "totalRebounds"); R("Assists", "assists"); R("Turnovers", "totalTurnovers" in T.away ? "totalTurnovers" : "turnovers", true);
      ["away", "home"].forEach(function (sd) { var st = P[sd]; if (!st) return; var ki = (st.keys || []).indexOf("points"); if (ki < 0) return; var b = null, bp = -1;
        (st.athletes || []).forEach(function (a) { var v = f((a.stats || [])[ki]); if (v > bp) { bp = v; b = a; } }); if (b && bp > 0) notes.push({ sd: sd, t: abbr(g, sd) + " leading scorer: " + ((b.athlete || {}).shortName || (b.athlete || {}).displayName || "") + ", " + bp + " pts" }); });
      var lc = T.away.leadChanges; if (lc && +lc > 0) notes.push({ sd: "", t: lc + (+lc === 1 ? " lead change" : " lead changes") }); }
    else if (sp === "football") { R("Total yards", "totalYards"); R("Rushing", "rushingYards"); R("Passing", "netPassingYards"); R("1st downs", "firstDowns"); M("3rd down", "thirdDownEff"); R("Turnovers", "turnovers", true);
      var pa = T.away.possessionTime, ph = T.home.possessionTime; if (pa && ph) rows.push(["Possession", pa, ph, tm(pa), tm(ph), false]); }
    else if (sp === "hockey") { R("Shots", "shotsTotal"); R("Hits", "hits"); R("Faceoffs won", "faceoffsWon"); R("Blocked shots", "blockedShots");
      if (T.away.powerPlayGoals != null && T.home.powerPlayGoals != null) rows.push(["Power play", T.away.powerPlayGoals + "/" + (T.away.powerPlayOpportunities || 0), T.home.powerPlayGoals + "/" + (T.home.powerPlayOpportunities || 0), f(T.away.powerPlayGoals), f(T.home.powerPlayGoals), false]);
      R("Penalty minutes", "penaltyMinutes", true); }
    if (!rows.length) return null;
    return { head: "Game totals", rows: rows, notes: notes };
  }
  // 4.69.0 (DJ, Jan 1, 2027: "Make the quarter recap collapse after new plays are shown next"): once a real play of the next period is in the feed (not a timeout, a kickoff or a
  // faceoff alone), the card is one slim row, "End of 3rd \u00b7 IOWA 21, ND 28", and a tap opens it. It keeps the totals it had when the period ended. Opened by a tap, it stays open.
  // A card being read (at the top of the screen, further down the feed) waits until you scroll on
  var RC = {};  // by game and play: t = the totals when the period ended, o = opened (true) or closed by a tap, s = was last drawn open by itself
  function fxPerEnd(g, n) { var reg = hpHalves(g.league) ? 2 : BX_SPORT[g.league] === "hockey" ? 3 : 4; return n * 2 === reg ? "Halftime" : n === reg ? "End of regulation" : n > reg ? "End of " + (n - reg > 1 ? ordN(n - reg) + " overtime" : "overtime") : "End of " + ordN(n); }
  function fxTable(g, R, w) {
    if (R.rows.length) { var t = el("div", "fx-rt"); t.appendChild(el("span"));
      ["away", "home"].forEach(function (sd) { var hd = el("span", "fx-rt-tm"); hd.appendChild(badgeFor(abbr(g, sd), g[sd], g[sd + "Color"], g[sd + "Alt"])); hd.appendChild(el("b", null, abbr(g, sd))); t.appendChild(hd); });
      R.rows.forEach(function (r) { t.appendChild(el("span", "fx-rt-l", r[0])); var aw = r[5] ? r[3] < r[4] : r[3] > r[4], hw = r[5] ? r[4] < r[3] : r[4] > r[3];
        t.appendChild(el("b", aw ? "fx-win" : null, r[1])); t.appendChild(el("b", hw ? "fx-win" : null, r[2])); }); w.appendChild(t); }
    if (R.notes.length) { var nt = el("div", "fx-rn"); R.notes.forEach(function (x) { var ln = el("p"); if (x.sd) { var dt = el("i"); dt.style.background = badgeColor(g, x.sd) || "var(--muted)"; ln.appendChild(dt); } ln.appendChild(document.createTextNode(x.t)); nt.appendChild(ln); }); w.appendChild(nt); }
  }
  function fxRecaps(body, g, sum) {
    var sp = BX_SPORT[g.league]; if (sp !== "bball" && sp !== "football" && sp !== "hockey") return;
    var plays = fxPlays(sum), byId = {}, top = 0, newest = true;
    plays.forEach(function (p) { byId[String(p.id || p.sequenceNumber || "")] = p; if (fxPer(p) > top && (p.scoringPlay || !/^$|time ?out|\bend\b|start|kickoff|jump ?ball|substitution|challenge|review|face ?off|stoppage|coin toss/i.test(String((p.type || {}).text || "")))) top = fxPer(p); });
    Array.prototype.forEach.call(body.querySelectorAll(".fd-list .fd-play[data-id]"), function (card) {
      var pid = card.getAttribute("data-id"), p = byId[pid]; if (!p || !/^(End Period|Period End|End of Half|End of Regulation|End of (the )?\w+ (Quarter|Period|Half))/i.test(String((p.type || {}).text || "") + "|" + String(p.text || "").replace(/^.*\|/, "")) || /game/i.test(String((p.type || {}).text || ""))) return;
      var k = g.id + "|" + pid, c = RC[k] || (RC[k] = {}), n = fxPer(p), last = newest, past = top > n; newest = false;
      if (past && c.s && c.o == null && FD.anc === '[data-id="' + pid + '"]') past = false;
      if (!past) { if (!last) return; var R = top > n && c.t || fxTotals(g, sum); if (!R) return; c.t = R; c.s = true;
        var w = el("div", "fx-recap"); w.appendChild(el("p", "fx-rh", R.head)); fxTable(g, R, w); card.classList.add("fx-hasrecap"); card.appendChild(w); return; }
      c.s = false; var T = c.t || (last ? fxTotals(g, sum) : null), on = !!(T && c.o), b = el(T ? "button" : "div", "fx-fb");
      b.appendChild(el("b", null, fxPerEnd(g, n))); if (p.awayScore != null && p.homeScore != null) b.appendChild(el("span", null, abbr(g, "away") + " " + p.awayScore + ", " + abbr(g, "home") + " " + p.homeScore));
      card.textContent = ""; card.className = "fd-play fx-fold" + (card.classList.contains("fd-qend") ? " fd-qend" : "") + (on ? " on" : ""); card.appendChild(b); if (!T) return;
      b.type = "button"; b.setAttribute("aria-expanded", on ? "true" : "false"); b.addEventListener("click", function () { c.o = !on; fdKeepY(renderFeed); });
      if (on) { var w2 = el("div", "fx-recap"); w2.appendChild(el("p", "fx-rh", c.t ? T.head : "Game totals now")); fxTable(g, T, w2); card.appendChild(w2); }
    });
  }


  // 3. What moved the win chance (the card under the win probability bar) is in 154-win-chance.js. This scrolls the feed to one play.
  function fxGoPlay(body, pid) {
    var sc = isDuo ? $("pane-r") : null, c = body.querySelector('.fd-list [data-id="' + pid + '"]');
    if (c) return fxScroll(c, sc);
    FD.more = (+FD.more || 0) + 6; FD.scOnly = false; renderFeed(); setTimeout(function () { var c2 = document.querySelector('#feed-body .fd-list [data-id="' + pid + '"]'); if (c2) fxScroll(c2, sc); }, 60);
  }


  // 7. Big-moment takeover. When a play with a banner (a score, a late go-ahead, a buzzer-beater, a milestone: whatever each sport's
  // story pass marks) arrives while you're watching, the banner fills the screen in the team's color for about a second and a half,
  // then gets out of the way. Nothing to tap, nothing added to the card. Off with Reduce Motion, and never for plays already there when you came in.
  FX.took = {};


  // 5. Player mode. Tap a player on any play: the feed shows only the plays with that player in them (going further back, so there's
  // something to see), with a bar on top holding the player, his newest line and an x to bring the whole feed back.
  FX.pl = null;
  function fxPlName(row) { var b = row.querySelector(".fd-pn > b") || row.querySelector("span > b"); return b ? b.textContent.trim() : ""; }
  function fxPlOff() { if (!FX.pl) return; FD.more = FX.pl.more; FX.pl = null; fdKeepY(renderFeed); }
  function fxPlayer(body, g) {
    var list = body.querySelector(".fd-list"); if (!list) return;
    Array.prototype.forEach.call(list.querySelectorAll(".fd-play .fd-pl"), function (row) {
      var nm = fxPlName(row); if (!nm) return; row.classList.add("fx-pltap"); row.setAttribute("role", "button"); row.setAttribute("tabindex", "0"); row.setAttribute("aria-label", "Show only " + nm + "'s plays");
      var go = function (e) { if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation();
        if (FX.pl && FX.pl.gid === g.id && FX.pl.name === nm) return;
        FX.pl = { gid: g.id, name: nm, more: FX.pl ? FX.pl.more : (+FD.more || 0) }; FD.more = Math.max(+FD.more || 0, 30); FD.scOnly = false;
        renderFeed(); var sc = isDuo ? $("pane-r") : null, bar = document.querySelector("#feed-body .fx-plbar"); if (bar) fxScroll(bar, sc); };
      row.addEventListener("click", go); row.addEventListener("keydown", go);
    });
    if (!FX.pl) return; if (FX.pl.gid !== g.id) { FD.more = FX.pl.more; FX.pl = null; return; }
    var name = FX.pl.name, hits = 0, latest = null;
    Array.prototype.forEach.call(list.children, function (c) {
      if (!c.classList.contains("fd-play")) { return; }
      var rows = Array.prototype.filter.call(c.querySelectorAll(".fd-pl"), function (r) { return fxPlName(r) === name; });
      if (!rows.length) { c.classList.add("fx-hide"); return; } hits++; if (!latest) latest = rows[0];
    });
    Array.prototype.forEach.call(list.querySelectorAll(".fd-drive"), function (d) { var n = d.nextElementSibling; while (n && n.classList.contains("fx-hide")) n = n.nextElementSibling; if (!n || !n.classList.contains("fd-play")) d.classList.add("fx-hide"); });
    var bar = el("div", "fx-plbar");
    if (latest) { var f = latest.firstElementChild; if (f) bar.appendChild(f.cloneNode(true)); }
    var t = el("div", "fx-plt"); t.appendChild(el("b", null, name)); var ln = latest && latest.querySelector("i");
    t.appendChild(el("span", null, (hits === 1 ? "1 play" : hits + " plays") + (ln && ln.textContent ? " \u00b7 " + ln.textContent : ""))); bar.appendChild(t);
    var x = el("button", "fx-plx", "\u00d7"); x.type = "button"; x.setAttribute("aria-label", "Show every play again"); x.addEventListener("click", function (e) { e.stopPropagation(); fxPlOff(); }); bar.appendChild(x);
    list.insertBefore(bar, list.querySelector(".fd-play, .fd-drive") || null);
    if (!hits) list.insertBefore(el("p", "pv-none", "No plays with " + name + " in this stretch."), bar.nextSibling);
  }


  // 4. Step-through for recorded games. Start a game's feed at the first play and move one play at a time with a big Next button under the
  // right thumb. The feed is drawn from ESPN's summary cut off at that play: score, clock, win chance and plays all stop there, and what
  // would give the game away (other games' chips, box score, stat lines, "Last play" timer) is hidden. Football, basketball, hockey, baseball.
  // Where you are is kept on this phone per game (slate-feed-step), so a recording can be picked up later.
  FX.step = null;
  FX.stepOn = function (g) { return !!(FX.step && g && FX.step.gid === g.id); };
  function fxStepOk(g) { var sp = BX_SPORT[g.league]; return sp === "football" || sp === "bball" || sp === "hockey" || sp === "baseball"; }
  function fxCut(g, sum, n) {
    var o = Object.assign({}, sum), sp = BX_SPORT[g.league], kept = [], last = null;
    if (sp === "football") {
      var dr = sum.drives || {}, ds = (dr.previous || []).concat(dr.current ? [dr.current] : []), out = [], left = n; o.allPlays = []; ds.forEach(function (d0) { o.allPlays = o.allPlays.concat(d0.plays || []); });
      for (var i = 0; i < ds.length && left > 0; i++) { var ps = ds[i].plays || [], take = ps.slice(0, left); left -= take.length; take.forEach(function (p) { kept.push(p); });
        var d = Object.assign({}, ds[i], { plays: take }); if (take.length < ps.length || left <= 0 && i === ds.length - 1) { delete d.displayResult; delete d.result; d.isScore = false; d.description = ""; } out.push(d); }
      o.drives = { previous: out.slice(0, -1), current: out.length ? out[out.length - 1] : null };
      o.scoringPlays = (sum.scoringPlays || []).filter(function (x) { return kept.some(function (p) { return String(p.id) === String(x.id); }); });
    } else { kept = (sum.plays || []).slice(0, n); o.plays = kept; o.allPlays = sum.plays; }
    last = kept[kept.length - 1] || null;
    var ok = {}; kept.forEach(function (p) { ok[String(p.id)] = 1; }); o.winprobability = (sum.winprobability || []).filter(function (w) { return ok[String(w.playId)]; });
    var comp = ((sum.header || {}).competitions || [])[0] || {}, a = last ? Number(last.awayScore) || 0 : 0, h = last ? Number(last.homeScore) || 0 : 0;
    var c2 = Object.assign({}, comp, { competitors: (comp.competitors || []).map(function (k) { return Object.assign({}, k, { score: String(k.homeAway === "home" ? h : a), linescores: [], hits: undefined, errors: undefined, winner: false }); }),
      status: Object.assign({}, comp.status || {}, { period: last ? fxPer(last) : 1, displayClock: last ? (sp === "hockey" ? hkLeft((last.clock || {}).displayValue, fxPer(last), Number(((sum.header || {}).season || {}).type) === 3) : (last.clock || {}).displayValue || "") : ""  /* 4.79.2: hockey plays count up, the score bar counts down */, type: { state: "in", completed: false, name: "STATUS_IN_PROGRESS", shortDetail: "", detail: "" } }), details: [] });
    delete c2.status.featuredAthletes;
    if (sp === "hockey" || sp === "baseball") o.boxscore = Object.assign({}, sum.boxscore, { teams: ((sum.boxscore || {}).teams || []).map(function (t) { return Object.assign({}, t, { statistics: [] }); }) });  // the shots bar and team totals would give the game away
    o.header = Object.assign({}, sum.header, { competitions: [c2] }); o.leaders = []; o.videos = [];
    return o;
  }
  function fxStepTotal(g, sum) { return fxPlays(sum).length; }
  function fxStepSave() { if (!FX.step) return; var all = fxStore("slate-feed-step"); all[FX.step.gid] = FX.step.n; var ks = Object.keys(all); if (ks.length > 8) delete all[ks[0]]; fxStore("slate-feed-step", all); }
  function fxStepStart(g) { var was = Number(fxStore("slate-feed-step")[g.id]) || 1; FX.step = { gid: g.id, n: Math.max(1, was) }; FX.pl = null; FD.scOnly = false; FD.dlOpen = null; FD.more = 0; window.scrollTo(0, 0); renderFeed(); }
  function fxStepEnd() { if (!FX.step) return; fxStepSave(); FX.step = null; FX.noTake = true; fxLeave(); renderFeed(); }
  function fxStepGo(g, d) { if (!FX.step) return; var t = fxStepTotal(g, FD.sum || {}); FX.step.n = Math.max(1, Math.min(t, FX.step.n + d)); fxStepSave(); var sc = isDuo ? $("pane-r") : null; fdKeepY(renderFeed); if (d > 0) { var l = document.querySelector("#feed-body .fd-list"); if (l && l.getBoundingClientRect().top < 0) fxScroll(l, sc); } }
  function fxStepOff() { var c = document.querySelector(".fx-stepc"); if (c) c.remove(); var v = $("view-feed"); if (v) v.classList.remove("fx-stepping"); }
  function fxLeave() { var n = document.querySelector(".fx-nudge"); if (n) n.remove(); var rp = document.querySelector(".fx-rxpick"); if (rp) rp.remove(); fxStepOff(); }
  function fxStepUi(body, g) {
    var list = body.querySelector(".fd-list"), v = $("view-feed");
    if (!FX.stepOn(g)) {  // the way in: a button in the button row once the game is over (the live one, "From the start" in the Delay row, went in 4.44.0, DJ)
      if (FX.step && FX.step.gid !== g.id) FX.step = null; fxStepOff(); if (!fxStepOk(g) || !list) return;
      var mk = function () { var b = el("button", "fd-scf fx-stepb", "Step through"); b.type = "button"; b.setAttribute("aria-label", "Step through this game from the start, one play at a time, without spoilers"); b.addEventListener("click", function (e) { e.stopPropagation(); fxStepStart(g); }); return b; };
      if (status(g).kind === "over") { var bar = list.querySelector(".fd-bar"); if (bar) bar.appendChild(mk()); }
      return;
    }
    if (v) v.classList.add("fx-stepping");
    var t = fxStepTotal(g, FD.sum || {}), top = el("div", "fx-steprow");
    top.appendChild(el("span", null, "Step-through \u00b7 play " + FX.step.n + " of " + t));
    var bk = el("button", "fd-scf", "Back to live"); bk.type = "button"; if (status(g).kind === "over") bk.textContent = "Show the whole game"; bk.addEventListener("click", function (e) { e.stopPropagation(); fxStepEnd(); }); top.appendChild(bk);
    if (list) list.insertBefore(top, list.firstChild);
    var c = document.querySelector(".fx-stepc"); if (c) c.remove(); c = el("div", "fx-stepc");
    var pv = el("button", "fx-stepp", "\u2039"); pv.type = "button"; pv.setAttribute("aria-label", "Back one play"); pv.disabled = FX.step.n <= 1;
    var nx = el("button", "fx-stepn", FX.step.n >= t ? "That's the last play" : "Next play \u203A"); nx.type = "button"; nx.disabled = FX.step.n >= t;
    pv.addEventListener("click", function (e) { e.stopPropagation(); fxStepGo(g, -1); }); nx.addEventListener("click", function (e) { e.stopPropagation(); fxStepGo(g, 1); });
    c.appendChild(pv); c.appendChild(nx); document.body.appendChild(c);
  }


  // 6. Your bet, live. A game you added to My bets gets one slim row under the score bar per bet: the bet and how it stands right now
  // ("CHA -4.5 · covering by 0.5", "Over 220.5 · 161 so far, needs 60 more"). Spreads, moneylines and totals use the score the feed is
  // showing (so a delay doesn't give anything away early); player lines use My bets' own box score reading. No bet, no row.
  function fxBet(body, g, sum) {
    if (typeof mybFor !== "function" || FX.stepOn(g)) return; var bets = mybFor(g); if (!bets.length) return;
    var bug = body.querySelector(".fd-bug"); if (!bug) return; var sc0 = fxScore(sum), st = ((((sum.header || {}).competitions || [])[0] || {}).status || {}).type || {};
    var wrap = el("div", "fx-bets");
    bets.slice(0, 3).forEach(function (b) {
      var r = null;
      if (b.kind !== "prop" && sc0 && st.state === "in") {
        var a = sc0.a, h = sc0.h, mine = b.sd === "home" ? h - a : a - h;
        if (b.kind === "spread") r = { s: "live", m: mine + Number(b.line) };
        else if (b.kind === "ml") r = b.sd === "draw" ? { s: "live", m: -Math.abs(a - h) } : { s: "live", m: mine };
        else if (b.kind === "total") { var t = a + h, L = Number(b.line), ov = b.ou === "over"; r = { now: t, m: ov ? t - L : L - t, s: t > L ? (ov ? "won" : "lost") : "live", early: t > L }; }
        if (r) { r.a = a; r.h = h; }
      }
      if (!r) r = mybResult(b);
      var say = mybSay(b, r, g, true), row = el("div", "fx-bet" + (say.c ? " " + say.c : ""));
      row.appendChild(el("b", null, mybLabel(b, g))); row.appendChild(el("span", null, String(say.t || "").replace(/^Live[^·]*· /, "")));
      mybTone(row, b, g); wrap.appendChild(row);
    });
    // Focus view (DJ: "My bet is covered here"): the down and distance hangs below the score bar onto the field there, so the bet goes under the field
    var fld = document.documentElement.classList.contains("fd-cmp") ? body.querySelector("#feed-body > .fd-field:not(.hp-top)") || (bug.nextElementSibling && bug.nextElementSibling.classList.contains("fd-field") ? bug.nextElementSibling : null) : null;
    var at = fld || bug; at.parentNode.insertBefore(wrap, at.nextSibling);
  }


  // 8. Close-game nudge. While you watch one game, another live game on your slate that turns tight late gets one pill near your thumb
  // for 8 seconds: "SEA-PHI: 3-point game · 2:00 - 4th · Switch". Late and close, by sport: basketball last 2 minutes within 3, football
  // last 2 minutes within 8, hockey last 5 minutes within 1, soccer 80th minute on within 1, baseball 9th inning on within 1.
  // One game at a time, each game at most once every 10 minutes, never in Focus view or step-through. "Stop these" turns them off on this phone.
  FX.nudged = {};
  function fxTight(o, x) {
    var sp = BX_SPORT[o.league], p = Number(x.p) || 0, ck = Number(x.ck) || 0, d = Math.abs((Number(x.a) || 0) - (Number(x.h) || 0));
    if (sp === "bball") return p >= (hpHalves(o.league) ? 2 : 4) && ck <= 120 && d <= 3;
    if (sp === "football") return p >= 4 && ck <= 120 && d <= 8;
    if (sp === "hockey") return p >= 3 && ck <= 300 && d <= 1;
    if (sp === "soccer") return p >= 2 && ck >= 4800 && d <= 1;
    if (sp === "baseball") return p >= 9 && d <= 1;
    return false;
  }
  function fxNudge(g) {
    try { if (localStorage.getItem("slate-feed-nudge") === "off") return; } catch (e) {}
    if (FX.stepOn(g) || document.documentElement.classList.contains("fd-cmp") || document.querySelector(".fx-nudge")) return;
    var now = Date.now(), pick = null;
    games().forEach(function (o) {
      if (pick || o.id === g.id || !inLineup(o.id) || !feedHas(o) || status(o).kind !== "live" || (fd3On() && !fd3Has(o))) return;  // "My games" on: only the games you picked
      var x = scoreRaw(o.id); if (!x || x.hold || x.state !== "in" || !fxTight(o, x)) return;
      if (now - (FX.nudged[o.id] || 0) < 600000) return; pick = { o: o, x: x };
    });
    if (!pick) return; var o = pick.o, x = pick.x, d = Math.abs(x.a - x.h); FX.nudged[o.id] = now;
    var pl = el("div", "fx-nudge"); pl.setAttribute("role", "status");
    var tx = el("span", "fx-ntx"); tx.appendChild(el("b", null, abbr(o, "away") + "\u2013" + abbr(o, "home") + ": " + (d === 0 ? "tied" : d + (BX_SPORT[o.league] === "football" || BX_SPORT[o.league] === "bball" ? "-point" : BX_SPORT[o.league] === "baseball" ? "-run" : "-goal") + " game")));
    pl.appendChild(tx);
    var go = el("button", "fx-ngo", "Switch"); go.type = "button"; go.addEventListener("click", function (e) { e.stopPropagation(); pl.remove(); FD.scope = "slate"; openFeed(o); });
    var off = el("button", "fx-noff", "Stop these"); off.type = "button"; off.addEventListener("click", function (e) { e.stopPropagation(); try { localStorage.setItem("slate-feed-nudge", "off"); } catch (x2) {} pl.remove(); });
    var sub = el("span", "fx-nsub"); sub.appendChild(el("span", null, x.detail || "")); sub.appendChild(off); tx.appendChild(sub); pl.appendChild(go); document.body.appendChild(pl);
    setTimeout(function () { if (pl.isConnected) pl.remove(); }, 8000);
  }


  // 9. Friends' reactions. Hold a play for half a second to send 🔥 😱 😂 👏; your accepted friends (DJ, Dec 29: friends only, it was a
  // family list before) see them on that play's top line, with names on a tap. Saved by the server (worker/reacts.js, POST /api/react);
  // read when a game's feed opens and again at most every 30 seconds while it redraws (no timer of its own). Off until you have a friend
  // (CW.friends, 172-cowatch.js).
  var FX_RX = ["\uD83D\uDD25", "\uD83D\uDE31", "\uD83D\uDE02", "\uD83D\uDC4F"];
  FX.rx = {}; FX.rxAt = {}; FX.rxOpen = {};
  function fxRxAsk(g, pid, emoji) {
    var pass = slatePass(); if (!pass || !CW.friends) return; FX.rxAt[g.id] = Date.now();
    var body = { pass: pass, date: state.date, game: g.id }; if (pid != null) { body.pid = pid; body.emoji = emoji || ""; }
    fetch("/api/react", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !j.ok) return; if (!j.family) { CW.friends = false; return; }
        var before = JSON.stringify(FX.rx[g.id] || {}); FX.rx[g.id] = { plays: j.plays || {}, mine: j.mine || {} };
        if (JSON.stringify(FX.rx[g.id]) !== before && state.view === "feed" && state.feedId === g.id) renderFeed(true);
      }, function () {});
  }
  function fxRxPick(g, card) {
    var old = document.querySelector(".fx-rxpick"); if (old) old.remove();
    var pid = card.getAttribute("data-id"), R = FX.rx[g.id] || { plays: {}, mine: {} }, mine = (R.mine || {})[pid] || "";
    var w = el("div", "fx-rxpick"); w.setAttribute("role", "group"); w.setAttribute("aria-label", "React to this play");
    FX_RX.forEach(function (e) { var b = el("button", "fx-rxb" + (mine === e ? " on" : ""), e); b.type = "button"; b.setAttribute("aria-pressed", mine === e ? "true" : "false");
      b.addEventListener("click", function (ev) { ev.stopPropagation(); w.remove();
        var plays = R.plays || {}, p = plays[pid] = plays[pid] || {}; Object.keys(p).forEach(function (k) { p[k] = p[k].filter(function (n) { return n !== "You"; }); if (!p[k].length) delete p[k]; });
        var next = mine === e ? "" : e; if (next) (p[next] = p[next] || []).unshift("You"); R.mine = R.mine || {}; if (next) R.mine[pid] = next; else delete R.mine[pid]; R.plays = plays; FX.rx[g.id] = R;
        fdKeepY(renderFeed); fxRxAsk(g, pid, next); });
      w.appendChild(b); });
    var r = card.getBoundingClientRect(); w.style.top = Math.max(8, r.top - 58) + "px"; document.body.appendChild(w);
    var bye = function (ev) { if (w.contains(ev.target)) return; w.remove(); document.removeEventListener("pointerdown", bye, true); window.removeEventListener("scroll", bye2, true); };
    var bye2 = function () { w.remove(); document.removeEventListener("pointerdown", bye, true); window.removeEventListener("scroll", bye2, true); };
    setTimeout(function () { document.addEventListener("pointerdown", bye, true); window.addEventListener("scroll", bye2, true); }, 0);
  }
  function fxReacts(body, g) {
    if (!CW.friends || g.custom || g.rg || FX.stepOn(g) || !slatePass() || state.date !== todayInHome()) return;
    if (Date.now() - (FX.rxAt[g.id] || 0) > 30000 && document.visibilityState !== "hidden") fxRxAsk(g);
    var list = body.querySelector(".fd-list"); if (!list) return; var R = FX.rx[g.id] || { plays: {} };
    Array.prototype.forEach.call(list.querySelectorAll(".fd-play[data-id]"), function (card) {
      var pid = card.getAttribute("data-id"), p = (R.plays || {})[pid];
      if (p && Object.keys(p).length) { var ph = card.querySelector(".fd-ph > span"), host = ph || card.querySelector(".fd-pt, .fd-px");
        if (host) { var sp = el("span", "fx-rx"), names = []; FX_RX.forEach(function (e) { if (!p[e]) return; sp.appendChild(el("i", null, e + (p[e].length > 1 ? p[e].length : ""))); names.push(e + " " + p[e].join(", ")); });
          if (FX.rxOpen[g.id + "|" + pid]) { sp.textContent = names.join(" \u00b7 "); sp.classList.add("open"); }
          sp.setAttribute("role", "button"); sp.setAttribute("aria-label", "Reactions: " + names.join("; ") + ". Tap to " + (sp.classList.contains("open") ? "hide" : "see") + " who.");
          sp.addEventListener("click", function (e) { e.stopPropagation(); var k = g.id + "|" + pid; FX.rxOpen[k] = !FX.rxOpen[k]; fdKeepY(renderFeed); });
          if (ph) ph.appendChild(sp); else host.parentNode.insertBefore(sp, host); } }
      var t = null, x0 = 0, y0 = 0, fired = false;
      card.addEventListener("pointerdown", function (e) { if (e.button > 0 || e.target.closest("button, a, .fd-pl")) return; fired = false; x0 = e.clientX; y0 = e.clientY; clearTimeout(t); t = setTimeout(function () { fired = true; if (navigator.vibrate) try { navigator.vibrate(10); } catch (x) {} fxRxPick(g, card); }, 500); });
      card.addEventListener("pointermove", function (e) { if (t && (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10)) { clearTimeout(t); t = null; } });
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { card.addEventListener(n, function () { clearTimeout(t); t = null; }); });
      card.addEventListener("click", function (e) { if (fired) { e.stopPropagation(); e.preventDefault(); fired = false; } }, true);
      card.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });
  }

  // 3.280.0 Team-color mood (DJ picked it from round 2, Dec 19): while a game is live the score bar takes on the leading team's color
  // from that team's side, stronger as the lead grows and as the game gets late. Tied = no color. Nothing to read; the score bar's own
  // background stays underneath. Off when the game isn't live.
  function fxRgb(hx, a) { var m = /^#?([0-9a-f]{6})$/i.exec(String(hx || "")); if (!m) return ""; var v = parseInt(m[1], 16); return "rgba(" + (v >> 16) + "," + ((v >> 8) & 255) + "," + (v & 255) + "," + a.toFixed(3) + ")"; }
  // the team color that shows up on this card: the main color, or the alternate when the main one nearly matches the card (navy on Midnight)
  function fxLum(hx) { var m = /^#?([0-9a-f]{6})$/i.exec(String(hx || "")); if (!m) return -1; var v = parseInt(m[1], 16); return (0.2126 * (v >> 16) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255)) / 255; }
  function fxMoodHex(bug, g, sd) {
    var c1 = badgeColor(g, sd), c2 = g[sd + "Alt"], bg = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(bug).backgroundColor || ""), bl = bg ? (0.2126 * bg[1] + 0.7152 * bg[2] + 0.0722 * bg[3]) / 255 : 0.1;
    if (typeof c2 === "string" && !/^#/.test(c2)) c2 = "#" + c2;
    var d1 = Math.abs(fxLum(c1) - bl), d2 = fxLum(c2) < 0 ? -1 : Math.abs(fxLum(c2) - bl);
    return d1 < 0.12 && d2 > d1 ? c2 : c1;
  }
  function fxMood(body, g) {
    var bug = body.querySelector(".fd-bug"); if (!bug) return;
    var x = typeof scoreRaw === "function" ? scoreRaw(g.id) : null, sp = BX_SPORT[g.league];
    if (x && x.hold && FD.id === g.id && FD.sum) { var xs = fxScore(FD.sum), xt = (((FD.sum.header || {}).competitions || [])[0] || {}).status || {}; x = xs ? { a: xs.a, h: xs.h, p: xt.period, state: "in", detail: (xt.type || {}).shortDetail || "" } : x; }  // the delayed score on this page, never the real one
    if (status(g).kind !== "live" || !x || x.a == null || x.h == null) { bug.style.backgroundImage = ""; return; }
    var A = Number(x.a) || 0, H = Number(x.h) || 0, d = Math.abs(A - H), p = Number(x.p) || 0;
    if (!d) { bug.style.backgroundImage = ""; return; }
    var scale = { bball: 20, football: 21, hockey: 3, soccer: 3, baseball: 6 }[sp] || 10;
    var len = sp === "hockey" ? 3 : sp === "soccer" ? 2 : sp === "baseball" ? 9 : sp === "bball" && hpHalves(g.league) ? 2 : 4;
    var f = Math.min(1, d / scale), late = Math.min(1, Math.max(0, p) / len), al = 0.08 + 0.22 * f * (0.55 + 0.45 * late);
    try { if (fxTight(g, x)) al = Math.max(al, 0.2); } catch (e) {}
    var sd = A > H ? "away" : "home", hx = fxMoodHex(bug, g, sd), c = fxRgb(hx, Math.min(0.32, al)); if (!c) { bug.style.backgroundImage = ""; return; }
    bug.style.backgroundImage = "linear-gradient(" + (sd === "away" ? "90deg" : "270deg") + ", " + c + " 0%, " + fxRgb(hx, Math.min(0.32, al) * 0.35) + " 55%, rgba(0,0,0,0) 100%)";
  }
  // 3.281.0 Play clips (DJ picked "Clip button on the matching play", Dec 19): ESPN's official clips for the game (videos?event=, the
  // same list Key plays and story clips use) are matched to their play by the player's name, the kind of play and the time, and that
  // card gets a small "Clip" tag in its top line (no new line). Tapping it plays the clip in the app's player. A clip that doesn't match
  // one play clearly gets no tag. Asked at most once a minute per game, only while the feed is open on screen; ESPN posts clips about
  // 1 to 8 minutes after the play (NBA and NHL most, some NFL, rarely college).
  FX.clips = {};
  var FX_CLIP_KIND = [
    [/\b(dunk|slam|flush|jam|throws? down|rocks the rim|posterize|alley[- ]oop)/i, /dunk|alley oop/i],
    [/\b(3-point|three|from deep|triple|from downtown|range|trey)/i, /three point/i],
    [/\b(block|rejection|denies|swat|stuff)/i, /block/i],
    [/\b(save|robs|stops|denies)\b/i, /saved by/i],
    [/\b(goal|scores|nets|tallies|lights the lamp|buries|one-timer|snipe|finds the back of the net)\b/i, /goal/i, 1],
    [/\b(TD|touchdown|scores|takes it to the house|end zone)\b/i, /touchdown/i, 1],
    [/\b(field goal|FG|kick)\b/i, /field goal/i, 1],
    [/\b(interception|picks off|pick-six|INT)\b/i, /intercept/i],
    [/\b(sack|strip)/i, /sack|fumble/i],
    [/\b(and-1|bucket|layup|jumper|floater|fadeaway|hook)/i, /makes/i]
  ];
  function fxClipPid(g, p) { return BX_SPORT[g.league] === "bball" && typeof hpPid === "function" ? hpPid(p) : String(p.id || p.sequenceNumber || ""); }
  function fxClipMatch(g, sum, v) {
    var h = String(v.headline || ""); if (BX_SPORT[g.league] === "football" && FX_SETUP.test(h)) return null;  // the play before the score: fxScoreClip's job
    if (/highlights|recap|postgame|press conference|interview|injur|carted|celebrat|reacts|mic'd|presser|breaks down/i.test(h)) return null;
    var nm = /^([A-Z][\w.'\-]+(?: [A-Z][\w.'\-]+){0,3})/.exec(h); if (!nm) return null;
    var parts = nm[1].split(" ").filter(function (w) { return !/^(Jr\.?|Sr\.?|II|III|IV)$/.test(w); }), last = (parts[parts.length - 1] || "").replace(/'s$/, ""); if (last.length < 3 || parts.length > 3) return null;
    var kind = null, mustScore = false; FX_CLIP_KIND.some(function (k) { if (k[0].test(h)) { kind = k[1]; mustScore = !!k[2]; return true; } return false; }); if (!kind) return null;
    var pub = Date.parse(v.originalPublishDate || v.published || "") || 0; if (!pub) return null;
    // accuracy first (DJ: "focus on accuracy and speed"): the play must carry the player's full name ("Patrick Williams") or, in
    // football's style, initial and last name ("P.Williams"), be the right kind of play, and be the only such play in the 15 minutes
    // before the clip went up. Anything less clear gets no tag.
    var rx = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }, first = parts.length > 1 ? parts[0] : "";
    if (!first) return null;
    var lr = new RegExp("(\\b" + rx(first) + "\\s+" + rx(last) + "\\b)|(\\b" + rx(first.charAt(0)) + "\\.\\s?" + rx(last) + "\\b)"), best = null, bt = 0, n = 0, seen = {};
    fxPlays(sum).forEach(function (p) {
      var wc = p.wallclock ? Date.parse(p.wallclock) : 0; if (!wc || wc > pub || pub - wc > 900000) return;
      var tx = String(p.text || "").replace(/,?\s*assists?:.*$/i, "").replace(/\([^)]*assists?\)/i, "") + " " + String((p.type || {}).text || ""); if (!lr.test(tx) || !kind.test(tx) || (mustScore && !p.scoringPlay)) return;  // a goal, TD or field goal clip only goes on the scoring play itself  // a player named only for the assist is not the play's player
      var key = String(p.text || "") + "|" + (p.wallclock || ""); if (seen[key]) return; seen[key] = 1;  // ESPN lists some college plays twice
      n++; if (wc > bt) { bt = wc; best = p; }
    });
    return best && n === 1 ? best : null;  // two or more plays fit: no tag
  }
  // 3.283.0 (DJ: "Scoring plays should have clips at least", picked "Both: YouTube and NHL"): two more official sources through
  // Slate's server (worker/clips.js), checked once a minute with ESPN's. NHL.com's own video of every goal, matched exactly by
  // period, time and scorer; and the newest uploads of the league's official YouTube channels, matched by ESPN's strict rule, or
  // for a scoring play by the scorer's last name when exactly one of this game's scoring plays in the 25 minutes before has it.
  // A play takes the first clip that arrives (ESPN, then NHL.com, then YouTube when two arrive together).
  var FX_YT_LG = { nba: 1, nfl: 1, ncaaf: 1, ncaam: 1, ncaaw: 1, mlb: 1, epl: 1 };
  function fxSecs(t) { var m = /^(\d+):(\d{2})/.exec(String(t || "")); return m ? +m[1] * 60 + +m[2] : -1; }
  function fxEtDay(g) { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(g.start)); } catch (e) { return ""; } }
  function fxAbbrs(sum) { var o = {}; ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (k) { o[k.homeAway === "home" ? "h" : "a"] = String((k.team || {}).abbreviation || ""); }); return o; }
  function fxNhlMatch(sum, x) {
    var ps = fxPlays(sum), want = fxSecs(x.t), lr = x.last ? new RegExp("\\b" + x.last.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i") : null, hit = null, n = 0;
    ps.forEach(function (p) { if (!/^goal$/i.test(String((p.type || {}).text || "")) || fxPer(p) !== x.per || fxSecs((p.clock || {}).displayValue) !== want) return;
      if (lr && !lr.test(String(p.text || "").replace(/,?\s*assists?:.*$/i, ""))) return; n++; hit = p; });
    return n === 1 ? hit : null;
  }
  // 3.284.0 (DJ: "clips for every touchdown and field goal at least", "big plays should also get one"): the teams' own channels
  // write titles like "Kyle gets the scoring started" or "Can't catch Khalil". A first or last name counts only when exactly one
  // player in this game's box score has it (a team's own clip looks only at that team's players), and the clip goes on a play only
  // when exactly one scoring or big play (20+ yards, a pick or a fumble) in the 25 minutes before it was posted involves that player.
  var FX_NOT_NAME = /^(Love|Will|Hunt|King|Young|Hill|Green|White|Black|Brown|Gold|Rich|Wise|Strong|Swift|Gray|Grant|Price|Major|Gay|Long|Little|Bell|Lane|Moss|Rice|Field|Mark|Jordan|Chase|Hope|Joy|Sweet|Day|Night|Saturday|Sunday|Monday)$/;
  function fxRoster(sum, team) {
    var by = {}, out = [];
    (((sum.boxscore || {}).players) || []).forEach(function (t) {
      var tn = String((t.team || {}).displayName || ""); if (team && tn !== team) return;
      (t.statistics || []).forEach(function (st) { (st.athletes || []).forEach(function (a) { var x = a.athlete || {}; if (!x.id || by[x.id] || !x.lastName || !x.firstName) return;
        by[x.id] = 1; out.push({ f: String(x.firstName).replace(/\./g, ""), l: String(x.lastName).replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/, "") }); }); });
    });
    return out;
  }
  function fxBigPlay(g, p) {
    if (p.scoringPlay) return true;
    if (BX_SPORT[g.league] !== "football") return false;
    var tx = String(p.text || ""), ty = String((p.type || {}).text || "");
    if (/no play|penalty|nullified|reversed/i.test(tx) || /penalty|timeout|end of|kickoff|punt/i.test(ty) || /\bkicks \d+ yards|\bpunts \d+ yards/i.test(tx)) return /fumble|intercept/i.test(ty) && !/no play/i.test(tx);  // a kick's length is not a big play
    return Math.abs(+p.statYardage || 0) >= 20 || /intercept|fumble recover|fumble return|blocked/i.test(ty);
  }
  function fxYtRoster(g, sum, v) {
    var h = String(v.h || "").replace(/#\S+/g, " "); if (/highlights|every (throw|catch|run|bucket)|recap|postgame|interview|press|mic'd|reacts?\b|preview|top \d+|best of|talks|podcast|trailer/i.test(h)) return null;
    var pub = Date.parse(v.at || "") || 0; if (!pub) return null;
    var ro = fxRoster(sum, v.team || ""); if (!ro.length) return null;
    var tc = function (w) { return w === w.toUpperCase() ? w.charAt(0) + w.slice(1).toLowerCase() : w; };
    var tk = h.split(/\s+/).map(function (w) { return tc(w.replace(/[^A-Za-z'\-]/g, "").replace(/'s$/i, "")); }), who = [], amb = false;
    tk.forEach(function (w, i) {
      if (!/^[A-Z][a-zA-Z'\-]{2,}$/.test(w) || (i === 0 && FX_NOT_NAME.test(w))) return;
      var m = ro.filter(function (a) { return a.f === w || a.l === w; });
      if (m.length > 1) {  // "Josh Allen" picks one of two Allens
        var nx = tk[i + 1] || "", pv = tk[i - 1] || ""; m = m.filter(function (a) { return (a.f === w && a.l === nx) || (a.l === w && a.f === pv); });
      }
      if (m.length === 1) { if (who.indexOf(m[0]) < 0) who.push(m[0]); } else if (m.length > 1) amb = true;
    });
    if (amb || !who.length || who.length > 2) return null;
    var esc = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
    var res = who.map(function (a) { return new RegExp("(\\b" + esc(a.f) + "\\s+|\\b" + esc(a.f.charAt(0)) + "\\.\\s?)" + esc(a.l) + "\\b"); });
    var pick = function (only) { var hits = {}, best = null;
      fxPlays(sum).forEach(function (p) {
        var wc = p.wallclock ? Date.parse(p.wallclock) : 0; if (!wc || wc > pub || pub - wc > 1500000 || !(only ? p.scoringPlay : fxBigPlay(g, p))) return;
        var tx = String(p.text || "").replace(/,?\s*assists?:.*$/i, "").replace(/\([^)]*assists?\)/i, "");
        if (!res.every(function (re) { return re.test(tx); })) return;  // every player the title names is in the play
        var key = tx + "|" + p.wallclock; if (!hits[key]) { hits[key] = 1; best = p; }
      });
      return Object.keys(hits).length === 1 ? best : Object.keys(hits).length && !only ? pick(1) : null; };  // two big plays fit: the one score among them, or nothing
    return pick(0);
  }
  // 3.315.3 (DJ: "No clips on the scoring plays in the raiders game"): ESPN posts most football touchdowns, but the rule above wants
  // the scorer's full name first in the title and the clip up within 15 minutes; in week 16 it tagged 11 scores where this tags 39. For football scores the
  // names come from the box score instead, anywhere in the title. Every player the title names must be in the play (or, in "Mendoza
  // all smiles after Jeanty scores", every one named after "after"), a distance in the title must be the play's, and it must be the
  // only score that fits, or the only one in the 45 minutes before. A field goal title with no player ("Ravens survive with FG") goes
  // by the team. Anything less clear gets no tag.
  function fxPlain(x) { x = String(x || ""); try { x = x.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {} return x.replace(/\u2019/g, "'"); }
  function fxFootKind(h) {
    if (/highlights|recap|postgame|press conference|interview|injur|carted|reacts|mic'd|breaks down|leads? to|sets? up|setting up|overturn|nullif|called back|turns? (?:it )?into|results? in|wiped|\?|\bdrops? walk-in|celebrat/i.test(h)) return null;
    if (/\bblock(?:s|ed)?\b.*\b(FG|field goal|punt|kick)\b/i.test(h)) return { k: "blk", re: /block/i, type: 1 };
    if (/\b(miss(?:es|ed)?|doinks?|no good)\b/i.test(h) && /\b(FG|field goal)\b/i.test(h)) return { k: "miss", re: /field goal missed|missed field goal/i, type: 1 };
    if (/^Safety!|\b(?:for|gets|forces) (?:a |the )?safety\b/i.test(h)) return { k: "saf", re: /safety/i, type: 1 };
    if (/\b(INT|interception|intercepts?|picks? off|picked(?: off)?|pick-six)\b/i.test(h)) return { k: "to", re: /intercept/i, type: 1 };
    if (/\bfumbles?\b|\bstrip[- ]sack/i.test(h)) return { k: "to", re: /fumble recovery \(opponent\)|fumble return|recovered by|RECOVERED/ };
    if (/\b\d{2,3}-yard (?:\w+ )?(gain|reception|run|catch|rush|completion|pass|strike|bomb)\b/i.test(h) && !/\b(TD|touchdown|FG|field goal|punt|kick)\b/i.test(h)) return { k: "gain", re: /reception|rush|pass|run/i, type: 1 };
    // DJ (Jan 1: "not just clips for scoring plays"): sacks, stops on downs, muffed punts, onside kicks, fakes and one-handed catches.
    // one: it must be the only such play of the game so far, because ESPN can take over an hour with these
    if (/\bfor the sack\b|\bsacks [A-Z]/.test(h)) return { k: "sack", re: /\bsacked\b/, one: 1 };
    if (/\bmuffed (?:punt|kick)/i.test(h)) return { k: "muff", re: /\bmuffed by\b/i };
    if (/\bonside kick\b/i.test(h)) return { k: "side", re: /\bonside\b/i };
    if (/\bfake (?:punt|FG|field goal)\b/i.test(h)) return { k: "fake", re: /./ };
    if (/\bover on downs\b|\bturnover on downs\b|\bstuff(?:s|ed)\b.*\b(?:4th|fourth)[- ]down/i.test(h)) return { k: "downs", re: /TURNOVER ON DOWNS/i };
    if (/\bone-handed (?:catch|grab)\b/i.test(h) && !/\bbid\b|out of bounds|attempt/i.test(h)) return { k: "catch", re: /reception|passing touchdown/i, type: 1, one: 1 };
    return null;
  }
  var FX_SETUP = /^(.+?)\s+(?:to )?(?:sets? up|setting up|leads? to|leading to)\b/i;
  function fxScoreClip(g, sum, v) {
    var h = fxPlain(v.headline), cov = String((v.tracking || {}).coverageType || ""); if (BX_SPORT[g.league] !== "football" || cov !== "OnePlay") return null;
    // DJ (Jan 1, Iowa at Notre Dame): "Gilbert's 50-yard reception sets up a Walton TD" is a clip of the reception, so only the words before
    // "sets up" are read, and it goes on that catch, run or takeaway, never on the score it led to
    var su = FX_SETUP.exec(h); if (su) { h = su[1].replace(/\bfor (\d{2,3}) (?:yards|yds)\b/i, "$1-yard gain"); if (!fxFootKind(h)) return null; }
    // DJ (Dec 31, "No clip for this touchdown?"): the "miss" that marks a missed kick also matched Missouri, Mississippi State and Ole Miss
    var hk = h.replace(/\b(Ole|Southern) Miss\b/gi, "$1");
    var bg = fxFootKind(hk);  // 4.11.0: takeaways, blocked and missed kicks, safeties and long gains get theirs too
    if (!bg && /highlights|recap|postgame|press conference|interview|injur|carted|reacts|mic'd|breaks down|attempt|doink|\bmiss(?:es|ed|ing)?\b|no good|\bblock|scoreless|leads to|sets? up|setting up|\bden(y|ies)|\bstop|overturn|nullif|called back|\bTDs\b|touchdowns/i.test(hk)) return null;
    var fg = /\b(FG|field goal)\b/i.test(h), td = !fg && /\b(TD|touchdown|scores|end zone|to the house|pick-six|pay ?dirt|punch(?:es|ed) it in|(?:crosses|across|over) (?:the )?(?:goal line|plane)|finds the corner)\b/i.test(h);
    if (!bg && !fg && !td && !/\b(first score|on the board|extends?\b.*\blead|ahead|go-ahead|takes? the lead|ties? (the )?game|game-winner|walk-off|to (?:pad|increase) .*\blead|to pull .*\bcloser|to tie the score|gives? .*\blead)\b/i.test(h)) return null;
    var pub = Date.parse(v.originalPublishDate || "") || 0; if (!pub) return null;
    var esc = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }, yd = /\b([1-9]\d{0,2})-y(?:ar)?d/i.exec(h);  // ESPN's "0-yard" means it didn't know
    var ro = fxRoster(sum, "").map(function (a) { return { f: fxPlain(a.f), l: fxPlain(a.l) }; });
    var teams = ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).map(function (c) { var t = c.team || {}; return { id: String(t.id || ""), n: fxPlain(t.name), all: [t.name, t.location, t.nickname, t.shortDisplayName, t.abbreviation].map(fxPlain).filter(Boolean) }; }).filter(function (t) { return t.id && t.n; });
    var named = function (s) {  // one test per last name in the title; "Josh Allen" picks one of two Allens, a bare "Johnson" either
      var by = {}; ro.forEach(function (a) { (by[a.l] = by[a.l] || []).push(a); });
      return Object.keys(by).map(function (l) {
        var m = new RegExp("(^|[^\\w'-])" + esc(l) + "(?:'s?)?(?![\\w-])").exec(s); if (!m) return null;
        var pv = (/([A-Z][\w.'-]*)$/.exec(s.slice(0, m.index + m[1].length).replace(/\s+$/, "")) || [])[1] || "", c = by[l], one = c.filter(function (a) { return pv && a.f === pv.replace(/\./g, ""); });
        if (one.length) c = one; else if ((pv && !teams.some(function (t) { return t.n === pv; })) || (!pv && FX_NOT_NAME.test(l))) return null;  // another man with that name, or just a word
        return new RegExp("\\b(" + c.map(function (a) { return esc(a.f.charAt(0)) + "[a-z]{0,2}\\.\\s?|" + esc(a.f) + "\\s+"; }).join("|") + ")" + esc(l) + "(?![\\w-])");
      }).filter(Boolean);
    };
    if (bg) {
      var wh = named(h), un = "(?:" + [].concat.apply([], teams.map(function (t) { return t.all; })).map(esc).join("|") + ")";
      if (bg.one && !wh.length) return null;
      var stop = bg.k === "downs" && !wh.length ? teams.filter(function (t) { return new RegExp("^(?:" + t.all.map(esc).join("|") + ") (?:stuffs|stops)\\b", "i").test(h); })[0] : null;  // "Notre Dame stuffs BYU": BYU had the ball
      // no player in the title: it has to open with one of the two teams and name nobody Slate can't place
      if (!wh.length && (!new RegExp("^(safety! )?" + un + "\\b", "i").test(h) || /[A-Z][a-z.']+ [A-Z][a-z]/.test(h.replace(new RegExp(un, "g"), "_").replace(/^\w+! /, "").replace(/\bHail Mary\b/, "")))) return null;
      var bh = [], bs = {}, old = [], ever = bg.one || (bg.k === "to" && !td) || bg.k === "blk", by = /\b(\d{1,3})-y(?:ar)?d/i.exec(h);
      fxPlays(sum).forEach(function (p) {
        var wc = p.wallclock ? Date.parse(p.wallclock) : 0; if (!wc || wc > pub - (wh.length && ever ? 0 : 120000)) return; var late = pub - wc > (wh.length || bg.k === "fake" ? 2700000 : 1500000); if (late && !(wh.length && ever)) return;
        var ty = String((p.type || {}).text || ""), tx = fxPlain(p.text), a = ty + " " + tx; if (/^penalty/i.test(ty) || /no play|nullified/i.test(a) || !bg.re.test(bg.type ? ty : a) || (td && !p.scoringPlay) || !wh.every(function (re) { return re.test(tx); })) return;
        if (bg.k === "gain" && Math.abs(Math.abs(+p.statYardage || 0) - +by[1]) > 1) return;
        if (bg.k === "miss" && by && !new RegExp("\\b" + by[1] + " ya?r?ds?").test(tx)) return;
        if (bg.k === "fake" && (+((p.start || {}).down) !== 4 || /punt|kick|field goal|timeout/i.test(ty))) return;  // a fake is the one fourth down that wasn't kicked
        if (bg.k === "sack" && by && Math.abs(Math.abs(+p.statYardage || 0) - +by[1]) > 1) return;
        if (stop && String(((p.start || {}).team || {}).id || "") === stop.id) return;
        if (!bs[tx + p.wallclock]) { bs[tx + p.wallclock] = 1; (late && !bg.one ? old : bh).push(p); }
      });
      if (!bh.length) bh = old;  // a named player's only pick or block of the game, however long the clip took
      if (bh.length === 1) return bh[0]; if (bg.k !== "to" || !td) return null;
    }
    // "scores his second TD": that player's second, counted from the plays, not as a passer
    var od = /\bhis (?:(second|2nd)|(third|3rd)|(fourth|4th)) (?:rushing |receiving )?(?:TD|touchdown)\b/i.exec(h), nth = od ? (od[1] ? 2 : od[2] ? 3 : 4) : 0;
    var fits = function (res, team, any) {
      var hit = [], seen = {};
      fxPlays(sum).forEach(function (p) {
        var wc = p.wallclock ? Date.parse(p.wallclock) : 0; if (!p.scoringPlay || !wc || (wc > pub && !any)) return;
        var tx = fxPlain(p.text).replace(/(TOUCHDOWN|field goal is GOOD|field goal attempt from \d+ yards GOOD)[\s\S]*$/, "$1").replace(/\([^()]*\b(kick|conversion)\b[^()]*\)/i, ""), isFg = /field goal/i.test(String((p.type || {}).text || "") + tx);  // not the extra point's kicker or the holder
        if ((fg && !isFg) || (td && isFg) || !res.every(function (re) { return re.test(tx); })) return;
        if (team && String(((p.start || {}).team || {}).id || "") !== team) return;
        var y = (tx.match(/\b\d+ (?:yards?|yds?)\b/gi) || []).slice(-1).map(parseInt)[0]; if (yd && y && Math.abs(+yd[1] - y) > 1) return; if (any && !y) return;  // the 7-yard run ESPN's title calls 8
        var k = tx + "|" + p.wallclock; if (!seen[k]) { seen[k] = 1; hit.push({ p: p, wc: wc }); }  // ESPN lists some college plays twice
      });
      if (nth && res.length === 1) { var mine = hit.sort(function (a, b) { return a.wc - b.wc; }).filter(function (x) { var tx = fxPlain(x.p.text), m = res[0].exec(tx); return m && !/^( pass|[^,()]{0,14} pass (complete|short|deep))/.test(tx.slice(m.index + m[0].length)) && !/pass from $/.test(tx.slice(0, m.index)); }), x = mine[nth - 1]; return mine.length === nth && pub - x.wc <= 2700000 ? x.p : null; }
      if (!hit.length && !any && yd && res.length) return fits(res, team, 1);  // ESPN re-stamps some plays later than their own clip: the right player and distance, and the only one
      if (!any && (hit.length > 1 || team)) hit = hit.filter(function (x) { return pub - x.wc <= 2700000; });
      return hit.length === 1 ? hit[0].p : null;
    };
    var who = named(h);
    if (who.length) { var p = fits(who, ""); if (p) return p; var cl = /\b(?:after|as)\s+(.*\b(?:scores|scoring|TD|touchdown)\b.*)$/i.exec(h), w2 = cl ? named(cl[1]) : []; return w2.length && w2.length < who.length ? fits(w2, "") : null; }
    var tm = fg ? teams.filter(function (t) { return new RegExp("^" + esc(t.n) + "\\b").test(h); }) : [];
    if (td && !/\b(?:returns?|returned|pick|INT|interception|fumbles?|scoop|defens\w+|block\w*|strip|house|safety|special teams|punt|kickoff|before|after|fans|coach|trade|both|each|answers?|sacks?)\b/i.test(h) && (yd || !/\b(?:hook|lateral|trick\w*|flea)\b/i.test(h))) {
      // 4.65.5: "Iowa cuts into Notre Dame's lead with a TD": opens with the team that scored (the longest name that fits, so Iowa State isn't
      // Iowa), names no player, and it's that team's only touchdown in the 45 minutes before
      var op = []; teams.forEach(function (t) { t.all.forEach(function (x) { if (new RegExp("^" + esc(x) + " [a-z]").test(h)) op.push({ t: t, n: x.length }); }); }); op.sort(function (a, b) { return b.n - a.n; });
      var all = [].concat.apply([], teams.map(function (t) { return t.all; })).sort(function (a, b) { return b.length - a.length; }).map(esc).join("|");
      if (op.length && !/[A-Z][a-z.']+ [A-Z][a-z]/.test(h.replace(new RegExp(all, "g"), "_"))) return fits([], op[0].t.id);
    }
    return tm.length === 1 ? fits([], tm[0].id) : null;
  }
  // 4.11.0 (DJ: "add clips to live feed plays for big plays, game winners, and such"): basketball. fxClipMatch above reads only titles
  // that open with a full name and a few kinds of play, so fewer than half of ESPN's NBA clips reached their play. Here every made
  // shot, block and steal is read once from the plays (who did it, who set it up, what kind), and a title goes on a play only when
  // the players it names (nicknames too: Wemby, SGA) did what it says, and exactly one play in the time before the clip fits.
  var FX_NICK = [["Steph Curry", "Stephen Curry"], ["Wemby", "Victor Wembanyama"], ["SGA", "Shai Gilgeous-Alexander"], ["KAT", "Karl-Anthony Towns"]];
  function fxHoopActs(sum) {
    var ps = sum.plays || [], out = [], ahead = 0, near = function (q, p) { var d = hpSecs((p.clock || {}).displayValue) - hpSecs((q.clock || {}).displayValue); return (q.period || {}).number === (p.period || {}).number && d >= 0 && d <= 4; };  // ESPN can put the free throw a few seconds after the basket
    ps.forEach(function (p, i) {
      var tx = fxPlain(p.text).replace(/\s+/g, " "), ty = String((p.type || {}).text || ""), a = tx + " " + ty, wc = Date.parse(p.wallclock || "") || 0, m, o = null, d = Math.sign((Number(p.awayScore) || 0) - (Number(p.homeScore) || 0)), up = d && d !== ahead; ahead = d; if (!wc) return;
      if (p.shootingPlay && p.scoringPlay && !/free ?throw/i.test(a) && (m = /^(.+?) makes /.exec(tx))) {
        o = { who: m[1], kind: "make", lead: !!up, by: (/\(([^()]+) assists?\)/i.exec(tx) || [])[1] || "", dunk: /dunk/i.test(a), lob: /alley ?oop/i.test(a), put: /putback|\btip/i.test(a), three: Number(p.scoreValue) === 3 || /three point/i.test(a) };
        for (var k = i + 1; k < ps.length && k < i + 10 && near(ps[k], p); k++) { var q = fxPlain(ps[k].text) + " " + String((ps[k].type || {}).text || ""); if (/free throw.*1 of 1/i.test(q) && !/technical|flagrant/i.test(q) && q.indexOf(o.who + " ") === 0) o.and1 = true; }
      } else if ((m = /^(.+?) blocks (.+?) ?'s? /.exec(tx)) || (m = /^(.+?) Block\.$/.exec(tx))) o = { who: m[1], by: m[2] || "", kind: "block" };
      else if ((m = /\(([^()]+) steals?\)/.exec(tx)) || (m = /^(.+?) Steal\.$/.exec(tx))) o = { who: m[1], by: "", kind: "steal" };
      if (o) { o.p = p; o.wc = wc; out.push(o); }
    });
    return out;
  }
  function fxHoopClip(g, sum, v) {
    if (BX_SPORT[g.league] !== "bball" || String((v.tracking || {}).coverageType || "OnePlay") !== "OnePlay") return null;
    var h = fxPlain(v.headline), pub = Date.parse(v.originalPublishDate || "") || 0; if (!pub) return null;
    if (/highlights|recap|postgame|press|interview|injur|reacts|mic'd|breaks down|overturn|tribute|courtside|career|record|history|father|triple-double|double-double|stat sheet|scores? \d\d|\d (?:points|rebounds|assists|blocks|steals)|\bmiss(?:es|ed)?\b|\b(3s|threes|treys|dunks|blocks (?:two|three|\d))\b|\b(back-to-back|twice|foul(?:s|ed)? out|crowd|bench|flagrant|technical|ejected|scuffle)\b/i.test(h)) return null;
    FX_NICK.forEach(function (n) { h = h.replace(new RegExp("\\b" + n[0] + "\\b"), n[1]); });
    var ro = [], esc = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }, used = h, who = [];
    ((sum.boxscore || {}).players || []).forEach(function (t) { (t.statistics || []).forEach(function (st) { (st.athletes || []).forEach(function (r) {  // basketball's box score has only the whole name
      var n = fxPlain((r.athlete || {}).displayName).replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/, ""), i = n.indexOf(" "); if (i > 0) ro.push({ f: n.slice(0, i).replace(/\./g, ""), l: n.slice(i + 1) }); }); }); });
    var full = function (a) { return fxPlain(a.f + " " + a.l); }, bare = function (x) { return fxPlain(x).replace(/\./g, "").replace(/\s+(Jr|Sr|II|III|IV)$/, "").toLowerCase(); };
    var take = function (a, re) { var m = re.exec(used); if (!m) return; who.push({ n: bare(full(a)), i: m.index }); used = used.slice(0, m.index) + m[0].replace(/./g, "_") + used.slice(m.index + m[0].length); };
    ro.forEach(function (a) { take(a, new RegExp("\\b" + full(a).split("").map(function (c) { return esc(c) + (/[A-Z]/.test(c) ? "\\.?" : ""); }).join("") + "(?![\\w-])")); });
    // a first or last name alone counts when one man in the box score has it (Giannis, LeBron, "a Murray 3")
    ro.forEach(function (a) { if (who.some(function (w) { return w.n === bare(full(a)); })) return;
      [a.l, a.f].forEach(function (x) { x = fxPlain(x); if (x.length < 4 || FX_NOT_NAME.test(x) || ro.filter(function (b) { return fxPlain(b.l) === x || fxPlain(b.f) === x; }).length !== 1) return;
        var m = new RegExp("(^|[^\\w'-])" + esc(x) + "(?![\\w-])").exec(used), pv = m && (/([A-Z][\w.'-]*)\s*$/.exec(used.slice(0, m.index + m[1].length)) || [])[1]; if (!m || (pv && x === fxPlain(a.l))) return;
        if (x === fxPlain(a.f) && /^ [A-Z]/.test(used.slice(m.index + m[0].length))) return;
        take(a, new RegExp("\\b" + esc(x) + "(?![\\w-])")); }); });
    if (!who.length || who.length > 2) return null;
    who.sort(function (a, b) { return a.i - b.i; });
    if (who.length === 2 && /\bover _|\bputs _+ on a poster/.test(used)) who.pop();  // the man he dunked on isn't in ESPN's play
    var t = used, kind = /\b(block(?:s|ed)?|reject(?:s|ion)?|den(?:y|ies)|swats?|stuffs?|erases)\b|\bpins\b.*\bglass\b|\bsends\b.*\baway\b/i.test(t) ? "block" : /\b(steals?|pocket)\b/i.test(t) && !/\b(slam|dunk|rocks the rim|jam)\b/i.test(t) ? "steal" : "make";
    // ESPN's own machine writes most titles, always in the same words, and puts the clip up 3.5 to 10 minutes after the play (339 clips
    // timed over 120 games). The ones a person writes can take 45.
    var auto = !/\bfor (the )?[A-Z]/.test(t) && /^_+ (denies|with the (and-1|massive)|(somehow )?gets the (and-1 to fall|basket plus|hoop and)|fights off|throws down (big|powerful|the hammer)|gets up for|elevates for|rocks the rim|(drains|nails|hits|drills|buries|knocks down) |skies for|soars for|slams it home|shows off the range|takes flight|rises to block|drops in the smooth|connects on|sends the shot|has too much range)/.test(t);
    if (kind === "steal" && who.length > 1) return null;
    var lob = /\b(alley[- ]?oop|lob)\b/i.test(t), dunk = /\b(dunk|slams?|jam|flush(?:es)?|rocks the rim|posteri[sz]es|poster|hammers?)\b|\bthrows? (?:it |one )?down\b/i.test(t), three = /\b(3|three|trey|triple|3-point(?:er)?|three-point(?:er)?|downtown|long range|range|deep|logo|(?:beyond|behind) the arc|long distance)\b/i.test(t),
      and1 = /\b(and-1|and-one|hoop and the harm|(?:plus|and) the foul)\b/i.test(t), put = /\b(putback|tip-in|tips (?:it )?in)\b/i.test(t), two = /\b(layup|jumper|floater|floats|fadeaway|hook|mid-?range|adds 2|powers in 2|finger roll|at the rim|reverse)\b/i.test(t),
      win = /\b(game-?winner|game-winning|wins (?:it|the game)|walk-?off)\b/i.test(t), lead = win || /\bgo-ahead\b|\bcompletes\b.*\bcomeback\b|\b(?:takes?|for) the lead\b/i.test(t), ot = /\b(OT|overtime)\b/.test(t), buzz = /\bbuzzer\b/i.test(t) && !/shot clock/i.test(t),
      any = /\b(bucket|basket|shot|scores?|finish(?:es)?|adds|go-ahead|ties|and-1|and-one|hoop)\b/i.test(t);
    if (kind === "make" && !(lob || dunk || three || and1 || put || two || lead || buzz || any)) return null;
    var acts = FX.hpA && FX.hpA.ps === sum.plays && FX.hpA.n === (sum.plays || []).length ? FX.hpA.a : fxHoopActs(sum); FX.hpA = { ps: sum.plays, n: (sum.plays || []).length, a: acts };
    var last = 0; acts.forEach(function (o) { last = Math.max(last, Number((o.p.period || {}).number) || 0); });
    var sec = function (o) { return hpSecs((o.p.clock || {}).displayValue); }, reg = hpHalves(g.league) ? 2 : 4;
    var fit = acts.filter(function (o) {
      if (o.kind !== kind || pub - o.wc < 200000 || pub - o.wc > (auto ? 720000 : 2700000)) return false;
      var W = bare(o.who), B = bare(o.by);
      if (who.length === 1 ? W !== who[0].n : !((W === who[0].n && B === who[1].n) || (kind === "make" && W === who[1].n && B === who[0].n))) return false;
      if (kind !== "make") return true;
      if ((lob && !(o.lob || (o.dunk && o.by))) || (dunk && !o.dunk) || (three && !o.three) || (two && (o.three || o.dunk)) || (put && !o.put) || (and1 && !o.and1)) return false;
      if ((buzz && sec(o) > 3) || (lead && !o.lead) || (ot && !(Number((o.p.period || {}).number) > reg))) return false;
      return !win || (Number((o.p.period || {}).number) === last && last >= reg && sec(o) <= 60);
    });
    if (fit.length > 1 && lob) { var l2 = fit.filter(function (o) { return o.lob; }); if (l2.length === 1) fit = l2; }
    return fit.length === 1 ? fit[0].p : null;
  }
  // 3.289.0 (DJ: "What about clips for premier league goals?"): NBC Sports posts each Premier League goal as its own video, titled
  // "<scorer> <does something> <team> ... | Premier League", 25 to 85 minutes after the goal. A title goes on a goal card only when:
  // it is NBC's, it says Premier League and names one of this match's two teams, it names the scorer in full (accents ignored) or by
  // a last name only one of this match's scorers has, and the goal went in before the video went up (within 3 hours). When a player
  // scored twice before either video was up, the title's own words have to pick one goal ("2-0", "level", "doubles", "pulls one
  // back", "brace") or neither gets it. Each goal takes one video and each video one goal, oldest video first.
  function fxYtClip(v) { return { kind: "frame", yt: v.v, src: "https://www.youtube-nocookie.com/embed/" + v.v + "?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=" + encodeURIComponent(location.origin), h: v.h, by: v.ch || "YouTube", web: "https://www.youtube.com/watch?v=" + v.v }; }
  function fxN(s) { s = String(s || "").toLowerCase(); try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {} return s.replace(/[\u2019']/g, "").replace(/[^a-z0-9-]+/g, " ").trim(); }
  function fxSocClips(g, sum, clips) {
    var comp = ((sum.header || {}).competitions || [])[0] || {}, side = {}, tn = [];
    (comp.competitors || []).forEach(function (k) { var t = k.team || {}; side[String(t.displayName || "")] = k.homeAway; [t.displayName, t.shortDisplayName, t.name, t.location].forEach(function (x) { x = fxN(x); if (x.length >= 4 && tn.indexOf(x) < 0) tn.push(x); }); });
    var evs = (sum.commentary || []).filter(function (c) { return c && (c.text || c.play); }), run = { away: 0, home: 0 }, goals = [], by = {};
    evs.forEach(function (c, i) { var p = c.play; if (!p) return; var rd = scRead(c); if (!rd.goal) return;
      var sd = side[String((p.team || {}).displayName || "")], own = /own goal/i.test(rd.ty), to = own ? (sd === "away" ? "home" : "away") : sd; if (!to) return;
      run[to]++; var nm = rd.names[0] || ""; if (!nm) return; var k = fxN(nm); by[k] = (by[k] || 0) + 1;
      goals.push({ pid: scPid(c, i), nm: k, last: fxN(scLast(nm)), wc: Date.parse(p.wallclock || "") || 0, to: to, us: run[to], them: run[to === "away" ? "home" : "away"], nth: by[k], own: own, pen: /penalty/i.test(rd.ty) }); });
    if (!goals.length) return [];
    var word = function (h, w) { return new RegExp("(^| )" + w.replace(/ /g, " +") + "s?( |$)").test(h); }, out = [], took = {};
    var site = function (v) { return v.ok === true && /^nbc-[\w-]{6,40}$/.test(v.v || "") && /^https:\/\/link\.theplatform\.com\//.test(v.mp4 || ""); };  // 3.290.0: NBC's site, checked playable by Slate's server
    clips.filter(function (v) { return v.ch === "NBC Sports" && (site(v) || (/^[\w-]{11}$/.test(v.v || "") && /\|\s*Premier League\s*$/i.test(v.h || ""))) && !/highlights|\bhls\b|recap|reacts?|press|interview|every goal|top \d+|best|update|preview|mic.?d/i.test(v.h || ""); })
      .sort(function (x, y) { return x.at < y.at ? -1 : 1; }).forEach(function (v) {
        var h = fxN(String(v.h).replace(/\|.*$/, "")), pub = Date.parse(v.at || "") || 0; if (!pub || !tn.some(function (t) { return word(h, t); })) return;
        var when = function (x) { return x.wc && (site(v) ? Math.abs(pub - x.wc) < 6 * 3600e3 : x.wc < pub && pub - x.wc < 3 * 3600e3); };  // NBC's site times aren't always the video's own
        var c = goals.filter(function (x) { return !took[x.pid] && when(x) && word(h, x.nm); });
        if (!c.length) { var lasts = goals.filter(function (x) { return x.last.length >= 4 && word(h, x.last); }), who = {}; lasts.forEach(function (x) { who[x.nm] = 1; });
          if (Object.keys(who).length === 1) c = lasts.filter(function (x) { return !took[x.pid] && when(x); }); }
        if (c.length > 1) {  // a brace: the title's words pick the goal
          var sc = /(\d+) ?- ?(\d+)/.exec(h), fit = c.filter(function (x) {
            if (sc) return (+sc[1] === x.us && +sc[2] === x.them) || (+sc[2] === x.us && +sc[1] === x.them);
            if (/hat ?trick/.test(h)) return x.nth === 3;
            if (/penalty|spot.?kick/.test(h)) return x.pen;
            if (/brace|second goal|another|again/.test(h)) return x.nth === 2;
            if (/\blevel\b|equali[sz]/.test(h)) return x.us === x.them;
            if (/pulls? (one|it) back|within one|cuts? the (lead|deficit)/.test(h)) return x.us < x.them;
            if (/doubles/.test(h)) return x.us === 2 && x.them === 0;
            if (/triples|3 ?0 up/.test(h)) return x.us === 3 && x.them === 0;
            if (/\b(ahead|in front|opener|opens the scoring|first)\b/.test(h)) return x.us === x.them + 1 && x.us === 1;
            return false; });
          c = fit; }
        if (c.length !== 1) return;
        took[c[0].pid] = 1; out.push({ pid: c[0].pid, c: site(v) ? { mp4: v.mp4, h: v.h, d: +v.d || 0, th: /^https:\/\/nbcsports\.brightspotcdn\.com\//.test(v.th || "") ? v.th : "", by: "NBC Sports", web: "" } : fxYtClip(v), v: v.v, site: site(v) });
      });
    return out.filter(function (x) { if (x.site) return true; var ok = FX.ytOk[x.v]; if (ok !== 1) { if (ok == null) fxYtProbe(x.v, g); return false; } return true; });  // only a clip YouTube lets play inside Slate
  }
  function fxGet(C, k, url, live, done) {
    var at = C[k + "At"] || 0; if (C[k + "Busy"] || Date.now() - at < (live ? 60000 : 900000) || document.visibilityState === "hidden") return;
    C[k + "Busy"] = true;
    (typeof url === "function" ? url() : rkFetch(url)).then(function (j) { C[k + "Busy"] = false; C[k + "At"] = Date.now(); C[k] = j || null; done(); }, function () { C[k + "Busy"] = false; C[k + "At"] = Date.now(); });
  }
  function fxClips(body, g, sum) {
    if (!window.SLATE_SELF || !bxBase(g.league) || typeof scClip !== "function" || g.custom) return;
    var k = status(g).kind; if (k === "upcoming") return;
    var ev = String((sum.header || {}).id || ""); if (!/^\d+$/.test(ev)) return;  // ESPN's event id from the feed's own summary
    var C = FX.clips[g.id] || (FX.clips[g.id] = {}), live = k === "live";
    var redo = function () { C.dirty = true; fxClipRedo(g); };
    // a finished game shares the list the matchup page's Videos row already asked for
    fxGet(C, "espn", live ? bxApi(g.league, "videos?event=" + ev) : function () { return scEvClips(g.league, ev).then(function (vs) { return { videos: vs }; }); }, live, redo);
    if (g.league === "nhl") { var ab = fxAbbrs(sum), d = fxEtDay(g); if (ab.a && ab.h && d) fxGet(C, "nhl", "/api/clips?src=nhl&d=" + d + "&a=" + encodeURIComponent(ab.a) + "&h=" + encodeURIComponent(ab.h), live, redo); }
    if (FX_YT_LG[g.league] && BX_SPORT[g.league] === "soccer") { fxGet(C, "yt", "/api/clips?src=yt&lg=" + g.league, live, redo);  // NBC Sports only, no club channels
      if (g.league === "epl") fxGet(C, "nbc", "/api/clips?src=nbc", live, redo); }  // 3.290.0: NBC's own site, ~10 min after the goal
    else if (FX_YT_LG[g.league]) { var tn = ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).map(function (c) { return String((c.team || {}).displayName || ""); }).filter(Boolean).join("|");
      fxGet(C, "yt", "/api/clips?src=yt&lg=" + g.league + (tn ? "&t=" + encodeURIComponent(tn) : ""), live, redo); }
    fxClipTags(body, g, sum);
  }
  // everywhere this game's play cards are on the page: the Live feed, and the Scoring list on the matchup page and in the quick look
  // (DJ, Dec 27: "These scoring plays on the full matchup page should include clips"). scoringBlock calls fxClips for its own list.
  function fxClipRedo(g) {
    var b2 = document.getElementById("feed-body"); if (b2 && FD.id === g.id && FD.sum) fxClipTags(b2, g, FD.sum);
    var cur = bx.live[g.id]; if (cur && cur.sum) Array.prototype.forEach.call(document.querySelectorAll(".scs[data-clips]"), function (w) { if (w.getAttribute("data-clips") === String(g.id)) fxClipTags(w, g, cur.sum); });
  }
  function fxClipTags(body, g, sum) {
    var C = FX.clips[g.id]; if (!C) return;
    var nPl = fxPlays(sum).length;
    if (!C.m || C.dirty || C.mN !== nPl) { C.m = C.m || {}; C.dirty = false; C.mN = nPl;
      var put = function (p, c) { if (!p || !c) return; var pid = fxClipPid(g, p); if (!C.m[pid]) C.m[pid] = c; };
      (((C.espn || {}).videos) || []).slice(0, 40).forEach(function (v) { var p = BX_SPORT[g.league] === "bball" ? fxHoopClip(g, sum, v) : fxScoreClip(g, sum, v) || fxClipMatch(g, sum, v); put(p, p && scClip(v)); });
      (((C.nhl || {}).goals) || []).forEach(function (x) { if (!/^\d{6,20}$/.test(x.clip || "")) return; var p = fxNhlMatch(sum, x);
        put(p, { kind: "frame", src: "https://players.brightcove.net/6415718365001/D3UCGynRWU_default/index.html?videoId=" + x.clip + "&autoplay=true", h: x.first + " " + x.last + " goal", by: "NHL", web: /^https:\/\/(www\.)?nhl\.com\//.test(x.url || "") ? x.url : "" }); });
      if (BX_SPORT[g.league] === "soccer") fxSocClips(g, sum, (((C.nbc || {}).clips) || []).concat(((C.yt || {}).clips) || [])).forEach(function (x) { put({ id: x.pid }, x.c); });
      else (((C.yt || {}).clips) || []).forEach(function (v) { if (!/^[\w-]{11}$/.test(v.v || "")) return;
        var p = (v.team ? null : (BX_SPORT[g.league] === "bball" ? fxHoopClip : fxClipMatch)(g, sum, { headline: v.h, originalPublishDate: v.at })) || fxYtRoster(g, sum, v);
        if (!p || C.m[fxClipPid(g, p)]) return;
        var ok = FX.ytOk[v.v]; if (ok !== 1) { if (ok == null) fxYtProbe(v.v, g); return; }  // only a clip YouTube lets play inside Slate gets a tag
        put(p, { kind: "frame", yt: v.v, src: "https://www.youtube-nocookie.com/embed/" + v.v + "?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=" + encodeURIComponent(location.origin), h: v.h, by: v.ch || "YouTube", web: "https://www.youtube.com/watch?v=" + v.v }); });
    }
    Object.keys(C.m).forEach(function (pid) {
      var card = body.querySelector('.fd-list .fd-play[data-id="' + String(pid).replace(/"/g, "") + '"]'); if (!card || card.querySelector(".fx-clip")) return;
      var ph = card.querySelector(".fd-ph"); if (!ph) return;
      var b = el("button", "fx-clip"); b.type = "button"; b.appendChild(el("i", null, "\u25b6")); b.appendChild(document.createTextNode("Clip")); b.setAttribute("aria-label", "Watch the clip: " + C.m[pid].h);
      b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); var c = C.m[pid]; if (c.kind === "frame") fxFramePlay(c); else scPlay(c); });
      var sc = ph.querySelector(".fd-psc"); ph.insertBefore(b, sc || null);
    });
  }
  // NHL.com's and YouTube's own players, in the same sheet as ESPN's clips
  // 3.284.2 (DJ: "I only want it to show if the clip can be watched within slate"): some leagues block their YouTube clips from playing
  // in other apps ("Video unavailable"). Before a YouTube clip gets a tag, it is loaded once in a hidden, silent player (YouTube's
  // own embed, nothing plays); the tag shows only when the player is ready without an error. The answer is kept on the phone per
  // video, and one video is checked at a time. If one still fails when tapped, the sheet says why (3.316.3, lpCant) and the tag goes away for good.
  FX.ytOk = (function () { try { return JSON.parse(localStorage.getItem("slate-yt-ok") || "{}") || {}; } catch (e) { return {}; } })();
  FX.ytQ = []; FX.ytBusy = false;
  function fxYtSave(v, ok) {
    FX.ytOk[v] = ok; var k = Object.keys(FX.ytOk); if (k.length > 300) k.slice(0, k.length - 300).forEach(function (x) { delete FX.ytOk[x]; });
    try { localStorage.setItem("slate-yt-ok", JSON.stringify(FX.ytOk)); } catch (e) {}
    var g = FX.ytG, C = g && FX.clips[g.id]; if (!C) return; C.dirty = true;
    if (!ok) Object.keys(C.m || {}).forEach(function (pid) { if (C.m[pid].yt === v) { delete C.m[pid]; var b = document.querySelector('.fd-play[data-id="' + String(pid).replace(/"/g, "") + '"] .fx-clip'); if (b) b.remove(); } });
    if (ok) fxClipRedo(g);
  }
  function fxYtListen(fr, cb) {  // YouTube's player API messages: ready, playing, error
    var hear = function () { try { fr.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "https://www.youtube-nocookie.com"); } catch (e) {} };
    fr.addEventListener("load", function () { hear(); setTimeout(hear, 600); });
    var on = function (e) {
      if (!fr.isConnected) { window.removeEventListener("message", on); return; }
      if (e.origin !== "https://www.youtube-nocookie.com" || e.source !== fr.contentWindow) return;
      var d = null; try { d = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch (x) { return; }
      if (d && typeof d.event === "string") cb(d, function () { window.removeEventListener("message", on); });
    };
    window.addEventListener("message", on);
  }
  function fxYtProbe(v, g) {
    if (FX.ytQ.indexOf(v) < 0) FX.ytQ.push(v); if (g) FX.ytG = g;
    if (FX.ytBusy || document.visibilityState === "hidden") return;
    var id = FX.ytQ.shift(); if (!id) return; FX.ytBusy = true;
    var fr = document.createElement("iframe"), done = false, readyT = 0;
    fr.src = "https://www.youtube-nocookie.com/embed/" + id + "?enablejsapi=1&mute=1&playsinline=1&rel=0&origin=" + encodeURIComponent(location.origin);
    fr.title = "Clip check"; fr.setAttribute("aria-hidden", "true"); fr.tabIndex = -1; fr.className = "fx-yt-probe";
    var end = function (ok) { if (done) return; done = true; clearTimeout(t0); clearTimeout(readyT); fr.remove(); FX.ytBusy = false; if (ok != null) fxYtSave(id, ok); if (FX.ytQ.length) setTimeout(function () { fxYtProbe(FX.ytQ[0]); }, 300); };
    var t0 = setTimeout(function () { end(null); }, 15000);  // no answer: no tag, asked again next time
    fxYtListen(fr, function (d) {
      if (d.event === "onError") end(0);
      else if (d.event === "onReady" && !readyT) readyT = setTimeout(function () { end(1); }, 2500);  // an embed block reports its error right after ready
    });
    document.body.appendChild(fr);
  }
  function fxFramePlay(c) {
    if (typeof scClose === "function") scClose();
    var bg = el("div", "lp-pl"); bg.id = "sc-pl"; bg.setAttribute("role", "dialog"); bg.setAttribute("aria-label", "Clip");
    var box = el("div", "lp-plb"), fw = el("div", "lp-plf"), fr = document.createElement("iframe");
    fr.src = c.src; fr.title = c.h; fr.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen"); fr.setAttribute("allowfullscreen", ""); fr.referrerPolicy = "strict-origin-when-cross-origin";
    fw.appendChild(fr); box.appendChild(fw);
    var meta = el("div", "lp-plm"), t = el("div"); t.appendChild(el("b", null, c.h)); t.appendChild(el("span", null, c.by)); meta.appendChild(t); box.appendChild(meta);
    var row = el("div", "lp-plr");
    if (c.web) { var a = el("a", "dv-btn"); a.href = c.web; a.target = "_blank"; a.rel = "noopener"; a.appendChild(el("span", null, /youtube/.test(c.web) ? "Open on YouTube" : "Open on NHL.com"));
      a.addEventListener("click", function (e) { if (inApp()) { e.preventDefault(); nativePost({ t: "open", url: c.web }); } }); row.appendChild(a); }
    var cl = el("button", "dv-btn main"); cl.type = "button"; cl.appendChild(el("span", null, "Close")); cl.addEventListener("click", function () { bg.remove(); }); row.appendChild(cl); box.appendChild(row);
    bg.addEventListener("click", function (e) { if (e.target === bg) bg.remove(); });
    bg.appendChild(box); document.body.appendChild(bg);
    if (c.yt) fxYtListen(fr, function (d, stop) { if (d.event === "onError") { stop(); lpCant(box, c.by === "YouTube" ? "" : c.by); fxYtSave(c.yt, 0); } });
  }
  // 3.285.0 (DJ: "Would be cool if in the live feed it gave an option to see the college overtime rules", then "Yes, every sport"):
  // once a game goes past regulation, an "Overtime rules" button sits above the plays and opens a short sheet with that league's
  // rules. Built-in text, no Claude. Football tells the regular season and the playoffs apart (ESPN's season type 3 = postseason).
  var FX_OT = {
    ncaaf: ["College football overtime", [
      "No game clock. Each team gets one possession per overtime, starting at the other team's 25-yard line.",
      "1st overtime: after a touchdown, a team can kick the extra point or go for two. Field goals count.",
      "2nd overtime: a touchdown must be followed by a two-point try.",
      "3rd overtime and on: no more drives. Teams trade single two-point plays from the 3-yard line until one scores and the other doesn't.",
      "Each team gets one timeout per overtime."]],
    nfl: ["NFL overtime", [
      "One 10-minute period, starting with a coin toss and a kickoff.",
      "Both teams get the ball at least once, even if the first team scores a touchdown.",
      "Once both have had it, the next score wins. If the second team scores a touchdown to tie, it's sudden death after that.",
      "Each team gets two timeouts. Still tied after 10 minutes, the game ends in a tie."]],
    nflPost: ["NFL playoff overtime", [
      "15-minute periods, starting with a coin toss and a kickoff, played until someone wins. No ties.",
      "Both teams get the ball at least once, even if the first team scores a touchdown.",
      "Once both have had it, the next score wins.",
      "Each team gets three timeouts across the first two overtime periods, like a half."]],
    nba: ["NBA overtime", [
      "5-minute periods, as many as it takes. No ties.",
      "Player fouls carry over: a sixth foul still means he's out.",
      "Each team gets two timeouts per overtime.",
      "Free throws on every foul start with a team's fourth foul of the overtime."]],
    ncaam: ["College basketball overtime", [
      "5-minute periods, as many as it takes. No ties.",
      "Fouls carry over from the second half: a player with five fouls is out, and a team in the bonus stays in it."]],
    ncaaw: ["College basketball overtime", [
      "5-minute periods, as many as it takes. No ties.",
      "Fouls carry over from regulation: a player with five fouls is out, and a team in the bonus stays in it."]],
    nhl: ["NHL overtime", [
      "Regular season: one 5-minute period, 3 on 3, sudden death. A penalty gives the other team an extra skater (4 on 3).",
      "Still tied: a shootout. Three shooters a side, then one each until one scores and the other doesn't.",
      "The winner gets 2 points in the standings; losing in overtime or the shootout still earns 1.",
      "Playoffs: full 20-minute periods, 5 on 5, sudden death, until someone scores. No shootout."]],
    soccer: ["Extra time and penalties", [
      "League games can end in a draw. Extra time is only for knockout games that need a winner.",
      "Extra time: two 15-minute halves. Every goal counts, no golden goal.",
      "Still level: a penalty shootout. Five kicks each, taken in turns. If it's still level, one kick each until one scores and the other misses.",
      "Shootout goals decide who goes through but don't count in the score."]]
  };
  function fxOtKey(g, sum) {
    var lg = g.league, sp = BX_SPORT[lg], comp = ((sum.header || {}).competitions || [])[0] || {}, st = comp.status || {}, t = st.type || {};
    var per = Number(st.period) || 0, txt = String(t.name || "") + " " + String(t.shortDetail || "") + " " + String(t.detail || "");
    var reg = sp === "soccer" ? 2 : sp === "hockey" ? 3 : lg === "ncaam" ? 2 : 4, past = per > reg || /\bOT\b|overtime|shootout|\bSO\b|extra ?time|\bAET\b|\bpen/i.test(txt);
    if (!past || t.state === "pre") return null;
    if (sp === "soccer") return "soccer";
    if (lg === "nfl") return Number(((sum.header || {}).season || {}).type) === 3 ? "nflPost" : "nfl";
    return FX_OT[lg] ? lg : null;
  }
  function fxOtBtn(body, g, sum) {
    var k = fxOtKey(g, sum), old = body.querySelector(".fx-otrow"); if (!k) { if (old) old.remove(); return; }
    var list = body.querySelector(".fd-list"); if (!list || old) return;
    var row = el("div", "fx-otrow"), b = el("button", "fx-otb"); b.type = "button"; b.appendChild(el("i", null, "\u2139")); b.appendChild(document.createTextNode("Overtime rules"));
    b.setAttribute("aria-haspopup", "dialog"); b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); fxOtOpen(k); });
    row.appendChild(b); list.parentNode.insertBefore(row, list);
  }
  function fxOtOpen(k) {
    var R = FX_OT[k]; if (!R) return;
    var bd = document.getElementById("sheet-fxot"); if (bd) bd.remove();
    bd = el("div", "sheet-backdrop open"); bd.id = "sheet-fxot"; bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "fxot-title");
    var sh = el("div", "sheet fx-otsheet"), h = el("h3", null, R[0]); h.id = "fxot-title"; sh.appendChild(h);
    var ul = el("ul", "fx-otlist"); R[1].forEach(function (x) { ul.appendChild(el("li", null, x)); }); sh.appendChild(ul);
    var cl = el("button", "dv-btn main"); cl.type = "button"; cl.appendChild(el("span", null, "Close")); sh.appendChild(cl);
    var close = function () { bd.remove(); }; cl.addEventListener("click", close); bd.addEventListener("click", function (e) { if (e.target === bd) close(); });
    bd.appendChild(sh); document.body.appendChild(bd); cl.focus();
  }
  // 3.291.0 (DJ picked the "TV graphics" style from the animation concepts, Dec 20): on football, a new touchdown, field goal (good,
  // missed or blocked), safety or turnover plays a broadcast-style stinger over its own card, once, about 2 seconds: the team's two
  // colors wipe across, the call ("TOUCHDOWN", "TURNOVER", "NO GOOD") slams in with a line under it, a glint runs over it, then it all
  // wipes away. Only plays ESPN timed in the last three minutes, never old ones a filter shows. If the big-moment takeover is up, it
  // waits for it to close. Off under Reduce Motion.
  FX.tv = {};
  function fxTvKind(p) {
    var ty = String((p.type || {}).text || ""), tx = String(p.text || "");
    if (/no play/i.test(tx)) return null;
    if (p.scoringPlay && /touchdown/i.test(ty)) return /interception|fumble|punt|kick|return|blocked/i.test(ty) ? (/interception/i.test(ty) ? "six" : "ret") : /pass/i.test(ty) ? "ptd" : "rtd";
    if (/field goal good/i.test(ty)) return "fg";
    if (/blocked field goal|blocked punt/i.test(ty)) return "blk";
    if (/field goal missed/i.test(ty)) return "fgx";
    if (p.scoringPlay && /safety/i.test(ty)) return "saf";
    if (p.isTurnover || /interception|fumble recovery \(opponent\)/i.test(ty)) return /interception/i.test(ty) ? "int" : /downs/i.test(ty + tx) ? "downs" : "fum";
    return null;
  }
  function fxTv(body, g, sum) {
    if (REDUCED || BX_SPORT[g.league] !== "football" || status(g).kind !== "live" || document.visibilityState === "hidden") return;
    var all = fxPlays(sum), comp = ((sum.header || {}).competitions || [])[0] || {}, sdOf = {}, nm = {};
    (comp.competitors || []).forEach(function (k) { var id = String((k.team || {}).id || ""); sdOf[id] = k.homeAway === "home" ? "home" : "away"; nm[sdOf[id]] = String((k.team || {}).shortDisplayName || (k.team || {}).name || "").toUpperCase(); });
    for (var i = all.length - 1; i >= 0 && i >= all.length - 4; i--) {
      var p = all[i], pid = String(p.id || p.sequenceNumber || ""), key = g.id + "|" + pid; if (!pid || FX.tv[key]) continue;
      var k = fxTvKind(p); if (!k) continue;
      var wc = p.wallclock ? Date.parse(p.wallclock) : 0; if (!wc || Date.now() - wc > 180000) { FX.tv[key] = 1; continue; }
      var card = body.querySelector('.fd-list .fd-play[data-id="' + pid.replace(/"/g, "") + '"]'); if (!card) return;
      FX.tv[key] = 1;
      var off = sdOf[String(((p.start || {}).team || {}).id || "")] || "", def = off === "home" ? "away" : off === "away" ? "home" : "", pv = all[i - 1] || {};
      var sd = off; if (p.scoringPlay) { var dA = (+p.awayScore || 0) - (+pv.awayScore || 0), dH = (+p.homeScore || 0) - (+pv.homeScore || 0); sd = dA > dH ? "away" : dH > dA ? "home" : off; } else if (/int|fum|downs|blk/.test(k)) sd = def;
      if (!sd) return;
      var y = Math.abs(Math.round(+p.statYardage || 0));
      var big = { ptd: "TOUCHDOWN", rtd: "TOUCHDOWN", six: "PICK-SIX", ret: "TOUCHDOWN", fg: "FIELD GOAL", fgx: "NO GOOD", blk: "BLOCKED", saf: "SAFETY", int: "TURNOVER", fum: "TURNOVER", downs: "TURNOVER" }[k];
      var sm = { ptd: y ? y + "-yard touchdown pass" : "Touchdown pass", rtd: y ? y + "-yard touchdown run" : "Touchdown run", six: "Interception returned for a touchdown", ret: "Return for a touchdown",
        fg: y ? y + "-yard field goal" : "Field goal", fgx: (y ? y + "-yard try" : "The kick") + " is no good", blk: "Kick blocked", saf: "Two points", int: "Interception", fum: "Fumble recovery", downs: "Turnover on downs" }[k];
      var go = function (card, k, sd, big, sm, n) {
        if (!card.isConnected) return;
        fxTvPlay(card, k === "fgx" ? "#3a3f47" : fxMoodHex(card, g, sd), k === "fgx" ? "#1a1d22" : (function () { var c2 = g[sd + "Alt"]; return typeof c2 === "string" && c2 ? (/^#/.test(c2) ? c2 : "#" + c2) : "#000"; })(), big, (k === "fgx" ? "" : nm[sd] + " \u00b7 ") + sm, sd === "home" ? -1 : 1, k === "fgx", k === "fum");
      };
      go(card, k, sd, big, sm, 0);
      return;  // one stinger at a time: the newest such play
    }
  }
  // 3.291.0 (DJ: "do something similar for basketball and other sports too"): every other sport plays the same stinger on its big
  // moments, the plays that already carry a team-color banner (a go-ahead basket late, a buzzer-beater, a 10-0 run, a goal, a red card...),
  // in the banner's color with the banner's words. Only on the newest play, while it's new, on a warm visit, like the takeover.
  function fxTvBan(body, g, sum, warm) {
    if (REDUCED || BX_SPORT[g.league] === "football" || !warm || status(g).kind !== "live" || document.visibilityState === "hidden" || FX.pl) return;
    var c = body.querySelector(".fd-list .fd-play[data-id]"); if (!c || !c.classList.contains("fd-new")) return;
    var ban = c.querySelector(".fd-ban"); if (!ban) return;
    var pid = c.getAttribute("data-id"), key = g.id + "|" + pid; if (!pid || FX.tv[key]) return;
    var all = fxPlays(sum), ix = -1; for (var i = all.length - 1; i >= 0 && i >= all.length - 4; i--) if (String(all[i].id || all[i].sequenceNumber || "") === pid) { ix = i; break; }
    if (ix >= 0) { var wc = all[ix].wallclock ? Date.parse(all[ix].wallclock) : 0; if (wc && Date.now() - wc > 180000) { FX.tv[key] = 1; return; } }
    else if (BX_SPORT[g.league] !== "soccer") return;  // soccer cards are keyed by their own ids; the warm visit and "new" mark stand in
    FX.tv[key] = 1;
    var w = ban.querySelector(".fd-ban-t b"), sb = ban.querySelector(".fd-ban-t span"), n = ban.querySelector(".fd-ban-n");
    var a = ban.style.getPropertyValue("--ban") || "#2a3442", big = String(w ? w.textContent : "").trim().toUpperCase(); if (!big) return;
    var sm = [sb && sb.textContent.trim(), n && n.textContent.trim()].filter(Boolean).join(" \u00b7 ");
    var go = function (k) { if (c.isConnected) fxTvPlay(c, a, "#0b0f14", big, sm, 1, false, false); };
    go(0);
  }
  function fxTvPlay(card, a, b, big, sm, dir, miss, glitch) {
    var old = card.querySelector(".fx-tv"); if (old) old.remove();
    var fx = el("div", "fx-tv"); fx.setAttribute("aria-hidden", "true");
    var w2 = el("i", "fx-tvw"), w1 = el("i", "fx-tvw"); w2.style.background = b; w2.style.width = "40%"; w1.style.background = a;
    var bt = el("div", "fx-tvt"), bs = el("b", null, big); bt.appendChild(bs); bt.appendChild(el("small", null, sm));
    var gl = el("i", "fx-tvg"); fx.appendChild(w2); fx.appendChild(w1); fx.appendChild(bt); fx.appendChild(gl);
    card.classList.add("fx-tv-on"); card.appendChild(fx);
    var X = function (v) { return "skewX(-18deg) translateX(" + (v * dir) + "%)"; }, E = "cubic-bezier(.7,0,.2,1)";
    w2.animate([{ transform: X(-260) }, { transform: X(60), offset: .35 }, { transform: X(60), offset: .8 }, { transform: X(300) }], { duration: 1900, easing: E, fill: "forwards" });
    w1.animate([{ transform: X(-110) }, { transform: X(0), offset: .3 }, { transform: X(0), offset: .82 }, { transform: X(110) }], { duration: 1900, delay: 60, easing: E, fill: "forwards" });
    bt.animate([{ opacity: 0, transform: "translate(" + (-60 * dir) + "px,-50%) skewX(-8deg)" }, { opacity: 1, transform: "translate(0,-50%) skewX(-8deg)", offset: .28 }, { opacity: 1, transform: "translate(6px,-50%) skewX(-8deg)", offset: .8 }, { opacity: 0, transform: "translate(" + (80 * dir) + "px,-50%) skewX(-8deg)" }], { duration: 1900, delay: 150, easing: "cubic-bezier(.2,.9,.2,1)", fill: "both" });
    if (miss) bs.animate([{ transform: "none" }, { transform: "translateY(3px) rotate(1deg)", offset: .5 }, { transform: "translateY(24px) rotate(4deg)", opacity: .6 }], { duration: 900, delay: 800, fill: "forwards" });
    if (glitch) bt.animate([0, 1, 2, 3, 4, 5].map(function (i) { return { clipPath: i === 5 ? "inset(0)" : "inset(" + Math.round(Math.random() * 40) + "% 0 " + Math.round(Math.random() * 40) + "% 0)", transform: "translate(" + Math.round((Math.random() - .5) * 14) + "px,-50%) skewX(-8deg)" }; }), { duration: 300, delay: 450 });
    gl.animate([{ transform: "skewX(-20deg) translateX(-200px)" }, { transform: "skewX(-20deg) translateX(" + (card.clientWidth + 200) + "px)" }], { duration: 700, delay: 700, easing: "ease-in-out" });
    setTimeout(function () { fx.remove(); card.classList.remove("fx-tv-on"); }, 2200);
  }
  function fxDecorate(body, g) {
    var sum = FD.id === g.id ? FD.sum : null; if (!sum || g.custom) return; if (FX.stepOn(g)) sum = fxCut(g, sum, FX.step.n);
    var warm = Date.now() - (FX.seen[g.id] || 0) < 30000;
    if (!warm && FX.pl) { FD.more = FX.pl.more; FX.pl = null; }  // coming back later starts with every play again
    FX.seen[g.id] = Date.now();  // 3.280.3 (DJ: "Remove since you left entirely"): the pill and the "You left here" line are gone; this only keeps the takeover's "warm visit" check
    if (!FX.lc) { FX.lc = 1; try { localStorage.removeItem("slate-feed-left"); } catch (e) {} }
    try { fxRecaps(body, g, sum); } catch (e) {}
    try { fxWinLine(body, g, sum); } catch (e) {}
    try { fxOtBtn(body, g, sum); } catch (e) {}
    // 3.291.1 (DJ: "I no longer want the full screen popup with the tv graphics live"): the full-screen takeover is off in every sport; the
    // TV-graphics stinger on the card replaces it.
    try { fxTv(body, g, sum); } catch (e) {}
    try { fxTvBan(body, g, sum, warm); } catch (e) {}
    try { fxPlayer(body, g); } catch (e) {}
    try { scpFor(body, g, sum); } catch (e) {}  // soccer: the tapped player's numbers (152-soccer-player.js)
    try { fxStepUi(body, g); } catch (e) {}
    try { fxBet(body, g, sum); } catch (e) {}
    try { fxNudge(g); } catch (e) {}
    try { fxReacts(body, g); } catch (e) {}
    try { fxMood(body, g); } catch (e) {}
    try { fxClips(body, g, sum); } catch (e) {}
    try { fsDraw(body, g, sum); } catch (e) {}  // small lines for stoppages (159-feed-stops.js)
    try { shtCards(body, g, sum); } catch (e) {}  // See the shot on basketball's threes and big baskets (156-see-the-shot.js)
    try { stpCards(body, g, sum); } catch (e) {}  // See the play on touchdowns (156-see-the-play.js)
  }
