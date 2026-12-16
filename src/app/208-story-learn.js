  // ---------- Learn more on an Explore story (3.262.0, DJ, Dec 16, 2026) ----------
  // A small button on story cards (dvBreaking, dvStory, dvTile in 204-discover.js) opens a full-page sheet. Nothing runs until
  // someone taps Write it: Claude reads up on the story and writes the background, why it matters and what's next (POST
  // /api/learn, worker/index.js). One write-up per story for everyone (live/learn-<key>); a new one after 12 hours, and the
  // sheet says how long is left. Counts toward the 10 a day.
  var SL = { x: null, docs: {}, busy: 0 }, SL_WAIT = 720;   // SL_WAIT = LEARN_MIN in worker/index.js
  function slKey(s) { s = String(s); var a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 16777619) ^ (b >>> 13); } return ("0000000" + (a >>> 0).toString(16)).slice(-8) + ("0000000" + (b >>> 0).toString(16)).slice(-8); }
  function slT(x) { return String(x.title || "").replace(/\s+/g, " ").trim(); }
  function slU(x) { var u = String(x.url || ""); return /^https:\/\/([a-z0-9-]+\.)*(espn\.com|nytimes\.com|theathletic\.com)\//i.test(u) ? u.slice(0, 400) : ""; }
  function slK(x) { return slKey(slU(x) || slT(x)); }
  function slLearnBtn(x) {
    if (!x || slT(x).length < 8 || x.value) return null;
    var b = el("button", "cl-re sl-btn"); b.type = "button"; b.appendChild(icon("sparkle")); b.appendChild(el("span", null, "Learn more"));
    b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); slOpen(x); }); return b;
  }
  function slOpen(x) {
    SL.x = x; var bd = $("sheet-sl"), k = slK(x);
    if (!bd) {
      bd = el("div", "sheet-backdrop"); bd.id = "sheet-sl"; bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-label", "Learn more");
      bd.addEventListener("click", function (e) { if (e.target === bd) slClose(); });
      var sh = el("div", "sheet sl-sheet"), h = el("div", "ssg-head"), c = el("button", "ssg-x", "Close"); c.type = "button"; c.addEventListener("click", slClose);
      h.appendChild(el("h3", null, "Learn more")); h.appendChild(c); sh.appendChild(h); sh.appendChild(el("div", "sl-body")); bd.appendChild(sh); document.body.appendChild(bd);
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && SL.x) slClose(); });
    }
    slDraw(); bd.classList.add("open"); bd.querySelector(".sl-body").scrollTop = 0;
    if (!SL.docs[k] && db) db.doc("live/learn-" + k).get().then(function (sn) { if (sn.exists) { SL.docs[k] = sn.data(); slDraw(); } }, function () {});
  }
  function slClose() { var bd = $("sheet-sl"); if (bd) bd.classList.remove("open"); SL.x = null; }
  function slDraw() {
    var x = SL.x, bd = $("sheet-sl"); if (!x || !bd) return;
    var b = bd.querySelector(".sl-body"), d = SL.docs[slK(x)], busy = SL.busy === slK(x); b.textContent = "";
    b.appendChild(el("h4", "sl-t", slT(x)));
    if (d && d.bg) {
      [["Background", d.bg], ["Why it matters", d.why], ["What's next", d.next]].forEach(function (r) { if (r[1]) { b.appendChild(el("b", "sl-h", r[0])); b.appendChild(el("p", "sl-p", r[1])); } });
      var left = Date.parse(d.at) + SL_WAIT * 60000 - Date.now(), f = el("div", "cl-foot cl-foot-re"), st = clStamp(d.at), rb = el("button", "cl-re" + (left > 0 || busy ? " cl-wait" : ""));
      if (st) { st.textContent += " for everyone"; f.appendChild(st); }
      rb.type = "button"; rb.appendChild(icon("sparkle")); rb.appendChild(el("span", null, busy ? "Writing…" : left > 0 ? "Rewrite in " + clLeftText(left) : "Rewrite"));
      rb.addEventListener("click", function () { if (busy) return; if (left > 0) toast("This was written for everyone. Anyone can ask Claude for a new one at " + timeText(new Date(Date.now() + left).toISOString()) + "."); else slGo(x); });
      f.appendChild(rb); b.appendChild(f);
    } else {
      b.appendChild(el("p", "sl-p sl-mu", "Claude reads up on this story and writes the background, why it matters and what's next. One write-up is shared by everyone."));
      var go = el("button", "dv-btn main sl-go"); go.type = "button"; go.disabled = busy; go.appendChild(icon("sparkle")); go.appendChild(el("span", null, busy ? "Claude is writing…" : "Write it"));
      go.addEventListener("click", function () { slGo(x); }); b.appendChild(go);
    }
  }
  function slGo(x) {
    var pass = slatePass(), k = slK(x); if (!pass) { toast("Log in first to use Claude."); return; }
    SL.busy = k; slDraw();
    var done = function (j) { if (SL.busy === k) SL.busy = 0; if (j && j.doc) SL.docs[k] = j.doc; else toast((j && j.error) || "Couldn't reach Slate's server. Try again."); slDraw(); };
    fetch("/api/learn", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: pass, key: k, title: slT(x), url: slU(x), text: String(x.text || "").slice(0, 1200) }) })
      .then(function (r) { return r.json().catch(function () { return { error: "Claude didn't answer. Try again." }; }); }).then(done, function () { done(null); });
  }
