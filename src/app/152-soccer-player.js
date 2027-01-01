  // ---------- Fuller player lines (Jan 1, 2027, the last of DJ's five soccer picks): tap a player in the Live feed for his whole match ----------
  // The feed already narrows to a tapped player's plays (player mode, 153). This adds his numbers under that bar: passes, final-third passes, dribbles,
  // tackles and more, ESPN's own, one small read when he's tapped and again every 20 seconds while the match is live and he's still up. Zeros are left out.
  // With a delay on, ESPN's totals would run ahead of the plays, so the numbers are counted from the full feed up to the newest play shown. Notes: docs/pages/live-feed.md.
  var SCP = {};
  function scpTiles(v) {
    var f = function (n) { return Math.round(Number(v[n]) || 0); }, of = function (a, b) { return f(b) ? f(a) + "/" + f(b) : ""; }, dec = function (n) { var x = Number(v[n]) || 0; return x >= 0.01 ? x.toFixed(2) : ""; }, o = [];
    [[f("saves") || "", "Saves"], [of("accuratePasses", "totalPasses"), "Passes completed"], [of("successfulFinalThirdPasses", "totalFinalThirdPasses"), "Final-third passes"], [of("wonContest", "totalContest"), "Dribbles won"], [of("effectiveTackles", "totalTackles"), "Tackles won"],
      [dec("expectedGoals"), "Expected goals"], [f("shotAssists") || "", "Shots set up"], [of("duelsWon", "duels"), "Duels won"], [f("interceptions") || "", "Interceptions"], [f("effectiveClearance") || "", "Clearances"], [f("touches") || "", "Touches"]].forEach(function (x) { if (x[0]) o.push([String(x[0]), x[1]]); });
    return o.slice(0, 8);
  }
  function scpHeld(C, sum, aid) {
    var at = {}, n = { p: 0, f: 0, t: 0, i: 0, c: 0 }, end = C.ids.length; (sum.commentary || []).forEach(function (c) { if (c.play && c.play.id) at[String(c.play.id)] = 1; }); for (; end > 0 && !at[C.ids[end - 1]]; end--);
    C.ids.slice(0, end).forEach(function (id) { var p = C.by[id], ty = String((p.type || {}).text || "").toLowerCase(); if (String((((p.participants || [])[0] || {}).athlete || {}).id || "") !== aid) return; if (ty === "pass") { n.p++; if (p.fieldPositionX > 66.7) n.f++; } else if (ty === "tackle") n.t++; else if (ty === "interception") n.i++; else if (ty === "clear") n.c++; });
    return [[n.p, "Passes"], [n.f, "From the final third"], [n.t, "Tackles"], [n.i, "Interceptions"], [n.c, "Clearances"]].filter(function (x) { return x[0]; }).map(function (x) { return [String(x[0]), x[1]]; });
  }
  function scpFor(body, g, sum) {
    if (BX_SPORT[g.league] !== "soccer" || !FX.pl || FX.pl.gid !== g.id) return; var bar = body.querySelector(".fx-plbar"), ev = String((sum.header || {}).id || ""); if (!bar || !ev) return;
    var face = bar.querySelector(".sc-face"), full = face ? face.getAttribute("data-full") : "", aid = "", tid = "";
    (sum.rosters || []).forEach(function (r) { (r.roster || []).forEach(function (x) { var a = x.athlete || {}, nm = a.displayName || a.fullName || ""; if (!aid && a.id && (full ? scNorm(nm) === scNorm(full) : fdShort({ name: nm }) === FX.pl.name)) { aid = String(a.id); tid = String((r.team || {}).id || ""); } }); }); if (!aid || !tid) return;
    var box = el("div", "scp"); bar.parentNode.insertBefore(box, bar.nextSibling);
    var put = function (t, src) { box.textContent = ""; if (!t.length) return; var gr = el("div", "scp-g"); t.forEach(function (x) { var d = el("div"); d.appendChild(el("b", null, x[0])); d.appendChild(el("span", null, x[1])); gr.appendChild(d); }); box.appendChild(gr); if (src) box.appendChild(el("p", "scp-n", src)); };
    var st = ((((sum.header || {}).competitions || [])[0] || {}).status || {}).type || {}, live = st.state === "in";
    if (live && fdDelay(g.id) > 0) { var C = SCC[ev]; if (C && C.all) put(scpHeld(C, sum, aid), "Counted up to the newest play shown"); return; }
    var key = ev + " " + aid, S = SCP[key], base = fastBase(g.league, ev); if (S && S.v) put(scpTiles(S.v)); if (!base || S && (S.busy || S.v && !live || Date.now() - S.at < 20000)) return;
    S = SCP[key] = S || {}; S.busy = true;
    fastGet(base + "/competitors/" + tid + "/roster/" + aid + "/statistics/0").then(function (j) { S.busy = false; S.at = Date.now(); if (!j || !j.splits) return; var v = {}; (j.splits.categories || []).forEach(function (c) { (c.stats || []).forEach(function (x) { v[x.name] = x.value; }); }); S.v = v;
      if (state.view === "feed" && FX.pl && FX.pl.gid === g.id) { var b2 = document.querySelector("#feed-body .scp"); if (b2 && b2 === box) put(scpTiles(v)); else if (b2) renderFeed(true); } });
  }
