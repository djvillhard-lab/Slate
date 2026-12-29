  // ---------- weather at the game (Web 3.241.0; DJ, Dec 12, 2026) ----------
  // Football, soccer and baseball cards show a small line under the TV channel (3.243.0, DJ): a dome when the game is under a roof,
  // otherwise the weather at kickoff, one icon by priority: snow, then rain (or storms), then wind, then cold, then the sky
  // (sunny, clear night, partly cloudy, cloudy). The quick look says it after the venue, on the same line; the matchup page
  // has a full Weather report (feels like, wind, rain chance, and the hours through the game).
  // Where: the stadium comes from ESPN's scoreboard, which the app already reads (recLearn → wxLearn): its town and whether
  // it's indoors (football and baseball; soccer has a short list of roofed grounds below). The forecast comes from Slate's
  // server (/api/wx, worker/weather.js, Open-Meteo, free), asked about once an hour for games in the next 7 days,
  // and kept on the phone so the icons are there right away next time. Football falls back on ESPN's own forecast.
  var WX_ON = { football: 1, soccer: 1, baseball: 1 };
  var WX_EVERY = 60 * 60000, WX_DAYS = 7;
  // soccer grounds with a roof that closes (ESPN has no indoor flag for soccer); the roof icon shows there
  var WX_ROOF = /^(bc place|mercedes-benz stadium|johan cruijff arena|veltins-arena|merkur spiel-arena|stade pierre-mauroy|decathlon arena|principality stadium|estadio santiago bernabeu|santiago bernabeu)$/;
  var WX_VEN = {}, WX = {}, WX_ASKED = {}, wxAsking = false, wxFailAt = 0;
  try { var wx0 = JSON.parse(localStorage.getItem("slate.wx") || "null"); if (wx0 && wx0.v === 2) { WX_VEN = wx0.ven || {}; WX = wx0.fc || {}; } } catch (e) {}
  function wxSave() {
    var cut = Date.now() - 3 * 86400000, ven = {}, fc = {};
    Object.keys(WX_VEN).forEach(function (k) { if ((WX_VEN[k].at || 0) > cut) ven[k] = WX_VEN[k]; });
    Object.keys(WX).forEach(function (k) { if ((WX[k].at || 0) > cut) fc[k] = WX[k]; });
    WX_VEN = ven; WX = fc;
    try { localStorage.setItem("slate.wx", JSON.stringify({ v: 2, ven: ven, fc: fc })); } catch (e) {}
  }
  function wxKey(lg, name, ms) { return recKey(lg, name) + "|" + etDate(ms); }
  function wxTown(s) { return String(s || "").replace(/[,;~<>\\\/]/g, " ").replace(/\s+/g, " ").trim(); }
  // learn each game's stadium from a scoreboard ESPN sent (both teams, so a soccer home/away swap still finds it)
  function wxLearn(lg, evs) {
    if (!WX_ON[BX_SPORT[lg]]) return false;
    var changed = false;
    (evs || []).forEach(function (e) {
      var c = e.competitions && e.competitions[0]; if (!c) return;
      var v = c.venue || {}, ad = v.address || {}, t = new Date(e.date).getTime(); if (isNaN(t)) return;
      var roof = v.indoor === true || (BX_SPORT[lg] === "soccer" && WX_ROOF.test(String(v.fullName || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim()));
      var cp = String(ad.city || "").split(","), town = wxTown(cp[0]), reg = wxTown(ad.state || cp[1] || ""), x = { in: roof ? 1 : 0, p: town ? town + "," + reg + "," + wxTown(ad.country || (ad.state ? "USA" : "")) : "", h: new Date(t).toISOString().replace(/[-T:]/g, "").slice(0, 10), at: Date.now() };
      var w = e.weather || (c.weather || null);
      if (w && w.conditionId) { x.ec = Number(w.conditionId) || 0; x.et = w.temperature != null ? Number(w.temperature) : null; }
      (c.competitors || []).forEach(function (k) {
        var nm = (k.team || {}).displayName; if (!nm) return;
        var key = wxKey(lg, nm, t), o = WX_VEN[key];
        if (o && x.ec == null && o.ec != null && o.h === x.h) { x.ec = o.ec; x.et = o.et; }   // 4.0.7: ESPN drops its forecast at kickoff; keep the last one until Slate's arrives, so the weather doesn't blink off
        if (!o || o.in !== x.in || o.p !== x.p || o.h !== x.h || o.ec !== x.ec || o.et !== x.et) { if (!o || o.in !== x.in || o.ec !== x.ec) changed = true; WX_VEN[key] = x; WX_VEN._dirty = 1; }
        else o.at = x.at;
      });
    });
    if (WX_VEN._dirty) { delete WX_VEN._dirty; wxSave(); }
    return changed;
  }
  function wxVenue(g) {
    if (!g || g.custom || !WX_ON[BX_SPORT[g.league]]) return null;
    var t = new Date(g.start).getTime(); if (isNaN(t)) return null;
    return WX_VEN[wxKey(g.league, g.home, t)] || WX_VEN[wxKey(g.league, g.away, t)] || null;
  }
  // what to show for a game: { k: icon kind, say: words for screen readers and the matchup line } or null
  function wxOf(g) {
    var v = wxVenue(g); if (!v) return null;
    if (v.in) return { k: "dome", say: BX_SPORT[g.league] === "soccer" ? "Under a roof" : "Indoors" };
    var f = v.p && WX[v.p + "~" + v.h];
    if (f && f.c != null) return wxPick(f.c, f.t, f.w, f.g, f.d);
    if (v.ec) return wxPickEspn(v.ec, v.et);   // football: ESPN's own forecast until Slate's arrives
    return null;
  }
  // one icon by priority: snow, rain, wind, cold, then the sky. c = WMO weather code (Open-Meteo)
  function wxPick(c, t, w, gu, day) {
    var temp = t != null ? Math.round(t) + "°" : "", wind = w != null && w >= 8 ? "wind " + Math.round(w) + " mph" + (gu != null && gu >= w + 8 ? ", gusts " + Math.round(gu) : "") : "";
    var parts = function (word) { return [word, temp, wind].filter(Boolean).join(" · "); };
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { k: "snow", say: parts("Snow") };
    if (c >= 95) return { k: "storm", say: parts("Storms") };
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return { k: "rain", say: parts(c <= 57 ? "Drizzle" : "Rain") };
    if ((w != null && w >= 15) || (gu != null && gu >= 25)) return { k: "wind", say: parts("Windy") };
    if (t != null && t <= 32) return { k: "cold", say: parts("Cold") };
    if (c === 45 || c === 48) return { k: "cloud", say: parts("Fog") };
    if (c === 3) return { k: "cloud", say: parts("Cloudy") };
    if (c === 2) return { k: day === 0 ? "part-n" : "part", say: parts("Partly cloudy") };
    return { k: day === 0 ? "moon" : "sun", say: parts(day === 0 ? "Clear" : c === 1 ? "Mostly sunny" : "Sunny") };
  }
  // ESPN's football forecast (AccuWeather's condition numbers): no wind in it
  function wxPickEspn(id, t) {
    var temp = t != null ? Math.round(t) + "°" : "", parts = function (word) { return [word, temp].filter(Boolean).join(" · "); };
    if ((id >= 19 && id <= 23) || id === 29 || id === 43 || id === 44) return { k: "snow", say: parts("Snow") };
    if ((id >= 15 && id <= 17) || id === 41 || id === 42) return { k: "storm", say: parts("Storms") };
    if ((id >= 12 && id <= 14) || id === 18 || (id >= 24 && id <= 26) || id === 39 || id === 40) return { k: "rain", say: parts("Rain") };
    if (id === 32) return { k: "wind", say: parts("Windy") };
    if (t != null && t <= 32) return { k: "cold", say: parts("Cold") };
    if ((id >= 6 && id <= 8) || id === 11 || id === 38) return { k: "cloud", say: parts("Cloudy") };
    if (id === 3 || id === 4) return { k: "part", say: parts("Partly cloudy") };
    if (id === 35 || id === 36) return { k: "part-n", say: parts("Partly cloudy") };
    if (id >= 33 && id <= 37) return { k: "moon", say: parts("Clear") };
    return { k: "sun", say: parts("Sunny") };
  }
  var WX_PATH = {
    dome: "M3 19h18M4 19a8 8 0 0 1 16 0M12 11v8M8 12.1l1.5 6.9M16 12.1l-1.5 6.9",
    sun: "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    moon: "M20 14.6A8.2 8.2 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6z",
    cloud: "M7 19h10.5a4 4 0 0 0 .4-8A6 6 0 0 0 6.4 11.3 3.9 3.9 0 0 0 7 19z",
    part: "M8 3v1.5M3.6 4.6l1 1M2 9h1.5M5 11.3a3.5 3.5 0 1 1 6-3.6M9 20h8.5a3.6 3.6 0 0 0 .3-7.2 5.3 5.3 0 0 0-10.2 1.4A2.9 2.9 0 0 0 9 20z",
    "part-n": "M10.6 6.8A4.4 4.4 0 0 1 5.4 12 4.6 4.6 0 0 0 7.6 3.2a4.4 4.4 0 0 0 3 3.6zM9 20h8.5a3.6 3.6 0 0 0 .3-7.2 5.3 5.3 0 0 0-10.2 1.4A2.9 2.9 0 0 0 9 20z",
    rain: "M7 15h10.5a3.6 3.6 0 0 0 .4-7.2A5.6 5.6 0 0 0 7 8.5 3.3 3.3 0 0 0 7 15zM8 18l-1 3M12 18l-1 3M16 18l-1 3",
    storm: "M7 14h10.5a3.6 3.6 0 0 0 .4-7.2A5.6 5.6 0 0 0 7 7.5 3.3 3.3 0 0 0 7 14zM12.5 14l-2 4h3l-2 4",
    snow: "M7 14h10.5a3.6 3.6 0 0 0 .4-7.2A5.6 5.6 0 0 0 7 7.5 3.3 3.3 0 0 0 7 14zM8 17.5v.01M12 17.5v.01M16 17.5v.01M10 20.5v.01M14 20.5v.01",
    wind: "M3 8h10.5a2.5 2.5 0 1 0-2.5-2.5M3 12h15.5a2.5 2.5 0 1 1-2.5 2.5M3 16h7",
    cold: "M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0zM12 9v7"
  };
  function wxSvg(k) {
    var NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg"), pa = document.createElementNS(NS, "path");
    sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("fill", "none"); sv.setAttribute("stroke", "currentColor"); sv.setAttribute("stroke-width", k === "snow" ? "2.2" : "1.8"); sv.setAttribute("stroke-linecap", "round"); sv.setAttribute("stroke-linejoin", "round"); sv.setAttribute("aria-hidden", "true");
    pa.setAttribute("d", WX_PATH[k] || WX_PATH.cloud); sv.appendChild(pa); return sv;
  }
  function wxIcon(w, cls) {
    var ic = el("span", "wx-ic wx-" + w.k + (cls ? " " + cls : "")); ic.appendChild(wxSvg(w.k)); return ic;
  }
  // the card: a small line under the TV channel in the card's right-hand stack, the icon and the temperature ("☁ 52°")
  // (3.243.0, DJ: "it should be part of the lines of text on the right side of the matchup card"; he saw it above the clock
  // and below the channel; below keeps the time or clock as the top line. 3.242.0 had it by the top-right tag, 3.241.0 by
  // the time). Upcoming and live games; a final drops it. Safe to call again (Suggestions replaces the tag after).
  function wxCorner(row, g) {
    if (!row || !g) return;
    var side = row.querySelector(":scope > .g-side"); if (!side) return;
    var old = side.querySelector(":scope > .s-wx"); if (old) old.remove();
    var st = status(g).kind, w = st === "upcoming" || st === "live" ? wxOf(g) : null; if (!w) return;
    var ln = el("span", "s-wx"), m = /(-?\d+)°/.exec(w.say);
    ln.appendChild(wxIcon(w)); if (m && w.k !== "dome") ln.appendChild(document.createTextNode(m[1] + "°"));
    ln.setAttribute("role", "img"); ln.setAttribute("aria-label", "Weather: " + w.say); ln.title = w.say;
    side.appendChild(ln);
  }
  // the quick look: the weather after the venue, on the same line ("Hard Rock Stadium, Miami Gardens, FL · Cloudy · 52°")
  function wxLine(g) {
    var w = wxOf(g); if (!w) return null;
    var sp = el("span", "wx-say"); sp.appendChild(wxIcon(w));
    sp.appendChild(document.createTextNode(w.k === "wind" || w.k === "dome" ? w.say.replace(/, gusts \d+/, "") : w.say.split(" · ").slice(0, 2).join(" · "))); return sp;
  }
  // the matchup page's Weather report: kickoff conditions, feels like, wind, rain or snow chance, then the hours through the game
  var WX_DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  var WX_HRS = { football: 3, baseball: 3, soccer: 2 };
  function wxReport(g) {
    var v = wxVenue(g); if (!v) return null;
    var w = wxOf(g); if (!w) return null;
    var c = gvCard(null, "wx-card"), top = el("div", "wx-top");
    top.appendChild(wxIcon(w, "wx-big"));
    if (w.k === "dome") {
      var dm = el("div", "wx-main"); dm.appendChild(el("b", null, BX_SPORT[g.league] === "soccer" ? "Under a roof" : "Indoors"));
      dm.appendChild(el("span", null, "Played under a roof, so the weather outside won't matter.")); top.appendChild(dm); c.appendChild(top); return c;
    }
    var f = v.p && WX[v.p + "~" + v.h], ok = f && f.c != null, word = w.say.split(" · ")[0];
    var main = el("div", "wx-main"), t = ok ? f.t : v.et;
    main.appendChild(el("b", null, word + (t != null ? " · " + Math.round(t) + "°" : "")));
    if (ok && f.f != null && Math.abs(f.f - f.t) >= 3) main.appendChild(el("span", null, "Feels like " + f.f + "°"));
    top.appendChild(main); c.appendChild(top);
    if (ok) {
      var facts = el("div", "wx-facts"), snow = (f.c >= 71 && f.c <= 77) || f.c === 85 || f.c === 86 || (f.t != null && f.t <= 32);
      var add = function (k, val) { var d = el("div", "wx-fact"); d.appendChild(el("span", null, k)); d.appendChild(el("b", null, val)); facts.appendChild(d); };
      if (f.w != null) add("Wind", f.w + " mph" + (f.wd != null && f.w >= 3 ? " " + WX_DIRS[Math.round(f.wd / 45) % 8] : "") + (f.g != null && f.g >= f.w + 5 ? ", gusts " + f.g : ""));
      if (f.p != null) add((snow ? "Snow" : "Rain") + " chance", f.p + "%");
      c.appendChild(facts);
      var n = WX_HRS[BX_SPORT[g.league]] || 3, hrs = (f.hr || []).slice(0, n);
      if (hrs.length) {
        var strip = el("div", "wx-hours"), t0 = Date.UTC(+v.h.slice(0, 4), +v.h.slice(4, 6) - 1, +v.h.slice(6, 8), +v.h.slice(8, 10));
        [f].concat(hrs).forEach(function (x, i) {
          var hw = wxPick(x.c, x.t, x.w, x.g, x.d), cell = el("div", "wx-hr");
          cell.appendChild(el("span", "wx-hr-t", i ? new Date(t0 + i * 3600000).toLocaleTimeString("en-US", { hour: "numeric" }) : "Kickoff"));
          cell.appendChild(wxIcon(hw)); cell.appendChild(el("b", null, x.t + "°"));
          cell.appendChild(el("span", "wx-hr-p", x.p != null ? x.p + "%" : ""));
          cell.setAttribute("aria-label", (i ? "" : "Kickoff: ") + hw.say + (x.p != null ? ", " + x.p + "% chance of rain or snow" : ""));
          strip.appendChild(cell);
        });
        c.appendChild(el("p", "wx-sub", "Through the game"));
        c.appendChild(strip);
      }
      c.appendChild(el("p", "pv-at", "Forecast from Open-Meteo, checked " + nlTime(f.at)));
    } else c.appendChild(el("p", "pv-at", "ESPN's forecast at kickoff"));
    return c;
  }
  // ask Slate's server for the forecast of every outdoor game in the next 7 days (or on now) whose forecast is over an hour old
  function wxAsk() {
    if (!window.SLATE_SELF || wxAsking || document.hidden || Date.now() - wxFailAt < 10 * 60000) return;
    var now = Date.now(), want = {};
    games().forEach(function (g) {
      var v = wxVenue(g); if (!v || v.in || !v.p) return;
      var t = new Date(g.start).getTime(); if (t > now + WX_DAYS * 86400000 || t < now - 4 * 3600000) return;
      var s = scoreRaw(g.id); if (s && s.state === "post") return;
      var k = v.p + "~" + v.h, f = WX[k]; if ((f && now - (f.at || 0) < WX_EVERY) || now - (WX_ASKED[k] || 0) < 5 * 60000) return;
      want[k] = 1;
    });
    var items = Object.keys(want).sort().slice(0, 40); if (!items.length) return;
    wxAsking = true; items.forEach(function (k) { WX_ASKED[k] = now; });
    fetch("/api/wx?v=" + encodeURIComponent(items.join(";"))).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      wxAsking = false; if (!j || !j.wx) { wxFailAt = Date.now(); return; }
      var changed = false, at = Date.now();
      items.forEach(function (k) {
        var x = j.wx[k], o = WX[k];
        if (!x) { if (!j.partial) { if (o) o.at = at; else WX[k] = { at: at }; } return; }   // nothing for it (past the forecast): asked again in an hour
        if (!o || o.c !== x.c || o.t !== x.t || o.w !== x.w || o.g !== x.g || o.d !== x.d) changed = true;
        x.at = at; WX[k] = x;
      });
      wxSave(); if (changed) liveRender();
    }, function () { wxAsking = false; wxFailAt = Date.now(); });
  }
