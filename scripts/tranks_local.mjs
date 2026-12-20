// Prints what the worker's /api/tranks would answer, so scripts/shots.py can show a worker change before it's deployed:
//   node scripts/tranks_local.mjs nba 11
globalThis.caches = { default: { match: async () => null, put: async () => {} } };
const { tranksRoute } = await import("../worker/tranks.js");
const json = (o, status = 200) => new Response(JSON.stringify(o), { status });
const r = await tranksRoute(null, new URL("https://local/api/tranks?lg=" + (process.argv[2] || "nba") + "&team=" + (process.argv[3] || "1")), { waitUntil() {} }, { json });
process.stdout.write(await r.text());
