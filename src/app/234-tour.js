  // ---------- Slate in a minute: the video that replaced the app tour (3.261.0; the tour was 3.205.0 to 3.258.2) ----------
  // DJ, Dec 2: "make it available for existing users as a card on top of slate page". The card opens the video; closing
  // the card asks once more; watching it to the end (or past 90%) removes the card. Settings > Help and about plays it
  // again. DRAFT: only an admin (DJ) sees the card and the Settings row until TOUR_ALL is true. Notes: docs/pages/tour.md.
  var TOUR_ALL = false;
  // 3.258.0 (DJ, Dec 16): the tour became a walkthrough of what Slate does today, for people already using it. TOUR_REV
  // goes up when the tour gets a real round of new stops: a "done" or "skip" from an older tour no longer counts, so the
  // card comes back once for everyone.
  // 3.263.1 (DJ: "I don't have the slate page banner for the video"): watching the first video to the end saved done:3,
  // so the remade one never showed. TOUR_REV now also names the video file's version: re-make the video, bump TOUR_REV,
  // and the card comes back for everyone with the new one.
  // 3.264.2 (DJ: "too marketing focused. It should still be focused on navigating the app"): the video now films the app being used, tap by tap.
  var TOUR_REV = 5;
  // 3.261.0 (DJ, Dec 16: "What if instead of a guided tour, you create a short marketing video", then "Video only, retire
  // the tour"): the card, Settings > Help and about and the end of the new user setup open the Slate video
  // (media/slate-video.mp4, a minute, recorded from the real app: scripts/shots.py --video, docs/pages/tour.md). Until
  // DJ approves it (TOUR_ALL), only DJ gets the card and the Settings row; new people get the video after the setup. The
  // guided tour (3.205.0 to 3.258.2: a ring around one thing at a time) is gone; its notes stay in docs/pages/tour.md.
  var VID_SRC = "media/slate-video.mp4?v=" + TOUR_REV;
  var vid = { el: null, done: false };
  function vidOpen(preview) {
    if (vid.el) return;
    if (state.menuOpen) { state.menuOpen = false; render(); }
    var o = el("div", "vid"); o.id = "vid"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Slate in a minute");
    var v = document.createElement("video"); v.className = "vid-v"; v.muted = true; v.autoplay = true; v.controls = true; v.preload = "auto";
    v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.setAttribute("aria-label", "A one-minute video of what Slate does");
    var x = el("button", "vid-x", "Close"); x.type = "button"; x.addEventListener("click", function () { vidClose(preview); });
    var end = el("div", "vid-end"); end.hidden = true;
    end.appendChild(el("b", null, "That's Slate in a minute"));
    end.appendChild(el("span", null, "Watch it again any time from Settings > Help and about."));
    var acts = el("div", "vid-acts");
    var again = el("button", "vid-again", "Watch again"); again.type = "button"; again.addEventListener("click", function () { end.hidden = true; v.currentTime = 0; v.play().catch(function () {}); });
    var ok = el("button", "vid-ok", "Done"); ok.type = "button"; ok.addEventListener("click", function () { vidClose(preview); });
    acts.appendChild(again); acts.appendChild(ok); end.appendChild(acts);
    v.addEventListener("ended", function () { vid.done = true; end.hidden = false; });
    v.addEventListener("timeupdate", function () { if (v.duration && v.currentTime / v.duration > 0.9) vid.done = true; });
    v.addEventListener("error", function () { if (!v.getAttribute("src")) return; vidClose(true); toast("The video didn't load. Check your connection and try again.", null, 4000); });
    var top = el("div", "vid-top"); top.appendChild(el("b", null, "Slate in a minute")); top.appendChild(x);
    o.appendChild(top); o.appendChild(v); o.appendChild(end);
    document.body.appendChild(o); document.documentElement.classList.add("vid-on");
    vid.el = o; vid.done = false;
    // 3.261.1: the site sends files whole (no byte ranges), and an iPhone won't play a video it can't fetch in pieces,
    // so the page fetches it (2.7 MB) and plays its own copy
    var wait = el("p", "vid-wait", "Loading the video…"); o.appendChild(wait);
    fetch(VID_SRC).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) {
      if (vid.el !== o) return;
      vid.url = URL.createObjectURL(b); v.src = vid.url; wait.remove();
      var pl = v.play(); if (pl && pl.catch) pl.catch(function () {});
    }).catch(function () { if (vid.el === o) { vidClose(true); toast("The video didn't load. Check your connection and try again.", null, 4000); } });
  }
  function vidClose(preview) {
    if (!vid.el) return;
    var v = vid.el.querySelector("video"); if (v) { try { v.pause(); } catch (e) {} v.removeAttribute("src"); try { v.load(); } catch (e) {} }
    if (vid.url) { URL.revokeObjectURL(vid.url); vid.url = ""; }
    vid.el.remove(); vid.el = null; document.documentElement.classList.remove("vid-on");
    if (vid.done && !preview) tourMark("done");
    if (state.view === "lineup") keepScroll(renderLineup);
    if (!vid.done && !preview && !tourSeen()) toast("The card stays on your slate until you watch the video.", null, 4000);
  }
  // the end of the new user setup (232-welcome.js) words its last page from here, so it says video or tour to match
  function tourWords() {
    // until DJ approves the video (TOUR_ALL), a new person's setup just ends on their slate
    if (!tourFor() && !(typeof wl === "object" && wl.preview)) return { step: "Your slate", h: "You're all set", p: "Your slate is set. Change any of it later in Settings.", stops: [], go: "Go to my slate", skip: "", app: "Your slate is waiting the first time you open the app." };
    return { step: "Watch the video", h: "Slate in a minute", p: "Your slate is set. A one-minute video shows where everything is and what it does. Watch it again any time from Settings > Help and about.",
      stops: [["Your slate", "Tonight's games, a quick look and the full matchup."], ["View", "Four designs, light or dark, and text size."], ["Suggestions and Friends", "Games your rules missed, and what your friends are watching."], ["Getting around", "The bar, the day arrows, Explore, All games and Settings."]],
      go: "Watch the video", skip: "Skip the video", app: "The video plays the first time you open the app.", seen: "the video" };
  }
  var tour = { ask: false };
  function tourFor() { return TOUR_ALL || isAdmin(); }
  function tourSeen() { try { var v = localStorage.getItem("slate-tour") || ""; return v && v.split(":")[1] == TOUR_REV ? v : ""; } catch (e) { return ""; } }
  // "done" (finished it) or "skip" (closed the card and said yes): kept on the phone and in the person's own documents,
  // so a second phone or the app and Safari agree
  function tourMark(how) {
    how = how + ":" + TOUR_REV;
    try { localStorage.setItem("slate-tour", how); } catch (e) {}
    if (db && uid && slatePass()) db.collection("data/users/" + uid).doc("tour").set({ state: how, at: new Date().toISOString(), v: SLATE_VERSION }).then(function () {}, function () {});
  }
  (function () {
    var n = 0, t = setInterval(function () {
      if (++n > 60) { clearInterval(t); return; }
      if (!db || !uid) return;
      clearInterval(t);
      if (tourSeen() || !slatePass()) return;
      db.collection("data/users/" + uid).doc("tour").get().then(function (s) {
        var d = s.exists ? s.data() || {} : null;
        if (d && d.state) { try { localStorage.setItem("slate-tour", d.state); } catch (e) {} if (state.view === "lineup") keepScroll(renderLineup); }
      }, function () {});
    }, 500);
  })();
  function tourCard() {
    if (!tourFor() || !slatePass() || tourSeen() || vid.el) return null;
    if (typeof smOn === "function" && smOn()) return null;
    var c = el("div", "app-upd tour-card"); c.id = "tour-card";
    if (tour.ask) {
      c.classList.add("ask");
      var t = el("div", "tc-ask"); t.appendChild(el("b", null, "Skip the video?")); t.appendChild(el("em", null, "The card goes away. The video is in Settings > Help and about."));
      c.appendChild(t);
      var acts = el("div", "tc-acts");
      var keep = el("button", "tc-keep", "Keep it"); keep.type = "button"; keep.addEventListener("click", function () { tour.ask = false; keepScroll(renderLineup); });
      var skip = el("button", "tc-skip", "Skip video"); skip.type = "button"; skip.addEventListener("click", function () { tour.ask = false; tourMark("skip"); keepScroll(renderLineup); toast("Video card removed. It's in Settings > Help and about."); });
      acts.appendChild(keep); acts.appendChild(skip); c.appendChild(acts);
      return c;
    }
    var go = el("button", "au-go"); go.type = "button";
    go.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>';
    var sp = el("span"); sp.appendChild(el("b", null, "Slate in a minute")); sp.appendChild(el("em", null, "A one-minute tour: where everything is and what it does.")); go.appendChild(sp);
    go.addEventListener("click", function () { vidOpen(false); });
    var x = el("button", "au-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Close the tour card");
    x.addEventListener("click", function () { tour.ask = true; keepScroll(renderLineup); });
    c.appendChild(go); c.appendChild(x);
    return c;
  }
  // after the welcome walkthrough (232-welcome.js calls this): a new person goes straight into the tour; DJ's "Try the
  // new user setup" preview gets it too, without saving that it was taken
  // force: the new user setup's last page (3.212.0), where every new person starts the tour themselves
  function tourAfterWelcome(preview, force) {
    if (!preview && !tourFor()) return;  // DJ: "Let me test and approve before pushing for all users"
    setTimeout(function () { vidOpen(!!preview); }, 700);
  }
  // ---------- Settings > Help and about: Take the app tour ----------
  function tourSetRow() {
    var acts = $("help-acts"); if (!acts) return;
    var b = $("set-tour");
    if (!b) {
      b = el("button", "navrow sa"); b.type = "button"; b.id = "set-tour";
      b.innerHTML = '<i class="sa-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/></svg></i>' +
        '<span><b>Watch Slate in a minute</b><span>A one-minute video of what Slate does</span></span><span class="chev">›</span>';
      b.addEventListener("click", function () { state.setPage = ""; vidOpen(false); });
      acts.appendChild(b);
    }
    b.hidden = !tourFor();
  }
  tourSetRow();
  (function () { var n = 0, t = setInterval(function () { tourSetRow(); if (++n > 20) clearInterval(t); }, 1000); })();
