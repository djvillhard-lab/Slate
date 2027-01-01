// The Stats page (DJ, Dec 27: "Need a spot in slate for league wide stats"): one league's player leaders or team rankings.
//   GET /api/leaders?lg=nba&p=players   { season, groups: [{ t: "Offense", cats: [{ k, label, note, rows: [{ r, id, n, s, pos, t, tn, c, v }] }] }] }
//   GET /api/leaders?lg=nba&p=teams     { season, teams: { id: { n, a, s } }, groups: [{ t, cats: [{ k, label, low, rows: [[rank, teamId, value]] }] }] }
//   GET /api/leaders?lg=nba&p=all       { data: every player's season numbers } for Compare players (scripts/cmpstats.py says how it's laid out)
// Players: ESPN's leaders file (1 to 3 MB a league, top 10 a stat). Teams: ESPN's all-teams file (worker/tranks.js), ranked here
// because ESPN's own ranks are wrong. Kept an hour in this location's cache. Public sports data, no key.
// Left out because ESPN's list is wrong: NFL passer rating (it ranks a 2-game quarterback first; worked out below with the
// NFL's own minimum instead), NBA and college PER, MLB opponents' average (position players with one inning).
import { usLeague, soccerLeague } from "./tranks.js";

export const n1 = (v) => v.toFixed(1), n2 = (v) => v.toFixed(2), n0 = (v) => String(Math.round(v)), pc = (v) => (v <= 1 ? v * 100 : v).toFixed(1) + "%", p1 = (v) => v.toFixed(1) + "%";
export const avg = (v) => v.toFixed(3).replace(/^0/, ""), pm = (v) => (v > 0 ? "+" : "") + Math.round(v), pm1 = (v) => (v > 0 ? "+" : "") + v.toFixed(1), th = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ",");
// player stats: [group, [[ESPN category, label, how it's written, 1 = fewest is best], ...]]
const HOOPS = [["Per game", [["pointsPerGame", "Points", n1], ["reboundsPerGame", "Rebounds", n1], ["assistsPerGame", "Assists", n1], ["stealsPerGame", "Steals", n1], ["blocksPerGame", "Blocks", n1], ["3PointsMadePerGame", "Threes made", n1], ["minutesPerGame", "Minutes", n1]]],
  ["Shooting", [["fieldGoalPercentage", "Field goal %", pc], ["3PointPct", "3-point %", pc], ["FreeThrowPct", "Free throw %", pc]]], ["Season", [["doubleDouble", "Double-doubles", n0], ["points", "Total points", th]]]];
const FB_OFF = [["passingYards", "Passing yards", th], ["passingTouchdowns", "Passing TDs", n0], ["rating", "Passer rating", n1], ["rushingYards", "Rushing yards", th], ["rushingTouchdowns", "Rushing TDs", n0], ["receivingYards", "Receiving yards", th], ["receptions", "Catches", n0], ["receivingTouchdowns", "Receiving TDs", n0], ["totalTouchdowns", "Total TDs", n0]];
const FB_DEF = [["sacks", "Sacks", (v) => String(Math.round(v * 2) / 2)], ["interceptions", "Interceptions", n0], ["totalTackles", "Tackles", n0], ["passesDefended", "Passes defended", n0]];
const FOOT = [["Offense", FB_OFF], ["Defense", FB_DEF], ["Kicking", [["totalPoints", "Points scored", n0]]]];
const SOC = [["Attack", [["G", "Goals", n0], ["A", "Assists", n0], ["totalShots", "Shots", n0], ["shotsOnTarget", "Shots on target", n0]]], ["Keepers and discipline", [["saves", "Saves", n0], ["yellowCards", "Yellow cards", n0]]]];
export const PLAYERS = {
  nba: HOOPS, wnba: HOOPS, ncaam: HOOPS, ncaaw: HOOPS, nfl: FOOT, ncaaf: FOOT.slice(0, 2),
  nhl: [["Skaters", [["points", "Points", n0], ["goals", "Goals", n0], ["assists", "Assists", n0], ["plusMinus", "Plus-minus", pm], ["penaltyMinutes", "Penalty minutes", n0]]],
    ["Goalies", [["wins", "Wins", n0], ["savePct", "Save %", avg], ["avgGoalsAgainst", "Goals against average", n2, 1], ["shutouts", "Shutouts", n0]]]],
  mlb: [["Hitting", [["avg", "Batting average", avg], ["homeRuns", "Home runs", n0], ["RBIs", "RBIs", n0], ["OPS", "OPS", avg], ["hits", "Hits", n0], ["runs", "Runs", n0], ["stolenBases", "Stolen bases", n0]]],
    ["Pitching", [["ERA", "ERA", n2, 1], ["strikeouts", "Strikeouts", n0], ["wins", "Wins", n0], ["saves", "Saves", n0], ["WHIP", "WHIP", n2, 1], ["qualityStarts", "Quality starts", n0]]], ["Overall", [["WARBR", "Wins above replacement", n1]]]],
};
// team stats, keys as worker/tranks.js makes them ("opp:" = what the other teams did)
const T_HOOPS = [["Offense", [["offensive.avgpoints", "Points a game", n1], ["offensive.avgassists", "Assists a game", n1], ["offensive.avgthreepointfieldgoalsmade", "Threes a game", n1], ["offensive.fieldgoalpct", "Field goal %", p1], ["offensive.threepointfieldgoalpct", "3-point %", p1], ["offensive.freethrowpct", "Free throw %", p1], ["offensive.avgturnovers", "Turnovers a game", n1, 1]]],
  ["Defense", [["opp:offensive.avgpoints", "Points allowed a game", n1, 1], ["general.avgrebounds", "Rebounds a game", n1], ["defensive.avgsteals", "Steals a game", n1], ["defensive.avgblocks", "Blocks a game", n1], ["opp:offensive.fieldgoalpct", "Opponents' field goal %", p1, 1]]],
  ["Overall", [["differential.avgpointsdifferential", "Point difference a game", pm1]]]];
const T_FOOT = [["Offense", [["passing.totalpointspergame", "Points a game", n1], ["passing.yardspergame", "Yards a game", n1], ["passing.netpassingyardspergame|passing.passingyardspergame", "Passing yards a game", n1], ["rushing.rushingyardspergame", "Rushing yards a game", n1], ["miscellaneous.thirddownconvpct", "3rd down %", p1]]],
  ["Defense", [["opp:passing.totalpointspergame", "Points allowed a game", n1, 1], ["opp:passing.yardspergame", "Yards allowed a game", n1, 1], ["defensive.sacks", "Sacks", n0], ["opp:passing.interceptions", "Interceptions", n0]]],
  ["Overall", [["miscellaneous.turnoverdifferential", "Turnover difference", pm]]]];
const T_SOC = [["Attack", [["offensive.totalgoals", "Goals", n0], ["offensive.avgexpectedgoals", "xG a game", n2], ["offensive.totalshots", "Shots", n0], ["offensive.shotsontarget", "Shots on target", n0], ["offensive.possessionpct", "Possession %", p1]]],
  ["Defense", [["goalkeeping.goalsconceded", "Goals against", n0, 1], ["goalkeeping.avgexpectedgoalsconceded", "xG against a game", n2, 1], ["goalkeeping.cleansheet", "Clean sheets", n0]]], ["Overall", [["general.goaldifference", "Goal difference", pm]]]];
export const TEAMS = {
  nba: T_HOOPS, wnba: T_HOOPS, ncaam: T_HOOPS, ncaaw: T_HOOPS, nfl: T_FOOT, ncaaf: T_FOOT,
  nhl: [["Offense", [["offensive.avggoals", "Goals a game", n2], ["offensive.powerplaypct", "Power play %", p1], ["offensive.shootingpct", "Shooting %", p1]]],
    ["Defense", [["defensive.avggoalsagainst", "Goals against a game", n2, 1], ["defensive.penaltykillpct", "Penalty kill %", p1], ["defensive.savepct", "Save %", avg], ["defensive.shutouts", "Shutouts", n0], ["penalties.penaltyminutes", "Penalty minutes", n0, 1]]]],
  mlb: [["Hitting", [["batting.runs", "Runs", n0], ["batting.homeruns", "Home runs", n0], ["batting.avg", "Batting average", avg], ["batting.ops", "OPS", avg], ["batting.stolenbases", "Stolen bases", n0]]],
    ["Pitching and defense", [["pitching.era", "ERA", n2, 1], ["pitching.whip", "WHIP", n2, 1], ["pitching.strikeouts", "Strikeouts", n0], ["pitching.saves", "Saves", n0], ["fielding.errors", "Errors", n0, 1]]]],
};
const isSoc = (path) => path.startsWith("soccer/");
const get1 = (u) => fetch(u, { cf: { cacheTtl: 3600 }, headers: { "user-agent": "Slate" } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const get = async (u) => (await get1(u)) || get1(u);   // ESPN drops one of these big files now and then: ask once more
const key4 = (v) => Math.round(v * 1e4);
// 1, 2, 2, 4: tied values share a place
function places(vals) { let at = 0; return vals.map((v, i) => { if (!i || key4(v) !== key4(vals[i - 1])) at = i + 1; return at; }); }
export function seasonText(s, lg) {
  const m = /^\d{4}(-\d{2})?/.exec(String((s || {}).displayName || "")); if (!m) return "This season";
  const over = s.endDate && new Date(s.endDate) < new Date();
  return m[0] + " season" + (over ? ", final" : "") + (lg === "ncaaf" ? ", bowl games included" : "");
}
function row(e, v, w) {
  const a = e.athlete || {}, t = e.team || a.team || {};
  if (!a.id || typeof v !== "number") return null;
  return { id: String(a.id), n: String(a.displayName || a.fullName || ""), s: String(a.shortName || ""), pos: String((a.position || {}).abbreviation || ""), t: String(t.abbreviation || ""), tn: String(t.displayName || t.name || ""),
    c: /^[0-9a-f]{6}$/i.test(t.color || "") ? t.color : "", raw: v, v: w(v) };
}
// the NFL's own rule for passer rating: at least 14 passes for each game his team has played
async function nflRating(path) {
  const d = await get(`https://site.api.espn.com/apis/common/v3/sports/${path}/statistics/byathlete?limit=40&seasontype=2&sort=passing.passingAttempts:desc`);
  if (!d || !Array.isArray(d.athletes)) return null;
  const c = (d.categories || []).find((x) => x.name === "passing" && x.names), at = c ? c.names.indexOf("passingAttempts") : -1, rt = c ? c.names.indexOf("QBRating") : -1;
  if (at < 0 || rt < 0) return null;
  const g = (d.categories || []).find((x) => x.name === "general" && x.names), gp = g ? g.names.indexOf("gamesPlayed") : -1; if (gp < 0) return null;
  const val = (p, cat, i) => { const x = (p.categories || []).find((y) => y.name === cat); return x ? (x.values || [])[i] : null; };
  const most = Math.max(...d.athletes.map((p) => val(p, "general", gp) || 0));
  return d.athletes.filter((p) => val(p, "passing", at) >= 14 * most).map((p) => {
    const a = p.athlete || {}; return { value: val(p, "passing", rt), athlete: a, team: { abbreviation: a.teamShortName, displayName: ((a.teams || [])[0] || {}).displayName || a.teamName || "" } };
  });
}
// goalies who count for save % and goals against average: ESPN lists some below the NHL's games minimum, NHL.com doesn't
const plain = (n) => String(n || "").normalize("NFD").replace(/[^A-Za-z]/g, "").toLowerCase();
async function nhlGoalies() {
  const d = await get("https://api-web.nhle.com/v1/goalie-stats-leaders/current?categories=savePctg,goalsAgainstAverage&limit=40");
  const set = (a) => new Set((a || []).map((x) => plain(((x.firstName || {}).default || "")[0] + (x.lastName || {}).default)));
  return d && (d.savePctg || []).length ? { savePct: set(d.savePctg), avgGoalsAgainst: set(d.goalsAgainstAverage) } : null;
}
// Compare players' file: every player's season numbers, trimmed by GitHub (scripts/cmpstats.py, doc compare/<league>)
const everyone = (lg, sb) => (sb && sb.key ? fetch(`${sb.url}/rest/v1/docs?select=data&path=eq.compare/${lg}`, { headers: { apikey: sb.key, Authorization: "Bearer " + sb.key, accept: "application/vnd.pgrst.object+json" } }) : Promise.resolve(null)).then((r) => (r && r.ok ? r : null)).catch(() => null);
// a soccer league between seasons (MLS, January): ESPN's scorers list is empty, so last season's comes from that file
async function lastSeason(lg, sb) {
  const r = await everyone(lg, sb), d = r && (await r.json()).data; if (!d || !d.rows) return null;
  const stats = ["G", "A", "totalShots", "shotsOnTarget"].map((k, i) => ({ abbreviation: k, leaders: d.rows.filter((x) => x[6][0]).map((x) => { const t = d.teams[x[3]] || []; return { value: Number(x[6][0][i].replace(/,/g, "")) || 0, athlete: { id: x[0], displayName: x[1], position: { abbreviation: x[2] } }, team: { abbreviation: t[0], displayName: t[1], color: t[2] } }; }).sort((a, b) => b.value - a.value).slice(0, 10) }));
  return { stats, text: d.season + (d.over || /final/.test(d.season) ? "" : ", final") };
}
async function players(lg, path, sb) {
  const soc = isSoc(path), src = soc ? `https://site.api.espn.com/apis/site/v2/sports/${path}/statistics` : `https://site.api.espn.com/apis/site/v3/sports/${path}/leaders`;
  const none = (x) => !x || !(soc ? (x.stats || []).length : (((x.leaders || {}).categories) || []).length);
  let d = await get(src + (soc ? "" : "?seasontype=2"));
  if (none(d)) { const y = ((d || {}).requestedSeason || {}).year; if (!soc && y) d = await get(src + "?seasontype=2&season=" + (y - 1)); }  // a new season with no games yet: last season's
  if (none(d) && !soc && !d) d = await get(src + "?seasontype=2&season=" + (new Date().getUTCFullYear() - 1));  // between seasons ESPN can answer with an error and no year (MLB, January)
  if (none(d) && soc) d = await lastSeason(lg, sb) || d;
  if (none(d)) return null;
  const by = {}; (soc ? d.stats : d.leaders.categories).forEach((c) => { by[soc ? c.abbreviation : c.name] = c.leaders || []; });
  const notes = {};
  if (lg === "nfl") { by.rating = await nflRating(path); notes.rating = "At least 14 passes a team game"; }
  if (lg === "nhl") {
    const ok = await nhlGoalies();
    ["savePct", "avgGoalsAgainst"].forEach((k) => { by[k] = ok ? (by[k] || []).filter((e) => ok[k].has(plain(((e.athlete || {}).firstName || "")[0] + (e.athlete || {}).lastName))) : []; });
  }
  if (soc && sb && sb.key) {  // shots, saves and cards: ESPN's core API refuses Cloudflare, so GitHub saves them hourly (scripts/soctranks.py)
    const r = await fetch(`${sb.url}/rest/v1/docs?select=x:data->leagues->${lg}&path=eq.leaders/soccer`, { headers: { apikey: sb.key, Authorization: "Bearer " + sb.key } }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    const more = (r && r[0] && r[0].x) || {};
    Object.keys(more).forEach((k) => { if (!by[k]) by[k] = more[k].map((e) => ({ value: e.v, athlete: { id: e.id, displayName: e.n, shortName: e.s, position: { abbreviation: e.pos } }, team: { abbreviation: e.t, displayName: e.tn } })); });
  }
  const groups = (soc ? SOC : PLAYERS[lg]).map(([t, cats]) => ({ t, cats: cats.map(([k, label, w, low]) => {
    const rows = (by[k] || []).map((e) => row(e, e.value, w)).filter(Boolean).sort((a, b) => (low ? a.raw - b.raw : b.raw - a.raw)).slice(0, 10);
    const pl = places(rows.map((x) => x.raw)); rows.forEach((x, i) => { x.r = pl[i]; delete x.raw; });
    return { k, label, note: notes[k], rows };
  }).filter((c) => c.rows.length && c.rows.some((x) => !/^[0.%]+$/.test(x.v))) })).filter((g) => g.cats.length);
  return { season: d.text || seasonText(soc ? d.season : d.requestedSeason, lg), groups };
}
async function teams(lg, path, sb) {
  const info = {}, table = isSoc(path) ? await soccerLeague(path, lg, sb, info) : await usLeague(path, info);
  if (!table) return null;
  const season = seasonText(info.season, lg), ids = Object.keys(table).filter((id) => info[id]); delete info.season;
  const groups = (isSoc(path) ? T_SOC : TEAMS[lg]).map(([t, cats]) => ({ t, cats: cats.map(([ks, label, w, low]) => {
    const k = ks.split("|").find((x) => ids.some((id) => typeof table[id][x] === "number")); if (!k) return null;
    const have = ids.filter((id) => typeof table[id][k] === "number"); if (have.length < 4 || have.length < ids.length * 0.9) return null;
    have.sort((a, b) => (low ? table[a][k] - table[b][k] : table[b][k] - table[a][k]) || info[a].n.localeCompare(info[b].n));
    const pl = places(have.map((id) => table[id][k])); if (pl[have.length - 1] === 1) return null;  // everyone level: ESPN has no numbers
    return { k, label, low: low ? 1 : undefined, rows: have.map((id, i) => [pl[i], id, w(table[id][k])]) };
  }).filter(Boolean) })).filter((g) => g.cats.length);
  return groups.length ? { season, teams: info, groups } : null;
}
export async function statsRoute(req, url, ctx, { json, sb, PATH }) {
  const lg = url.searchParams.get("lg") || "", p = url.searchParams.get("p"), path = PATH[lg];
  if (!path || (p !== "players" && p !== "teams" && p !== "all")) return json({ error: "lg and p needed" }, 400);
  const key = new Request("https://slate.cache/lgstats/v2/" + lg + "/" + p), kept = await caches.default.match(key); if (kept) return kept;
  if (p === "all") {  // passed on as it is, unread: { data: {...} }
    const r = await everyone(lg, sb); if (!r) return json({ error: "not here yet" }, 404);
    const all = new Response(r.body, { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
    ctx.waitUntil(caches.default.put(key, all.clone())); return all;
  }
  const d = p === "teams" ? await teams(lg, path, sb) : await players(lg, path, sb);
  if (!d || !d.groups.length) return json({ error: "ESPN has no numbers for this league right now" }, 502);
  const res = new Response(JSON.stringify(Object.assign({ lg }, d)), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
  ctx.waitUntil(caches.default.put(key, res.clone()));
  return res;
}
