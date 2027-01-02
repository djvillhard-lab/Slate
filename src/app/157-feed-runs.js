  // ---------- Runs: basketball's version of football's Drives (DJ, Jan 1, 2027: football's Live feed additions, "but for what fits with basketball") ----------
  // The Runs button lists every stretch that swung the game, newest first, under its quarter: 8 or more points in a row, or 10 more than the other
  // team inside 5 minutes while it scores 4 or fewer (the rule Big plays uses). Counted from the plays the feed was drawn from, so a delay holds.
  function hrFind(plays, sideOf, lg) {
    var reg = lg === "ncaam" ? 2 : 4, len = lg === "ncaam" ? 1200 : lg === "nba" ? 720 : 600, S = [], pa = 0, ph = 0, lead = "", o = { runs: [], lc: 0, ties: 0, top: { w: "", n: 0 } };
    plays.forEach(function (p) {
      if (p.awayScore == null || p.homeScore == null) return; var A = Number(p.awayScore), H = Number(p.homeScore), d = A - pa + H - ph, q = Number((p.period || {}).number) || 1, c = String((p.clock || {}).displayValue || ""), s = hpSecs(c);
      if (A < pa || H < ph || !d) return;
      var w = A > pa ? H > ph ? "" : "away" : "home", now = A > H ? "away" : H > A ? "home" : "";
      S.push({ w: w, x: d, t: q <= reg ? q * len - s : reg * len + (q - reg) * 300 - s, q: q, c: c, a0: pa, h0: ph, A: A, H: H, id: hpPid(p), who: String((((p.participants || [])[0] || {}).athlete || {}).id || "") });
      if (now && lead && now !== lead) o.lc++; if (!now) o.ties++; if (now) lead = now; if (Math.abs(A - H) > o.top.n) o.top = { w: now, n: Math.abs(A - H) };
      pa = A; ph = H;
    });
    var all = []; for (var i = 0; i < S.length; i++) {
      var w0 = S[i].w, f = 0, ag = 0, best = null; if (!w0) continue;
      for (var j = i; j < S.length && S[j].w; j++) { if (S[j].w === w0) f += S[j].x; else ag += S[j].x; if (ag > 4) break; if (S[j].w === w0 && (ag ? f - ag >= 10 && S[j].t - S[i].t <= 300 : f >= 8) && (!best || f - ag > best.f - best.ag)) best = { w: w0, f: f, ag: ag, i: i, j: j }; }
      if (best) all.push(best);
    }
    all.sort(function (x, y) { return (y.f - y.ag) - (x.f - x.ag) || (x.j - x.i) - (y.j - y.i) || x.i - y.i; }).forEach(function (r) { if (!o.runs.some(function (z) { return r.i <= z.j && r.j >= z.i; })) o.runs.push(r); });
    o.runs.sort(function (x, y) { return x.i - y.i; }).forEach(function (r) {
      r.a = S[r.i]; r.b = S[r.j]; r.now = r.j === S.length - 1; r.pts = {};
      for (var k = r.i; k <= r.j; k++) if (S[k].w === r.w && S[k].who) r.pts[S[k].who] = (r.pts[S[k].who] || 0) + S[k].x;
      var my = r.w === "away" ? 1 : -1; r.m0 = my * (r.a.a0 - r.a.h0); r.m1 = my * (r.b.A - r.b.H);
    });
    return o;
  }
  // the panel. It shares Drives' open/closed memory and, like Drives, closes the box score when it opens
  function hrHook(list, g, plays, sideOf, ix, live, cardOf) {
    var fb = list.querySelector(".fd-bar"); if (!fb || !plays.length) return;
    var on = fdDrvOpen(), b = el("button", "fd-scf fd-drb" + (on ? " on" : ""), "Runs"); b.type = "button"; b.setAttribute("aria-expanded", on ? "true" : "false");
    b.addEventListener("click", function () { try { localStorage.setItem("slate-feed-drives", on ? "0" : "1"); if (!on) localStorage.setItem("slate-feed-box", "0"); } catch (e) {} fdKeepY(renderFeed); });
    fb.insertBefore(b, fb.querySelector(".fd-dlw")); if (!on) return;
    var R = hrFind(plays, sideOf, g.league), w = el("div", "fd-field fd-drv hr"); w.setAttribute("data-id", "drives"); w.appendChild(el("h3", "fd-boxh", "Runs"));
    var top = el("div", "stp-s hr-top"); [[String(R.lc), R.lc === 1 ? "lead change" : "lead changes"], [String(R.ties), R.ties === 1 ? "tie" : "ties"], R.top.n ? [String(R.top.n), "biggest lead, " + abbr(g, R.top.w)] : null].forEach(function (x) { if (!x) return; var d = el("div"); d.appendChild(el("b", null, x[0])); d.appendChild(el("span", null, x[1])); top.appendChild(d); }); w.appendChild(top);
    var lq = 0, half = hpHalves(g.league), gap = function (n) { return n ? (n > 0 ? "up " : "down ") + Math.abs(n) : "tied"; };
    R.runs.slice().reverse().forEach(function (r) {
      if (r.a.q !== lq) { lq = r.a.q; var q = el("div", "fd-dq"); q.appendChild(el("span", null, hpPerName(g.league, lq, true).replace(/^OT$/, "Overtime"))); w.appendChild(q); }
      var row = el("button", "fd-drive hr-row"), t = el("span", "fd-dt"); row.type = "button";
      row.appendChild(badgeFor(abbr(g, r.w), g[r.w], g[r.w + "Color"], g[r.w + "Alt"]));
      t.appendChild(el("b", null, abbr(g, r.w) + " " + r.f + "-" + r.ag + " · " + r.a.c + " to " + (r.b.q !== r.a.q ? hpPerName(g.league, r.b.q) + " " : "") + r.b.c));
      var who = Object.keys(r.pts).filter(function (id) { return ix[id]; }).sort(function (x, y) { return r.pts[y] - r.pts[x]; }).slice(0, 2).map(function (id) { return fdShort(ix[id]).replace(/^\S+\s+/, "") + " " + r.pts[id]; }).join(", "), ch = gap(r.m0) + " to " + gap(r.m1);
      t.appendChild(el("span", null, ch.charAt(0).toUpperCase() + ch.slice(1) + (who ? " · " + who : ""))); row.appendChild(t);
      var tag = r.now && live ? "Going now" : r.m0 <= 0 && r.m1 > 0 ? "Took the lead" : r.m0 < 0 && !r.m1 ? "Tied it" : ""; if (tag) row.appendChild(el("em", "fd-res" + (tag === "Going now" ? "" : " sc"), tag));
      row.addEventListener("click", function () { hrGo(cardOf(r.b.id), plays); }); w.appendChild(row);
    });
    if (!R.runs.length) w.appendChild(el("p", "pv-none", "No runs yet. They show here at 8 straight points."));
    var aft = list.querySelector(".fd-dlrow") || fb; list.insertBefore(w, aft.nextSibling);
  }
  // to the basket that finished the run, opening as many earlier plays as it takes
  function hrGo(pid, plays) {
    var at = plays.map(hpPid).indexOf(pid), need = Math.ceil((plays.length - at) / 12);
    if (!document.querySelector('#feed-body .fd-list .fd-play[data-id="' + pid + '"]')) { FD.scOnly = false; FD.more = Math.max(+FD.more || 0, need); renderFeed(); }
    setTimeout(function () { var b = $("feed-body"); if (b) fxGoPlay(b, pid); }, 30);
  }
