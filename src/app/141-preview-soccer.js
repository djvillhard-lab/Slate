  // ---------- the soccer matchup preview (3.309.0) ----------
  // DJ (Dec 27, 2026), on Manchester United v Nottingham Forest: "Rework the premier league full matchup preview formatting,
  // data, and accuracy. This doesn't look good to me or accurate." What was wrong: records in win-loss-draw order, "No injuries
  // reported" though ESPN has no soccer injury list, "Last 5 Matchups." with no results, and the same players and numbers three
  // times. Now each thing is said once: how the teams compare, results, past meetings, the storylines, then team news by the lineups.
  // The short ones are always shown (pvShow), the long ones fold (pvFold).
  // Notes: docs/pages/game.md.
  (function () { var st = document.createElement("style"); st.id = "ps-css"; st.textContent =
    ".pd-wrap>.ps-gap{margin-top:12px}.pd-wrap>.ps-gap>.gv-card{margin:0}" +
    ".pd-wdl{display:inline-flex;gap:6px;font-size:13px;color:var(--muted);font-weight:700}.pd-wdl b{display:inline;font-size:13px;color:var(--ink)}" +
    ".ps-tm{padding:10px 0;border-top:1px solid var(--hair)}.ps-tm:first-of-type{border-top:0;padding-top:4px}" +
    ".ps-p{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 8px;align-items:center;padding:5px 0 5px 26px;font-size:15px;line-height:1.3}" +
    ".ps-p b{font-weight:800}.ps-p .w{grid-column:1;font-size:13px;color:var(--muted)}" +
    ".ps-p .s{grid-column:2;grid-row:1/span 2;font-size:12px;font-weight:800;font-stretch:85%;color:var(--ink);background:var(--raise);border-radius:4px;padding:2px 7px;white-space:nowrap}" +
    ".ps-p .s.o{box-shadow:inset 0 0 0 1px var(--dim)}.ps-more{font-size:13px;color:var(--muted);margin:4px 0 0 26px;line-height:1.35}" +
    ".ps-m{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:2px 10px;align-items:center;padding:8px 0;border-top:1px solid var(--hair);font-size:15px;color:var(--muted);min-height:44px}" +
    ".ps-m:first-of-type{border-top:0}.ps-m>:nth-child(1){text-align:right}.ps-m b{color:var(--ink);font-weight:800}.ps-m .sc{color:var(--ink);font-size:17px;font-weight:800;font-stretch:80%}" +
    ".ps-list{display:grid;gap:8px}.ps-list>*{margin:0}.ps-nt{min-height:44px;margin:-6px 0 -10px}.ps-nt .gv-h{white-space:nowrap}.ps-nt em{text-align:right;min-width:0}.ps-nt svg{flex:none}.ps-b{margin-top:12px}.ps-b>:first-child{margin-top:0}" +
    // a card inside a dropdown is just its content: the dropdown is the card, in every design
    ".ps-b .gv-card:not(#_):not(#_):not(#_):not(#_):not(#_){padding:0!important;margin:0 0 10px;background:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}.ps-b .gv-card:not(#_)::before,.ps-b .gv-card:not(#_)::after{display:none!important}.ps-b>.gv-card:last-child:not(#_):not(#_):not(#_):not(#_):not(#_){margin-bottom:0}" +
    ".ps-b .gv-card>.gv-h{display:none}.ps-end{margin-top:-8px}" +
    ".ps-q{display:block;font-size:17px;font-weight:800;line-height:1.3;margin-bottom:8px}" +
    ".ps-m small{grid-column:1/4;text-align:center;font-size:12px;color:var(--dim)}";
    document.head.appendChild(st); })();

  // DJ (Dec 30): "everything in full game preview of United match should be dropdowns. Rather than having to scroll to find what
  // I want" (for soccer this replaces his Dec 11 "show it all via scroll"). Then the same night: "too many drop downs.
  // Some of those should be out of dropdowns and always shown". So: the short sections are always shown (pvShow), first; the long
  // ones fold (pvFold), together below them. A closed one is one line: its name and the answer in short; a tap opens it, and the
  // phone remembers each, open or closed, for every match (slate-pvfold). Announced lineups start open. node: what's inside; sum: the short answer while it's closed;
  // force: open whatever the phone remembers (a Box score button landed on it), until it's tapped
  function pvShow(title, node) { var c = gvCard(null, "ps-fold"), x = el("div", "ps-b"); c.appendChild(el("h3", "gv-h", title)); x.appendChild(node); c.appendChild(x); return c; }
  function pvFold(key, title, sum, node, force, first) {
    var m = {}; try { m = JSON.parse(localStorage.getItem("slate-pvfold") || "{}") || {}; } catch (e) {}
    var open = !!force || (key in m ? !!m[key] : !!first), c = gvCard(null, "ps-fold"), b = el("button", "gv-tg ps-nt" + (open ? "" : " shut"));
    b.type = "button"; b.setAttribute("aria-expanded", open ? "true" : "false");
    b.appendChild(el("span", "gv-h", title)); b.appendChild(el("em", null, open ? "Hide" : sum || "")); b.appendChild(icon("more"));
    b.addEventListener("click", function () { if (force) state.boxJumped = null; m[key] = open ? 0 : 1; try { localStorage.setItem("slate-pvfold", JSON.stringify(m)); } catch (e) {} keepScroll(render); });
    c.appendChild(b); if (open) { var x = el("div", "ps-b"); x.appendChild(typeof node === "function" ? node() : node); c.appendChild(x); }   // a function: built, and its data asked for, only when open
    return c;
  }
  // a finished match: the post-game block (pgBlock). Its headline, score and stat bars are the story, then top performers
  // (stars) and what it means; "How it was won" is long, so it leads the dropdowns (end)
  function pgFolds(pg, stars, end) {
    var story = el("div"), rows = [], cur = null, lead = pg.querySelector(".pd-lead");
    Array.prototype.slice.call(pg.childNodes).forEach(function (n) {
      if (n.nodeName === "H3") { cur = { t: n.textContent, n: null }; rows.push(cur); }
      else if (n === stars) { rows.push({ t: "Top performers", n: n }); cur = null; }
      else if (cur && !cur.n) cur.n = n;
      else story.appendChild(n);   // the headline, the score card, an older recap, the time it was written
    });
    if (lead) lead.replaceWith(el("b", "ps-q", lead.lastChild.textContent));
    var out = el("div", "ps-list"); out.appendChild(pvShow(lead ? "The story" : "The match", story));
    rows.forEach(function (r) {
      if (!r.n) return;
      var c = r.n.querySelectorAll(".pd-pt").length;
      if (c) end.appendChild(pvFold("won", r.t, c + (c === 1 ? " reason" : " reasons"), r.n)); else out.appendChild(pvShow(r.t, r.n));
    });
    return out;
  }
  // its videos: the card shows up when a clip does
  function pgVideos(g) {
    var kp = kpSlot(g); if (!kp) return null;
    var f = pvShow("Videos", kp), on = function () { return kp.classList.contains("on"); };
    if (!on()) { f.style.display = "none"; new MutationObserver(function (x, mo) { if (on()) { f.style.display = ""; mo.disconnect(); } }).observe(kp, { attributes: true }); }
    return f;
  }
  // "LIV 5th · AVL 6th": the same short fact for both teams, in the page's team order; nothing unless both have one
  function pvBoth(g, fn) { var l = sideOrder(g).map(function (sd) { var v = fn(sd); return v || v === 0 ? abbr(g, sd) + " " + v : ""; }); return l[0] && l[1] ? l.join(" · ") : ""; }
  function pvPlace(g) { return pvBoth(g, function (sd) { return (/^\d+(st|nd|rd|th)\b/.exec(String(g[sd + "Standing"] || "")) || [""])[0]; }); }
  // Premier League players who are out or a doubt: the league's own list (its Fantasy game), saved by scripts/eplnews.py
  var EO = { at: 0, d: null };
  function eoLoad() {
    if (typeof db === "undefined" || !db || Date.now() - EO.at < 600000) return;
    EO.at = Date.now();
    db.doc("live/epl-out").get().then(function (sn) {
      EO.d = sn.exists ? sn.data() : null;
      if (EO.d && state.view === "game" && state.gameId && /^(rg-)?epl-/.test(state.gameId)) { try { gameFresh(); } catch (e) {} }
    }, function () {});
  }
  // a player's names, plain: "Matthijs de Ligt" and "M. De Ligt" are the same man
  function eoSame(x, full) {
    var a = pwKey(x.f), b = pwKey(full); if (!a || !b) return false;
    return a === b || (pwKey(x.n.replace(/^[^ ]\. /, "")) === pwKey(String(full).replace(/^\S+ /, "")) && a[0] === b[0]);
  }
  // one team's list, or null when there isn't a current one (another league, or the list stopped updating)
  function eoList(g, sd) {
    if (g.league !== "epl") return null; eoLoad();
    var d = EO.d, l = d && Date.now() - Date.parse(d.at) < 864e5 && (d.teams || {})[abbr(g, sd)];
    return Array.isArray(l) ? l : null;
  }
  function eoTag(x) { return x.s === "susp" ? "Suspended" : x.s === "out" ? "Out" : x.pct ? x.pct + "% to play" : "Doubtful"; }
  function eoWhy(x) {
    var w = x.s === "susp" && /^suspended$/i.test(x.why) ? "" : x.why || "", m = /^(\d+) ([A-Z][a-z]{2})/.exec(x.back || "");
    return [w, m ? (x.s === "susp" ? "back " : "expected back ") + m[2] + (m[2] === "May" ? " " : ". ") + +m[1] : ""].filter(Boolean).join(", ");
  }
  // once the real lineups are out they decide: a doubt who starts or sits on the bench isn't "doubtful" anymore
  // DJ (Dec 30): "too high on the page, and maybe should be collapsible". It sits by the lineups.
  function pdNews(g, d) {
    var card = null, nOut = 0, nDoubt = 0;
    sideOrder(g).forEach(function (sd) {
      var l = eoList(g, sd); if (!l) return;
      var xi = d && d.xi && d.xi[sd];
      if (xi) l = l.filter(function (x) { return !xi.all.some(function (p) { return eoSame(x, p.n); }); });
      if (!card) card = el("div");
      l.forEach(function (x) { if (x.s !== "doubt" || xi) nOut++; else nDoubt++; });
      var tm = el("div", "ps-tm"), hd = el("div", "pd-k"); hd.appendChild(pdBadge(g, sd)); hd.appendChild(el("h4", null, short(g, sd))); tm.appendChild(hd);
      l.slice(0, 8).forEach(function (x) {
        var r = el("div", "ps-p"), w = eoWhy(x), out = x.s !== "doubt" || !!xi;
        r.appendChild(el("b", null, x.n)); r.appendChild(el("span", "s" + (out ? " o" : ""), out && x.s === "doubt" ? "Not in the squad" : eoTag(x)));
        if (w) r.appendChild(el("span", "w", w)); tm.appendChild(r);
      });
      if (l.length > 8) tm.appendChild(el("p", "ps-more", "Also out: " + l.slice(8).map(function (x) { return x.n; }).join(", ")));
      if (!l.length) tm.appendChild(el("p", "ps-more", "Nobody listed as out or doubtful"));
      card.appendChild(tm);
    });
    if (!card) return null;
    card.appendChild(el("p", "pv-at", "From the Premier League's official player list."));
    return pvFold("news", "Team news", [nOut ? nOut + " out" : "", nDoubt ? nDoubt + " doubtful" : ""].filter(Boolean).join(" · ") || "Nobody out", card);
  }
  // a team's place in the league table, "3rd": the slate's own, else ESPN's table in the match summary; "" in a cup or before a season's first match
  function pdPlace(g, d, sd) {
    var m = /^\d+(st|nd|rd|th)\b/.exec(String(g[sd + "Standing"] || "")), s = d && d.stand[sd];
    return m ? m[0] : s && +s.rank > 0 && +s.gp > 0 ? ordinal(s.rank) : "";
  }
  // a match opened from a team's schedule has no record or place of its own (137-past-game.js): before kickoff the top card
  // takes ESPN's, like a match on the day's list ("10-4-4 · 3rd")
  function pdFillTop(g) {
    if (!g.rg || BX_SPORT[g.league] !== "soccer" || status(g).kind !== "upcoming") return;
    var d = (PD.cache[g.id] || {}).data; if (!d) return;
    ["away", "home"].forEach(function (sd) {
      var s = d.stand[sd], p = pdPlace(g, d, sd); if (!s || !(+s.gp > 0)) return;
      if (!g[sd + "Record"] && s.w != null && s.l != null) g[sd + "Record"] = s.w + "-" + (s.t || "0") + "-" + s.l;
      if (!g[sd + "Standing"] && p) g[sd + "Standing"] = p;
    });
  }
  // both teams side by side. League numbers from the table; goals only before kickoff (after it ESPN sends this match's)
  function pdCompare(g, d, full) {
    var so = sideOrder(g), tc = pdColors(g), box = gvCard(null, "pd"), top = el("div", "pd-top"), any = false;
    so.forEach(function (sd, i) {
      var t = el("div", "pd-tm" + (i ? " r" : "")), tx = el("div"), s = d.stand[sd]; t.appendChild(pdBadge(g, sd)); tx.appendChild(el("b", null, short(g, sd)));
      if (s && s.w != null) { var r = el("span", "pd-wdl"); [["W", s.w], ["D", s.t || "0"], ["L", s.l]].forEach(function (x) { var q = el("span"); q.appendChild(el("b", null, x[1])); q.appendChild(document.createTextNode(" " + x[0])); r.appendChild(q); }); tx.appendChild(r); any = true; }
      t.appendChild(tx); top.appendChild(t); if (!i) top.appendChild(el("span", "pd-vs", homeFirst(g) ? "vs" : "at"));
    });
    box.appendChild(top);
    var cb = el("div", "pd-cb"); so.forEach(function (sd) { var i = el("i"); i.style.background = tc[sd]; cb.appendChild(i); }); box.appendChild(cb);
    var row = function (label, a, b, low) {
      var na = parseFloat(a), nb = parseFloat(b); if (isNaN(na) || isNaN(nb)) return; any = true;
      var better = na === nb ? "" : (na > nb) !== !!low ? "a" : "b", r = el("div", "pg-st"), bar = el("div", "pg-bar"), tot = na + nb || 1;
      r.appendChild(el("span", "c", label)); r.appendChild(el("b", better === "b" ? "lo" : null, a));
      [[na, tc[so[0]]], [nb, tc[so[1]]]].forEach(function (p) { var i = el("i"); i.style.flex = String(Math.max(0.02, p[0] / tot)); i.style.background = p[1]; bar.appendChild(i); });
      r.appendChild(bar); r.appendChild(el("b", "r" + (better === "a" ? " lo" : ""), b)); box.appendChild(r);
    };
    var S = d.stand[so[0]] || {}, T = d.stand[so[1]] || {}, st = function (k, low, label) { var a = d.stats[so[0]][k], b = d.stats[so[1]][k]; if (a && b) row(label, a.v, b.v, low); };
    // DJ (Jan 1): "Need to show table position somewhere here"
    var pl = so.map(function (sd) { return pdPlace(g, d, sd); });
    if (pl[0] && pl[1]) { var pr = el("div", "pg-st"); pr.appendChild(el("span", "c", "Table position")); pr.appendChild(el("b", parseInt(pl[0], 10) > parseInt(pl[1], 10) ? "lo" : null, pl[0])); pr.appendChild(el("div")); pr.appendChild(el("b", "r" + (parseInt(pl[0], 10) < parseInt(pl[1], 10) ? " lo" : ""), pl[1])); box.appendChild(pr); any = true; }
    row("Points", S.pts, T.pts);
    if (status(g).kind !== "live" && !d.fin) { st("totalGoals", 0, "Goals scored"); st("goalsConceded", 1, "Goals conceded"); }
    // the scorers only while no preview is written: with one, they're in Players to watch
    if (!full) ["goalsLeaders", "assistsLeaders"].forEach(function (k) {
      var p = so.map(function (sd) { return d.leaders[sd].filter(function (x) { return x.key === k; })[0]; }); if (!p[0] || !p[1]) return;
      any = true; var rw = el("div", "pd-row");
      p.forEach(function (x, i) {
        var c = el("div", i ? "r" : null), w = el("span", "pd-pl" + (i ? " r" : "")), t = el("span", "pd-pn"); w.appendChild(pdFace(x, so[i], g));
        t.appendChild(el("b", null, x.short)); t.appendChild(el("span", "v", x.val)); w.appendChild(t); c.appendChild(w); rw.appendChild(c);
        if (!i) rw.appendChild(el("div", "c", k === "goalsLeaders" ? "Top scorer" : "Most assists"));
      });
      box.appendChild(rw);
    });
    // rest: whole days between the last match (any competition) and this one
    var gd = pdEtDay(g.start), off = so.map(function (sd) { var l = d.last[sd][0], x = l && pdEtDay(l.date); return gd != null && x != null && gd > x ? Math.round((gd - x) / 864e5) : 0; });
    if (off[0] && off[1]) { var rr = el("div", "pd-row"); off.forEach(function (n, i) { var c = el("div", i ? "r" : null); c.appendChild(el("b", null, n + (n === 1 ? " day ago" : " days ago"))); rr.appendChild(c); if (!i) rr.appendChild(el("div", "c", "Last match")); }); box.appendChild(rr); any = true; }
    return any ? box : null;
  }
  // the last five meetings, each with its score, date and competition; a tap opens that match
  function pdMeetings(g, d) {
    var l = d.mts || []; if (!l.length) return null;
    var so = sideOrder(g), n = { home: 0, away: 0, draw: 0 }, c = gvCard(null);
    l.forEach(function (m) {
      n[m.home.win ? m.home.sd : m.away.win ? m.away.sd : "draw"]++;
      var r = el("div", "ps-m"), nm = function (x) { return el(x.win ? "b" : "span", null, short(g, x.sd)); };
      r.appendChild(nm(m.home)); r.appendChild(el("span", "sc", m.home.sc + "-" + m.away.sc)); r.appendChild(nm(m.away));
      var dt = new Date(m.date).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }), comp = m.comp.replace(/^\d{4}(-\d\d)? /, "").replace(/^English /, "");
      r.appendChild(el("small", null, dt + (comp ? " · " + comp : "")));
      var me = so[0], at = m.home.sd !== me, op = at ? m.home : m.away, mine = at ? m.away : m.home, ot = so[1];
      if (m.id) rgTap(r, "Open " + short(g, m.home.sd) + " " + m.home.sc + "-" + m.away.sc + " " + short(g, m.away.sd) + ", " + dt, function () { rgOpen(rgFromTile(g, me, { id: m.id, date: m.date, comp: m.comp, res: "", at: at, opp: abbr(g, ot), oppName: g[ot], score: mine.sc + "-" + op.sc })); });
      c.appendChild(r);
    });
    var w = el("div"), bits = so.filter(function (sd) { return n[sd]; }).map(function (sd) { return short(g, sd) + " won " + n[sd]; }); if (n.draw) bits.push(n.draw + (n.draw === 1 ? " draw" : " draws"));
    if (l.length > 1) { var s = el("p", "pv-at", bits.join(" · ")); s.style.margin = "0 0 6px"; w.appendChild(s); }
    w.appendChild(c);
    return pvFold("met", l.length > 1 ? "Last " + l.length + " meetings" : "Last meeting", l.length > 1 ? so.map(function (sd) { return abbr(g, sd) + " " + n[sd]; }).concat(n.draw ? [n.draw + (n.draw === 1 ? " draw" : " draws")] : []).join(" · ") : l[0].home.sc + "-" + l[0].away.sc, w);
  }
  function pdSoccer(g, pv, d, dp, full, wrap) {
    var put = function (n) { if (n) wrap.appendChild(n); }, bare = function (n) { if (n && n.firstChild) n.removeChild(n.firstChild); return n; };   // its own heading goes: the dropdown has the name
    wrap.classList.add("ps-list");
    if (full && dp.question && recapOf(pv)) put(pdLead("The big question", dp.question));   // before the game it heads the quick read
    // always shown: how they compare, recent results, players to watch, what decides it
    if (d) {
      var cmp = pdCompare(g, d, full), tl = el("div"); if (cmp) put(pvShow("How they compare", cmp));
      pdTiles(g, d, tl); if (tl.firstChild) put(pvShow("Recent results", bare(tl)));
    }
    if (full) {
      var gone = function (w) { var sd = tpSide(g, w.team), l = sd && eoList(g, sd), xi = d && d.xi && d.xi[sd]; if (xi) return !xi.all.some(function (p) { return pwKey(p.n) === pwKey(w.name); }); return !!l && l.some(function (x) { return x.s !== "doubt" && eoSame(x, w.name); }); };
      var wl = pwList(g, pv, []).filter(function (w) { return !gone(w); }); if (wl.length) put(pvShow("Players to watch", bare(pdWatch(g, wl, d))));
    }
    if (dp.decides) put(pvShow("What decides it", el("p", "pd-dec", dp.decides)));
    if (full) put(gameStamp(g, pvAt(pv), false, true));
    // the dropdowns; the page adds Lineups, Weather and Table under them (140-game.js)
    if (full) put(pvFold("story", "Storylines", dp.parts.length + (dp.parts.length === 1 ? " story" : " stories"), pdParts(g, dp.parts, pdColors(g))));
    if (d) put(pdMeetings(g, d));
    if (!recapOf(pv)) put(pdNews(g, d));
    var lu = pdLineup(g, d);   // right above Lineups
    if (lu) { var lus = lu.sums.join(" · "); put(pvFold("xi", "Lineup changes", lus, bare(lu))); }
    return wrap;
  }
