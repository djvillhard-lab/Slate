  // ---------- the slate engine: rules pick the games; manual adds and removals stick ----------
  // Rules v2: two global rules (your teams, big events), then per-league rules that fit each sport.
  var RULE_DEFAULTS = { v: 2, tvg: 1, favorites: true, players: true, events: true, after: 0, max: 0, by: { ncaaf: { ranked: "both" }, ncaam: { ranked: "both" } } };
  var EVENT_RX = /(classic|tournament|invitational|showcase|challenge|rivalry|cup|bowl|final|playoff|championship|derby|world series|battle|clash|tip-off|tipoff|opener)/i;
  function isEvent(g) { return !!(g.note && EVENT_RX.test(g.note) && !/group (play|stage)/i.test(g.note)); }
  // which events count: every one (minus any switched off), or only the ones DJ picked
  function eventKey(g) { return String(g.note || "").split(" - ")[0].trim(); }
  // events sorted into groups you can switch on whole (Bowl games, Conference championships…), with single events overridable
  var CONF_RX = /\b(acc|sec|big ten|big 12|big east|pac-12|a-10|atlantic 10|aac|american athletic|mountain west|wcc|west coast|mvc|missouri valley|mac|sun belt|c-usa|conference usa|horizon|summit|big sky|big west|caa|coastal athletic|colonial|ivy|patriot|swac|meac|ohio valley|asun|southland|southern|northeast|america east|maac|wac)\b.*\b(tournament|championship)/i;
  var EV_SPORT = { ncaaf: "College football", ncaam: "Men's college hoops", ncaaw: "Women's college hoops", nfl: "NFL", nba: "NBA", nhl: "NHL", mlb: "MLB", wnba: "WNBA", soccer: "Soccer" };
  var EV_CAT = {
    "ncaaf:cfp": "College Football Playoff", "ncaaf:bowls": "Bowl games", "ncaaf:confchamp": "Conference championships", "ncaaf:classics": "Rivalries and classics",
    "ncaam:ncaa": "NCAA Tournament", "ncaam:post": "NIT, Crown and other postseason", "ncaam:conftourn": "Conference tournaments", "ncaam:challenges": "Conference challenges", "ncaam:mte": "Holiday tournaments and classics",
    "ncaaw:ncaa": "NCAA Tournament", "ncaaw:post": "WBIT, WNIT and other postseason", "ncaaw:conftourn": "Conference tournaments", "ncaaw:challenges": "Conference challenges", "ncaaw:mte": "Holiday tournaments and classics",
    "nfl:sb": "Super Bowl", "nfl:playoffs": "Playoffs", "nfl:other": "Special games", "nba:cup": "NBA Cup", "nba:playoffs": "Play-in and playoffs", "nba:other": "Special games",
    "nhl:outdoor": "Outdoor and special games", "nhl:playoffs": "Playoffs", "nhl:other": "Special games", "mlb:playoffs": "Postseason", "mlb:other": "Special games",
    "wnba:playoffs": "Playoffs", "wnba:other": "Special games", "soccer:finals": "Finals", "soccer:cups": "Cup ties and derbies"
  };
  function evSport(lg) { return SOCCER[lg] ? "soccer" : EV_SPORT[lg] ? lg : "other"; }
  function evGroup(name, lg) {
    var n = String(name || "").toLowerCase(), sp = evSport(lg), c = "other";
    if (sp === "ncaaf") c = /playoff|national championship/.test(n) ? "cfp" : /bowl/.test(n) ? "bowls" : /championship/.test(n) ? "confchamp" : "classics";
    else if (sp === "ncaam" || sp === "ncaaw") c = /\bw?nit\b|\bcbi\b|\bwbit\b|crown|invitation/.test(n) ? "post" : /ncaa|march madness|final four|basketball championship/.test(n) ? "ncaa" : CONF_RX.test(n) ? "conftourn" : /challenge|battle|series|showdown/.test(n) && /(acc|sec|big|pac|east|ten|12|american|mountain|west)/.test(n) ? "challenges" : "mte";
    else if (sp === "nfl") c = /super bowl/.test(n) ? "sb" : /playoff|wild card|divisional|championship/.test(n) ? "playoffs" : "other";
    else if (sp === "nba") c = /cup/.test(n) ? "cup" : /play-in|playoff|finals|conference/.test(n) ? "playoffs" : "other";
    else if (sp === "nhl") c = /winter classic|stadium series|heritage|global series|outdoor/.test(n) ? "outdoor" : /playoff|stanley cup|final/.test(n) ? "playoffs" : "other";
    else if (sp === "mlb" || sp === "wnba") c = /world series|playoff|wild card|division series|championship series|finals/.test(n) ? "playoffs" : "other";
    else if (sp === "soccer") c = /final/.test(n) ? "finals" : "cups";
    return sp + ":" + c;
  }
  function evGroupOn(gid) {
    var r = state.rules || RULE_DEFAULTS, m = r.eventGroups || {};
    // 3.324.1: NIT and friends left "ncaa" (DJ: setup's March Madness is the NCAA Tournament only); unset, they follow it
    if (!(gid in m) && /:post$/.test(gid)) gid = gid.replace(/:post$/, ":ncaa");
    return gid in m ? !!m[gid] : r.eventMode !== "pick";
  }
  function evNameOn(name, gid) {
    var r = state.rules || RULE_DEFAULTS, k = String(name).toLowerCase();
    if ((r.eventsOn || []).some(function (x) { return x.toLowerCase() === k; })) return true;
    if ((r.eventsOff || []).some(function (x) { return x.toLowerCase() === k; })) return false;
    return evGroupOn(gid);
  }
  function eventOn(g) { return isEvent(g) && evNameOn(eventKey(g), evGroup(eventKey(g), g.league)); }
  // the corner tag for a game that's on only because of the Events rule: the kind of event (the league line has its name)
  function evTag(g) {
    var n = eventKey(g), k = evGroup(n, g.league);
    if (k === "soccer:finals") return /semi/i.test(n) ? "Semifinal" : /quarter/i.test(n) ? "Quarterfinal" : "Final";
    if (k === "soccer:cups") return /derby/i.test(n) ? "Derby" : /cup/i.test(n) ? "Cup game" : "Special event";
    if (/:mte$/.test(k)) return /tournament|invitational/i.test(n) ? "Tournament" : "Special event";
    return { cfp: "Playoff", bowls: "Bowl game", confchamp: "Title game", ncaa: "NCAA Tournament", post: "Postseason", conftourn: "Conf. tournament",
      challenges: "Challenge", sb: "Super Bowl", playoffs: "Playoffs", cup: "NBA Cup" }[k.split(":")[1]] || "Special event";
  }
  var SOCCER = { mls: 1, epl: 1, ucl: 1, uel: 1, facup: 1, laliga: 1, seriea: 1, bundesliga: 1, ligue1: 1, intl: 1 };
  var LG_OPTS = {
    ncaaf: ["ranked", "national", "rival", "all"], ncaam: ["ranked", "strong", "rival", "all"], ncaaw: ["ranked", "national", "strong", "rival", "all"],
    nfl: ["prime", "division", "rival", "winning", "all"],
    nba: ["national", "top", "rival", "winning", "cup", "all"], nhl: ["national", "top", "rival", "winning", "all"], wnba: ["national", "top", "winning", "all"],
    mlb: ["national", "rival", "winning", "all"],
    epl: ["bigsix", "top", "rival", "national", "all"],
    ucl: ["bigclubs", "english", "knockout", "bigsix", "national", "all"], uel: ["bigclubs", "english", "knockout", "bigsix", "national", "all"], facup: ["bigsix", "rival", "national", "all"],
    mls: ["top", "rival", "national", "all"], laliga: ["top", "rival", "national", "all"], seriea: ["top", "rival", "national", "all"], bundesliga: ["top", "rival", "national", "all"], ligue1: ["top", "rival", "national", "all"],
    intl: ["usa", "bignations", "competitive", "national", "all"]
  };
  var CHOICES = { ranked: ["both", "top10", "any"], bigsix: ["both", "any"], bigclubs: ["both", "any"], bignations: ["both", "any"] };
  // Europe's giants, English clubs and the big footballing nations (matched on ESPN's full names)
  var BIG_CLUBS = ["real madrid", "barcelona", "atletico madrid", "atlético madrid", "bayern", "dortmund", "paris saint-germain", "manchester city", "manchester united", "liverpool", "arsenal", "chelsea", "tottenham", "internazionale", "inter milan", "ac milan", "juventus", "napoli"];
  var ENGLISH = ["arsenal", "aston villa", "bournemouth", "brentford", "brighton", "burnley", "chelsea", "crystal palace", "everton", "fulham", "ipswich", "leeds", "leicester", "liverpool", "manchester city", "manchester united", "newcastle", "nottingham forest", "southampton", "sunderland", "tottenham", "west ham", "wolverhampton"];
  var BIG_NATIONS = ["argentina", "brazil", "france", "england", "spain", "germany", "portugal", "netherlands", "italy", "belgium", "croatia", "uruguay", "united states", "mexico"];
  function inList(list, name) { name = String(name || "").toLowerCase(); return list.some(function (c) { return name.indexOf(c) !== -1; }); }
  function isUSA(name) { return /^(united states|usa)\b/i.test(String(name || "").trim()); }
  function isKnockout(g) { var st = String(g.stage || ""), n = String(g.note || ""); return (st && !/league|group|regular/i.test(st)) || /\bleg\b|round of|quarter|semi|final|playoff|knockout/i.test(n); }
  function isCompetitive(g) { var c = String(g.comp || g.leagueLabel || "") + " " + String(g.note || ""); return !!c.trim() && !/friendl/i.test(c) && /world cup|qualif|nations league|gold cup|copa|euro|afcon|asian cup|olympic/i.test(c); }
  var TOP_N = { nba: 4, nhl: 4, wnba: 4, epl: 6, mls: 4, laliga: 4, seriea: 4, bundesliga: 4, ligue1: 4 };
  // channels that are national for a league even though they stream (Prime Video NBA, Peacock NBA, CNBC Premier League…)
  var NAT_EXTRA = { nba: ["prime video", "peacock"], wnba: ["prime video", "ion"], mlb: ["apple tv", "netflix", "peacock"], epl: ["cnbc"], ncaam: ["peacock"], ncaaf: ["peacock", "prime video"] };
  var BIG_SIX = ["arsenal", "chelsea", "liverpool", "manchester city", "manchester united", "tottenham"];
  var NFL_DIV = {};
  [["BUF", "MIA", "NE", "NYJ"], ["BAL", "CIN", "CLE", "PIT"], ["HOU", "IND", "JAX", "JAC", "TEN"], ["DEN", "KC", "LV", "LAC"],
   ["DAL", "NYG", "PHI", "WSH", "WAS"], ["CHI", "DET", "GB", "MIN"], ["ATL", "CAR", "NO", "TB"], ["ARI", "LAR", "LA", "SF", "SEA"]].forEach(function (d, i) { d.forEach(function (t) { NFL_DIV[t] = i + 1; }); });
  function normLg(k, b) {
    var ok = LG_OPTS[k], o = {}, any = false; if (!ok || !b || typeof b !== "object") return null;
    // 4.22.0 (DJ: "Replace it for everyone"): men's college hoops has no national TV choice; a saved one reads as Two strong teams
    ok.forEach(function (key) {
      var v = b[key] || (k === "ncaam" && key === "strong" && b.national);
      // "big" (3.321.3): a top-10 team OR two ranked, the setup's Big games + Ranked vs ranked together
      if (CHOICES[key]) { if (CHOICES[key].indexOf(v) !== -1 || (key === "ranked" && v === "big")) { o[key] = v; any = true; } }
      else if (v === true) { o[key] = true; any = true; }
    });
    return any ? o : null;
  }
  function normRules(r) {
    r = r || {};
    var o = { v: 2, favorites: true, players: true, events: true, after: 0, max: 0, by: {} };
    if (typeof r.favorites === "boolean") o.favorites = r.favorites;
    // 3.295.0 (DJ: "if a user has a player favorited, then that player's team when playing should appear on slate"): on for
    // everyone, also rules saved before it existed; switching it off sticks
    if (typeof r.players === "boolean") o.players = r.players;
    if (typeof r.events === "boolean") o.events = r.events;
    o.eventMode = r.eventMode === "pick" ? "pick" : "all";
    o.eventGroups = {}; if (r.eventGroups && typeof r.eventGroups === "object") Object.keys(r.eventGroups).forEach(function (k) { o.eventGroups[k] = !!r.eventGroups[k]; });
    o.eventsOn = Array.isArray(r.eventsOn) ? r.eventsOn.filter(function (x) { return typeof x === "string"; }).slice(0, 200) : [];
    o.eventsOff = Array.isArray(r.eventsOff) ? r.eventsOff.filter(function (x) { return typeof x === "string"; }).slice(0, 200) : [];
    if ([0, 17, 18, 19, 20].indexOf(Number(r.after)) !== -1) o.after = Number(r.after);
    if ([0, 4, 6, 8, 10].indexOf(Number(r.max)) !== -1) o.max = Number(r.max);
    // golf and F1 (3.119.1): off unless turned on in Slate rules; options in EV_RULES (165-events.js)

    o.sports = {}; if (r.sports && typeof r.sports === "object" && EV_RULES) Object.keys(EV_RULES).forEach(function (k) {
      var b = r.sports[k], ok = {}, any = false; if (!b || typeof b !== "object") return;
      EV_RULES[k].forEach(function (x) { if (b[x[0]] === true) { ok[x[0]] = true; any = true; } });
      if (any) o.sports[k] = ok;
    });
    // 3.178.0 (DJ): made-for-TV golf matches start on for everyone who had saved rules before them, once (tvg marks it
    // done, so turning it off sticks); new people start with it off like every other rule
    o.tvg = 1;
    // 3.214.0: golfers you starred on a leaderboard (165-events.js); their tournaments come onto the slate
    o.golfers = Array.isArray(r.golfers) ? r.golfers.filter(function (g) { return g && g.id && (g.sp === "golf" || g.sp === "wgolf" || g.sp === "darts"); })
      .slice(-160).map(function (g) { return { id: String(g.id), name: String(g.name || "").slice(0, 60), sp: g.sp }; }) : [];
    if (r.v === 2 && !r.tvg) o.sports.golf = Object.assign({}, o.sports.golf || {}, { tv: true });
    // 3.121.2: before golf was split, one Golf card held both tours; carry its picks over to Women's golf
    var og = r.sports && r.sports.golf; if (og && typeof og === "object" && !r.sports.wgolf && (og.lpga === true || og.majors === true)) {
      o.sports.wgolf = {}; if (og.lpga === true) o.sports.wgolf.lpga = true; if (og.majors === true) o.sports.wgolf.majors = true;
    }
    function put(k, key, v) { if (k === "ncaam" && key === "national") key = "strong"; if (!LG_OPTS[k] || LG_OPTS[k].indexOf(key) === -1) return; (o.by[k] = o.by[k] || {})[key] = v; }
    if (r.v === 2) {
      if (r.by && typeof r.by === "object") Object.keys(r.by).forEach(function (k) { var b = normLg(k, r.by[k]); if (b) o.by[k] = b; });
    } else if ("ranked" in r || "leagues" in r || "natLeagues" in r || "national" in r) {
      // v1 → v2: one global ranked rule becomes College Football + College Hoops; league picks carry over
      if (CHOICES.ranked.indexOf(r.ranked) !== -1) { put("ncaaf", "ranked", r.ranked); put("ncaam", "ranked", r.ranked); }
      (Array.isArray(r.natLeagues) ? r.natLeagues : []).forEach(function (k) { put(k, "national", true); });
      (Array.isArray(r.leagues) ? r.leagues : []).forEach(function (k) { put(k, "all", true); });
      if (r.national === true) ORDER.forEach(function (k) { put(k, "national", true); });
    } else o.by = clone(RULE_DEFAULTS.by);
    return o;
  }
  function normLineup(d) {
    d = d || {}; var v2 = d.v === 2, ids = Array.isArray(d.ids) ? d.ids.slice() : [];
    return { ids: ids, added: v2 ? (Array.isArray(d.added) ? d.added.slice() : []) : ids.slice(), removed: v2 && Array.isArray(d.removed) ? d.removed.slice() : [], custom: Array.isArray(d.custom) ? d.custom.slice() : [] };
  }
  function natFor(g) {
    var x = NAT_EXTRA[g.league] || [];
    return (g.tv || []).some(function (n) { if (NATIONAL_TV.indexOf(n) !== -1) return true; var l = String(n).toLowerCase(); return x.some(function (e) { return l === e || l.indexOf(e + " ") === 0; }); });
  }
  function hourCT(iso) { var h = Number(new Intl.DateTimeFormat("en-US", { timeZone: HOME_TZ, hour: "numeric", hourCycle: "h23" }).format(new Date(iso))); return h < 4 ? h + 24 : h; }
  // by the record the day's list was built with (Rec0, recApply in 040-live.js): the live one changes at the final, and a loss
  // could take a game off the slate as it ended
  function winRec(g, s) {
    var p = String(g[s + "Rec0"] || g[s + "Record"] || "").split("-").map(Number); if (p.length < 2 || p.some(isNaN)) return false;
    return g.league === "nhl" ? p[0] > p[1] + (p[2] || 0) : p[0] > p[1];   // NHL: wins beat losses + OT losses
  }
  // the share of games won, for the strong rule (DJ, Dec 30, 2026): 0 until a team has played five
  function winPct(g, s) { var p = String(g[s + "Rec0"] || g[s + "Record"] || "").split("-").map(Number), n = p[0] + p[1]; return n >= 5 ? p[0] * 100 / n : 0; }
  // power conferences, also for Worth a look (180-worth-a-look.js)
  var WAL_POWER = ["SEC", "Big Ten", "Big 12", "ACC"];
  function walPower(g, sd) { var c = String(g[sd + "Conf"] || ""); return WAL_POWER.indexOf(c) !== -1 || (g.league !== "ncaaf" && c === "Big East") || (g.league === "ncaaf" && /notre dame/i.test(g[sd] || "")); }
  // by the place the day's list was built with (Stand0, 136-live-places.js), like the records: the live one moves with every goal
  function standNo(g, s) { var m = /^(\d+)/.exec(String(g[s + "Stand0"] || g[s + "Standing"] || "")); return m ? Number(m[1]) : 0; }
  function bigSix(name) { name = String(name || "").toLowerCase(); return BIG_SIX.some(function (c) { return name.indexOf(c) !== -1; }); }
  function topLabel(k) { return SOCCER[k] ? "Top of table" : "Top teams"; }
  // rivalries (3.239.0, DJ: a Rivalries rule for every league; the list Worth a look already used)
  var RIVALS = {
    nba: [["lakers", "celtics"], ["celtics", "76ers"], ["celtics", "knicks"], ["knicks", "nets"], ["lakers", "clippers"], ["bulls", "pistons"], ["lakers", "warriors"], ["knicks", "heat"], ["celtics", "heat"], ["mavericks", "spurs"], ["suns", "lakers"], ["nuggets", "timberwolves"]],
    nhl: [["blues", "blackhawks"], ["bruins", "canadiens"], ["rangers", "islanders"], ["penguins", "flyers"], ["maple leafs", "canadiens"], ["oilers", "flames"], ["avalanche", "red wings"], ["maple leafs", "bruins"], ["capitals", "penguins"], ["kings", "ducks"], ["blues", "predators"]],
    nfl: [["bears", "packers"], ["cowboys", "eagles"], ["cowboys", "commanders"], ["eagles", "giants"], ["steelers", "ravens"], ["chiefs", "raiders"], ["patriots", "jets"], ["49ers", "seahawks"], ["49ers", "cowboys"], ["packers", "vikings"], ["bills", "dolphins"], ["chiefs", "broncos"], ["steelers", "browns"]],
    mlb: [["yankees", "red sox"], ["cardinals", "cubs"], ["dodgers", "giants"], ["mets", "phillies"], ["yankees", "mets"], ["cubs", "white sox"]],
    college: [["michigan wolverines", "ohio state buckeyes"], ["alabama crimson tide", "auburn tigers"], ["duke blue devils", "north carolina tar heels"], ["kentucky wildcats", "louisville cardinals"], ["army black knights", "navy midshipmen"], ["texas longhorns", "oklahoma sooners"], ["usc trojans", "ucla bruins"], ["florida gators", "georgia bulldogs"], ["clemson tigers", "south carolina gamecocks"], ["indiana hoosiers", "purdue boilermakers"], ["iowa hawkeyes", "iowa state cyclones"], ["kansas jayhawks", "missouri tigers"], ["oregon ducks", "washington huskies"], ["notre dame fighting irish", "usc trojans"], ["kansas jayhawks", "kentucky wildcats"], ["illinois fighting illini", "missouri tigers"], ["michigan wolverines", "michigan state spartans"], ["texas longhorns", "texas a&m aggies"], ["ole miss rebels", "mississippi state bulldogs"]],
    soccer: [["manchester united", "manchester city"], ["manchester united", "liverpool"], ["liverpool", "everton"], ["arsenal", "tottenham"], ["arsenal", "chelsea"], ["chelsea", "tottenham"], ["manchester united", "leeds"], ["real madrid", "barcelona"], ["real madrid", "atlético"], ["real madrid", "atletico"], ["barcelona", "espanyol"], ["inter", "ac milan"], ["roma", "lazio"], ["juventus", "inter"], ["juventus", "torino"], ["dortmund", "bayern"], ["dortmund", "schalke"], ["paris saint-germain", "marseille"], ["celtic", "rangers"], ["benfica", "porto"], ["ajax", "feyenoord"], ["la galaxy", "lafc"], ["portland timbers", "seattle sounders"], ["red bull new york", "new york city"], ["portland timbers", "vancouver whitecaps"], ["seattle sounders", "vancouver whitecaps"], ["columbus crew", "fc cincinnati"], ["inter miami", "orlando city"], ["atlanta united", "orlando city"], ["houston dynamo", "fc dallas"], ["austin fc", "fc dallas"], ["real salt lake", "colorado rapids"], ["toronto fc", "cf montr"], ["d.c. united", "red bull new york"], ["philadelphia union", "red bull new york"], ["la galaxy", "san jose earthquakes"], ["sporting kansas city", "st. louis city"], ["paris saint-germain", "paris fc"], ["lens", "lille"], ["nice", "monaco"], ["hamburg", "werder bremen"], ["cologne", "mönchengladbach"], ["sevilla", "real betis"], ["athletic club", "real sociedad"], ["valencia", "levante"], ["deportivo", "celta vigo"]]
  };
  function rivalOf(g) {
    var lg = g.league, key = SOCCER[lg] ? "soccer" : (LEAGUES[lg] || {}).college ? "college" : lg, a = String(g.away || "").toLowerCase(), h = String(g.home || "").toLowerCase();
    var hit = function (n, x) { return n.indexOf(x) !== -1 && !(x === "inter" && /internacional|inter miami/.test(n)) && !(x === "rangers" && /new york|texas/.test(n)); };
    return (RIVALS[key] || []).some(function (r) { return (hit(a, r[0]) && hit(h, r[1])) || (hit(a, r[1]) && hit(h, r[0])); });
  }
  // each test returns [corner label, priority] or null
  var MATCH = {
    ranked: function (g, v) {
      var ra = Number(g.awayRank) || 0, rh = Number(g.homeRank) || 0, both = ra && rh;
      var t10 = (ra && ra <= 10) || (rh && rh <= 10), ok = v === "both" ? both : v === "top10" ? t10 : v === "big" ? both || t10 : v === "any" ? ra || rh : false;
      if (!ok) return null;
      return both ? ["Ranked", 80 - (ra + rh) / 4] : v === "top10" || v === "big" ? ["Top 10", 62] : ["Ranked", 35];
    },
    bigsix: function (g, v) { var a = bigSix(g.away), h = bigSix(g.home); return v === "both" ? (a && h ? ["Big Six", 76] : null) : v === "any" && (a || h) ? ["Big Six", 46] : null; },
    bigclubs: function (g, v) { var a = inList(BIG_CLUBS, g.away), h = inList(BIG_CLUBS, g.home); return v === "both" ? (a && h ? ["Giants", 78] : null) : v === "any" && (a || h) ? ["Big club", 48] : null; },
    english: function (g) { return inList(ENGLISH, g.away) || inList(ENGLISH, g.home) ? ["English club", 50] : null; },
    knockout: function (g) { return isKnockout(g) ? ["Knockout", 68] : null; },
    usa: function (g) { return isUSA(g.away) || isUSA(g.home) ? ["USA", 72] : null; },
    bignations: function (g, v) { var a = inList(BIG_NATIONS, g.away), h = inList(BIG_NATIONS, g.home); return v === "both" ? (a && h ? ["Heavyweights", 74] : null) : v === "any" && (a || h) ? ["Big nation", 47] : null; },
    competitive: function (g) { return isCompetitive(g) ? ["Competitive", 58] : null; },
    top: function (g) { var n = TOP_N[g.league] || 4, a = standNo(g, "away"), h = standNo(g, "home"); return a && h && a <= n && h <= n ? [topLabel(g.league), 70] : null; },
    prime: function (g) { return hourCT(g.start) >= 19 ? ["Prime time", 66] : null; },
    division: function (g) { var a = NFL_DIV[abbr(g, "away")], h = NFL_DIV[abbr(g, "home")]; return a && a === h ? ["Division", 56] : null; },
    national: function (g) { return natFor(g) ? ["National TV", 55] : null; },
    strong: function (g) { var w = Math.min(winPct(g, "away"), winPct(g, "home")); return w >= 70 || (w >= 60 && walPower(g, "away") && walPower(g, "home")) ? ["Strong teams", 57] : null; },
    winning: function (g) { return winRec(g, "away") && winRec(g, "home") ? ["Winning teams", 52] : null; },
    rival: function (g) { return rivalOf(g) ? ["Rivalry", 64] : null; },
    cup: function (g) { return /nba cup/i.test(String(g.note || "") + " " + String(g.comp || "")) ? ["NBA Cup", 54] : null; },
    all: function (g) { return ["All " + info(g).tag, 40]; }
  };
  function lgRules(k) { var r = state.rules || RULE_DEFAULTS; return (r.by || {})[k] || {}; }
  function lgHit(g) {
    var b = lgRules(g.league), best = null;
    (LG_OPTS[g.league] || []).forEach(function (key) { if (!b[key]) return; var m = MATCH[key](g, b[key]); if (m && (!best || m[1] > best[1])) best = m; });
    return best;
  }
  // the players you follow (state.players, 134-player.js) whose team is in this game. ESPN's full team name first, so
  // "Miami" can't be the other Miami; the short name only in pro leagues, where it's unique. A soccer club counts in every
  // competition it plays in (Haaland's Manchester City in the Champions League and the FA Cup too)
  function followedIn(g) {
    if (g.custom) return [];
    var a = String(g.away || "").toLowerCase(), h = String(g.home || "").toLowerCase(), pro = !SOCCER[g.league] && !(LEAGUES[g.league] || {}).college;
    return (state.players || []).filter(function (p) {
      if (!p || !(p.lg === g.league || (SOCCER[p.lg] && SOCCER[g.league]))) return false;
      var n = String(p.teamName || "").toLowerCase(), t = String(p.team || "").toUpperCase();
      if (n && (a === n || h === n)) return true;
      return !!t && p.lg === g.league && (pro || !n) && (abbr(g, "away") === t || abbr(g, "home") === t);
    });
  }
  function ruleHits(g) {
    var r = state.rules || RULE_DEFAULTS, hits = [], fav = !!(r.favorites && hasFav(g)), pl = r.players !== false && followedIn(g).length > 0;
    if (fav) hits.push(["Your team", 100]);
    if (pl) hits.push(["Your player", 90]);
    var b = lgRules(g.league);
    (LG_OPTS[g.league] || []).forEach(function (key) { if (!b[key]) return; var m = MATCH[key](g, b[key]); if (m) hits.push(m); });
    if (r.events && eventOn(g)) hits.push(["Event", 60]);
    hits.sort(function (a, c) { return c[1] - a[1]; });
    var seen = {}, why = [];
    hits.forEach(function (h) { if (!seen[h[0]]) { seen[h[0]] = 1; why.push(h[0]); } });
    return { why: why, score: hits.length ? hits[0][1] : 0, fav: fav, keep: fav || pl };  // keep: goes on at any hour, before the game limit
  }
  function computeSlate() {
    var r = state.rules || RULE_DEFAULTS, L = state.lineup, removed = {}, cands = [], match = {};
    (L.removed || []).forEach(function (id) { removed[id] = true; });
    games().forEach(function (g) {
      var h = ruleHits(g); if (!h.why.length) return;
      match[g.id] = true;
      if (removed[g.id]) return;
      if (!h.keep && r.after && hourCT(g.start) < r.after) return;
      cands.push({ g: g, why: h.why, score: h.score, keep: h.keep });
    });
    cands.sort(function (a, b) { return b.score - a.score || byStart(a.g, b.g); });
    if (r.max) { var favs = cands.filter(function (c) { return c.keep; }), rest = cands.filter(function (c) { return !c.keep; }); cands = favs.concat(rest.slice(0, Math.max(0, r.max - favs.length))); }
    var ids = [], set = {}, why = {};
    cands.forEach(function (c) { ids.push(c.g.id); set[c.g.id] = true; why[c.g.id] = c.why; });
    state.autoCount = ids.length;
    (L.added || []).forEach(function (id) { if (!set[id] && !removed[id] && !/^ev-/.test(id)) { ids.push(id);  /* golf, TGL and F1 added by hand are drawn by evOnSlate */ set[id] = true; why[id] = ["Added"]; } });
    state.slateIds = ids; state.slateSet = set; state.ruleMatch = match; state.why = why;
  }
  function lineupGames() {
    var map = {}; games().forEach(function (g) { map[g.id] = g; });
    var out = state.slateIds.map(function (id) { return map[id]; }).filter(Boolean);
    (state.lineup.custom || []).forEach(function (c) { out.push(customToGame(c)); });
    return out.sort(byStart);
  }
  function confOf(g, side) { return g[side + "Conf"] || ""; }
  var toastTimer = null, undoFn = null;
  function toast(msg, undo, ms) {
    $("toast-msg").textContent = msg; undoFn = undo || null; $("toast-undo").hidden = !undo;
    $("toast").classList.add("show"); clearTimeout(toastTimer);
    // longer notes stay up longer (about 60 ms per character), tap to dismiss
    var t = ms || Math.max(undo ? 4000 : 2200, Math.min(7000, String(msg).length * 60));
    var tb = $("toast"); tb.classList.remove("pop"); void tb.offsetWidth; tb.classList.add("pop");
    tb.onclick = function (e) { if (e.target.id === "toast-undo") return; tb.classList.remove("show"); };
    toastTimer = setTimeout(function () { $("toast").classList.remove("show"); undoFn = null; }, t);
  }

