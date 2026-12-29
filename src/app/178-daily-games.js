
  // ---- Daily games (DJ, Dec 29, 2026): five popular once-a-day sports games, as links at the bottom of today's slate ----
  // Each opens the game's own site. The same five for everyone; only on today's slate, since every one is a new puzzle a day.
  var DAILY_GAMES = [
    ["Connections: Sports Edition", "All sports", "Sort 16 sports words into four hidden groups.", "https://www.nytimes.com/athletic/connections-sports-edition/"],
    ["Poeltl", "NBA", "Guess the mystery player in eight tries.", "https://poeltl.nbpa.com/"],
    ["Immaculate Grid", "All sports", "Fill a 3x3 grid with players who fit each row and column.", "https://www.sports-reference.com/immaculate-grid/"],
    ["Missing 11", "Soccer", "Name the starting lineup from a classic match.", "https://playfootball.games/missing-11/"],
    ["QB Dimes", "Football", "Read the defense, pick your receiver and make the throw. Five snaps a day.", "https://qbdimes.io/"]
  ];
  // 3.328.1 (DJ: "After selecting a daily game, fade it out"): games opened today, on this phone; a new day starts fresh
  function dgOpened() { try { var m = JSON.parse(localStorage.getItem("slate-dg") || "{}"); return m.d === todayInHome() && m.k ? m : { d: todayInHome(), k: {} }; } catch (e) { return { d: todayInHome(), k: {} }; } }
  function dailyGames() {
    if (state.date !== todayInHome()) return null;
    var shut = !!(state.slateFold || {}).__dgShut, sec = el("section", "sl-sec sl-dg" + (shut ? " shut" : ""));
    var hb = el("button", "sl-h"); hb.type = "button"; hb.setAttribute("aria-expanded", shut ? "false" : "true");
    hb.appendChild(el("b", null, "Daily games")); hb.appendChild(el("span", "count", String(DAILY_GAMES.length))); hb.appendChild(icon("more"));
    hb.addEventListener("click", function () { var f = Object.assign({}, state.slateFold || {}); if (f.__dgShut) delete f.__dgShut; else f.__dgShut = 1; state.slateFold = f; saveSettings(); keepScroll(renderLineup); });
    sec.appendChild(hb);
    if (shut) return sec;
    var box = el("div", "nl-box"), seen = dgOpened().k;
    DAILY_GAMES.forEach(function (d) {
      var a = el("a", "nl-row dg-row" + (seen[d[3]] ? " read" : "")), top = el("div", "nl-top"); a.href = d[3]; a.target = "_blank"; a.rel = "noopener";
      a.addEventListener("click", function () { var m = dgOpened(); m.k[d[3]] = 1; try { localStorage.setItem("slate-dg", JSON.stringify(m)); } catch (e) {} a.classList.add("read"); });
      top.appendChild(el("b", null, d[0])); top.appendChild(el("span", null, d[1])); a.appendChild(top); a.appendChild(el("span", "nlr-t", d[2])); box.appendChild(a);
    });
    sec.appendChild(box); return sec;
  }
