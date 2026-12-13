var NAMES = {}; DATA.games.forEach(function (g) { NAMES[g.a.ab] = g.a.nm; NAMES[g.h.ab] = g.h.nm; });
// The headline is the app's own one-liner when it tells a story (a line that isn't a pair of stat lines). Stat lines stay as small print.
function split(g) {
  var story = null, rest = [];
  g.hl.forEach(function (l) { if (!story && !l.team) story = l; else rest.push(l); });
  return { story: story, rest: rest };
}
function trow(t, lose) { return '<div class="t' + (lose ? " lose" : "") + '">' + logo(t) + (t.rk ? '<span class="rk">No. ' + t.rk + "</span>" : "") + '<span class="nm">' + esc(t.nm) + "</span>" + (t.rec ? '<span class="rec">' + t.rec + "</span>" : "") + '<span class="dots"></span><span class="sc">' + t.sc + "</span></div>"; }
function game(g) {
  var s = split(g), lead = +g.a.sc - +g.h.sc, fin = g.state === "final";
  var st = g.state === "live" ? '<span class="sc-caps lv"><i></i>Live · ' + liveTxt(g.status) + "</span>" : '<span class="sc-caps st">' + (fin ? g.status : "Starts " + g.status) + "</span>";
  var hed = s.story ? '<h3 class="hed">' + (s.story.ab ? "<em>" + esc(NAMES[s.story.ab] || s.story.ab) + ":</em> " : "") + esc(s.story.t) + "</h3>" : "";
  var ag = s.rest.length ? '<div class="ag">' + s.rest.map(function (l) { return "<p>" + (l.ab ? "<b>" + l.ab + "</b> " : "") + esc(l.t) + "</p>"; }).join("") + "</div>" : "";
  var wx = g.wx ? '<span class="wx">' + (g.wx.t ? ic("moon") + g.wx.t : ic("roof") + "Roof") + "</span>" : "";
  return '<article class="g' + (fin ? " fin" : "") + '"><div class="kick">' + st + '<span class="sc-caps ev">' + esc([g.lg].concat(g.ev ? [g.ev] : []).join(" · ")) + "</span></div>" + hed +
    '<div class="box" style="--ca:' + tint(g.a.col, "#131210", 1.6) + ";--ch:" + tint(g.h.col, "#131210", 1.6) + '">' + trow(g.a, g.a.lose || (g.state === "live" && lead < 0)) + trow(g.h, g.h.lose || (g.state === "live" && lead > 0)) + "</div>" + ag +
    '<div class="ft">' + (g.net ? '<button class="net tap">' + PLAY + esc(g.net) + "</button>" : "") + wx + (g.tag ? '<span class="tag">' + (g.tag === "Added" ? "Added by you" : "On your slate: " + g.tag) + "</span>" : "") + '<span class="sp"></span>' + (g.state === "live" ? '<button class="feed tap">Live feed' + ic("right") + "</button>" : "") + "</div></article>";
}
$("#hd").innerHTML = '<div class="h-top"><div class="h-mark">' + HAMMER + '<span class="clk">' + DATA.now.replace(" PM", "") + '</span></div><span class="h-sp"></span><button class="h-btn" aria-label="Settings">' + ic("gear") + '</button><button class="h-btn" aria-label="Search">' + ic("search") + "</button></div>" +
  "<h1>Tonight’s Slate</h1>" +
  '<div class="dl sc-caps"><span>' + DATA.dayLong + "</span><span>" + DATA.count + " games · <b>" + LIVE_N + " live</b></span></div>" +
  '<div class="tools"><button class="tx tap">' + ic("sparkle") + 'Suggestions</button><button class="tx tap">' + ic("sort") + "Sorted by time</button></div>";
var G = DATA.golf;
$("#pg").innerHTML = groups(NOWG).map(function (gr) { return '<div class="th">' + gr.time.replace(" PM", " p.m.").replace(" AM", " a.m.") + "</div>" + gr.games.map(game).join(""); }).join("") +
  '<section class="fold"><button class="sec" data-fold aria-expanded="true"><h2>' + G.lg + '</h2><span class="n">1</span>' + ic("down") + '</button><div class="body"><article class="g"><div class="kick"><span class="sc-caps st">Day 2 of 3</span><span class="sc-caps ev">Started ' + G.time + ' · Mixed teams</span></div><h3 class="hed">' + G.name + '</h3><div class="gsub">Tiburón Golf Club, Naples, Fla.</div><div class="ag"><b>PLAYING</b> ' + G.playing.join(" · ") + '</div><div class="ft">' + G.nets.map(function (n) { return '<button class="net tap">' + PLAY + n + "</button>"; }).join("") + '<span class="sp"></span><button class="lnk tap">' + G.more + "</button></div></article></div></section>" +
  '<section class="fold"><button class="sec" data-fold aria-expanded="true"><h2>Finished</h2><span class="n">' + DONE.length + "</span>" + ic("down") + '</button><div class="body">' + DONE.map(game).join("") + "</div></section>" +
  '<section class="fold shut"><button class="sec" data-fold aria-expanded="false"><h2>Betting lines</h2><span class="n">' + DATA.bets.n + '</span><span class="sub">' + DATA.bets.tally.join(" · ") + "</span>" + ic("down") + '</button><div class="body"></div></section>';
$("#nav").innerHTML = '<button class="nk" id="n-board">' + ic("grid") + "Board</button>" +
  '<div class="nwrap"><div class="nk" id="more" hidden>' + MORE.map(function (m) { return "<button>" + ic(m[0]) + m[1] + "</button>"; }).join("") + '</div><nav class="nk" id="n-bar"><button aria-label="Explore">' + ic("compass") + '</button><button class="on" id="nav-hm" aria-label="Slate: tap for more pages" aria-expanded="false">' + HAMMER + '</button><button aria-label="All games">' + ic("games") + "</button></nav></div>" +
  '<div class="nk" id="n-day"><button aria-label="Day before">' + ic("left") + "</button><div><small>Sat</small><b>12</b></div><button aria-label=\"Next day\">" + ic("right") + "</button></div>";
wire();
