// What /api/moved would answer, from this copy of the worker: node scripts/moved_local.mjs nfl 13 [16 ...]  (shots.py uses it with one team)
import { movedFor } from "../worker/moved.js";
const [lg, ...teams] = process.argv.slice(2);
const out = await Promise.all(teams.map((t) => movedFor(lg, t)));
if (teams.length === 1) console.log(JSON.stringify(out[0] ? { moved: out[0] } : { error: "ESPN" }));
else teams.forEach((t, i) => console.log(t, JSON.stringify(out[i])));
