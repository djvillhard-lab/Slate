  // ---------- Live feed extras (DJ, Dec 19, 2026: "implement everything, including the extras") ----------
  // Nine ideas DJ picked from the Live feed ideas page. Each draws on top of the feed every sport already builds (145-149),
  // called from fdSettle after each redraw, like Explain this call. Only ESPN's own numbers, or counts of ESPN's plays.
  var FX = { seen: {}, snap: {} };
  function fxStore(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "{}") || {}; localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return {}; } }
  function fxScore(sum) {  // the score in ESPN's summary, { a, h }
    var comp = ((sum && sum.header || {}).competitions || [])[0] || {}, o = {};
    (comp.competitors || []).forEach(function (k) { o[k.homeAway === "home" ? "h" : "a"] = Number(k.score) || 0; });
    return o.a == null || o.h == null ? null : o;
  }
  function fxAgo(t) { var m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : Math.floor(m / 60) + " hr " + (m % 60 ? (m % 60) + " min " : "") + "ago"; }
  function fxScroll(node, sc) {  // bring a node to just under the pinned score bar
    var bug = document.querySelector("#feed-body .fd-bug"), top = bug ? bug.getBoundingClientRect().bottom + 10 : 80;
    var d = node.getBoundingClientRect().top - top; (sc || window).scrollBy({ top: d, behavior: REDUCED ? "auto" : "smooth" });
  }

  // 1. Since you left. Coming back to a game (more than 30 seconds away from it) shows a pill with what happened since your last look,
  // counted from the feed's own plays and ESPN's score; tapping it jumps to a "You left here" line at the last play you saw.
  function fxSince(body, g, sum) {
    var list = body.querySelector(".fd-list"); if (!list || !sum) return;
    var first = list.querySelector(".fd-play[data-id]"), now = Date.now(), sc0 = fxScore(sum), lastSeen = FX.seen[g.id] || 0;
    if (now - lastSeen > 30000) {  // a new visit: what the phone saved last time becomes this visit's mark
      var was = fxStore("slate-feed-left")[g.id];
      FX.snap[g.id] = was && was.pid && first && was.pid !== first.getAttribute("data-id") && now - was.t > 60000 ? was : null;
    }
    FX.seen[g.id] = now;
    if (first && sc0 && !FD.scOnly && !FX.stepOn(g)) {  // remember where this phone is (not while a filter or step-through hides plays)
      var all = fxStore("slate-feed-left"); all[g.id] = { pid: first.getAttribute("data-id"), a: sc0.a, h: sc0.h, t: now };
      var ks = Object.keys(all).sort(function (x, y) { return all[y].t - all[x].t; }); ks.slice(12).forEach(function (k) { delete all[k]; }); fxStore("slate-feed-left", all);
    }
    var S = FX.snap[g.id]; if (!S || FD.scOnly) return;
    var cards = list.querySelectorAll(".fd-play[data-id]"), n = 0, mark = null;
    for (var i = 0; i < cards.length; i++) { if (cards[i].getAttribute("data-id") === S.pid) { mark = cards[i]; break; } n++; }
    var line = el("div", "fx-left", "You left here \u00b7 " + fxAgo(S.t));
    if (mark) mark.parentNode.insertBefore(line, mark.previousElementSibling && mark.previousElementSibling.classList.contains("fd-drive") && mark.previousElementSibling.nextElementSibling === mark ? mark.previousElementSibling : mark);
    if (S.done || !n) return;
    var soc = BX_SPORT[g.league] === "soccer", da = sc0 ? sc0.a - S.a : 0, dh = sc0 ? sc0.h - S.h : 0;
    var what = !sc0 || (da <= 0 && dh <= 0) ? "no scoring" : soc ? abbr(g, "home") + " " + Math.max(0, dh) + "\u2013" + Math.max(0, da) + " " + abbr(g, "away") : abbr(g, "away") + " " + Math.max(0, da) + "\u2013" + Math.max(0, dh) + " " + abbr(g, "home");
    var pill = el("button", "fx-since", "\u2193 Since you left: " + n + (mark ? "" : "+") + (n === 1 && mark ? " play" : " plays") + " \u00b7 " + what); pill.type = "button";
    pill.setAttribute("aria-label", "Since you left: " + n + (mark ? "" : " or more") + " plays, " + what + ". Jump to where you left off.");
    pill.addEventListener("click", function (e) { e.stopPropagation(); S.done = true; pill.remove(); var sc = isDuo ? $("pane-r") : null, to = list.querySelector(".fx-left") || list.lastElementChild; if (to) fxScroll(to, sc); });
    list.insertBefore(pill, list.querySelector(".fd-play[data-id], .fd-drive") || null);
  }
  FX.stepOn = function () { return false; };

  function fxDecorate(body, g) {
    var sum = FD.id === g.id ? FD.sum : null; if (!sum || g.custom) return;
    try { fxSince(body, g, sum); } catch (e) {}
  }
