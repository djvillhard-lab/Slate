// /api/darts for shots.py and a check of worker/darts.js: node scripts/darts_local.mjs pre|live|over
// live = the second quarter-final started 40 minutes ago; over = the quarter-finals are done (made-up scores)
import { readFileSync } from "node:fs";
import { RECAP } from "../worker/darts-recap.js";
import { addFacts, dartsList, fieldList, oddsOf, rankList } from "../worker/darts.js";
if (process.argv[2] === "recap") { process.stdout.write(JSON.stringify(RECAP)); process.exit(0); }   // the Explore page's words (4.47.0)
if (process.argv[2] === "odds") { // the real answer for Humphries vs Gilding, Jan 1 (two of its 13 books), whichever match is asked for
  const p = ["Luke Humphries", "Andrew Gilding"], o = (b, x, y) => ({ bookmaker: b, odds_player1: x, odds_player2: y, updated_at: "2027-01-01T01:51:19.807102Z" });
  process.stdout.write(JSON.stringify(Object.assign({ n: p }, oddsOf({ player1_name: p[0], player2_name: p[1], bookmakers: [o("10bet", 1.062, 9), o("Betway", 1.071, 9)] }, p)))); process.exit(0);
}
if (process.argv[2] === "rank") { // the page's layout: rank, change, player with a flag, earnings (made-up order below the top 4)
  const N = [["Luke Littler", "England", "2,947,500", "Steady", ""], ["Gian van Veen", "Netherlands", "1,131,250", "Steady", ""], ["Gerwyn Price", "Wales", "1,034,500", "Steady", ""], ["Luke Humphries", "England", "969,500", "Steady", ""], ["Michael van Gerwen", "Netherlands", "684,500", "Increase", "2"], ["Ross Smith", "England", "682,000", "Decrease", "1"], ["Gary Anderson", "Scotland", "500,000", "Increase", "1"], ["Raymond van Barneveld", "Netherlands", "400,000", "Decrease", "12"], ["Krzysztof Ratajski", "Poland", "300,000", "Steady", ""], ["Josh Rock", "Northern Ireland", "200,000", "Steady", ""]];
  process.stdout.write(JSON.stringify(rankList("<p>as of 29 November 2026</p><table><tr><th>Rank</th><th>Change</th><th>Player</th><th>Earnings</th></tr>" + N.map((r, i) => `<tr><td>${i + 1}</td><td><img alt="${r[3]}"/>${r[4]}</td><td><img alt="${r[1]}"/> <a title="${r[0]}">${r[0]}</a></td><td>&#163;${r[2]}</td></tr>`).join("") + "</table>")));
  process.exit(0);
}
const mode = process.argv[2] || "pre", ds = (x) => x.replace(/(\d)-(\d)/g, "{{dart score|$1|$2}}");
// the page's own layout (Dec 31, 2026)
const row = (a, x, s, b, y, sets) => ds(`\n|-\n| '''121''' || rowspan="2" | QF || {{PDCFlag|${a}|avg=${x}}} || ${s} || {{PDCFlag|${b}|avg=${y}|b=1}} || ${sets} || colspan=2{{n/a}}`);
const q1 = row("Ryan Joyce", "92.10", "5-3", "Alan Soutar", "90.44", "3-1 || 0-3 || 3-2 || 3-0 || 2-3 || 1-3 || 3-1 || 3-2");
// every match so far, from the live site's /api/darts?v=all on stdin (shots.py sends it), written back the way the page has it: the one-liners are made from it
const RK = {}; let past = ""; try { const all = JSON.parse(readFileSync(0, "utf8")).ms || []; all.forEach((m) => m.p.forEach((n, i) => { if (m.r) RK[n] = m.r[i]; })); past = all.filter((m) => m.no <= 120).map((m) => `\n|-\n| '''${m.no}''' || || {{PDCFlag|${m.p[0]}|avg=${(m.avg || [0, 0])[0]}}} || {{dart score|${m.sc[0]}|${m.sc[1]}}} || {{PDCFlag|${m.p[1]}|avg=${(m.avg || [0, 0])[1]}|b=1}} || `).join(""); } catch (e) { /* no stdin: no facts */ }
const text = past + (mode === "pre" ? "" : mode === "live" ? q1 : q1 + row("Gary Anderson", "99.02", "5-1", "Ross Smith", "95.00", "3-1 || 3-0 || 3-2 || 0-3 || 3-2 || 3-1")
  + row("Luke Humphries", "98.70", "5-2", "Andrew Gilding", "91.33", "") + row("Luke Littler", "104.21", "5-4", "Rob Cross", "99.87", ""));
const N128 = ["Ricky Evans", "Jeffrey de Zwaan", "Greg Ritchie", "Rusty-Jake Rodriguez", "Cristo Reyes", "Sebastian Białecki", "Kaya Baysal", "Kam Weng Cheng", "Cor Dekker", "Beau Greaves", "Raymond van Barneveld", "Luke Littler"];
const ms = addFacts(dartsList(text, mode === "live" ? { "gary anderson|ross smith": { st: "live", s: { "gary anderson": 2, "ross smith": 1 }, l: { "gary anderson": 1, "ross smith": 2 } } } : null), text);
if (mode === "live") { ms.forEach((m) => { if (m.sc && !m.over) m.at = new Date(Date.now() - 3 * 60000).toISOString(); delete m.lv; }); const d = Date.now() - 40 * 60000 - Date.parse("2027-01-01T14:30:00Z"); ms.forEach((m) => { m.t = new Date(Date.parse(m.t) + d).toISOString(); }); }
ms.forEach((m) => m.p.forEach((p) => { if (RK[p.n]) p.r = RK[p.n]; }));
process.stdout.write(JSON.stringify({ ms, live: mode !== "pre", scoresAt: mode === "live" ? new Date().toISOString() : "", field: fieldList(text + N128.map((n) => `{{PDCFlag|${n}|avg=90.00}}`).join("\n")) }));
