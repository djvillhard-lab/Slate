  // 3.253.3 (speed review, Dec 15, 2026): never ask ESPN for the same thing twice at the same moment.
  // Several parts of a page ask for the same scoreboard within a fraction of a second of each other (the slate, live
  // scores and the weather icons on first load; the rankings and the live scores on Box Office): measured Dec 15, three
  // requests for each of the day's college scoreboards inside 0.2 seconds. Every ESPN read on the page now goes through
  // here: a second ask for an address that is on its way, or that arrived in the last 3 seconds, gets a copy of the same
  // answer. ESPN itself only changes an answer about every 10 seconds, and the fastest poll in the app is every 4
  // (Live feed), so nothing on screen is any older than before. Anything else (saves, Slate's server, the database,
  // a request that can be cancelled) goes straight through untouched.
  (function () {
    if (typeof window.fetch !== "function" || window.__slateEspnOnce) return;
    window.__slateEspnOnce = true;
    var real = window.fetch, held = {}, KEEP = 3000;
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : "";
      if (url.indexOf("https://site.api.espn.com/") !== 0 || (init && ((init.method && String(init.method).toUpperCase() !== "GET") || init.signal || init.body))) return real.apply(this, arguments);
      var h = held[url];
      if (!h) {
        h = held[url] = real.call(window, url, init).then(function (r) {
          setTimeout(function () { if (held[url] === h) delete held[url]; }, KEEP);
          return r;
        }, function (e) { if (held[url] === h) delete held[url]; throw e; });
      }
      return h.then(function (r) { return r.clone(); });
    };
  })();
