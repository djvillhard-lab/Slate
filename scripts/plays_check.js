// Compares Slate's football play sentences with ESPN's own text (DJ, Jan 1, 2027: "accurate and include all info received from espn play").
// node scripts/plays_check.js <folder of ESPN game summaries (.json)> [--show]   Every name, number of yards, yard line and result in ESPN's text must be in
// the sentence, and every name and number in the sentence must be in ESPN's text. It knows nothing of how the sentences are made, so it catches a rule that drops something.
const fs = require("fs"), path = require("path"), A = path.join(__dirname, "../src/app/");
const feed = fs.readFileSync(A + "145-live-feed.js", "utf8"), words = fs.readFileSync(A + "144-play-words.js", "utf8");
const pick = n => { const i = feed.indexOf("  function " + n + "("), r = /\n  (function |\/\/|var )/g; r.lastIndex = i + 5; return feed.slice(i, r.exec(feed).index); };
const [W, M, T] = new Function(feed.match(/ {2}var FD_NFL_AB = .*/)[0] + "\n" + ["fdAb", "fdSpotMap", "fdPatEspn"].map(pick).join("\n") + "\n" + words + "\nreturn [fdWords, fdSpotMap, fdTidy];")();
const dir = process.argv[2], show = process.argv.includes("--show"), R = {}, bad = {}, tidy = [], good = {};
const last = s => s.replace(/^(?:[A-Z][A-Za-z]{0,2}\. ?)+/, "").replace(/,? (?:[JS]r\.?|I{2,3}|I?V)$/, "");
for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".json"))) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f))), ps = [], seen = {};
  (((j.drives || {}).previous) || []).forEach(d => (d.plays || []).forEach(p => { if (!seen[p.id]) { seen[p.id] = 1; ps.push(p); } }));
  const map = M(ps);
  for (const p of ps) {
    const raw = (p.text || "").replace(/\s+/g, " "), cfb = /#\d+ ?[A-Z]|PENALTY (?!on )|Kneel down by|NO PLAY/.test(raw); if (!cfb && !/[A-Z][a-z]{0,2}\.[A-Z]/.test(raw)) continue;
    const lg = cfb ? "college" : "nfl", s = W(p, map), r = R[lg] = R[lg] || { plays: 0, sentence: 0, ok: 0 }; r.plays++;
    if (!s) { tidy.push(raw.slice(0, 330)); continue; } r.sentence++;
    const t = raw.replace(/\(\d\d?:\d\d\)/g, " ").replace(/clock \d*:\d\d/g, " ").replace(/Timeout #\d/g, " ").replace(/\((?:Aborted)\)/g, " "), miss = [], has = x => s.toLowerCase().includes(String(x).toLowerCase());
    const nm = cfb ? [...t.matchAll(/#\d+ ?((?:[A-Z][A-Za-z]{0,2}\. ?)*[A-Z][A-Za-z'’-]+)/g)] : [...t.matchAll(/(?<![A-Za-z])((?:[A-Z][a-z]{0,2}\.)(?:St\. )?[A-Z][A-Za-z'’-]+)/g)];
    nm.forEach(x => { const l = last(x[1]); if (!has(l)) miss.push("name " + l); });
    const num = x => String(Math.abs(Number(x))), nums = s.match(/\d+/g) || [];
    [...t.matchAll(/(-?\d+) yards?\b/g)].forEach(x => { if (Number(x[1]) && !nums.includes(num(x[1]))) miss.push("yards " + x[1]); });
    (cfb ? [...t.replace(/#\d+/g, "").matchAll(/(?:to the|at|from|to) ([A-Za-z&'-]+) ?(\d\d?)\b/g)].map(x => x[2]) : [...t.matchAll(/(?:to|at|from) (?:[A-Z]{2,4} )?(-?\d\d?)\b/g)].map(x => x[1])).forEach(x => { x = Number(x); if (x === 50 ? !has("midfield") : x <= 0 ? !/end zone|goal line|touchdown/i.test(s) : !nums.includes(num(x))) miss.push("spot " + x); });
    const TD = /TOUCHDOWN/.test(t); [["touchdown", TD], ["shotgun", /shotgun/i.test(t)], ["no huddle", /no huddle/i.test(t)], ["touchback", /touchback/i.test(t)], ["fair catch", /fair catch by/i.test(t)], ["no play", /no play/i.test(t)], ["fumbl", /fumbl/i.test(t)], ["penalt", /penalty/i.test(t)], ["declined", /declined/.test(t)], ["out of bounds", /out of bounds| ob at/.test(t)], ["first down|chains|downs", /1ST DOWN/.test(t) && !TD], ["turnover on downs", /TURNOVER ON/.test(t)], ["replay|review", /review|challenged/i.test(t)], ["pushed", /pushed (ob|out)/.test(t)], ["hurt", /injured/.test(t)], ["short", / short (left|right|middle|to)/.test(t)], ["deep", / deep /.test(t)], ["left", / (left|LEFT) /.test(t)], ["right", / right /.test(t)], ["middle", / middle /.test(t)]].forEach(([w, on]) => { if (on && !new RegExp(w, "i").test(s)) miss.push("word " + w); });
    // and nothing made up
    const src = new Set((t.match(/\d+/g) || []).map(num)); nums.forEach(x => { if (!src.has(num(x))) miss.push("extra " + x); }); if (!TD && /touchdown/i.test(s)) miss.push("extra touchdown");
    if (/undefined|NaN|null/.test(s)) miss.push("broken");
    if (miss.length) miss.forEach(k => { const b = k.split(" ")[0] + (/^(word|extra t|broken)/.test(k) ? k.slice(4) : ""); (bad[b] = bad[b] || []).push([k, raw.slice(0, 300), s]); }); else r.ok++;
    (good[p.type.text] = good[p.type.text] || []).push([raw, s]);
  }
}
console.log(JSON.stringify(R)); for (const k in bad) { console.log("MISMATCH", k, bad[k].length); bad[k].slice(0, show ? 4 : 1).forEach(x => console.log("   ", x.join("\n      "))); }
console.log("ESPN's own text shown:", tidy.length); if (show) tidy.filter((_, i) => i % Math.ceil(tidy.length / 24) === 0).forEach(x => console.log("    " + x + "\n      = " + T(x)));
if (process.argv.includes("--samples")) for (const k in good) good[k].filter((_, i) => i % Math.ceil(good[k].length / 3) === 0).forEach(x => console.log("\n" + x[0] + "\n  > " + x[1]));
process.exit(Object.keys(bad).length ? 1 : 0);
