import { bigGames, cfpGames, teamHex } from "./newswire.js";
import { friendsOf } from "./friends.js";
import { movesOf } from "./moves.js";
// Discover's pick 'em (Web 3.202.0; reworked in 3.204.0, DJ Dec 2, 2026: "Three selections for each game (if it makes sense for
// the sport) - and every user should have the same games and picks to choose from - only the best of the day. Rework the
// scoring as needed, and keep record of user stats and leaderboard").
// The day's list is shared (any phone may read it). The picks and the totals are private since 3.329.0 (DJ, Dec 29, 2026: people see
// only their friends): they live under users/, which the public key can't read, and a phone gets its own cut of them from
// {action: "board"} (boardFor): itself and its accepted friends, with a friend's pick on an unfinished game reduced to a count.
//   newsdeep/play-day-<day>     the day's list, the same for everyone: up to DAY_MAX games from that day's News write-up (Claude's "picks" first, 3.208.0, then the
//       day's theme games, then Claude's previews, then ESPN's next biggest close games until there are five, 3.331.1), each with ESPN's spread, total and what each side pays to win (wa, wh, wd) as they stood when the game went on the
//       list. A line is never changed once it is on the list, so everyone picks against the same number.
//       { v, day, at, games: [{ ev, lg, away, home, aa, ha, ac, hc, ak, hk, ar, hr, start, tv, soc, fav?, pts?, tot?, tag? }], mu }
//       The Game of the day (gotd on slates/<day>) is always one of the five, whatever its spread: gd on the game = why it was picked, gdid on
//       the list = the pick last looked at (4.6.0). No game has gd when the pick was already under way or is in a league Make Picks doesn't have.
//       A Manchester United game is always on the list, as one of the five (4.53.4), with tag "Biggest club in the world" (mu = its event, or "none").
//       College Football Playoff games come first, whatever their spread (po = the day's events, or "none"). Never more than DAY_MAX games.
//       A game moved to another day (slates/moved, 4.75.0) leaves the list and is kept in out: { "<event>": game }. The new day's list takes it from
//       there, with the same spread and total, so the picks made on it still stand. They close at the new start and count for the day it was played.
//   users/play-<Monday>         the week's picks and finals
//       picks: { "<user>|<event>|<kind>": { u, n, ev, lg, k: win|cov|ou (live = a 3.202.0 live call), s, at, st, aa, ha, f?, pts?, t?, w? } }
//              { "<user>|lock|<day>": { u, n, k: "lock", ev, lg, day, at, st } }   that person's lock for the day: picks on that game pay double
//       res:   { "<event>": { a, h, at, st } }   st: when it really started;   the final score, read from ESPN here, never taken from the phone
//   users/play-stats            every finished week's totals per person, so records outlast the week: w: { "<Monday>": { "<user>": {...} } }
// The test account's picks and stats go to users/play-test-..., so checks never show up on the real leaderboard.
// Points are worked out here (scoreWeek, for the stats) and on the phone (204-discover.js, dvScore, for what is on screen):
// keep the two in step.
const PATHS = { nfl: "football/nfl", ncaaf: "football/college-football", nba: "basketball/nba", wnba: "basketball/wnba", ncaam: "basketball/mens-college-basketball",
  ncaaw: "basketball/womens-college-basketball", nhl: "hockey/nhl", mlb: "baseball/mlb", mls: "soccer/usa.1", epl: "soccer/eng.1", ucl: "soccer/uefa.champions",
  uel: "soccer/uefa.europa", laliga: "soccer/esp.1", seriea: "soccer/ita.1", bundesliga: "soccer/ger.1", ligue1: "soccer/fra.1", facup: "soccer/eng.fa" };
const SOCCER = (lg) => /^soccer\//.test(PATHS[lg] || "");
// 3.219.0 (DJ chose "Points by the line", the Bochner Pool scale, so picking a favorite can't pay the same as an underdog):
// a right winner pays 2 (big favorite), 3 (small favorite or toss-up), 4 (small underdog) or 5 (big underdog, or a draw);
// the spread and the total pay 3; most points wins. Games that started before PLAY_NEW were priced on the old scale
// (5 favorite, 10 underdog/spread/total, 25 perfect night) and are read through playOld, here and on the phone (dvWorth).
export const PLAY_PTS = { win: 3, cov: 3, ou: 3, live: 3, sweep: 5, night: 15 }, DAY_MAX = 5, SWEEP_MIN = 3, NIGHT_MIN = 5, PLAY_NEW = "2026-12-06T09:00:00Z";
// DJ, Jan 1, 2027: "Perfect night should be every single pick correct, for a bigger bonus than what it currently is. For the current rule, that should
// still be a boost, but not called perfect night". One bonus a day at most, by the Central day d (n, ok: winners picked and right; all, right: every pick):
// night = NIGHT_MIN or more picks of any kind, all right, from NIGHT_FROM on; sweep = SWEEP_MIN or more winners, all right (the old perfect night, same +5).
// Earlier days keep the points they had. dvBonus in 204-discover.js is the same rule.
export const NIGHT_FROM = "2027-01-01";
export function dayBonus(day, d) {
  if (day >= NIGHT_FROM && d.all >= NIGHT_MIN && d.right === d.all) return "night";
  return d.n >= SWEEP_MIN && d.ok === d.n ? "sweep" : "";
}
export function playWorth(p) {
  if (p.st && p.st < PLAY_NEW) { if (p.k !== "win") return 3; return p.s === "d" ? 5 : Number(p.w) <= 5 ? 2 : 4; }
  return (p.k === "win" ? Number(p.w) : 0) || PLAY_PTS[p.k] || 0;
}

const dayOf = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
// the Monday (Central time) of the week a moment falls in, as YYYY-MM-DD
export function weekKey(ms) {
  const d = new Date(dayOf(ms) + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10);
}

// ESPN's own numbers for one game. The spread and the total come from their own fields: the "details" text is a point spread
// in football and basketball but the moneyline in soccer and hockey ("CHE -160"), which 3.202.0 read as a 160-point spread.
export function lineOf(lg, pc) {
  const o = {}; if (!pc || typeof pc !== "object") return o;
  const half = (n) => Math.round(n * 2) === n * 2, sp = Math.abs(Number(pc.spread)), tot = Number(pc.overUnder);
  const fav = pc.homeTeamOdds && pc.homeTeamOdds.favorite === true ? "h" : pc.awayTeamOdds && pc.awayTeamOdds.favorite === true ? "a" : "";
  if (!SOCCER(lg) && fav && sp > 0 && sp <= 45 && half(sp)) { o.fav = fav; o.pts = sp; }   // soccer has no spread worth the name: a half goal is just "who wins"
  if (tot > 0 && tot <= 400 && half(tot)) o.tot = tot;
  // what picking each side to win pays (DJ: "Still more points for spread than picking winner. Unless picking winner is also
  // basically 50/50"): a clear favorite pays the small prize, an underdog or a toss-up pays the same as the spread
  const ml = (t) => { const n = Number(t && t.moneyLine); return n && Math.abs(n) >= 100 && Math.abs(n) < 100000 ? n : 0; }, ma = ml(pc.awayTeamOdds), mh = ml(pc.homeTeamOdds);
  // 3.219.0: the Bochner Pool's four steps. Its line between big and small is a 3-point NFL spread, about -165 / +140 on
  // the moneyline, which works for every sport; without a moneyline, the spread: 3 in football, 5 in basketball, 1.5 otherwise
  const pay = (m) => (m <= -165 ? 2 : m < 100 ? 3 : m < 140 ? 4 : 5);
  if (ma && mh) { o.wa = pay(ma); o.wh = pay(mh); }
  else if (!SOCCER(lg) && o.fav) { const cut = /football/.test(PATHS[lg] || "") ? 3 : /basketball/.test(PATHS[lg] || "") ? 5 : 1.5, big = o.pts > cut; o.wa = o.fav === "a" ? (big ? 2 : 3) : (big ? 5 : 4); o.wh = o.fav === "h" ? (big ? 2 : 3) : (big ? 5 : 4); }
  if (SOCCER(lg) && o.wa) o.wd = 5;
  return o;
}
async function espnGame(lg, ev) {
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${PATHS[lg]}/summary?event=${ev}`, { cf: { cacheTtl: 20 } }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => null) : null, c = d && d.header && (d.header.competitions || [])[0];
  if (!c) return null;
  const cs = c.competitors || [], A = cs.find((x) => x.homeAway === "away"), H = cs.find((x) => x.homeAway === "home"), st = (c.status || {}).type || {};
  if (!A || !H || !A.team || !H.team) return null;
  return { start: c.date, state: st.state || "", done: st.completed === true, detail: st.shortDetail || st.detail || "", a: String(A.score ?? ""), h: String(H.score ?? ""),
    aa: String(A.team.abbreviation || "").slice(0, 6), ha: String(H.team.abbreviation || "").slice(0, 6),
    an: String(A.team.displayName || "").slice(0, 60), hn: String(H.team.displayName || "").slice(0, 60), ac: teamHex(A.team), hc: teamHex(H.team), line: lineOf(lg, (d.pickcenter || [])[0]) };
}

// one pick against its final: true right, false wrong, null not decided (no final yet, a push, a tie where a tie can't be picked)
export function pickRight(p, res) {
  const r = res && res[p.ev]; if (!r) return null; const a = Number(r.a), h = Number(r.h); if (isNaN(a) || isNaN(h)) return null;
  if (p.k !== "live" && p.st && Date.parse(p.at) >= Date.parse(p.st)) return null;
  if (p.k === "cov") { const m = p.f === "a" ? a - h : h - a; if (m === p.pts) return null; return (m > p.pts) === (p.s === "y"); }
  if (p.k === "ou") { if (a + h === p.t) return null; return (a + h > p.t) === (p.s === "o"); }
  if (a === h) return p.s === "d" ? true : SOCCER(p.lg) ? false : null;
  return (a > h ? "a" : "h") === p.s;
}
// everyone's week: points, right and wrong by kind, and each day's bonus (dayBonus)
export function scoreWeek(doc) {
  const by = {}, res = (doc && doc.res) || {}, all = Object.values((doc && doc.picks) || {}), locks = {};
  // a lock counts when it was set before its game started: every pick that person has on that game pays double
  all.forEach((x) => { if (x && x.k === "lock" && x.ev && x.u && !(x.st && Date.parse(x.at) >= Date.parse(x.st))) locks[x.u + "|" + x.ev] = 1; });
  all.forEach((p) => {
    if (!p || !p.ev || !p.u || p.k === "lock") return;
    const u = by[p.u] || (by[p.u] = { n: p.n || p.u, pts: 0, r: 0, w: 0, win: [0, 0], cov: [0, 0], ou: [0, 0], nights: 0, sweeps: 0, days: {} }), ok = pickRight(p, res), k = p.k === "live" ? "win" : p.k;
    if (ok === true) { u.pts += playWorth(p) * (locks[p.u + "|" + p.ev] ? 2 : 1); u.r++; if (u[k]) u[k][0]++; } else if (ok === false) { u.w++; if (u[k]) u[k][1]++; }
    const dk = dayOf(Date.parse((res[p.ev] || {}).st || p.st || p.at) || 0), d = u.days[dk] || (u.days[dk] = { n: 0, ok: 0, all: 0, right: 0 });
    d.all++; if (ok === true) d.right++; if (p.k === "win") { d.n++; if (ok === true) d.ok++; }
  });
  Object.values(by).forEach((u) => { Object.entries(u.days).forEach(([day, d]) => { const b = dayBonus(day, d); if (b) { u[b + "s"]++; u.pts += PLAY_PTS[b]; } }); delete u.days; });
  return by;
}

// DJ, Dec 2, 2026 (he and Drew are United fans): "If Manchester United is playing, it should ALWAYS be a game of the day for
// everyone and get a tag saying biggest club in the world". Looked up once a day from ESPN's fixtures for the club (team 360)
// in the competitions the app follows. { ev, lg } when they play that Central day, {} when they don't, null when ESPN can't be read.
const UNITED = "360", UNITED_LGS = ["epl", "ucl", "uel", "facup"], UNITED_TAG = "Biggest club in the world";
async function unitedGame(day) {
  let read = 0;
  for (const lg of UNITED_LGS) {
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${PATHS[lg]}/teams/${UNITED}/schedule?fixture=true`, { cf: { cacheTtl: 600 } }).catch(() => null);
    const d = r && r.ok ? await r.json().catch(() => null) : null; if (!d) continue; read++;
    const e = (d.events || []).find((x) => x && x.id && dayOf(Date.parse(x.date) || 0) === day);
    if (e) return { ev: String(e.id), lg };
  }
  return read ? {} : null;
}

// 3.268.6: a pick 'em game should be one people can argue about. Outside the day's theme, a game whose spread is bigger than a
// close game's is left off: more than 10.5 points in football, 9.5 in basketball (no spread in soccer or hockey, so never skipped there)
// 3.331.1: unless the day has too few close games to make five
const PICK_TIGHT = "2026-12-20", LOOKS = 12;
function mismatch(lg, line) {
  const p = Number(line && line.pts) || 0, path = PATHS[lg] || "";
  return /football/.test(path) ? p > 10.5 : /basketball/.test(path) ? p > 9.5 : false;
}

// 4.6.0 (DJ, Dec 29, 2026: "Make sure the game of the day is always part of the picks"): the day's one pick, made by scripts/slates.py after 4 AM
// Central. Only that field is read, not the day's games. null: not picked yet, or couldn't be read. Dec 29's list was already out, so from Dec 30.
const GOTD_FROM = "2026-12-30";
async function gotdOf(env, day) {
  const r = await fetch(DB + "docs?select=gotd:data->gotd&path=eq." + encodeURIComponent("slates/" + day), { headers: dbH(env) }).catch(() => null);
  const p = r && r.ok ? ((await r.json().catch(() => []))[0] || {}).gotd : null;
  return p && (!p.id || p.g) ? p : null;   // g: the game's facts, with ESPN's event number
}

// back down to five (DJ, Jan 1, 2027: "just 5 picks always, never more"): the smallest game nobody has picked and that hasn't started comes off, never one
// that keeps its spot. With none of those, whatever this ask added comes back off, so a pick someone made is never lost
const LG_SIZE = { nfl: 5, ucl: 6, nba: 3, ncaaf: 3, ncaam: 2, nhl: 2, mlb: 2, epl: 4 };   // as in bigGames; the Premier League with a usual pair of sides
async function trim(env, doc, day, now, keeps, was) {
  let picked = null;
  try { const p = NEW + weekKey(Date.parse(day + "T18:00:00Z")); picked = new Set(Object.values(((await readDocs(env, byPath([p])))[p] || {}).picks || {}).map((x) => String((x && x.ev) || ""))); } catch {}   // couldn't read: nothing old comes off
  const size = (g) => (LG_SIZE[g.lg] || 1) + (g.ak && g.hk ? 4 : g.ak || g.hk ? 2 : 0) - (g.pts || 0) / 100;
  const off = picked ? doc.games.filter((g) => was.has(g.ev) && !keeps(g) && !picked.has(g.ev) && Date.parse(g.start) > now).sort((a, b) => size(a) - size(b)) : [];
  const late = doc.games.filter((g) => !was.has(g.ev)).reverse();
  for (const g of off.concat(late)) { if (doc.games.length <= DAY_MAX) break; doc.games = doc.games.filter((x) => x !== g); }
  return !!picked;
}

// Games that moved (moves.js). Off this day's list when they left it, onto it when they came and were on the old day's list. A game that went into
// another week keeps its picks where they are and isn't listed twice. Returns the events to leave alone, and whether the list changed.
async function moveGames(env, doc, day, moves, now, getDoc) {
  const skip = [], out = doc.games.filter((g) => { const m = moves[g.ev]; return m && m.from === day && m.to !== day; }); let changed = false;
  for (const g of out) { const k = Object.assign({}, g); delete k.gd; delete k.gn; delete k.gs; doc.out = Object.assign({}, doc.out, { [g.ev]: k }); changed = true; }
  if (out.length) doc.games = doc.games.filter((g) => !out.includes(g));
  for (const [ev, m] of Object.entries(moves)) {
    if (!m || m.to !== day || !m.from || m.from === day || doc.games.some((g) => g.ev === ev)) continue;
    const was = (await getDoc(env, "newsdeep/play-day-" + m.from)) || {}, old = (was.out || {})[ev] || (was.games || []).find((g) => g.ev === ev); if (!old) continue;
    if (weekKey(Date.parse(m.from + "T18:00:00Z")) !== weekKey(Date.parse(day + "T18:00:00Z"))) { skip.push(ev); continue; }
    if (Date.parse(m.start) > now) { doc.games.push(Object.assign({}, old, { start: m.start, gd: undefined, gn: undefined, gs: undefined })); changed = true; }
  }
  return { skip, changed };
}

// DJ, Jan 2, 2027: "Manchester United game was too early and users won't pick it ... Replace it with the later premier league game". United at Brighton
// (6:30 AM Central) made way for Villa at Bournemouth (11:30), that day only. Picks already made on the old game are left alone and still count.
const SWAP = { day: "2027-01-02", off: "401878728", on: "401878729", lg: "epl", tv: ["NBC", "Peacock"] };

// the day's list: made the first time a phone asks after the morning write-up, then only ever added to
export async function daySlate(env, day, now, { getDoc, putDoc, patchDoc }) {
  const path = "newsdeep/play-day-" + day, doc = (await getDoc(env, path)) || { v: 1, day, at: "", games: [] };
  const old = day === SWAP.day ? doc.games.find((g) => g.ev === SWAP.off) : null;
  if (old && !doc.games.some((g) => g.ev === SWAP.on)) {
    const e = await espnGame(SWAP.lg, SWAP.on);   // couldn't be read, or already started: the list stays as it is
    if (e && e.state === "pre" && Date.parse(e.start) > now) {
      const g = { ev: SWAP.on, lg: SWAP.lg, away: e.an, home: e.hn, aa: e.aa, ha: e.ha, ac: e.ac, hc: e.hc, ak: 0, hk: 0, ar: "", hr: "", start: e.start, tv: SWAP.tv, soc: 1 };
      if (e.line.tot) g.tot = e.line.tot; if (e.line.wa) { g.wa = e.line.wa; g.wh = e.line.wh; if (e.line.wd) g.wd = e.line.wd; } if (g.tot && g.wa) g.lined = 1;
      doc.games = doc.games.filter((x) => x !== old).concat(g).sort((x, y) => Date.parse(x.start) - Date.parse(y.start)); await putDoc(env, path, doc);
    }
  }
  let muNew = false;
  if (!doc.mu) {
    const u = await unitedGame(day);
    if (u) {
      doc.mu = u.ev || "none"; muNew = true;
      const at = u.ev ? doc.games.find((g) => g.ev === u.ev) : null;
      if (at) at.tag = UNITED_TAG;
      else if (u.ev) {
        const e = await espnGame(u.lg, u.ev), st = e ? Date.parse(e.start) || 0 : 0;
        if (!e) { doc.mu = ""; muNew = false; }   // couldn't read the game: try again on the next ask
        else if (e.state === "pre" && st > now) {
          const g = { ev: u.ev, lg: u.lg, away: e.an, home: e.hn, aa: e.aa, ha: e.ha, ac: e.ac, hc: e.hc, ak: 0, hk: 0, ar: "", hr: "", start: e.start, tv: [], soc: 1, tag: UNITED_TAG };
          if (e.line.tot) g.tot = e.line.tot; if (e.line.wa) { g.wa = e.line.wa; g.wh = e.line.wh; if (e.line.wd) g.wd = e.line.wd; } if (g.tot && g.wa) g.lined = 1;
          doc.games.push(g); doc.games.sort((x, y) => Date.parse(x.start) - Date.parse(y.start));
        }
      }
      if (muNew) await putDoc(env, path, doc);
    }
  }
  if (doc.at && now - Date.parse(doc.at) < 4 * 60000) return doc;
  const moves = await movesOf(env, getDoc), mvd = await moveGames(env, doc, day, moves, now, getDoc);
  if (mvd.changed) await putDoc(env, path, doc);
  const full = doc.games.length >= DAY_MAX && doc.games.every((g) => g.lined || Date.parse(g.start) <= now);
  // read on every ask, so a Game of the day changed after the list went out moves the featured spot: every listed game stays
  const gp = day >= GOTD_FROM ? await gotdOf(env, day) : null, pick = gp && (gp.id || "none") !== doc.gdid ? gp : null;
  // DJ, Jan 1, 2027: "this is cfp so all three should be included". BYU at Georgia was left off for its 17.5-point spread. Every College Football
  // Playoff game still to start goes on, whatever its spread. Then, the same day: "Still want just 5 picks always, never more", so they take the place of
  // other games (trim, below), and past five the biggest go on. Looked up once a day, in December and January only
  const po = doc.po ? null : /-(12|01)-/.test(day) ? await cfpGames(day, moves) : [];   // null here: settled already, or ESPN couldn't be read (the next ask tries again)
  if (full && !pick && !po && doc.games.length <= DAY_MAX) return doc;
  const was = new Set(doc.games.map((g) => g.ev));
  const wire = (await getDoc(env, "newsdeep/" + day + "-w-wire")) || {}, have = {}; doc.games.forEach((g) => { have[g.ev] = 1; }); mvd.skip.forEach((ev) => { have[ev] = 1; });
  // 3.208.0: Claude's own five for the day come first (wire.picks, chosen for a mix of sports and leagues); the theme's games and the previews only fill what is left
  // 3.268.6 (DJ, Dec 19: "How are the games for picks chosen? Seem different than explore pages big games of the day ... tighten up"):
  // from Dec 20 on, the theme's games (the big games Explore leads with) come first, then Claude's picks, then the previews, and a game
  // that is not one of the theme's is skipped when its spread says it is a mismatch (mismatch). Days before keep the old order.
  const feat = ((wire.page || {}).feature || {}).games || [], tight = day >= PICK_TIGHT, themed = {}; feat.forEach((g) => { if (g && g.ev) themed[String(g.ev)] = 1; });
  const cands = [].concat(tight ? feat : [], wire.picks || [], tight ? [] : feat, wire.previews || []).filter((g) => g && /^\d{5,12}$/.test(String(g.ev || "")) && PATHS[g.lg]);
  const ctHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "2-digit", hourCycle: "h23" }).format(new Date(now)));
  let looks = po && /-(12|01)-/.test(day) ? 1 : 0;   // one outside request each: at most LOOKS a run, so the whole ask stays under the worker's limit
  for (const g of doc.games) {   // a game that went on the list before its line was posted gets the line once, while it is still to be played
    if (g.lined || Date.parse(g.start) <= now) continue;
    looks++; const e = await espnGame(g.lg, g.ev); if (!e || e.state !== "pre") continue;
    if (e.line.pts && !g.pts) { g.fav = e.line.fav; g.pts = e.line.pts; } if (e.line.tot && !g.tot) { g.tot = e.line.tot; }
    if (e.line.wa && !g.wa) { g.wa = e.line.wa; g.wh = e.line.wh; if (e.line.wd) g.wd = e.line.wd; }
    if ((g.pts || SOCCER(g.lg)) && g.tot && g.wa) g.lined = 1;
  }
  // until the Game of the day is picked, one of the five spots waits for it; from 9 AM the list no longer waits
  const short = () => doc.games.length < DAY_MAX - (day >= GOTD_FROM && !doc.gdid && ctHour < 9 ? 1 : 0), last = [];
  // the spread that keeps a game for last: a mismatch's, or 99 for football and basketball with no spread posted yet. 0: fine now
  const wait = (lg, line) => (!tight ? 0 : mismatch(lg, line) ? Number(line.pts) : /football|basketball/.test(PATHS[lg]) && !(line && line.pts != null) ? 99 : 0);
  // one candidate: checked with ESPN and put on the list. how: "named" (the write-up's), "fill" (the next biggest close game), "last" (whatever is left)
  const add = async (c, how, known) => {
    if (!known && looks >= LOOKS) return;
    if (!known) looks++; const e = known || await espnGame(c.lg, c.ev); if (!e || e.state !== "pre") return;
    const st = Date.parse(e.start) || 0; if (!st || st <= now || dayOf(st) !== day) return;
    const hold = wait(c.lg, e.line);
    if (how === "named" ? tight && !themed[String(c.ev)] && mismatch(c.lg, e.line) : how === "fill" && hold) { last.push({ c, e, sp: hold }); return; }
    const S = (v, n) => String(v == null ? "" : v).slice(0, n), g = { ev: String(c.ev), lg: c.lg, away: S(c.away || e.an, 60), home: S(c.home || e.hn, 60), aa: S(c.aa || e.aa, 8), ha: S(c.ha || e.ha, 8), ac: S(c.ac, 7), hc: S(c.hc, 7),
      ak: Number(c.ak) || 0, hk: Number(c.hk) || 0, ar: S(c.ar, 12), hr: S(c.hr, 12), start: e.start, tv: (Array.isArray(c.tv) ? c.tv : []).slice(0, 2).map((x) => S(x, 24)) };
    if (SOCCER(c.lg)) g.soc = 1; if (e.line.pts) { g.fav = e.line.fav; g.pts = e.line.pts; } if (e.line.tot) g.tot = e.line.tot;
    if (e.line.wa) { g.wa = e.line.wa; g.wh = e.line.wh; if (e.line.wd) g.wd = e.line.wd; }
    if ((g.pts || g.soc) && g.tot && g.wa) g.lined = 1;
    doc.games.push(g);
  };
  // the Game of the day goes on first, and even when five are already up (it was picked late)
  if (pick) {
    const c = pick.g || {}, find = () => doc.games.find((g) => g.ev === String(c.ev || "")), can = pick.id && c.ev && PATHS[c.lg]; let read = true;
    if (can && !find()) { looks++; const e = await espnGame(c.lg, c.ev); if (e) { have[c.ev] = 1; await add(c, "gotd", e); } else read = false; }   // ESPN couldn't be read: the next ask tries again
    if (read) { doc.games.forEach((g) => { delete g.gd; delete g.gn; delete g.gs; }); const g = can && find(); if (g) { g.gd = pick.why || "pick"; if (c.note) g.gn = String(c.note).slice(0, 120); if (c.stage) g.gs = String(c.stage).slice(0, 60); } doc.gdid = pick.id || "none"; }   // gn, gs: what the game is (its name and round), for the reason shown
  }
  // the games that always keep their spot: the Game of the day, United, and the playoff games
  const must = new Set(String(doc.po || "").split(" ").concat((po || []).map((c) => c.ev))), keeps = (g) => !!(g.gd || g.tag || must.has(g.ev));
  if (po) {
    const size = (c) => c.w - (c.sp || 0) / 100, cap = DAY_MAX - (!doc.gdid && ctHour < 9 ? 1 : 0); let read = true;   // ranks and TV, a tie to the closer spread; a spot waits for the Game of the day
    for (const c of po.filter((c) => !have[c.ev] && c.status === "not started" && Date.parse(c.start) > now).sort((a, b) => size(b) - size(a))) {
      if (doc.games.filter(keeps).length >= cap) { if (cap < DAY_MAX) read = false; break; }
      looks++; const e = await espnGame(c.lg, c.ev); if (!e) { read = false; continue; }
      have[c.ev] = 1; await add(c, "playoff", e);
    }
    if (read) doc.po = po.map((c) => c.ev).join(" ") || "none";
  }
  if (doc.games.length > DAY_MAX && !(await trim(env, doc, day, now, keeps, was)) && po) delete doc.po;   // the picks couldn't be read: the next ask tries the playoff games again
  // DJ, Dec 29, 2026 (picked "Both Make Picks and Suggestions" on a card): the day's big games, the same list Explore shows (slates/big,
  // scripts/slates.py), come before the write-up's. Only once today's list is settled. A lopsided one, or a football or basketball game
  // with no spread yet, waits (add's "fill"), so it goes on only when nothing closer is left
  const bd = day >= GOTD_FROM && short() ? (((await getDoc(env, "slates/big")) || {}).days || {})[day] : null;
  for (const g of (bd && bd.set && bd.games) || []) {
    if (!short() || looks >= LOOKS) break;
    if (!g.ev || have[g.ev] || !PATHS[g.league]) continue; have[g.ev] = 1;
    await add({ ev: g.ev, lg: g.league, away: g.away, home: g.home, aa: g.awayAbbr, ha: g.homeAbbr, ac: g.awayColor, hc: g.homeColor, ak: g.awayRank, hk: g.homeRank, ar: g.awayRecord, hr: g.homeRecord, tv: g.tv }, "fill");
  }
  for (const c of cands) {
    if (!short() || looks >= LOOKS - DAY_MAX) break;   // keeps enough looks for the games that fill in below
    if (have[c.ev]) continue; have[c.ev] = 1; await add(c, "named");
  }
  // 3.331.1 (DJ, Dec 29: "Unless there truly isn't 5 games for picks, let's do 5"): two of the write-up's five were mismatches, and nothing took
  // their place. A short list now fills with ESPN's next biggest close games (bigGames), once the write-up has named its picks or from 9 AM Central
  // (3.220.0: the list never waits on Claude). Only when no close game is left, and from 9 AM so the day's spreads are up, do the games
  // held back go on, smallest spread first. If ESPN failed on any league they wait for the next ask, as a closer game may be there.
  if (short() && ((wire.picks || []).length || ctHour >= 9)) {
    const big = await bigGames(day, now, moves).catch(() => Object.assign([], { failed: true }));
    const pool = big.filter((c) => {
      if (have[c.ev] || dayOf(Date.parse(c.start)) !== day) return false;
      const hold = wait(c.lg, { pts: c.sp }); if (hold) last.push({ c, sp: hold }); return !hold;
    });
    // the biggest first, but each game a league already has on the list counts 3 against its next one, so five picks aren't all one league, and every 5
    // points of spread count 1, so of two games about the same size the closer one goes on
    const size = (c) => c.w - (SOCCER(c.lg) ? 0 : (c.sp || 0) / 5) - 3 * doc.games.filter((g) => g.lg === c.lg).length;
    while (short() && pool.length) {
      if (looks >= LOOKS) { big.failed = true; break; }   // out of looks: the next ask carries on
      let i = 0; pool.forEach((c, j) => { if (size(c) > size(pool[i])) i = j; });
      await add(pool.splice(i, 1)[0], "fill");
    }
    if (ctHour >= 9 && !big.failed) for (const x of last.sort((a, b) => a.sp - b.sp)) { if (!short()) break; await add(x.c, "last", x.e); }
  }
  doc.games.sort((x, y) => Date.parse(x.start) - Date.parse(y.start));
  doc.at = new Date(now).toISOString(); await putDoc(env, path, doc);   // saved even when nothing changed, so the next ask within four minutes is answered from the copy
  return doc;
}

// ---- who sees what (3.329.0) ----
// one person's cut of a week and of the totals. names: id -> name for the people they may see (themselves included).
// A friend's pick on a game with no final keeps only its kind and day, so open counts and perfect nights still add up.
// due: finished-looking games nobody has marked yet, without saying who picked them, so any phone can ask for the final.
export function boardFor(week, stats, meId, names, now) {
  const res = (week && week.res) || {}, picks = {}, due = {}, w = {}; let n = 0;
  Object.entries((week && week.picks) || {}).forEach(([k, x]) => {
    if (!x || !x.u || !x.ev) return;
    if (x.k !== "lock" && !res[x.ev] && Date.parse(x.st) < now - 2 * 36e5) due[x.ev] = { ev: x.ev, lg: x.lg, st: x.st };
    if (!names[x.u]) return;
    if (x.u === meId || res[x.ev]) { picks[k] = Object.assign({}, x, { n: names[x.u] }); return; }
    if (x.k === "lock") return;
    n++; picks[x.u + "|hid" + n + "|" + x.k] = { u: x.u, n: names[x.u], ev: "hid" + n, k: x.k, st: dayOf(Date.parse(x.st || x.at) || 0) + "T18:00:00Z", hid: 1 };
  });
  Object.entries((stats && stats.w) || {}).forEach(([wk, by]) => { const o = {}; Object.keys(by || {}).forEach((id) => { if (names[id]) o[id] = Object.assign({}, by[id], { n: names[id] }); }); w[wk] = o; });
  return { doc: { v: 1, wk: (week && week.wk) || "", res, picks, due: Object.values(due).slice(0, 12) }, stats: { v: 1, w } };
}

// ---- the documents, and their move from newsdeep/ (readable by anyone) to users/ (3.329.0) ----
const DB = "https://xpkzcdaawaqiqgwkkwst.supabase.co/rest/v1/", OLD = "newsdeep/play-", NEW = "users/play-", MOVE = "users/play-move";
const dbH = (env) => ({ apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET });
// path -> document; throws when the read itself failed, so "couldn't read" is never taken for "isn't there"
async function readDocs(env, q) {
  const r = await fetch(DB + "docs?select=path,data&" + q, { headers: dbH(env) }); if (!r.ok) throw new Error("read " + r.status);
  const out = {}; (await r.json()).forEach((x) => { out[x.path] = x.data || {}; }); return out;
}
const byPath = (paths) => "path=in.(" + paths.map((p) => encodeURIComponent('"' + p + '"')).join(",") + ")";
// add to a document without ever clearing what is in it (makes it when it isn't there)
async function mergeIn(env, path, data) {
  const r = await fetch(DB + "rpc/mirror_doc", { method: "POST", headers: Object.assign({ "content-type": "application/json" }, dbH(env)), body: JSON.stringify({ p_path: path, p_data: data, p_merge: true }) });
  if (!r.ok) throw new Error("save " + r.status);
}
const holds = (o, n) => ["picks", "res", "w"].every((f) => Object.keys((o && o[f]) || {}).every((k) => n && n[f] && n[f][k]));
let moved = false;
// Step 1: copy every old document to users/ and check each entry arrived. Step 2, five minutes later (a pick may still have gone
// to the old place while the new version was going out): bring over anything newer, check again, then empty the old ones.
// Any failure throws, and the request is refused, so nobody picks into a half-moved week.
async function moveOld(env, now, putDoc) {
  if (moved) return;
  const mv = (await readDocs(env, byPath([MOVE])))[MOVE]; if (mv && mv.done) { moved = true; return; }
  if (mv && now - Date.parse(mv.at) < 5 * 6e4) return;
  const old = await readDocs(env, "path=like." + encodeURIComponent(OLD + "*") + "&path=not.like." + encodeURIComponent(OLD + "day-*"));
  const names = Object.keys(old).filter((p) => !old[p].moved), to = (p) => NEW + p.slice(OLD.length);
  if (!names.length && mv) { await mergeIn(env, MOVE, { done: new Date(now).toISOString() }); moved = true; return; }
  const read = async () => (names.length ? readDocs(env, byPath(names.map(to))) : {});
  if (!mv) for (const p of names) await mergeIn(env, to(p), old[p]);
  else {
    const have = await read(), late = Date.parse(mv.at) - 12e4;
    for (const p of names) {
      const add = {}; ["picks", "res"].forEach((f) => Object.entries(old[p][f] || {}).forEach(([k, x]) => { if (Date.parse(x && x.at) > late && !((have[to(p)] || {})[f] || {})[k]) (add[f] = add[f] || {})[k] = x; }));
      if (Object.keys(add).length) await mergeIn(env, to(p), add);
    }
  }
  const got = await read(), bad = names.filter((p) => (mv ? !got[to(p)] : !holds(old[p], got[to(p)]))); if (bad.length) throw new Error("move check " + bad.length);
  if (!mv) { await mergeIn(env, MOVE, { at: new Date(now).toISOString(), n: names.length }); return; }
  for (const p of names.slice(0, 10)) { const r = await putDoc(env, p, { v: 1, moved: true }); if (!r.ok) throw new Error("empty " + r.status); }
}

export async function playRoute(req, env, { json, whoIs, getDoc, putDoc, patchDoc }) {
  let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
  if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
  const now = Date.now(), test = me.id === "tester", pre = NEW + (test ? "test-" : ""), pathOf = (wk) => pre + wk;
  const ready = async (path, body) => { if (!(await getDoc(env, path))) await mergeIn(env, path, body); };
  try { await moveOld(env, now, putDoc); } catch (e) { if (p.action !== "slate") return json({ error: "Picks are being moved. Try again in a minute.", why: String((e && e.message) || e).slice(0, 80) }, 503); }

  // the day's list of games, the same for everyone
  if (p.action === "slate") { const doc = await daySlate(env, dayOf(now), now, { getDoc, putDoc, patchDoc });  return json({ ok: true, n: doc.games.length }); }

  // what this person may see of a week: themselves and their friends (3.329.0)
  if (p.action === "board") {
    const wk = String(p.wk || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(wk)) return json({ error: "bad week" }, 400);
    let d; try { d = await readDocs(env, byPath(["users/registry", "users/owner", "users/friends", pathOf(wk), pre + "stats"])); } catch { return json({ error: "Couldn't read the picks" }, 502); }
    // friendsOf is the one rule for who sees whom, shared with Watching too (worker/friends.js)
    const names = Object.assign(friendsOf(d["users/registry"], d["users/owner"], d["users/friends"], me.id), { [me.id]: String(me.name || me.id).split(" ")[0].slice(0, 20) });
    return json(Object.assign({ ok: true, wk }, boardFor(d[pathOf(wk)], d[pre + "stats"], me.id, names, now)));
  }

  const ev = String(p.ev || ""), lg = String(p.lg || "");
  if (!/^\d{5,12}$/.test(ev) || !PATHS[lg]) return json({ error: "That game can't be played yet" }, 400);

  if (p.action === "pick") {
    const kind = String(p.kind || ""), side = String(p.side || ""), day = String(p.day || "");
    if (!/^(win|cov|ou)$/.test(kind) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return json({ error: "bad pick" }, 400);
    const list = (await getDoc(env, "newsdeep/play-day-" + day)) || {}, sg = (list.games || []).find((x) => x.ev === ev && x.lg === lg);
    if (!sg) return json({ error: "That game isn't on today's list" }, 400);
    const okSide = kind === "win" ? (sg.soc ? /^(a|h|d)$/ : /^(a|h)$/) : kind === "cov" ? /^(y|n)$/ : /^(o|u)$/;
    if (!okSide.test(side) || (kind === "cov" && !(sg.pts > 0 && sg.fav)) || (kind === "ou" && !(sg.tot > 0))) return json({ error: "That pick isn't open for this game" }, 400);
    const g = await espnGame(lg, ev); if (!g) return json({ error: "Couldn't check that game. Try again." }, 502);
    const st = Date.parse(g.start) || 0;
    if (g.state !== "pre" || (st && now >= st)) return json({ error: "That game has started, so picks are closed" }, 409);
    const e = { u: me.id, n: String(me.name || me.id).split(" ")[0].slice(0, 20), ev, lg, k: kind, s: side, at: new Date(now).toISOString(), st: g.start, aa: g.aa, ha: g.ha, an: g.an, hn: g.hn };  // names since 3.333.0: the past picks cards draw each team's logo
    if (kind === "cov") { e.f = sg.fav; e.pts = sg.pts; } if (kind === "ou") e.t = sg.tot;   // the list's line, never the phone's
    if (kind === "win") e.w = (side === "a" ? sg.wa : side === "h" ? sg.wh : sg.wd || 5) || PLAY_PTS.win;
    const wk = weekKey(now), path = pathOf(wk); await ready(path, { v: 1, wk, picks: {}, res: {} });
    const r = await patchDoc(env, path, "picks", { [me.id + "|" + ev + "|" + kind]: e });
    return r.ok ? json({ ok: true, wk, pick: e }) : json({ error: "Couldn't save " + r.status }, 502);
  }

  // the lock: one game a day whose picks pay double. It can move until the locked game starts.
  if (p.action === "lock") {
    const day = String(p.day || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return json({ error: "bad lock" }, 400);
    const list = (await getDoc(env, "newsdeep/play-day-" + day)) || {}, sg = (list.games || []).find((x) => x.ev === ev && x.lg === lg);
    if (!sg) return json({ error: "That game isn't on today's list" }, 400);
    const wk = weekKey(now), path = pathOf(wk), key = me.id + "|lock|" + day; await ready(path, { v: 1, wk, picks: {}, res: {} });
    const cur = (((await getDoc(env, path)) || {}).picks || {})[key];
    if (cur && cur.st && now >= Date.parse(cur.st) && Date.parse(cur.at) < Date.parse(cur.st)) return json({ error: "Your lock is on a game that has started" }, 409);
    if (p.on === false) { if (!cur || cur.ev !== ev) return json({ ok: true }); const r = await patchDoc(env, path, "picks", null, [key]); return r.ok ? json({ ok: true }) : json({ error: "Couldn't save " + r.status }, 502); }
    const g = await espnGame(lg, ev); if (!g) return json({ error: "Couldn't check that game. Try again." }, 502);
    const st = Date.parse(g.start) || 0; if (g.state !== "pre" || (st && now >= st)) return json({ error: "That game has started, so it can't be locked" }, 409);
    const r = await patchDoc(env, path, "picks", { [key]: { u: me.id, n: String(me.name || me.id).split(" ")[0].slice(0, 20), k: "lock", ev, lg, day, at: new Date(now).toISOString(), st: g.start } });
    return r.ok ? json({ ok: true }) : json({ error: "Couldn't save " + r.status }, 502);
  }

  // a finished game's score, so everyone's picks on it can be marked, and the week's totals kept. Any signed-in phone may ask; the score is ESPN's.
  if (p.action === "settle") {
    const wk = String(p.wk || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(wk) || (wk !== weekKey(now) && wk !== weekKey(now - 7 * 864e5))) return json({ error: "bad week" }, 400);
    const g = await espnGame(lg, ev); if (!g) return json({ error: "Couldn't check that game" }, 502);
    if (g.state !== "post" || !g.done || g.a === "" || g.h === "") return json({ ok: true, done: false });
    const path = pathOf(wk); await ready(path, { v: 1, wk, picks: {}, res: {} });
    const r = await patchDoc(env, path, "res", { [ev]: { a: g.a, h: g.h, at: new Date(now).toISOString(), st: g.start } });
    if (!r.ok) return json({ error: "Couldn't save " + r.status }, 502);
    const week = await getDoc(env, path), sp = pre + "stats";
    if (week) { await ready(sp, { v: 1, w: {} }); await patchDoc(env, sp, "w", { [wk]: scoreWeek(week) }); }
    return json({ ok: true, done: true });
  }
  return json({ error: "bad request" }, 400);
}
