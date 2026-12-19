import { bigGames } from "./newswire.js";
// Discover's pick 'em (Web 3.202.0; reworked in 3.204.0, DJ Dec 2, 2026: "Three selections for each game (if it makes sense for
// the sport) - and every user should have the same games and picks to choose from - only the best of the day. Rework the
// scoring as needed, and keep record of user stats and leaderboard").
// Three shared documents, all readable by every phone without a passcode read of anyone's own data:
//   newsdeep/play-day-<day>     the day's list, the same for everyone: up to DAY_MAX games from that day's News write-up (Claude's "picks" first, 3.208.0, then the
//       day's theme games, then Claude's previews), each with ESPN's spread, total and what each side pays to win (wa, wh, wd) as they stood when the game went on the
//       list. A line is never changed once it is on the list, so everyone picks against the same number.
//       { v, day, at, games: [{ ev, lg, away, home, aa, ha, ac, hc, ak, hk, ar, hr, start, tv, soc, fav?, pts?, tot?, tag? }], mu }
//       A Manchester United game is always on the list, over and above DAY_MAX, with tag "Biggest club in the world" (mu = its event, or "none").
//   newsdeep/play-<Monday>      the week's picks and finals
//       picks: { "<user>|<event>|<kind>": { u, n, ev, lg, k: win|cov|ou (live = a 3.202.0 live call), s, at, st, aa, ha, f?, pts?, t?, w? } }
//              { "<user>|lock|<day>": { u, n, k: "lock", ev, lg, day, at, st } }   that person's lock for the day: picks on that game pay double
//       res:   { "<event>": { a, h, at } }   the final score, read from ESPN here, never taken from the phone
//   newsdeep/play-stats         every finished week's totals per person, so records outlast the week: w: { "<Monday>": { "<user>": {...} } }
// The test account's picks and stats go to newsdeep/play-test-..., so checks never show up on the real leaderboard.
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
export const PLAY_PTS = { win: 3, cov: 3, ou: 3, live: 3, night: 5 }, DAY_MAX = 5, NIGHT_MIN = 3, PLAY_NEW = "2026-12-06T09:00:00Z";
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
    an: String(A.team.displayName || "").slice(0, 60), hn: String(H.team.displayName || "").slice(0, 60), ac: /^[0-9a-f]{6}$/i.test(A.team.color || "") ? "#" + A.team.color : "", hc: /^[0-9a-f]{6}$/i.test(H.team.color || "") ? "#" + H.team.color : "", line: lineOf(lg, (d.pickcenter || [])[0]) };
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
// everyone's week: points, right and wrong by kind, and perfect nights (NIGHT_MIN or more winners in a day, all of them right)
export function scoreWeek(doc) {
  const by = {}, res = (doc && doc.res) || {}, all = Object.values((doc && doc.picks) || {}), locks = {};
  // a lock counts when it was set before its game started: every pick that person has on that game pays double
  all.forEach((x) => { if (x && x.k === "lock" && x.ev && x.u && !(x.st && Date.parse(x.at) >= Date.parse(x.st))) locks[x.u + "|" + x.ev] = 1; });
  all.forEach((p) => {
    if (!p || !p.ev || !p.u || p.k === "lock") return;
    const u = by[p.u] || (by[p.u] = { n: p.n || p.u, pts: 0, r: 0, w: 0, win: [0, 0], cov: [0, 0], ou: [0, 0], nights: 0, days: {} }), ok = pickRight(p, res), k = p.k === "live" ? "win" : p.k;
    if (ok === true) { u.pts += playWorth(p) * (locks[p.u + "|" + p.ev] ? 2 : 1); u.r++; if (u[k]) u[k][0]++; } else if (ok === false) { u.w++; if (u[k]) u[k][1]++; }
    if (p.k === "win") { const dk = dayOf(Date.parse(p.st || p.at) || 0), d = u.days[dk] || (u.days[dk] = { n: 0, ok: 0 }); d.n++; if (ok === true) d.ok++; }
  });
  Object.values(by).forEach((u) => { Object.values(u.days).forEach((d) => { if (d.n >= NIGHT_MIN && d.ok === d.n) { u.nights++; u.pts += PLAY_PTS.night; } }); delete u.days; });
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
const PICK_TIGHT = "2026-12-20";
function mismatch(lg, line) {
  const p = Number(line && line.pts) || 0, path = PATHS[lg] || "";
  return /football/.test(path) ? p > 10.5 : /basketball/.test(path) ? p > 9.5 : false;
}

// the day's list: made the first time a phone asks after the morning write-up, then only ever added to
export async function daySlate(env, day, now, { getDoc, putDoc }) {
  const path = "newsdeep/play-day-" + day, doc = (await getDoc(env, path)) || { v: 1, day, at: "", games: [] };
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
  const full = doc.games.filter((g) => !g.tag).length >= DAY_MAX && doc.games.every((g) => g.lined || Date.parse(g.start) <= now);
  if (full || (doc.at && now - Date.parse(doc.at) < 4 * 60000)) return doc;
  const wire = (await getDoc(env, "newsdeep/" + day + "-w-wire")) || {}, have = {}; doc.games.forEach((g) => { have[g.ev] = 1; });
  // 3.208.0: Claude's own five for the day come first (wire.picks, chosen for a mix of sports and leagues); the theme's games and the previews only fill what is left
  // 3.268.6 (DJ, Dec 19: "How are the games for picks chosen? Seem different than explore pages big games of the day ... tighten up"):
  // from Dec 20 on, the theme's games (the big games Explore leads with) come first, then Claude's picks, then the previews, and a game
  // that is not one of the theme's is skipped when its spread says it is a mismatch (mismatch). Days before keep the old order.
  const feat = ((wire.page || {}).feature || {}).games || [], tight = day >= PICK_TIGHT, themed = {}; feat.forEach((g) => { if (g && g.ev) themed[String(g.ev)] = 1; });
  let cands = [].concat(tight ? feat : [], wire.picks || [], tight ? [] : feat, wire.previews || []).filter((g) => g && /^\d{5,12}$/.test(String(g.ev || "")) && PATHS[g.lg]);
  // 3.220.0 (DJ, Dec 9: "Where are the picks for today?"): the write-up failed all morning and the list stayed empty. From 9 AM
  // Central, a day whose write-up has named no picks fills from ESPN's own biggest games (bigGames), so the list never waits on Claude
  const ctHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "2-digit", hourCycle: "h23" }).format(new Date(now)));
  if (!(wire.picks || []).length && ctHour >= 9 && doc.games.filter((g) => !g.tag).length < DAY_MAX) cands = cands.concat(await bigGames(day, now).catch(() => []));
  let changed = false;
  for (const g of doc.games) {   // a game that went on the list before its line was posted gets the line once, while it is still to be played
    if (g.lined || Date.parse(g.start) <= now) continue;
    const e = await espnGame(g.lg, g.ev); if (!e || e.state !== "pre") continue;
    if (e.line.pts && !g.pts) { g.fav = e.line.fav; g.pts = e.line.pts; changed = true; } if (e.line.tot && !g.tot) { g.tot = e.line.tot; changed = true; }
    if (e.line.wa && !g.wa) { g.wa = e.line.wa; g.wh = e.line.wh; if (e.line.wd) g.wd = e.line.wd; changed = true; }
    if ((g.pts || SOCCER(g.lg)) && g.tot && g.wa) g.lined = 1;
  }
  for (const c of cands) {
    if (doc.games.filter((g) => !g.tag).length >= DAY_MAX) break; if (have[c.ev]) continue; have[c.ev] = 1;
    const e = await espnGame(c.lg, c.ev); if (!e || e.state !== "pre") continue;
    const st = Date.parse(e.start) || 0; if (!st || st <= now || dayOf(st) !== day) continue;
    if (tight && !themed[String(c.ev)] && mismatch(c.lg, e.line)) continue;
    const S = (v, n) => String(v == null ? "" : v).slice(0, n), g = { ev: String(c.ev), lg: c.lg, away: S(c.away, 60), home: S(c.home, 60), aa: S(c.aa || e.aa, 8), ha: S(c.ha || e.ha, 8), ac: S(c.ac, 7), hc: S(c.hc, 7),
      ak: Number(c.ak) || 0, hk: Number(c.hk) || 0, ar: S(c.ar, 12), hr: S(c.hr, 12), start: e.start, tv: (Array.isArray(c.tv) ? c.tv : []).slice(0, 2).map((x) => S(x, 24)) };
    if (SOCCER(c.lg)) g.soc = 1; if (e.line.pts) { g.fav = e.line.fav; g.pts = e.line.pts; } if (e.line.tot) g.tot = e.line.tot;
    if (e.line.wa) { g.wa = e.line.wa; g.wh = e.line.wh; if (e.line.wd) g.wd = e.line.wd; }
    if ((g.pts || g.soc) && g.tot && g.wa) g.lined = 1;
    doc.games.push(g); changed = true;
  }
  doc.games.sort((x, y) => Date.parse(x.start) - Date.parse(y.start));
  doc.at = new Date(now).toISOString(); await putDoc(env, path, doc);   // saved even when nothing changed, so the next ask within four minutes is answered from the copy
  return doc;
}

export async function playRoute(req, env, { json, whoIs, getDoc, putDoc, patchDoc }) {
  let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
  if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
  const now = Date.now(), test = me.id === "tester", pre = "newsdeep/play-" + (test ? "test-" : ""), pathOf = (wk) => pre + wk;
  const ready = async (path, body) => { if (!(await getDoc(env, path))) await putDoc(env, path, body); };

  // the day's list of games, the same for everyone
  if (p.action === "slate") { const doc = await daySlate(env, dayOf(now), now, { getDoc, putDoc }); return json({ ok: true, n: doc.games.length }); }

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
    const e = { u: me.id, n: String(me.name || me.id).split(" ")[0].slice(0, 20), ev, lg, k: kind, s: side, at: new Date(now).toISOString(), st: g.start, aa: g.aa, ha: g.ha };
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
    const r = await patchDoc(env, path, "res", { [ev]: { a: g.a, h: g.h, at: new Date(now).toISOString() } });
    if (!r.ok) return json({ error: "Couldn't save " + r.status }, 502);
    const week = await getDoc(env, path), sp = pre + "stats";
    if (week) { await ready(sp, { v: 1, w: {} }); await patchDoc(env, sp, "w", { [wk]: scoreWeek(week) }); }
    return json({ ok: true, done: true });
  }
  return json({ error: "bad request" }, 400);
}
