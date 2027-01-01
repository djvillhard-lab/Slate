  // ---- Player page (3.105.0): a sheet with one player's season, last games, next game and headlines. ----
  // Everything comes from ESPN's free athlete pages (the athlete and its overview); nothing is worked out here.
  // Opened by tapping a player's picture on a Box Office card, a box score row or a Top performers row (plrTap). DJ, 3.112.2: the picture only.
  var PLR = { cache: {}, cur: null, log: {}, full: {} };
  var PLR_CSS =
    ".plr-sheet { gap: 14px; }" +
    ".plr-head { display: grid; grid-template-columns: 72px 1fr; gap: 12px; align-items: center; }" +
    ".plr-face { width: 72px; height: 72px; border-radius: 8px; background: var(--bg); overflow: hidden; display: grid; place-items: center; font: 800 22px var(--font); color: var(--muted); }" +
    ".plr-face img { width: 100%; height: 100%; object-fit: cover; object-position: top center; }" +
    ".plr-head h3 { margin: 0; font-size: 22px; line-height: 1.15; }" +
    ".plr-sub { margin: 2px 0 0; font-size: 15px; color: var(--muted); font-weight: 700; }" +
    ".plr-bio { margin: 2px 0 0; font-size: 13px; color: var(--dim); }" +
    ".plr-tiles { display: grid; grid-template-columns: repeat(var(--n, 4), 1fr); gap: 8px; }" +
    ".plr-tile { background: var(--bg); border: 1px solid var(--line); border-radius: 8px; padding: 8px 4px; text-align: center; min-width: 0; }" +
    ".plr-tile b { display: block; font: 800 20px var(--font); font-stretch: 78%; }" +
    ".plr-tile span { display: block; font-size: 12px; color: var(--muted); font-weight: 700; font-stretch: 68%; }" +
    ".plr-tile i { display: block; font-style: normal; font-size: 12px; color: var(--dim); }" +
    ".plr-h { margin: 4px 0 0; font: 800 15px var(--font); font-stretch: 112%; }" +
    ".plr-h span { font-weight: 700; color: var(--dim); font-size: 13px; margin-left: 6px; }" +
    ".plr-sc { overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid var(--line); border-radius: 8px; }" +
    ".plr-t { border-collapse: collapse; width: 100%; font-size: 14px; white-space: nowrap; }" +
    ".plr-t th { font-size: 12px; color: var(--muted); font-weight: 700; text-align: right; padding: 8px 8px 6px; }" +
    ".plr-t td { text-align: right; padding: 8px; border-top: 1px solid var(--line); font-variant-numeric: tabular-nums; }" +
    ".plr-t th:first-child, .plr-t td:first-child { text-align: left; position: sticky; left: 0; background: var(--card); font-weight: 700; }" +
    ".plr-t td.w { color: var(--muted); }" +
    ".plr-next { margin: 0; font-size: 15px; }" +
    ".plr-next b { color: var(--muted); font-weight: 700; margin-right: 6px; }" +
    ".plr-news { display: grid; }" +
    ".plr-news a { display: block; padding: 10px 0; min-height: 44px; box-sizing: border-box; border-top: 1px solid var(--line); color: var(--ink); text-decoration: none; font-size: 15px; font-weight: 700; }" +
    ".plr-news a:first-child { border-top: 0; }" +
    ".plr-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }" +
    ".plr-btns button { min-height: 44px; border-radius: 8px; border: 1.5px solid var(--line); background: var(--bg); color: var(--ink); font: 800 15px var(--font); }" +
    ".plr-msg { margin: 0; color: var(--muted); font-size: 15px; }" +
    ".plr-src { margin: 0; font-size: 12px; color: var(--dim); }" +
    ".plr-tap { cursor: pointer; }" +
    // 3.117.0: Follow sits top right of the sheet, beside the name; accent fill = following (DESIGN.md: accent = selected)
    ".plr-head.has-fol { grid-template-columns: 72px 1fr auto; }" +
    ".plr-fol { align-self: start; min-height: 44px; padding: 0 12px; border-radius: 8px; border: 1.5px solid var(--line); background: var(--bg); color: var(--ink); font: 800 15px var(--font); display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }" +
    ".plr-cmp { margin-left: auto; } .plr-bar:has(.plr-cmp) { gap: 8px; } .plr-cmp:has(+ .plr-fol[aria-pressed=true]) svg { display: none; }" +  // "Following" is wider: the icon makes room
    ".plr-fol svg { width: 18px; height: 18px; flex: none; }" +
    ".plr-fol[aria-pressed=true] { background: var(--accent-fill); border-color: var(--accent-fill); color: var(--on-accent); }" +
    ".plr-more { min-height: 44px; border-radius: 8px; border: 1.5px solid var(--line); background: var(--bg); color: var(--ink); font: 800 15px var(--font); width: 100%; }" +
    ".plr-t tr.sum td { font-weight: 800; }" +
    // 3.121.1 (Drew's feedback, DJ's call): an X top left closes the sheet from anywhere; it stays put while the sheet scrolls
    // Follow moved up into the same bar, top right, so the name gets the full width under them
    ".plr-bar { position: sticky; top: -16px; z-index: 2; display: flex; justify-content: space-between; align-items: center; gap: 12px; margin: -16px -16px 0; padding: 12px 16px 8px; background: var(--card); }" +
    ".plr-x { flex: none; width: 44px; height: 44px; border-radius: 8px; border: 1.5px solid var(--line); background: var(--card); color: var(--ink); display: grid; place-items: center; padding: 0; }" +
    ".plr-x svg { width: 20px; height: 20px; }";
  (function () { var st = document.createElement("style"); st.id = "plr-css"; st.textContent = PLR_CSS; document.head.appendChild(st); })();

  function plrGet(url) { return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function plrLoad(p) {
    var key = p.lg + "|" + p.id, c = PLR.cache[key];
    if (c && (c.busy || (c.done && Date.now() - c.at < 600000))) return c;
    c = PLR.cache[key] = { at: Date.now(), busy: true, a: c ? c.a : null, o: c ? c.o : null };
    var base = "https://site.api.espn.com/apis/common/v3/sports/" + bxBase(p.lg) + "/athletes/" + encodeURIComponent(p.id);
    Promise.all([plrGet(base), plrGet(base + "/overview")]).then(function (r) {
      c.busy = false; c.done = true; c.at = Date.now();
      if (r[0] && r[0].athlete) c.a = r[0].athlete; if (r[1]) c.o = r[1];
      c.failed = !c.a && !c.o;
      if (PLR.cur && PLR.cur.lg + "|" + PLR.cur.id === key) plrDraw();
    });
    return c;
  }
  function plrSheet() {
    var bd = document.getElementById("sheet-plr"); if (bd) return bd;
    bd = el("div", "sheet-backdrop"); bd.id = "sheet-plr";
    bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "plr-title");
    bd.addEventListener("click", function (e) { if (e.target === bd) plrClose(); });
    document.body.appendChild(bd); return bd;
  }
  function plrClose() { var bd = document.getElementById("sheet-plr"); if (bd) bd.classList.remove("open"); PLR.cur = null; }
  // Back (the floating button, the app's strip, a swipe) closes an open player page before anything else: goBack asks here first
  function plrBack() { var bd = document.getElementById("sheet-plr"); if (!bd || !bd.classList.contains("open")) return false; plrClose(); return true; }
  // p: { id (ESPN athlete id), lg (Slate league key), name }
  function openPlayer(p) {
    if (!p || !p.id || !bxBase(p.lg)) return;
    PLR.cur = { id: String(p.id), lg: p.lg, name: p.name || "" };
    plrLoad(PLR.cur); plrDraw(); plrSheet().classList.add("open");
  }
  // makes a node open the player's page; does nothing for a row with no ESPN id
  function plrTap(node, p) {
    if (!node || !p || !p.id || !bxBase(p.lg)) return node;
    node.classList.add("plr-tap"); node.setAttribute("role", "button"); node.tabIndex = 0;
    node.setAttribute("aria-label", (p.name || "Player") + ", player page");
    var go = function (e) { if (e.target && e.target.closest && e.target.closest("a, button") && e.target.closest("a, button") !== node) return; e.stopPropagation(); openPlayer(p); };
    node.addEventListener("click", go);
    node.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(e); } });
    return node;
  }
  function plrTable(head, rows) {
    var sc = el("div", "plr-sc"), t = el("table", "plr-t"), hr = el("tr");
    head.forEach(function (h) { hr.appendChild(el("th", null, h)); });
    var th = el("thead"); th.appendChild(hr); t.appendChild(th);
    var tb = el("tbody");
    rows.forEach(function (r) { var tr = el("tr"); if (r.sum) tr.className = "sum"; r.forEach(function (v, i) { var td = el("td", null, v == null || v === "" ? "–" : String(v)); if (i === 1 && r.wl) td.className = "w"; tr.appendChild(td); }); tb.appendChild(tr); });
    t.appendChild(tb); sc.appendChild(t); return sc;
  }
  function plrDay(iso) { var d = new Date(iso); if (isNaN(d)) return ""; return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  function plrWhen(iso) { var d = new Date(iso); if (isNaN(d)) return ""; return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }
  // ---- following a player (3.117.0): saved with the settings (state.players, the same list Box Office's ★ tab reads) and
  // sent to the alert settings (prefs/notify players), so the server can alert when their game starts and with their final line
  function plrFollowing(P) { return isFavPlayer(P.id, P.lg); }
  function plrFollow(P, a) {
    var list = (state.players || []).filter(function (x) { return x && !(String(x.id) === String(P.id) && x.lg === P.lg); }), on = list.length === (state.players || []).length;
    var nm = a.displayName || P.name || "Player";
    if (on) list.push({ id: String(P.id), name: nm, lg: P.lg, team: plrTeam(a).abbreviation || "", teamName: plrTeam(a).displayName || "" });
    state.players = list.slice(-40);
    rulesChanged(); plrDraw();  // his team's games go on (or off) the slate right away (3.295.0)
    toast(on ? "Following " + nm + ". Their games now come with alerts" + (state.rules && state.rules.players === false ? "." : " and go on your slate.") : "Stopped following " + nm + ".");
  }
  // ESPN keeps a released or retired player's last team on his page: he has no team then
  function plrTeam(a) { return /^(free-agent|inactive|retired)$/.test(((a || {}).status || {}).type || "") ? {} : (a || {}).team || {}; }
  // 3.295.0: a followed player's team is saved when you follow him, and a trade would leave the wrong team's games on your
  // slate. So each player's team is checked again once a day, when the app opens (national teams stay as picked)
  function plrTeamsFresh() {
    if (!slatePass() || !state.settingsLoaded) return;
    var KEY = "slate-plteam", at = {}, now = Date.now(); try { at = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
    var due = (state.players || []).filter(function (p) { return p && p.id && p.lg !== "intl" && bxBase(p.lg) && !(now - (at[p.lg + "|" + p.id] || 0) < 86400000); });
    if (!due.length) return;
    Promise.all(due.map(function (p) {
      return plrGet("https://site.api.espn.com/apis/common/v3/sports/" + bxBase(p.lg) + "/athletes/" + encodeURIComponent(p.id)).then(function (j) { return j && j.athlete ? { p: p, t: plrTeam(j.athlete) } : null; });
    })).then(function (got) {
      var ch = false, keep = {};
      got.forEach(function (x) {
        if (!x) return; at[x.p.lg + "|" + x.p.id] = now;
        var ab = x.t.abbreviation || "", nm = x.t.displayName || "";
        state.players = (state.players || []).map(function (p) {
          if (String(p.id) !== String(x.p.id) || p.lg !== x.p.lg || ((p.team || "") === ab && (p.teamName || "") === nm)) return p;
          ch = true; return Object.assign({}, p, { team: ab, teamName: nm });
        });
      });
      (state.players || []).forEach(function (p) { var k = p.lg + "|" + p.id; if (at[k]) keep[k] = at[k]; });
      try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch (e) {}
      if (ch) rulesChanged();
    });
  }
  // the whole season's games, from ESPN's game log (the overview only has the last five)
  function plrLoadLog(P) {
    var key = P.lg + "|" + P.id, c = PLR.log[key];
    if (c && (c.busy || (c.done && Date.now() - c.at < 600000))) return c;
    c = PLR.log[key] = { at: Date.now(), busy: true, d: c ? c.d : null };
    plrGet("https://site.api.espn.com/apis/common/v3/sports/" + bxBase(P.lg) + "/athletes/" + encodeURIComponent(P.id) + "/gamelog").then(function (j) {
      c.busy = false; c.done = true; c.at = Date.now(); if (j && j.seasonTypes) c.d = j; c.failed = !c.d;
      if (PLR.cur && PLR.cur.lg + "|" + PLR.cur.id === key) plrDraw();
    });
    return c;
  }
  function plrFullLog(sh, P) {
    var c = plrLoadLog(P);
    if (c.busy && !c.d) { sh.appendChild(el("p", "plr-msg", "Loading the game log from ESPN…")); return; }
    var d = c.d; if (!d) { sh.appendChild(el("p", "plr-msg", "ESPN has no game log for this player right now.")); return; }
    var evs = d.events || {}, labels = d.labels || [], any = false;
    (d.seasonTypes || []).forEach(function (st) {
      var seen = {}, list = [];
      (st.categories || []).forEach(function (cat) { if (cat.type && cat.type !== "event") return; (cat.events || []).forEach(function (e) { if (e && e.eventId && !seen[e.eventId]) { seen[e.eventId] = 1; list.push(e); } }); });
      if (!list.length) return;
      list.sort(function (x, y) { return Date.parse((evs[y.eventId] || {}).gameDate || 0) - Date.parse((evs[x.eventId] || {}).gameDate || 0); });
      var rows = list.map(function (e) {
        var ev = evs[e.eventId] || {}, opp = (ev.opponent || {}).abbreviation || "";
        var r = [plrDay(ev.gameDate) + (opp ? " " + (ev.atVs || "vs") + " " + opp : ""), [ev.gameResult, ev.score].filter(Boolean).join(" ")].concat(e.stats || []); r.wl = 1; return r;
      });
      // ESPN's own season averages and totals for this part of the season, under the games
      ((st.summary || {}).stats || []).forEach(function (x) { if ((x.stats || []).length) { var r = [x.displayName || "", ""].concat(x.stats); r.sum = 1; rows.push(r); } });
      var gh = el("h4", "plr-h", String(st.displayName || "Games").replace(/ Stats$/i, "")); gh.appendChild(el("span", null, list.length + " game" + (list.length === 1 ? "" : "s"))); sh.appendChild(gh);
      sh.appendChild(plrTable(["Game", "Result"].concat(labels), rows)); any = true;
    });
    if (!any) sh.appendChild(el("p", "plr-msg", "No games this season yet."));
  }
  function plrDraw() {
    var P = PLR.cur; if (!P) return;
    var bd = plrSheet(), c = PLR.cache[P.lg + "|" + P.id] || {}, a = c.a || {}, o = c.o || {};
    var sh = el("div", "sheet plr-sheet");
    var xb = el("button", "plr-x"); xb.type = "button"; xb.setAttribute("aria-label", "Close");
    xb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    xb.addEventListener("click", plrClose);
    var bar = el("div", "plr-bar"); bar.appendChild(xb); sh.appendChild(bar);
    if (lsLeagues().indexOf(P.lg) !== -1) {  // 4.58.0 (DJ: yes to a Compare button here): Compare players with him already picked
      var cmb = el("button", "plr-fol plr-cmp"); cmb.type = "button"; cmb.innerHTML = CMP_ICON; cmb.appendChild(document.createTextNode("Compare")); cmb.setAttribute("aria-label", "Compare " + (a.displayName || P.name || "this player") + " with another player");
      cmb.addEventListener("click", function () { compareWith({ id: P.id, lg: P.lg, name: a.displayName || P.name || "This player" }); }); bar.appendChild(cmb);
    }
    // who he is
    var head = el("div", "plr-head"), face = el("div", "plr-face"), nm = a.displayName || P.name || "Player";
    var ini = nm.split(" "); face.textContent = ((ini[0] || "")[0] || "") + ((ini.length > 1 ? ini[ini.length - 1] : "")[0] || "");
    var src = (a.headshot || {}).href;
    if (src) { var im = document.createElement("img"); im.alt = ""; im.src = safeUrl(src); im.addEventListener("error", function () { im.remove(); }); im.addEventListener("load", function () { face.textContent = ""; face.appendChild(im); }); }
    head.appendChild(face);
    var hm = el("div"), h = el("h3", null, nm); h.id = "plr-title"; hm.appendChild(h);
    var team = (a.team || {}).displayName || "", pos = (a.position || {}).abbreviation || "", jer = a.displayJersey || (a.jersey ? "#" + a.jersey : "");
    var sub = [team, pos, jer].filter(Boolean).join(" · "); if (sub) hm.appendChild(el("p", "plr-sub", sub));
    var bio = [a.displayHeight, a.displayWeight, a.age ? "Age " + a.age : "", a.displayExperience].filter(Boolean).join(" · "); if (bio) hm.appendChild(el("p", "plr-bio", bio));
    head.appendChild(hm);
    if (state.isOwner) {  // a signed-in profile (follows are saved with its settings and alerts)
      var fol = plrFollowing(P), fb = el("button", "plr-fol"); fb.type = "button"; fb.setAttribute("aria-pressed", fol ? "true" : "false");
      fb.appendChild(icon(fol ? "star" : "star-o")); fb.appendChild(document.createTextNode(fol ? "Following" : "Follow"));
      fb.setAttribute("aria-label", (fol ? "Following " : "Follow ") + nm);
      fb.addEventListener("click", function () { plrFollow(P, a); });
      bar.appendChild(fb);
    }
    sh.appendChild(head);

    if (c.busy && !c.a && !c.o) sh.appendChild(el("p", "plr-msg", "Loading from ESPN…"));
    else if (c.failed) sh.appendChild(el("p", "plr-msg", "ESPN has no page for this player right now."));

    // the headline numbers ESPN picks for him, with his league rank when ESPN gives one
    var sm = a.statsSummary || {}, tiles = (sm.statistics || []).slice(0, 4);
    if (tiles.length) {
      var hh = el("h4", "plr-h", "Season"); if (sm.displayName) hh.appendChild(el("span", null, String(sm.displayName).replace(/ stats$/i, ""))); sh.appendChild(hh);
      var tw = el("div", "plr-tiles"); tw.style.setProperty("--n", tiles.length);
      tiles.forEach(function (s) { var t = el("div", "plr-tile"); t.appendChild(el("b", null, s.displayValue || "–")); t.appendChild(el("span", null, s.shortDisplayName || s.abbreviation || "")); if (s.rankDisplayValue) t.appendChild(el("i", null, s.rankDisplayValue)); t.title = s.displayName || ""; tw.appendChild(t); });
      sh.appendChild(tw);
    }
    // the full season lines (this season, career and so on), as ESPN lists them
    var st = o.statistics || {}, labels = st.labels || [], splits = (st.splits || []).filter(function (x) { return x && (x.stats || []).length && !/project/i.test(x.displayName || ""); });   // ESPN's "Projected" row is a forecast, not a stat, so it's left out
    if (labels.length && splits.length) {
      sh.appendChild(el("h4", "plr-h", "Season lines"));
      sh.appendChild(plrTable([""].concat(labels), splits.map(function (x) { return [x.displayName || ""].concat(x.stats); })));
    }
    // his last games, or the whole season's once Full game log is open
    var gl = o.gameLog || {}, evs = gl.events || {}, full = !!PLR.full[P.lg + "|" + P.id];
    if (full) plrFullLog(sh, P);
    else (gl.statistics || []).forEach(function (grp, gi) {
      var rows = (grp.events || []).map(function (e) {
        var ev = evs[e.eventId] || {}, opp = (ev.opponent || {}).abbreviation || "";
        var r = [plrDay(ev.gameDate) + (opp ? " " + (ev.atVs || "vs") + " " + opp : ""), [ev.gameResult, ev.score].filter(Boolean).join(" ")].concat(e.stats || []); r.wl = 1; return r;
      });
      if (!rows.length) return;
      var gh = el("h4", "plr-h", gi ? String(grp.displayName || "") : "Last " + rows.length + " games");
      if (!gi && (gl.statistics || []).length > 1 && grp.displayName) gh.appendChild(el("span", null, grp.displayName));
      sh.appendChild(gh);
      sh.appendChild(plrTable(["Game", "Result"].concat(grp.labels || []), rows));
    });
    if (c.a || c.o) {
      var mb = el("button", "plr-more", full ? "Show the last 5 games only" : "Full game log"); mb.type = "button";
      mb.addEventListener("click", function () { var k = P.lg + "|" + P.id; PLR.full[k] = !PLR.full[k]; plrDraw(); });
      sh.appendChild(mb);
    }
    // what's next
    var nx = (((o.nextGame || {}).league || {}).events || [])[0];
    if (nx && nx.date) { var np = el("p", "plr-next"); np.appendChild(el("b", null, "Next")); np.appendChild(document.createTextNode((nx.shortName || nx.name || "") + " · " + plrWhen(nx.date))); sh.appendChild(np); }
    // written stories about him (no video clips)
    var news = (o.news || []).filter(function (n) { return n && n.headline && n.type !== "Media" && ((n.links || {}).web || {}).href; }).slice(0, 3);
    if (news.length) {
      sh.appendChild(el("h4", "plr-h", "Headlines"));
      var nw = el("div", "plr-news");
      news.forEach(function (n) { var l = el("a", null, n.headline); l.href = safeUrl(n.links.web.href); l.target = "_blank"; l.rel = "noopener"; nw.appendChild(l); });
      sh.appendChild(nw);
    }
    if (c.a || c.o) sh.appendChild(el("p", "plr-src", "From ESPN."));
    var btns = el("div", "plr-btns");
    if (team) { var tb = el("button", null, "Team page"); tb.type = "button"; tb.addEventListener("click", function () { var lg = P.lg; plrClose(); openTeam(team, lg); }); btns.appendChild(tb); }
    var cb = el("button", null, "Close"); cb.type = "button"; cb.addEventListener("click", plrClose); btns.appendChild(cb);
    if (!team) btns.style.gridTemplateColumns = "1fr";
    sh.appendChild(btns);
    var top = (bd.firstChild && bd.firstChild.scrollTop) || 0;
    bd.textContent = ""; bd.appendChild(sh); sh.scrollTop = top;
  }
