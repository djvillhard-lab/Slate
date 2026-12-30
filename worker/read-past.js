// Slate's analysis, the past-data half (Web 3.317.0, DJ, Dec 28, 2026: "smart based on the flow of the game thus far as well as past data too").
// Two things: this season's numbers from ESPN (each team's rates, a star's earlier games), kept with the game so each is read once, and how often a
// prediction came true on finished games from the same kind of spot. read.js offers only predictions that could really go either way.

// how often it came true, counted Dec 28, 2026 on 64 finished football and 82 finished basketball games (docs/pages/live-feed.md)
const BAND = [.28, .6];
// One view of the game at a time (DJ, Dec 30, 2026: "These predictions really contradict each other"): a new prediction has to agree with every one still open,
// and not be the same idea again. Each prediction's view is { side: the team it's good for, or "", idea: what it's about, long: runs to the end of the game }.
// final: the last period, when "before it ends" and "by the end of the game" are the same thing
export const agrees = (v, open, final) => open.every((o) => !(v.side && o.side && v.side !== o.side) && !(v.idea && v.idea === o.idea && (final || !v.long === !o.long)));
export const open2 = (p) => p >= BAND[0] && p <= BAND[1];   // not a long shot, not obvious
const at = (rows, v) => (rows.find((r) => v <= r[0]) || [0, 0])[1];
export const TD_FROM = [[5, .79], [10, .68], [20, .63], [30, .51], [40, .44], [50, .38], [60, .35], [70, .26], [80, .23], [100, .2]];
export const POINTS_FROM = [[20, .9], [30, .83], [40, .74], [50, .61], [60, .54], [70, .41], [80, .37], [100, .32]];
export const usual = (rows, y) => at(rows, y);

const phi = (z) => { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
// a player's number so far, what they usually get and the share of the game left → how often players in that spot reached the target on finished games.
// The curve is a plain estimate; [slope, floor] pull it to what really happened. Used only to choose which predictions to offer, never shown
const SHAPE = { rec: [16, .5, 0], rush: [9, .62, .1], pass: [18, .72, 0], pts: [2.1, .64, 0], reb: [1.2, .5, 0], ast: [1.2, .5, 0] };
const NEAR = { rec: 15, rush: 15, pass: 30, pts: 4, reb: 2, ast: 2 };
export function chance(kind, cur, avg, left, target) {
  const [v, k, c] = SHAPE[kind], done = 1 - left, rate = avg * .65 + (done > .1 ? cur / done : avg) * .35, mu = rate * left; if (mu <= 0) return 0;
  const raw = 1 - phi((target - (v > 5 ? 0 : .5) - cur - mu) / Math.sqrt(mu * v + 1));
  // a step away, or as good as there: too easy to be a prediction (Dec 28, 2026: "reaches 25" for a player on 24)
  return raw > .8 || target - cur < NEAR[kind] ? .95 : raw * k + c;
}

const num = (s) => { const n = parseFloat(String(s == null ? "" : s).replace(/,/g, "")); return isNaN(n) ? null : n; };
const get = (u) => fetch(u, { cf: { cacheTtl: 3600 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const TEAM = { football: { third: "thirdDownConvPct", rz: "redzoneTouchdownPct", ppg: "totalPointsPerGame", sacks: "defensive/sacks", g: "teamGamesPlayed" }, basketball: { p3: "threePointPct", ppg: "avgPoints", to: "avgTurnovers", or: "avgOffensiveRebounds" }, hockey: { gf: "goals", ga: "avgGoalsAgainst", sog: "shotsTotal", g: "general/games" } };
const NAMES = { rec: "receivingYards", rush: "rushingYards", pass: "passingYards", pts: "points", reb: "totalRebounds", ast: "assists", th: "threePointFieldGoalsMade-threePointFieldGoalsAttempted", gl: "goals", sv: "saves", ga: "goalsAgainst" };

async function teamPast(path, id) {
  const d = await get(`https://site.api.espn.com/apis/site/v2/sports/${path}/teams/${id}/statistics`), cats = (((d || {}).results || {}).stats || {}).categories || [], out = {}, want = TEAM[path.split("/")[0]];
  for (const k in want) { const [c, n] = want[k].includes("/") ? want[k].split("/") : ["", want[k]]; for (const cat of cats) { if (c && cat.name !== c) continue; const s = (cat.stats || []).find((x) => x.name === n); if (s) { out[k] = num(s.displayValue); break; } } }
  if (out.sacks != null && out.g) out.sacks = Math.round(out.sacks / out.g * 10) / 10;
  if (path.startsWith("hockey") && out.g) for (const k of ["gf", "sog"]) if (out[k] != null) out[k] = Math.round(out[k] / out.g * 10) / 10;   // season totals there, not a game's average
  return out;
}
// a player's earlier games this season (never tonight's): games, and the latest 12 of each number, newest first
async function playerPast(path, id, ev) {
  const d = await get(`https://site.api.espn.com/apis/common/v3/sports/${path}/athletes/${id}/gamelog`); if (!d) return null;
  const all = []; for (const s of d.seasonTypes || []) { if (/preseason/i.test(s.displayName)) continue; for (const c of s.categories || []) for (const e of c.events || []) all.push([String(e.eventId), e.stats || [], String(((d.events || {})[e.eventId] || {}).gameDate || "")]); }
  all.sort((a, b) => (a[2] < b[2] ? 1 : -1)); const i = all.findIndex((e) => e[0] === ev), P = all.slice(i + 1).filter((e) => e[1].length), out = { g: P.length };
  for (const k in NAMES) { const x = (d.names || []).indexOf(NAMES[k]); if (x >= 0) out[k] = P.slice(0, 25).map((e) => num(String(e[1][x]).split("-")[0]) || 0); }
  return out;
}
// fills in what this game still lacks: both teams once, and up to `max` stars a time. Returns only what is new, to be saved with the game
export async function pastFill(path, ev, teams, stars, have, max) {
  const add = { teams: {}, players: {} }, H = have || {}, jobs = [];
  for (const id of teams) if (!(H.teams || {})[id]) jobs.push(teamPast(path, id).then((v) => { add.teams[id] = v; }));
  for (const id of stars.filter((x) => !(H.players || {})[x]).slice(0, max)) jobs.push(playerPast(path, id, ev).then((v) => { add.players[id] = v || { g: 0 }; }));
  await Promise.all(jobs); return jobs.length ? add : null;
}
export const avgOf = (p, k) => { const a = ((p || {})[k] || []).slice(0, 12); return p && p.g >= 3 && a.length >= 3 ? a.reduce((x, y) => x + y, 0) / a.length : null; };
// "This season before today: 71 receiving yards a game over 15 games, 100 or more in 4 of them; the last 3 games: 88, 41, 102."
export function pastSay(p, k, word, target) {
  const a = (p || {})[k] || []; if (!p || p.g < 3 || a.length < 3) return "";
  const m = Math.round(a.reduce((x, y) => x + y, 0) / a.length), n = target ? a.filter((v) => v >= target).length : 0;
  return ` This season before today: ${m} ${word} a game over ${a.length} games${target ? `, ${target} or more in ${n || "none"} of them` : ""}; the last 3 games: ${a.slice(0, 3).join(", ")}.`;
}
