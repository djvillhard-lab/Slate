  // 3.253.3 (speed review, Dec 15, 2026): never ask ESPN for the same thing twice at the same moment.
  // Several parts of a page ask for the same scoreboard within a fraction of a second of each other (the slate, live
  // scores and the weather icons on first load; the rankings and the live scores on Box Office): measured Dec 15, three
  // requests for each of the day's college scoreboards inside 0.2 seconds. Every ESPN read on the page now goes through
  // here: a second ask for an address that is on its way, or that arrived in the last 3 seconds, gets a copy of the same
  // answer. ESPN itself only changes an answer about every 10 seconds, and the fastest poll in the app is every 4
  // (Live feed), so nothing on screen is any older than before. Anything else (saves, Slate's server, the database,
  // a request that can be cancelled) goes straight through untouched.
  // 4.75.0: a game that moved to another day can stay on its old day's list at ESPN, with the new time (the Rose Bowl, Jan 1, 2027). The day's
  // document says which (moved on slates/<day>, scripts/slates.py), and every scoreboard read here puts it right: off the old day, onto the new one.
  var MVD = {}; try { MVD = JSON.parse(localStorage.getItem("slate-moved") || "{}") || {}; } catch (e) {}
  function mvAll() {
    var ch = false; ((state.slate && state.slate.moved) || []).forEach(function (m) { if (m && m.ev && JSON.stringify(MVD[m.ev]) !== JSON.stringify(m)) { MVD[m.ev] = m; ch = true; } });
    if (ch) { Object.keys(MVD).forEach(function (k) { if (Date.parse(MVD[k].start || MVD[k].was) < Date.now() - 14 * 864e5) delete MVD[k]; }); try { localStorage.setItem("slate-moved", JSON.stringify(MVD)); } catch (e) {} }
    return MVD;
  }
  // the lists to change for one scoreboard address: off = events to drop, add = {event: the list it is on}; null when there is nothing to do
  function mvFor(url) {
    var x = /\/sports\/([^?]+)\/scoreboard\?dates=(\d{8})(?:&|$)/.exec(url); if (!x) return null;
    var all = mvAll(), r = { day: x[2], off: {}, add: {} }, n = 0;
    Object.keys(all).forEach(function (ev) {
      var m = all[ev], to = m.start ? etDate(Date.parse(m.start)) : ""; if (!m.on || !to || !(ESPN_URLS[m.lg] || []).some(function (u) { return u.split("&")[0] === x[1]; })) return;
      if (to === x[2] && m.on !== to) { r.add[ev] = m.on; n++; } else if (m.on === x[2]) { r.off[ev] = 1; n++; }
    });
    return n ? r : null;
  }
  (function () {
    if (typeof window.fetch !== "function" || window.__slateEspnOnce) return;
    window.__slateEspnOnce = true;
    var real = window.fetch, held = {}, KEEP = 3000;
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : "";
      if (url.indexOf("https://site.api.espn.com/") !== 0 || (init && ((init.method && String(init.method).toUpperCase() !== "GET") || init.signal || init.body))) return real.apply(this, arguments);
      var h = held[url];
      if (!h) {
        var mv = null; try { mv = mvFor(url); } catch (e) {}
        h = held[url] = real.call(window, url, init).then(function (r) {
          if (!mv || !r.ok) return r;
          return r.clone().json().then(function (j) {
            if (!Array.isArray(j.events)) return r;
            j.events = j.events.filter(function (e) { return !mv.off[e.id]; });
            var need = Object.keys(mv.add).filter(function (ev) { return !j.events.some(function (e) { return String(e.id) === ev; }); }), days = {};
            need.forEach(function (ev) { days[mv.add[ev]] = 1; });
            return Promise.all(Object.keys(days).map(function (d) { return real.call(window, url.replace("dates=" + mv.day, "dates=" + d), init).then(function (q) { return q.ok ? q.json() : {}; }, function () { return {}; }); })).then(function (ls) {
              ls.forEach(function (l) { (l.events || []).forEach(function (e) { if (need.indexOf(String(e.id)) !== -1) j.events.push(e); }); });
              return new Response(JSON.stringify(j), { status: 200, headers: { "content-type": "application/json" } });
            });
          }).catch(function () { return r; });
        }).then(function (r) {
          setTimeout(function () { if (held[url] === h) delete held[url]; }, KEEP);
          return r;
        }, function (e) { if (held[url] === h) delete held[url]; throw e; });
      }
      return h.then(function (r) { return r.clone(); });
    };
  })();
