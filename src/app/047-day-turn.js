  // ---------- the day turning over (Web 3.245.2, reworked 3.329.1) ----------
  // DJ, Dec 13: "It should switch to Today at midnight if no in progress games are going on the previous days slate".
  // DJ, Dec 29: "Don't move the slate page to the next days slate if previous matchups from the day before are still live.
  // Barring delays". From midnight to 4 AM at home the day before stays "today" (todayInHome in 030-helpers.js) until this has
  // seen that day's whole slate with nothing live on it; then it marks the day ended (slate.dayEnd) and the slate moves by itself.
  // A game in a delay, suspended, or more than 30 minutes late to start doesn't hold the slate. Nothing holds past 4 AM.
  // Once the day has ended it never comes back: going back a day after that is just looking at yesterday.
  // Runs from render() (which already runs every minute and on every score) and when the app comes back to the screen.
  var dtLast = "", dtWait = 0;
  function dayTurnLive(g) {
    var sc = scoreRaw(g.id), now = Date.now(), t = new Date(g.start).getTime();
    if (sc && sc.state === "post") return false;
    if (sc && sc.state === "in") return !/delay|suspend|postpon|cancel/i.test(sc.detail || "");
    if (isNaN(t) || now < t) return false;
    if (LIVE_PRE[g.id] && now - LIVE_PRE[g.id] < 6 * 60000) return now < t + 30 * 60000;   // ESPN says it hasn't started
    // started, but no score here yet (the app was just opened or was asleep): it holds until its score comes in
    return ESPN_URLS[g.league] ? now < t + 4 * 3600000 : status(g).kind === "live";
  }
  // everything that says which games are on that slate and how they stand is in (or has had 20 seconds to come in)
  function dayTurnReady() {
    if (!state.settingsLoaded || !state.lineupLoaded || (state.slateStatus !== "ready" && state.slateStatus !== "empty")) { dtWait = 0; return false; }
    if (!dtWait) dtWait = Date.now();
    return (!!state.scoresAt && SLATE_PARTS.every(function (k) { return k in (state.slateParts || {}); })) || Date.now() - dtWait > 20000;
  }
  function dayTurn() {
    var prev = shiftDate(calInHome(), -1);
    if (hourInHome() < 4 && dayEnded() < prev && state.date === prev && dayTurnReady()) {
      computeSlate();   // render() works the slate out after this runs, so the list here could be from before the rules loaded
      if (!lineupGames().some(dayTurnLive)) { dayEnd = prev; todayMemo = null; try { localStorage.setItem("slate.dayEnd", prev); } catch (e) {} }
    }
    var t = todayInHome();
    if (dtLast && t !== dtLast && state.date === dtLast) { var from = dtLast; setTimeout(function () { if (state.date === from) setDate(todayInHome()); }, 0); }
    dtLast = t;
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && dtLast) { dayTurn(); render(); } });
