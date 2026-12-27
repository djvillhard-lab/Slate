  // ---------- Slate's read (3.314.0, DJ, Dec 27, 2026) ----------
  // One short line above the newest play of a live football game: what to watch for or what just changed, sometimes with a call Slate then
  // marks right or wrong. worker/read.js works out the numbers, the moments and the marks, and has Claude write the sentence, once for
  // everyone. This page only asks after a new play while it is open and on screen, and shows what comes back. A line shows
  // once its play is on the page, so a delayed feed never gives anything away. For now only DJ's account (RD_ALL there and here).
  var RD = {}, RD_ALL = false;
  function rdOn(g) { return BX_SPORT[g.league] === "football" && !g.custom && (RD_ALL || isAdmin() || localStorage.getItem("slate-user") === "tester") && !!slatePass(); }
  // called with every fresh summary (feedPoll in 145): n = how many plays ESPN's summary has. Asks when that number moved, or when another phone's line was still being written
  function rdAsk(g, ev, n) {
    if (!rdOn(g) || !ev || !n) return;
    var R = RD[g.id] || (RD[g.id] = { n: 0, at: 0, reads: [] }), now = Date.now(), over = !feedLive(g);
    if (R.off || R.busy || (R.n === n && !(R.again && now >= R.again)) || now - R.at < 6000) return;
    R.busy = true; R.n = n; R.at = now; R.again = 0; R.over = over;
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
    var R = RD[g.id], sum = FD.id === g.id ? FD.sum : null; if (!R || !sum || !R.reads.length || FX.stepOn(g) || (FD.scOnly && feedLive(g)) || !rdOn(g)) return;
    var ds = (sum.drives || {}).previous || [], cur = (sum.drives || {}).current; if (cur && !ds.some(function (d) { return d.id === cur.id; })) ds = ds.concat([cur]);
    // where each play sits: a line written on a drive's last play is about the next drive
    var at = {}; ds.forEach(function (d, i) { var ps = d.plays || []; ps.forEach(function (p, k) { at[String(p.id || p.sequenceNumber)] = k === ps.length - 1 ? i + 1 : i; }); });
    var over = !feedLive(g), seen = R.reads.filter(function (x) { return at[x.pid] != null; }).map(function (x) { return x.r == null || (x.gpid ? at[x.gpid] != null : over) ? x : Object.assign({}, x, { r: null }); });
    if (!seen.length) return;
    var top = seen[seen.length - 1], fresh = !over && at[top.pid] >= ds.length - 1, done = seen.filter(function (x) { return x.r === 1 || x.r === -1; }), hit = done.filter(function (x) { return x.r === 1; }).length;
    if (!fresh && !done.length) return;
    var w = el("div", "rd"), b = el("button", "rd-b"), h = el("span", "rd-h"), open = !!R.open; b.type = "button"; b.setAttribute("aria-expanded", open ? "true" : "false");
    h.appendChild(icon("sparkle")); h.appendChild(el("b", null, "Slate\u2019s read")); if (done.length) h.appendChild(el("span", "rd-n", hit + " of " + done.length + (done.length === 1 ? " call right" : " calls right"))); b.appendChild(h);
    var line = function (x, cls) { var s = el("span", "rd-c " + cls), m = rdMark(x); s.appendChild(el("i", "rd-m " + m[2], m[0])); s.appendChild(el("span", null, (x.r == null ? "Call: " : "") + x.say)); if (m[1]) s.appendChild(el("em", m[2], m[1])); return s; };
    if (fresh) { b.appendChild(el("span", "rd-t", top.text)); if (top.say) b.appendChild(line(top, top.r == null ? "rd-open" : "")); }
    b.addEventListener("click", function () { R.open = !open; fdKeepY(renderFeed); }); w.appendChild(b);
    if (open) { var old = (fresh ? seen.slice(0, -1) : seen).filter(function (x) { return x.say; }).reverse(), l = el("div", "rd-l"); if (!old.length) l.appendChild(el("p", "rd-o", "Earlier calls show up here."));
      old.forEach(function (x) { var o = el("div", "rd-o"); o.appendChild(line(x, "")); o.appendChild(el("span", "rd-ot", x.text)); l.appendChild(o); }); w.appendChild(l); }
    var list = body.querySelector(".fd-list"), first = list && list.querySelector(":scope > .fd-drive, :scope > .fd-play"); if (first) list.insertBefore(w, first);
  }
