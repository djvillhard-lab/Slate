// a team's bar colour and the text colour that reads on it (4.5 to 1)
function band(t, dim) {
  var c = t.col; if (ratio(c, "#09090B") < 1.35) c = mix(c, "#ffffff", .14);       // near-black teams still read as a bar
  if (dim) c = mix(c, "#111114", .72);
  var txt = "#ffffff";
  if (ratio("#ffffff", c) < 4.5) { if (ratio("#000000", c) >= 4.5 && lum(c) > .32) txt = "#0A0A0A"; else { var p = 0; while (ratio("#ffffff", c) < 4.5 && p < 1) { p += .05; c = mix(c, "#000000", .05); } } }
  return "--c:" + c + ";--t:" + txt;
}
function lines(g) { return g.hl.map(function (l) { return "<p>" + (l.ab ? "<b>" + l.ab + "</b> " : "") + (l.ab ? esc(l.t) : '<b>' + esc(l.t) + "</b>") + "</p>"; }).join(""); }
function meta(g) { return esc([g.lgs || g.lg].concat(g.ev ? [g.ev] : []).join(" · ")); }
function big(g) {
  var lead = +g.a.sc - +g.h.sc, st = g.state === "live" ? '<span class="live-s"><i></i>' + liveTxt(g.status) + "</span>" : '<span class="pre-s">' + g.status + "</span>";
  function bar(t, trail) { return '<div class="bar' + (trail ? " dimmed" : "") + '" style="' + band(t) + '">' + logo(t) + (t.rk ? '<span class="rk">' + t.rk + "</span>" : "") + '<span class="nm">' + esc(t.nm) + "</span>" + (t.rec ? '<span class="rec">' + t.rec + "</span>" : "") + '<span class="sc">' + t.sc + "</span></div>"; }
  return '<article class="g"><div class="gm"><span class="cap ev">' + meta(g) + "</span>" + (g.tag ? '<span class="cap tag">' + g.tag + "</span>" : "") + st + "</div>" +
    '<div class="bars">' + bar(g.a, g.state === "live" && lead < 0) + bar(g.h, g.state === "live" && lead > 0) + "</div>" +
    '<div class="gf"><div class="gl">' + lines(g) + '<div class="wt">' + (g.net ? '<button class="net tap">' + PLAY + esc(g.net) + "</button>" : "") + (g.wx ? '<span class="wx">' + (g.wx.t ? ic("moon") + g.wx.t : ic("roof") + "Roof") + "</span>" : "") + '</div></div><div class="acts">' + (g.state === "live" ? '<button class="feed tap">Feed' + ic("right") + "</button>" : "") + "</div></div></article>";
}
function fin(g) {
  function half(t, r) { return '<div class="half' + (r ? " r" : "") + '" style="' + band(t, t.lose) + '">' + logo(t) + '<span class="ab">' + (t.rk ? "<small>" + t.rk + "</small>" : "") + t.ab + '</span><span class="sc">' + t.sc + "</span></div>"; }
  return '<article class="g fin"><div class="gm"><span class="cap ev">' + meta(g) + "</span>" + (g.tag ? '<span class="cap tag">' + g.tag + "</span>" : "") + '<span class="cap" style="color:#fff">' + g.status + "</span></div>" +
    '<div class="bars split">' + half(g.a) + half(g.h, 1) + "</div>" +
    '<div class="gf"><div class="gl">' + lines(g) + '</div><div class="acts">' + (g.net ? '<button class="net tap">' + PLAY + esc(g.net) + "</button>" : "") + "</div></div></article>";
}
function th(t, extra) { var p = tparts(t); return '<div class="th"><b>' + p.h + "</b><i>" + p.ap + "</i>" + (extra || "") + "</div>"; }
$("#hd").innerHTML = '<div class="h-mark">' + HAMMER + '<span class="clk">' + DATA.now.replace(" PM", "") + '</span></div><div class="h-t"><h1>Tonight</h1><div class="cap">' + DATA.day + " · " + DATA.count + " games · <b>" + LIVE_N + " live</b></div></div>" +
  '<button class="h-btn" aria-label="Settings">' + ic("gear") + '</button><button class="h-btn" aria-label="Search">' + ic("search") + "</button>";
var G = DATA.golf, tools = '<button class="key sg tap" aria-label="Suggestions"><span>' + ic("sparkle") + '</span></button><button class="key tap"><span>' + ic("sort") + "</span><span>Time</span></button>";
$("#pg").innerHTML = groups(NOWG).map(function (gr, i) { return th(gr.time, i ? "" : tools) + gr.games.map(big).join(""); }).join("") +
  '<section class="fold"><button class="sec" data-fold aria-expanded="true"><h2>' + G.lg + '</h2><span class="n">1</span>' + ic("down") + '</button><div class="body"><div class="golf"><div class="gm"><span class="cap ev">Golf · Day 2 of 3 · Started ' + G.time + "</span></div><h3>" + G.name + '</h3><div class="gsub">Mixed teams · Tiburón Golf Club, Naples, Fla.</div><div class="gpl"><b style="color:#fff">Playing</b> ' + G.playing.join(" · ") + '</div><div class="gft"><button class="lnk tap">' + G.more + '</button><span style="flex:1"></span>' + G.nets.map(function (n) { return '<button class="net tap">' + PLAY + n + "</button>"; }).join("") + "</div></div></div></section>" +
  '<section class="fold"><button class="sec" data-fold aria-expanded="true"><h2>Finished</h2><span class="n">' + DONE.length + "</span>" + ic("down") + '</button><div class="body">' + DONE.map(fin).join("") + "</div></section>" +
  '<section class="fold shut"><button class="sec" data-fold aria-expanded="false"><h2>Betting lines</h2><span class="n">' + DATA.bets.n + '</span><span class="sub">' + DATA.bets.tally.join(" · ") + "</span>" + ic("down") + '</button><div class="body"></div></section>';
$("#nav").innerHTML = '<button class="nk" id="n-board">' + ic("grid") + "<span>Board</span></button>" +
  '<div class="nwrap"><div class="nk" id="more" hidden>' + MORE.map(function (m) { return "<button>" + ic(m[0]) + m[1] + "</button>"; }).join("") + '</div><nav class="nk" id="n-bar"><button aria-label="Explore">' + ic("compass") + '</button><button class="on" id="nav-hm" aria-label="Slate: tap for more pages" aria-expanded="false">' + HAMMER + '</button><button aria-label="All games">' + ic("games") + "</button></nav></div>" +
  '<div class="nk" id="n-day"><button aria-label="Day before">' + ic("left") + "</button><div><small>Sat</small><b>12</b></div><button aria-label=\"Next day\">" + ic("right") + "</button></div>";
wire();
