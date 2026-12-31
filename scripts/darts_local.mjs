// /api/darts for shots.py and a check of worker/darts.js: node scripts/darts_local.mjs pre|live|over
// live = the second quarter-final started 40 minutes ago; over = the quarter-finals are done (made-up scores)
import { dartsList } from "../worker/darts.js";
const mode = process.argv[2] || "pre", ds = (x) => x.replace(/(\d)-(\d)/g, "{{dart score|$1|$2}}");
// the page's own layout (Dec 31, 2026)
const row = (a, x, s, b, y, sets) => ds(`\n|-\n| '''121''' || rowspan="2" | QF || {{PDCFlag|${a}|avg=${x}}} || ${s} || {{PDCFlag|${b}|avg=${y}|b=1}} || ${sets} || colspan=2{{n/a}}`);
const q1 = row("Ryan Joyce", "92.10", "5-3", "Alan Soutar", "90.44", "3-1 || 0-3 || 3-2 || 3-0 || 2-3 || 1-3 || 3-1 || 3-2");
const text = mode === "pre" ? "" : mode === "live" ? q1 : q1 + row("Gary Anderson", "99.02", "5-1", "Ross Smith", "95.00", "3-1 || 3-0 || 3-2 || 0-3 || 3-2 || 3-1")
  + row("Luke Humphries", "98.70", "5-2", "Andrew Gilding", "91.33", "") + row("Luke Littler", "104.21", "5-4", "Rob Cross", "99.87", "");
const ms = dartsList(text);
if (mode === "live") { const d = Date.now() - 40 * 60000 - Date.parse("2027-01-01T14:30:00Z"); ms.forEach((m) => { m.t = new Date(Date.parse(m.t) + d).toISOString(); }); }
process.stdout.write(JSON.stringify({ ms, live: mode !== "pre" }));
