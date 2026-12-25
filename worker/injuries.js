// Which injured players a preview may talk about (3.300.1, DJ, on "Boston is without Amari Williams", who had played 3 minutes all
// season: "him being out isn't even worth mentioning in the preview, other than the injury report"). ESPN's list says who is hurt,
// not whether he plays, so Claude treated everyone on it as news. injuryFacts asks ESPN for each listed player's season-by-season
// stats and splits the list: a regular this season, or a regular last season who has been hurt since, stays, with his numbers so
// Claude can judge how much he matters; everyone else is taken out of the facts and named in `minor` for the fact check
// (factcheck.js). The app's own injury report is ESPN's list and still shows everybody.
const PATHS = { nfl: "football/nfl", ncaaf: "football/college-football", nba: "basketball/nba", wnba: "basketball/wnba", ncaam: "basketball/mens-college-basketball", ncaaw: "basketball/womens-college-basketball", nhl: "hockey/nhl", mlb: "baseball/mlb" };
const MOST = 14;   // players looked up per preview (Cloudflare allows 50 outside requests a run, STANDARDS.md says under 35)
const num = (x) => { const n = parseFloat(String(x == null ? "" : x).replace(/,/g, "")); return isNaN(n) ? 0 : n; };

// one season of ESPN's athlete stats, over all its categories: games, minutes, touches and tackles
function season(d, year) {
  const o = { gp: 0, gs: 0, min: 0, touch: 0, tack: 0, pitch: false };
  ((d && d.categories) || []).filter((c) => !/post-?season/i.test(c.name || "")).forEach((c) => {
    const names = c.names || [], use = {};
    (c.statistics || []).filter((s) => num((s.season || {}).year) === year).forEach((s) => {
      const v = (n) => { const i = names.indexOf(n); return i < 0 ? 0 : num(s.stats[i]); }, gp = v("gamesPlayed") || v("games");
      o.gp = Math.max(o.gp, gp); o.gs = Math.max(o.gs, v("gamesStarted") || v("gameStarted")); o.min = Math.max(o.min, v("avgMinutes") || v("timeOnIcePerGame"));
      ["passingAttempts", "rushingAttempts", "receptions", "totalTackles", "sacks", "interceptions"].forEach((n) => { use[n] = Math.max(use[n] || 0, v(n)); });
      if (/^pitching$/.test(c.name || "")) o.pitch = true;
    });
    // each kind of touch from its own table, so none is counted twice
    o.touch += (c.name === "passing" ? use.passingAttempts : c.name === "rushing" ? use.rushingAttempts : c.name === "receiving" ? use.receptions : 0) || 0;
    if (c.name === "defensive") o.tack = Math.max(o.tack, (use.totalTackles || 0) + 4 * (use.sacks || 0) + 4 * (use.interceptions || 0));   // a pass rusher's sacks count for more than his tackles (Myles Garrett: 10 tackles, 5 sacks)
  });
  return o;
}
// true: a regular this season, or last season and hurt since. false: not worth a mention. null: ESPN can't say (football linemen)
export function matters(lg, d, year, teamGames, pos) {
  const now = season(d, year), was = season(d, year - 1), sp = (PATHS[lg] || "").split("/")[0], part = now.gp >= Math.max(1, teamGames * 0.25);
  if (sp === "basketball") return part ? now.min >= 12 : was.gp >= 20 && was.min >= 24;
  if (sp === "hockey") return part || (was.gp >= 40 && was.min >= 15);
  if (sp === "baseball") return now.gp >= teamGames * (now.pitch ? 0.08 : 0.25) && now.gp > 0 || was.gp >= (was.pitch ? 20 : 100);
  if (sp === "football") {
    if (/^(OT|OG|G|T|C|OL|LS)$/i.test(pos || "")) return now.gp && !part && !was.gp ? false : null;
    const used = (s, k) => s.gp > 0 && (s.touch / s.gp >= 2 * k || s.tack / s.gp >= 1.5 * k);
    return (part && used(now, 1)) || (was.gp >= 8 && used(was, 1.5));
  }
  return null;
}
const note = (d, year) => { const n = season(d, year), w = season(d, year - 1), t = (s) => (s.gp === 1 ? "1 game" : s.gp + " games") + (s.min ? " at " + s.min + " min" : ""); return (n.gp ? t(n) : "no games") + " this season" + (w.gp && n.gp < 10 ? ", " + t(w) + " last season" : ""); };

// facts (JSON) from trimEspn, with inj: { year, ids: { name: [ESPN id, position] } } → { facts (JSON), minor: [names] }
export async function injuryFacts(factsJson, gameJson, get) {
  let f, g; try { f = JSON.parse(factsJson); g = JSON.parse(gameJson); } catch (e) { return { facts: factsJson, minor: [] }; }
  const J = f.inj, path = PATHS[g.league]; delete f.inj;
  if (!J || !J.ids || !path || !Array.isArray(f.injuries)) return { facts: JSON.stringify(f), minor: [] };
  get = get || (async (u) => { const r = await fetch(u, { cf: { cacheTtl: 3600 } }); return r.ok ? r.json() : r.status === 404 ? {} : null; });
  const minor = [], got = {}, games = {};
  ["away", "home"].forEach((s) => { games[g[s + "Abbr"]] = String(g[s + "Record"] || "").split("-").reduce((a, b) => a + num(b), 0); });
  // the two teams take turns, so a long list on one side can't use up every lookup
  const lists = f.injuries.map((t) => t.out || []), names = []; for (let i = 0; i < 12; i++) lists.forEach((l) => { if (l[i]) names.push(l[i].replace(/\s*\([^)]*\)\s*$/, "")); });
  await Promise.all(names.filter((n) => J.ids[n] && /^\d+$/.test(String(J.ids[n][0]))).slice(0, MOST).map(async (n) => {
    got[n] = await get(`https://site.api.espn.com/apis/common/v3/sports/${path}/athletes/${J.ids[n][0]}/stats`).catch(() => null); }));
  f.injuries = f.injuries.map((t) => {
    const out = []; let few = 0;
    (t.out || []).forEach((x) => {
      const n = x.replace(/\s*\([^)]*\)\s*$/, ""), d = got[n]; if (!d) { out.push(x); return; }
      const m = matters(g.league, d, num(J.year), games[t.team] || 0, J.ids[n][1]);
      if (m === false) { minor.push(n); few++; } else out.push(m ? x.replace(/\)\s*$/, "; " + note(d, num(J.year)) + ")") : x);
    });
    return Object.assign({ team: t.team, out }, few ? { alsoOut: few + " little-used, not worth a mention" } : {});
  });
  return { facts: JSON.stringify(f), minor };
}
