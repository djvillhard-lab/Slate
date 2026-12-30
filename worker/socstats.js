// The match stats a Slate rating is worked out from, for one team's players in one Premier League match (DJ, Dec 30: "Box office for premier
// league should be based on rating no?"). Ranking by rating needs everyone who played, about 200 ESPN requests of 32 KB on a full day, so
// they're read here once for everybody and trimmed. The rating itself is worked out on the phone (092-soc-rating.js), like the lineup's.
// GET /api/socstats?ev=401878730&tid=337&p=241093,... -> { fin, st: { "241093": { minutes: 90, ... } }, pos: { "241093": "D" } }
// Free public ESPN data. At most 1 + 1 + 18 = 20 requests a run (docs/STANDARDS.md: under 35).
const CORE = "https://sports.core.api.espn.com/v2/sports/soccer/leagues/eng.1/", MAX = 18;
const POS_KEEP = 86400, FIN_KEEP = 6 * 3600, LIVE_KEEP = 60;
// every stat socRateCounts() reads: keep the two in step
const KEEP = new Set(("minutes totalGoals penaltyKickGoals goalAssists shotAssists bigChanceCreated shotsOnTarget bigChanceMissed wonContest touchesInOppBox accuratePasses inaccuratePasses " +
  "successfulFinalThirdPasses accurateLongBalls accurateCrosses effectiveTackles interceptions totalClearance outfielderBlock blockedShots ballRecovery aerialsWon duelsLost foulsSuffered foulsCommitted turnover offsides " +
  "redCards secondYellow yellowCards ownGoals penaltyKickConceded penaltyKicksMissed goalsConceded saves goalsPrevented penaltyKicksSaved goodHighClaim accurateKeeperSweeper touches").split(" "));
let why = "";   // what ESPN said last when it said no, for the error answer
const get = (u) => fetch(u, { headers: { "user-agent": "Slate" } }).then((r) => { if (!r.ok) why = String(r.status); return r.ok ? r.json() : null; }).catch((e) => { why = String(e).slice(0, 80); return null; });

export function trim(d) {
  const st = {}; (((d || {}).splits || {}).categories || []).forEach((c) => (c.stats || []).forEach((x) => { if (KEEP.has(x.name) && x.value) st[x.name] = x.value; }));
  return st;
}
export async function positions(tid) {
  const d = await get("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/teams/" + tid + "/roster"), out = {};
  ((d || {}).athletes || []).forEach((a) => { out[a.id] = (a.position || {}).abbreviation || ""; });
  return out;
}
export async function statsFor(ev, tid, ids, pos) {
  const base = CORE + "events/" + ev + "/competitions/" + ev;
  const [s, all, ...ps] = await Promise.all([get(base + "/status"), pos, ...ids.map((id) => get(base + "/competitors/" + tid + "/roster/" + id + "/statistics/0"))]);
  const out = { fin: ((s || {}).type || {}).state === "post", st: {}, pos: {} };
  ids.forEach((id, i) => { if (ps[i]) out.st[id] = trim(ps[i]); if (all[id]) out.pos[id] = all[id]; });
  return out;
}

export async function socStatsRoute(req, url, ctx, { json }) {
  const q = (k) => String(url.searchParams.get(k) || ""), ev = q("ev"), tid = q("tid"), ids = [...new Set(q("p").split(","))].sort();
  if (!/^\d{5,10}$/.test(ev) || !/^\d{1,7}$/.test(tid) || ids.length > MAX || !ids.every((x) => /^\d{1,8}$/.test(x))) return json({ error: "ev, tid and p needed" }, 400);
  const cache = caches.default, key = new Request("https://slate.cache/socstats/v1/" + ev + "/" + tid + "/" + ids.join("-")), kept = await cache.match(key);
  if (kept) return kept;
  const pkey = new Request("https://slate.cache/socpos/v1/" + tid), pk = await cache.match(pkey);
  const pos = pk ? pk.json() : positions(tid).then((m) => {
    if (Object.keys(m).length) ctx.waitUntil(cache.put(pkey, new Response(JSON.stringify(m), { headers: { "content-type": "application/json", "cache-control": "max-age=" + POS_KEEP } })));
    return m;
  });
  const out = await statsFor(ev, tid, ids, pos), n = Object.keys(out.st).length;
  if (!n) return json({ error: "ESPN didn't answer", why }, 502);
  const res = new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + (out.fin && n === ids.length ? FIN_KEEP : LIVE_KEEP) } });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
