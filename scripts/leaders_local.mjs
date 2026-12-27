// Prints what the worker's /api/leaders would answer for one league, so scripts/shots.py can show a worker change
// before it's deployed:  node scripts/leaders_local.mjs nba   (Explore)   or   nba players | nba teams   (the Stats page)
globalThis.caches = { default: { match: async () => null, put: async () => {} } };
const { leadersRoute } = await import("../worker/leaders.js");
const json = (o, status = 200) => new Response(JSON.stringify(o), { status });
const r = await leadersRoute(null, new URL("https://local/api/leaders?lg=" + (process.argv[2] || "nba") + (process.argv[3] ? "&p=" + process.argv[3] : "")), { waitUntil() {} }, { json });
process.stdout.write(await r.text());
