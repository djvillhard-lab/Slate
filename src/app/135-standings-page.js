  // ---------- The Standings page (3.234.0) ----------
  // DJ (Dec 12, 2026): "Remove all the standings from all games ... standings needs a new place and new methods to get to
  // that page, which should make it very easy to view standings for all sports and leagues", then "And tournaments". He
  // picked concept A: a page under the hammer (with Box Office and Teams). On top, a row of league logos (your
  // teams' leagues first, then leagues playing today, then the rest) and a row of the tournaments that are on; below it,
  // the pick's tables (sdgRender in 132-standings.js) or its bracket (MLS Cup in 133-brackets.js, the College Football
  // Playoff here). The pick is kept on this phone ("slate-std").
  var STD_CSS = "" +
    // 3.253.12 (DJ, Dec 15: "Issue with the league selector format"): every league shows at once in rows that wrap
    // (it ran off the edge), and the picked one is marked with aria-current, so a design's "pressed button" look
    // (Marquee's yellow-green block) never reaches these tiles
    ".std-strip { display: grid; grid-template-columns: repeat(auto-fill, minmax(58px, 1fr)); gap: 10px 6px; margin: 4px 0 0; padding: 6px 0 4px; }" +
    ".std-strip::-webkit-scrollbar { display: none; }" +
    ".std-b:not(#_) { display: grid; justify-items: center; align-content: start; gap: 4px; width: auto; min-width: 0; min-height: 0; height: auto; padding: 0; border: 0; border-radius: 0; background: none; box-shadow: none; color: var(--muted); font: inherit; font-size: 11px; font-weight: 800; font-stretch: 90%; line-height: 1.1; text-align: center; -webkit-tap-highlight-color: transparent; }" +
    ".std-b .std-i { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; background: var(--lg-fill, rgba(255,255,255,.1)); border: 1px solid var(--lg-edge, rgba(255,255,255,.18)); box-shadow: var(--lg-hi, none); }" +
    ".std-b .std-i img { width: 28px; height: 28px; object-fit: contain; }" +
    ".std-b .std-i b { font-size: 13px; font-weight: 800; color: var(--ink); }" +
    ".std-b[aria-current]:not(#_) { color: var(--ink); background: none; }" +
    ".std-b[aria-current] .std-i { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent); }" +
    ".std-h { margin: 14px 0 0; font-size: 20px; font-weight: 800; font-stretch: 108%; color: var(--ink); }" +
    ".std-sub { margin: 2px 0 0; font-size: 13px; color: var(--muted); }" +
    // the College Football Playoff bracket: first round, quarterfinals, semifinals and the final side by side; the final also on top once it's set
    // four rounds side by side: they share the width when it fits, else the bracket scrolls sideways to the edge of the screen (Drew, Dec 30)
    ".cfp-sc { overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; margin: 12px -16px 0; padding: 0 16px; }" +
    ".cfp-sc::-webkit-scrollbar { display: none; }" +
    ".cfp-g { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 10px; align-items: center; min-width: 100%; width: max(462px, 46.2rem); }" +
    ".cfp-g > span { font-size: 11px; font-weight: 700; color: var(--dim); margin-bottom: -4px; }" +
    ".cfp-m { display: block; width: 100%; min-width: 0; padding: 2px 6px; border: 1px solid var(--hair); border-radius: 8px; background: var(--card); color: var(--ink); font: inherit; text-align: left; position: relative; }" +
    ".cfp-m.tbd { background: none; }" +
    ".cfp-t { display: flex; align-items: center; gap: 5px; min-height: 30px; min-width: 0; }" +
    ".cfp-t + .cfp-t { border-top: 1px solid var(--hair); }" +
    ".cfp-t small { flex: none; width: 14px; text-align: right; font-size: 11px; font-weight: 700; color: var(--dim); }" +
    ".cfp-t img { flex: none; width: 18px; height: 18px; object-fit: contain; }" +
    ".cfp-t .n { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; font-size: 13px; font-weight: 800; font-stretch: 82%; }" +
    ".cfp-t .s { flex: none; font-size: 15px; font-weight: 800; font-stretch: 66%; }" +
    ".cfp-t.tbd .n { color: var(--dim); font-weight: 700; }" +
    ".cfp-t.out { opacity: .55; }" +
    ".cfp-t.mine { background: color-mix(in srgb, var(--accent-fill) 16%, transparent); border-radius: 4px; }" +
    ".cfp-m .lv { position: absolute; top: -3px; right: -3px; width: 8px; height: 8px; border-radius: 50%; background: var(--live); }" +
    ".cfp-w { font-size: 11px; color: var(--dim); margin: 2px 0 0 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }" +
    ".cfp-fin { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 10px; align-items: center; margin: 12px 0 0; }" +
    ".cfp-fin p { margin: 0; font-size: 12px; color: var(--dim); }" +
    // 3.235.0: live soccer tables (like FotMob): a dot by each team in play, green winning, red losing, gray level
    ".sdg-lv { flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--dim); margin-left: 2px; }" +
    ".sdg-lv.w { background: var(--accent); } .sdg-lv.l { background: var(--live); }" +
    ".sdg-lvh { display: flex; align-items: center; gap: 6px; margin: 12px 0 0; font-size: 13px; font-weight: 800; color: var(--ink); }" +
    // 3.267.0 (DJ, Dec 17: "AP top 25 standings in the app"): the polls, one row a team
    ".ap-row { display: grid; grid-template-columns: 22px 28px minmax(0, 1fr) auto 44px 34px; gap: 8px; align-items: center; width: 100%; min-height: 44px; padding: 4px 8px; border: 0; border-top: 1px solid var(--hair); background: none; color: var(--ink); font: inherit; font-size: 13px; font-variant-numeric: tabular-nums; text-align: left; }" +
    ".ap-row.hd { min-height: 0; border-top: 0; padding-bottom: 4px; color: var(--dim); font-size: 11px; font-weight: 700; }" +
    ".ap-row.on { background: color-mix(in srgb, var(--accent-fill) 16%, transparent); border-radius: 8px; }" +
    ".ap-row .rk { font-weight: 800; color: var(--muted); } .ap-row img { width: 26px; height: 26px; object-fit: contain; }" +
    ".ap-row .tm { display: flex; align-items: baseline; gap: 6px; min-width: 0; font-size: 15px; font-weight: 800; } .ap-row .tm .n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ap-row .tm small:not(#_) { position: static; flex: none; font-size: 11px; font-weight: 700; color: var(--dim); }" +
    ".ap-row .rc { color: var(--muted); white-space: nowrap; } .ap-row .pt { text-align: right; color: var(--muted); }" +
    ".ap-row .tr { text-align: right; font-weight: 800; color: var(--dim); } .ap-row .tr.up { color: var(--accent); } .ap-row .tr.dn { color: var(--live); }" +
    ".ap-more { margin: 12px 0 0; font-size: 13px; color: var(--muted); line-height: 1.5; } .ap-more b { color: var(--ink); }" +
    "#standings-body .seg { margin-top: 10px; } #standings-body .seg.segw3 { grid-template-columns: repeat(3, 1fr); }" +
    ".sdg-lvh i { width: 8px; height: 8px; border-radius: 50%; background: var(--live); } .sdg-lvh span { font-weight: 700; color: var(--muted); }";
  (function () { var st = document.createElement("style"); st.id = "std-css"; st.textContent = STD_CSS; document.head.appendChild(st); })();

  // tournaments, each shown only in its months: [id, name, short name, logo key, months (1-12)]
  var STD_TOURS = [
    ["cfp", "College Football Playoff", "CFP", "ncaaf", [12, 1]],
    ["ucl", "Champions League", "Champions", "ucl", [9, 10, 11, 12, 1]],
    ["mlscup", "MLS Cup playoffs", "MLS Cup", "mls", [10, 11, 12]]
  ];
  // the polls: [id, name, short name, logo key, ESPN path, the poll's name in ESPN's rankings feed]
  var STD_POLLS = [
    ["ap-cfb", "AP Top 25: college football", "AP · CFB", "ncaaf", "football/college-football", "ncaaf"],
    ["ap-cbb", "AP Top 25: men's college hoops", "AP · CBB", "ncaam", "basketball/mens-college-basketball", "ncaam"],
    ["ap-wcbb", "AP Top 25: women's college hoops", "AP · WCBB", "ncaaw", "basketball/womens-college-basketball", "ncaaw"]
  ];
  // 3.267.1 (DJ, Dec 17): "Shouldn't be its own rankings filter. Should show when cbb cfb or wcbb is selected from the
  // already existing filters", then "Same with tournaments. Doesn't need to be its own filter". So there is one row of
  // league tiles. College football and hoops open on the AP Top 25 with a switch to the conference tables (and, in Dec and
  // Jan, the playoff bracket); the Champions League is a league tile in its months; MLS keeps its Table / Bracket switch.
  // SDG.tour now holds the view inside a college league: "" or "ap" = AP Top 25, "conf" = conferences, "cfp" = the playoff.
  function stdPoll(lg) { return STD_POLLS.filter(function (p) { return p[5] === lg; })[0]; }
  function stdLgOk(lg) { return SDG_LGS.indexOf(lg) !== -1 || glfHas(lg) || lg === "darts" || lg === "ucl" && stdTours().some(function (t) { return t[0] === "ucl"; }); }
  (function () { try {
    var o = JSON.parse(localStorage.getItem("slate-std") || "{}"), t = o.tour || "", ap = STD_POLLS.filter(function (p) { return p[0] === t; })[0];
    if (o.lg && stdLgOk(o.lg)) SDG.lg = o.lg;
    if (ap) { SDG.lg = ap[5]; t = "ap"; }  // saved before 3.267.1, when tournaments and polls had their own tiles
    else if (t === "cfp") SDG.lg = "ncaaf";
    else if (t === "ucl") { SDG.lg = "ucl"; t = ""; }
    else if (t === "mlscup") { SDG.lg = "mls"; t = ""; }
    SDG.tour = /^(ap|conf|cfp)$/.test(t) ? t : "";
  } catch (e) {} })();
  function stdSave() { try { localStorage.setItem("slate-std", JSON.stringify({ lg: SDG.lg || "", tour: SDG.tour || "" })); } catch (e) {} }
  function stdTours() { var m = new Date().getMonth() + 1; return STD_TOURS.filter(function (t) { return t[4].indexOf(m) !== -1; }); }
  // your teams' leagues first, then the leagues playing today, then the rest in the app's order
  function stdOrder() {
    var mine = {}, today = {};
    myTeamList().forEach(function (t) { mine[t.lg] = 1; });
    games().forEach(function (g) { today[g.league] = 1; });
    return SDG_LGS.map(function (k, i) { return [mine[k] ? 0 : today[k] ? 1 : 2, i, k]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
  }
  function stdBtn(logoLg, label, aria, on, go) {
    var b = el("button", "std-b"); b.type = "button"; if (on) b.setAttribute("aria-current", "true"); b.setAttribute("aria-label", aria);
    var i = el("span", "std-i"), lo = agLogo(logoLg).querySelector("img");
    if (logoLg === "darts") i.appendChild(svgIcon(RL_DARTS, false));
    else if (lo) { lo.addEventListener("error", function () { i.appendChild(el("b", null, label.slice(0, 3))); }); i.appendChild(lo); } else i.appendChild(el("b", null, label.slice(0, 3)));
    b.appendChild(i); b.appendChild(el("span", null, label));
    b.addEventListener("click", function () { go(); stdSave(); sdgRedraw(); });
    return b;
  }
  function stdStrip(body, id, kids) {
    var s = el("div", "std-strip"); s.setAttribute("role", "group"); kids.forEach(function (k) { s.appendChild(k); }); body.appendChild(s);
    return s;
  }
  // the view inside a college league: "ap", "conf" or "cfp"; "" for every other league
  function stdView() {
    var p = stdPoll(SDG.lg); if (!p) return "";
    if (SDG.tour === "cfp" && SDG.lg === "ncaaf" && stdTours().some(function (t) { return t[0] === "cfp"; })) return "cfp";
    return SDG.tour === "conf" ? "conf" : "ap";
  }
  function renderStandings() {
    var body = $("standings-body"); if (!body) return; body.textContent = "";
    if (!SDG.lg || !stdLgOk(SDG.lg)) SDG.lg = sdgDefaultLg();
    var ks = stdOrder();
    if (stdLgOk("ucl")) { var at = ks.indexOf("epl"); ks.splice(at === -1 ? ks.length : at + 1, 0, "ucl"); }  // in its months, next to the Premier League
    var lgs = ks.map(function (k) {
      var L = LEAGUES[k] || { name: "Champions League", tag: "UCL" };
      var lab = k === "epl" ? "Premier" : k === "ucl" ? "Champions" : L.name.length > 10 ? L.tag : L.name;
      return stdBtn(k, lab, L.name + " standings", SDG.lg === k, function () { SDG.tour = ""; SDG.lg = k; if (k === "mls") BRK.view.mls = "table"; });
    });
    // the golf leagues after them (3.307.0, 166-golf-leagues.js)
    GLF_ORDER.forEach(function (k) { lgs.push(stdBtn(k, GLF[k].tile, EV_SPORTS[k].name + " standings and schedule", SDG.lg === k, function () { SDG.tour = ""; SDG.lg = k; })); });
    lgs.push(stdBtn("darts", "Darts", "PDC darts bracket and rankings", SDG.lg === "darts", function () { SDG.tour = ""; SDG.lg = "darts"; }));  // 4.30.0
    stdStrip(body, "lg", lgs);
    if (SDG.lg === "darts") { dartsStd(body); return; }
    if (glfHas(SDG.lg)) { glfRender(body, SDG.lg); return; }
    body.appendChild(el("h2", "std-h", SDG.lg === "ucl" ? "Champions League" : LEAGUES[SDG.lg].name));
    var p = stdPoll(SDG.lg), v = stdView();
    if (p) {
      var opts = [["ap", "AP Top 25"], ["conf", "Conferences"]];
      if (SDG.lg === "ncaaf" && stdTours().some(function (t) { return t[0] === "cfp"; })) opts.unshift(["cfp", "Playoff"]);
      var sg = el("div", "seg segw" + opts.length);
      opts.forEach(function (o) {
        var b = el("button", null, o[1]); b.type = "button"; b.setAttribute("aria-pressed", o[0] === v ? "true" : "false");
        b.addEventListener("click", function () { SDG.tour = o[0]; stdSave(); sdgRedraw(); });
        sg.appendChild(b);
      });
      body.appendChild(sg);
      if (v === "cfp") { cfpRender(body); return; }
      if (v === "ap") { apRender(body, p); return; }
    }
    if (SDG.lg === "ucl") body.appendChild(el("p", "std-sub", "League phase: the top 8 go straight to the round of 16, 9th to 24th play off for the other places."));
    sdgRender(body);
  }

  // ---- AP Top 25 (3.267.0): ESPN's rankings feed, read at most every 30 minutes ----
  var APC = {};
  function apLoad(p) {
    var c = APC[p[0]];
    if (c && (c.busy || Date.now() - c.at < 1800000)) return c;
    c = APC[p[0]] = { at: Date.now(), busy: true, poll: c ? c.poll : null };
    rkFetch("https://site.api.espn.com/apis/site/v2/sports/" + p[4] + "/rankings").then(function (j) {
      c.busy = false; c.at = Date.now();
      var pl = ((j || {}).rankings || []).filter(function (r) { return /^AP\b/.test(r.name || r.shortName || ""); })[0];
      if (pl) c.poll = pl; else c.failed = !c.poll;
      if (SDG.lg === p[5] && stdView() === "ap") sdgRedraw();
    });
    return c;
  }
  function apRender(body, p) {
    var c = apLoad(p), pl = c.poll;
    if (!pl) { body.appendChild(el("p", "notice", c.failed ? "The poll didn't load, or there's no AP poll this season yet." : "Loading the poll…")); if (!c.failed) ldSign(body, "poll"); return; }
    var wk = ((pl.occurrence || {}).displayValue || "");
    var dt = pl.date ? new Date(pl.date).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: HOME_TZ }) : "";
    body.appendChild(el("p", "std-sub", [wk, dt ? "released " + dt : ""].filter(Boolean).join(" · ")));
    var my = myTeamList().filter(function (t) { return t.lg === p[5]; });
    var mine = function (t) { var n = (t.location || "") + " " + (t.name || ""); return my.some(function (m) { return teamMatch(n, m.name, p[5]) || teamMatch(t.location || "", m.name, p[5]); }); };
    var box = el("div", "sdg-grp"), hd = el("div", "ap-row hd");
    ["", "", "", "Record", "Pts", "Move"].forEach(function (t, i) { var x = el("span", i >= 4 ? "pt" : null, t); hd.appendChild(x); }); box.appendChild(hd);
    (pl.ranks || []).forEach(function (x) {
      var t = x.team || {}, row = el("button", "ap-row" + (mine(t) ? " on" : "")); row.type = "button";
      row.appendChild(el("span", "rk", String(x.current)));
      var im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.src = t.logo || ((t.logos || [])[0] || {}).href || ""; im.addEventListener("error", function () { this.style.visibility = "hidden"; }); row.appendChild(im);
      var nm = el("span", "tm"); nm.appendChild(el("span", "n", t.location || t.nickname || t.name || "")); if (x.firstPlaceVotes) nm.appendChild(el("small", null, "(" + x.firstPlaceVotes + ")")); row.appendChild(nm);
      row.appendChild(el("span", "rc", x.recordSummary || ""));
      row.appendChild(el("span", "pt", x.points != null ? String(Math.round(x.points)) : ""));
      var tr = String(x.trend || "-"), up = /^\+/.test(tr), dn = /^-\d/.test(tr);
      var mv = el("span", "tr" + (up ? " up" : dn ? " dn" : ""), up ? "▲" + tr.slice(1) : dn ? "▼" + tr.slice(1) : x.previous ? "–" : "New");
      mv.setAttribute("aria-label", up ? "up " + tr.slice(1) : dn ? "down " + tr.slice(1) : x.previous ? "no change" : "new this week"); row.appendChild(mv);
      row.setAttribute("aria-label", "No. " + x.current + " " + (t.location || "") + ", " + (x.recordSummary || "") + (x.firstPlaceVotes ? ", " + x.firstPlaceVotes + " first-place votes" : ""));
      row.addEventListener("click", function () { openTeam((t.location || "") + " " + (t.name || ""), p[5]); });
      box.appendChild(row);
    });
    body.appendChild(box);
    var names = function (a) { return (a || []).map(function (x) { return ((x.team || {}).location || "") + (x.points ? " " + Math.round(x.points) : ""); }).join(", "); };
    if ((pl.others || []).length) { var o = el("p", "ap-more"); o.appendChild(el("b", null, "Others receiving votes: ")); o.appendChild(document.createTextNode(names(pl.others))); body.appendChild(o); }
    if ((pl.droppedOut || []).length) { var d = el("p", "ap-more"); d.appendChild(el("b", null, "Dropped out: ")); d.appendChild(document.createTextNode((pl.droppedOut || []).map(function (x) { return (x.team || {}).location || ""; }).join(", "))); body.appendChild(d); }
    body.appendChild(el("p", "sdg-src", "The AP poll from ESPN. First-place votes in brackets. Tap a team for its page."));
  }

  // ---- College Football Playoff: the committee's seeds (ESPN's rankings feed) and the playoff games (ESPN's bowl list) ----
  var CFP = { at: 0, busy: false, seeds: null, evs: null };
  function cfpLoad() {
    var ttl = CFP.live ? 60000 : 600000;
    if (CFP.busy || (CFP.evs && Date.now() - CFP.at < ttl)) return CFP;
    CFP.busy = true;
    var base = "https://site.api.espn.com/apis/site/v2/sports/football/college-football/";
    Promise.all([rkFetch(base + "rankings"), rkFetch(base + "scoreboard?seasontype=3&groups=80&limit=300")]).then(function (rs) {
      CFP.busy = false; CFP.at = Date.now();
      var rk = ((rs[0] || {}).rankings || []).filter(function (r) { return /Playoff Seed/i.test(r.name || ""); })[0];
      if (rk) { CFP.seeds = {}; (rk.ranks || []).forEach(function (x) { if (x.team && x.team.id) CFP.seeds[String(x.team.id)] = x.current; }); }
      if (rs[1]) CFP.evs = (rs[1].events || []).filter(function (e) { return /College Football Playoff/i.test(cfpNote(e)); });
      CFP.failed = !rs[0] && !rs[1] && !CFP.evs;
      CFP.live = (CFP.evs || []).some(function (e) { return brkState(e) === "in"; });
      if (SDG.lg === "ncaaf" && stdView() === "cfp") sdgRedraw();
    });
    return CFP;
  }
  function cfpNote(e) { return ((((e.competitions || [])[0] || {}).notes || [])[0] || {}).headline || ""; }
  function cfpRound(e) { var n = cfpNote(e); return /First Round/i.test(n) ? 0 : /Quarterfinal/i.test(n) ? 1 : /Semifinal/i.test(n) ? 2 : /Championship/i.test(n) ? 3 : -1; }
  function cfpSides(e) {
    var cs = ((e.competitions || [])[0] || {}).competitors || [];
    return cs.map(function (x) {
      var t = x.team || {}, id = String(t.id || ""), tbd = brkTbd(t) || /^-/.test(id);
      return { id: id, tbd: tbd, name: t.displayName || "", short: t.shortDisplayName || t.location || "", abbr: t.abbreviation || "", logo: ((t.logos || [])[0] || {}).href || t.logo || "",
        seed: CFP.seeds && CFP.seeds[id] || 0, score: x.score && typeof x.score === "object" ? x.score.displayValue : x.score, win: !!x.winner, home: x.homeAway === "home" };
    }).sort(function (a, b) { return (a.tbd ? 99 : a.seed || 50) - (b.tbd ? 99 : b.seed || 50); });
  }
  function cfpBowl(e) { var m = cfpNote(e).match(/at the (.+)$/); return m ? m[1].replace(/ Presented by.*$/i, "").replace(/^(Vrbo|Goodyear|Chick-fil-A|Capital One|Allstate) /, "") : ""; }
  function cfpBox(e, slots) {
    if (e) e = dhEv("ncaaf", e);  // on your delay (043-delay.js)
    // slots: the seeds this game is for, used for "Winner 8/9" while ESPN still lists a team as TBD
    var my = myTeamList().filter(function (t) { return t.lg === "ncaaf"; });
    var mine = function (s) { return my.some(function (m) { return teamMatch(s.name, m.name, "ncaaf") || teamMatch(s.short, m.name, "ncaaf"); }); };
    var sides = e ? cfpSides(e) : [], st = e ? brkState(e) : "", known = sides.filter(function (s) { return !s.tbd; }).length === 2;
    var m = el(known ? "button" : "div", "cfp-m" + (known ? "" : " tbd")); if (known) m.type = "button";
    for (var i = 0; i < 2; i++) {
      var s = sides[i] || { tbd: true }, row = el("div", "cfp-t" + (s.tbd ? " tbd" : "") + (st === "post" && known && !s.win ? " out" : "") + (!s.tbd && mine(s) ? " mine" : ""));
      row.appendChild(el("small", null, s.tbd ? "" : s.seed ? String(s.seed) : ""));
      if (!s.tbd && s.logo) { var im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.src = s.logo; im.addEventListener("error", function () { this.remove(); }); row.appendChild(im); }
      row.appendChild(el("span", "n", s.tbd ? (slots && slots[i] ? "Winner " + slots[i] : "Winner") : s.abbr || s.short));
      if (!s.tbd && st && st !== "pre" && s.score != null && s.score !== "") row.appendChild(el("span", "s", String(s.score)));
      m.appendChild(row);
    }
    if (st === "in") m.appendChild(el("i", "lv"));
    if (known) {
      m.setAttribute("aria-label", sides.map(function (s) { return (s.seed ? "No. " + s.seed + " " : "") + s.short + (st !== "pre" && s.score != null ? " " + s.score : ""); }).join(", ") + (st === "in" ? ", live" : st === "post" ? ", final" : ""));
      m.addEventListener("click", function () { rgOpen(rgFromEvent("ncaaf", e)); });
    }
    var w = el("div"); w.appendChild(m);
    if (e) { var when = st === "pre" ? new Date(e.date).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: HOME_TZ }) : st === "in" ? "Live" : "Final"; var bw = cfpBowl(e); w.appendChild(el("div", "cfp-w", when + (bw ? " · " + bw : ""))); }
    return w;
  }
  function cfpRender(body) {
    var c = cfpLoad();
    if (!c.evs) { body.appendChild(el("p", "notice", c.failed ? "The playoff didn't load. Check the connection and open it again." : "Loading the playoff…")); return; }
    if (!c.evs.length) { body.appendChild(el("p", "notice", "ESPN has no College Football Playoff games yet. The bracket shows here once the committee sets the field.")); return; }
    var byR = [[], [], [], []]; c.evs.forEach(function (e) { var r = cfpRound(e); if (r >= 0) byR[r].push(e); });
    var has = function (e, seed) { return e && cfpSides(e).some(function (s) { return !s.tbd && s.seed === seed; }); };
    // the bracket is fixed: 8/9 plays at 1, 5/12 at 4, 6/11 at 3, 7/10 at 2; the 1 and 4 sides meet, and the 2 and 3 sides
    var paths = [[8, 9, 1], [5, 12, 4], [6, 11, 3], [7, 10, 2]];
    var fr = paths.map(function (p) { return byR[0].filter(function (e) { return has(e, p[0]) || has(e, p[1]); })[0] || null; });
    var qf = paths.map(function (p, i) { return byR[1].filter(function (e) { return has(e, p[2]); })[0] || (fr[i] && byR[1].filter(function (e) { return cfpSides(e).some(function (s) { return cfpSides(fr[i]).some(function (f) { return !f.tbd && f.id === s.id; }); }); })[0]) || null; });
    var sfLeft = byR[2].slice().sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    var inSide = function (e, i, j) { return e && cfpSides(e).some(function (s) { return [qf[i], qf[j]].some(function (q) { return q && cfpSides(q).some(function (x) { return !x.tbd && x.id === s.id; }); }); }); };
    var sf = [byR[2].filter(function (e) { return inSide(e, 0, 1); })[0] || null, byR[2].filter(function (e) { return inSide(e, 2, 3); })[0] || null];
    sfLeft = sfLeft.filter(function (e) { return e !== sf[0] && e !== sf[1]; }); if (!sf[0]) sf[0] = sfLeft.shift() || null; if (!sf[1]) sf[1] = sfLeft.shift() || null;
    var fin = byR[3][0] || null;
    // once the final is set, it goes on top (as with MLS Cup, DJ Nov 19)
    var finBox = function () { var f = el("div", "cfp-fin"); f.appendChild(cfpBox(fin, ["", ""])); f.appendChild(el("p", null, "National Championship")); return f; };
    var finSet = fin && cfpSides(fin).filter(function (s) { return !s.tbd; }).length === 2;
    if (finSet) body.appendChild(finBox());
    var sc = el("div", "cfp-sc"), g = el("div", "cfp-g");
    ["First round", "Quarterfinals", "Semifinals", "Championship"].forEach(function (t) { g.appendChild(el("span", null, t)); });
    var tall = function (e, n) { var cell = cfpBox(e, ["", ""]); cell.style.gridRow = "span " + n; g.appendChild(cell); };
    paths.forEach(function (p, i) {
      g.appendChild(cfpBox(fr[i], [p[0] + "/" + p[1], ""]));
      g.appendChild(cfpBox(qf[i], ["", p[0] + "/" + p[1]]));
      if (i % 2 === 0) tall(sf[i / 2], 2);
      if (!i) tall(fin, 4);
    });
    sc.appendChild(g); body.appendChild(sc);
    sc.scrollLeft = CFP.x || 0; sc.addEventListener("scroll", function () { CFP.x = sc.scrollLeft; }, { passive: true });  // a redraw keeps your place
    body.appendChild(el("p", "sdg-src", "Seeds from the College Football Playoff committee and games from ESPN. Tap a game for its matchup."));
  }

  // ---- Live soccer tables (3.235.0, DJ Dec 12: "Ensure soccer tables are live, in the same way FotMob does it") ----
  // ESPN's table counts finished games only. While a league game is on, its current score is added as if it ended now
  // (win 3, draw 1), the order is worked out again (points, goal difference, goals scored, then ESPN's own order), each
  // team in play gets a dot, and a "Live" line says how many games it counts. A finished game is added only until ESPN's
  // table has it. The league's scoreboard is read once a minute while a game is on. MLS breaks ties by wins first.
  var SLV = {};
  function slvLoad(lg) {
    var c = SLV[lg], ttl = c && c.live ? 60000 : 300000;
    if (c && (c.busy || Date.now() - c.at < ttl)) return c;
    c = SLV[lg] = { at: Date.now(), busy: true, evs: c ? c.evs : null, live: c && c.live };
    rkFetch(bxApi(lg, "scoreboard")).then(function (j) {
      c.busy = false; c.at = Date.now(); if (j) c.evs = j.events || []; if (plcCheck()) liveRender();   // 136-live-places.js
      var was = c.live; c.live = (c.evs || []).some(function (e) { return brkState(e) === "in"; });
      if ((c.live || was) && (state.view !== "standings" || SDG.lg === lg)) sdgPageRedraw();
    });
    return c;
  }
  // the score check (every 10 seconds while a game is on, 040-live.js) hands its scores over, so the table moves with the goal
  function slvFeed(lg, evs) {
    if (BX_SPORT[lg] !== "soccer" || !evs.length) return;
    var c = SLV[lg] || (SLV[lg] = { at: 0, evs: [] }), ids = {}; evs.forEach(function (e) { ids[e.id] = 1; });
    c.evs = (c.evs || []).filter(function (e) { return !ids[e.id]; }).concat(evs);
    c.live = c.evs.some(function (e) { return brkState(e) === "in"; });
  }
  // The games that count on top of ESPN's table: every one in play, and one just finished that the table doesn't have yet
  // (else a team would drop back for a few minutes at full time). Told by games played: SLV_GP keeps each team's number from
  // while its game was on; a game already over when Slate opened goes by the record on the scoreboard, which counts it first.
  // Playoffs and knockout rounds never count toward a table.
  var SLV_GP = {};
  function slvCount(lg, groups) {
    var on = {}, gp = {}, n = 0;
    groups.forEach(function (gr) { gr.rows.forEach(function (r) { gp[r.id] = parseInt(r.st.gamesPlayed, 10) || 0; }); });
    ((SLV[lg] || {}).evs || []).forEach(function (e) {
      e = dhEv(lg, e); var st = brkState(e); if (st !== "in" && st !== "post" || /playoff|knockout|round|final|cup|qualif/i.test((e.season || {}).slug || "")) return;
      var comp = (e.competitions || [])[0] || {}, cs = comp.competitors || []; if (cs.length !== 2) return;
      if (cs[0].score === "") return;  // on a delay, and nothing is old enough to show yet
      if (st === "post" && !(((comp.status || {}).type || {}).completed)) return;  // postponed or abandoned: no result
      var sc = cs.map(function (x) { return parseInt(x.score && typeof x.score === "object" ? x.score.value : x.score, 10) || 0; });
      cs.forEach(function (x, i) {
        var id = String((x.team || {}).id || ""), k = e.id + "|" + id; if (!id || !(id in gp)) return;
        if (st === "in" && SLV_GP[k] == null) SLV_GP[k] = gp[id];
        if (st === "post" && Date.now() - new Date(e.date).getTime() > 6 * 3600000) return;
        var rec = String(((x.records || [])[0] || {}).summary || "").split("-").reduce(function (a, b) { return a + (Number(b) || 0); }, 0);
        if (SLV_GP[k] != null ? gp[id] > SLV_GP[k] : rec !== gp[id] + 1) return;   // the table has it already
        on[id] = { gf: sc[i], ga: sc[1 - i], live: st === "in" };
      });
    });
    var out = groups.map(function (gr) {
      var hit = gr.rows.some(function (r) { return on[r.id]; }); if (!hit) return gr;
      var rows = gr.rows.map(function (r, i) {
        var x = on[r.id], o = { id: r.id, name: r.name, short: r.short, abbr: r.abbr, note: "", st: Object.assign({}, r.st), at: i };
        if (!x) return o;
        if (x.live) n++;
        var num = function (k) { return parseInt(String(r.st[k] || "0").replace("+", ""), 10) || 0; };
        var res = x.gf > x.ga ? "w" : x.gf < x.ga ? "l" : "d";
        var w = num("wins") + (res === "w" ? 1 : 0), d = num("ties") + (res === "d" ? 1 : 0), l = num("losses") + (res === "l" ? 1 : 0);
        var gf = num("pointsFor") + x.gf, ga = num("pointsAgainst") + x.ga, gd = gf - ga;
        o.st.wins = String(w); o.st.ties = String(d); o.st.losses = String(l); o.st.gamesPlayed = String(num("gamesPlayed") + 1);
        o.st.pointsFor = String(gf); o.st.pointsAgainst = String(ga); o.st.pointDifferential = (gd > 0 ? "+" : "") + gd;
        o.st.points = String(num("points") + (res === "w" ? 3 : res === "d" ? 1 : 0)); o.st.overall = w + "-" + d + "-" + l;
        if (x.live) o.lv = res;
        return o;
      });
      var v = function (r, k) { return parseInt(String(r.st[k] || "0").replace("+", ""), 10) || 0; };
      rows.sort(function (a, b) { return v(b, "points") - v(a, "points") || (lg === "mls" ? v(b, "wins") - v(a, "wins") : 0) || v(b, "pointDifferential") - v(a, "pointDifferential") || v(b, "pointsFor") - v(a, "pointsFor") || a.at - b.at; });
      rows.forEach(function (r, i) { r.note = gr.rows[i].note; r.zc = gr.rows[i].zc; });  // the zones (Champions League places, the drop) belong to the places, not the teams
      return { name: gr.name, seeded: gr.seeded, rows: rows };
    });
    return { groups: out, n: n };
  }
  function sdgLive(lg, groups, body) {
    if (BX_SPORT[lg] !== "soccer") return groups;
    slvLoad(lg); var r = slvCount(lg, groups);
    if (r.n) { var h = el("p", "sdg-lvh"); h.appendChild(el("i")); h.appendChild(document.createTextNode("Live")); h.appendChild(el("span", null, (r.n / 2) + (r.n === 2 ? " game" : " games") + " in play counted as they stand")); body.appendChild(h); }
    return r.groups;
  }
  // once a minute while the page shows a live table, read the scores again (never while a finger is on the screen)
  setInterval(function () {
    if (state.view !== "standings" || document.hidden) return;
    var lg = SDG.lg, c = lg && SLV[lg];
    if (c && c.live && !(typeof renderHeld === "function" && renderHeld())) slvLoad(lg);
  }, 30000);

  // the classic menu's Standings row (body.html), like the menu's other pages
  (function () { var b = $("nav-standings"); if (b) b.addEventListener("click", function () { menuGo("standings"); }); })();
