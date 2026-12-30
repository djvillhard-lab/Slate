// What /api/socstats would answer, from this copy of the worker: node scripts/socstats_local.mjs <event> <team> <id,id,...>  (shots.py uses it)
import { positions, statsFor } from "../worker/socstats.js";
const [ev, tid, p] = process.argv.slice(2);
console.log(JSON.stringify(await statsFor(ev, tid, p.split(","), positions(tid))));
