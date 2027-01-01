// Prints what the worker's /api/leaders would answer for one league, so scripts/shots.py can show a worker change
// before it's deployed:  node scripts/leaders_local.mjs nba   (Explore)   or   nba players | nba teams   (the Stats page)
// nba all = Compare players' file, made by scripts/cmpstats.py (kept in /tmp for an hour)
if (process.argv[3] === "all") {
  const { execFileSync } = await import("node:child_process"), fs = await import("node:fs"), f = "/tmp/slate-compare-" + process.argv[2].replace(/\W/g, "") + ".json";
  if (!fs.existsSync(f) || Date.now() - fs.statSync(f).mtimeMs > 3600000) fs.writeFileSync(f, execFileSync("python3", [new URL("cmpstats.py", import.meta.url).pathname, process.argv[2]], { maxBuffer: 5e7 }));
  await new Promise((ok) => process.stdout.write('{"data":' + fs.readFileSync(f, "utf8") + "}", ok)); process.exit();
}
globalThis.caches = { default: { match: async () => null, put: async () => {} } };
const { leadersRoute } = await import("../worker/leaders.js");
const json = (o, status = 200) => new Response(JSON.stringify(o), { status });
const r = await leadersRoute(null, new URL("https://local/api/leaders?lg=" + (process.argv[2] || "nba") + (process.argv[3] ? "&p=" + process.argv[3] : "")), { waitUntil() {} }, { json });
process.stdout.write(await r.text());
