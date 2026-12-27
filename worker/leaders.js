// Season stat leaders for Explore's league pages (Web 3.254.0, DJ Dec 15: "top players, games, plays, performances").
// ESPN's leaders file is about 1.2 MB a league (every category, every link), too much for a phone to fetch for a few names,
// so this passes on only the categories a league page shows, top 5 each, kept an hour. Public sports data, no key.
import { statsRoute } from "./lgstats.js";  // the Stats page: every stat, players and teams (?lg=&p=players|teams)
export const PATH = {
  nba: "basketball/nba", wnba: "basketball/wnba", ncaam: "basketball/mens-college-basketball", ncaaw: "basketball/womens-college-basketball",
  nfl: "football/nfl", ncaaf: "football/college-football", nhl: "hockey/nhl", mlb: "baseball/mlb",
  epl: "soccer/eng.1", mls: "soccer/usa.1", ucl: "soccer/uefa.champions", uel: "soccer/uefa.europa", laliga: "soccer/esp.1",
  seriea: "soccer/ita.1", bundesliga: "soccer/ger.1", ligue1: "soccer/fra.1",
};
// [ESPN category name, label on the card, short unit]
const HOOPS = [["pointsPerGame", "Points", "PPG"], ["reboundsPerGame", "Rebounds", "RPG"], ["assistsPerGame", "Assists", "APG"], ["3PointsMadePerGame", "Threes", "3PM a game"], ["blocksPerGame", "Blocks", "BPG"], ["stealsPerGame", "Steals", "SPG"]];
const CATS = {
  nba: HOOPS, wnba: HOOPS, ncaam: HOOPS, ncaaw: HOOPS,
  nfl: [["passingYards", "Passing yards", "YDS"], ["rushingYards", "Rushing yards", "YDS"], ["receivingYards", "Receiving yards", "YDS"], ["passingTouchdowns", "Passing TDs", "TD"], ["sacks", "Sacks", "SACK"], ["interceptions", "Interceptions", "INT"]],
  ncaaf: [["passingYards", "Passing yards", "YDS"], ["rushingYards", "Rushing yards", "YDS"], ["receivingYards", "Receiving yards", "YDS"], ["passingTouchdowns", "Passing TDs", "TD"], ["sacks", "Sacks", "SACK"], ["interceptions", "Interceptions", "INT"]],
  nhl: [["points", "Points", "PTS"], ["goals", "Goals", "G"], ["assists", "Assists", "A"], ["plusMinus", "Plus-minus", "+/-"], ["wins", "Goalie wins", "W"], ["savePct", "Save percentage", "SV%"]],
  mlb: [["homeRuns", "Home runs", "HR"], ["avg", "Batting average", "AVG"], ["RBIs", "RBIs", "RBI"], ["stolenBases", "Stolen bases", "SB"], ["ERA", "ERA", "ERA"], ["strikeouts", "Strikeouts", "K"]],
};
const SOCCER = [["G", "Goals", "G"], ["A", "Assists", "A"]];

function athlete(e, lg) {
  const a = e.athlete || {}, t = e.team || a.team || {};
  const head = (a.headshot && /^https:\/\/a\.espncdn\.com\//.test(a.headshot.href || "")) ? a.headshot.href : "";
  return { id: String(a.id || ""), name: String(a.displayName || a.fullName || ""), short: String(a.shortName || ""), pos: String((a.position || {}).abbreviation || ""), head,
    team: String(t.abbreviation || ""), tname: String(t.displayName || t.name || ""), color: /^[0-9a-f]{6}$/i.test(t.color || "") ? t.color : "" };
}
function val(e, cat, lg) {
  if (lg === "mlb" && cat === "avg") return String(Number(e.value || 0).toFixed(3)).replace(/^0/, "");
  if (lg === "mlb" && cat === "ERA") return Number(e.value || 0).toFixed(2);
  if (cat === "savePct") return String(Number(e.value || 0).toFixed(3)).replace(/^0/, "");
  const d = String(e.displayValue || ""); return d.length <= 8 ? d : String(e.value != null ? e.value : "");
}
export async function leadersRoute(req, url, ctx, { json, sb }) {
  if (url.searchParams.get("p")) return statsRoute(req, url, ctx, { json, sb, PATH });
  const lg = url.searchParams.get("lg") || "", path = PATH[lg];
  if (!path) return json({ error: "league needed" }, 400);
  const key = new Request("https://slate.cache/leaders/v1/" + lg), kept = await caches.default.match(key); if (kept) return kept;
  const soc = path.startsWith("soccer/"), src = soc ? `https://site.api.espn.com/apis/site/v2/sports/${path}/statistics` : `https://site.api.espn.com/apis/site/v3/sports/${path}/leaders`;
  const d = await fetch(src, { cf: { cacheTtl: 3600 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!d) return json({ error: "Couldn't reach ESPN" }, 502);
  const all = soc ? (Array.isArray(d.stats) ? d.stats : []) : (((d.leaders || {}).categories) || []), out = [];
  for (const [name, label, unit] of soc ? SOCCER : (CATS[lg] || [])) {
    const c = all.filter((x) => x && (soc ? x.abbreviation === name : x.name === name))[0]; if (!c) continue;
    const rows = (c.leaders || []).slice(0, 5).map((e) => {
      const p = athlete(e, lg); if (!p.id || !p.name) return null;
      if (soc) { const m = /Matches:\s*(\d+)/.exec(e.displayValue || ""); p.v = String(Math.round(Number(e.value) || 0)); p.gp = m ? m[1] : ""; }
      else p.v = val(e, name, lg);
      return p;
    }).filter(Boolean);
    if (rows.length) out.push({ k: name, label, unit, rows });
  }
  const res = new Response(JSON.stringify({ lg, season: soc ? "" : String((d.requestedSeason || d.currentSeason || {}).displayName || ""), cats: out }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });
  ctx.waitUntil(caches.default.put(key, res.clone()));
  return res;
}
