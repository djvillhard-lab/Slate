  // ---------- the day turning over (Web 3.245.2) ----------
  // DJ, Dec 13: "It should switch to Today at midnight if no in progress games are going on the previous days slate".
  // At midnight at home the slate moves to the new day by itself, if you were on the day that just ended. If a game on
  // that slate is still going (live, or past its start and waiting on a delay), the old day stays "today" (dayHold in
  // 030-helpers.js) until the last of those games ends, then it moves. Nothing holds past 4 AM. Once it has moved it
  // never moves back: going back a day after that is just looking at yesterday.
  // Runs from render() (which already runs every minute and on every score) and when the app comes back to the screen.
  var dtLast = "";
  function dayTurnLive(g) { var s = status(g); return s.kind === "live" || (s.kind === "upcoming" && !!s.late); }
  function dayTurn() {
    var cal = calInHome(), prev = shiftDate(cal, -1), was = dayHeld(), hold = "";
    if (hourInHome() < 4 && state.date === prev && (was === prev || dtLast === prev)) {
      if (state.slateStatus === "ready" && state.slateIds) hold = lineupGames().some(dayTurnLive) ? prev : "";
      else if (state.slateStatus === "loading") hold = prev;   // its games aren't in yet: decide once they are
    }
    if (hold !== was) { dayHold = hold; todayMemo = null; try { if (hold) localStorage.setItem("slate.dayHold", hold); else localStorage.removeItem("slate.dayHold"); } catch (e) {} }
    var t = todayInHome();
    if (dtLast && t !== dtLast && state.date === dtLast) { var from = dtLast; setTimeout(function () { if (state.date === from) setDate(todayInHome()); }, 0); }
    dtLast = t;
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && dtLast) { dayTurn(); render(); } });
