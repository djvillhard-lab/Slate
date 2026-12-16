  // ----- 3.259.0 (DJ, Dec 16: a story about the Jokic-Morant scuffle: "I'm sure there's a clip of it out there. Would love to have
  // that clip embedded here"): a story about one moment in a game gets ESPN's own clip of that moment. ESPN is the league's TV
  // partner and posts these on the game itself (videos?event=), so the clip is official, never a re-upload. The story's team ->
  // its game that day or the day before (the shared scoreboard) -> the game's clips -> the clip whose headline names a player the
  // story names AND an action it names (ejected, scuffle, buzzer...). Nothing shows until a clip matches that well. Full-game
  // "Game Highlights" clips are left out (those come from the official YouTube channels, docs/pages/game.md).
  var SC = { m: {}, ev: {} };
  var SC_GEN = /^(after|late|early|game|games|gets|with|from|into|over|that|this|their|they|them|then|than|what|when|where|while|will|just|more|most|some|team|teams|first|second|third|fourth|quarter|half|period|inning|points|point|scores|score|scored|plus|makes|make|take|takes|goes|play|plays|night|season|tuesday|monday|wednesday|thursday|friday|saturday|sunday|highlights|highlight|nice|big|huge|pointer|pointers|basket|baskets|shot|shots|goal|goals|down|left|right|home|road|wins|lead|leads|state|against)$/;
  function scWords(s) { return String(s || "").replace(/[’']s\b/g, "").match(/[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ'-]{3,}/g) || []; }
  function scStem(w) { w = w.toLowerCase(); return w.length > 5 ? w.slice(0, 5) : w; }
  // how well a clip's headline fits the story: 0 unless it shares a player's name and an action word with it
  function scFit(v, x, skip) {
    var hay = {}; scWords([x.title, x.text, x.why, x.tag].join(" ")).forEach(function (w) { var k = scStem(w); hay[k] = hay[k] || (/^[A-Z]/.test(w) ? 2 : 1); });
    var name = 0, act = 0, seen = {};
    scWords(v.headline).forEach(function (w) {
      var k = scStem(w); if (seen[k] || skip[k] || SC_GEN.test(w.toLowerCase()) || !hay[k]) return; seen[k] = 1;
      if (/^[A-Z\u00C0-\u00DE]/.test(w) && hay[k] === 2) name++; else act++;   // a name is capitalized in both
    });
    return name && act ? name + act : 0;
  }
  function scOk(u, re) { u = String(u || ""); return /^https:\/\//.test(u) && re.test(u.split("/")[2] || "") ? u : ""; }
  function scClip(v) {
    var s = ((v.links || {}).source) || {}, mp4 = scOk((s.HD || {}).href || s.href, /(^|\.)(akamaized\.net|espn\.com|espncdn\.com)$/);
    var web = scOk((((v.links || {}).web) || {}).href, /(^|\.)espn\.com$/);
    return mp4 ? { id: String(v.id), h: String(v.headline || ""), d: Number(v.duration) || 0, mp4: mp4, th: scOk(v.thumbnail, /(^|\.)(akamaized\.net|espncdn\.com|espn\.com)$/), web: web } : null;
  }
  function scEvClips(lg, ev) {
    var c = SC.ev[ev]; if (c && Date.now() - c.at < 600000) return c.p;
    var p = rkFetch(bxApi(lg, "videos?event=" + ev)).then(function (j) { return ((j && j.videos) || []).filter(function (v) { return !/game highlights|full highlights/i.test(v.headline || ""); }); }, function () { return []; });
    SC.ev[ev] = { at: Date.now(), p: p }; return p;
  }
  // the clip for a story, or null; asked at most every 10 minutes per story (clips go up after the game)
  function scFind(x) {
    var t = x.t || (x.team ? nwTeam(x.team, x.lg) : null), key = x.url || x.title, c = SC.m[key];
    if (!window.SLATE_SELF || !t || !bxBase(x.lg) || !key) return Promise.resolve(null);
    if (c && (c.v || Date.now() - c.at < 600000)) return c.p;
    var ms = x.ms || Date.parse(x.at) || Date.now(), ab = String(t.abbr || "").toLowerCase(), nm = String(t.name || "").toLowerCase();
    var mine = function (e) { var cp = (e.competitions || [])[0] || {}; return Date.parse(e.date) < Date.now() && (cp.competitors || []).some(function (k) { var tm = k.team || {}; return (ab && String(tm.abbreviation || "").toLowerCase() === ab) || String(tm.displayName || "").toLowerCase() === nm; }); };
    // a story's time can be off by hours (when the write-up ran, not when it happened), so the day around it is read
    var days = [ms - 86400000, ms, ms + 86400000].filter(function (t) { return t < Date.now() + 3600000; }).map(etDate).filter(function (d, i, a) { return a.indexOf(d) === i; });
    var p = Promise.all(days.map(function (d) { return bxDayEvents(x.lg, d); })).then(function (r) {
      var evs = [].concat.apply([], r).filter(mine).sort(function (a, b) { return Date.parse(b.date) - Date.parse(a.date); }).slice(0, 2);
      return Promise.all(evs.map(function (e) {
        var skip = {}; (((e.competitions || [])[0] || {}).competitors || []).forEach(function (k) { var tm = k.team || {}; scWords([tm.displayName, tm.location, tm.name, tm.shortDisplayName].join(" ")).forEach(function (w) { skip[scStem(w)] = 1; }); });
        return scEvClips(x.lg, e.id).then(function (vs) { return vs.map(function (v) { return { v: v, f: scFit(v, x, skip) }; }); });
      }));
    }).then(function (rs) {
      var best = null; [].concat.apply([], rs).forEach(function (r) { if (r.f >= 2 && (!best || r.f > best.f)) best = r; });
      var v = best ? scClip(best.v) : null; SC.m[key].v = v; return v;
    }, function () { return null; });
    SC.m[key] = { at: Date.now(), p: p, v: null }; return p;
  }
  function scLen(d) { return d ? Math.floor(d / 60) + ":" + ("0" + d % 60).slice(-2) : ""; }
  // a slot under the story: empty until a clip matches, then a row with the clip's picture that plays it in a sheet
  function scSlot(x, cls) {
    var s = el("div", "sc-slot" + (cls ? " " + cls : ""));
    var draw = function (v) {
      if (!v || s.firstChild) return;
      var b = el("button", "sc-clip"); b.type = "button"; b.setAttribute("aria-label", "Play the clip: " + v.h);
      var ph = el("span", "lp-vth"); if (v.th) { var im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.src = v.th; im.addEventListener("error", function () { im.remove(); }); ph.appendChild(im); } ph.appendChild(el("i", "lp-play")); if (v.d) ph.appendChild(el("em", null, scLen(v.d))); b.appendChild(ph);
      var m = el("span", "sc-cm"); m.appendChild(el("b", null, "Watch the clip")); m.appendChild(el("span", null, v.h)); m.appendChild(el("em", null, "ESPN")); b.appendChild(m);
      b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); scPlay(v); });
      s.appendChild(b);
    };
    var c = SC.m[x.url || x.title]; if (c && c.v) draw(c.v); else scFind(x).then(draw);
    return s;
  }
  // plays in a sheet on the page body, so a redraw for a score never stops it (the same sheet as full-game highlights)
  function scPlay(v) {
    scClose(); var bg = el("div", "lp-pl"); bg.id = "sc-pl"; bg.setAttribute("role", "dialog"); bg.setAttribute("aria-label", "Clip");
    var box = el("div", "lp-plb"), fw = el("div", "lp-plf"), vd = document.createElement("video");
    vd.src = v.mp4; if (v.th) vd.poster = v.th; vd.controls = true; vd.autoplay = true; vd.playsInline = true; vd.setAttribute("playsinline", ""); vd.preload = "auto";
    fw.appendChild(vd); box.appendChild(fw);
    var meta = el("div", "lp-plm"), t = el("div"); t.appendChild(el("b", null, v.h)); var sub = el("span", null, "ESPN" + (v.d ? " · " + scLen(v.d) : "")); t.appendChild(sub); meta.appendChild(t); box.appendChild(meta);
    vd.addEventListener("error", function () { sub.textContent = "This clip won't play here. Open it on ESPN."; });
    var row = el("div", "lp-plr");
    if (v.web) { var a = el("a", "dv-btn"); a.href = v.web; a.target = "_blank"; a.rel = "noopener"; a.appendChild(el("span", null, "Open on ESPN")); a.addEventListener("click", function (e) { if (inApp()) { e.preventDefault(); nativePost({ t: "open", url: v.web }); } }); row.appendChild(a); }
    var cl = el("button", "dv-btn main"); cl.type = "button"; cl.appendChild(el("span", null, "Close")); cl.addEventListener("click", scClose); row.appendChild(cl); box.appendChild(row);
    bg.addEventListener("click", function (e) { if (e.target === bg) scClose(); });
    bg.appendChild(box); document.body.appendChild(bg);
    SC.esc = function (e) { if (e.key === "Escape") scClose(); }; document.addEventListener("keydown", SC.esc);
  }
  function scClose() { var b = document.getElementById("sc-pl"); if (b) { var vd = b.querySelector("video"); if (vd) vd.pause(); b.remove(); } if (SC.esc) { document.removeEventListener("keydown", SC.esc); SC.esc = null; } }
