  // ---------- Slate's analysis (3.314.0 as "Slate's read", renamed 3.316.0; DJ, Dec 27, 2026) ----------
  // Short lines in a live football, basketball or hockey feed: smart analysis of this game (what is working, what changed, who is driving it, what to watch
  // for), with a fun fact, a mark within reach or an earlier meeting now and then. No predictions (DJ, Dec 30, 2026). worker/read.js works out the
  // numbers and the moments, and has Claude write the sentence, once for everyone. This page only asks after a new play while it is open and on screen.
  // Each line is its own card in the feed, above the play it was written on, and stays there (DJ: "Keep the analysis in the feed as if it's its own card").
  // A card shows once its play is on the page, so a delayed feed never gives anything away. Football, basketball and hockey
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
  // what kind of line it is, on the right of its card (KINDS in worker/read-fun.js)
  var RD_KIND = { watch: "\ud83d\udc40 Watch for", fun: "\ud83d\udca1 Fun fact", stat: "\ud83d\udcca By the numbers", flow: "\ud83d\udd04 How it\u2019s going", near: "\ud83c\udfaf Within reach", vs: "\ud83d\udcc5 Earlier meeting", form: "\ud83d\udcc8 Coming in" };
  function rdDraw(body, g) {
    var R = RD[g.id], sum = FD.id === g.id ? FD.sum : null, list = body.querySelector(".fd-list"); if (!R || !sum || !list || !R.reads.length || FX.stepOn(g) || FD.scOnly || !rdOn(g)) return;
    var foot = BX_SPORT[g.league] === "football", ds = (sum.drives || {}).previous || [], cur = (sum.drives || {}).current, ord = [], at = {}, endOf = {};
    if (cur && !ds.some(function (d) { return d.id === cur.id; })) ds = ds.concat([cur]);
    // every play on the page in order, and which ones end a drive: a line written on a drive's last play is about the next drive
    if (foot) ds.forEach(function (d) { var ps = d.plays || []; ps.forEach(function (p, k) { var id = String(p.id || p.sequenceNumber); if (at[id] == null) { at[id] = ord.length; ord.push(id); } if (k === ps.length - 1 && d !== ds[ds.length - 1]) endOf[id] = 1; }); });
    else (sum.plays || []).forEach(function (p) { var id = hpPid(p); if (id && at[id] == null) { at[id] = ord.length; ord.push(id); } });
    var seen = R.reads.filter(function (x) { return at[x.pid] != null; });
    if (!seen.length) return;
    var cards = {}, kids = Array.prototype.slice.call(list.children);
    kids.forEach(function (c) { var id = c.getAttribute("data-id"); if (id && at[id] != null) cards[id] = c; });
    var low = Math.min.apply(null, Object.keys(cards).map(function (id) { return at[id]; }).concat([1e9]));   // the oldest play drawn: lines from before it wait for "show more"
    // each line above its play
    seen.map(function (x) { return { p: x.pid, k: at[x.pid], x: x }; }).sort(function (a, b) { return a.k - b.k; }).forEach(function (it) {
      var k = it.k; if (k < low) return;
      while (k >= low && !cards[ord[k]]) k--;   // a sub, or a play that shares another play's box: the play before it
      var to = cards[ord[k]]; if (!to) return;
      // 4.41.3: the halftime card already stands above its drive's heading, so its line stays on it. It used to climb over the whole next drive and sit at the top
      if (endOf[it.p] && !to.classList.contains("fd-qend")) while (to.previousElementSibling && !/(^| )(fd-bar|fd-dlrow)( |$)/.test(to.previousElementSibling.className)) { var was = to; to = to.previousElementSibling; if (/(^| )fd-drive( |$)/.test(was.className)) { to = was; break; } }
      // two on the same play: the newer one sits above
      while (to.previousElementSibling && to.previousElementSibling.classList.contains("rd")) to = to.previousElementSibling;
      list.insertBefore(rdCard(it.x), to);
    });
  }
  function rdCard(x) {
    var c = el("div", "rd"), h = el("p", "rd-h"); c.setAttribute("data-id", "rd-" + x.pid);
    h.appendChild(icon("sparkle")); h.appendChild(el("b", null, "Slate\u2019s analysis")); if (RD_KIND[x.k]) h.appendChild(el("span", "rd-k", RD_KIND[x.k])); c.appendChild(h);
    c.appendChild(el("p", "rd-t", x.text)); return c;
  }
