// Basketball Live feed check (src/app/144-hoops-words.js, 157-feed-runs.js): reads saved ESPN game summaries, writes each play's sentence and compares
// it with ESPN's text without knowing the rules. node scripts/hoops_check.js <folder or files> [--samples] [--runs]
// (save them from site.web.api.espn.com/apis/site/v2/sports/basketball/<league>/summary?event=<id>)
const fs = require("fs"), path = require("path"), src = f => fs.readFileSync(path.join(__dirname, "../src/app", f), "utf8");
const cut = (f, a, b) => { const s = src(f), i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error(f + ": " + a); return s.slice(i, j); };
const code = cut("180-worth-a-look.js", "function ordN(", "\n") + "\n" + cut("145-live-feed.js", "function fdShort(", "\n") + "\n" + cut("145-live-feed.js", "function fdPoss(", "\n") + "\n" + cut("146-live-feed-hoops.js", "function hpSecs(", "  // tags (right side") + src("144-hoops-words.js") + (fs.existsSync(path.join(__dirname, "../src/app/157-feed-runs.js")) ? cut("157-feed-runs.js", "function hrFind(", "  // the panel") : "") + "\nreturn { hwFold, hwFix, hwShot, hwXY, hpRead, hpIndex, hpFT, hpPid, hpOrder, hrFind: typeof hrFind === 'function' ? hrFind : null };";
const H = new Function(code)(), args = process.argv.slice(2), show = args.includes("--samples"), runs = args.includes("--runs");
const files = [].concat(...args.filter(a => !a.startsWith("--")).map(a => fs.statSync(a).isDirectory() ? fs.readdirSync(a).map(f => path.join(a, f)) : [a]));
let n = 0, games = 0, bad = [], own = {}, kinds = {}, folded = 0, left = 0;
files.forEach(f => {
  let s; try { s = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return; } if (!(s.plays || []).length) return; games++;
  const raw = H.hpOrder(s.plays), all = H.hwFold(raw), ix = H.hpIndex(s), trips = {}; folded += raw.length - all.length; left += all.filter(p => /^(Steal|Block Shot)$/.test(p.type.text)).length;
  const key = p => p.period.number + "|" + p.clock.displayValue + "|" + (((p.participants || [])[0] || {}).athlete || {}).id;
  all.forEach(p => { if (H.hpFT(p)) (trips[key(p)] = trips[key(p)] || []).push(p); });
  all.forEach(p => {
    const T = H.hpFT(p) ? trips[key(p)] : null; if (T && T[T.length - 1] !== p) return;
    const rd = H.hwFix(H.hpRead(p, ix), p, ix, T, all), tx = String(p.text).replace(/\s+/g, " "), a = (p.type.text + " " + tx).replace(/\s+/g, " "), say = rd.say || "", no = w => bad.push(w + " | " + say + " | " + rd.title + " | " + a + " | " + path.basename(f));
    if (!(p.shootingPlay || rd.kind === "turn")) return; n++;
    const miss = p.shootingPlay && !p.scoringPlay && !T;
    if (!say && !miss) { const k = p.type.text.replace(/\s+/g, " "); own[k] = (own[k] || 0) + 1; return; }
    (kinds[p.type.text.replace(/\s+/g, " ")] = kinds[p.type.text.replace(/\s+/g, " ")] || []).push((say || rd.title) + "   <<  " + tx);
    const nm = (/^(.+?) (?:makes|misses) /.exec(tx) || [])[1], by = (/\(([^()]+) (?:assists?|steals?)\)/.exec(tx) || [])[1];
    if (say && nm && !say.startsWith(nm + " ")) no("name"); if (say && by && !say.includes(by)) no("other player"); if (say && !by && / set up by /.test(say)) no("made-up assist");
    const W = say || rd.title, three = p.pointsAttempted === 3 || p.scoreValue === 3;
    if (p.shootingPlay && !T && rd.k !== "blk") { if (three !== /\bthree\b|heave/.test(W)) no("points"); [[/dunk/i, /dunk/], [/lay ?up|finger roll/i, /layup|finger roll|tip|dunk/], [/step ?back/i, /step-back/], [/pull ?up/i, /pull-up/], [/fade ?away/i, /fadeaway/], [/hook/i, /hook/], [/alley ?oop/i, /alley-oop/], [/driving/i, /driving/], [/reverse/i, /reverse/]].forEach(r => { if (r[0].test(a) !== r[1].test(W) && !(r[0].test(a) === false && /tip|heave|dunk/.test(W)) && !/heave/i.test(a)) no("kind " + r[0]); }); }
    if (T) { const m = T.filter(x => x.scoringPlay).length; if (/makes (both|all)/.test(say) && m !== T.length || /misses (both|all)/.test(say) && m || /first, misses|first, makes/.test(say) && m !== 1) no("free throws"); }
    const c = H.hwXY(p), d = (/(\d+)-foot/.exec(tx) || [])[1]; if (c && d && Math.abs(c.d - d) > 3) no("spot");
  });
  if (runs && H.hrFind) { const comp = s.header.competitions[0], side = {}; comp.competitors.forEach(k => side[String(k.team.id)] = k.homeAway); const R = H.hrFind(all, side, s.header.league.slug === "mens-college-basketball" ? "ncaam" : "nba"); console.log(path.basename(f), comp.competitors.map(k => k.team.abbreviation + " " + k.score).join(" "), "| lead changes", R.lc, "ties", R.ties, "|", R.runs.map(r => r.w + " " + r.f + "-" + r.ag + " Q" + r.a.q + " " + r.a.c + "→Q" + r.b.q + " " + r.b.c).join("; ")); }
});
if (show) Object.keys(kinds).sort((a, b) => kinds[b].length - kinds[a].length).forEach(k => { console.log("== " + k + " " + kinds[k].length); const step = Math.max(1, Math.floor(kinds[k].length / 3)); [0, 1, 2].forEach(i => kinds[k][i * step] && console.log("   " + kinds[k][i * step])); });
console.log(games + " games, " + n + " shots, trips and turnovers; " + bad.length + " mismatches; ESPN's own line kept: " + JSON.stringify(own) + "; steals and blocks folded " + folded + ", left alone " + left);
bad.slice(0, 15).forEach(b => console.log("  " + b)); if (bad.length) process.exitCode = 1;
