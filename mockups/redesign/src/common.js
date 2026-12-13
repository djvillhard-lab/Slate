var $ = function (s, r) { return (r || document).querySelector(s); };
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
var IC = {
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.6-3.6",
  sparkle: "M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9zM18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z",
  sort: "M7 4v16M7 4L4 7M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z",
  games: "M4 5h16v5H4zM4 14h16v5H4zM15 7.5h2M15 16.5h2",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7", down: "M5 9l7 7 7-7", x: "M6 6l12 12M18 6L6 18",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z", roof: "M3 15a9 9 0 0 1 18 0zM3 15h18M12 6v9M7.5 7.6V15M16.5 7.6V15",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z",
  tv: "M3 5h18v12H3zM8 21h8M12 17v4", shield: "M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z", bars: "M5 20V10M12 20V4M19 20v-7"
};
function ic(k, cls) { return '<svg viewBox="0 0 24 24" class="' + (cls || "") + '" aria-hidden="true"><path d="' + IC[k] + '"/></svg>'; }
var PLAY = '<svg viewBox="0 0 24 24" class="f pl" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
// Slate's own axe-hammer mark (icon.svg in the repo)
var HAMMER = '<svg viewBox="0 0 24 24" class="hm" aria-hidden="true" style="stroke-width:0"><g transform="translate(-1.8 .3) rotate(35 12 12)" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M11 3.9V21.3" fill="none" stroke-width="2.2" opacity=".55"/><path d="M9.7 18.3h2.6" fill="none" stroke-width="1.7"/><path transform="translate(11 7.4) scale(.88) translate(-11 -7.4)" d="M6.8 5.6H9.2v.4H13l4.8-1.7q1.7 3.1 0 6.2L13 8.8H9.2v.4H6.8a.8.8 0 0 1-.8-.8V6.4a.8.8 0 0 1 .8-.8z" fill="currentColor" stroke-width="2.1"/></g><path d="M21 3.6l.62 1.78 1.78.62-1.78.62-.62 1.78-.62-1.78-1.78-.62 1.78-.62z" fill="currentColor"/><path d="M17.3 2.3l.3.9.9.3-.9.3-.3.9-.3-.9-.9-.3.9-.3z" fill="currentColor" opacity=".8"/></g></svg>';
function logo(t, cls) { var s = DATA.logos[t.ab]; return s ? '<img class="lgo ' + (cls || "") + '" alt="" src="' + s + '">' : '<span class="lgo ' + (cls || "") + '"></span>'; }
// colour maths, so team colours stay readable (WCAG AA: 4.5 to 1)
function rgb(h) { h = h.replace("#", ""); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
function hex(c) { return "#" + c.map(function (v) { return ("0" + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2); }).join(""); }
function lum(h) { var c = rgb(h).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
function mix(a, b, p) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * p; })); }
function tint(col, bg, want) { var c = col, p = 0; while (ratio(c, bg) < (want || 4.5) && p < 1) { p += .05; c = mix(col, "#ffffff", p); } return c; }
// groups: live and still to come by start time, then golf, Finished, Betting lines (the order the app uses)
function groups(list) { var out = [], by = {}; list.forEach(function (g) { if (!by[g.time]) { by[g.time] = { time: g.time, games: [] }; out.push(by[g.time]); } by[g.time].games.push(g); }); return out; }
var NOWG = DATA.games.filter(function (g) { return g.state !== "final"; }), DONE = DATA.games.filter(function (g) { return g.state === "final"; });
var LIVE_N = DATA.games.filter(function (g) { return g.state === "live"; }).length;
function tparts(t) { var m = t.split(" "); return { h: m[0], ap: m[1] }; }
function liveTxt(s) { return s.replace(" - ", " "); }
var MORE = [["star", "Box Office"], ["tv", "On TV"], ["shield", "Teams"], ["bars", "Standings"]];
function duoCheck() { document.documentElement.classList.toggle("duo", /duo/.test(location.hash) || (innerWidth >= 440 && innerWidth <= 520)); }
duoCheck(); addEventListener("resize", duoCheck); addEventListener("hashchange", duoCheck);
function wire() {
  document.addEventListener("click", function (e) {
    var f = e.target.closest("[data-fold]"); if (f) { var s = f.closest(".fold"); s.classList.toggle("shut"); f.setAttribute("aria-expanded", s.classList.contains("shut") ? "false" : "true"); return; }
    var h = e.target.closest("#nav-hm"); var row = $("#more");
    if (h) { row.hidden = !row.hidden; h.setAttribute("aria-expanded", row.hidden ? "false" : "true"); return; }
    if (row && !row.hidden && !e.target.closest("#more")) row.hidden = true;
  });
}
