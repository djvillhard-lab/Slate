  // ---------- events: golf and F1 (3.116.0, DJ: "more sports") ----------
  // Sports without two teams. Each day's events come straight from ESPN's free scoreboards (no Supabase, no Claude):
  // golf = the PGA Tour and LPGA leaderboards, F1 = the race weekend (practice, qualifying, race) with each session's
  // finishing order. All games gets a tab per sport and a section on ALL; the slate shows golf on tournament days and
  // F1 on qualifying and race days. Only what ESPN gives is shown: position, name, flag, score to par, holes played.
  var EV_SPORTS = {
    // men's and women's golf are separate sports (3.121.2, DJ: "Ensure that men's and women's golf is separated"):
    // their own tabs, sections and Slate rules, like college hoops and women's college hoops
    // 3.307.0 (DJ, Dec 26: "Golf leagues need to be added ... Include TGL as well. These should appear as their own leagues"):
    // one league per tour, named for the tour, plus TGL, whose matches are two teams (166-golf-leagues.js)
    golf: { tag: "PGA", name: "PGA Tour", golf: true, feeds: [["golf/pga", "PGA Tour"]] },
    wgolf: { tag: "LPGA", name: "LPGA Tour", golf: true, feeds: [["golf/lpga", "LPGA"]] },
    tgl: { tag: "TGL", name: "TGL", match: true, feeds: [["golf/tgl", "TGL"]] },
    dpwt: { tag: "DPWT", name: "DP World Tour", golf: true, feeds: [["golf/eur", "DP World Tour"]] },
    champ: { tag: "CHAMPS", name: "PGA Tour Champions", golf: true, feeds: [["golf/champions-tour", "PGA Tour Champions"]] },
    liv: { tag: "LIV", name: "LIV Golf", golf: true, feeds: [["golf/liv", "LIV Golf"]] },
    f1: { tag: "F1", name: "Formula 1", feeds: [["racing/f1", "Formula 1"]] },
    darts: { tag: "DARTS", name: "World Darts", match: true, feeds: [] }   // 167-darts.js (4.29.0)
  };
  var EV_ORDER = ["golf", "wgolf", "tgl", "dpwt", "champ", "liv", "f1", "darts"];
  var EV = {}, EV_OPEN = {}, evPollT = null;
  (function () { var k = keptGet("ev"); if (k && k.v.d && Array.isArray(k.v.l)) EV[k.v.d] = { at: 0, busy: false, list: k.v.l, live: false }; })();  // 4.53.10: on the slate from the first draw, then read again
  var evEtFmt = null, evHomeFmt = null;
  function evDay(iso, tz) {  // "2026-11-19" for a time, in that time zone
    var f = tz === "et" ? (evEtFmt = evEtFmt || new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }))
      : (evHomeFmt = evHomeFmt || new Intl.DateTimeFormat("en-CA", { timeZone: HOME_TZ, year: "numeric", month: "2-digit", day: "2-digit" }));
    var d = new Date(iso); return isNaN(d) ? "" : f.format(d);
  }
  function evToPar(s) { s = String(s == null ? "" : s).trim(); if (s === "E") return 0; var n = parseInt(s, 10); return isNaN(n) ? null : n; }
  function evParText(n) { return n == null ? "" : n === 0 ? "E" : n > 0 ? "+" + n : String(n); }
  function evKind(st) { var s = ((st || {}).type || {}).state; return s === "in" ? "live" : s === "post" ? "over" : "upcoming"; }
  function evNets(c) { var out = []; ((c || {}).broadcasts || []).forEach(function (b) { (b.names || []).forEach(function (n) { if (out.indexOf(n) === -1) out.push(n); }); }); return out; }
  function evFlag(a) { var f = (a || {}).flag || {}; return { src: f.href || "", alt: f.alt || "" }; }

  // golf: one leaderboard per tour. Position is ESPN's order (ties when the totals match); the total is the sum of
  // the rounds ESPN has scored, and "thru" counts the holes it lists for the round being played.
  function evGolf(e, tour, day, sp) {
    var c = (e.competitions || [])[0] || {}, st = c.status || e.status || {}, kind = evKind(e.status || st);
    var start = evDay(e.date, "et"), end = evDay(e.endDate || e.date, "et");
    if (day < start || day > end || /CANCEL/.test(((e.status || st).type || {}).name || "")) return null;
    var period = st.period || 0, rows = [];
    (c.competitors || []).slice().sort(function (a, b) { return (a.order || 999) - (b.order || 999); }).forEach(function (x) {
      var ls = x.linescores || [], tot = null, any = false;
      ls.forEach(function (r) { var v = evToPar(r.displayValue); if (v != null) { tot = (tot || 0) + v; any = true; } });
      if (!any) tot = evToPar(x.score);
      var cur = period ? ls[period - 1] : null, holes = cur && cur.linescores ? cur.linescores.length : 0;
      var thru = kind === "live" && holes ? (holes >= 18 ? "F" : "Thru " + holes) : "";
      rows.push({ id: x.id, name: (x.athlete || x.team || {}).displayName || "", short: (x.athlete || {}).shortName || "", flag: evFlag(x.athlete), tot: tot, thru: thru });
    });
    var scored = rows.filter(function (r) { return r.tot != null; });
    scored.forEach(function (r, i) {
      var same = scored.filter(function (o) { return o.tot === r.tot; }).length > 1, first = scored.findIndex(function (o) { return o.tot === r.tot; });
      r.pos = (same ? "T" : "") + (first + 1); r.val = evParText(r.tot);
    });
    var detail = (st.type || {}).shortDetail || (st.type || {}).detail || "";
    if (kind === "upcoming") detail = "Starts " + fmtDate(start, { weekday: "short", month: "short", day: "numeric" });
    var link = ((e.links || [])[0] || {}).href || "";
    return { id: "ev-" + sp + "-" + e.id, sport: sp, golf: true, tour: tour, name: e.name || "", kind: kind, detail: detail.replace(/ - /g, " · "),
      start: e.date, nets: evNets(c), link: link, rows: scored, round: period, field: rows.length };
  }

  // 3.214.0 (DJ: "ensure Slate is accurately pulling PGA Tour golf tournaments, and all data available"): ESPN's
  // leaderboard feed (golf/leaderboard?league=&event=) has what the scoreboard lacks: ESPN's own positions with ties,
  // who missed the cut or withdrew (the scoreboard listed them by their two rounds, so a -1 who missed the cut ranked above
  // a +1 who played all four), each player's round and holes played, tee times, the cut line, purse, course, defending
  // champion, money won and the event's stat leaders. The scoreboard reading above stays as the fallback.
  function evGolfLb(e, lb, tour, day, sp) {
    var x = evGolf(e, tour, day, sp); if (!x) return null;
    var c = ((lb || {}).competitions || [])[0] || {}, cs = c.competitors || [];
    if (!cs.length) return x;
    var over = x.kind === "over", rows = [];
    cs.slice().sort(function (a, b) { return (a.sortOrder || 999) - (b.sortOrder || 999); }).forEach(function (p) {
      var st = p.status || {}, ty = st.type || {}, a = p.athlete || p.team || {}, td = String(st.todayDetail || "");
      var tag = (/\((CUT|WD|DQ|MDF)\)/.exec(td + " " + (st.detail || "")) || [])[1] || (ty.name === "STATUS_CUT" ? "CUT" : ty.name === "STATUS_WITHDRAWN" ? "WD" : ty.name === "STATUS_DISQUALIFIED" ? "DQ" : "");
      var pos = (st.position || {}).displayName || "", out = !!tag;
      if (pos === "-") pos = "";
      var today = (/^([+-]?\d+|E)\(/.exec(td) || [])[1] || "", thru = "", tee = "";
      if (!out && !over) {
        if (ty.state === "in" && st.thru) thru = st.thru >= 18 ? "F" : "Thru " + st.thru + (st.startHole && st.startHole !== 1 ? "*" : "");
        else if (ty.state === "pre" && st.teeTime) { tee = st.teeTime; today = ""; }
        else if (today) thru = "F";
      }
      // the total: ESPN's scoreToPar stat. Its "score" can lag a round while a player is on the course (Dec 4: Schauffele
      // showed -6, his first round, while he was -10 and tied for the lead), so it's only the fallback
      var stp = (p.statistics || []).filter(function (z) { return z && z.name === "scoreToPar"; })[0];
      var sc = (stp && stp.displayValue) || (p.score || {}).displayValue || "";
      rows.push({ id: String(p.id || a.id || ""), name: a.displayName || "", short: a.shortName || "", flag: evFlag(a), pos: out ? tag : pos, out: out,
        val: sc, tot: evToPar(sc), today: today, thru: thru, tee: tee, rounds: (p.linescores || []).map(function (l) { return l.displayValue || ""; }), am: !!a.amateur, move: Number(p.movement) || 0,
        earn: over && p.earnings > 0 ? "$" + Math.round(p.earnings).toLocaleString("en-US") : "" });
    });
    x.rows = rows; x.field = rows.length; x.lb = true;
    // the day's round: its number and first tee time (3.215.0, DJ: "Add it for first tee time in the round"), and where play
    // stands (ESPN's competition status: "in" while anyone's on the course, "post" once the round's play is complete)
    x.todayRound = 0; x.teeFirst = "";
    cs.forEach(function (p) { (p.linescores || []).forEach(function (l) {
      if (!l.teeTime || evDay(l.teeTime) !== day) return;
      if (!x.teeFirst || new Date(l.teeTime) < new Date(x.teeFirst)) x.teeFirst = l.teeTime;
      if (l.period > x.todayRound) x.todayRound = l.period;
    }); });
    // everyone still in it has finished today's round (or isn't due out till another day): the round is done for the day,
    // even before ESPN flips the whole round to "Play complete"
    x.allDone = !!x.todayRound && cs.every(function (p) {
      var st = p.status || {}, s0 = (st.type || {}).state, td = String(st.todayDetail || "") + " " + (st.detail || "");
      if (/\((CUT|WD|DQ|MDF)\)/.test(td)) return true;
      if (s0 === "in") return false;
      if (s0 === "pre") return !st.teeTime || evDay(st.teeTime) !== day;
      return true;
    });
    x.cstate = ((c.status || {}).type || {}).state || ""; x.cperiod = (c.status || {}).period || 0;
    x.nextRound = 0; cs.some(function (p) { var st = p.status || {}; if ((st.type || {}).state === "pre" && st.teeTime && st.period) { x.nextRound = st.period; return true; } return false; });
    var t = lb.tournament || {}, course = ((lb.courses || []).filter(function (k) { return k.host; })[0] || (lb.courses || [])[0]) || {};
    x.purse = lb.displayPurse || ""; x.course = course.name || ""; x.par = course.shotsToPar || 0; x.yards = course.totalYards || 0;
    x.courses = (lb.courses || []).length; x.major = !!t.major; x.rounds = t.numberOfRounds || 0;
    x.champ = (((lb.defendingChampion || {}).athlete) || {}).displayName || "";
    // the cut: only once ESPN has made it (never a projected line)
    x.cut = t.cutRound && t.cutCount && (over || x.round > t.cutRound) ? { score: evParText(t.cutScore), count: t.cutCount } : null;
    var unit = { driveDistAvg: " yards", fwysHit: "%", gir: "%" };
    x.leaders = (c.leaders || []).map(function (l) { var w = (l.leaders || [])[0]; return w && w.athlete && w.displayValue ? [l.displayName || "", w.athlete.displayName || "", w.displayValue + (unit[l.name] || "")] : null; }).filter(Boolean);
    var nets = []; (c.broadcasts || []).forEach(function (b) { var n = ((b || {}).media || {}).name; if (n && nets.indexOf(n) === -1) nets.push(n); });
    if (nets.length) x.nets = nets;
    return x;
  }
  function evLbFetch(f, ev) {
    var lg = f[0].split("/")[1];
    return fetch("https://site.api.espn.com/apis/site/v2/sports/golf/leaderboard?league=" + lg + "&event=" + encodeURIComponent(ev.id), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; }, function () { return null; })
      .then(function (d) { return ((d && d.events) || []).filter(function (z) { return String(z.id) === String(ev.id); })[0] || null; }, function () { return null; });
  }

  // F1: the race weekend. A day shows the event when one of its sessions is that day (your time). The card lists
  // the weekend's sessions; once one has finished, ESPN's finishing order for the latest is the leaderboard.
  var F1_NAMES = { FP1: "Practice 1", FP2: "Practice 2", FP3: "Practice 3", Qual: "Qualifying", Race: "Race", SS: "Sprint qualifying", Sprint: "Sprint", SQ: "Sprint qualifying" };
  function evF1(e, tour, day) {
    var ss = (e.competitions || []).map(function (c) {
      var ab = (c.type || {}).abbreviation || (c.type || {}).text || "";
      return { ab: ab, name: F1_NAMES[ab] || (c.type || {}).text || ab, start: c.date, day: evDay(c.date), kind: evKind(c.status), nets: evNets(c),
        rows: (c.competitors || []).slice().sort(function (a, b) { return (a.order || 999) - (b.order || 999); }).map(function (x) {
          return { id: x.id, name: (x.athlete || {}).displayName || "", short: (x.athlete || {}).shortName || "", flag: evFlag(x.athlete), pos: String(x.order || ""), win: !!x.winner };
        }) };
    });
    var today = ss.filter(function (s) { return s.day === day; });
    if (!today.length && !ss.some(function (s) { return s.kind === "live"; })) return null;
    var live = ss.filter(function (s) { return s.kind === "live"; })[0];
    var done = ss.filter(function (s) { return s.kind === "over" && s.rows.length; }), last = done[done.length - 1];
    var shown = live && live.rows.length ? live : last;
    var race = ss.filter(function (s) { return s.ab === "Race"; })[0];
    var kind = live ? "live" : race && race.kind === "over" ? "over" : "upcoming";
    var next = ss.filter(function (s) { return s.kind === "upcoming"; })[0];
    var detail = live ? live.name + " · Live" : kind === "over" ? "Final" : next ? next.name + " " + (next.day === day ? timeText(next.start) : fmtDate(next.day, { weekday: "short" }) + " " + timeText(next.start)) : "";
    return { id: "ev-f1-" + e.id, sport: "f1", tour: tour, name: e.name || "", kind: kind, detail: detail, start: (today[0] || ss[0] || {}).start || e.date,
      nets: evNets((e.competitions || [])[0]), link: ((e.links || [])[0] || {}).href || "", rows: shown ? shown.rows : [], rowsOf: shown ? shown.name : "",
      sessions: ss, day: day, venue: ((e.circuit || {}).fullName) || "" };
  }

  // ---------- made-for-TV golf (3.178.0, DJ: "There's 4 pro golfers playing a match on prime video right now.
  // Would've been cool for slate to know that") ----------
  // ESPN's golf scoreboards list only tour events, so skins games, team matches and other made-for-TV golf never come
  // through (checked Nov 27, 2026: the Skins Game, and last December's Showdown, Grant Thornton and PNC weren't there).
  // The few each year are kept here by hand: each day's broadcast start (with its time zone) and about how long it runs,
  // the channel, and who's playing. No scores, because no free source has them; the card says who's playing and where.
  // Add the next ones as they're announced (docs/pages/events.md lists where to look).
  var GOLF_TV = [
    { id: "skins26", sport: "golf", name: "Farmers Insurance Skins Game", on: [["2026-11-27T09:00:00-05:00", 5]], nets: ["Prime Video"], board: "https://www.foxsports.com/golf/leaderboard?eventId=2957",
      what: "Skins game · Atlantic Fields Club, Hobe Sound, Fla.", players: ["Brooks Koepka", "Justin Thomas", "Jackson Koivun", "Wyndham Clark"] },
    // PGA Tour and LPGA pairs; Golf Channel's window, then NBC's on the weekend (times from Grant Thornton's Oct 2026 release)
    { id: "gti26", sport: "golf", name: "Grant Thornton Invitational", on: [["2026-12-11T13:00:00-05:00", 3], ["2026-12-12T14:00:00-05:00", 3], ["2026-12-13T13:00:00-05:00", 3]],
      nets: ["Golf Channel", "NBC"], what: "Mixed teams · Tiburón Golf Club, Naples, Fla.",
      players: ["Korda / Brennan", "Ko / Day", "Henderson / Conners", "Woad / Fitzpatrick", "Thompson / English", "Kupcho / Gotterup", "Romero / Koivun", "Vu / M. Kim",
        "Lopez / Cauley", "Ryu / T. Kim", "A. Lee / Kitayama", "Yin / Bhatia", "Coughlin / Novak", "Tavatanakit / Knapp", "Henseleit / Bridgeman", "Noh / Gerard"] }
  ];
  // ---------- TV coverage times (3.215.0, DJ: "include tv coverage time on the matchup") ----------
  // ESPN lists golf's channels but not when coverage starts, so each tournament's windows are kept here by hand, from the
  // week's TV schedule posts (golf.com "TV schedule", Golf Digest "viewer's guide"), keyed by ESPN's event id. Times with
  // their own time zone; the card shows them in yours. A tournament missing here just shows its channels.
  var GOLF_COVER = {
    // Hero World Challenge 2026 (golf.com, Dec 1, 2026; Peacock streams NBC's windows)
    "401850982": [["2026-12-03T12:30:00-05:00", "2026-12-03T16:30:00-05:00", "Golf Channel"], ["2026-12-04T12:30:00-05:00", "2026-12-04T16:30:00-05:00", "Golf Channel"],
      ["2026-12-05T12:00:00-05:00", "2026-12-05T14:30:00-05:00", "Golf Channel"], ["2026-12-05T14:30:00-05:00", "2026-12-05T17:00:00-05:00", "NBC"],
      ["2026-12-06T11:30:00-05:00", "2026-12-06T13:30:00-05:00", "Golf Channel"], ["2026-12-06T13:30:00-05:00", "2026-12-06T16:30:00-05:00", "NBC"]]
  };
  function evCoverage(x, day) {
    var id = String(x.id || "").split("-").pop();
    return (GOLF_COVER[id] || []).filter(function (w) { return evDay(w[0]) === day; });
  }
  function evCoverText(x, day) {
    var ws = evCoverage(x, day); if (!ws.length) return "";
    return "TV: " + ws.map(function (w) { return w[2] + " " + timeText(w[0]).replace(/ (AM|PM)$/, function (m) { return timeText(w[1]).slice(-3) === m ? "" : m; }) + "–" + timeText(w[1]); }).join(", ");
  }
  function evTv(day) {
    var now = Date.now(), out = [];
    GOLF_TV.forEach(function (g) {
      var ss = g.on.map(function (o, i) { var t = new Date(o[0]).getTime(); return { i: i, t: t, end: t + o[1] * 3600000, day: evDay(o[0]) }; });
      var first = ss[0], last = ss[ss.length - 1];
      if (day < first.day || day > last.day) return;
      var live = ss.filter(function (s) { return now >= s.t && now < s.end; })[0], today = ss.filter(function (s) { return s.day === day; })[0];
      var kind = live ? "live" : now >= last.end ? "over" : "upcoming", at = live || today || ss.filter(function (s) { return s.t > now; })[0] || last;
      // when it starts or started (DJ, 3.178.2: "show it like the others showing what time it started")
      var many = ss.length > 1, when = (now >= at.t ? "Started " : "Starts ") + timeText(new Date(at.t).toISOString()), detail = when + " · " + g.what;
      if (many) detail = "Day " + (at.i + 1) + " of " + ss.length + " · " + detail;
      out.push({ id: "ev-tv-" + g.id, sport: g.sport, golf: true, tv: true, tour: "TV", name: g.name, kind: kind, detail: detail, what: g.what, start: new Date(at.t).toISOString(),
        startsToday: !!today && today.day === day, nets: g.nets.slice(), link: "", board: g.board || "", round: live && many ? live.i + 1 : 0, field: g.players.length,
        rows: g.players.map(function (n) { return { id: n, name: n, short: n, flag: { src: "", alt: "" }, pos: "", val: "", tot: null, thru: "" }; }) });
    });
    return out;
  }

  // fetch a day's events (shared by every page asking at once); live days refresh every minute, others every 15
  function evNeed(day) {
    dartsNeed(day);
    var e = EV[day], now = Date.now();
    if (e && (e.busy || now - e.at < (e.live ? 55000 : 15 * 60000))) return;
    EV[day] = { at: e ? e.at : 0, busy: true, list: e ? e.list : [], live: e ? e.live : false };
    var ymd = day.replace(/-/g, ""), jobs = [];
    EV_ORDER.forEach(function (sp) {
      EV_SPORTS[sp].feeds.forEach(function (f) {
        jobs.push(fetch("https://site.api.espn.com/apis/site/v2/sports/" + f[0] + "/scoreboard?dates=" + ymd, { cache: "no-store" })
          .then(function (r) { return r.ok ? r.json() : null; }, function () { return null; })
          .then(function (d) {
            var evs = (d && d.events) || [];
            if (EV_SPORTS[sp].match) return evs.map(function (ev) { try { return evTgl(ev, day); } catch (x) { return null; } }).filter(Boolean);
            if (!EV_SPORTS[sp].golf) return evs.map(function (ev) { try { return evF1(ev, f[1], day); } catch (x) { return null; } }).filter(Boolean);
            // golf: the day's events, each read from ESPN's leaderboard (falls back to the scoreboard if that fails)
            return Promise.all(evs.map(function (ev) {
              var base = null; try { base = evGolf(ev, f[1], day, sp); } catch (x) { base = null; }
              if (!base) return null;
              return evLbFetch(f, ev).then(function (lb) { try { return lb ? evGolfLb(ev, lb, f[1], day, sp) || base : base; } catch (x) { return base; } });
            })).then(function (xs) { return xs.filter(Boolean); });
          }));
      });
    });
    Promise.all(jobs).then(function (rs) {
      var list = [].concat.apply([], rs), old = JSON.stringify(EV[day].list);
      EV[day] = { at: Date.now(), busy: false, list: list, live: list.some(function (x) { return x.kind === "live"; }) };
      if (day === todayInHome()) keptPut("ev", { d: day, l: list });
      if (JSON.stringify(list) !== old) { if (typeof liveRender === "function") liveRender(); else render(); }
      evSchedule();
    });
  }
  function evSchedule() {
    clearTimeout(evPollT);
    var d = EV[todayInHome()];
    if (!d || !d.live) return;
    evPollT = setTimeout(function () { if (!document.hidden && (state.view === "games" || state.view === "lineup" || isDuo)) evNeed(todayInHome()); else evSchedule(); }, 60000);
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && state.date) evNeed(state.date); });
  function evList(day, sp) { evNeed(day); return ((EV[day] || {}).list || []).concat(evTv(day), evDarts(day)).filter(function (x) { return !sp || x.sport === sp; }); }

  // ---------- the card ----------
  // closed: the top 5 (golf) or 3 (F1); open: the whole field (golf, 3.214.0, DJ: "see full leaderboard") or the top 10 (F1)
  function evRowsFor(x, open) { var n = open ? (x.golf ? 999 : 10) : x.golf ? 5 : 3; return x.rows.slice(0, n); }

  // ---------- your golfers (3.214.0, DJ: "Need ability to select favorite players to show on slate") ----------
  // Star a golfer on any full leaderboard. They're kept with the Slate rules (rules.golfers: id, name, men's or women's
  // golf), their rows show on the card under the top 5, and any tournament they play comes onto the slate even when
  // that tour's Slate rules are off. Tap the star again, or the x in Slate rules > Men's golf, to let them go.
  // Darts players are kept in the same list (sp "darts", 4.29.0): dartsStars in 167-darts.js.
  function evGolfers() { return ((state.rules || {}).golfers) || []; }
  // 3.307.0: a golfer starred on one men's tour counts on all of them (saved as "golf"); the LPGA keeps its own list
  function evFavSp(sp) { return sp === "wgolf" || sp === "darts" ? sp : "golf"; }
  function evIsFav(sp, id) { return evGolfers().some(function (g) { return g.sp === evFavSp(sp) && String(g.id) === String(id); }); }
  function evFavRows(x) { if (x.m) return x.sides.filter(function (s) { return evIsFav("darts", s.id); }); return x.golf && !x.tv ? x.rows.filter(function (r) { return evIsFav(x.sport, r.id); }) : []; }
  function evSetGolfer(sp, id, name, on) {
    sp = evFavSp(sp);
    var list = evGolfers().filter(function (g) { return !(g.sp === sp && String(g.id) === String(id)); });
    if (on) list.push({ id: String(id), name: name, sp: sp });
    state.rules.golfers = list.slice(-160);
    saveSettings();
  }
  function evStarTap(x, r, where) {
    var on = !evIsFav(x.sport, r.id);
    evSetGolfer(x.sport, r.id, r.name, on);
    if (where === "games") keepScroll(renderGames); else if (where === "lineup" || where === "tray") keepScroll(renderLineup); else render();
    toast(on ? r.name + " is one of your golfers. Their tournaments show on your slate." : r.name + " is off your golfers.");
  }
  function evRowEl(x, r, open, where) {
    var fav = x.golf && !x.tv && evIsFav(x.sport, r.id), star = open && x.golf && !x.tv;
    var li = el("li", "ev-r" + (r.win ? " win" : "") + (r.out ? " out" : "") + (fav ? " fav" : "") + (star ? " st" : ""));
    li.appendChild(el("span", "ev-pos", r.pos || ""));
    var nm = el("span", "ev-nm");
    if (r.flag.src) { var im = el("img", "ev-flag"); im.src = r.flag.src; im.alt = r.flag.alt; im.loading = "lazy"; im.width = 18; im.height = 12; nm.appendChild(im); }
    nm.appendChild(el("span", "ev-pn", r.name + (r.am ? " (a)" : "")));
    if (fav && !star) { var fs = icon("star"); fs.setAttribute("class", "ev-fs"); fs.setAttribute("aria-label", "Your golfer"); nm.appendChild(fs); }
    li.appendChild(nm);
    if (x.golf) {
      // today's round and holes played, the tee time (your time) before they start, or the money once it's over
      var th = el("span", "ev-thru");
      if (r.earn) th.textContent = r.earn;
      else if (r.tee) th.textContent = timeText(r.tee);
      else { if (r.today && r.thru) { th.appendChild(el("span", "ev-td" + (evToPar(r.today) < 0 ? " under" : ""), r.today)); th.appendChild(document.createTextNode(" ")); } th.appendChild(document.createTextNode(r.thru || "")); }
      li.appendChild(th);
      li.appendChild(el("span", "ev-val" + (r.tot < 0 ? " under" : ""), r.val || ""));
    }
    if (star) {
      var b = el("button", "ev-star" + (fav ? " on" : "")); b.type = "button";
      b.appendChild(icon(fav ? "star" : "star-o"));
      b.setAttribute("aria-pressed", fav ? "true" : "false");
      b.setAttribute("aria-label", (fav ? "Remove " : "Add ") + r.name + (fav ? " from" : " to") + " your golfers");
      b.addEventListener("click", function (e) { e.stopPropagation(); evStarTap(x, r, where); });
      li.appendChild(b);
    }
    return li;
  }
  function evCard(x, where) {
    var open = !!EV_OPEN[x.id], card = el("div", "ev-card panel" + (x.tv ? " tv" : "") + (x.kind === "over" && state.date >= todayInHome() ? " over" : ""));
    var top = el("div", "ev-top");
    var lg = el("span", "g-lg ev-lg"); lg.appendChild(el("span", "nt", x.tour)); top.appendChild(lg);
    var bug = el("span", "bug" + (x.kind === "live" ? " live" : ""), x.kind === "live" ? (x.golf ? (x.round ? (x.tv ? "Day " : "Round ") + x.round : "Live") : "Live") : x.kind === "over" ? "Final" : x.tv && x.startsToday ? timeText(x.start) : x.golf ? "Upcoming" : timeText(x.start));
    top.appendChild(bug);
    if (where === "games") top.appendChild(evAddBtn(x));
    // on the slate, an event can be taken off for the day like a game (3.186.1, DJ: "No way to remove the golf match today
    // from my slate"); it goes in the day's removed list with the games, so it stays off on every device
    if (where === "lineup") {
      var rm = el("button", "rm ta-ic ev-rm"); rm.type = "button"; rm.appendChild(icon("x"));
      rm.setAttribute("aria-label", "Remove " + x.name + " from the slate"); rm.title = "Remove from slate";
      rm.addEventListener("click", function (e) { e.stopPropagation(); evRemove(x); });
      top.appendChild(rm);
    }
    card.appendChild(top);
    card.appendChild(el("div", "ev-name", x.name));
    // the tag already says the round (golf) or the next session's time (F1), so the line under the name doesn't repeat it
    var sub = x.sport === "f1" || x.tv ? x.venue || x.detail : x.kind === "upcoming" ? x.detail : String(x.detail || "").replace(/^Round \d+ · /, "").replace(/^\w/, function (c) { return c.toUpperCase(); }).replace(/ (\w)/g, function (m, c) { return " " + c.toLowerCase(); });
    if (sub) card.appendChild(el("div", "ev-sub", sub));
    if (x.sport === "f1") {
      var sl = el("div", "ev-sess");
      x.sessions.forEach(function (s) {
        var r = el("div", "ev-s" + (s.day === x.day ? " on" : "") + (s.kind === "live" ? " live" : ""));
        r.appendChild(el("span", "ev-s-n", s.name));
        r.appendChild(el("span", "ev-s-t", s.kind === "live" ? "Live" : s.kind === "over" ? "Done" : (s.day === x.day ? "" : fmtDate(s.day, { weekday: "short" }) + " ") + timeText(s.start)));
        sl.appendChild(r);
      });
      card.appendChild(sl);
      if (x.rows.length) card.appendChild(el("div", "ev-of", x.rowsOf + (x.kind === "live" ? ", running order" : "")));
    }
    if (x.tv) card.appendChild(el("div", "ev-of", "Playing"));
    if (x.golf && !x.tv) {
      // course, par and yards, purse (ESPN's leaderboard, 3.214.0)
      var inf = [];
      if (x.course) inf.push(x.course + (x.courses > 1 ? " + " + (x.courses - 1) + " more" : ""));
      if (x.par && x.courses === 1) inf.push("Par " + x.par + (x.yards ? ", " + x.yards.toLocaleString("en-US") + " yards" : ""));
      if (x.purse) inf.push("Purse " + x.purse);
      if (inf.length) card.appendChild(el("div", "ev-info", inf.join(" · ")));
      var cov = evCoverText(x, state.date); if (cov) card.appendChild(el("div", "ev-info ev-cov", cov + " (your time)"));
      var say = where !== "tray" && x.kind !== "upcoming" ? evLine(x, x.kind) : ""; if (say) card.appendChild(el("div", "ev-line", say));  // the one-liner (3.216.0)
    }
    if (x.rows.length) {
      var tb = el("ol", "ev-board"), shown = evRowsFor(x, open), cutDone = false;
      // before a round: everyone's tee time (your time), so say which round it is
      var tees = x.golf && !x.tv && x.rows.some(function (r) { return r.tee; });
      if (x.golf && !x.tv && x.kind === "upcoming") card.appendChild(el("div", "ev-of", "The field" + (tees ? " and tee times" : "")));
      else if (tees && x.nextRound) card.appendChild(el("div", "ev-of", "Round " + x.nextRound + " tee times"));
      shown.forEach(function (r) {
        if (r.out && !cutDone && open) {
          cutDone = true;
          tb.appendChild(el("li", "ev-cut", x.cut ? "Cut " + x.cut.score + " · " + x.cut.count + " made it" : "Out of the tournament"));
        }
        if (open || !r.out) tb.appendChild(evRowEl(x, r, open, where));
      });
      card.appendChild(tb);
      // your golfers below the top 5 when the card is closed
      if (!open) {
        var favs = evFavRows(x).filter(function (r) { return shown.indexOf(r) === -1; });
        if (favs.length) {
          card.appendChild(el("div", "ev-of", "Your golfers"));
          var fb = el("ol", "ev-board"); favs.forEach(function (r) { fb.appendChild(evRowEl(x, r, false, where)); }); card.appendChild(fb);
        }
      }
      // open: the cut, defending champion and ESPN's stat leaders under the full board
      if (open && x.golf && !x.tv) {
        var facts = [];
        if (x.cut && !x.rows.some(function (r) { return r.out; })) facts.push(["Cut", x.cut.score + " · " + x.cut.count + " made it"]);
        if (x.champ) facts.push(["Defending champion", x.champ]);
        (x.leaders || []).forEach(function (l) { facts.push([String(l[0]).replace(/ ([A-Z])([a-z])/g, function (m, a, b) { return " " + a.toLowerCase() + b; }).replace(/^GIR$/, "Greens in regulation"), l[1] + " · " + l[2]]); });
        if (facts.length) {
          var fl = el("dl", "ev-facts");
          facts.forEach(function (f) { fl.appendChild(el("dt", null, f[0])); fl.appendChild(el("dd", null, f[1])); });
          card.appendChild(fl);
        }
      }
    } else if (x.golf && x.kind === "upcoming") card.appendChild(el("div", "ev-none", "The leaderboard starts with the first round."));
    var foot = el("div", "ev-foot");
    if (x.rows.length > evRowsFor(x, false).length) {
      var more = el("button", "ev-more", open ? "Show fewer" : x.tv ? "Show all " + x.rows.length : x.golf ? "Full leaderboard (" + x.rows.length + ")" : "Show top 10"); more.type = "button";
      more.setAttribute("aria-expanded", open ? "true" : "false");
      more.addEventListener("click", function () { EV_OPEN[x.id] = !open; if (where === "games") keepScroll(renderGames); else keepScroll(renderLineup); });
      foot.appendChild(more);
    } else foot.appendChild(el("span"));
    // made-for-TV golf: no free feed has its scores, so the card links to a live leaderboard instead (3.178.2)
    if (x.tv && x.board && x.kind !== "upcoming") {
      var lb = el("a", "ev-more", "Live leaderboard"); lb.href = x.board; lb.target = "_blank"; lb.rel = "noopener";
      if (foot.firstChild && foot.firstChild.tagName === "SPAN") foot.replaceChild(lb, foot.firstChild); else foot.insertBefore(lb, foot.firstChild);
    }
    var nets = el("span", "nets ev-nets");
    x.nets.slice(0, 1).forEach(function (n) { var a = watchLink(n, "net", n); nets.appendChild(a || el("span", "net", n)); });
    foot.appendChild(nets);
    if (where === "games" && GLF[x.sport] && !x.tv) { var gl = glfLink(x.sport); gl.className = "ev-more"; foot.insertBefore(gl, nets); }
    card.appendChild(foot);
    return card;
  }

  // ---------- All games ----------
  // a section per sport (folds on ALL like a league; remembered with the leagues' fold state)
  // the events All games shows for the day, a sport or all of them: hidden leagues out, the search box and the page's
  // All / Live / Completed switch applied (st; "all" = everything)
  function evShown(day, sp, st) {
    var hid = state.hiddenLeagues || [], q = (state.q || "").trim().toLowerCase();
    return evList(day, sp).filter(function (x) {
      if (hid.indexOf(x.sport) !== -1 || (st && st !== "all" && evSt(x) !== st)) return false;
      return !q || [x.name, x.tour, EV_SPORTS[x.sport].name, x.find].concat(x.rows.map(function (r) { return r.name; })).join(" ").toLowerCase().indexOf(q) !== -1;
    });
  }
  function evSt(x) { return x.kind === "live" ? "live" : x.kind === "over" ? "final" : "next"; }
  function evGamesSections(body, sp, st, fold) {
    var day = state.date, sports = sp ? [sp] : EV_ORDER, n = 0;
    sports.forEach(function (k) {
      var list = evShown(day, k, st);
      if (!list.length) return;
      n += list.length;
      var title = EV_SPORTS[k].name, many = !sp || !!fold;
      var shut = many && !!(title in COLLAPSED ? COLLAPSED[title] : state.league === "all" ? 1 : 0);
      var sec = el(many ? "button" : "div", "sec ev-sec" + (many ? " sec-tg" : "") + (shut ? " shut" : ""));
      if (many) { sec.type = "button"; sec.setAttribute("aria-expanded", shut ? "false" : "true"); }
      sec.appendChild(agLogo(k)); sec.classList.add("ag-sec");
      sec.appendChild(el("h2", null, title));
      var nLive = list.filter(function (x) { return x.kind === "live"; }).length;
      if (nLive) { var lv = el("span", "ch-live sec-live"); lv.appendChild(el("i")); lv.appendChild(document.createTextNode("Live")); sec.appendChild(lv); }
      sec.appendChild(el("span", "count", list.length + (EV_SPORTS[k].match ? (list.length === 1 ? " match" : " matches") : list.length === 1 ? " event" : " events")));
      if (many) sec.appendChild(icon("more"));
      body.appendChild(sec);
      var box = el("div", "glist ev-list");
      if (!shut) list.forEach(function (x) { box.appendChild(x.match ? tglCard(x, "games") : evCard(x, "games")); });
      body.appendChild(box);
      if (many) sec.addEventListener("click", function () {
        COLLAPSED[title] = shut ? 0 : 1;
        try { localStorage.setItem("slate-collapsed", JSON.stringify(COLLAPSED)); } catch (e) {}
        keepScroll(renderGames);
      });
    });
    return n;
  }
  // the All games tabs for sports with an event that day (after the leagues)
  function evTabs(day) { return EV_ORDER.filter(function (k) { return evList(day, k).length; }).map(function (k) { return [k, EV_SPORTS[k].tag]; }); }

  // ---------- Slate rules (3.119.1, DJ: "golf leaderboards should not show on slate page unless that tournament falls
  // within slate rules") ----------
  // each sport is off until you turn on one of its rules in Slate rules; All games always shows them
  var EV_RULES = {
    golf: [["majors", "Majors and big events", "The Masters, the PGA Championship, the U.S. Open, the Open, the Players, the Tour Championship, and the Ryder and Presidents Cups."],
           ["pga", "Every PGA Tour event", "Every PGA Tour tournament, all four rounds."],
           // 3.178.0, DJ: "a selection in slate rules. Turn on for users for now. Defaulted to off for new users like all slate
           // rules" (normRules turns it on once for everyone who had saved rules before it)
           ["tv", "Made-for-TV matches", "Skins games, team matches and other exhibitions, like the Skins Game on Prime Video."]],
    wgolf: [["majors", "Majors and big events", "The Chevron, the U.S. Women's Open, the Women's PGA, the Evian, the Women's Open, the CME Group Tour Championship and the Solheim Cup."],
            ["lpga", "Every LPGA event", "Every LPGA tournament, all four rounds."]],
    // 3.307.0: the other golf leagues, off like every rule until picked
    tgl: [["every", "Every TGL match", "Two teams of three, indoors, with the score live."],
          ["post", "TGL playoffs", "The postseason matches, through the finals."]],
    dpwt: [["every", "Every DP World Tour event", "Every tournament on Europe's tour, all four rounds."]],
    champ: [["majors", "Senior majors", "The Senior PGA, the Regions Tradition, the U.S. Senior Open, the Kaulig Companies and the Senior Open."],
            ["every", "Every PGA Tour Champions event", "Every tournament for players 50 and over."]],
    liv: [["every", "Every LIV Golf event", "Every LIV tournament ESPN lists."]],
    f1: [["race", "Race days", "The day of each Grand Prix."],
         ["qual", "Qualifying and sprint days", "The days with qualifying or a sprint race."]],
    darts: [["post", "Quarter-finals, semi-finals and final", "The last eight players at the PDC World Championship."],
            ["every", "Every match", "Every World Championship match Slate has."]]
  };
  var GOLF_BIG = /\bmasters\b|\bpga championship\b|\bu\.?s\.? (women's )?open\b|\bthe open\b|open championship|\bplayers championship\b|tour championship|ryder cup|presidents cup|chevron championship|evian championship|women's open|solheim cup/i;
  var GOLF_SR = /senior pga|regions tradition|senior open|kaulig companies/i;
  function evRuleOn(x) {
    var b = ((state.rules || {}).sports || {})[x.sport]; if (!b) return false;
    if (x.tv) return !!b.tv;
    if (x.match) return !!(b.every || (b.post && x.post));
    if (x.golf) return !!((b.majors && (x.sport === "champ" ? GOLF_SR : GOLF_BIG).test(x.name)) || b.pga || b.lpga || b.every);
    if (x.sport === "f1") return (x.sessions || []).some(function (s) {
      var today = s.day === x.day || s.kind === "live";
      return today && ((b.race && s.ab === "Race") || (b.qual && /^(Qual|SQ|SS|Sprint)$/.test(s.ab)));
    });
    return false;
  }
  function setEvRule(k, key, v) {
    var r = state.rules; r.sports = Object.assign({}, r.sports || {});
    var b = Object.assign({}, r.sports[k] || {}); if (v) b[key] = true; else delete b[key];
    if (Object.keys(b).length) r.sports[k] = b; else delete r.sports[k];
    rulesChanged();
  }
  // Slate rules > PGA Tour / LPGA Tour: your golfers, each a chip that lets them go (3.214.0)
  function evGolfersRow(k, redraw) {
    var mine = evGolfers().filter(function (g) { return g.sp === k; }), gr = el("div", "lopt rl-opt ev-golfers" + (mine.length ? " on" : ""));
    var gt = el("div", "rtext"), gtl = el("div", "rtitle"); gtl.appendChild(el("b", null, "Your golfers")); gt.appendChild(gtl);
    gt.appendChild(el("p", null, mine.length ? "Their tournaments show on your slate even with the rules above off. Tap one to let them go." : "Open a tournament's full leaderboard and tap the star by a golfer. Their tournaments then show on your slate."));
    if (mine.length) {
      var chips = el("div", "ev-gchips");
      mine.forEach(function (g) {
        var c = el("button", "csp-c on"); c.type = "button"; c.appendChild(document.createTextNode(g.name)); c.appendChild(icon("x"));
        c.setAttribute("aria-label", "Remove " + g.name + " from your golfers");
        c.addEventListener("click", function () { evSetGolfer(k, g.id, g.name, false); redraw(); render(); toast(g.name + " is off your golfers."); });
        chips.appendChild(c);
      });
      gt.appendChild(chips);
    }
    gr.appendChild(gt);
    return gr;
  }

  // ---------- the slate ----------
  function evRemoved(id) { return (state.lineup.removed || []).indexOf(id) !== -1; }
  function evRemove(x) {
    if (!state.lineupLoaded) { toast("Loading your slate…"); return; }
    var L = state.lineup, before = { added: (L.added || []).slice(), removed: (L.removed || []).slice() };
    L.added = before.added.filter(function (id) { return id !== x.id; }); L.removed = before.removed.slice();
    if (evOnSlate(x)) L.removed.push(x.id);   // a rule or one of your golfers put it there
    toast("Removed from slate", function () { var L2 = state.lineup; L2.added = before.added.slice(); L2.removed = before.removed.slice(); render(); saveLineup(); });
    render(); saveLineup();
  }
  // 3.307.5 (DJ, Dec 27: "Can't add TGL matches to my slate"): the + on All games, as every game has. A match, tournament or
  // race added by hand is kept in the day's added list with the games
  function evAdded(id) { return (state.lineup.added || []).indexOf(id) !== -1; }
  function evToggle(x) {
    if (evOnSlate(x)) { evRemove(x); return; }
    if (!state.lineupLoaded) { toast("Loading your slate…"); return; }
    if (isPastDay()) { toast("That day is over, so its slate is closed"); return; }
    var L = state.lineup; L.removed = (L.removed || []).filter(function (id) { return id !== x.id; });
    if (!evOnSlate(x)) L.added = (L.added || []).concat(x.id);
    toast("Added to slate"); render(); saveLineup();
  }
  function evAddBtn(x) {
    var on = evOnSlate(x), closed = isPastDay(), p = el("span", "add" + (on ? " on" : "")); if (on || !closed) p.appendChild(icon(on ? "check" : "plus"));
    if (closed) return p;
    p.classList.add("tap"); p.setAttribute("role", "button"); p.tabIndex = 0;
    p.setAttribute("aria-label", (on ? "Remove " : "Add ") + x.name + (on ? " from" : " to") + " your slate");
    var tog = function (e) { e.stopPropagation(); e.preventDefault(); evToggle(x); };
    p.addEventListener("click", tog); p.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") tog(e); });
    return p;
  }
  // ---------- golf as a card among the games (3.215.0, DJ: "on slate page, add men's golf as another matchup card, matching
  // the other ones ... Add it for first tee time in the round, but include tv coverage time on the matchup") ----------
  // A tour event with a tee time that day sits in the slate's time list at its first tee time, drawn like a game card:
  // the tour and tournament on top, the top two (and your golfers) as its rows with position, today and total, the round
  // or countdown and channels on the right, the TV windows as its line. Tap = the full leaderboard opens under it.
  function evOnSlate(x) { return (evAdded(x.id) || evRuleOn(x) || evFavRows(x).length) && !evRemoved(x.id); }
  // where the day's play stands: before the first tee, on the course, or done for the day (the tournament may go on)
  function evDayKind(x) {
    if (x.kind === "over" || state.date < todayInHome()) return "over";
    if (x.match) return x.kind;
    if (!x.teeFirst || state.date > todayInHome()) return x.kind === "live" && state.date === todayInHome() ? "live" : "upcoming";
    if (Date.now() < new Date(x.teeFirst).getTime()) return "upcoming";
    if ((x.cstate === "post" && x.cperiod >= x.todayRound) || x.allDone) return "over";
    return "live";
  }
  // the golf events that go in the time list (the slate sorted by time): those with a tee time that day
  function evSlateItems(day) {
    var out = [];
    EV_ORDER.forEach(function (k) {
      evList(day, k).forEach(function (x) { if ((x.match || (!x.tv && x.lb && x.teeFirst)) && evOnSlate(x)) out.push({ evx: x, id: x.id, start: x.teeFirst || x.start }); });
    });
    return out;
  }
  // a golfer's last name for the short rows ("S. Scheffler" → "Scheffler", "J.J. Spaun" → "Spaun", "Si Woo Kim" → "Kim")
  function evLast(r) { var sh = String(r.short || r.name || ""); return sh.replace(/^(?:[A-Z][a-z]?\.\s*)+/, "") || sh; }
  // a golfer's round on the slate's day (to par) and where they are in it: once the round is done ESPN moves on to the
  // next day's tee times, so the day's score comes from that round's own line (3.218.0)
  function evDayRound(x, r) {
    var rd = r.today && r.thru ? r.today : ((r.rounds || [])[(x.todayRound || 0) - 1] || ""), teeToday = r.tee && evDay(r.tee) === state.date;
    if (teeToday) return { rd: "", th: timeText(r.tee).replace(/ (AM|PM)$/, ""), tee: true };
    return { rd: rd, th: x.kind === "over" ? "" : r.thru && r.thru !== "F" ? r.thru.replace(/^Thru /, "") : rd ? "F" : "", tee: false };
  }
  function evList2(ns) { return ns.length < 3 ? ns.join(" and ") : ns.slice(0, -1).join(", ") + " and " + ns[ns.length - 1]; }
  // the golf one-liner (3.216.0, DJ: "Add a one-liner for golf tournaments adding value for the user when quickly checking
  // updates"): the lead and by how much (or the winner and their margin and money), then the day's low round. Only ESPN's numbers.
  function evLine(x, dk) {
    var rs = x.rows.filter(function (r) { return !r.out && r.tot != null; }); if (!rs.length) return x.champ && x.kind === "upcoming" ? "Defending champion: " + x.champ + "." : "";
    var lead = rs[0].tot, at = evParText(lead), firsts = rs.filter(function (r) { return r.tot === lead; }), next = rs.filter(function (r) { return r.tot > lead; })[0];
    var by = next ? next.tot - lead : 0, out = "";
    if (x.kind === "over") {
      // the winner is ESPN's lone "1"; level with others on the total means a playoff (RSM 2026: Penge 1st, three T2 at -16)
      var w = rs.filter(function (r) { return r.pos === "1"; })[0];
      if (!w) return evList2(firsts.map(evLast)) + " finish tied at " + at + ".";
      var lv = firsts.filter(function (r) { return r !== w; });
      out = evLast(w) + " wins at " + at + (lv.length ? " in a playoff over " + evList2(lv.map(evLast)) : by ? " by " + by + (by === 1 ? " shot" : " shots") : "") ;
      return out + "." + (w.earn ? " Takes home " + w.earn + "." : "");
    }
    out = firsts.length === 1 ? evLast(firsts[0]) + (by ? " leads by " + by : " leads") + " at " + at
      : firsts.length <= 3 ? evList2(firsts.map(evLast)) + " share the lead at " + at : firsts.length + " tied for the lead at " + at;
    // the day's best round so far (to par), once someone has one
    var td = rs.map(function (r) { return { r: r, v: evToPar(evDayRound(x, r).rd) }; }).filter(function (o) { return o.v != null; });
    if (td.length && dk !== "upcoming") {
      var lo = Math.min.apply(null, td.map(function (o) { return o.v; })), who = td.filter(function (o) { return o.v === lo; }).map(function (o) { return o.r; });
      if (lo < 0) out += ". Low round today: " + (who.length <= 2 ? evList2(who.map(evLast)) : who.length + " players") + " " + evParText(lo);
    }
    return out + ".";
  }
  // 3.307.0 (DJ, Dec 26: "tournaments are no bigger than a regular matchup card on slate page"): every event on the slate is
  // this card now, also the ones with no tee times that day, made-for-TV golf, F1, and the slate sorted by league, which
  // were drawn as the tall leaderboard card. Everything past the first rows is one tap away in its tray.
  function evGameCard(x) {
    if (x.match) return tglCard(x, "lineup");
    var dk = evDayKind(x), day = state.date, open = state.openId === x.id;
    var row = el("div", "g panel ev-g" + (dk === "over" && day >= todayInHome() ? " over" : ""));
    var main = el("div", "g-main"); main.setAttribute("role", "button"); main.tabIndex = 0;
    main.setAttribute("aria-expanded", open ? "true" : "false");
    main.setAttribute("aria-label", x.name + ", " + EV_SPORTS[x.sport].name + ". " + (open ? "Hide" : "Show") + " the leaderboard");
    var lg = el("span", "g-lg"); if (x.name.indexOf(EV_SPORTS[x.sport].tag) !== 0) { lg.appendChild(el("span", "lgn", x.tv ? "Golf" : x.tour)); lg.appendChild(el("span", "lgt", x.tv ? "Golf" : EV_SPORTS[x.sport].tag)); }
    lg.appendChild(el("span", "nt", x.name)); main.appendChild(lg);
    // the right side (drawn in the card's top line): the round or countdown, and the channels
    var side = el("span", "g-side");
    if (dk === "live") side.appendChild(el("span", "s-live", x.golf && !x.tv && (x.todayRound || x.round) ? "Round " + (x.todayRound || x.round) : "Live"));
    else if (dk === "over") side.appendChild(el("span", "s-final", x.kind === "over" ? "Final" : x.todayRound ? "Round " + x.todayRound + " done" : "Done today"));
    else if (!x.teeFirst && !(x.tv && x.startsToday) && x.sport !== "f1") side.appendChild(el("span", "s-cd", x.round ? "Round " + x.round : "Upcoming"));   // no tee times yet
    else { var at = x.teeFirst || (x.sport === "f1" ? evF1Next(x) : x.start), ms = new Date(at).getTime() - Date.now(), u = until(ms); side.appendChild(el("span", "s-cd", ms > 0 && u.h < 24 ? "in " + (u.h ? u.h + "h " : "") + u.m + "m" : timeText(at))); }
    var cov = evCoverage(x, day), nets = cov.length ? cov.map(function (w) { return w[2]; }).filter(function (n, i, a) { return a.indexOf(n) === i; }) : x.nets;
    // one channel, like every card (DJ, Dec 30, 4.15.0)
    var nm = function (n) { return NET_SHORT[n] || ({ "NBC Sports Network": "NBCSN", "Golf Channel": "Golf" })[n] || n; }, nn = nets.slice(0, 1);
    nn.forEach(function (n) { var a = watchLink(n, "net", nm(n)) || el("span", "net", nm(n)); a.addEventListener("click", function (e) { e.stopPropagation(); }); side.appendChild(a); });
    // 3.216.0 (DJ: "add top 5 on leaderboard on the left side, and up to 5 favorited golfers on the right side. Keeping the
    // matchup card the same size, if not slightly smaller"): two short columns, one compact row per golfer. Five rows still
    // stood 34 points taller than a game, so 3.307.0 shows three a side; the whole leaderboard is a tap away
    var cols = el("div", "ev-cols"), top = x.rows.filter(function (r) { return !r.out; }).slice(0, 3), favs = evFavRows(x), moreF = favs.length > 3 ? favs.length - 2 : 0;
    if (moreF) favs = favs.slice(0, 2);
    function col(title, list, empty) {
      var c = el("div", "ev-col"); c.setAttribute("aria-label", title);
      if (!list.length && empty) c.appendChild(el("div", "ev-cempty", empty));
      list.forEach(function (r) {
        var fav = evIsFav(x.sport, r.id), mr = el("div", "ev-mr" + (fav ? " fav" : "") + (r.out ? " out" : ""));
        mr.appendChild(el("span", "ev-mp", r.pos || "–"));
        mr.appendChild(el("span", "ev-mn", evLast(r)));
        // holes played today (F when done), or the tee time before they start, or what they won once it's over
        // 3.218.0 (DJ: "also show round score as well as total score"): the day's round to par in front of the holes played
        var dr = evDayRound(x, r), th = dr.th;
        var mt = el("span", "ev-mt" + (th && th !== "F" && !dr.tee ? " on" : ""));
        if (dr.rd) mt.appendChild(el("b", "ev-md" + (evToPar(dr.rd) < 0 ? " under" : ""), dr.rd));
        if (th) mt.appendChild(document.createTextNode((mt.firstChild ? " " : "") + th));
        mr.appendChild(mt);
        mr.appendChild(el("span", "ev-mv" + (r.tot < 0 ? " under" : ""), r.val || ""));
        c.appendChild(mr);
      });
      return c;
    }
    if (x.tv) {   // who's playing, in two columns; no free feed has its scores
      var pl = x.rows.map(function (r) { return r.name; }), more = pl.length > 6 ? pl.length - 5 : 0, sh = more ? pl.slice(0, 5).concat("+" + more + " more") : pl, hf = Math.ceil(sh.length / 2);
      [sh.slice(0, hf), sh.slice(hf)].forEach(function (l) { cols.appendChild(evNames(l)); });
    } else if (x.sport === "f1") {   // the latest session's order on the left, the day's sessions on the right
      cols.appendChild(top.length ? col(x.rowsOf, top) : evNames(["No sessions finished yet"], true));
      cols.appendChild(evNames(x.sessions.filter(function (s) { return s.day === x.day; }).map(function (s) { return s.name + " · " + (s.kind === "live" ? "Live" : s.kind === "over" ? "Done" : timeText(s.start)); })));
    } else {
      cols.appendChild(col("Leaderboard", top, x.teeFirst ? "Starts " + timeText(x.teeFirst) : x.kind === "upcoming" ? x.detail : "No scores yet"));
      cols.appendChild(col("Your golfers", favs, x.rows.length ? "Star a golfer to see them here." : ""));
      if (moreF) cols.lastChild.appendChild(el("div", "ev-mr ev-1", "+" + moreF + " more"));
    }
    main.appendChild(cols);
    row.appendChild(main);
    row.appendChild(side);
    // its line: what's happening (who leads and by how much, the day's low round), then when it's on TV (your time)
    // one line, like the card's height: a sentence that doesn't fit is left off whole (it's on the open card)
    var hl = el("p", "hl hl-pre ev-fit"), ct = evCoverText(x, day), say = x.tv ? x.what : x.sport === "f1" ? x.venue : dk === "upcoming" && ct ? ct : evLine(x, dk) || ct;
    if (say) { String(say).split(/\. (?=Low round|Takes home)/).forEach(function (t, i, a) { hl.appendChild(el("span", null, t + (i < a.length - 1 ? "." : ""))); }); row.appendChild(hl); }
    // tap: the full leaderboard (the event card's board, open) and remove from the slate
    if (open) {
      var tray = el("div", "tray ev-tray"), was = EV_OPEN[x.id]; EV_OPEN[x.id] = true;
      var c = evCard(x, "tray"); EV_OPEN[x.id] = was;
      Array.prototype.forEach.call(c.querySelectorAll(":scope > .ev-top, :scope > .ev-name, :scope > .ev-sub, :scope > .ev-cov, :scope > .ev-foot"), function (n) { n.remove(); });
      tray.appendChild(c);
      var acts = el("div", "tray-acts"); if (GLF[x.sport]) acts.appendChild(glfLink(x.sport)); acts.appendChild(el("span", "ta-sp"));
      var rm = el("button", "rm ta-ic"); rm.type = "button"; rm.appendChild(icon("x")); rm.setAttribute("aria-label", "Remove " + x.name + " from the slate"); rm.title = "Remove from slate";
      rm.addEventListener("click", function (e) { e.stopPropagation(); state.openId = null; evRemove(x); });
      acts.appendChild(rm); tray.appendChild(acts);
      row.appendChild(tray);
    }
    var flip = function (e) {
      if (e.target.closest && e.target.closest(".net, .tray")) return;
      state.openId = state.openId === x.id ? null : x.id; keepScroll(renderLineup);
    };
    main.addEventListener("click", flip);
    main.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(e); } });
    row.addEventListener("click", function (e) { var t = e.target; if (main.contains(t) || (t.closest && t.closest(".tray, .net, a, button"))) return; flip(e); });
    return row;
  }
  // plain lines in one of the card's columns
  function evNames(list, dim) { var c = el("div", "ev-col"); list.forEach(function (t) { c.appendChild(el("div", dim ? "ev-cempty" : "ev-mr ev-1", t)); }); return c; }
  // F1: the next session still to come that day, else the event's start
  function evF1Next(x) { var s = x.sessions.filter(function (s) { return s.day === x.day && s.kind === "upcoming"; })[0]; return s ? s.start : x.start; }
  // only the events your Slate rules pick (all off to start); one folding section per sport, under the games.
  // skip: events already drawn as cards in the time list
  function evSlateBlock(skip) {
    var day = state.date, out = el("div", "ev-slate"), n = 0;
    EV_ORDER.forEach(function (k) {
      var list = evList(day, k).filter(function (x) { return evOnSlate(x) && !(skip || []).some(function (it) { return it.id === x.id; }); });
      if (liveOnly() && day === todayInHome()) list = list.filter(function (x) { return x.kind === "live"; });
      if (!list.length) return;
      n++;
      var fk = "ev-" + k, shut = !!(state.slateFold || {})[fk], sec = el("section", "sl-sec" + (shut ? " shut" : ""));
      var hb = el("button", "sl-h"); hb.type = "button"; hb.setAttribute("aria-expanded", shut ? "false" : "true");
      hb.appendChild(el("b", null, EV_SPORTS[k].name));
      var nLv = list.filter(function (x) { return x.kind === "live"; }).length;
      if (nLv) { var lv = el("span", "sl-live"); lv.appendChild(el("i")); lv.appendChild(document.createTextNode("Live")); hb.appendChild(lv); }
      hb.appendChild(el("span", "count", String(list.length))); hb.appendChild(icon("more"));
      hb.addEventListener("click", function () { var f = Object.assign({}, state.slateFold || {}); if (f[fk]) delete f[fk]; else f[fk] = 1; state.slateFold = f; saveSettings(); keepScroll(renderLineup); });
      sec.appendChild(hb);
      if (!shut) { var gl = el("div", "tg-games ev-list"); list.forEach(function (x) { gl.appendChild(evGameCard(x)); }); sec.appendChild(gl); }
      out.appendChild(sec);
    });
    return n ? out : null;
  }
