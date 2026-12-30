  // ---------- Friends (Web 3.257.0, DJ, Dec 16, 2026: "If you're friends with someone, you can view their slate for the day") ----------
  // A round button left of Suggestions on Today's Slate opens the Friends sheet: your friends across the top, the picked
  // friend's slate for the day the slate page shows (their game cards, + adds one to yours), people asking to be your friend
  // (Accept / No thanks), and an Add a friend button on top (by username). Both people say yes before either sees the other's slate.
  // The server keeps the list (worker/friends.js, POST /api/friends). Asked when the sheet opens, and once when the slate
  // draws (at most every 10 minutes, no timer) so the button can show a dot when someone is asking.
  var FRD = { at: 0, busy: false, data: null, pick: "", slates: {}, msg: "", open: false, q: "", fresh: "", adding: false, seen: null, hits: {} };
  var FRD_EVERY = 10 * 60000;
  try { FRD.pick = localStorage.getItem("slate-frd-pick") || ""; FRD.seen = JSON.parse(localStorage.getItem("slate-frd-seen") || "null"); } catch (e) {}
  function frdAsk(body, then) {
    var pass = slatePass(); if (!pass) return;
    body.pass = pass;
    fetch("/api/friends", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) { then(j || { error: "Couldn't reach Slate." }); }, function () { then({ error: "Couldn't reach Slate. Try again." }); });
  }
  function frdList(body) {
    FRD.busy = true; FRD.at = Date.now();
    var had = FRD.data && FRD.data.asks.length, was = JSON.stringify([FRD.data, FRD.msg]);
    frdAsk(body || { action: "list" }, function (j) {
      FRD.busy = false;
      if (j.ok) { if (body && body.action) FRD.hits = {}; FRD.data = { friends: j.friends || [], asks: j.asks || [], sent: j.sent || [], me: j.me || "" }; FRD.msg = j.note || ""; }
      else FRD.msg = j.error || "Couldn't save.";
      if (j.ok) { frdNew(); cwFriends(FRD.data.friends); }
      if (FRD.open && (body || JSON.stringify([FRD.data, FRD.msg]) !== was)) frdFill();
      if ((FRD.data && FRD.data.asks.length) !== had) frdDot();
      frdCardDraw();
    });
  }
  function frdNeed() {
    if (FRD.busy || document.hidden || !slatePass() || Date.now() - FRD.at < FRD_EVERY) return;
    frdList();
  }
  function frdDot() {
    var n = FRD.data ? FRD.data.asks.length : 0;
    document.querySelectorAll("#lineup-body .frd-btn").forEach(function (b) {
      b.classList.toggle("dot", n > 0);
      b.setAttribute("aria-label", "Friends: see your friends' slates" + (n ? ". " + n + (n === 1 ? " person is" : " people are") + " asking to be your friend" : ""));
    });
  }
  function frdBtn() {
    if (!slatePass()) return null;
    frdNeed();
    var b = el("button", "ssg-btn frd-btn"); b.type = "button";
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.5" cy="9" r="2.6"/><path d="M15.6 14.2c2.6-.4 4.4 1.2 4.9 4.3"/></svg>';
    b.setAttribute("aria-haspopup", "dialog");
    b.addEventListener("click", function (e) { e.stopPropagation(); if (typeof slMenuClose === "function") slMenuClose(); frdOpen(); });
    setTimeout(frdDot, 0);
    return b;
  }
  function frdWhen() { return state.date === todayInHome() ? "today" : "that day"; }
  function frdName(p) { return p.name + (p.user ? " (@" + p.user + ")" : ""); }
  // the picked friend's slate for the day the slate shows: asked once per friend and day each time the sheet opens. 4.10.3 (DJ,
  // Dec 30: "Selecting a friend to see their slate shows nothing then loads their slate moving around the buttons and menu"):
  // one seen before shows at once while it's asked again; a new one shows empty cards. False while there is nothing to show yet.
  function frdSlate(list) {
    var f = null; FRD.data.friends.forEach(function (x) { if (x.id === FRD.pick) f = x; });
    if (!f) return;
    var key = f.id + "|" + state.date, s = FRD.slates[key];
    var first = f.name.split(/\s+/)[0];
    list.appendChild(el("h4", "ssg-sec", first + "'s slate " + frdWhen()));
    if (!s || (s.no !== FRD.no && !s.wait)) {
      var old = s && !s.error ? s : null, no = FRD.no;
      s = FRD.slates[key] = old ? { games: old.games, no: no } : { wait: true, no: no };
      frdAsk({ action: "slate", id: f.id, date: state.date }, function (j) {
        if (old && (!j.ok || JSON.stringify(j.games) === JSON.stringify(old.games))) return;
        FRD.slates[key] = j.ok ? { games: j.games, no: no } : { error: j.error || "Couldn't load it.", no: no }; if (FRD.open) frdFill();
      });
    }
    if (s.wait) {
      var sk = el("div", "sk-l frd-sk"); sk.setAttribute("role", "status"); sk.setAttribute("aria-label", "Loading " + first + "'s slate\u2026");
      for (var i = 0; i < 4; i++) sk.appendChild(el("div", "sk")); list.appendChild(ldSign(sk, "frd" + key)); return false;
    }
    if (s.error) { list.appendChild(el("p", "ssg-empty", s.error)); return; }
    var byId = {}; games().forEach(function (g) { byId[String(g.id)] = g; });
    var gs = (s.games || []).map(function (id) { return byId[id]; }).filter(Boolean);
    gs.sort(function (a, b) { return String(a.start || "").localeCompare(String(b.start || "")); });
    if (!s.games) list.appendChild(el("p", "ssg-empty", first + "'s slate for " + frdWhen() + " isn't ready yet."));
    else if (!gs.length) list.appendChild(el("p", "ssg-empty", "Nothing on " + first + "'s slate " + frdWhen() + "."));
    gs.forEach(function (g) {
      var c = el("div", "ssg-item"); c.setAttribute("data-gid", g.id);
      var row = gameRow(g, "games", { league: true });
      if (inLineup(g.id)) { var t = el("span", "ctag frd-mine", "On yours too"); row.appendChild(t); row.classList.add("tagged"); }
      c.appendChild(row); list.appendChild(c);
    });
    var rm = el("button", "frd-link", "Remove " + first + " as a friend"); rm.type = "button";
    rm.addEventListener("click", function () {
      if (rm.getAttribute("data-sure")) { FRD.pick = ""; frdList({ action: "remove", id: f.id }); return; }
      rm.setAttribute("data-sure", "1"); rm.textContent = "Tap again to remove " + first + ". You'll stop seeing each other's slates.";
    });
    list.appendChild(rm);
  }
  function frdPerson(p, btns) {
    var r = el("div", "frd-row"); r.appendChild(el("span", "frd-who", frdName(p)));
    btns.forEach(function (b) {
      var x = el("button", "frd-act" + (b[2] ? " on" : ""), b[0]); x.type = "button";
      x.addEventListener("click", function () { x.disabled = true; if (b[1] === "ask") FRD.q = ""; if (b[1] === "accept") FRD.fresh = p.id; frdList({ action: b[1], id: p.id }); });
      r.appendChild(x);
    });
    return r;
  }
  // DJ (Dec 29): "Move add a friend to be a button at top of friends menu". The button opens the name box right under it.
  // Built once per phone session; frdSync redraws what depends on the list.
  function frdAddBox(list) {
    var top = el("div", "frd-top"), btn = el("button", "frd-act frd-open"), box = el("div", "frd-box"), note = el("p", "frd-msg"), mine = el("p", "frd-msg");
    btn.type = "button"; btn.setAttribute("aria-controls", "frd-box"); box.id = "frd-box"; note.setAttribute("role", "status");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
    btn.appendChild(document.createTextNode("Add a friend"));
    btn.addEventListener("click", function () { FRD.adding = !FRD.adding; sync(); });
    var fm = el("form", "frd-add"), inp = el("input"); inp.type = "text"; inp.placeholder = "Name or username";
    inp.setAttribute("autocapitalize", "none"); inp.setAttribute("autocorrect", "off"); inp.setAttribute("spellcheck", "false"); inp.setAttribute("aria-label", "Name or username"); inp.maxLength = 40;
    var go = el("button", "frd-act on", "Ask"); go.type = "submit";
    fm.appendChild(inp); fm.appendChild(go);
    fm.addEventListener("submit", function (e) { e.preventDefault(); var u = inp.value.trim(); if (!u) return; go.disabled = true; FRD.msg = ""; FRD.q = ""; frdList({ action: "ask", user: u }); });
    // DJ (Dec 16): "Show other users as a list when searching by username": matches as you type (2+ letters), tap Ask
    var hits = el("div", "frd-hits"), qt = 0;
    function look() {
      clearTimeout(qt);
      var q = inp.value.trim(), got = FRD.hits[q.toLowerCase()];
      function show(j) {
        if (j.ok) FRD.hits[q.toLowerCase()] = j;   // kept until the sheet closes or the list changes: one ask per search
        if (inp.value.trim() !== q) return;
        hits.textContent = "";
        if (!j.ok) { hits.appendChild(el("p", "frd-msg", j.error || "Couldn't search.")); return; }
        if (!j.people.length) { if (q) hits.appendChild(el("p", "frd-msg", "No one by that name yet.")); return; }
        // 3.257.1 (DJ: "I don't see Drew and Doug listed"): before anything is typed, the family is listed to tap
        if (!q) hits.appendChild(el("p", "frd-msg", "People you know"));
        j.people.forEach(function (p) {
          var lab = { friend: "Friends", sent: "Asked" }[p.is];
          if (lab) { var r = el("div", "frd-row"); r.appendChild(el("span", "frd-who", frdName(p))); r.appendChild(el("span", "frd-state", lab)); hits.appendChild(r); }
          else hits.appendChild(frdPerson(p, [p.is === "asks" ? ["Accept", "accept", 1] : ["Ask", "ask", 1]]));
        });
      }
      if (got) show(got);
      else qt = setTimeout(function () { frdAsk({ action: "search", q: q }, show); }, q ? 300 : 0);
    }
    inp.addEventListener("input", function () { FRD.q = inp.value; look(); });
    function sync() {
      var on = !!FRD.adding;
      btn.classList.toggle("on", !on); btn.setAttribute("aria-expanded", on ? "true" : "false");
      box.hidden = !on; go.disabled = false;
      note.textContent = FRD.msg; note.hidden = !FRD.msg;
      mine.textContent = FRD.data && FRD.data.me ? "Your username is @" + FRD.data.me + "." : ""; mine.hidden = !mine.textContent;
      if (inp.value !== FRD.q) inp.value = FRD.q;
      if (on) look();   // the typed search, or the people you know when nothing is typed
    }
    top.frdSync = sync;
    box.appendChild(fm); box.appendChild(hits); box.appendChild(mine);
    top.appendChild(btn); top.appendChild(note); top.appendChild(box); list.appendChild(top);
    return top;
  }
  function frdFill() {
    var bd = $("sheet-frd"); if (!bd) return;
    var list = bd.querySelector(".ssg-list"), y = list.scrollTop, d = FRD.data;
    // the Add a friend box stays put while the rest is redrawn, so typing in it is never cut off
    var add = list.querySelector(".frd-top") || frdAddBox(list);
    var chx = (list.querySelector(".frd-chips") || {}).scrollLeft || 0, loaded = true;
    while (add.nextSibling) add.nextSibling.remove();
    // with friends to look at, the sheet keeps one height, so nothing in it moves when a slate arrives or another friend is picked
    bd.querySelector(".ssg-sheet").classList.toggle("frd-tall", d ? d.friends.length > 0 : !!FRD.pick);
    add.hidden = !d;
    if (!d) { list.appendChild(el("p", "ssg-empty", FRD.msg || "Loading…")); return; }
    if (FRD.pick && !d.friends.some(function (x) { return x.id === FRD.pick; })) FRD.pick = "";
    if (!FRD.pick && d.friends.length) FRD.pick = d.friends[0].id;
    bd.querySelector(".ssg-sub").textContent = d.friends.length ? "See what your friends are watching " + frdWhen() + ". Tap + to add a game to your slate." : "Tap Add a friend and find them by name or username. Once they say yes, you can each see the other's slate for the day.";
    add.frdSync();
    if (d.asks.length) {
      list.appendChild(el("h4", "ssg-sec", "Asking to be your friend"));
      d.asks.forEach(function (p) { list.appendChild(frdPerson(p, [["Accept", "accept", 1], ["No thanks", "no"]])); });
    }
    if (d.friends.length) {
      var chips = el("div", "frd-chips"); chips.setAttribute("role", "tablist");
      d.friends.forEach(function (f) {
        var c = el("button", "frd-chip", f.name.split(/\s+/)[0]); c.type = "button"; c.setAttribute("role", "tab");
        c.setAttribute("aria-selected", f.id === FRD.pick ? "true" : "false");
        c.addEventListener("click", function () { FRD.pick = f.id; try { localStorage.setItem("slate-frd-pick", f.id); } catch (e) {} frdFill(); });
        chips.appendChild(c);
      });
      list.appendChild(chips); chips.scrollLeft = chx;
      loaded = frdSlate(list) !== false;
    }
    if (d.sent.length && loaded) {
      list.appendChild(el("h4", "ssg-sec", "Waiting for a yes"));
      d.sent.forEach(function (p) { list.appendChild(frdPerson(p, [["Cancel", "cancel"]])); });
    }
    list.scrollTop = y;
  }
  function frdOpen() {
    var bd = $("sheet-frd");
    if (!bd) {
      bd = el("div", "sheet-backdrop"); bd.id = "sheet-frd";
      bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "frd-title");
      bd.addEventListener("click", function (e) { if (e.target === bd) frdClose(); });
      var sh = el("div", "sheet ssg-sheet");
      var h = el("div", "ssg-head"), t = el("h3", null, "Friends"); t.id = "frd-title"; h.appendChild(t);
      var x = el("button", "ssg-x", "Close"); x.type = "button"; x.addEventListener("click", frdClose); h.appendChild(x);
      sh.appendChild(h); sh.appendChild(el("p", "ssg-sub")); sh.appendChild(el("div", "ssg-list"));
      bd.appendChild(sh); document.body.appendChild(bd);
      // + on a friend's game adds it to your slate (toggle redraws the slate); redraw the sheet for the "On yours too" tag
      sh.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".ssg-item .add")) setTimeout(frdFill, 0); }, true);
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && FRD.open) frdClose(); });
    }
    FRD.no = (FRD.no || 0) + 1; FRD.msg = ""; FRD.hits = {};
    bd.querySelector(".ssg-sub").textContent = "";
    bd.querySelector(".ssg-list").scrollTop = 0;
    frdFill(); bd.classList.add("open"); FRD.open = true;
    frdList();
  }
  function frdClose() { var bd = $("sheet-frd"); if (bd) bd.classList.remove("open"); FRD.open = false; FRD.q = ""; FRD.adding = false; }

  // ---- the card on top of Today's Slate (DJ, Dec 16: "Should be intuitive for them to notice and accept. And then show them
  // how to view other players and see their slates"): someone asking → Accept / No thanks right there; a new friend (you said
  // yes, or they said yes to you) → how to see their slate, with a button that opens it. "Got it" puts the second kind away.
  function frdNew() {
    var ids = FRD.data.friends.map(function (f) { return f.id; });
    if (!FRD.seen) { FRD.seen = ids; frdSeenSave(); return; }   // first time on this phone: nothing is new
    FRD.seen = FRD.seen.filter(function (id) { return ids.indexOf(id) !== -1; });
  }
  function frdSeenSave() { try { localStorage.setItem("slate-frd-seen", JSON.stringify(FRD.seen || [])); } catch (e) {} }
  function frdCard() {
    if (!slatePass()) return null;
    frdNeed();
    var d = FRD.data; if (!d) return null;
    var c = el("div", "frd-card panel"), btns = el("div", "frd-card-b");
    if (d.asks.length) {
      var a = d.asks[0], more = d.asks.length - 1;
      c.appendChild(el("p", "frd-card-t", "\ud83d\udc4b " + a.name + " wants to be your friend"));
      c.appendChild(el("p", "frd-card-s", "Friends can see each other's slate for the day." + (more ? " " + more + " more asking in Friends." : "")));
      [["Accept", "accept", 1], ["No thanks", "no"]].forEach(function (b) {
        var x = el("button", "frd-act" + (b[2] ? " on" : ""), b[0]); x.type = "button";
        x.addEventListener("click", function () { x.disabled = true; if (b[1] === "accept") FRD.fresh = a.id; frdList({ action: b[1], id: a.id }); });
        btns.appendChild(x);
      });
    } else {
      var f = null; d.friends.forEach(function (x) { if (!f && (FRD.seen || []).indexOf(x.id) === -1) f = x; });
      if (!f) return null;
      var first = f.name.split(/\s+/)[0];
      c.appendChild(el("p", "frd-card-t", "You and " + first + " are friends"));
      c.appendChild(el("p", "frd-card-s", "Tap the two-people button at the top of your slate any time to see " + first + "'s slate. + on any of their games adds it to yours."));
      var see = el("button", "frd-act on", "See " + first + "'s slate"); see.type = "button";
      see.addEventListener("click", function () { FRD.seen.push(f.id); frdSeenSave(); FRD.pick = f.id; frdCardDraw(); frdOpen(); });
      var ok = el("button", "frd-act", "Got it"); ok.type = "button";
      ok.addEventListener("click", function () { FRD.seen.push(f.id); frdSeenSave(); frdCardDraw(); });
      btns.appendChild(see); btns.appendChild(ok);
    }
    c.appendChild(btns);
    return c;
  }
  // redraw just the card (no page redraw), where the slate drew it
  function frdCardDraw() {
    var body = $("lineup-body"); if (!body) return;
    var old = body.querySelector(":scope > .frd-card"), nw = frdCard();
    if (old && nw) old.replaceWith(nw); else if (old) old.remove();
    else if (nw && body.childNodes.length) body.insertBefore(nw, body.firstChild);
  }
