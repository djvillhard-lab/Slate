// /api/ice from this copy of the worker (worker/ice.js), for shots.py: node scripts/ice_local.mjs "d=2026-12-29&a=DET&h=NYR"
import { iceRoute } from "../worker/ice.js";
globalThis.caches = { default: { match: async () => null, put: async () => {} } };
const r = await iceRoute(new URL("https://x/api/ice?" + process.argv[2]), { waitUntil() {} }, { json: (o) => o });
console.log(JSON.stringify(r));
