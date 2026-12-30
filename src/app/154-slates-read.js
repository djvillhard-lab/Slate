  // ---------- Slate's analysis (3.314.0 as "Slate's read", renamed 3.316.0; DJ, Dec 27, 2026) ----------
  // Short lines in a live football, basketball or hockey feed, about one a minute while play is moving: what to watch for or what just changed, sometimes
  // with a call Slate then marks right or wrong. worker/read.js works out the numbers, the moments and the marks, and has Claude write the
  // sentence, once for everyone. This page only asks after a new play while it is open and on screen. Each line is its own card in the feed,
  // above the play it was written on, and stays there (DJ: "Keep the analysis in the feed as if it's its own card"). A card shows
  // once its play is on the page, so a delayed feed never gives anything away. Football, basketball and hockey
  // (NHL) are open to everyone (RD_OPEN there and here).
  var RD = {}, RD_OPEN = { football: true, bball: true, hockey: true };
  function rdOn(g) { return RD_OPEN[BX_SPORT[g.league]] != null && !g.custom && (RD_OPEN[BX_SPORT[g.league]] || isAdmin() || localStorage.getItem("slate-user") === "tester") && !!slatePass(); }
  // called with every fresh summary (feedPoll in 145): n = how many plays ESPN's summary has. Asks when that number moved (basketball at most every 10 seconds), when another phone's line was still being written, or once when nothing has happened for 100 seconds (a long stoppage)
  function rdAsk(g, ev, n) {
    if (!rdOn(g) || !ev || !n) return;
    var R = RD[g.id] || (RD[g.id] = { n: 0, at: 0, reads: [] }), now = Date.now(), over = !feedLive(g), still = false; if (R.n !== n) R.moved = now;
    if (R.off || R.busy || (R.n === n && !(R.again && now >= R.again) && !(still = !over && now - (R.moved || now) >= 100000 && R.stood !== n)) || now - R.at < (BX_SPORT[g.league] === "bball" ? 10000 : 6000)) return;
    R.busy = true; R.n = n; if (still) R.stood = n; R.at = now; R.again = 0; R.over = over;
    fetch("/api/read", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: slatePass(), ev: String(ev), path: xcPath(g, ev) }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        R.busy = false; if (!j || !j.ok) return; if (j.off) { R.off = true; return; }
        if (j.busy) R.again = Date.now() + 8000;
        var was = JSON.stringify(R.reads); R.reads = j.reads || [];
        if (JSON.stringify(R.reads) !== was && state.view === "feed" && state.feedId === g.id) renderFeed(true);
      }).then(null, function () { R.busy = false; });
  }
  function rdMark(x) { return x.r === 1 ? ["\u2713", "Right", "ok"] : x.r === -1 ? ["\u2717", "Wrong", "no"] : x.r === 0 ? ["\u2013", "No result", "nr"] : ["", "", ""]; }
  function rdDraw(body, g) {
    var R = RD[g.id], sum = FD.id === g.id ? FD.sum : null, list = body.querySelector(".fd-list"); if (!R || !sum || !list || !R.reads.length || FX.stepOn(g) || FD.scOnly || !rdOn(g)) return;
    var foot = BX_SPORT[g.league] === "football", ds = (sum.drives || {}).previous || [], cur = (sum.drives || {}).current, ord = [], at = {}, endOf = {};
    if (cur && !ds.some(function (d) { return d.id === cur.id; })) ds = ds.concat([cur]);
    // every play on the page in order, and which ones end a drive: a line written on a drive's last play is about the next drive
    if (foot) ds.forEach(function (d) { var ps = d.plays || []; ps.forEach(function (p, k) { var id = String(p.id || p.sequenceNumber); if (at[id] == null) { at[id] = ord.length; ord.push(id); } if (k === ps.length - 1 && d !== ds[ds.length - 1]) endOf[id] = 1; }); });
    else (sum.plays || []).forEach(function (p) { var id = hpPid(p); if (id && at[id] == null) { at[id] = ord.length; ord.push(id); } });
    var over = !feedLive(g), seen = R.reads.filter(function (x) { return at[x.pid] != null; }).map(function (x) { return x.r == null || (x.gpid ? at[x.gpid] != null : over) ? x : Object.assign({}, x, { r: null }); });
    if (!seen.length) return;
    var done = seen.filter(function (x) { return x.r === 1 || x.r === -1; }), cards = {}, kids = Array.prototype.slice.call(list.children);
    kids.forEach(function (c) { var id = c.getAttribute("data-id"); if (id && at[id] != null) cards[id] = c; });
    var low = Math.min.apply(null, Object.keys(cards).map(function (id) { return at[id]; }).concat([1e9]));   // the oldest play drawn: lines from before it wait for "show more"
    // each line above its play; and when a prediction is settled well after it was made, a slim row above the play that settled it (3.317.0)
    var items = seen.map(function (x, i) { return { p: x.pid, k: at[x.pid], n: 1, make: function () { return rdCard(g, x, i === seen.length - 1 ? seen : null, R); } }; });
    done.forEach(function (x) { var k = at[x.gpid]; if (k != null && k - at[x.pid] >= 6) items.push({ p: x.gpid, k: k, n: 0, res: 1, make: function () { return rdResult(x); } }); });
    items.sort(function (a, b) { return a.k - b.k || a.n - b.n; }).forEach(function (it) {
      var k = it.k; if (k < low) return;
      while (k >= low && !cards[ord[k]]) k--;   // a sub, or a play that shares another play's box: the play before it
      var to = cards[ord[k]]; if (!to) return;
      if (endOf[it.p] && !it.res) while (to.previousElementSibling && !/(^| )(fd-bar|fd-dlrow)( |$)/.test(to.previousElementSibling.className)) { var was = to; to = to.previousElementSibling; if (/(^| )fd-drive( |$)/.test(was.className)) { to = was; break; } }
      // two on the same play: the newer one sits above
      while (to.previousElementSibling && to.previousElementSibling.classList.contains("rd")) to = to.previousElementSibling;
      list.insertBefore(it.make(), to);
    });
  }
  function rdSay(x, lead) {
    var s = el("p", "rd-c"), m = rdMark(x); s.appendChild(el("i", "rd-m " + m[2], m[0])); s.appendChild(el("span", null, lead + x.say)); if (m[1]) s.appendChild(el("em", m[2], m[1])); return s;
  }
  // all = every line so far, on the newest card only: it carries the score, and a tap lists every prediction
  function rdCard(g, x, all, R) {
    var c = el("div", "rd"), h = el("p", "rd-h"); c.setAttribute("data-id", "rd-" + x.pid);
    h.appendChild(icon("sparkle")); h.appendChild(el("b", null, "Slate\u2019s analysis")); c.appendChild(h);
    c.appendChild(el("p", "rd-t", x.text)); if (x.say) c.appendChild(rdSay(x, "Prediction: "));
    var said = (all || []).filter(function (y) { return y.say; }), done = said.filter(function (y) { return y.r === 1 || y.r === -1; }), hit = done.filter(function (y) { return y.r === 1; }).length; if (!said.length || (said.length === 1 && x.say && !done.length)) return c;
    var b = el("button", "rd-sc", done.length ? "Predictions: " + hit + " of " + done.length + " right" : "Predictions so far: " + said.length); b.type = "button"; b.setAttribute("aria-expanded", R.open ? "true" : "false"); b.appendChild(el("i", "rd-ar", R.open ? "\u2303" : "\u2304"));
    b.addEventListener("click", function () { R.open = !R.open; fdKeepY(renderFeed); }); c.appendChild(b);
    if (R.open) { var l = el("div", "rd-l"); said.slice().reverse().forEach(function (y) { var o = rdSay(y, ""); if (y.r == null) o.appendChild(el("em", "nr", "Still open")); l.appendChild(o); }); c.appendChild(l); }
    return c;
  }
  function rdResult(x) {
    var c = el("div", "rd rd-res"), p = el("p", "rd-c"), m = rdMark(x); c.setAttribute("data-id", "rdr-" + x.pid);
    p.appendChild(el("i", "rd-m " + m[2], m[0])); p.appendChild(el("span", null, (x.r === 1 ? "Slate called it: " : "Slate missed: ") + x.say)); c.appendChild(p); return c;
  }
