  // ---------- full-game highlights on YouTube for a finished game (Web 3.212.0) ----------
  // DJ (Dec 3, 2026): "I don't want ESPN's short form highlight videos. I want to wait until full game highlights are released,
  // usually on YouTube, and provide a link to them." scripts/videos.py (in the 10-minute tick) finds each finished game's video
  // on the official channels' feeds, or for slate games by a YouTube search kept to verified channels, and saves videos/<day>;
  // the worker serves it at /api/videos?d=<day>. No match, no link: nothing shows until a real video is found.
  // The link shows the channel, never the video's title, because some titles carry the score.
  var VID_CSS =
    ".gv-vid{gap:6px;text-decoration:none}.gv-vid svg{width:12px;height:12px;fill:currentColor}" +
    ".gv-vid small{font-size:inherit;font-weight:600;color:var(--muted)}" +
    ".tray-vid{display:flex;margin:10px 0 2px}.tray-vid .gv-vid{height:36px;padding:0 14px;font-size:14px}";
  (function () { var st = document.createElement("style"); st.id = "vid-css"; st.textContent = VID_CSS; document.head.appendChild(st); })();

  var VID = {};   // day -> { at, games, busy }
  function vidLoad(day) {
    var c = VID[day] || (VID[day] = { at: 0, games: {} });
    if (c.busy || Date.now() - c.at < 4 * 60000) return;   // a new video can arrive with each 10-minute tick
    c.busy = true;
    fetch("/api/videos?d=" + encodeURIComponent(day)).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      c.busy = false; c.at = Date.now();
      var nx = (d && d.games) || {}, changed = JSON.stringify(nx) !== JSON.stringify(c.games);
      c.games = nx;
      if (changed && day === state.date) vidRedraw();
    }, function () { c.busy = false; c.at = Date.now(); });
  }
  function vidRedraw() {
    try {
      if (state.view === "game" && !($("view-lineup") && !$("view-lineup").hidden) && !($("view-games") && !$("view-games").hidden)) keepScroll(renderGame);
      else render();   // the cards show Highlights too (4.15.0); render draws only the pages on screen and waits for a finger to lift
    } catch (e) {}
  }
  function vidFor(g) {
    if (!g || g.custom || status(g).kind !== "over") return null;
    vidLoad(state.date);
    return (VID[state.date].games || {})[g.id] || null;
  }
  function vidPlay() {
    var NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
    s.setAttribute("viewBox", "0 0 12 12"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", "M2.5 1.2v9.6L10.5 6z"); s.appendChild(p); return s;
  }
  // a game's official condensed game (DJ, Dec 31, 2026): the card's button plays it until highlights are posted (v.cond); after
  // that it comes along as v.c, and the Videos row shows both (kpVids, 207-story-clips.js). It says what it is wherever it shows
  function vidKind(v) { return v.cond ? "Condensed game" : "Full-game highlights"; }
  // the capsule: "▶ Highlights" on the matchup page, "▶ Full-game highlights · NBA" in the quick look
  function vidBtn(g, long) {
    var v = vidFor(g); if (!v) return null;
    var url = "https://www.youtube.com/watch?v=" + v.v;
    var a = el("a", "gv-act gv-vid"); a.href = url; a.target = "_blank"; a.rel = "noopener";
    a.appendChild(vidPlay()); a.appendChild(document.createTextNode(long || v.cond ? vidKind(v) : "Highlights"));
    if (long && v.ch) a.appendChild(el("small", null, "· " + vidCh(v.ch)));
    a.setAttribute("aria-label", "Watch the " + vidKind(v).toLowerCase() + " on YouTube" + (v.ch ? ", from " + v.ch : ""));
    a.addEventListener("click", function (e) {
      e.stopPropagation();
      if (inApp()) { e.preventDefault(); nativePost({ t: "open", url: url }); }   // the YouTube app, or Safari
    });
    return a;
  }
  // a finished card's right column: "Highlights" with the play arrow, playing in Slate's own video sheet like the Videos row (4.15.0)
  function vidSide(g) {
    var f = kpFull(g); if (!f) return null;
    var b = el("button", "net net-hl", f.yt.v.cond ? "Condensed" : "Highlights"); b.type = "button";
    b.setAttribute("aria-label", "Play the " + f.h.replace(/^[FC]/, function (c) { return c.toLowerCase(); }) + ": " + pairText(g, function (sd) { return g[sd]; }, " at "));
    b.addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); lpPlay(f.yt); });
    return b;
  }
  function vidCh(ch) { return ch.replace(/ EA SPORTS$/, "").replace(/ Digital Network$/, "").replace(/^Major League Soccer$/, "MLS"); }
