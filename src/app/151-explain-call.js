  // ---- Explain this call (3.240.0, DJ, Dec 12) ----
  // On a Live feed play that turns on a rule (a penalty, a review, a flagrant, VAR, a hockey penalty), a small "Explain this call"
  // button asks Claude (Sonnet, through /api/explain) for a few plain sentences: who did what, the rule, and what it means right now.
  // One answer per play, checked by the server (worker/explain.js), saved for everyone in live/calls-<ESPN event> and never rewritten, so once anyone taps, everyone
  // who opens that game sees the explanation under the play. Notes: docs/pages/claude.md.
  var XC = { docs: {}, at: {}, ask: {} }, XC_V = 2;  // saved explanations from older instructions are hidden and can be asked for again; worker/explain.js has the same
  var XC_WORTH = {
    football: /penalty|reversed|overturned|challenge|replay|under review|upheld|stands as|safety|grounding|no play|offsetting|illegal|interference/i,
    bball: /flagrant|technical|clear path|goaltend|offensive foul|charg|lane violation|kicked ball|delay of game|challenge|review|away from (the )?play|transition take|3 second|three second|5 second|8 second|backcourt|jump ball violation|basket interference/i,
    soccer: /\bVAR\b|penalty (conceded|saved|missed|awarded|kick)|hand ?ball|red card|second yellow|disallowed|ruled out|dangerous play|indirect free kick/i,  // not \"penalty area\"/\"box\": that's where shots come from
    hockey: /penalty|minor|major|misconduct|delay of game|too many men|challenge|review|disallowed|goaltender interference|interference|high[- ]stick|slashing|tripping|hooking|holding|roughing|cross[- ]check|boarding|unsportsmanlike/i,
    baseball: /balk|interference|obstruction|challenge|review|overturned|infield fly|ejected|catcher's/i
  };
  // the summary path ESPN serves this game from ("basketball/nba"), so the server reads the same game
  function xcPath(g, ev) { var m = /\/sports\/([a-z]+\/[a-z0-9.\-]+)\/summary/i.exec(String(bxSummaryUrl(g.league, ev) || "")); return m ? m[1] : ""; }
  // every play in the summary by the id the feed puts on its card (data-id), with the words that decide if it's worth a button
  function xcIndex(sum) {
    var o = {}, put = function (id, x) { var p = (x && x.play) || x || {}; o[String(id)] = String(x.text || p.text || "") + " " + String(((p.type || {}).text) || "") + " " + String(((x.type || {}).text) || ""); };
    var dr = (sum && sum.drives) || {};
    (dr.previous || []).concat(dr.current ? [dr.current] : []).forEach(function (d) { (d.plays || []).forEach(function (pl) { put(pl.id || pl.sequenceNumber, pl); }); });
    ((sum && sum.plays) || []).forEach(function (pl) { put(pl.id || pl.sequenceNumber, pl); });
    ((sum && sum.commentary) || []).forEach(function (c, i) { put("c" + (c.sequence != null ? c.sequence : i), c); });
    ((sum && sum.keyEvents) || []).forEach(function (k, i) { if (!o[String(k.id || "k" + i)]) put(k.id || "k" + i, k); });
    return o;
  }
  // read the game's saved explanations: when the feed opens, then at most once a minute while it stays open
  function xcLoad(ev) {
    if (!ev || typeof db === "undefined" || (XC.at[ev] && Date.now() - XC.at[ev] < 60000)) return;
    XC.at[ev] = Date.now();
    db.doc("live/calls-" + ev).get().then(function (snap) {
      var d = snap.exists ? snap.data() : null, plays = (d && d.plays) || {}, had = XC.docs[ev] || {};
      var news = Object.keys(plays).some(function (k) { return !had[k]; }); XC.docs[ev] = Object.assign({}, had, plays);
      if (news && state.view === "feed") renderFeed(true);
    }, function () {});
  }
  function xcAsk(g, ev, pid) {
    var pass = slatePass(); if (!pass) { toast("Enter your passcode first (bottom of the page)"); return; }
    XC.ask[ev + "|" + pid] = Date.now(); renderFeed(true);
    fetch("/api/explain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: pass, ev: String(ev), pid: pid, path: xcPath(g, ev) }) })
      .then(function (r) { return r.json().then(function (j) { return [r.status, j]; }, function () { return [r.status, {}]; }); })
      .then(function (res) {
        delete XC.ask[ev + "|" + pid];
        if (res[0] >= 300 || !(res[1] && res[1].play)) toast((res[1] && res[1].error) || "Claude didn't answer. Try again.");
        else { (XC.docs[ev] = XC.docs[ev] || {})[pid] = res[1].play; }
        renderFeed(true);
      }, function () { delete XC.ask[ev + "|" + pid]; renderFeed(true); toast("Couldn't reach Slate's server. Try again."); });
  }
  // called once the feed is drawn (fdSettle): Claude's explanation under each explained play, the button on the rest that qualify
  function xcDecorate(body, g) {
    var sp = BX_SPORT[g.league], re = XC_WORTH[sp], ev = (bx.live[g.id] || {}).ev, sum = FD.id === g.id ? FD.sum : null;
    if (!re || !ev || !sum || g.custom) return;
    xcLoad(ev);
    var ix = xcIndex(sum), saved = XC.docs[ev] || {}, cards = body.querySelectorAll(".fd-list .fd-play[data-id]");
    Array.prototype.forEach.call(cards, function (card) {
      var pid = card.getAttribute("data-id"), got = saved[pid];
      if (got && got.text && got.v === XC_V) {
        var bx2 = el("div", "xc-box"); bx2.appendChild(el("p", "xc-t", got.text));
        var st = clStamp(got.at, "xc-at"); if (st) { st.textContent += " for everyone"; bx2.appendChild(st); }
        card.appendChild(bx2); return;
      }
      if (!ix[pid] || !re.test(ix[pid])) return;
      var row = el("div", "xc-row");
      if (XC.ask[ev + "|" + pid] && Date.now() - XC.ask[ev + "|" + pid] < 60000) { var bs = el("span", "cl-busy xc-busy"); bs.appendChild(el("i", "cl-dot")); bs.appendChild(el("span", null, "Claude is explaining this call…")); row.appendChild(bs); }
      else {
        var b = el("button", "cl-re xc-btn"); b.type = "button"; b.appendChild(icon("sparkle")); b.appendChild(el("span", null, "Explain this call"));
        b.addEventListener("click", function (e) { e.stopPropagation(); xcAsk(g, ev, pid); }); row.appendChild(b);
      }
      card.appendChild(row);
    });
  }
