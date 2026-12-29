/* Slate self-hosted: stands in for the Claude artifact database, backed by Supabase (same paths). */
(function () {
  var C = window.SLATE_SELF;
  var sb = window.supabase.createClient(C.url, C.key, { auth: { persistSession: false } });
  // 3.178.3: a link that carries a passcode never quietly replaces the one this phone is already logged in with
  // (anyone could send such a link); it asks first
  function swapOk(next) { try { var cur = localStorage.getItem("slate-pass") || ""; return !cur || cur === next || window.confirm("This link logs this phone in to a different Slate profile. Switch profiles?"); } catch (e) { return true; } }
  try { var m = /[#&]pass=([^&]+)/.exec(location.hash); if (m) { var hp = decodeURIComponent(m[1]); history.replaceState(null, "", location.pathname + location.search); if (swapOk(hp)) localStorage.setItem("slate-pass", hp); } } catch (e) {}
  function pass() { try { return localStorage.getItem("slate-pass") || ""; } catch (e) { return ""; } }
  // ---- the log-in and sign-up page (3.55.0): a real page instead of the old pop-up prompt ----
  // Log in with a passcode, sign up with an invite (a link from DJ: /#invite=CODE, or the code typed in), or just look around.
  // Styles: src/styles/085-welcome.css.
  var inviteCode = "";
  try {
    var mi = /[#&]invite=([A-Za-z0-9-]{6,40})/.exec(location.hash);
    if (mi) { inviteCode = mi[1]; history.replaceState(null, "", location.pathname + location.search); }
  } catch (e) {}
  function post(path, body) {
    return fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { j = j || {}; j.status = r.status; return j; }, function () { return { status: r.status, error: "Something went wrong. Try again." }; }); },
        function () { return { status: 0, error: "No connection. Check your signal and try again." }; });
  }
  // ---- Sign in with Google (3.95.0, worker/google.js, google.html) ----
  // Google can't sign in inside the iPhone app, so Slate gets a one-time ticket and opens google.html in Safari; this
  // phone then checks every few seconds until the browser is done. On the website the same tab goes there and back.
  // kind "link": tie Google to the profile this phone is logged in as. "signin": log this phone in as the profile tied to
  // the Google account. done(answer) gets {ok, kind, email} or {error}; a sign-in reloads the page as that profile.
  function nativeHost() {
    var w = window;
    try { while (w.parent && w.parent !== w && !(w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.slate)) w = w.parent; } catch (e) {}
    try { return w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.slate ? w.webkit.messageHandlers.slate : null; } catch (e) { return null; }
  }
  var gPoll = null;
  function topWin() { try { return window.top || window; } catch (e) { return window; } }
  // the app build can show Google in Apple's sign-in sheet and do Sign in with Apple (3.114.0; older builds can't)
  function inApp() { try { return !!(topWin().SLATE_NATIVE || nativeHost()); } catch (e) { return false; } }
  function canSheet() { try { var n = topWin().SLATE_NATIVE; return !!(n && n.auth && nativeHost()); } catch (e) { return false; } }
  window.slateCanApple = canSheet;
  // Sign in with Apple (the app only): kind "link" or "signin", like slateGoogle; the answer comes straight back
  window.slateApple = function (kind, done) {
    done = done || function () {};
    var host = nativeHost(); if (!host || !canSheet()) { done({ error: "Sign in with Apple needs the newest Slate app." }); return; }
    topWin().__slateAppleCb = function (token, nonce, e) {
      if (!token) { done({ error: e || "Sign in with Apple didn't finish. Try again." }); return; }
      var body = { kind: kind, token: token, nonce: nonce }; if (kind === "link") body.pass = pass();
      post("/api/google/apple", body).then(function (r) {
        if (r.ok && r.kind === "signin" && r.pass) { signedIn(r.pass, r.id, r.name, false, r.admin); return; }
        done(r);
      });
    };
    host.postMessage({ t: "apple" });
  };
  window.slateGoogle = function (kind, done) {
    done = done || function () {};
    var body = { kind: kind }; if (kind === "link") body.pass = pass();
    return post("/api/google/start", body).then(function (j) {
      if (!j.t) { done({ error: j.error || "Couldn't start. Try again." }); return; }
      var url = location.origin + "/google.html#t=" + j.t, host = nativeHost();
      if (!host) {  // the website: this tab goes to Google and comes back (google.html finishes with the second half)
        try { sessionStorage.setItem("slate-gs", j.s); sessionStorage.setItem("slate-gt", j.t); } catch (e) {}
        location.href = url; return;
      }
      var sheet = canSheet();
      if (sheet) host.postMessage({ t: "auth", url: url + "&app=1" }); else host.postMessage({ t: "open", url: url });
      if (gPoll) clearInterval(gPoll);
      var until = Date.now() + 15 * 60000, busy = false;
      function check() {
        if (busy || document.visibilityState === "hidden") return;
        if (Date.now() > until) { clearInterval(gPoll); gPoll = null; done({ error: "That took too long. Try again." }); return; }
        busy = true;
        post("/api/google/poll", { t: j.t, s: j.s }).then(function (r) {
          busy = false; if (r.wait || r.status === 0) return;
          clearInterval(gPoll); gPoll = null; document.removeEventListener("visibilitychange", check);
          if (r.ok && r.kind === "signin" && r.pass) { signedIn(r.pass, r.id, r.name, false, r.admin); return; }
          done(r);
        });
      }
      gPoll = setInterval(check, 3000); document.addEventListener("visibilitychange", check);
      // the app's sign-in sheet closed: finished (check now) or closed early (one last check, then stop)
      if (sheet) topWin().__slateAuthCb = function (ok) {
        busy = false; check();
        if (!ok) setTimeout(function () { if (!gPoll) return; clearInterval(gPoll); gPoll = null; document.removeEventListener("visibilitychange", check); done({ error: "cancel" }); }, 2500);
      };
      done({ opened: true, sheet: sheet });
    });
  };
  // Google sent the browser back to the home page instead of google.html: hand the answer to google.html
  try { if (/[?&](code|error)=/.test(location.search) && sessionStorage.getItem("slate-gt")) location.replace("/google.html" + location.search); } catch (e) {}
  // the iPhone app's public TestFlight link (3.155.0): the server sends it with the invite check and sign-up, and the
  // end of the walkthrough (232-welcome.js) offers it. Only someone on an iPhone or iPad in a browser is pointed to it.
  function keepApp(j) { try { if (j && typeof j.app === "string") localStorage.setItem("slate-app-link", j.app); } catch (e) {} }
  window.slateWantsApp = function () {
    var u = ""; try { u = localStorage.getItem("slate-app-link") || ""; } catch (e) {}
    var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return u && ios && !window.SLATE_NATIVE && !nativeHost() && !/[?&]native=/.test(location.search) ? u : "";
  };
  // the iPhone app, opened from Safari right after an invite's setup (slatedj://open#h=<ticket>, 3.156.0): the ticket
  // is traded for this phone's own key, and the app opens logged in as that person (worker/signup.js /api/handoff)
  window.slateHandoff = function (t) {
    if (pass() && !window.confirm("This link logs this phone in to a different Slate profile. Switch profiles?")) return;
    post("/api/handoff", { action: "redeem", t: String(t || "") }).then(function (j) {
      if (j.ok && j.key) { try { localStorage.setItem("slate-handed", "1"); } catch (e) {} signedIn(j.key, j.id, j.name, false, j.admin === true); return; }
      if (!pass()) gate("login", j.error || "Couldn't log in from Safari. Log in with your passcode.");
    });
  };
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function signedIn(passcode, id, name, fresh, admin, user) {
    try {
      if (user) localStorage.setItem("slate-username", user);
      if (typeof admin === "boolean") localStorage.setItem("slate-admin", admin ? "1" : ""); else localStorage.removeItem("slate-admin");
      localStorage.setItem("slate-pass", passcode); localStorage.setItem("slate-user", id); localStorage.setItem("slate-user-name", name || "");
      localStorage.removeItem("slate-view-only"); if (fresh) localStorage.setItem("slate-welcome", "1");
    } catch (e) {}
    location.reload();
  }
  function gate(mode, msg, preview) {
    var old = document.getElementById("gate"); if (old) old.remove();
    var g = mk("div", "gate"); g.id = "gate"; g.setAttribute("role", "dialog"); g.setAttribute("aria-modal", "true");
    var box = mk("form", "gate-in"); box.setAttribute("novalidate", ""); g.appendChild(box);
    box.appendChild(mk("div", "gate-mark", "Slate"));
    var err = mk("p", "gate-err"); err.setAttribute("role", "alert"); err.hidden = !msg; err.textContent = msg || "";
    // 3.212.0 (DJ: the new user setup in the Explore look): the fields sit in one card, like Explore's
    var card = null;
    function field(label, type, auto, ph, hint) {
      var to = card || box, l = mk("label", "gate-f"); l.appendChild(mk("span", null, label));
      var i = mk("input", "field"); i.type = type; i.setAttribute("autocomplete", auto); i.setAttribute("autocapitalize", type === "password" || auto === "username" ? "none" : "words"); i.setAttribute("autocorrect", "off"); i.spellcheck = false; if (ph) i.placeholder = ph;
      l.appendChild(i); if (hint) l.appendChild(mk("em", null, hint)); to.appendChild(l); return i;
    }
    function showBox(inputs, on) {
      var l = mk("label", "gate-show"), c = mk("input"); c.type = "checkbox";
      var set = function () { inputs.forEach(function (i) { i.type = c.checked ? "text" : "password"; }); };
      c.addEventListener("change", set); if (on) { c.checked = true; set(); }
      l.appendChild(c); l.appendChild(mk("span", null, "Show passcode")); (card || box).appendChild(l);
    }
    function newCard() { card = mk("div", "dv-card gate-card"); box.appendChild(card); return card; }
    // the three steps of setting up (DJ: "Make an account, create your Slate rules, tour the app"); the welcome walkthrough draws the same row
    function steps3(on) {
      var st = mk("ol", "st3"); st.setAttribute("aria-label", "Setting up Slate, step " + on + " of 3");
      ["Make an account", "Create your Slate rules", "Tour the app"].forEach(function (t, i) { var li = mk("li", i + 1 === on ? "on" : i + 1 < on ? "done" : null); li.appendChild(mk("i", null, String(i + 1))); li.appendChild(mk("span", null, t)); st.appendChild(li); });
      return st;
    }
    function link(text, fn) { var b = mk("button", "gate-link", text); b.type = "button"; b.addEventListener("click", fn); return b; }
    var go = mk("button", "solid gate-go"); go.type = "submit";
    var busy = false;
    function run(label, promise, done) {
      if (busy) return; busy = true; var was = go.textContent; go.textContent = label; go.disabled = true; err.hidden = true;
      promise.then(function (j) { busy = false; go.textContent = was; go.disabled = false; var m = done(j); if (m) { err.textContent = m; err.hidden = false; } });
    }
    var links = mk("div", "gate-links");
    if (mode === "login") {
      box.appendChild(mk("h1", "gate-h", "Log in"));
      box.appendChild(mk("p", "gate-p", "Use the username and passcode you picked when you set up Slate."));
      newCard();
      var un = field("Username", "text", "username", "", "Had Slate before usernames? Yours is your first name.");
      var pw = field("Passcode", "password", "current-password");
      showBox([pw]); card = null; box.appendChild(err);
      go.textContent = "Log in"; box.appendChild(go);
      // in the iPhone app, a tester DJ added sets up right here, no invite needed (3.210.0, worker/signup.js)
      if (inApp()) { var nw = mk("button", "outline gate-new", "New here? Set up your Slate"); nw.type = "button"; nw.style.cssText = "width:100%;min-height:48px;margin-top:10px;display:flex;align-items:center;justify-content:center;text-align:center"; nw.addEventListener("click", function () { inviteCode = ""; gate("signup"); }); box.appendChild(nw); }
      box.addEventListener("submit", function (e) {
        e.preventDefault(); var u = un.value.trim(), v = pw.value.trim(); if (!u) { un.focus(); return; } if (!v) { pw.focus(); return; }
        run("Logging in…", post("/api/whoami", { user: u, pass: v }), function (j) {
          if (j.id) { signedIn(v, j.id, j.name, false, j.admin, j.user || u.toLowerCase()); return ""; }
          return j.status === 403 ? "That username and passcode didn't work. Check both and try again." : j.status === 0 ? j.error : "Couldn't check that just now. Try again.";
        });
      });
      var gg = mk("button", "outline gate-google"); gg.type = "button";
      gg.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg><span>Sign in with Google</span>';
      gg.addEventListener("click", function () {
        if (busy) return; busy = true; err.hidden = true; gg.disabled = true;
        window.slateGoogle("signin", function (r) {
          busy = false; gg.disabled = false;
          if (r.opened) { if (!r.sheet) { err.textContent = "Finish in Safari, then come back here. Slate opens by itself."; err.className = "gate-p gate-note"; err.hidden = false; } return; }
          if (r.error === "cancel") return;
          err.className = "gate-err"; err.textContent = r.error || "Couldn't sign in. Try again."; err.hidden = false;
        });
      });
      box.appendChild(mk("div", "gate-or", "or"));
      if (canSheet()) {  // Apple asks apps that offer Google sign-in to offer Sign in with Apple too
        var ga = mk("button", "gate-apple"); ga.type = "button";
        ga.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 1.4c0 1.1-.5 2.3-1.2 3.1-.7.9-2 1.6-3 1.6-.1 0-.2 0-.3-.1V5.7c0-1.1.6-2.3 1.2-3 .8-.9 2.1-1.6 3.2-1.7.1.1.1.3.1.4zm4.5 15.7c0 .1-.5 1.6-1.5 3.1-.9 1.3-1.9 2.7-3.4 2.7s-1.9-.9-3.6-.9c-1.7 0-2.3.9-3.7.9-1.4 0-2.3-1.3-3.4-2.8-1.3-1.8-2.3-4.6-2.3-7.3 0-4.3 2.8-6.5 5.6-6.5 1.4 0 2.7.9 3.6.9.9 0 2.2-1 3.9-1 .6 0 2.9.1 4.4 2.2-.1.1-2.4 1.4-2.4 4.2 0 3.3 2.8 4.4 2.8 4.5z"/></svg><span>Sign in with Apple</span>';
        ga.addEventListener("click", function () {
          if (busy) return; busy = true; err.hidden = true; ga.disabled = true;
          window.slateApple("signin", function (r) {
            busy = false; ga.disabled = false; if (r.error === "cancel") return;
            err.className = "gate-err"; err.textContent = r.error || "Couldn't sign in. Try again."; err.hidden = false;
          });
        });
        box.appendChild(ga);
      }
      box.appendChild(gg);
      links.appendChild(link("I have an invite", function () { gate("code"); }));
      links.appendChild(link("Just look around", function () { try { localStorage.setItem("slate-view-only", "1"); } catch (e) {} g.remove(); }));
    } else if (mode === "code") {
      box.appendChild(mk("h1", null, "Use an invite"));
      box.appendChild(mk("p", "gate-p", "Slate is invite only. Open the link DJ sent you, or type the code from the end of it."));
      var cd = field("Invite code", "text", "off"); cd.setAttribute("autocapitalize", "characters");
      box.appendChild(err);
      go.textContent = "Continue"; box.appendChild(go);
      box.addEventListener("submit", function (e) {
        e.preventDefault(); var v = cd.value.trim().replace(/^.*invite=/i, ""); if (!v) { cd.focus(); return; }
        run("Checking…", post("/api/invite-check", { code: v }), function (j) { if (j.ok) { keepApp(j); inviteCode = v; gate("signup"); return ""; } return j.error || "Couldn't check that just now. Try again."; });
      });
      links.appendChild(link("I already have a passcode", function () { gate("login"); }));
    } else {
      // 3.212.0 (DJ): page 1 of the new user setup. What Slate is in a line, the three steps, then first name, username and passcode
      box.appendChild(steps3(1));
      box.appendChild(mk("h1", "gate-h", "Welcome to Slate"));
      box.appendChild(mk("p", "gate-p", "Slate picks the games worth watching every day, your teams plus the best of every league you follow, then follows them live."));
      var sh = mk("div", "dv-sec gate-sec"); sh.appendChild(mk("h3", null, "Make your account")); box.appendChild(sh);
      newCard();
      var nm = field("First name", "text", "given-name");
      var us = field("Username", "text", "username", "", "You'll log in with your username and passcode.");
      var p1 = field("Passcode (8 or more characters)", "password", "new-password");
      showBox([p1], true); card = null; box.appendChild(err);
      go.textContent = "Create my account"; box.appendChild(go);
      box.addEventListener("submit", function (e) {
        e.preventDefault();
        var n = nm.value.trim(), u = us.value.trim().toLowerCase().replace(/^@/, ""), a = p1.value.trim(), m = "";
        if (n.length < 2) { m = "Type your first name."; nm.focus(); }
        else if (!/^[a-z0-9._]{3,20}$/.test(u)) { m = "Pick a username of 3 to 20 letters or numbers (dots and underscores are fine too)."; us.focus(); }
        else if (a.length < 8) { m = "Your passcode needs at least 8 characters."; p1.focus(); }
        if (m) { err.textContent = m; err.hidden = false; return; }
        if (preview) { g.remove(); preview(n); return; }  // DJ trying the new user setup: nothing is sent or saved
        run("Setting up…", post("/api/signup", inviteCode ? { code: inviteCode, name: n, user: u, pass: a } : { app: true, name: n, user: u, pass: a }), function (j) {
          if (j.ok && j.id) { keepApp(j); signedIn(a, j.id, j.name, true, undefined, j.user || u); return ""; }
          return j.error || "Couldn't set that up just now. Try again.";
        });
      });
      if (preview) { box.insertBefore(mk("p", "gate-pv", "Preview: this is what someone sees when they open your invite link. Type any name, username and passcode; nothing is saved."), box.children[1]); links.appendChild(link("Close preview", function () { g.remove(); })); }
      else links.appendChild(link("I already have an account", function () { gate("login"); }));
    }
    box.appendChild(links);
    document.body.appendChild(g);
    var first = box.querySelector("input.field"); if (first) setTimeout(function () { try { first.focus(); } catch (e) {} }, 100);
  }
  function whenBody(fn) { if (document.body) fn(); else document.addEventListener("DOMContentLoaded", fn); }
  // no passcode on this phone yet: show the page (an invite link goes straight to sign-up, after a quick check of the code)
  try {
    var gmsg = ""; try { gmsg = sessionStorage.getItem("slate-gate-msg") || ""; sessionStorage.removeItem("slate-gate-msg"); } catch (e) {}
    if (inviteCode && !pass()) whenBody(function () {
      post("/api/invite-check", { code: inviteCode }).then(function (j) { if (j.ok) { keepApp(j); gate("signup"); } else { var m = j.error || ""; inviteCode = ""; gate("code", m); } });
    });
    else if (!pass() && (gmsg || !localStorage.getItem("slate-view-only"))) whenBody(function () { gate("login", gmsg); });
  } catch (e) {}
  // a change on a phone with no passcode (view only): show the log-in page right then, once, instead of failing quietly
  var asked = false;
  function askPassNow() {
    // never over the sign-up page: a save while the page starts used to swap an invite for "Log in" (3.155.0)
    if (asked || inviteCode || document.getElementById("gate")) return; asked = true;
    setTimeout(function () { gate("login", "This phone isn't logged in, so changes can't save."); }, 50);
  }
  // Settings > Account > Try the new user setup (DJ): the sign-up page as a preview, then done(name)
  window.slatePreviewSignup = function (done) { gate("signup", "", done); };
  // Is this phone logged in as an admin? The server says so at each start (whoami) and checks again on every admin
  // action, so this only decides which rows to show. Until the first answer, the owner's own phone counts.
  window.slateIsAdmin = function () { try { var a = localStorage.getItem("slate-admin"); return !!pass() && (a === "1" || (a === null && who() === "dj")); } catch (e) { return false; } };
  window.slateAskPass = function () { asked = false; gate("login"); };
  // Settings > Log out: this phone forgets the passcode and its saved copies, then shows the log-in page
  window.slateLogOut = function () {
    forgetInApp();
    try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf("slate-doc:") === 0) localStorage.removeItem(k); }); ["slate-pass", "slate-user", "slate-user-name", "slate-view-only", "slate-welcome", "slate-admin", "slate-handed", "slate-own-pass"].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
    location.reload();
  };
  function forgetInApp() { try { var h = nativeHost(); if (h) h.postMessage({ t: "pass", pass: "" }); } catch (e) {} }
  window.__slateRestorePass = function (p) {
    try { p = String(p || ""); if (p.length < 8 || pass() || sessionStorage.getItem("slate-rp")) return; sessionStorage.setItem("slate-rp", "1"); localStorage.setItem("slate-pass", p); localStorage.removeItem("slate-view-only"); } catch (e) { return; }
    location.reload();
  };
  // who this phone belongs to: "dj" (the main passcode) or another person's id from users/registry, found by the worker
  function who() { try { return localStorage.getItem("slate-user") || "dj"; } catch (e) { return "dj"; } }
  function mapPath(p) {
    var m = /^data\/users\/[^/]+\/(.+)$/.exec(p); if (m) p = "mine/user-" + m[1];
    var u = who(); if (u !== "dj" && /^(mine|prefs)\//.test(p)) p = "u/" + u + "/" + p;
    return p;
  }
  function whoami() {
    return fetch("/api/whoami", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: pass() }) })
      .then(function (r) {
        if (r.ok) return r.json();
        // wrong: true only when the server is sure the passcode is nobody's (not when it was busy or the phone is offline)
        if (r.status === 403) return r.json().then(function (j) { return j && j.sure === true ? { wrong: true } : null; }, function () { return null; });
        return null;
      }, function () { return null; });
  }
  // keep the last copy of each document on the phone so the app opens instantly, then catch up from the network
  var CK = "slate-doc:";
  function cacheGet(path) { try { var v = localStorage.getItem(CK + path); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function cachePut(path, row) {
    var v = JSON.stringify(row ? { data: row.data, updated_at: row.updated_at } : { none: true });
    try { localStorage.setItem(CK + path, v); }
    catch (e) {  // full: drop the cached documents of other days and try once more
      try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(CK) === 0 && k !== CK + path) localStorage.removeItem(k); }); localStorage.setItem(CK + path, v); } catch (e2) {}
    }
  }
  function snap(row) { var d = row ? row.data : undefined; return { exists: !!row, data: function () { return d === undefined ? undefined : JSON.parse(JSON.stringify(d)); }, metadata: { fromCache: false } }; }
  // Shared documents (slates, scores, previews, team pages, news...) come straight from Supabase with the public key.
  // A person's own documents (settings, alerts, their News page) come from the server with their passcode, so nobody can
  // read anyone else's (security review, 3.82.0). Asks made at the same moment go in one request.
  var SHARED = /^(slates|scores|previews|teams|standouts|live|box|moments|mfacts|newsdeep|newsbrief|events)\/|^news\/(athletic|newsletters)$|^code\/teamids$/;
  function isShared(path) { return SHARED.test(path); }
  var pq = null;
  // known (3.179.3, the 15-second check only): the updated_at this phone already has for the document, or "none". The
  // server then answers {same: true} instead of sending an unchanged document again. A plain read of the same path in
  // the same request always gets the whole document.
  var SAME = { same: true };
  function fetchPrivate(path, known) {
    if (!pass()) return Promise.resolve(null);  // looking around without a passcode: nothing personal to read
    if (!pq) {
      pq = { paths: {}, since: {}, p: null };
      var q = pq;
      q.p = new Promise(function (res) { setTimeout(res, 30); }).then(function () {
        pq = null;
        return fetch("/api/docs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.keys(q.since).length ? { pass: pass(), paths: Object.keys(q.paths), since: q.since } : { pass: pass(), paths: Object.keys(q.paths) }) })
          .then(function (r) { if (!r.ok) { var e = new Error("read " + r.status); e.code = "unavailable"; throw e; } return r.json(); },
            function () { var e = new Error("offline"); e.code = "unavailable"; throw e; })
          .then(function (j) { var m = {}; (j.rows || []).forEach(function (x) { m[x.path] = { data: x.data, updated_at: x.updated_at }; }); (j.same || []).forEach(function (x) { m[x] = SAME; }); return m; });
      });
    }
    if (typeof known === "string" && !(pq.paths[path] === 1)) { pq.paths[path] = 2; pq.since[path] = known; }
    else { pq.paths[path] = 1; delete pq.since[path]; }
    return pq.p.then(function (m) { return m[path] || null; });
  }
  // 3.243.7 (speed review, Dec 12, 2026): shared documents asked for at the same moment go in one request, like the
  // private ones above. Opening the slate read 20 documents with 20 requests; now they ride together (40 names at most
  // per request, so the address stays short). A document that isn't there comes back as null, as before.
  var sq = null;
  function fetchShared(path) {
    if (!sq) {
      sq = { paths: {}, p: null };
      var q = sq;
      q.p = new Promise(function (res) { setTimeout(res, 30); }).then(function () {
        sq = null;
        var names = Object.keys(q.paths), parts = [];
        for (var i = 0; i < names.length; i += 40) parts.push(names.slice(i, i + 40));
        return Promise.all(parts.map(function (part) {
          var ask = part.length === 1 ? sb.from("docs").select("path,data,updated_at").eq("path", part[0]) : sb.from("docs").select("path,data,updated_at").in("path", part);
          return ask.then(function (r) {
            if (r.error) { var e = new Error(r.error.message); e.code = "unavailable"; throw e; }
            return r.data || [];
          });
        })).then(function (lists) {
          var m = {};
          lists.forEach(function (l) { l.forEach(function (x) { m[x.path] = { data: x.data, updated_at: x.updated_at }; }); });
          return m;
        });
      });
    }
    sq.paths[path] = 1;
    return sq.p.then(function (m) { return m[path] || null; });
  }
  function fetchRow(path) {
    if (!isShared(path)) return fetchPrivate(path).then(function (row) { cachePut(path, row); return row; });
    return fetchShared(path).then(function (row) { cachePut(path, row); return row; });
  }
  var subs = {}, healing = false; // path -> [{cb, err}]
  function notify(path) {
    var list = subs[path]; if (!list || !list.length) return;
    fetchRow(path).then(function (row) { (subs[path] || []).slice().forEach(function (s) { try { s.cb(snap(row)); } catch (e) { console.error(e); } }); }, function () {});
  }
  // The live connection (code review, 3.181.2). It used to listen for every change to every shared document, and each
  // message carries the whole document: about 570 KB in 15 minutes on a busy day (measured Nov 27, 2026), nearly all of
  // it for pages that weren't open. Now it listens only for the documents some page is showing. When that list
  // changes, a new connection for the new list is opened first and the old one closed once the new one is up; then
  // one small check finds anything that changed in between.
  var live = null, liveKey = null, liveT = null, liveN = 0;
  // did any of these change while nothing was listening? One small question (names and times only); a document is
  // read again, and its page told, only when its time differs from the copy this phone has
  // all (Dec 2, 2026): also read a document this phone has no copy of (the 5-minute and back-on-screen checks)
  function caughtUp(paths, all) {
    if (!paths.length) return;
    if (paths.length > 100) { paths.forEach(notify); return; }
    sb.from("docs").select("path,updated_at").in("path", paths).then(function (r) {
      if (r.error || !r.data) return;
      var at = {}; r.data.forEach(function (x) { at[x.path] = x.updated_at; });
      paths.forEach(function (x) { var c = cacheGet(x), had = c ? (c.none ? "none" : c.updated_at) : null; if ((all && had === null) || (had !== null && had !== (at[x] || "none"))) notify(x); });
    }, function () {});
  }
  // A live message already carries the changed document (Dec 2, 2026, Supabase data use): use it instead of downloading the
  // same document again. Its time comes in Postgres's own spelling ("2026-12-02 20:44:07.5+00"), turned into the one the
  // normal reads give, so later checks compare like with like. A message too big to carry it is read the old way.
  function fixAt(t) { t = String(t || "").replace(" ", "T"); return /[+-]\d\d$/.test(t) ? t + ":00" : t; }
  function onLive(p) {
    var n = p.new, path = (n && n.path) || (p.old && p.old.path); if (!path) return;
    var d = n && n.data; if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { d = undefined; } }
    if (!n || n.path !== path || d === undefined || d === null || !n.updated_at || (p.errors && p.errors.length)) { notify(path); return; }
    var row = { data: d, updated_at: fixAt(n.updated_at) };
    cachePut(path, row);
    (subs[path] || []).slice().forEach(function (s) { try { s.cb(snap(row)); } catch (e) { console.error(e); } });
  }
  function listen() {
    clearTimeout(liveT);
    liveT = setTimeout(function () {
      var paths = Object.keys(subs).filter(function (x) { return isShared(x) && (subs[x] || []).length; }).sort();
      // the filter takes up to 100 names, plain characters only; anything else and it listens to everything, as before
      var plain = paths.length <= 100 && paths.every(function (x) { return /^[\w\/.:-]+$/.test(x); });
      var key = !paths.length ? "" : plain ? paths.join(",") : "*";
      if (key === liveKey) return;
      liveKey = key;
      var old = live; live = null;
      if (!key) { if (old) sb.removeChannel(old); return; }
      var opt = { event: "*", schema: "public", table: "docs" }; if (plain) opt.filter = "path=in.(" + key + ")";
      var ch = live = sb.channel("docs-" + (++liveN)).on("postgres_changes", opt, onLive);
      ch.subscribe(function (st) {
        if (st !== "SUBSCRIBED" || live !== ch) return;
        if (old) { sb.removeChannel(old); old = null; }
        caughtUp(paths);
      });
      // the new connection never came up (offline?): let go of the old one anyway; the 5-minute catch-up still runs
      setTimeout(function () { if (old) { sb.removeChannel(old); old = null; } }, 20000);
    }, 800);
  }
  // phones drop the live connection in the background: catch up when the page comes back, and every 5 minutes. Shared
  // documents: one small question (names and times), then only the changed ones are read (Dec 2, 2026; before, every open
  // document was downloaded again each time, 300+ KB on the slate). A person's own documents: the 15-second check below.
  function recheck() {
    var keys = Object.keys(subs).filter(function (x) { return (subs[x] || []).length; });
    caughtUp(keys.filter(isShared), true);
    privCheck();
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) recheck(); });
  setInterval(function () { if (!document.hidden) recheck(); }, 5 * 60000);
  // a person's own documents don't arrive over the live connection: look for changes every 15 seconds while the app is
  // on screen, and pass on only the ones that changed
  function privCheck() {
    if (!pass()) return;
    Object.keys(subs).forEach(function (path) {
      if (isShared(path) || !(subs[path] || []).length) return;
      var was = cacheGet(path), wasAt = was ? (was.none ? "none" : was.updated_at) : null;
      fetchPrivate(path, wasAt).then(function (row) {
        if (row === SAME || (row ? row.updated_at : "none") === wasAt) return;
        cachePut(path, row);
        (subs[path] || []).slice().forEach(function (s) { try { s.cb(snap(row)); } catch (e) { console.error(e); } });
      }, function () {});
    });
  }
  setInterval(function () { if (!document.hidden) privCheck(); }, 15000);
  function doc(p) {
    var path = mapPath(p);
    return {
      // the copy this phone already has, right now (null when it has none): what a page can draw before the network answers
      peek: function () { var c = cacheGet(path); return c ? snap(c.none ? null : c) : null; },
      get: function () {
        // the network copy when it's quick; the phone's copy when the network is slow or down
        var c = cacheGet(path), net = fetchRow(path).then(snap);
        if (!c) return net;
        var local = snap(c.none ? null : c);
        return new Promise(function (res) {
          var done = false, t = setTimeout(function () { if (!done) { done = true; res(local); } }, 1200);
          net.then(function (s2) { if (!done) { done = true; clearTimeout(t); res(s2); } }, function () { if (!done) { done = true; clearTimeout(t); res(local); } });
        });
      },
      set: function (data) {
        // the app's own background notes (bet lines, one-liners, what was opened) never bring up the log-in page: nobody asked to save anything (Dec 21 review)
        if (!pass()) { if (!/[\/-](betlines|activity|livebets|pvlines|dockdiag)$/.test(path)) askPassNow(); var e0 = new Error("No passcode on this device"); e0.code = "permission-denied"; return Promise.reject(e0); }
        // 3.253.8: everyone's saves go through Slate's server, DJ's too (his used to go straight to the database)
        return fetch("/api/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pass: pass(), path: path, data: data }) }).then(function (r) {
          if (!r.ok) {
            // this phone forgot whose it is (someone else's passcode, treated as DJ's): ask the server, then reopen as them
            if (r.status === 403 && !healing) { healing = true; var mine = who(); whoami().then(function (w) { if (w && w.id && w.id !== mine) { try { localStorage.setItem("slate-user", w.id); localStorage.setItem("slate-user-name", w.name || ""); } catch (x) {} location.reload(); } else if (!w || !w.id) healing = false; }); }
            var e = new Error("save " + r.status); e.code = r.status === 403 ? "permission-denied" : "unavailable"; throw e;
          }
          notify(path);
        }, function () { var e = new Error("offline"); e.code = "unavailable"; throw e; });
      },
      onSnapshot: function (cb, err) {
        var s = { cb: cb, err: err }; (subs[path] = subs[path] || []).push(s);
        if (isShared(path)) listen();
        var c = cacheGet(path), shown = null;
        if (c) { shown = c.none ? "none" : c.updated_at; Promise.resolve().then(function () { if ((subs[path] || []).indexOf(s) !== -1) cb(snap(c.none ? null : c)); }); }
        fetchRow(path).then(function (row) {
          if ((subs[path] || []).indexOf(s) === -1) return;
          if (shown !== null && shown === (row ? row.updated_at : "none")) return;  // the cached copy was already current
          cb(snap(row));
        }, function (e) { if (!c && err) err(e); });
        return function () { var l = subs[path] || []; var i = l.indexOf(s); if (i !== -1) l.splice(i, 1); if (isShared(path)) listen(); };
      }
    };
  }
  // check the passcode once; a new phone waits for the answer so it never shows someone else's slate
  var known = (function () { try { return localStorage.getItem("slate-user"); } catch (e) { return null; } })();
  var ready = Promise.resolve();
  if (pass()) {
    var check = whoami().then(function (w) {
      if (w && w.id) { var was = known; try { localStorage.setItem("slate-user", w.id); localStorage.setItem("slate-user-name", w.name || ""); if (typeof w.admin === "boolean") localStorage.setItem("slate-admin", w.admin ? "1" : ""); if (typeof w.own === "boolean") localStorage.setItem("slate-own-pass", w.own ? "1" : "0"); } catch (e) {} if (was && was !== w.id) location.reload(); return; }
      // no answer: offline, or the server couldn't check. The saved passcode stays.
      if (!w || !w.wrong) return;
      // the server is sure this passcode is nobody's: forget it and ask again
      forgetInApp(); try { localStorage.removeItem("slate-pass"); localStorage.removeItem("slate-user"); } catch (e) {} try { sessionStorage.setItem("slate-gate-msg", "That passcode didn't work. Check it and try again."); } catch (e) {} location.reload();
    });
    if (!known) ready = Promise.race([check, new Promise(function (res) { setTimeout(res, 6000); })]);
  } else { try { localStorage.removeItem("slate-user"); } catch (e) {} }
  var db = { doc: doc, collection: function (c) { return { doc: function (id) { return doc(c + "/" + id); } }; } };
  var user = { id: function () { return Promise.resolve("dj"); }, isOwner: function () { return Promise.resolve(!!pass()); } };
  window.claude = { use: function (k) { return ready.then(function () { return k === "db" ? db : k === "user" ? user : null; }); } };
})();
