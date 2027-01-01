  // ---------- The Stats page (3.311.0) ----------
  // DJ (Dec 27, 2026): "Need a spot in slate for league wide stats", then picked "Its own Stats page" with a button in the
  // hammer row. One row of league tiles like Standings (your teams' leagues first), a Players / Teams switch, then a card a
  // stat: the top three, your teams' own places in team stats, and the rest behind "Show". The numbers come trimmed from
  // Slate's server (/api/leaders?lg=&p=, worker/lgstats.js), asked for only when shown and kept an hour. A player opens
  // the player page, a team opens the team page. The pick is kept on this phone ("slate-stats").
  var LS = { lg: "", side: "players", open: {}, c: {} };
  var LS_TOP = 3, LS_COLLEGE = 25;
  (function () {
    var st = document.createElement("style"); st.id = "ls-css"; st.textContent = "" +
      "#stats-body .seg { margin-top: 10px; }" +
      ".ls-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 12px; align-items: start; }" +
      ".ls-gt { margin: 18px 0 8px; font-size: 15px; font-weight: 800; color: var(--head); }" +
      ".ls-card { min-width: 0; background: var(--card); border-radius: 8px; padding: 10px 12px 4px; }" +
      ".ls-ch { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 0 0 4px; font-size: 15px; font-weight: 800; color: var(--ink); }" +
      ".ls-ch small { font-size: 12px; font-weight: 700; color: var(--dim); text-align: right; }" +
      ".ls-r:not(#_) { display: grid; grid-template-columns: 26px 42px minmax(0, 1fr) auto; gap: 8px; align-items: center; width: 100%; min-height: 46px; height: auto; margin: 0; padding: 4px 0; border: 0; border-top: 1px solid var(--hair); border-radius: 0; background: none; box-shadow: none; color: var(--ink); font: inherit; text-align: left; }" +
      ".ls-r.on:not(#_) { background: color-mix(in srgb, var(--accent-fill) 16%, transparent); }" +
      ".ls-r .rk { text-align: center; font-size: 13px; font-weight: 800; color: var(--muted); }" +
      ".ls-r .fc { display: grid; justify-items: center; }" +
      ".ls-r .rk-fw { width: 40px; height: 40px; } .ls-r .rk-face > img { width: 56px; }" +  // the picture fills its circle, centered (4.54.1)
      ".ls-r .nm { min-width: 0; display: grid; } .ls-r .nm b { font-size: 15px; font-weight: 800; line-height: 1.2; overflow-wrap: anywhere; } .ls-r .nm small { font-size: 12px; color: var(--muted); }" +
      ".ls-r .vl { font-size: 20px; font-weight: 800; font-stretch: 66%; padding-right: 2px; }" +
      ".ls-more:not(#_) { display: block; width: 100%; min-height: 44px; padding: 0; border: 0; border-top: 1px solid var(--hair); border-radius: 0; background: none; box-shadow: none; color: var(--accent); font: inherit; font-size: 13px; font-weight: 800; text-align: center; }";
    document.head.appendChild(st);
    try { var o = JSON.parse(localStorage.getItem("slate-stats") || "{}"); if (o.lg) LS.lg = String(o.lg); if (o.side === "teams") LS.side = "teams"; } catch (e) {}
  })();
  function lsSave() { try { localStorage.setItem("slate-stats", JSON.stringify({ lg: LS.lg, side: LS.side })); } catch (e) {} }
  function lsRedraw() { if (state.view === "stats") keepScroll(renderStats); }
  function lsLeagues() {
    var ks = stdOrder();
    if (stdLgOk("ucl")) { var at = ks.indexOf("epl"); ks.splice(at === -1 ? ks.length : at + 1, 0, "ucl"); }
    return ks;
  }
  function lsLoad(lg, side) {
    var k = lg + "|" + side, c = LS.c[k];
    if (c && (c.busy || Date.now() - c.at < (c.data ? 3600000 : 60000))) return c;
    c = LS.c[k] = { busy: true, at: Date.now(), data: c ? c.data : null };
    fetch("/api/leaders?lg=" + encodeURIComponent(lg) + "&p=" + side).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (d) {
      c.busy = false; c.at = Date.now(); if (d && Array.isArray(d.groups)) c.data = d; else c.failed = !c.data;
      if (LS.lg === lg && LS.side === side) lsRedraw();
    });
    return c;
  }
  // yours? In college the whole name must match: isFav looks for the text anywhere, so Kansas would light Arkansas State too
  function lsMine(name, lg) {
    if (!(LEAGUES[lg] || {}).college) return isFav(name, lg);
    var n = String(name || "").toLowerCase();
    return !!n && state.teams.some(function (t) { var p = parseTeam(t); return (!p.lg || p.lg === lg) && p.name.toLowerCase() === n; });
  }
  // one row: place, face or logo, name with a small line under it, the number
  function lsRow(rank, pic, name, sub, value, on, label, go) {
    var r = el(go ? "button" : "div", "ls-r" + (on ? " on" : "")); if (go) r.type = "button";
    r.appendChild(el("span", "rk", String(rank)));
    var f = el("span", "fc"); f.appendChild(pic); r.appendChild(f);
    var n = el("span", "nm"); n.appendChild(el("b", null, name)); if (sub) n.appendChild(el("small", null, sub)); r.appendChild(n);
    r.appendChild(el("span", "vl", value));
    r.setAttribute("aria-label", "No. " + rank + ", " + name + (sub ? ", " + sub : "") + ", " + value + " " + label);
    if (go) r.addEventListener("click", go);
    return r;
  }
  // a player's picture; soccer's come from the same place as the lineups' (ESPN has almost none), filled in by plFaces
  function lsFace(x, lg) {
    var f = playerFace({ id: x.id, name: x.n, team: x.t, teamName: x.tn, color: x.c ? "#" + x.c : "" }, lg);
    if (x.c) f.querySelector(".rk-face i").style.color = socInk(x.c);   // white initials on a white club color can't be read
    if (BX_HEAD[lg] === "soccer") plFace(f, x.n, x.tn);
    return f;
  }
  function lsCard(lg, cat, teams) {
    var card = el("div", "ls-card"), h = el("div", "ls-ch"); h.appendChild(el("span", null, cat.label));
    var note = cat.note || (cat.low ? "Fewest first" : ""); if (/^(ERA|WHIP|Goals against average)$|%$/.test(cat.label) && cat.low) note = "Lowest first";
    if (note) h.appendChild(el("small", null, note)); card.appendChild(h);
    var key = lg + "|" + LS.side + "|" + cat.k, open = !!LS.open[key], college = !!(LEAGUES[lg] || {}).college;
    var most = teams && college ? LS_COLLEGE : cat.rows.length, n = open ? most : LS_TOP;
    cat.rows.forEach(function (x, i) {
      if (teams) {
        var t = teams[x[1]]; if (!t) return;
        var on = lsMine(t.n, lg); if (i >= n && !on) return;   // your teams always show, wherever they rank
        card.appendChild(lsRow(x[0], badgeFor(t.a, t.n), t.s || t.n, "", x[2], on, cat.label, lg === "ucl" ? null : function () { openTeam(t.n, lg); }));
      } else {
        if (i >= n) return;
        var go = bxBase(lg) ? function () { openPlayer({ id: x.id, lg: lg, name: x.n }); } : null;
        card.appendChild(lsRow(x.r, lsFace(x, lg), x.n, [x.pos, x.t].filter(Boolean).join(" · "), x.v, lsMine(x.tn, lg) || isFavPlayer(x.id, lg), cat.label, go));
      }
    });
    if (most > LS_TOP) {
      var b = el("button", "ls-more", open ? "Show less" : most < cat.rows.length || !teams ? "Show top " + most : "Show all " + most); b.type = "button";
      b.setAttribute("aria-expanded", open ? "true" : "false"); b.setAttribute("aria-label", b.textContent + ", " + cat.label);
      b.addEventListener("click", function () { if (open) delete LS.open[key]; else LS.open[key] = 1; lsRedraw(); });
      card.appendChild(b);
    }
    return card;
  }
  function renderStats() {
    var body = $("stats-body"); if (!body) return; body.textContent = "";
    var ks = lsLeagues(); if (ks.indexOf(LS.lg) === -1) LS.lg = sdgDefaultLg();
    var strip = el("div", "std-strip"); strip.setAttribute("role", "group"); strip.setAttribute("aria-label", "Leagues");
    ks.forEach(function (k) {
      var L = LEAGUES[k] || { name: "Champions League", tag: "UCL" }, lab = k === "epl" ? "Premier" : k === "ucl" ? "Champions" : L.name.length > 10 ? L.tag : L.name;
      var b = el("button", "std-b"); b.type = "button"; if (LS.lg === k) b.setAttribute("aria-current", "true"); b.setAttribute("aria-label", L.name + " stats");
      var i = el("span", "std-i"), lo = agLogo(k).querySelector("img");
      if (lo) { lo.addEventListener("error", function () { i.appendChild(el("b", null, lab.slice(0, 3))); }); i.appendChild(lo); } else i.appendChild(el("b", null, lab.slice(0, 3)));
      b.appendChild(i); b.appendChild(el("span", null, lab));
      b.addEventListener("click", function () { LS.lg = k; lsSave(); lsRedraw(); });
      strip.appendChild(b);
    });
    body.appendChild(cmpButton()); body.appendChild(strip);
    var lg = LS.lg, c = lsLoad(lg, LS.side), d = c.data;
    body.appendChild(el("h2", "std-h", lg === "ucl" ? "Champions League" : LEAGUES[lg].name));
    if (d) body.appendChild(el("p", "std-sub", d.season));
    var sg = el("div", "seg segw2");
    [["players", "Players"], ["teams", "Teams"]].forEach(function (o) {
      var b = el("button", null, o[1]); b.type = "button"; b.setAttribute("aria-pressed", LS.side === o[0] ? "true" : "false");
      b.addEventListener("click", function () { LS.side = o[0]; lsSave(); lsRedraw(); }); sg.appendChild(b);
    });
    body.appendChild(sg);
    if (!d) { body.appendChild(el("p", "notice", c.failed ? "ESPN has no " + (LS.side === "teams" ? "team" : "player") + " stats for this league right now. Try again in a few minutes." : "Loading stats…")); if (!c.failed) ldSign(body, "stats"); return; }
    d.groups.forEach(function (g) {
      body.appendChild(el("h3", "ls-gt", g.t));
      var grid = el("div", "ls-grid"); g.cats.forEach(function (cat) { grid.appendChild(lsCard(lg, cat, LS.side === "teams" ? d.teams || {} : null)); }); body.appendChild(grid);
    });
    if (LS.side === "players" && BX_HEAD[lg] === "soccer") plFaces(function () { return state.view === "stats" && LS.lg === lg && LS.side === "players" ? $("stats-body") : null; }, "stats");
    body.appendChild(el("p", "sdg-src", LS.side === "teams" ? "Numbers from ESPN, ranked by Slate. Updated every hour. Tap a team for its page." : "From ESPN. Updated every hour. Tap a player for their page."));
  }
  (function () { var b = $("nav-stats"); if (b) b.addEventListener("click", function () { menuGo("stats"); }); })();
