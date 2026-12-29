  // ---------- capabilities ----------
  function waitForClaude(ms) {
    return new Promise(function (resolve) {
      var t0 = Date.now();
      (function poll() { if (window.claude && typeof window.claude.use === "function") return resolve(window.claude); if (Date.now() - t0 > ms) return resolve(null); setTimeout(poll, 100); })();
    });
  }
  // 4.0.7: the first page appears as it is, with nothing fading or sliding into place (020-base.css, data-up)
  setTimeout(function () { document.documentElement.setAttribute("data-up", ""); }, 700);
  waitForClaude(4000).then(function (c) {
    if (!c) { state.slateStatus = "nodb"; render(); return; }
    return Promise.all([c.use("db"), c.use("user")]).then(function (res) {
      db = res[0]; var user = res[1];
      if (!db) { state.slateStatus = "nodb"; render(); return; }
      var idp = user && typeof user.id === "function" ? user.id() : Promise.resolve(null);
      var ownp = !user ? Promise.resolve(false) : typeof user.isOwner === "function" ? Promise.resolve(user.isOwner()) : Promise.resolve(true);
      return Promise.all([Promise.resolve(idp).catch(function () { return null; }), ownp.catch(function () { return false; })]).then(function (r) {
        var id = r[0]; uid = id || null; state.isOwner = !!r[1];
        if (!state.isOwner) state.teams = [];
        if (uid) {
          actLoad();
          // settings that couldn't be read: ask again (sooner at first, then every 30 seconds while Slate is on screen) and save nothing until they
          // arrive. It used to carry on with the starting teams and rules, and the next change saved those over the person's own (Dec 26, 2026)
          var again = function (fn, n) { setTimeout(function () { if (document.hidden) again(fn, n); else fn(n + 1); }, Math.min(30000, 2000 * Math.pow(2, n))); };
          var loadNotify = function (n) {
            db.doc("prefs/notify").get().then(function (ps) {
              state.notify = mergeDefaults(NOTIFY_DEFAULTS, ps.exists ? ps.data() : null);
              state.notifyLoaded = true; render();
              var tz0 = ""; try { tz0 = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
              if (!ps.exists || (tz0 && (ps.data() || {}).tz !== tz0)) saveNotify();
            }, function () { again(loadNotify, n); });
          };
          var useSettings = function (d) {
            if (Array.isArray(d.teams)) state.teams = d.teams.slice();
            if (d.look) state.look = d.look;
            if (d.accent) state.accent = d.accent;
            if (d.textSize) state.textSize = d.textSize;
            if (typeof d.textSizeWide === "string") state.textSizeWide = d.textSizeWide;
            if (typeof d.font === "string") state.font = d.font;
            if (d.device === "duo" || d.device === "iphone") state.device = d.device;
            if (d.navPos) state.navPos = d.navPos;
            if (d.watchVia === "apps" || d.watchVia === "yttv") state.watchVia = d.watchVia;
            if (typeof d.foldNudge === "number") state.foldNudge = d.foldNudge;
            state.rules = normRules(d.rules || (d.autoAdd === false ? { favorites: false } : null));
            if (typeof d.tickerLeague === "string") state.tickerLeague = d.tickerLeague;
            if (typeof d.showScores === "boolean") state.showScores = d.showScores;
            if (Array.isArray(d.hiddenLeagues)) state.hiddenLeagues = d.hiddenLeagues.slice();
            if (Array.isArray(d.gamesOrder)) state.gamesOrder = d.gamesOrder.slice();
            if (Array.isArray(d.players)) state.players = d.players.slice();
            if (Array.isArray(d.teamOrder)) state.teamOrder = d.teamOrder.slice();
            if (d.pvStyle === "bullets" || d.pvStyle === "para") state.pvStyle = d.pvStyle;
            if (d.slateSort === "league" || d.slateSort === "time") state.slateSort = d.slateSort;
            if (Array.isArray(d.slateLgOrder)) state.slateLgOrder = d.slateLgOrder.slice();
            if (d.slateFold && typeof d.slateFold === "object") state.slateFold = Object.assign({}, d.slateFold);
            if (d.walRules && typeof d.walRules === "object") state.walRules = Object.assign({}, d.walRules);
            if (Array.isArray(d.newsletters)) state.newsletters = d.newsletters.filter(function (k) { return NL_LIST.some(function (x) { return x[0] === k; }); });
            applyLook(); applyLayout();
          };
          // 4.0.7 (DJ, Dec 29: loading glitches "when opening the app after it was closed"): every open used to show "Loading your slate…"
          // until the settings came back (up to 1.2 seconds). The phone's own copy draws the slate at once; nothing is saved from it
          // (state.settingsOld) until the server's copy is in. A change made in that moment is put on top of the server's copy.
          var setDoc = db.collection("data/users/" + uid).doc("settings"), old = setDoc.peek && slatePass() ? setDoc.peek() : null, oldD = old && old.exists ? old.data() : null, oldB = "";
          if (oldD) {
            useSettings(oldD); oldB = clone(settingsBody()); state.settingsLoaded = state.settingsOld = true;
            var np = state.isOwner ? db.doc("prefs/notify").peek() : null; if (np && np.exists) { state.notify = mergeDefaults(NOTIFY_DEFAULTS, np.data()); state.notifySeen = true; }
          }
          var loadSettings = function (n) { setDoc.get().then(function (snap) {
            state.settingsFail = false;
            var d = snap.exists ? snap.data() : null, mine = state.settingsOld && state.settingsEdited, same = state.settingsOld && !mine && d && JSON.stringify(d) === JSON.stringify(oldD);
            if (d && mine) { var nowB = settingsBody(); Object.keys(nowB).forEach(function (k) { if (JSON.stringify(nowB[k]) !== JSON.stringify(oldB[k])) d[k] = nowB[k]; }); }
            if (d && !same) useSettings(d);
            state.settingsLoaded = true; state.settingsOld = state.settingsEdited = false; if (mine) saveSettings();
            maybeAutoAdd(); if (!same) render(); setTimeout(plrTeamsFresh, 4000);
            if (!state.isOwner) { state.notifyLoaded = true; render(); return; }
            loadNotify(0);
          }, function () {
            if (!slatePass()) { state.settingsLoaded = true; return; }  // just looking around: there are no settings to wait for
            if (!state.settingsFail) { state.settingsFail = true; state.teams = []; toast("Couldn't load your teams and settings. Trying again…", null, 6000); render(); }
            again(loadSettings, n);
          }); };
          loadSettings(0);
        } else { var lo0 = localGet(); if (Array.isArray(lo0.teams)) state.teams = lo0.teams.slice(); state.rules = normRules(lo0.rules); if (lo0.tickerLeague) state.tickerLeague = lo0.tickerLeague; state.settingsLoaded = true; render(); }
        subscribe();
        if (state.isOwner) db.doc("prefs/load").onSnapshot(function (s) { state.loadReq = s.exists ? s.data() : null; render(); }, function () {});
      });
    });
  }).catch(function () { state.slateStatus = "nodb"; render(); });
