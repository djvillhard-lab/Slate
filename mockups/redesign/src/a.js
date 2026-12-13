function trow(g, t) {
  return '<div class="t' + (t.lose ? " lose" : "") + '">' + logo(t) + (t.rk ? '<span class="rk">' + t.rk + "</span>" : "") + '<span class="nm">' + esc(t.nm) + "</span>" + (t.rec ? '<span class="rec">' + t.rec + "</span>" : "") + "</div>";
}
function lines(g, bg) {
  return g.hl.map(function (l) {
    var t = l.ab === g.a.ab ? g.a : l.ab === g.h.ab ? g.h : null, c = t ? tint(t.col, bg) : "";
    return "<p" + (c && l.team ? ' style="color:' + c + '"' : (l.ab ? "" : ' style="color:var(--ink)"')) + ">" + (l.ab ? "<b>" + l.ab + ":</b> " : "") + esc(l.t) + "</p>";
  }).join("");
}
function row(g, first) {
  var tp = tparts(g.time), st, lead = +g.a.sc - +g.h.sc;
  if (g.state === "live") st = '<button class="livekey" aria-label="Live, ' + g.status + '. Open the live feed"><b>' + liveTxt(g.status) + "</b><span>Feed" + ic("right") + "</span></button>";
  else if (g.state === "pre") st = '<span class="st-p">' + g.status + "</span>";
  else st = '<span class="mono st-f">' + g.status + "</span>";
  var net = g.net ? '<button class="net tap">' + PLAY + esc(g.net) + "</button>" : "";
  var wx = g.wx ? '<span class="wx" title="' + esc(g.wx.label) + '">' + (g.wx.t ? ic("moon") + g.wx.t : ic("roof")) + "</span>" : "";
  var meta = [g.lgs || g.lg].concat(g.ev ? [g.ev] : []).join(" · ");
  var la = g.a.lose || (g.state === "live" && lead < 0), lh = g.h.lose || (g.state === "live" && lead > 0);
  return '<article class="r ' + g.state + '"><div class="sp">' + (first ? '<span class="sp-t">' + tp.h + '</span><span class="mono sp-ap">' + tp.ap + "</span>" : "") + '<i class="node"></i></div>' +
    '<div class="r-b" style="--ca:' + g.a.col + ";--ch:" + g.h.col + '"><i class="tk"></i>' +
    '<div class="meta mono"><span class="ev">' + esc(meta) + "</span>" + (g.state === "final" ? '<span class="fin">' + g.status + "</span>" : "") + wx + net + "</div>" +
    trow(g, g.a) + '<span class="sc' + (la ? " lose" : "") + '">' + g.a.sc + "</span>" +
    '<div class="st">' + st + "</div>" +
    trow(g, g.h) + '<span class="sc' + (lh ? " lose" : "") + '">' + g.h.sc + "</span>" +
    '<div class="ln"><div>' + lines(g, "#121821") + "</div>" + (g.tag ? '<span class="mono tag">' + esc(g.tag) + "</span>" : "") + "</div>" +
    "</div></article>";
}
function rows(list) { return groups(list).map(function (gr) { return gr.games.map(function (g, i) { return row(g, i === 0); }).join(""); }).join(""); }
$("#hd").innerHTML = '<div class="h-top"><div class="h-mark">' + HAMMER + '<span class="clk">' + DATA.now.replace(" PM", "") + '</span></div><div class="h-t"><div class="mono">' + DATA.day.replace(",", "") + "</div><h1>Tonight’s Slate</h1></div>" +
  '<button class="h-btn" aria-label="Settings">' + ic("gear") + '</button><button class="h-btn" aria-label="Search">' + ic("search") + "</button></div>" +
  '<div class="led"><div class="led-c lv"><b>' + LIVE_N + '</b><span>live</span></div><div class="led-c"><b>' + (NOWG.length - LIVE_N) + '</b><span>to come</span></div><div class="led-c" style="border:0"><b>' + DONE.length + '</b><span>final</span></div><span class="led-sp"></span>' +
  '<button class="key sg tap" aria-label="Suggestions">' + ic("sparkle") + '</button><button class="key tap">' + ic("sort") + "Time</button></div>";
var live = NOWG.filter(function (g) { return g.state === "live"; }), pre = NOWG.filter(function (g) { return g.state === "pre"; }), G = DATA.golf;
$("#pg").innerHTML = rows(live) + '<div class="now"><i></i><span class="mono">Now ' + DATA.now + "</span></div>" + rows(pre) +
  '<section class="fold"><button class="sec" data-fold aria-expanded="true"><h2>' + G.lg + '</h2><span class="n">1</span><span class="sub"></span>' + ic("down") + '</button><div class="body">' +
  '<article class="r"><div class="sp"><span class="sp-t">1:00</span><span class="mono sp-ap">PM</span><i class="node"></i></div><div class="r-b" style="display:block;--ca:var(--line);--ch:var(--line)"><i class="tk"></i><div class="meta mono">Golf · Day 2 of 3</div><div class="gname">' + G.name + '</div><div class="gsub">Mixed teams · Tiburón Golf Club, Naples, Fla.</div><div class="gpl"><b style="color:var(--head)">Playing:</b> ' + G.playing.join(" · ") + '</div><div class="gft"><button class="lnk tap">' + G.more + "</button><span style=\"flex:1\"></span>" + G.nets.map(function (n) { return '<button class="net tap">' + PLAY + n + "</button>"; }).join("") + "</div></div></article></div></section>" +
  '<section class="fold"><button class="sec" data-fold aria-expanded="true"><h2>Finished</h2><span class="n">' + DONE.length + '</span><span class="sub"></span>' + ic("down") + '</button><div class="body">' + rows(DONE) + "</div></section>" +
  '<section class="fold shut"><button class="sec" data-fold aria-expanded="false"><h2>Betting lines</h2><span class="n">' + DATA.bets.n + '</span><span class="sub">' + DATA.bets.tally.join(" · ") + "</span>" + ic("down") + '</button><div class="body"></div></section>';
$("#nav").innerHTML = '<button class="nk" id="n-board">' + ic("grid") + "Board</button>" +
  '<div class="nwrap"><div class="nk" id="more" hidden>' + MORE.map(function (m) { return "<button>" + ic(m[0]) + m[1] + "</button>"; }).join("") + '</div><nav class="nk" id="n-bar"><button aria-label="Explore">' + ic("compass") + '</button><button class="on" id="nav-hm" aria-label="Slate: tap for more pages" aria-expanded="false">' + HAMMER + '</button><button aria-label="All games">' + ic("games") + "</button></nav></div>" +
  '<div class="nk" id="n-day"><button aria-label="Day before">' + ic("left") + "</button><div><small>Sat</small><b>12</b></div><button aria-label=\"Next day\">" + ic("right") + "</button></div>";
wire();
