// Who is on the power play right now (DJ, Dec 29, 2026: picked "a power play tag" for the hockey Live feed). ESPN has no field for it; the
// NHL's own feed does, but it has no CORS, so the phone asks here. Public sports data only: no key, no cost, nothing saved.
//   GET /api/ice?d=YYYY-MM-DD&a=TB&h=TOR   ->  { sk: "1451" } (away goalie, away skaters, home skaters, home goalie), or { sk: "" }
// One read covers every game that day and is kept 5 seconds at the edge, so all phones share it.
import { NHL_AB } from "./clips.js";

export function iceGames(j) {  // the NHL's score page -> { "TBL-TOR": "1451", ... }, live games only
  const out = {};
  for (const g of (j && j.games) || []) {
    if (!/^(LIVE|CRIT)$/.test(String(g.gameState || "")) || ((g.clock || {}).inIntermission)) continue;
    const s = String((g.situation || {}).situationCode || "");
    out[(g.awayTeam || {}).abbrev + "-" + (g.homeTeam || {}).abbrev] = /^[01][3-6][3-6][01]$/.test(s) ? s : "";
  }
  return out;
}

export async function iceRoute(url, ctx, { json }) {
  const q = (k) => url.searchParams.get(k) || "", d = q("d"), a = q("a").toUpperCase(), h = q("h").toUpperCase();
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || !/^[A-Z]{2,5}$/.test(a) || !/^[A-Z]{2,5}$/.test(h)) return json({ error: "bad game" }, 400);
  const k = new Request("https://slate.cache/ice/" + d);
  let all = await caches.default.match(k).then((r) => (r ? r.json() : null), () => null);
  if (!all) {
    const r = await fetch("https://api-web.nhle.com/v1/score/" + d, { headers: { "user-agent": "Slate" } }).catch(() => null);
    const j = r && r.ok ? await r.json().catch(() => null) : null; if (!j) return json({ error: "nhl" }, 502);
    all = iceGames(j);
    ctx.waitUntil(caches.default.put(k, new Response(JSON.stringify(all), { headers: { "cache-control": "public, max-age=5" } })).catch(() => {}));
  }
  return json({ sk: all[(NHL_AB[a] || a) + "-" + (NHL_AB[h] || h)] || "" });
}
