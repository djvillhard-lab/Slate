  // ---------- thumbs up and down on Suggested for you (3.57.0; Worth a look dropped them in 3.60.1) ----------
  // Each person's thumbs are saved in their own account (data/users/<uid>/feedback), so they follow them to any phone.
  // A thumb teaches the game's features, not just the one game: its teams, league, conference, the reason it was
  // suggested (Rivalry, Close finish…), a late or early start, national TV and ranked matchups. Each feature gets a
  // weight (up +1, down −1, fading by half every 45 days) and a suggestion's score moves by those weights.
  // Specific beats broad (3.58.2): a team counts from the first thumb, but a whole category (a league, a conference,
  // why it was picked, start time, national TV, ranked matchups) only moves after more than two net thumbs the same
  // way, and all categories together move a game by at most 8, so a few thumbs on weak matchups never shut out a kind of game.
  // Kept from narrowing: likes can lift a game by at most 15 (a game still needs its own reason to be suggested),
  // dislikes can sink one by up to 40, and Suggested for you shows at most two games from one league.
  var FB = { list: [], loaded: false, timer: null, pending: [] };
  var FB_HALF = 45;
  var FB_COEF = { tm: 6, why: 2, cf: 2, lg: 2, time: 2, tv: 1, rk: 2 };
  var FB_FREE = 2, FB_BROAD_CAP = 8;   // net thumbs a category ignores, and the most all categories can move a game
  function fbBroad(k) { return k.split(":")[0] !== "tm"; }
  // how much one feature's weight counts: a team from the first thumb (+2 / −3 at most); a category only past FB_FREE (±2 at most)
  function fbEff(k, w) { if (!fbBroad(k)) return w > 0 ? Math.min(w, 2) : Math.max(w, -3); var a = Math.abs(w) - FB_FREE; return a <= 0 ? 0 : (w > 0 ? 1 : -1) * Math.min(a, 2); }
  function fbLoad() {
    if (!db || !uid || FB.loaded) return;
    db.collection("data/users/" + uid).doc("feedback").get().then(function (sn) {
      var d = sn.exists ? sn.data() : null; FB.list = ((d && d.list) || []).concat(FB.pending); FB.pending = []; FB.loaded = true; keepScroll(render);
    }, function () { FB.loaded = true; });
  }
  function fbAll() { return FB.loaded ? FB.list : FB.list.concat(FB.pending); }
  // the features a thumb teaches, each with the words Settings shows for it
  function fbFeats(x, tag) {
    var lg = x.league, L = LEAGUES[lg] || {}, out = [], put = function (k, label) { out.push([k, label]); };
    if (lg) put("lg:" + lg, (L.name || lg) + " games");
    ["away", "home"].forEach(function (sd) {
      var t = x[sd]; if (!t) return;
      put("tm:" + lg + ":" + t, (x[sd + "Short"] || t) + (L.tag ? " (" + L.tag + ")" : ""));
      var cf = x[sd + "Conf"]; if (cf && L.college) put("cf:" + lg + ":" + cf, cf + " games" + (L.tag ? " (" + L.tag + ")" : ""));
    });
    if (tag) put("why:" + tag, tag + " games");
    var h = x.start ? hourCT(x.start) : 0;
    if (h >= 21) put("time:late", "Late starts (9 PM or later)"); else if (h && h < 17) put("time:early", "Early starts (before 5 PM)");
    if (x.nat) put("tv:nat", "Games on national TV");
    var ra = Number(x.awayRank) || 0, rh = Number(x.homeRank) || 0;
    if (L.college && ra && rh) put("rk:both", "Ranked vs ranked");
    // the same feature twice (both teams in one conference) counts once
    var seen = {}; return out.filter(function (f) { if (seen[f[0]]) return false; seen[f[0]] = 1; return true; });
  }
  // 4.23.0 (DJ): what you add to your slate counts like a thumbs up and what you take off like a thumbs down (186-slate-habits.js).
  // thumbs = true: the thumbs alone, for the line that says you gave a team one
  var FB_W = {}, FB_WK = {};
  // feature → {w, label}, faded by age; cached until the thumbs change
  function fbWeights(thumbs) {
    var l = fbAll(), al = ACT.log.length, w0 = thumbs ? "t" : "a", key = l.length + "|" + (l.length ? l[l.length - 1].t + l[l.length - 1].v : "") + "|" + todayInHome() + (thumbs ? "" : "|" + al + "|" + ACT.pending.length + "|" + (al ? ACT.log[al - 1].t : ""));
    if (FB_W[w0] && FB_WK[w0] === key) return FB_W[w0];
    if (!thumbs) l = l.concat(habThumbs());
    var w = {}, now = Date.now();
    l.forEach(function (e) {
      var age = Math.max(0, (now - Date.parse(e.t)) / 86400000), k = e.v * Math.pow(0.5, age / FB_HALF);
      fbFeats(e, e.tag).forEach(function (f) { var o = w[f[0]] || (w[f[0]] = { w: 0, label: f[1], n: 0 }); o.w += k; o.n++; o.label = f[1]; });
    });
    FB_W[w0] = w; FB_WK[w0] = key; return w;
  }
  // how much the thumbs move this game's score, and the biggest liked feature (for the reason line)
  function fbAdj(g, tag) {
    var w = fbWeights(), sum = 0, broad = 0, top = null;
    var x = { league: g.league, start: g.start, away: g.away, home: g.home, awayShort: short(g, "away"), homeShort: short(g, "home"), awayConf: g.awayConf, homeConf: g.homeConf, awayRank: g.awayRank, homeRank: g.homeRank, nat: natFor(g) ? 1 : 0 };
    fbFeats(x, tag).forEach(function (f) {
      var o = w[f[0]]; if (!o) return;
      var c = FB_COEF[f[0].split(":")[0]] || 2, d = c * fbEff(f[0], o.w);
      if (fbBroad(f[0])) broad += d; else sum += d;
      if (d > 0 && (!top || d > top.d)) top = { d: d, key: f[0], label: f[1] };
    });
    sum += Math.max(-FB_BROAD_CAP, Math.min(FB_BROAD_CAP, broad));
    return { adj: Math.max(-40, Math.min(15, sum)), top: top, veto: fbVeto(g, w) };
  }
  // two net thumbs down on a team (not one of yours) keeps its games out of both sections
  function fbVeto(g, w) {
    if (hasFav(g)) return false;
    return ["away", "home"].some(function (sd) { var o = w["tm:" + g.league + ":" + g[sd]]; return o && o.w <= -1.6; });
  }
  // a liked team with no other reason to show still gets suggested, with its own reason
  function fbLikedTeam(g) {
    var w = fbWeights(true), best = null;
    ["away", "home"].forEach(function (sd) { var o = w["tm:" + g.league + ":" + g[sd]]; if (o && o.w >= 1.6 && (!best || o.w > best.w)) best = { w: o.w, side: sd }; });
    return best;
  }
  // ---------- the buttons ----------
  // ---------- Settings: what the thumbs have taught, and starting over ----------
