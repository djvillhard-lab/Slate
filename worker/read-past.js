// Slate's analysis, everything from before today: each team's season rates and results, and each star's earlier games, background and career numbers.
// All of it comes from ESPN, each thing is read once a game and kept with the game's lines (read.js). Never this game's own numbers.

// The score on each play, made safe to count from. ESPN sometimes files a play with a later score on it, or an old one: on Dec 30, 2026 a 2-yard run in Miami
// at Utah carried 14 points before the touchdown that made it 14, so one touchdown was counted twice ("the last 14 points"; it was 7). A team's score never
// goes down, so the longest run of plays that agree with that is kept, and any play outside it takes the score of the kept play before it. When two
// versions fit equally well, the newest plays win (a touchdown that was taken back)
export function evenScores(plays) {
  for (const k of ["away", "home"]) {
    const v = plays.map((x) => x[k]); if (!v.some((n, i) => i && n < v[i - 1])) continue;
    const len = [], from = []; let end = 0;
    for (let i = 0; i < v.length; i++) { let b = -1; for (let j = i - 1; j >= 0; j--) if (v[j] <= v[i] && (b < 0 || len[j] > len[b])) b = j; from[i] = b; len[i] = b < 0 ? 1 : len[b] + 1; if (len[i] >= len[end]) end = i; }
    const ok = new Set(); for (let i = end; i >= 0; i = from[i]) ok.add(i);
    let last = 0; plays.forEach((x, i) => { if (ok.has(i)) last = v[i]; else x[k] = last; });
  }
  return plays;
}

const num = (s) => { const n = parseFloat(String(s == null ? "" : s).replace(/,/g, "")); return isNaN(n) ? null : n; };
const get = (u) => fetch(u, { cf: { cacheTtl: 3600 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const TEAM = { football: { third: "thirdDownConvPct", rz: "redzoneTouchdownPct", ppg: "totalPointsPerGame", sacks: "defensive/sacks", g: "teamGamesPlayed" }, basketball: { p3: "threePointPct", ppg: "avgPoints", to: "avgTurnovers", or: "avgOffensiveRebounds" }, hockey: { gf: "goals", ga: "avgGoalsAgainst", sog: "shotsTotal", g: "general/games" } };
const NAMES = { rec: "receivingYards", rush: "rushingYards", pass: "passingYards", pts: "points", reb: "totalRebounds", ast: "assists", gl: "goals", sv: "saves", ga: "goalsAgainst", sg: "totalGoals", sa: "goalAssists" };
export const day = (iso) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" });

// a team's results before this game: { n, w, run (+ won in a row, - lost), home: [w, of], away: [w, of], close: [w, of], hi (most points), met: [{ d, us, them, home }] }
const CLOSE = { football: 7, basketball: 5, hockey: 1, soccer: 1 };
export function resultsOf(sched, id, opp, ev, when, sport) {
  const val = (c) => num((c.score || {}).displayValue != null ? c.score.displayValue : (c.score || {}).value), o = { n: 0, w: 0, run: 0, home: [0, 0], away: [0, 0], close: [0, 0], hi: 0, met: [] };
  for (const e of ((sched || {}).events || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const c = (e.competitions || [])[0] || {}, me = (c.competitors || []).find((x) => String((x.team || {}).id || x.id) === id), him = (c.competitors || []).find((x) => x !== me);
    if (String(e.id) === ev || !(Date.parse(e.date) < when) || !((c.status || {}).type || {}).completed || !me || !him) continue;
    const a = val(me), b = val(him); if (a == null || b == null) continue;
    if (a === b) { if (sport !== "soccer") continue; o.n++; o.run = 0; o.un = (o.un || 0) + 1; o.wl = (o.wl || 0) + 1; o.close[1]++; if (String((him.team || {}).id || him.id) === opp) o.met.push({ d: day(e.date), us: a, them: b, home: me.homeAway === "home" }); continue; } const win = a > b, side = c.neutralSite ? null : me.homeAway === "home" ? o.home : o.away;
    o.n++; if (win) o.w++; if (sport === "soccer") { o.un = win ? (o.un || 0) + 1 : 0; o.wl = win ? 0 : (o.wl || 0) + 1; } o.run = win ? Math.max(0, o.run) + 1 : Math.min(0, o.run) - 1; if (side) { side[1]++; if (win) side[0]++; } if (Math.abs(a - b) <= CLOSE[sport]) { o.close[1]++; if (win) o.close[0]++; } o.hi = Math.max(o.hi, a);
    if (String((him.team || {}).id || him.id) === opp) o.met.push({ d: day(e.date), us: a, them: b, home: me.homeAway === "home" });
  }
  return o;
}
async function teamPast(path, id, opp, ev, at) {
  const sport = path.split("/")[0], want = TEAM[sport], out = {}, B = `https://site.api.espn.com/apis/site/v2/sports/${path}/teams/${id}/`;
  const [d, s] = await Promise.all([get(B + "statistics"), get(B + "schedule" + (sport === "football" && at.type === 3 ? "?seasontype=2" : ""))]), cats = (((d || {}).results || {}).stats || {}).categories || [];
  for (const k in want) { const [c, n] = want[k].includes("/") ? want[k].split("/") : ["", want[k]]; for (const cat of cats) { if (c && cat.name !== c) continue; const x = (cat.stats || []).find((y) => y.name === n); if (x) { out[k] = num(x.displayValue); break; } } }
  if (out.sacks != null && out.g) out.sacks = Math.round(out.sacks / out.g * 10) / 10;
  if (sport === "hockey" && out.g) for (const k of ["gf", "sog"]) if (out[k] != null) out[k] = Math.round(out[k] / out.g * 10) / 10;   // season totals there, not a game's average
  out.res = resultsOf(s, id, opp, ev, at.when, sport); return out;
}

const STATES = Object.fromEntries("AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming|AB Alberta|BC British Columbia|MB Manitoba|NB New Brunswick|NL Newfoundland and Labrador|NS Nova Scotia|ON Ontario|PE Prince Edward Island|QC Quebec|SK Saskatchewan".split("|").map((x) => [x.slice(0, 2), x.slice(3)]));
// where a player is from, height, class or seasons in the league, draft, college, birthday, and what he ranks in the top 15 at
const RANKS = /^(avgPoints|avgRebounds|avgAssists|goals|assists|points|passingYards|passingTouchdowns|rushingYards|rushingTouchdowns|receivingYards|receivingTouchdowns|receptions)$/;
function bioOf(d) {
  const a = (d || {}).athlete; if (!a) return null; const h = /^(\d+)' ?(\d+)"/.exec(a.displayHeight || ""), r = /^(\d{4}): Rd (\d+), Pk (\d+)/.exec(a.displayDraft || ""), b = /^(\d+)\/(\d+)\/\d{4}/.exec(a.displayDOB || ""), out = {};
  if (h) out.h = `${h[1]}-foot-${h[2]}`; if (a.displayBirthPlace) { const w = a.displayBirthPlace.split(", "), z = w.pop(); if (STATES[z]) out.st = z; out.from = [...w, STATES[z] || z].join(", "); } if (a.displayExperience) out.exp = a.displayExperience; if (r) out.draft = [+r[1], +r[2], +r[3]]; if (b) out.bd = [+b[1], +b[2]]; if (a.age) out.age = a.age;   // the birthday is day first
  if ((a.college || {}).name) out.col = a.college.name;
  out.rk = (((a.statsSummary || {}).statistics) || []).filter((s) => RANKS.test(s.name) && s.rank > 0 && s.rank <= 15).map((s) => [String(s.displayName).toLowerCase(), String(s.displayValue), s.rankDisplayValue || ""]).slice(0, 2);
  return out;
}
// regular season career totals from before today, professional leagues only: { gp: this season's games in them, pts, gl, pass, rush, rec, ptd }
function careerOf(d) {
  const out = {}, cats = (d || {}).categories || [], T = (c, l) => { const i = (c.labels || []).indexOf(l); return i < 0 ? null : num((c.totals || [])[i]); };
  for (const c of cats) {
    const S = c.statistics || [], L = S[S.length - 1], y = L && (L.season || {}).year; if (!L || S.filter((x) => (x.season || {}).year === y).length > 1) { if (L) out.skip = 1; continue; }   // traded this season: the rows overlap
    const i = (c.labels || []).indexOf("GP"); if (i >= 0) { out.gp = Math.max(out.gp || 0, num((L.stats || [])[i]) || 0); out.y = y; }
    if (c.name === "totals") out.pts = T(c, "PTS"); else if (c.name === "passing") { out.pass = T(c, "YDS"); out.ptd = T(c, "TD"); } else if (c.name === "rushing") out.rush = T(c, "YDS"); else if (c.name === "receiving") out.rec = T(c, "YDS");
    else if (/^(center|left-wing|right-wing|defense|forward|skat)/i.test(c.name) && T(c, "G") != null) { out.gl = T(c, "G"); out.pts = T(c, "PTS"); }
  }
  return out.skip ? null : out;
}
// a player's earlier games this season: how many, each number (newest first), the season high, and the last game against today's opponent
async function playerPast(path, id, ev, at) {
  const B = `https://site.api.espn.com/apis/common/v3/sports/${path}/athletes/${id}`, pro = !/college|^soccer/.test(path), [d, bio, car] = await Promise.all([get(B + "/gamelog"), get(B), pro ? get(B + "/stats") : null]);
  const out = { g: 0, bio: bioOf(bio) }; if (!d) return out;
  const all = []; let reg = 0; for (const s of d.seasonTypes || []) { if (/preseason/i.test(s.displayName)) continue; for (const c of s.categories || []) for (const e of c.events || []) { const x = (d.events || {})[e.eventId] || {}; if (String(e.eventId) === ev || !(Date.parse(x.gameDate) < at.when) || !(e.stats || []).length) continue; if (/regular/i.test(s.displayName)) reg++; all.push([e.stats, String(x.gameDate), String((x.opponent || {}).id || "")]); } }
  all.sort((a, b) => (a[1] < b[1] ? 1 : -1)); out.g = all.length; out.hi = {};
  const met = all.find((e) => at.teams.includes(e[2]));
  for (const k in NAMES) { const x = (d.names || []).indexOf(NAMES[k]); if (x < 0) continue; const v = all.map((e) => num(String(e[0][x]).split("-")[0]) || 0); out[k] = v.slice(0, 90); if (v.length) out.hi[k] = Math.max(...v); if (met) { out.met = out.met || { d: day(met[1]) }; out.met[k] = v[all.indexOf(met)]; } }
  // career totals count only when ESPN's season row holds exactly the games before today, so today's numbers are never added twice
  const c = car && careerOf(car); if (c && at.type === 2 && c.gp && c.gp === reg) { delete c.gp; delete c.y; out.car = c; }
  return out;
}
// fills in what this game still lacks: both teams once, and up to `max` stars a time. Returns only what is new, to be saved with the game. at: { when, type, teams }
export async function pastFill(path, ev, teams, stars, have, max, at) {
  const add = { teams: {}, players: {} }, H = have || {}, jobs = [];
  for (const id of teams) if (!(H.teams || {})[id]) jobs.push(teamPast(path, id, teams.find((t) => t !== id), ev, at).then((v) => { add.teams[id] = v; }));
  for (const id of stars.filter((x) => !(H.players || {})[x]).slice(0, jobs.length ? Math.min(2, max) : max)) jobs.push(playerPast(path, id, ev, at).then((v) => { add.players[id] = v; }));   // three requests a player: kept well under the server's limit
  await Promise.all(jobs); return jobs.length ? add : null;
}
export const avgOf = (p, k) => { const a = ((p || {})[k] || []).slice(0, 12); return p && p.g >= 3 && a.length >= 3 ? a.reduce((x, y) => x + y, 0) / a.length : null; };
// "This season before today: 71 receiving yards a game over 15 games, 100 or more in 4 of them; the last 3 games: 88, 41, 102."
export function pastSay(p, k, word, target) {
  const a = (p || {})[k] || []; if (!p || p.g < 3 || a.length < 3) return "";
  const m = Math.round(a.reduce((x, y) => x + y, 0) / a.length), n = target ? a.filter((v) => v >= target).length : 0;
  return ` This season before today: ${m} ${word} a game over ${a.length} games${target ? `, ${target} or more in ${n || "none"} of them` : ""}; the last 3 games: ${a.slice(0, 3).join(", ")}.`;
}
