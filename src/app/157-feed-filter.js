  // ---------- the Live feed's filter never hides new plays quietly (4.61.4) ----------
  // DJ (Jan 1, 2027): "Left the app came back and the latest plays aren't showing". Scoring was still on from before, so the list held three scores and
  // none of the newer plays. Coming back to the app now shows every play again, and while the filter is on (Scoring, Big plays, Key events) a button
  // above the list says so and turns it off.
  function ffNote(body) {
    var list = body.querySelector(".fd-list"); if (!FD.scOnly || !list || list.querySelector(".ff-note")) return;
    var on = Array.prototype.filter.call(list.querySelectorAll(".fd-scf.on"), function (x) { return /^(Scoring|Big plays|Key events)$/.test(x.textContent); })[0]; if (!on) return;
    var b = el("button", "bets-more ff-note", (on.textContent === "Scoring" ? "Scoring plays" : on.textContent) + " only · "); b.type = "button"; b.style.minHeight = "44px"; var a = el("b", null, "Show all plays"); a.style.color = "var(--accent)"; b.appendChild(a);
    b.addEventListener("click", function () { FD.scOnly = false; fdKeepY(renderFeed); });
    var top = list.querySelector(".fd-bar"); while (top && top.nextSibling && /(^| )(fd-dlrow|fd-field|fd-dc)( |$)/.test(top.nextSibling.className || "")) top = top.nextSibling;
    list.insertBefore(b, top ? top.nextSibling : list.firstChild);
  }
  var ffSettle0 = fdSettle;
  fdSettle = function (body) { try { ffNote(body); } catch (e) {} return ffSettle0.apply(null, arguments); };
  document.addEventListener("visibilitychange", function () { if (!document.hidden && state.view === "feed" && FD.scOnly) { FD.scOnly = false; renderFeed(); } });
