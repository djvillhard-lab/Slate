// Reads every touchdown, gain of 20+ and NFL interception in saved ESPN game summaries the way See the play does (src/app/156-see-the-play.js) and prints what it made of each.
// node scripts/seeplay_check.js <summary.json> ...   (save them from site.api.espn.com/apis/site/v2/sports/football/<league>/summary?event=<id>)
const fs = require("fs"), path = require("path"), src = f => fs.readFileSync(path.join(__dirname, "../src/app", f), "utf8");
const S = src("156-see-the-play.js"), F = src("145-live-feed.js"), stpRead = new Function(F.slice(F.indexOf("  function fdRev("), F.indexOf("\n  function fdPre(")) + "\n" + S.slice(S.indexOf("  function stpPick"), S.indexOf("  function stpSpot")) + "\nreturn stpRead;")();
let n = 0, drawn = 0;
process.argv.slice(2).forEach(f => { const d = (JSON.parse(fs.readFileSync(f, "utf8")).drives || {}), seen = {}; (d.previous || []).concat(d.current ? [d.current] : []).forEach(x => (x.plays || []).forEach(p => { if (seen[p.id] || !(/^(Passing|Rushing) Touchdown/.test((p.type || {}).text || "") || /^(Rush|Pass Reception)$/.test((p.type || {}).text || "") && p.statYardage >= 20 || /INTERCEPTED/.test(p.text))) return; seen[p.id] = 1; n++;
  const o = stpRead(p); if (o) drawn++; console.log(o ? "draw" : "skip", o ? [o.int ? "picked by " + o.int : o.kind, o.y + "-" + o.e, o.depth || "", o.dir, o.gap || "", o.cy == null ? "" : "caught@" + o.cy, o.shot ? "shotgun" : "", "gain " + o.gain].join(" ") : "(" + (p.start || {}).yardsToEndzone + ")", "|", String(p.text).slice(0, 170)); })); });
console.log(drawn + " of " + n + " drawn");
