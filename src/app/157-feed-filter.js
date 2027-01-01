  // ---------- the Live feed's filter never hides new plays quietly (4.61.4) ----------
  // DJ (Jan 1, 2027): "Left the app came back and the latest plays aren't showing". Scoring was still on from before, so the list held three scores and
  // none of the newer plays. Coming back to the app now shows every play again, and while the filter is on (Scoring, Big plays) a button
  // above the list says so and turns it off.
  // 4.64.0: football's line also holds the choice DJ asked for (Jan 1, 2027: "a big plays button on live feed that shows scores and big plays? ... But I
  // want to keep scoring button", then picked "Switch inside Scoring" on a card): Scores, or Scores + big plays. A big play is any play the feed gives a
  // banner (fdStory): a gain of 20+ yards or a turnover. It starts on Scores each time.
  // 4.66.1: soccer's and hockey's Key events button is Scoring now too, with the same kind of choice: Goals, or Goals + key events (hockey: + penalties).
  // FD.scGoals = the game showing goals only; a finished match still opens on all its key events. Every play baseball gives a banner is a score, so it has
  // no choice to make. Basketball keeps Big plays: nearly every play there is a score.
  var FF_RE = /^(Scoring|Big plays)$/;
  function ffNote(body, g) {
    if (!FD.scOnly) { FD.scBig = false; FD.scGoals = ""; return; }
    var list = body.querySelector(".fd-list"); if (!list || list.querySelector(".ff-note")) return;
    var on = Array.prototype.filter.call(list.querySelectorAll(".fd-scf.on"), function (x) { return FF_RE.test(x.textContent); })[0]; if (!on) return;
    var w = el("div", "ff-note"), all = el("button", "ff-all", "Show all plays"); all.type = "button";
    var sp = g ? BX_SPORT[g.league] : "", pick = function (opts, now, set) {
      var sg = el("div", "seg ff-seg"); sg.setAttribute("role", "group"); sg.setAttribute("aria-label", "Which plays to show");
      opts.forEach(function (o) { var b = el("button", null, o[0]); b.type = "button"; b.setAttribute("aria-pressed", now === o[1] ? "true" : "false");
        b.addEventListener("click", function () { if (now === o[1]) return; set(o[1]); fdKeepY(renderFeed); }); sg.appendChild(b); });
      w.appendChild(sg);
    };
    if (sp === "football") pick([["Scores", false], ["Scores + big plays", true]], !!FD.scBig, function (v) { FD.scBig = v; });
    else if (sp === "soccer" || sp === "hockey") pick([["Goals", false], [sp === "hockey" ? "Goals + penalties" : "Goals + key events", true]], FD.scGoals !== g.id, function (v) { FD.scGoals = v ? "" : g.id; });
    else w.appendChild(el("span", null, (on.textContent === "Scoring" ? "Scoring plays" : on.textContent) + " only"));
    all.addEventListener("click", function () { FD.scOnly = false; fdKeepY(renderFeed); }); w.appendChild(all);
    var top = list.querySelector(".fd-bar"); while (top && top.nextSibling && /(^| )(fd-dlrow|fd-field|fd-dc)( |$)/.test(top.nextSibling.className || "")) top = top.nextSibling;
    list.insertBefore(w, top ? top.nextSibling : list.firstChild);
    if ((sp === "soccer" || sp === "hockey") && !list.querySelector(".fd-play")) list.appendChild(el("p", "pv-none", FD.scGoals === g.id ? "No goals yet." : "Nothing here yet."));
  }
  // 4.66.1 (DJ: "make scoring button more accessible. Swap with box score. Make consistent across sports"): every sport's row reads Box score (Lineup in
  // soccer), Stats or Drives, Scoring (Big plays in basketball), then Delay, so the filter is always the last one before Delay, nearest the right thumb.
  // Each sport adds its buttons its own way; this puts them in order once the row is complete. A button a sport doesn't have is simply left out.
  function ffOrder(body) {
    var bar = body.querySelector(".fd-list .fd-bar"); if (!bar) return; var bs = Array.prototype.filter.call(bar.children, function (x) { return x.classList.contains("fd-scf"); });
    var rank = function (x) { return x.classList.contains("fd-bxb") ? 0 : x.classList.contains("fd-ldb") || x.classList.contains("fd-drb") ? 1 : FF_RE.test(x.textContent) ? 2 : 3; };
    var end = bar.querySelector(".fd-dlw"); bs.map(function (x, i) { return [rank(x), i, x]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).forEach(function (o) { bar.insertBefore(o[2], end); });
  }
  var ffSettle0 = fdSettle;
  fdSettle = function (body, g) { try { ffOrder(body); ffNote(body, g); } catch (e) {} return ffSettle0.apply(null, arguments); };
  document.addEventListener("visibilitychange", function () { if (!document.hidden && state.view === "feed" && FD.scOnly) { FD.scOnly = false; renderFeed(); } });
