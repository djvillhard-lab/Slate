// League ranks for the Team stats card on team pages (Web 3.287.0, DJ Dec 20: "Include league ranking for these stats shown").
// ESPN's own team-stat ranks are wrong (every NBA team came back "1st" in 3-point %), so this ranks ESPN's own values across
// the league: one ESPN file with every team's season numbers (US leagues; ~15-50 KB) or, for soccer, the league table's
// goals for, against and difference, plus shots, xG and the rest that GitHub saves hourly (ESPN's core API refuses
// Cloudflare; scripts/soctranks.py). The league's table is kept 6 hours (soccer 1 hour) in this location's cache; a phone gets only its team's ranks ("3rd of 30"). Public sports data, no key.
// College basketball (3.312.1) is ranked among Division I only (365 men's teams, 357 women's), and only the tiles' stats are kept.
const PATH = {
  nba: "basketball/nba", wnba: "basketball/wnba", ncaam: "basketball/mens-college-basketball", ncaaw: "basketball/womens-college-basketball", nfl: "football/nfl", ncaaf: "football/college-football", nhl: "hockey/nhl", mlb: "baseball/mlb",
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
// info (the Stats page, worker/lgstats.js): also fills { teamId: { n: name, a: abbreviation, c: color } } and info.season
export async function usLeague(path, info) {
  // conference=50 = Division I only: without it ESPN's college basketball list is 700 schools and stops at 400
  const d = await get(`https://site.api.espn.com/apis/common/v3/sports/${path}/statistics/byteam?limit=500&seasontype=2${/college-basketball/.test(path) ? "&conference=50" : ""}`);
  if (!d || !Array.isArray(d.teams)) return null;
  if (info) info.season = d.requestedSeason || {};
  const names = {}; (d.categories || []).forEach((c) => { if (!names[c.name]) names[c.name] = c.names || []; });
  const out = {};
  d.teams.forEach((t) => {
    const id = String((t.team || {}).id || ""); if (!id) return; const m = {};
    if (info) info[id] = { n: String(t.team.displayName || ""), a: String(t.team.abbreviation || ""), s: String(t.team.shortDisplayName || "") };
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
export async function soccerLeague(path, lg, sb, info) {
  const st = await get(`https://site.api.espn.com/apis/v2/sports/${path}/standings`);
  if (!st) return null;
  if (info) info.season = { displayName: String((((st.children || [])[0] || {}).standings || {}).seasonDisplayName || "") };
  // ESPN's core API (each club's shots, xG, possession) refuses Cloudflare's servers (403), so soccer ranks only what the
  // league table has: goals for, against and difference
  const out = {}, walk2 = (n) => { (n.children || []).forEach(walk2); ((n.standings || {}).entries || []).forEach((e) => {
    const id = String((e.team || {}).id || ""), v = {}; (e.stats || []).forEach((x) => { if (typeof x.value === "number") v[x.name] = x.value; });
    if (id && info) info[id] = { n: String(e.team.displayName || ""), a: String(e.team.abbreviation || ""), s: String(e.team.shortDisplayName || "") };
    if (id && v.pointsFor != null) out[id] = { "offensive.totalgoals": v.pointsFor, "goalkeeping.goalsconceded": v.pointsAgainst, "general.goaldifference": v.pointDifferential };
  }); };
  walk2(st);
  // 3.288.0: shots, xG, possession and the rest, written hourly by GitHub (scripts/soctranks.py) into tranks/soccer.
  // The table's own goals for, against and difference win where both have them.
  if (sb && sb.key) {
    const r = await fetch(`${sb.url}/rest/v1/docs?select=x:data->leagues->${lg}&path=eq.tranks/soccer`, { headers: { apikey: sb.key, Authorization: "Bearer " + sb.key } }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    const more = r && r[0] && r[0].x;
    if (more && typeof more === "object") Object.keys(more).forEach((id) => { if (out[id]) out[id] = Object.assign({}, more[id], out[id]); });
  }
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
// the basketball tiles in src/app/131-team-stats.js (lower case): 365 teams with every stat would be over 1 MB to read each time
const CBB_KEEP = ["avgpoints", "avgrebounds", "avgassists", "avgsteals", "avgblocks", "avgturnovers", "fieldgoalpct", "threepointfieldgoalpct", "freethrowpct"];
export async function tranksRoute(req, url, ctx, { json, sb }) {
  const lg = url.searchParams.get("lg") || "", team = url.searchParams.get("team") || "", path = PATH[lg];
  if (!path || !/^\d{1,7}$/.test(team)) return json({ error: "lg and team needed" }, 400);
  const cbb = lg === "ncaam" || lg === "ncaaw";
  const key = new Request("https://slate.cache/tranks/v2/" + lg);
  let table = null; why = "";
  try { const hit = await caches.default.match(key); if (hit) table = await hit.json(); } catch (e) {}
  if (!table) {
    table = path.startsWith("soccer/") ? await soccerLeague(path, lg, sb) : (await usLeague(path)) || (await usLeague(path));   // ESPN drops a big file now and then: ask once more
    if (cbb && table) Object.keys(table).forEach((id) => { const m = {}; CBB_KEEP.forEach((k) => { if (table[id][k] != null) m[k] = table[id][k]; }); table[id] = m; });
    if (!table) return json({ error: "Couldn't reach ESPN", why }, 502);
    try { ctx.waitUntil(caches.default.put(key, new Response(JSON.stringify(table), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + (path.startsWith("soccer/") ? 3600 : 21600) } }))); } catch (e) {}
  }
  return new Response(JSON.stringify({ r: ranksFor(table, team) || {} }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
}
