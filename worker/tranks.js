// League ranks for the Team stats card on team pages (Web 3.287.0, DJ Dec 20: "Include league ranking for these stats shown").
// ESPN's own team-stat ranks are wrong (every NBA team came back "1st" in 3-point %), so this ranks ESPN's own values across
// the league: one ESPN file with every team's season numbers (US leagues; ~15-50 KB) or, for soccer, each club's season
// numbers from ESPN's core API (one request per club, 18-30, under the 35-request limit). The whole league's table is kept
// 6 hours in this location's cache; a phone gets only its team's ranks ("3rd of 30"). Public sports data, no key.
// College basketball is left out: ESPN's list stops at 400 of its 699 schools, so a rank would be wrong.
const PATH = {
  nba: "basketball/nba", wnba: "basketball/wnba", nfl: "football/nfl", ncaaf: "football/college-football", nhl: "hockey/nhl", mlb: "baseball/mlb",
  epl: "soccer/eng.1", mls: "soccer/usa.1", laliga: "soccer/esp.1", seriea: "soccer/ita.1", bundesliga: "soccer/ger.1", ligue1: "soccer/fra.1",
};
// fewer is better (1st = fewest): by stat name, or "category.name" where the same name means opposite things
const LOW = new Set(["avgturnovers", "turnovers", "goalsagainst", "avggoalsagainst", "goalsconceded", "avggoalsconceded", "avgexpectedgoalsconceded",
  "era", "whip", "opponentavg", "errors", "penaltyminutes", "fouls", "avgfouls", "foulscommitted", "totalgiveaways", "fumbleslost", "yellowcards", "redcards"]);
const LOW_Q = new Set(["passing.interceptions", "passing.sacks", "batting.strikeouts", "pitching.hits", "pitching.homeruns", "pitching.walks", "pitching.runs", "pitching.earnedruns"]);
const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
let why = "";   // the first thing that went wrong, sent back with the error
const get = (u) => fetch(u, { cf: { cacheTtl: 3600 } }).then((r) => { if (!r.ok && !why) why = r.status + " " + u.replace(/^https:\/\/([^/]+).*$/, "$1"); return r.ok ? r.json() : null; }).catch((e) => { if (!why) why = String(e && e.message || e).slice(0, 80); return null; });

// every team's numbers → { teamId: { "category.name": value, "name": value (first category), ... } }
async function usLeague(path) {
  const d = await get(`https://site.api.espn.com/apis/common/v3/sports/${path}/statistics/byteam?limit=500`);
  if (!d || !Array.isArray(d.teams)) return null;
  const names = {}; (d.categories || []).forEach((c) => { if (!names[c.name]) names[c.name] = c.names || []; });
  const out = {};
  d.teams.forEach((t) => {
    const id = String((t.team || {}).id || ""); if (!id) return; const m = {};
    (t.categories || []).forEach((c) => {
      const ns = names[c.name] || [], opp = String(c.splitId) === "900", cat = String(c.name || "").toLowerCase();
      (c.values || []).forEach((v, i) => {
        if (typeof v !== "number" || !ns[i]) return; const n = ns[i].toLowerCase(), q = (opp ? "opp:" : "") + cat + "." + n;
        if (!(q in m)) m[q] = v; if (!opp && !(n in m)) m[n] = v;
      });
    });
    if (m["opp:passing.sacks"] != null) m["defensive.sacks"] = m["opp:passing.sacks"];   // sacks by the defense = sacks the other team took
    out[id] = m;
  });
  return out;
}
async function soccerLeague(path) {
  const slug = path.split("/")[1], st = await get(`https://site.api.espn.com/apis/v2/sports/${path}/standings`);
  if (!st) return null;
  const ids = [], walk = (n) => { (n.children || []).forEach(walk); ((n.standings || {}).entries || []).forEach((e) => { const id = String((e.team || {}).id || ""); if (id && ids.indexOf(id) === -1) ids.push(id); }); };
  walk(st);
  const s0 = ((st.children || [])[0] || {}).standings || {}, year = s0.season, type = s0.seasonType || 1;
  if (!year || !ids.length || ids.length > 32) { why = why || "standings: " + ids.length + " clubs, season " + year; return null; }
  const all = await Promise.all(ids.map((id) => get(`https://sports.core.api.espn.com/v2/sports/soccer/leagues/${slug}/seasons/${year}/types/${type}/teams/${id}/statistics`)));
  const out = {};
  all.forEach((d, i) => {
    if (!d) return; const m = {};
    (((d.splits || {}).categories) || []).forEach((c) => { const cat = String(c.name || "").toLowerCase(); (c.stats || []).forEach((x) => { if (typeof x.value !== "number") return; const n = String(x.name || "").toLowerCase(); if (!((cat + "." + n) in m)) m[cat + "." + n] = x.value; if (!(n in m)) m[n] = x.value; }); });
    out[ids[i]] = m;
  });
  return Object.keys(out).length ? out : null;
}
// one team's ranks: { key: "3rd of 30" } (ties: "T-3rd of 30")
function ranksFor(table, id) {
  const me = table[id]; if (!me) return null;
  const teams = Object.values(table), r = {};
  Object.keys(me).forEach((k) => {
    if (k.startsWith("opp:")) return;
    const n = k.split(".").pop(), low = LOW_Q.has(k) || LOW.has(n), v = Math.round(me[k] * 1e4);   // a bare name with two meanings (sacks, interceptions) is asked for by category
    const vals = teams.map((m) => m[k]).filter((x) => typeof x === "number").map((x) => Math.round(x * 1e4));
    if (vals.length < 4) return;
    const better = vals.filter((x) => (low ? x < v : x > v)).length, tied = vals.filter((x) => x === v).length > 1;
    r[k] = (tied ? "T-" : "") + ord(better + 1) + " of " + vals.length;
  });
  return r;
}
export async function tranksRoute(req, url, ctx, { json }) {
  const lg = url.searchParams.get("lg") || "", team = url.searchParams.get("team") || "", path = PATH[lg];
  if (!path || !/^\d{1,7}$/.test(team)) return json({ error: "lg and team needed" }, 400);
  const key = new Request("https://slate.cache/tranks/v1/" + lg);
  let table = null; why = "";
  try { const hit = await caches.default.match(key); if (hit) table = await hit.json(); } catch (e) {}
  if (!table) {
    table = path.startsWith("soccer/") ? await soccerLeague(path) : await usLeague(path);
    if (!table) return json({ error: "Couldn't reach ESPN", why }, 502);
    try { ctx.waitUntil(caches.default.put(key, new Response(JSON.stringify(table), { headers: { "content-type": "application/json", "cache-control": "public, max-age=21600" } }))); } catch (e) {}
  }
  return new Response(JSON.stringify({ r: ranksFor(table, team) || {} }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
}
