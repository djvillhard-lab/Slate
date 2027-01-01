  // ---------- Slate's analysis (3.314.0 as "Slate's read", renamed 3.316.0; DJ, Dec 27, 2026) ----------
  // Short lines in a live football, basketball or hockey feed: smart analysis of this game (what is working, what changed, who is driving it, what to watch
  // for), with a fun fact, a mark within reach or an earlier meeting now and then. No predictions (DJ, Dec 30, 2026). worker/read.js works out the
  // numbers and the moments, and has Claude write the sentence, once for everyone. This page only asks after a new play while it is open and on screen.
  // Each line is its own card in the feed, above the play it was written on, and stays there (DJ: "Keep the analysis in the feed as if it's its own card").
  // A card shows once its play is on the page, so a delayed feed never gives anything away. Football, basketball, hockey
  // (NHL) and soccer are open to everyone (RD_OPEN there and here).
  var RD = {}, RD_OPEN = { football: true, bball: true, hockey: true, soccer: true };
  function rdOn(g) { return RD_OPEN[BX_SPORT[g.league]] != null && !g.custom && (RD_OPEN[BX_SPORT[g.league]] || isAdmin() || localStorage.getItem("slate-user") === "tester") && !!slatePass(); }
  // called with every fresh summary (feedPoll in 145): n = how many plays ESPN's summary has. Asks when that number moved (basketball at most every 10 seconds), when another phone's line was still being written, or once when nothing has happened for 100 seconds (a long stoppage)
  function rdAsk(g, ev, n) {
    if (BX_SPORT[g.league] === "soccer") n = (((bx.live[g.id] || {}).sum || {}).commentary || []).filter(function (c) { return !c.fast; }).length;
    if (!rdOn(g) || !ev || !n) return; var pz = rdScore((bx.live[g.id] || {}).sum); if (pz) n += "|" + pz;   // a score ESPN corrects without a new play counts as news too
    var R = RD[g.id] || (RD[g.id] = { n: 0, at: 0, reads: [] }), now = Date.now(), over = !feedLive(g), still = false; if (R.n !== n) R.moved = now;
    if (R.off || R.busy || (R.n === n && !(R.again && now >= R.again) && !(still = !over && now - (R.moved || now) >= 100000 && R.stood !== n)) || now - R.at < (BX_SPORT[g.league] === "bball" ? 10000 : 6000)) return;
    R.busy = true; R.n = n; if (still) R.stood = n; R.at = now; R.again = 0; R.over = over; rdSend(g, ev, R);
  }
  function rdSend(g, ev, R, core) {
    fetch("/api/read", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: slatePass(), ev: String(ev), path: xcPath(g, ev), core: core }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.core && !core) return rdSend(g, ev, R, rdCore(g, ev));   // soccer: a line is due, and the server can't read ESPN's full feed itself
        R.busy = false; if (!j || !j.ok) return; if (j.off) { R.off = true; return; }
        if (j.busy) R.again = Date.now() + 8000;
        var was = JSON.stringify(R.reads); R.reads = j.reads || [];
        if (JSON.stringify(R.reads) !== was && state.view === "feed" && state.feedId === g.id) renderFeed(true);
      }).then(null, function () { R.busy = false; });
  }
  // ESPN's full feed (SCC, 151-soccer-detail.js) as rows of numbers, in the order of CORE_TY in worker/read-soccer.js. None: the line is built on the commentary alone
  var RD_TY = "pass,ball touch,out,clear,throw in,cross,take on,tackle,aerial,free kick,foul,interception,save,goal kick,blocked pass,dispossessed,corner awarded,shot,goal,offside,claim,punch,smother,keeper sweeper,other".split(",");
  function rdCore(g, ev) {
    var C = SCC[ev], side = {}, out = [], n = function (v) { return typeof v === "number" ? Math.round(v * 10) / 10 : null; }; if (!C || !C.all) return out;
    (((((bx.live[g.id] || {}).sum || {}).header || {}).competitions || [])[0] || {}).competitors.forEach(function (k) { side[String((k.team || {}).id || k.id)] = k.homeAway === "home" ? 0 : 1; });
    C.ids.forEach(function (id) { var p = C.by[id], ty = String((p.type || {}).text || "").toLowerCase(), w = Date.parse(p.wallclock || ""), t = side[String((p.team || {}).id || "")]; if (!w || /^(assist|assists shot|attempted tackle|shield ball opp)$/.test(ty)) return;
      ty = /^(goal$|goal - |own goal|penalty - scored)/.test(ty) ? "goal" : /^(shot |penalty - )/.test(ty) ? "shot" : ty; var k = RD_TY.indexOf(ty);
      out.push([Number(id) || 0, k < 0 ? RD_TY.length - 1 : k, t == null ? -1 : t, Number((((p.participants || [])[0] || {}).athlete || {}).id) || 0, n(p.fieldPositionX), n(p.fieldPositionY), n(p.fieldPosition2X), n(p.fieldPosition2Y), Math.round(w / 1000), Number((p.period || {}).number) || 0]); });
    return out;
  }
  function rdScore(sum) { var l = []; (((((sum || {}).header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (c) { l.push(c.score); }); return l.join("-"); }
  // what kind of line it is, on the right of its card (KINDS in worker/read-fun.js)
  var RD_KIND = { watch: "\ud83d\udc40 Watch for", fun: "\ud83d\udca1 Fun fact", stat: "\ud83d\udcca By the numbers", flow: "\ud83d\udd04 How it\u2019s going", near: "\ud83c\udfaf Within reach", vs: "\ud83d\udcc5 Earlier meeting", form: "\ud83d\udcc8 Coming in" };
  function rdDraw(body, g) {
    var R = RD[g.id], sum = FD.id === g.id ? FD.sum : null, list = body.querySelector(".fd-list"); if (!R || !sum || !list || !R.reads.length || FX.stepOn(g) || FD.scOnly || !rdOn(g)) return;
    var foot = BX_SPORT[g.league] === "football", ds = (sum.drives || {}).previous || [], cur = (sum.drives || {}).current, ord = [], at = {}, endOf = {}, sdOf = {}, wait = {}, typ = {}, dsd = {}, pts = {}; ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).forEach(function (c) { sdOf[String((c.team || {}).id || c.id)] = c.homeAway; });
    if (cur && !ds.some(function (d) { return d.id === cur.id; })) ds = ds.concat([cur]);
    // every play on the page in order, and which ones end a drive. A line written on a drive's last play stays on that play when it is about that team or both (4.43.0); about the other team, it is for the next
    // drive: it goes above this one's heading, and waits until the next one has begun (DJ liked it there, Dec 31, 2026)
    if (foot) ds.forEach(function (d) { var ps = d.plays || []; ps.forEach(function (p, k) { var id = String(p.id || p.sequenceNumber); if (at[id] == null) { at[id] = ord.length; ord.push(id); typ[id] = (p.type || {}).text; if (p.awayScore != null) pts[id] = p.awayScore + "-" + p.homeScore; dsd[id] = sdOf[String((d.team || {}).id || "")] || ""; } if (k === ps.length - 1) { var sd = sdOf[String((d.team || {}).id || "")]; if (d !== ds[ds.length - 1]) endOf[id] = sd || 1; else if (d.displayResult) wait[id] = sd; } }); });
    else if (BX_SPORT[g.league] === "soccer") (sum.commentary || []).forEach(function (c) { var id = String((c.play || {}).id || ""); if (id && at[id] == null) { at[id] = ord.length; ord.push(id); } });
    else (sum.plays || []).forEach(function (p) { var id = hpPid(p); if (id && at[id] == null) { at[id] = ord.length; ord.push(id); if (p.awayScore != null) pts[id] = p.awayScore + "-" + p.homeScore; } });
    // 4.45.1 (DJ): a line about the score (x.s, the score it was written on) is hidden when ESPN has changed that play's score since, here or on the server, and asked for again
    var off = function (x) { if (!x.s || !pts[x.pid] || pts[x.pid] === x.s) return false; var w = R.fix || (R.fix = {}); w[x.pid] = (w[x.pid] || 0); if (w[x.pid] < 4 && !R.again) { w[x.pid]++; R.again = Date.now() + 6000; } return true; };
    var seen = R.reads.filter(function (x) { return at[x.pid] != null && !off(x) && !(wait[x.pid] && /^(away|home)$/.test(x.t) && x.t !== wait[x.pid] && !/^End /i.test(typ[x.pid] || "")); });
    if (!seen.length) return;
    // soccer's cards go by p<play> or c<place in the commentary>
    var sid = null; if (BX_SPORT[g.league] === "soccer") { sid = {}; (sum.commentary || []).forEach(function (c, i) { var id = String((c.play || {}).id || ""); if (id) { sid["p" + id] = id; sid["c" + (c.sequence != null ? c.sequence : i)] = id; } }); }
    var cards = {}, kids = Array.prototype.slice.call(list.children);
    kids.forEach(function (c) { var id = c.getAttribute("data-id"); if (id && at[id] == null && sid) { id = sid[id] || ""; } if (id && at[id] != null) cards[id] = c; });
    var low = Math.min.apply(null, Object.keys(cards).map(function (id) { return at[id]; }).concat([1e9]));   // the oldest play drawn: lines from before it wait for "show more"
    // each line above its play
    seen.map(function (x) { return { p: x.pid, k: at[x.pid], x: x }; }).sort(function (a, b) { return a.k - b.k; }).forEach(function (it) {
      var k = it.k; if (k < low) return;
      while (k >= low && !cards[ord[k]]) k--;   // a sub, or a play that shares another play's box: the play before it
      var to = cards[ord[k]]; if (!to) return;
      // 4.41.3: the halftime card already stands above its drive's heading, so its line stays on it. It used to climb over the whole next drive and sit at the top
      if (endOf[it.p] && it.x.t && it.x.t !== "both" && it.x.t !== endOf[it.p] && !to.classList.contains("fd-qend")) while (to.previousElementSibling && !/(^| )(fd-bar|fd-dlrow)( |$)/.test(to.previousElementSibling.className)) { var was = to; to = to.previousElementSibling; if (/(^| )fd-drive( |$)/.test(was.className)) { to = was; break; } }
      // two on the same play: the newer one sits above
      while (to.previousElementSibling && to.previousElementSibling.classList.contains("rd")) to = to.previousElementSibling;
      // inside a football drive, a light touch of that drive's color (DJ); none on the halftime card or in the other sports
      var sd = dsd[it.p]; if (to.classList.contains("fd-qend")) sd = ""; else if (endOf[it.p] && it.x.t !== endOf[it.p] && /^(away|home)$/.test(it.x.t)) sd = it.x.t;
      if (/^(away|home)$/.test(it.x.t) && it.x.t !== sd) sd = "";   // about the other team: that drive's color would mislead
      list.insertBefore(rdCard(it.x, sd ? fdTint(g, sd) : ""), to);
    });
  }
  // 4.43.0 (DJ): Slate's hammer on every card, never a team's logo or color, but for the light drive color in football. The words name the team
  function rdCard(x, tint) {
    var c = el("div", "rd"), h = el("p", "rd-h"); c.setAttribute("data-id", "rd-" + x.pid); if (tint) { c.classList.add("rd-dr"); c.style.setProperty("--rd1", tint); }
    var hm = $("brand-l").cloneNode(true); hm.removeAttribute("id"); hm.removeAttribute("class"); h.appendChild(hm); h.appendChild(el("b", null, "Slate\u2019s analysis")); if (RD_KIND[x.k]) h.appendChild(el("span", "rd-k", RD_KIND[x.k])); c.appendChild(h);
    c.appendChild(el("p", "rd-t", x.text)); return c;
  }
