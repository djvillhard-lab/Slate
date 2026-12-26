  // ---------- Why last match's starters are out (3.305.0, DJ, Dec 26, 2026) ----------
  // "Could you add a reasoning for each player that is no longer in starting lineup, if there is one out there." ESPN has no soccer
  // injury or suspension list, so one tap has Claude look through both teams' team news (POST /api/lineup-why, worker/lineup-why.js).
  // One answer per match for everyone (live/lineup-<ESPN event>); each player's reason replaces "Not in the squad" / "On the bench"
  // on his row in Lineup changes (pdLineup, 141-preview-deep.js), with where it came from.
  var LW = { docs: {}, at: {}, busy: {} }, LW_WAIT = 30, LW_V = 2;   // LW_WAIT (minutes) = LW_MIN in worker/lineup-why.js, and LW_V is the same there
  function lwEv(g) { return String((((PD.cache[g.id] || {}).raw || {}).header || {}).id || ""); }
  function lwDraw(g) { if (state.view === "game" && state.gameId === g.id) { try { keepScroll(renderGame); } catch (e) {} } }
  // the saved reasons: read when the lineup changes are first drawn, then at most every 2 minutes as the page redraws
  function lwLoad(g) {
    var ev = lwEv(g); if (!ev) return null;
    if (typeof db !== "undefined" && db && !(LW.at[ev] && Date.now() - LW.at[ev] < 120000)) {
      LW.at[ev] = Date.now();
      db.doc("live/lineup-" + ev).get().then(function (sn) { var d = sn.exists ? sn.data() : null, had = LW.docs[ev]; if (d && d.at && (!had || Date.parse(d.at) > Date.parse(had.at))) { LW.docs[ev] = d; lwDraw(g); } }, function () {});
    }
    return LW.docs[ev] || null;
  }
  function lwLine(d, id, bench) {
    var w = d && (d.why || {})[id], base = bench ? "On the bench" : "Not in the squad";
    if (w && w.t) return w.t + " (" + (w.sure ? "" : "reported by ") + w.src + ")";
    return d && (d.asked || []).indexOf(id) >= 0 ? (bench ? base + ", no reason reported" : "No reason reported") : base;
  }
  // under the "Lineup changes" heading: the button, then when the reasons were found and (after the wait) a new look
  function lwCtl(g, d, outs) {
    var ev = lwEv(g), row = el("div", "lw-row"), left = d && d.v === LW_V ? Date.parse(d.at) + LW_WAIT * 60000 - Date.now() : 0;
    if (LW.busy[ev]) { var sp = el("span", "cl-busy"); sp.appendChild(el("i", "cl-dot")); sp.appendChild(el("span", null, "Slate is reading the team news…")); row.appendChild(sp); return row; }
    if (d) { var st = clStamp(d.at); if (st) { st.textContent += " for everyone"; row.appendChild(st); } }
    if (!ev) return row;
    var b = el("button", "cl-re" + (left > 0 ? " cl-wait" : "")); b.type = "button"; b.appendChild(icon("sparkle"));
    b.appendChild(el("span", null, !d ? (outs.length === 1 ? "Why is he out?" : "Why are they out?") : left > 0 ? "Look again in " + clLeftText(left) : "Look again"));
    b.addEventListener("click", function () { if (left > 0) toast("These were found for everyone. Anyone can ask Slate to look again at " + timeText(new Date(Date.now() + left).toISOString()) + "."); else lwAsk(g, ev); });
    row.appendChild(b); return row;
  }
  function lwAsk(g, ev) {
    var pass = slatePass(); if (!pass) { toast("Log in first to use Slate."); return; }
    if (LW.busy[ev]) return; LW.busy[ev] = 1; lwDraw(g);
    var done = function (j) {
      delete LW.busy[ev];
      if (j && j.doc) { LW.docs[ev] = j.doc; if (!Object.keys(j.doc.why || {}).length) toast("No reasons have been reported yet."); }
      else toast((j && j.error) || "Couldn't reach Slate's server. Try again.");
      lwDraw(g);
    };
    fetch("/api/lineup-why", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: pass, ev: ev, path: xcPath(g, ev) }) })
      .then(function (r) { return r.json().catch(function () { return { error: "Slate didn't answer. Try again." }; }); }).then(done, function () { done(null); });
  }
