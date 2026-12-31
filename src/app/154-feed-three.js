  // ---------- My games: the Live feed on just the games you pick (Dec 30, 2026) ----------
  // DJ: "When following live games, I basically only want to see 3 games currently live on my slate and be able to swipe between just those
  // three live feeds", then "I just want a mode where I can pick the live games in my swipe list". The first tab over the feed turns it on: the
  // row, the swipe and the close-game nudge then keep to the live slate games you picked, three at most. Slate never adds one by itself.
  // Any other tab turns it off, and everything works as it did. Saved on this phone; a game that ends drops out, and with none left it's off.
  var FD3_KEY = "slate-feed-mine", FD3_MAX = 3;
  function fd3Read() { var v = null; try { v = JSON.parse(localStorage.getItem(FD3_KEY) || "null"); } catch (e) {} return { on: !!(v && v.on), ids: v && Array.isArray(v.ids) ? v.ids.map(String) : [] }; }
  function fd3Set(on, ids) { var v = fd3Read(); if (!ids && v.on === on) return; v.on = on; if (ids) v.ids = ids; try { localStorage.setItem(FD3_KEY, JSON.stringify(v)); } catch (e) {} }
  function fd3Live() { return games().filter(function (x) { return feedLive(x) && inLineup(x.id); }).sort(byStart); }
  function fd3Mine() { var ids = fd3Read().ids; return fd3Live().filter(function (x) { return ids.indexOf(String(x.id)) !== -1; }).slice(0, FD3_MAX); }
  function fd3Has(g) { return fd3Mine().some(function (x) { return x.id === g.id; }); }
  function fd3On() { return fd3Read().on && fd3Mine().length > 0; }
  // your games by start time; a game you opened from somewhere else is in the row only while it's on screen
  function fd3List(g) { var l = fd3Mine(); if (!l.some(function (x) { return x.id === g.id; })) l.push(g); return l.sort(byStart); }
  function fd3Show() { var g = feedGame(), l = fd3Mine(); if (l.length && !(g && fd3Has(g))) openFeed(l[0]); else fdKeepY(renderFeed); }
  function fd3Tab(on) {
    if (!on && fd3Live().length < 2) return null;  // nothing to choose between
    var b = el("button", "cf-tab", "My games"); b.type = "button"; b.setAttribute("aria-pressed", on ? "true" : "false");
    b.addEventListener("click", function () { if (fd3On() || !fd3Mine().length) { fd3Open(); return; } fd3Set(true); fd3Show(); }); return b;
  }
  function fd3Edit() {
    var b = el("button", "fd3-go", "Edit"); b.type = "button"; b.setAttribute("aria-label", "Change my games"); b.addEventListener("click", fd3Open); return b;
  }
  function fd3Open() {
    var bd = $("sheet-fd3");
    if (!bd) {
      bd = el("div", "sheet-backdrop"); bd.id = "sheet-fd3"; bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "fd3-title");
      var sh = el("div", "sheet"), hd = el("div", "board-head"), h = el("h3", null, "My games"), x = el("button", "board-x"), ls = el("div", "board-list"), dn = el("button", "solid", "Done"); h.id = "fd3-title";
      x.type = dn.type = "button"; x.setAttribute("aria-label", "Close"); x.appendChild(icon("x")); ls.id = "fd3-list"; ls.setAttribute("role", "group"); ls.setAttribute("aria-label", "Live games on your slate");
      hd.appendChild(h); hd.appendChild(x); sh.appendChild(hd); sh.appendChild(el("p", "board-sub", "Pick up to three live games. You'll swipe between just those.")); sh.appendChild(ls); sh.appendChild(dn); bd.appendChild(sh);
      x.addEventListener("click", fd3Close); dn.addEventListener("click", fd3Close); bd.addEventListener("click", function (e) { if (e.target === bd) fd3Close(); });
      document.body.appendChild(bd);
    }
    fd3Draw(); $("fd3-list").scrollTop = 0; bd.classList.add("open");
  }
  function fd3Close() { $("sheet-fd3").classList.remove("open"); if (state.view === "feed") { if (fd3On()) fd3Show(); else fdKeepY(renderFeed); } }
  function fd3Draw() {
    var ls = $("fd3-list"), live = fd3Live(), picks = fd3Mine().map(function (x) { return String(x.id); }), y = ls.scrollTop;
    ls.textContent = "";
    if (!live.length) ls.appendChild(el("p", "board-none", "No live games on your slate right now."));
    live.forEach(function (g) {
      var id = String(g.id), on = picks.indexOf(id) !== -1, full = !on && picks.length >= FD3_MAX, o = sideOrder(g), stt = fdDelay(g.id) ? "Delayed" : boardStatus(g).replace(/\s{2,}/, " \u00B7 ").replace(/(\d{1,2}:\d{2}(?:\.\d)?)\s*-\s*(.+)$/, "$2 $1");  // "85-97 · 4th 7:32", as in the row; no score ahead of the delay
      var r = el("button", "board-row" + (on ? " on" : "")), ck = el("span", "board-ck"), tm = el("span", "board-tm"); r.type = "button"; r.disabled = full; if (on) ck.appendChild(icon("check")); r.appendChild(ck);
      tm.appendChild(badgeFor(abbr(g, o[0]), g[o[0]], g[o[0] + "Color"], g[o[0] + "Alt"])); tm.appendChild(el("span", "board-at", sep(g).trim())); tm.appendChild(badgeFor(abbr(g, o[1]), g[o[1]], g[o[1] + "Color"], g[o[1] + "Alt"])); r.appendChild(tm);
      r.appendChild(el("span", "board-st live", stt));
      r.setAttribute("aria-pressed", on ? "true" : "false"); r.setAttribute("aria-label", short(g, o[0]) + sep(g) + short(g, o[1]) + ", " + stt + (on ? ", picked" : full ? ", three already picked" : ""));
      r.addEventListener("click", function () {
        var ids = picks.slice(), i = ids.indexOf(id); if (i >= 0) ids.splice(i, 1); else if (ids.length < FD3_MAX) ids.push(id); else return;
        fd3Set(ids.length > 0, ids); fd3Draw(); });
      ls.appendChild(r); });
    ls.scrollTop = y;
  }
  // the unfolded Duo's other page follows the same choice
  window.addEventListener("storage", function (e) { if (e.key === FD3_KEY && state.view === "feed") renderFeed(true); });
