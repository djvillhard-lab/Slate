  // ---------- the Live feed's filter never hides new plays quietly (4.61.4) ----------
  // DJ (Jan 1, 2027): "Left the app came back and the latest plays aren't showing". Scoring was still on from before, so the list held three scores and
  // none of the newer plays. Coming back to the app now shows every play again, and while the filter is on (Scoring, Big plays, Key events) a button
  // above the list says so and turns it off.
  // 4.64.0: football's line also holds the choice DJ asked for (Jan 1, 2027: "a big plays button on live feed that shows scores and big plays? ... But I
  // want to keep scoring button", then picked "Switch inside Scoring" on a card): Scores, or Scores + big plays. A big play is any play the feed gives a
  // banner (fdStory): a gain of 20+ yards or a turnover. It starts on Scores each time. Basketball's Big plays and soccer's and hockey's Key events
  // already hold theirs, and every play baseball gives a banner is a score.
  function ffNote(body, g) {
    if (!FD.scOnly) { FD.scBig = false; return; }
    var list = body.querySelector(".fd-list"); if (!list || list.querySelector(".ff-note")) return;
    var on = Array.prototype.filter.call(list.querySelectorAll(".fd-scf.on"), function (x) { return /^(Scoring|Big plays|Key events)$/.test(x.textContent); })[0]; if (!on) return;
    var w = el("div", "ff-note"), all = el("button", "ff-all", "Show all plays"); all.type = "button";
    if (g && BX_SPORT[g.league] === "football") {
      var sg = el("div", "seg ff-seg"); sg.setAttribute("role", "group"); sg.setAttribute("aria-label", "Which plays to show");
      [["Scores", false], ["Scores + big plays", true]].forEach(function (o) { var b = el("button", null, o[0]); b.type = "button"; b.setAttribute("aria-pressed", !!FD.scBig === o[1] ? "true" : "false");
        b.addEventListener("click", function () { if (!!FD.scBig === o[1]) return; FD.scBig = o[1]; fdKeepY(renderFeed); }); sg.appendChild(b); });
      w.appendChild(sg);
    } else w.appendChild(el("span", null, (on.textContent === "Scoring" ? "Scoring plays" : on.textContent) + " only"));
    all.addEventListener("click", function () { FD.scOnly = false; fdKeepY(renderFeed); }); w.appendChild(all);
    var top = list.querySelector(".fd-bar"); while (top && top.nextSibling && /(^| )(fd-dlrow|fd-field|fd-dc)( |$)/.test(top.nextSibling.className || "")) top = top.nextSibling;
    list.insertBefore(w, top ? top.nextSibling : list.firstChild);
  }
  var ffSettle0 = fdSettle;
  fdSettle = function (body, g) { try { ffNote(body, g); } catch (e) {} return ffSettle0.apply(null, arguments); };
  document.addEventListener("visibilitychange", function () { if (!document.hidden && state.view === "feed" && FD.scOnly) { FD.scOnly = false; renderFeed(); } });
