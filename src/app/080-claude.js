  // ---------- Claude on demand: one tap starts a summary in the background (Cloudflare → Claude → Supabase) ----------
  var CL_ASK = {};   // just-tapped requests, until the saved "writing" marker shows up
  // links from outside data (Claude's headlines, newsletter feeds) open only as http(s) pages
  function safeUrl(u) { u = String(u || ""); return /^https?:\/\//i.test(u) ? u : "#"; }
  function slatePass() { try { return localStorage.getItem("slate-pass") || ""; } catch (e) { return ""; } }
  var CL_SEEN = {};
  function clWriting(doc, k) {
    var w = doc && doc.writing, mine = CL_ASK[k];
    // the server marks the item while it writes and clears the mark when the summary is saved:
    // once the mark has come and gone (or the saved summary is newer than the tap), it's done
    if (w && !w.error && mine) CL_SEEN[k] = true;
    if (mine && !w) {
      var saved = Date.parse((doc && (doc.at || doc.updatedAt || (doc.recap || {}).at)) || 0) || 0;
      if (CL_SEEN[k] || saved > mine - 5000) { delete CL_ASK[k]; delete CL_SEEN[k]; mine = 0; }
    }
    if (w && w.error && !(mine && mine > Date.parse(w.at || 0))) return { error: w.error };
    var at = Math.max(w && !w.error ? Date.parse(w.at) || 0 : 0, mine || 0);
    return at && Date.now() - at < 6 * 60000 ? { busy: true } : null;
  }
  // ESPN's "last five games" for one team, this season only, oldest first (3.91.3). Early in a season ESPN fills the list
  // with last season's final games (Central Michigan's March loss at Ball State on a 4-0 team), and Claude read them as
  // recent results. Anything before the off-season gap (60+ days between games), or 60+ days old, is dropped.
  function l5Season(evs, now) {
    var t = Date.parse(now) || Date.now(), out = (evs || []).slice().sort(function (x, y) { return (Date.parse(x.gameDate) || 0) - (Date.parse(y.gameDate) || 0); });
    for (var i = out.length - 1; i > 0; i--) if ((Date.parse(out[i].gameDate) || 0) - (Date.parse(out[i - 1].gameDate) || 0) > 60 * 864e5) { out = out.slice(i); break; }
    return out.filter(function (e) { var d = Date.parse(e.gameDate); return !d || t - d < 60 * 864e5; });
  }
  // the night's big individual games straight from ESPN's box score (3.100.6, DJ: Illinois-Duke's recap buried Stojakovic's 46).
  // 30+ points or a triple-double, a hat trick, 350 passing yards, 150 rushing or receiving yards, two homers, 10 strikeouts...
  function recapStandouts(sum) {
    var out = [];
    (((sum || {}).boxscore || {}).players || []).forEach(function (tp) {
      var ab = (tp.team || {}).abbreviation || "";
      (tp.statistics || []).forEach(function (grp) {
        var lb = (grp.labels || []).map(function (x) { return String(x).toUpperCase(); }), gk = String(grp.name || grp.type || "").toLowerCase();
        (grp.athletes || []).forEach(function (a) {
          var st = a.stats || [], v = function (l) { var i = lb.indexOf(l); return i < 0 ? 0 : parseFloat(String(st[i] || "").split("-")[0]) || 0; }, raw = function (l) { var i = lb.indexOf(l); return i < 0 ? "" : String(st[i] || ""); };
          var nm = ((a.athlete || {}).displayName || ""), why = [];
          if (!nm) return;
          if (lb.indexOf("PTS") >= 0 && lb.indexOf("REB") >= 0) {
            var tens = ["PTS", "REB", "AST", "STL", "BLK"].filter(function (l) { return v(l) >= 10; }).length;
            if (tens >= 3) why.push("triple-double"); if (v("PTS") >= 30) why.push(v("PTS") + " points"); if (v("REB") >= 18) why.push(v("REB") + " rebounds"); if (v("AST") >= 13) why.push(v("AST") + " assists");
            if (why.length) why.push(raw("PTS") + " PTS, " + raw("REB") + " REB, " + raw("AST") + " AST, " + raw("FG") + " FG");
          } else if (lb.indexOf("G") >= 0 && lb.indexOf("A") >= 0 && lb.indexOf("SOG") >= 0 || gk === "forwards" || gk === "defenses") {
            if (v("G") >= 3) why.push("hat trick"); else if (v("G") + v("A") >= 4) why.push(v("G") + " goals, " + v("A") + " assists");
          } else if (/passing/.test(gk)) { if (v("YDS") >= 350 || v("TD") >= 4) why.push(raw("C/ATT") + ", " + v("YDS") + " passing yards, " + v("TD") + " TD"); }
          else if (/rushing/.test(gk)) { if (v("YDS") >= 150 || v("TD") >= 3) why.push(v("CAR") + " carries, " + v("YDS") + " rushing yards, " + v("TD") + " TD"); }
          else if (/receiving/.test(gk)) { if (v("YDS") >= 150 || v("TD") >= 3) why.push(v("REC") + " catches, " + v("YDS") + " receiving yards, " + v("TD") + " TD"); }
          else if (/batting/.test(gk)) { if (v("HR") >= 2 || v("H") >= 4 || v("RBI") >= 5) why.push(v("H") + " hits, " + v("HR") + " HR, " + v("RBI") + " RBI"); }
          else if (/pitching/.test(gk)) { if (v("K") >= 10 || v("IP") >= 9) why.push(raw("IP") + " IP, " + v("K") + " K, " + v("ER") + " ER"); }
          var ln = nm + " (" + ab + "): " + why.join("; "); if (why.length && out.indexOf(ln) < 0) out.push(ln);   // NHL lists skaters twice (forwards and skaters)
        });
      });
    });
    return out.slice(0, 4);
  }
  // 3.113.2 (DJ: accuracy review): a game's date as US fans say it, in Eastern time. ESPN's times are UTC, so every night game
  // read as the next day ("Orlando beat Boston on Nov 17" for a Nov 16 game) in Claude's previews and recaps
  function clDay(iso, wk) {
    var d = new Date(iso); if (!iso || isNaN(d)) return "";
    try { return d.toLocaleDateString("en-US", wk ? { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric" } : { timeZone: "America/New_York", month: "short", day: "numeric" }); }
    catch (e) { d = new Date(d.getTime() - 5 * 36e5); return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()] + " " + d.getUTCDate(); }
  }
  function trimEspn(sum, g, kind) {
    var f = {}, hd = sum.header || {}, cp = (hd.competitions || [])[0] || {};
    try {
      var gi = sum.gameInfo || {}; if (gi.venue) f.venue = (gi.venue.fullName || "") + ((gi.venue.address || {}).city ? ", " + gi.venue.address.city : "");
      f.teams = (cp.competitors || []).map(function (c) { return { side: c.homeAway, name: (c.team || {}).displayName, abbr: (c.team || {}).abbreviation, record: ((c.record || [])[0] || {}).summary, score: c.score, winner: c.winner }; });
      f.status = ((cp.status || {}).type || {}).detail;
      f.injuries = (sum.injuries || []).map(function (t) { return { team: (t.team || {}).abbreviation, out: (t.injuries || []).slice(0, 14).map(function (i) { return ((i.athlete || {}).displayName || "") + " (" + (i.status || "") + ")"; }) }; });
      f.leaders = (sum.leaders || []).map(function (t) { return { team: (t.team || {}).abbreviation, cats: (t.leaders || []).slice(0, 4).map(function (c) { var l = (c.leaders || [])[0] || {}; return (c.displayName || c.name) + ": " + ((l.athlete || {}).displayName || "") + " " + (l.displayValue || ""); }) }; });
      // 3.299.1: ESPN's summary lists only five injuries a team (bxFullInj adds the rest on phones), so a season leader on injured reserve (Barkley) can be missing from it, but
      // his own status says so: he goes on the injury list, and off the leaders Claude writes about
      (sum.leaders || []).forEach(function (t, i) { var ab = (t.team || {}).abbreviation; (t.leaders || []).slice(0, 4).forEach(function (c) {
        var a = ((c.leaders || [])[0] || {}).athlete || {}, st = a.status && a.status.name || a.status || "", n = a.displayName;
        if (!n || !/^out|reserve|suspen|\bIL\b|injured list/i.test(st)) return;
        var L = f.injuries.filter(function (x) { return x.team === ab; })[0]; if (!L) f.injuries.push(L = { team: ab, out: [] });
        if (!L.out.some(function (x) { return x.indexOf(n + " (") === 0; })) L.out.push(n + " (" + st + ")");
        f.leaders[i].cats = f.leaders[i].cats.filter(function (x) { return x.indexOf(": " + n + " ") < 0; }); }); });
      // 3.300.1: ESPN ids and positions, so the server can look up how much each injured player plays (worker/injuries.js)
      if (kind === "preview") { f.inj = { year: (hd.season || {}).year, ids: {} };
        var jid = function (a) { if (a && a.id) f.inj.ids[a.displayName] = [String(a.id), (a.position || {}).abbreviation || ""]; };
        (sum.injuries || []).forEach(function (t) { (t.injuries || []).slice(0, 14).forEach(function (i) { jid(i.athlete); }); });
        (sum.leaders || []).forEach(function (t) { (t.leaders || []).forEach(function (c) { jid(((c.leaders || [])[0] || {}).athlete); }); }); }
      // this season's results only, newest first, each with its date, so "last game" is the right one (3.91.3)
      var gd = (cp.date || (g && g.start) || "");
      f.last5 = (sum.lastFiveGames || []).map(function (t) { return { team: (t.team || {}).abbreviation, newestFirst: l5Season(t.events, gd).reverse().map(function (e) { var d = clDay(e.gameDate); return (d ? d + ": " : "") + (e.gameResult || "") + " " + (e.atVs || "") + " " + ((e.opponent || {}).displayName ? e.opponent.displayName + " (" + (e.opponent.abbreviation || "") + ")" : ((e.opponent || {}).abbreviation || "")) + " " + (e.score || ""); }) }; });   // 3.113.3: the opponent's full name, so the server's fact check can tell "lost to Iowa" from "lost to Georgetown"
      var soc = g && BX_SPORT[g.league] === "soccer", ss0 = (sum.seasonseries || [])[0];
      // 3.309.0: soccer's "2-2-1" said neither whose wins nor when, so the meetings go themselves; and pass counts aren't a story
      if (soc) {
        f.leaders.forEach(function (t) { t.cats = t.cats.filter(function (x) { return !/^Accurate Passes/i.test(x); }); });
        f.meetings = ((ss0 && ss0.events) || []).filter(function (e) { return (e.statusType || {}).completed; }).slice(0, 5).map(function (e) {
          var c = e.competitors || [], h = c.filter(function (x) { return x.homeAway === "home"; })[0] || {}, a = c.filter(function (x) { return x.homeAway === "away"; })[0] || {};
          return clDay(e.date) + ", " + String(e.date).slice(0, 4) + ": " + (h.team || {}).displayName + " " + h.score + "-" + a.score + " " + (a.team || {}).displayName + " (" + (e.competitionName || "") + ")"; });
        // 3.309.1: the team sheets once they're out
        var lu = (sum.rosters || []).map(function (t) { var r = t.roster || [], n = function (p) { return (p.athlete || {}).displayName || ""; }; return { team: (t.team || {}).abbreviation, shape: t.formation || "", starts: r.filter(function (p) { return p.starter; }).map(n), bench: r.filter(function (p) { return !p.starter; }).map(n) }; }).filter(function (t) { return t.starts.length > 10; });
        if (kind === "preview" && lu.length) f.lineups = lu;
      } else if (ss0) f.series = sum.seasonseries[0].summary || sum.seasonseries[0].description;
      if (kind === "recap") {
        f.lines = (cp.competitors || []).map(function (c) { return { team: (c.team || {}).abbreviation, by: (c.linescores || []).map(function (l) { return l.displayValue || l.value; }) }; });
        f.teamStats = ((sum.boxscore || {}).teams || []).map(function (t) { return { team: (t.team || {}).abbreviation, stats: (t.statistics || []).slice(0, 14).map(function (x) { return (x.label || x.name) + " " + x.displayValue; }) }; });
        var qr = quickRecap(g); if (qr) f.quick = qr.text;
        f.standouts = recapStandouts(sum);   // 3.100.6: a 46-point night has to lead the recap, not sit in its third sentence
        // 4.12.4 (DJ: "box office should always be honored when listed a teams 'best' player"): Box Office's order, for the recap's words
        var bo = boRows(g, sum), boL = {}; bo.forEach(function (x) { var l = boL[x.team] = boL[x.team] || []; if (l.length < 3) l.push(x.name + ": " + x.line); }); if (bo.length) f.best = { game: bo[0].name + " (" + bo[0].team + ")", teams: boL };
        if ((sum.article || {}).headline) f.espnArticle = sum.article.headline + ". " + String(sum.article.description || "").slice(0, 300);
      }
    } catch (e) {}
    return f;
  }
  function clGame(g) { var o = {}; ["league", "away", "home", "awayShort", "homeShort", "awayAbbr", "homeAbbr", "awayRank", "homeRank", "awayRecord", "homeRecord", "awayStanding", "homeStanding", "awayConf", "homeConf", "tv", "start", "note", "neutral", "comp", "stage", "post"].forEach(function (k) { if (g[k] != null && g[k] !== "") o[k] = g[k]; }); ["away", "home"].forEach(function (sd) { var pl = o[sd + "Standing"] && plcOfficial(g, sd); if (pl) o[sd + "Standing"] = pl; }); o.leagueName = info(g).name; if (g.start) o.day = clDay(g.start, true) + " (US Eastern date)"; return o; }
  function claudeAsk(kind, g, team) {
    var pass = slatePass(); if (!pass) { toast("Enter your passcode first (bottom of the page)"); return; }
    var k = kind === "team" ? "t:" + team.key : "g:" + state.date + ":" + g.id; CL_ASK[k] = Date.now(); keepScroll(render);
    var factsP = kind === "team" ? Promise.resolve(team.facts)
      : (bxBase(g.league) ? bxFindEvent(g).then(function (ev) { return ev ? rkFetch(bxSummaryUrl(g.league, ev)) : null; }).then(function (sum) { return sum ? trimEspn(sum, g, kind) : {}; }, function () { return {}; }) : Promise.resolve({}));
    factsP.then(function (facts) {
      var body = { pass: pass, kind: kind, facts: facts };
      if (kind === "team") body.key = team.key; else { body.date = state.date; body.id = g.id; body.game = clGame(g); }
      return fetch("/api/summary", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { return [r.status, j]; }, function () { return [r.status, {}]; }); });
    }).then(function (res) {
      if (res[0] >= 300) { delete CL_ASK[k]; keepScroll(render); toast((res[1] && res[1].error) || "Slate couldn't start writing. Try again."); return; }
      // someone (you or another account) had it written moments ago: that one is shared, so it's already here
      if (res[1] && res[1].done) { delete CL_ASK[k]; state.clConfirm = null; keepScroll(render); toast("Slate wrote this a moment ago, so here it is"); }
    }, function () { delete CL_ASK[k]; keepScroll(render); toast("Couldn't reach Slate's server. Try again."); });
  }
  // 3.122.0 (DJ: "Everything in the app generated by Claude via buttons should show when it was last generated"): one
  // stamp for every Claude write-up: "Generated by Claude today at 7:04 PM" (yesterday, a weekday within the week, else the date)
  function clWhen(at) {
    var ms = typeof at === "number" ? at : Date.parse(at || ""); if (!ms) return "";
    var t = new Date(ms), dd = Math.round((new Date(new Date().toDateString()) - new Date(t.toDateString())) / 864e5);
    var day = dd <= 0 ? "today" : dd === 1 ? "yesterday" : dd < 7 ? t.toLocaleDateString("en-US", { weekday: "long" }) : t.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return day + " at " + timeText(t.toISOString());
  }
  function clStamp(at, cls) { var w = clWhen(at); return w ? el("p", "pv-at cl-at" + (cls ? " " + cls : ""), "Generated by Slate " + w) : null; }
  // when a game's write-up was made: the recap's own time, or the preview's (newsAt; a recap later moves updatedAt)
  function pvAt(pv, rc) { return rc ? (rc.at || (pv || {}).updatedAt) : ((pv || {}).newsAt || (pv || {}).updatedAt); }
  // a plain-words reason when a summary didn't finish (the raw error stays in the database)
  function clErr(e) { e = String(e || ""); return /credit balance/i.test(e) ? "Slate can't write right now: the API credits ran out. Add credits in the Anthropic Console, then try again." : /limit of/i.test(e) ? e : "Last try didn't finish. Tap to try again."; }
  // the one control: Write … / Claude is writing… / Regenerate (asks first)
  function claudeCtl(kind, doc, has, ask, label, at, reLabel) {
    var k = kind, box = el("div", "cl-ctl"), w = clWriting(doc, ask.k);
    if (w && w.busy) { var sp = el("span", "cl-busy"); sp.appendChild(el("i", "cl-dot")); sp.appendChild(el("span", null, "Slate is writing this… usually under a minute")); box.appendChild(sp); return box; }
    if (w && w.error) box.appendChild(el("p", "pv-none cl-err", clErr(w.error)));
    if (!has) { box.appendChild(clGoBtn(label, ask.go)); return box; }
    // already written: the stamp line with Regenerate (pass `at`), or Regenerate alone where there is no stamp to sit beside
    if (!(w && w.error)) box.classList.add("cl-ctl-re");
    box.appendChild(clFoot(at, clReNode(ask, reLabel))); return box;
  }
  // ---- ONE Generate button and ONE Regenerate button for the whole app (3.190.0, DJ: "the exact same design and
  // consistently placed"). Generate: the block with the sparkle, where the write-up will go. Regenerate: the small
  // capsule at the right end of the "Generated by Claude <time>" line. Looks: styles/112-button-kit.css. Notes: docs/pages/buttons.md.
  function clGoBtn(label, go, off) {
    var b = el("button", "cl-go"); b.type = "button"; b.appendChild(icon("sparkle")); b.appendChild(el("span", "cl-l", label)); b.appendChild(el("span", "cl-t", "about a minute"));
    if (off) b.disabled = true;
    b.addEventListener("click", function (e) { e.stopPropagation(); go(); }); return b;
  }
  function clReBtn(go, aria, off, lbl) {
    var b = el("button", "cl-re"); b.type = "button"; b.appendChild(icon("sparkle")); b.appendChild(el("span", null, lbl || "Regenerate"));
    if (aria) b.setAttribute("aria-label", aria); if (off) b.disabled = true;
    b.addEventListener("click", function (e) { e.stopPropagation(); go(); }); return b;
  }
  // Regenerate that asks first (the write-ups everyone shares): the button, or "Rewrite this? Yes / No" in its place
  // 3.240.0 (DJ, Dec 12: one tap updates it for everyone, then a wait before anyone can generate again): the wait is
  // shown on the button. CL_WAIT mirrors SHARE_MIN in worker/index.js (minutes), and CL_PV_V / CL_RC_V mirror PREVIEW_V /
  // RECAP_V there: a write-up from older instructions can be rewritten right away, so it shows no wait.
  var CL_WAIT = { preview: 360, team: 720, recap: 720 }, CL_PV_V = 6, CL_PV_S = 8, CL_RC_V = 4;   // CL_PV_S: soccer's own preview instructions (3.309.0)
  function clLeft(ask) {
    if (!ask || !ask.wait || !CL_WAIT[ask.wait.kind]) return 0;
    var w = ask.wait, ms = Date.parse(w.at || "");
    if (!ms || (w.kind === "preview" && (w.v || 1) !== (w.soc ? CL_PV_S : CL_PV_V)) || (w.kind === "recap" && w.v !== CL_RC_V)) return 0;
    var left = ms + CL_WAIT[w.kind] * 60000 - Date.now(); return left > 0 ? left : 0;
  }
  function clLeftText(ms) { var m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return h ? h + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min"; }
  // the waiting button: dimmed, says how long; a tap says why (it never starts Claude)
  function clWaitBtn(ask, ms) {
    var b = el("button", "cl-re cl-wait"); b.type = "button"; b.appendChild(icon("sparkle")); b.appendChild(el("span", null, "Rewrite in " + clLeftText(ms)));
    b.setAttribute("aria-label", "Can be rewritten in " + clLeftText(ms));
    b.addEventListener("click", function (e) {
      e.stopPropagation(); var left = clLeft(ask);
      if (!left) { state.clConfirm = ask.k; keepScroll(render); return; }
      var t = new Date(Date.now() + left);
      toast("This was written for everyone. Anyone can ask Slate for a new one at " + timeText(t.toISOString()) + ".");
    }); return b;
  }
  function clReNode(ask, lbl) {
    var left = clLeft(ask); if (left && state.clConfirm !== ask.k) return clWaitBtn(ask, left);
    if (state.clConfirm !== ask.k) return clReBtn(function () { state.clConfirm = ask.k; keepScroll(render); }, null, false, lbl);
    var cf = el("div", "cl-confirm"); cf.appendChild(el("span", null, "Rewrite this?"));
    var y = el("button", "cl-yes", "Yes"); y.type = "button"; y.addEventListener("click", function (e) { e.stopPropagation(); state.clConfirm = null; ask.go(); });
    var n = el("button", "cl-no", "No"); n.type = "button"; n.addEventListener("click", function (e) { e.stopPropagation(); state.clConfirm = null; keepScroll(render); });
    cf.appendChild(y); cf.appendChild(n); return cf;
  }
  // the line under a write-up: the stamp on the left, Regenerate (if given) on the right
  function clFoot(at, re, cls) {
    var f = el("div", "cl-foot" + (cls ? " " + cls : "")), s = at ? clStamp(at) : null;
    if (s && re) s.textContent += " for everyone";  // 3.240.0: a shared write-up says so
    if (s) f.appendChild(s); if (re) { f.appendChild(re); if (s) f.classList.add("cl-foot-re"); }
    return s || re ? f : null;
  }
  // the same line for a write-up with the usual ask: no button while Claude is writing or after a failed try (claudeCtl shows those)
  function clFootFor(at, doc, ask, cls) { var w = ask && clWriting(doc, ask.k); return clFoot(at, ask && !(w && (w.busy || w.error)) ? clReNode(ask) : null, cls); }
  // add claudeCtl's box unless it is only Regenerate and the stamp line in `scope` already carries one
  function clAdd(parent, ctl, scope) { if (!ctl || (ctl.classList.contains("cl-ctl-re") && (scope || parent).querySelector(".cl-foot-re"))) return; parent.appendChild(ctl); }
  function gameAsk(g) {
    if (g.custom || isPastDay() && status(g).kind !== "over") return null;
    var pv = (state.previews || {})[g.id], over = status(g).kind === "over", kind = over ? "recap" : "preview";
    var wait = !pv ? null : over ? (pv.recap ? { kind: "recap", at: pv.recap.at, v: pv.recap.v } : null) : { kind: "preview", at: pv.newsAt, v: pv.pv, soc: BX_SPORT[g.league] === "soccer" };
    return { pv: pv, over: over, kind: kind, has: over ? !!(pv && pv.recap && pv.recap.text) : !!(pv && pv.summary), ask: { k: "g:" + state.date + ":" + g.id, wait: wait, go: function () { claudeAsk(kind, g); } } };
  }
  // stamp: true on the matchup page, where this one slot under the betting line is Generate, then "Claude is writing",
  // then the stamp with Regenerate (the write-up itself is inside sections that may be shut)
  function gameClaudeCtl(g, stamp, named) {
    var a = gameAsk(g); if (!a) return null;
    var rc = stamp && a.over && a.pv ? recapOf(a.pv) : null, at = !stamp || !a.has ? null : a.over ? (rc && !rc.quick ? pvAt(a.pv, rc) : null) : pvAt(a.pv);
    // named (the matchup page, 3.231.0): Regenerate says what it rewrites
    return claudeCtl(a.kind, a.pv, a.has, a.ask, a.over ? "Generate recap" : "Generate preview", at, named ? (a.over ? "Rewrite recap" : "Rewrite preview") : null);
  }
  // a game's stamp line. isRecap says which write-up the stamp is under: Regenerate only goes on the one a tap would rewrite
  // (the recap after the final, the preview before). inPage: the matchup page, where that stamp is already at the top.
  function gameStamp(g, at, isRecap, inPage) {
    var a = gameAsk(g), mine = a && a.has && a.over === !!isRecap;
    if (inPage) return mine ? null : clFoot(at);
    return mine ? clFootFor(at, a.pv, a.ask) : clFoot(at);
  }
  // ---- Players to watch: every player shows a real season stat line from ESPN (3.66.6) ----
  // Claude picks the players and says why; the numbers come from ESPN's season stats for the team, chosen by what
  // Claude says to watch (3P% for a shooter, rebounds for a big). Never a role like "Boston guard" in place of numbers.
  var PW = { team: {}, busy: {}, line: {}, lead: {}, redraw: 0 };
  // 3.113.9 (DJ: Jokic "Leads Denver in both categories" with three stats listed): the categories (basketball: points, rebounds,
  // assists) a player leads their team in, by season average, among players with at least half the team's most games
  var PW_CATS = { bball: [["avgPoints", "points", "top scorer"], ["avgRebounds", "rebounds", "top rebounder"], ["avgAssists", "assists", "top passer"]] };
  function pwLeads(lg, team, p) {
    var cats = PW_CATS[BX_SPORT[lg]]; if (!cats) return null;
    var all = Object.keys(team).map(function (k) { return team[k]; }), gp = function (x) { return pwNum(x.s.gamesPlayed); }, most = Math.max.apply(null, all.map(gp).concat([0]));
    var pool = all.filter(function (x) { return !most || gp(x) >= most / 2; });
    return cats.filter(function (c) { var v = pwNum(p.s[c[0]]); return v > 0 && pool.every(function (x) { return x === p || pwNum(x.s[c[0]]) <= v; }); });
  }
  // a note that claims a team lead ("top scorer", "leads Denver in both categories") is rewritten from the numbers: exactly what the
  // player leads, or nothing when they lead nothing. Other notes stay as Claude wrote them
  var PW_LEADY = /\b(lead(s|ing)?|top|best|most|both|all three|those categories|No\. ?1)\b/i;
  function pwNote(g, w) {
    var note = String(w.note || ""), L = PW.lead[g.id + "|" + pwKey(w.name)];
    if (!note || !PW_LEADY.test(note) || !L || !L.leads) return note;
    var side = ["away", "home"].filter(function (sd) { return String(abbr(g, sd) || "").toUpperCase() === L.ab; })[0], tn = side ? short(g, side) : "";
    var c = L.leads; if (!c.length) return "";
    if (c.length === 1) return (tn ? tn.replace(/s$/, "s'").replace(/([^s'])$/, "$1's") + " " : "The team's ") + c[0][2];
    var cs = c.map(function (x) { return x[1]; }), list = cs.length === 2 ? cs.join(" and ") : cs.slice(0, -1).join(", ") + " and " + cs[cs.length - 1];
    // Nov 20, 2026 (DJ: "Leads the Dayton"): a school or a club is one place ("Leads Dayton"); pro nicknames take "the" ("Leads the Nuggets")
    var one = (LEAGUES[g.league] || {}).college || BX_SPORT[g.league] === "soccer" || /^ncaa/.test(g.league);
    return "Leads " + (tn ? (one ? "" : "the ") + tn : "the team") + " in " + list;
  }
  function pwKey(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, "").replace(/[^a-z]/g, ""); }
  function pwNum(v) { var n = parseFloat(String(v == null ? "" : v).replace(/,/g, "")); return isNaN(n) ? 0 : n; }
  // the game's two ESPN team ids by abbreviation, from its box or that day's scoreboard
  function pwTeams(g) {
    var out = {}, b = boxFor(g);
    if (b) b.teams.forEach(function (t) { if (t.id) out[String(t.abbr || "").toUpperCase()] = t.id; });
    if (Object.keys(out).length === 2) return Promise.resolve(out);
    return bxFindEvent(g).then(function (ev) {
      if (!ev) return out;
      Object.keys(bx.sb).forEach(function (k) { ((bx.sb[k] || {}).events || []).forEach(function (e) { if (String(e.id) !== String(ev)) return; (((e.competitions || [])[0] || {}).competitors || []).forEach(function (c) { var t = c.team || {}; if (t.id) out[String(t.abbreviation || "").toUpperCase()] = String(t.id); }); }); });
      return out;
    });
  }
  // one team's season stats → {name key: {groups, stats}}; cached for the session
  function pwSeason(lg, id) {
    var k = lg + "|" + id;
    return PW.team[k] || (PW.team[k] = seasonFetch(lg, id).then(function (S) {
      var by = {};
      ((S && S.results) || []).forEach(function (r) {
        (r.leaders || []).forEach(function (L) {
          var a = L.athlete || {}, nk = pwKey(a.displayName || a.shortName); if (!nk) return;
          var p = by[nk] || (by[nk] = { grp: {}, s: {}, last: pwKey(a.lastName || String(a.displayName || "").split(" ").slice(-1)[0]) });
          p.grp[r.name] = 1;
          (L.statistics || []).forEach(function (c) { (c.stats || []).forEach(function (x) { if (!(x.name in p.s)) p.s[x.name] = x.displayValue; p.s[(c.name || "") + "." + x.name] = x.displayValue; }); });
        });
      });
      return by;
    }, function () { return {}; }));
  }
  // the stat line: the numbers that match what the player is being watched for, at most three
  function pwLine(lg, p, hint) {
    var s = p.s, v = function (n) { return pwNum(s[n]); }, d = function (n) { return String(s[n]); }, has = function (n) { return s[n] != null && s[n] !== ""; };
    var sp = BX_SPORT[lg], h = String(hint || "").toLowerCase(), out = [], add = function (t) { if (t && out.indexOf(t) < 0 && out.length < 3) out.push(t); };
    if (sp === "bball") {
      var want = { three: /\bthree|\b3p|3-point|\b3pt|\bfrom 3\b|\bdeep\b|shoot|sniper|\btriples\b|\barc\b/.test(h), reb: /\breb|glass|board|\bpaint\b/.test(h), ast: /\bast\b|assist|playmak|creat|facilitat|distribut|\bpass/.test(h), blk: /block|\brim\b|protect/.test(h), stl: /steal|takeaway/.test(h), fg: /fg%|efficien|field goal/.test(h) };
      if (has("avgPoints")) add(d("avgPoints") + " pts");
      if (want.three && has("threePointFieldGoalPct")) add(d("threePointFieldGoalPct") + "% 3P");
      if (want.reb && has("avgRebounds")) add(d("avgRebounds") + " reb");
      if (want.ast && has("avgAssists")) add(d("avgAssists") + " ast");
      if (want.blk && has("avgBlocks")) add(d("avgBlocks") + " blk");
      if (want.stl && has("avgSteals")) add(d("avgSteals") + " stl");
      if (want.fg && has("fieldGoalPct")) add(d("fieldGoalPct") + "% FG");
      if (out.length < 2) {
        var big = [["avgRebounds", " reb"], ["avgAssists", " ast"]].filter(function (x) { return v(x[0]) >= 5; }).sort(function (a, b) { return v(b[0]) - v(a[0]); });
        big.forEach(function (x) { add(d(x[0]) + x[1]); });
        if (out.length < 2 && v("avgThreePointFieldGoalsAttempted") >= 4 && has("threePointFieldGoalPct")) add(d("threePointFieldGoalPct") + "% 3P");
        if (out.length < 2 && v("avgBlocks") >= 1.5) add(d("avgBlocks") + " blk");
      }
    } else if (sp === "hockey") {
      if (p.grp.goalkeeping) { if (has("savePct")) add(d("savePct") + " SV%"); if (has("avgGoalsAgainst")) add(d("avgGoalsAgainst") + " GAA"); if (has("wins")) add(d("wins") + " W"); }
      else { add(d("goals") + " G"); add(d("assists") + " A"); if (/power play|pp/.test(h) && has("powerPlayGoals")) add(d("powerPlayGoals") + " PPG"); else if (has("points")) add(d("points") + " PTS"); }
    } else if (sp === "football") {
      var pass = v("netPassingYards") || v("passingYards"), rush = v("rushingYards"), rec = v("receivingYards");
      if (p.grp.passing && pass >= Math.max(rush, rec)) { add(d(has("netPassingYards") ? "netPassingYards" : "passingYards") + " pass yds"); add(d("passingTouchdowns") + " TD"); if (has("passing.interceptions")) add(d("passing.interceptions") + " INT"); }
      else if (rush && rush >= rec) { add(d("rushingYards") + " rush yds"); if (has("yardsPerRushAttempt")) add(d("yardsPerRushAttempt") + " a carry"); add(d("rushingTouchdowns") + " TD"); }
      else if (rec) { add(d("receptions") + " rec"); add(d("receivingYards") + " yds"); add(d("receivingTouchdowns") + " TD"); }
      else if (p.grp.defensive) { if (v("sacks")) add(d("sacks") + " sacks"); add(d("totalTackles") + " tackles"); if (v("defensiveInterceptions.interceptions")) add(d("defensiveInterceptions.interceptions") + " INT"); }
      else if (p.grp.kicking && has("fieldGoalsMade")) { add(d("fieldGoalsMade") + "/" + d("fieldGoalAttempts") + " FG"); }
    } else if (sp === "baseball") {
      if (p.grp.pitching && !(p.grp.batting && v("atBats") > 50)) { if (has("ERA")) add(d("ERA") + " ERA"); if (has("wins")) add(d("wins") + "-" + d("losses")); if (has("strikeouts")) add(d("strikeouts") + " K"); }
      else { if (has("avg")) add(d("avg")); if (has("homeRuns")) add(d("homeRuns") + " HR"); if (has("RBIs")) add(d("RBIs") + " RBI"); }
    } else if (sp === "soccer") {
      if (p.grp.keepers) { if (has("saves")) add(d("saves") + " saves"); if (has("goalsConceded")) add(d("goalsConceded") + " conceded"); }
      else [["totalGoals", "goal"], ["goalAssists", "assist"]].forEach(function (x) { if (v(x[0])) add(d(x[0]) + " " + x[1] + (v(x[0]) === 1 ? "" : "s")); });
      if (has("appearances")) add(d("appearances") + (v("appearances") === 1 ? " game" : " games"));
    }
    return out.filter(function (t) { return !/^(undefined|null)\b/.test(t); }).join(", ");
  }
  // fill in each watch player's line once ESPN's season stats are in; redraw once when they arrive
  function pwFill(g, wl) {
    var bk = g.id + "|" + wl.map(function (w) { return pwKey(w.name); }).join(",");
    if (!BX_SPORT[g.league] || !bxBase(g.league) || PW.busy[bk]) return;
    PW.busy[bk] = 1;
    pwTeams(g).then(function (ids) {
      var abs = Object.keys(ids);
      return Promise.all(abs.map(function (ab) { return pwSeason(g.league, ids[ab]); })).then(function (rs) {
        var got = 0;
        wl.forEach(function (w) {
          var nk = pwKey(w.name), want = String(w.team || "").toUpperCase(), hit = null;
          abs.forEach(function (ab, i) { if (hit || (want && abs.indexOf(want) >= 0 && ab !== want)) return; hit = rs[i][nk] || null; });
          if (!hit) abs.forEach(function (ab, i) { if (hit || (want && abs.indexOf(want) >= 0 && ab !== want)) return; var m = Object.keys(rs[i]).filter(function (k) { var x = rs[i][k]; return x.last && nk.slice(-x.last.length) === x.last && k.charAt(0) === nk.charAt(0); }); if (m.length === 1) hit = rs[i][m[0]]; });
          var ln = hit ? pwLine(g.league, hit, (w.line || "") + " " + (w.note || "")) : "";
          PW.line[g.id + "|" + nk] = ln; if (ln) got++;
          // 3.113.9: what this player leads the team in, from the same ESPN season stats the line shows
          if (hit) abs.forEach(function (ab, i) { var ks = Object.keys(rs[i]); if (ks.some(function (k) { return rs[i][k] === hit; })) PW.lead[g.id + "|" + nk] = { ab: ab, leads: pwLeads(g.league, rs[i], hit) }; });
        });
        if (got) { clearTimeout(PW.redraw); PW.redraw = setTimeout(function () { keepScroll(render); }, 50); }
      });
    }).then(null, function () {});
  }
  // one Players to watch / Top performers row; used by the quick look and the matchup page
  function pwRow(g, w, star) {
    var r = el("div", "pw");
    r.appendChild(el("span", "pw-n", w.name)); if (w.team) r.appendChild(el("span", "pw-t", w.team));
    var ln = star ? w.line : PW.line[g.id + "|" + pwKey(w.name)] || (/\d/.test(w.line || "") ? w.line : "");
    if (ln) r.appendChild(el("span", "pw-l", ln));
    var nt = star ? w.note : pwNote(g, w); if (nt) r.appendChild(el("span", "pw-note", nt));
    return r;
  }
  function pwList(g, pv, stars) {
    var wl = stars.length ? stars : Array.isArray(pv.watch) ? pv.watch.filter(function (w) { return w && w.name; }).slice(0, 4) : [];
    if (!stars.length && wl.length && wl.some(function (w) { return PW.line[g.id + "|" + pwKey(w.name)] === undefined; })) pwFill(g, wl);
    return wl;
  }
  function previewBlock(g, inTray) {
    var pv = (state.previews || {})[g.id], box = el("div", "pv");
    if (!pv || !(pv.summary || (pv.recap && pv.recap.text)) || (status(g).kind === "over" && !recapOf(pv))) {

      var ctl = gameClaudeCtl(g); if (ctl) box.appendChild(ctl);
      return box;
    }
    var o = {};  // the quick look adds the line itself (oddsStrip), newest first
    if (o.spread || o.total || (o.ml && (o.ml.away != null || o.ml.home != null))) {
      var od = el("div", "pv-odds");
      if (o.spread) od.appendChild(el("span", null, o.spread));
      if (o.total) od.appendChild(el("span", null, "O/U " + o.total));
      if (o.ml && o.ml.away != null && o.ml.home != null) od.appendChild(el("span", null, mlText(g, o)));
      if (o.provider) od.appendChild(el("i", null, o.provider));
      box.appendChild(od);
    }
    var rc = recapOf(pv), rcOpen = rc && recapShown(g);
    if (rc) {
      if (rcOpen) {
        var rb = el("div", "pv-recap"); rb.appendChild(el("b", "pv-h", rc.quick ? "Box score recap" : "Recap")); rb.appendChild(readNode(rc.text, rc.bullets, "pv-sum", rc.quick));
        if (!rc.quick) { var rs = gameStamp(g, pvAt(pv, rc), true); if (rs) rb.appendChild(rs); }

        box.appendChild(rb);
      } else box.appendChild(recapGate(g));
    } else if (pv.summary) {
      var hr0 = el("div", "gv-hrow pv-hrow"); hr0.appendChild(el("b", "pv-h", "The quick read")); box.appendChild(hr0);
      box.appendChild(readNode(pv.summary, pv.bullets, "pv-sum"));
      var ps = gameStamp(g, pvAt(pv), false); if (ps) box.appendChild(ps);

    }
    var stars = rcOpen && Array.isArray(rc.stars) ? boStars(g) || rc.stars.filter(function (w) { return w && w.name; }).slice(0, 4) : [];
    var wl = pwList(g, pv, stars);
    if (wl.length) {
      var wb = el("div", "pv-watch"); wb.appendChild(el("b", "pv-h", stars.length ? "Top performers" : "Players to watch"));
      wl.forEach(function (w) { wb.appendChild(pwRow(g, w, stars.length > 0)); });
      box.appendChild(wb);
    }
    if (pv.injuries) { var inj = el("p", "pv-inj"); inj.appendChild(el("b", null, "Injuries ")); inj.appendChild(document.createTextNode(pv.injuries)); box.appendChild(inj); }
    var hl = Array.isArray(pv.headlines) ? pv.headlines.filter(function (h) { return h && h.title && /^https:\/\/(www\.)?(nytimes\.com\/athletic|theathletic\.com)/.test(h.url || ""); }).slice(0, 4) : [];
    if (hl.length) {
      var ul = el("ul", "pv-hl");
      hl.forEach(function (h) {
        var li = el("li"), a = el("a", null, h.title); a.href = safeUrl(h.url); a.target = "_blank"; a.rel = "noopener";
        a.addEventListener("click", function (e) { e.stopPropagation(); });
        li.appendChild(a); if (h.source) li.appendChild(el("span", null, h.source)); ul.appendChild(li);
      });
      box.appendChild(ul);
    }
    clAdd(box, gameClaudeCtl(g));
    return box;
  }
  function gvCard(title, cls) { var c = el("section", "gv-card" + (cls ? " " + cls : "")); if (title) c.appendChild(el("h3", "gv-h", title)); return c; }
  function formDots(str) {
    var w = el("span", "form");
    String(str || "").split("").slice(-5).forEach(function (ch) { w.appendChild(el("i", ch === "W" ? "fw" : ch === "L" ? "fl" : "fd", ch)); });
    return w;
  }
