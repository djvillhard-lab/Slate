// The PDC World Darts Championship (Web 4.29.0, DJ, Dec 31, 2026: "I want to add it to slate"). GET /api/darts
// Answers { ms: [match] }: every match from Dec 28 on, in playing order, with results as they come in.
// ESPN's feeds have no darts at all (checked Dec 31, 2026), so the order of play
// is kept here by hand (sources: PDC order of play as printed by Sky Sports, Alexandra Palace and Flashscore) and results are read
// from Wikipedia's page for the tournament through its free public API. Winners move into the next round by themselves.
// Since 4.35.0 the live score comes from Bzzoiro (below), with that page as the backup and for averages.
// Nothing is guessed: a score that isn't on that page yet is left out. Next year: a new PAGE, PLAYERS and MATCHES
// (and DARTS_DAYS in src/app/167-darts.js).
import { RECAP } from "./darts-recap.js";
const PAGE = "2027 PDC World Darts Championship";
const PLAYERS = { // name, country (ESPN's flag file), seed
  littler: ["Luke Littler", "eng", 1], veen: ["Gian van Veen", "ned", 2], humphries: ["Luke Humphries", "eng", 4], gerwen: ["Michael van Gerwen", "ned", 6],
  smith: ["Ross Smith", "eng", 7], bunting: ["Stephen Bunting", "eng", 10], schindler: ["Martin Schindler", "ger", 12], anderson: ["Gary Anderson", "sco", 18],
  wattimena: ["Jermaine Wattimena", "ned", 20], cross: ["Rob Cross", "eng", 24], zonneveld: ["Niels Zonneveld", "ned", 26], joyce: ["Ryan Joyce", "eng", 27],
  gilding: ["Andrew Gilding", "eng", 28], springer: ["Niko Springer", "ger", 30], gurney: ["Daryl Gurney", "nir", 31], soutar: ["Alan Soutar", "sco"],
  crabtree: ["Cam Crabtree", "eng"], leung: ["Man Lok Leung", "hkg"], chisnall: ["Dave Chisnall", "eng"], hopp: ["Max Hopp", "ger"],
  barneveld: ["Raymond van Barneveld", "ned"], greaves: ["Beau Greaves", "eng"], dekker: ["Cor Dekker", "nor"], self: ["Archie Self", "eng"],
  hood: ["Justin Hood", "eng"], edhouse: ["Ritchie Edhouse", "eng"],
};
const NEED = { r3: 4, r4: 4, qf: 5, sf: 6, f: 7 };  // sets to win
// [id, round, start (UTC), player or "w:<match>" for its winner, the same, result when it was already in, the match it follows].
// Only a session's first start is announced; a later match's time is about when it should start.
export const MATCHES = [
  ["a1", "r3", "2026-12-28T12:30Z", "soutar", "springer", [4, 1]], ["a2", "r3", "2026-12-28T14:00Z", "self", "gilding", [2, 4], "a1"], ["a3", "r3", "2026-12-28T15:30Z", "hood", "anderson", [1, 4], "a2"],
  ["a4", "r3", "2026-12-28T19:00Z", "smith", "zonneveld", [4, 1]], ["a5", "r3", "2026-12-28T20:15Z", "humphries", "edhouse", [4, 0], "a4"], ["a6", "r3", "2026-12-28T21:30Z", "veen", "gurney", [3, 4], "a5"],
  ["b1", "r3", "2026-12-29T12:30Z", "crabtree", "leung", [4, 2]], ["b2", "r3", "2026-12-29T14:00Z", "hopp", "chisnall", [2, 4], "b1"], ["b3", "r3", "2026-12-29T15:30Z", "bunting", "barneveld", [4, 1], "b2"],
  ["b4", "r3", "2026-12-29T19:00Z", "gerwen", "joyce", [2, 4]], ["b5", "r4", "2026-12-29T20:15Z", "greaves", "cross", [2, 4], "b4"], ["b6", "r4", "2026-12-29T21:30Z", "littler", "dekker", [4, 1], "b5"],
  ["c1", "r4", "2026-12-30T12:30Z", "soutar", "crabtree", [4, 3]], ["c2", "r4", "2026-12-30T14:00Z", "gilding", "schindler", [4, 3], "c1"], ["c3", "r4", "2026-12-30T15:30Z", "gurney", "anderson", [0, 4], "c2"],
  ["c4", "r4", "2026-12-30T19:00Z", "smith", "bunting", [4, 2]], ["c5", "r4", "2026-12-30T20:15Z", "humphries", "wattimena", [4, 1], "c4"], ["c6", "r4", "2026-12-30T21:30Z", "joyce", "chisnall", [4, 3], "c5"],
  ["q1", "qf", "2027-01-01T12:45Z", "soutar", "joyce"], ["q2", "qf", "2027-01-01T14:30Z", "anderson", "smith", null, "q1"],
  ["q3", "qf", "2027-01-01T19:15Z", "humphries", "gilding"], ["q4", "qf", "2027-01-01T21:00Z", "littler", "cross", null, "q3"],
  // which semi-final goes first isn't announced; the order on Wikipedia's page wins once both pairs are on it (below)
  ["s1", "sf", "2027-01-02T19:30Z", "w:q1", "w:q2"], ["s2", "sf", "2027-01-02T21:15Z", "w:q4", "w:q3", null, "s1"],
  ["f1", "f", "2027-01-03T20:00Z", "w:s2", "w:s1"],
];

const flat = (s) => s.replace(/&ndash;|&#8211;|[–—−]/g, "-").replace(/&nbsp;|&#160;/g, " ").replace(/<[^>]*>/g, " ").replace(/\{\{(?:snd|dash|ndash|en dash)\}\}/gi, "-").replace(/'{2,}|[[\]{}|]/g, " ").replace(/\s+/g, " ");
const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// the page's table rows, plain text. Each match is one row: {{PDCFlag|player|avg=}}, {{dart score|4|1}}, the other player, then a
// {{dart score}} per set. A row ends with its table, so the bracket and the text after the last one are never read as a match
export function wikiRows(text) {
  return String(text || "").replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "").split(/\n\s*\|-/).slice(1)
    .map((r) => fold(flat(r.split(/\n\s*\|\}/)[0].slice(0, 2000).replace(/\{\{\s*dart score\s*\|\s*(\d+)\s*\|\s*(\d+)[^}]*\}\}/gi, " $1-$2 "))));
}
// one match from those rows: sets won, averages and each set's legs, from a's side. null when the page has no score for it
export function findMatch(rows, a, b, need) {
  const A = fold(a), B = fold(b); let none = null;
  // the match tables come first; the page's later lists (highest averages) can name both players too, so the first row with a score wins
  for (let n = 0; n < rows.length; n++) {
    const r = rows[n], i = r.indexOf(A), j = r.indexOf(B); if (i < 0 || j < 0) continue;
    const all = [...r.matchAll(/(?<![\d.])(\d) ?- ?(\d)(?![\d.])/g)], lo = Math.min(i, j), hi = Math.max(i, j);
    const k = all.findIndex((m) => m.index > lo && m.index < hi), out = { row: n };
    if (k < 0) { none = none || out; continue; }
    const m = all[k], turn = (x) => (i < j ? x : [x[1], x[0]]), sc = [Number(m[1]), Number(m[2])];
    if (Math.max(...sc) > need || Math.min(...sc) >= need) { none = none || out; continue; }
    out.sc = turn(sc);
    const av = (s) => { const v = (/(?<![\d.])(\d{2,3}\.\d{1,2})(?!\d)/.exec(s) || [])[1]; return v ? Number(v) : null; };
    const avg = [av(r.slice(0, m.index)), av(r.slice(m.index))]; if (avg[0] && avg[1]) out.avg = turn(avg);
    const sets = all.slice(k + 1).map((x) => turn([Number(x[1]), Number(x[2])]));
    // each set's legs, only when they add up to the score
    if (sets.length === sc[0] + sc[1] && [0, 1].every((s) => sets.filter((x) => x[s] > x[1 - s]).length === out.sc[s])) out.sets = sets;
    return out;
  }
  return none;
}

// everyone who has played this year, by name: the player in each match row's {{PDCFlag|name|...}} (4.34.0)
export function fieldList(text) {
  const by = {};
  for (const m of String(text || "").matchAll(/\{\{\s*PDCFlag\s*\|([^|{}]+)/gi)) { const n = flat(m[1]).trim(); if (/^\p{L}[\p{L}'’.-]*( [\p{L}'’.-]+)+$/u.test(n) && n.length < 40) by[fold(n)] = by[fold(n)] || n; }
  // the same player written two ways on the page
  delete by["william o’connor"]; if (by["rob owen"]) delete by["robert owen"];
  return Object.values(by);
}

// this set's legs, only while the set is still going: at three legs it's won, and the source can keep showing it after the sets have moved on, or
// before they do (4.53.7, DJ: "don't want the one liner to contradict the score shown"). The deciding set is won by two clear legs, or at six
export function legsOn(l, sc, need) {
  const hi = Math.max(...l), gap = Math.abs(l[0] - l[1]), last = sc[0] === need - 1 && sc[1] === need - 1;
  return hi < 3 || (last && hi < 6 && gap < 2);
}
// by = live scores by pair of players (liveRead); base = the last good answer, for when the page can't be read
export function dartsList(text, by2, base) {
  const rows = wikiRows(text), by = {}, ms = [];
  const who = (p) => {
    if (p[1] !== ":") return p;
    const m = by[p.slice(2)]; return m && m.over ? (m.sc[0] > m.sc[1] ? m.k[0] : m.k[1]) : null;
  };
  // "Soutar or Joyce" until that match is over
  const tbd = (p) => { const m = by[p.slice(2)] || {}; return m.k && m.k[0] && m.k[1] ? m.k.map((k) => PLAYERS[k][0].split(" ").slice(1).join(" ")).join(" or ") : "Winner of semi-final " + p.slice(-1); };
  for (const [id, rd, t, a, b, done, after] of MATCHES) {
    const k = [who(a), who(b)], nm = k[0] && k[1] ? k.map((x) => PLAYERS[x][0]) : null;
    let f = nm ? findMatch(rows, nm[0], nm[1], NEED[rd]) : null;
    if (nm && !rows.length && base) { const o = base.find((x) => x.id === id && x.seen && x.p[0].n === nm[0] && x.p[1].n === nm[1]); if (o) f = { row: -1, sc: o.sc, avg: o.avg, sets: o.sets }; }
    const m = { id, rd, t: t.replace("Z", ":00Z"), need: NEED[rd], k, sc: done || (f && f.sc) || null, row: f ? f.row : -1, found: !!(f && f.sc) };
    if (after) m.after = after;
    if (f && f.avg) m.avg = f.avg;
    if (f && f.sets) m.sets = f.sets;
    // the live score, when it's at least as far along as the page's
    const lv = nm && by2 && by2[pairKey(nm[0], nm[1])], ls = lv && nm.map((x) => lv.s[fold(x)]);
    if (ls && Math.max(...ls) <= m.need && Math.min(...ls) < m.need && (!m.sc || ls[0] + ls[1] >= m.sc[0] + m.sc[1])) {
      if (m.sets && ls[0] + ls[1] > m.sc[0] + m.sc[1]) delete m.sets;
      m.sc = ls; m.lv = 1; const lg = lv.l && nm.map((x) => lv.l[fold(x)]); if (lg && Math.max(...ls) < m.need && legsOn(lg, ls, m.need)) m.legs = lg;
    }
    m.over = !!m.sc && Math.max(...m.sc) === m.need;
    m.p = [a, b].map((p, i) => (k[i] ? { n: PLAYERS[k[i]][0], c: PLAYERS[k[i]][1], s: PLAYERS[k[i]][2] || 0 } : { n: tbd(p), c: "", s: 0 }));
    by[id] = m; ms.push(m);
  }
  const s1 = by.s1, s2 = by.s2;
  if (s1.row >= 0 && s2.row >= 0 && s2.row < s1.row) {
    [s1.t, s2.t] = [s2.t, s1.t]; delete s2.after; s1.after = "s2"; ms.splice(ms.indexOf(s1), 2, s2, s1);
  }
  // seen = the page has this match's score too (a check that the reading works)
  ms.forEach((m) => { if (m.found) m.seen = 1; delete m.found; delete m.k; delete m.row; });
  return ms;
}

// ---- the PDC world rankings (Order of Merit) for the Standings page (4.30.0, DJ: "Pull in world darts (PDC) to standings page") ----
// Wikipedia's "PDC Order of Merit" page, the table headed Rank, Change, Player, Earnings: prize money over two years
const FLAGS = { England: "eng", Scotland: "sco", Wales: "wal", "Northern Ireland": "nir", Ireland: "irl", "Republic of Ireland": "irl", Netherlands: "ned", Germany: "ger", Belgium: "bel", Australia: "aus", Austria: "aut", Poland: "pol",
  "Czech Republic": "cze", Czechia: "cze", Sweden: "swe", Croatia: "cro", Hungary: "hun", "United States": "usa", Canada: "can", Latvia: "lat", Lithuania: "ltu", "South Africa": "rsa", Philippines: "phi", Japan: "jpn", Switzerland: "sui",
  Portugal: "por", Spain: "esp", France: "fra", Denmark: "den", "New Zealand": "nzl", "Hong Kong": "hkg", Finland: "fin", Norway: "nor" };
export function rankList(html) {
  const t = String(html || "").split(/<table/i).slice(1).map((x) => x.split(/<\/table>/i)[0]).filter((x) => /Rank/.test(x) && /Player/.test(x) && /Earnings/.test(x))[0];
  if (!t) return null;
  const plain = (x) => x.replace(/<sup[\s\S]*?<\/sup>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]*>/g, " ").replace(/&#160;|&nbsp;/g, " ").replace(/&#163;|&pound;/g, "£").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
  const rows = [];
  for (const tr of t.split(/<tr/i).slice(1)) {
    const td = tr.split(/<t[dh]\b/i).slice(1).map((x) => x.slice(x.indexOf(">") + 1)); if (td.length < 4) continue;
    const k = td.findIndex((x) => /£/.test(plain(x))); if (k < 2) continue;
    const r = Number(plain(td[0]).replace(/[^\d]/g, "")), n = plain(td[k - 1]), e = (/£[\d,]+/.exec(plain(td[k])) || [])[0]; if (!r || !n || !e) continue;
    const alt = (/alt="([^"]*)"/.exec(td[k - 1]) || [])[1] || (/title="([^"]*)"/.exec(td[k - 1]) || [])[1] || "";
    const mv = k > 2 ? td[1] : "", by = Number((/\d+/.exec(plain(mv)) || [])[0]) || 0, m = /Increase|▲/i.test(mv) ? by : /Decrease|▼/i.test(mv) ? -by : 0;
    rows.push({ r, n, e, m, c: FLAGS[alt] || "" });
  }
  const all = plain(String(html)), asOf = (/as of (\d{1,2} [A-Z][a-z]+ \d{4})/i.exec(all) || [])[1] || "";
  return rows.length > 9 ? { rows, asOf } : null;
}

// ---- live scores (4.35.0): Bzzoiro's free account, which DJ picked and signed up for on Dec 31 (the key is the Cloudflare secret DARTS_KEY) ----
// It gives 100 reads a day, counted from midnight UTC. So one answer is kept in Supabase (darts/live) for every phone, a new read
// happens only when someone has Slate open during play, and what's left is spread over the play still to come that day
const BZ = "https://sports.bzzoiro.com/darts/api/v2/", LIVE_DOC = "darts/live", KEEP_BACK = 10;
const pairKey = (a, b) => [fold(a), fold(b)].sort().join("|");
// one Bzzoiro match -> sets won and this set's legs by player name; null when its numbers can't be a darts score
export function bzMatch(x) {
  const a = ((x || {}).player1 || {}).name, b = ((x || {}).player2 || {}).name; if (!a || !b) return null;
  const n = (v) => (Number.isInteger(v) && v >= 0 && v < 10 ? v : null), st = x.status, sa = n(x.player1_sets), sb = n(x.player2_sets);
  if (st !== "live" && st !== "finished") return null;
  if (st === "finished" && (sa === null || sb === null || sa === sb)) return null;
  const out = { st, s: { [fold(a)]: sa || 0, [fold(b)]: sb || 0 } }, la = n(x.player1_legs), lb = n(x.player2_legs);
  if (st === "live" && la !== null && lb !== null) out.l = { [fold(a)]: la, [fold(b)]: lb };
  return out;
}
// how long to wait until the next read: the minutes of play left today over the reads left. A session runs from its first start to about 105 minutes after its last
export function liveGap(ms, now, left) {
  const day = new Date(now).toISOString().slice(0, 10), ses = [];
  ms.filter((m) => m.t.slice(0, 10) === day).forEach((m) => { const t = Date.parse(m.t); if (m.after && ses.length) ses[ses.length - 1][1] = t; else ses.push([t, t]); });
  const mins = ses.reduce((n, s) => n + Math.max(0, s[1] + 105 * 60000 - Math.max(now, s[0])), 0) / 60000, n = left - KEEP_BACK;
  return n <= 0 ? 1800000 : Math.min(600000, Math.max(55000, Math.max(mins, 30) * 60000 / n));
}
// the match being played: the first with no result whose start has come, or whose match before it is over
export function nowOn(ms, now) {
  return ms.filter((m) => {
    const t = Date.parse(m.t), b = m.after && ms.find((x) => x.id === m.after);
    return !m.over && m.p[0].c && m.p[1].c && now < t + 4 * 3600000 && (b && b.over ? now > t - 3600000 : now > t - 120000) && !(b && !b.over && now < Date.parse(b.t) + 4 * 3600000);
  })[0] || null;
}
async function liveRead(env, h, text, base, on, now) {
  const doc = (await h.get(LIVE_DOC)) || {}, day = new Date(now).toISOString().slice(0, 10), by = doc.by || {}, ids = doc.ids || {};
  const ms = dartsList(text, by, base), cur = nowOn(ms, now), res = { by, at: doc.at || "", any: Object.keys(by).length > 0 };
  if (!on || !cur || !env.DARTS_KEY || now < (doc.next || 0)) return res;
  let left = doc.day === day && Number.isInteger(doc.left) ? doc.left : 100; if (left <= 2) return res;
  // claimed first, so two phones opening Slate together don't both read
  await h.put(LIVE_DOC, Object.assign({}, doc, { by, ids, day, left, next: now + 55000 }));
  let wait = 0;
  const ask = async (path) => {
    const r = await fetch(BZ + path, { headers: { authorization: "Token " + env.DARTS_KEY.trim(), "user-agent": "SlateSportsApp/4 (sports scores)" }, signal: AbortSignal.timeout(8000) });
    const q = /r=(\d+)/.exec(r.headers.get("ratelimit") || ""); left = q ? Number(q[1]) : left - 1;
    if (r.status === 429) wait = Math.max(60000, 1000 * Number(r.headers.get("retry-after") || 1800));
    return r.ok ? r.json() : null;
  };
  const take = (x) => { const v = bzMatch(x); if (v) { by[pairKey(x.player1.name, x.player2.name)] = v; res.any = true; } return !!v; };
  const k = pairKey(cur.p[0].n, cur.p[1].n); let got = false;
  try {
    if (!ids[k]) { // the day's list gives each match its number, and the scores so far
      const l = await ask("matches/?date_from=2027-01-01&date_to=2027-01-03&limit=20");
      ((l || {}).results || []).forEach((x) => { if (x.player1 && x.player2) { ids[pairKey(x.player1.name, x.player2.name)] = x.id; if (take(x)) got = true; } });
    }
    if (ids[k] && !wait) { const x = await ask("matches/" + ids[k] + "/"); if (x && x.id === ids[k]) { got = true; take(x); } }
  } catch (e) { /* no answer: the next try is after the usual wait */ }
  if (got) res.at = new Date(now).toISOString();
  await h.put(LIVE_DOC, { by, ids, day, left, at: res.at, next: now + (wait || liveGap(ms, now, left)) });
  return res;
}
const stamp = (res, secs) => { res.headers.set("cache-control", "public, max-age=" + secs); return res; };

// ---- a player's page (4.36.0, DJ: "Allow selecting players names and seeing their player page") ----
// everything the tournament page lists for the year, first round on: { no, p: [name, name], sc, avg }. The match number gives the round
export function allMatches(text) {
  const out = [], seen = {};
  String(text || "").replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "").split(/\n\s*\|-/).slice(1).forEach((r) => {
    r = r.split(/\n\s*\|\}/)[0].slice(0, 2000);
    const f = [...r.matchAll(/\{\{\s*PDCFlag\s*\|([^{}]*)\}\}/gi)], d = /\{\{\s*dart score\s*\|\s*(\d+)\s*\|\s*(\d+)/i.exec(r), no = Number((/'{3}\s*(\d{1,3})\s*'{3}/.exec(r) || [])[1]) || 0;
    if (f.length !== 2 || !d || d.index < f[0].index || d.index > f[1].index) return;
    const p = f.map((m) => flat(m[1].split("|")[0]).trim().replace("’", "'")), k = pairKey(p[0], p[1]); if (seen[k]) return; seen[k] = 1;
    const av = f.map((m) => Number((/avg\s*=\s*(\d{2,3}\.\d{1,2})/.exec(m[1]) || [])[1]) || 0), m = { no, p, sc: [Number(d[1]), Number(d[2])] };
    if (av[0] && av[1]) m.avg = av;
    out.push(m);
  });
  return out;
}
// the facts box on a darts player's Wikipedia page; null when the page isn't about a darts player
export function playerBox(html) {
  const t = (/<table[^>]*class="[^"]*infobox[\s\S]*?<\/table>/i.exec(String(html || "")) || [])[0]; if (!t || !/darts/i.test(t)) return null;
  const plain = (x) => x.replace(/<sup[\s\S]*?<\/sup>|<style[\s\S]*?<\/style>|<span[^>]*display:\s*none[^>]*>[\s\S]*?<\/span>/gi, "").replace(/<br\s*\/?>|<\/li>|<\/div>/gi, ", ").replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n))).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&[a-z]+;/g, " ")
    .replace(/\(\s*\d{4}-\d\d-\d\d\s*\)/g, "").replace(/\s+/g, " ").replace(/\s+([,)])/g, "$1").replace(/\(\s+/g, "(").replace(/(,\s*)+/g, ", ").replace(/" ?([^"]*?) ?"/g, "“$1”").replace(/“ /g, "“").replace(/ ”/g, "”").replace(/ :/g, ":").replace(/^[, )]+|[, ]+$/g, "");
  const by = {}, best = []; let sec = "";
  t.split(/<tr/i).slice(1).forEach((r) => {
    const th = /<th[^>]*>([\s\S]*?)<\/th>/i.exec(r), td = /<td[^>]*>([\s\S]*?)<\/td>/i.exec(r), a = th ? plain(th[1]) : "", v = td ? plain(td[1]).slice(0, 160) : "";
    if (a && !v) sec = a; else if (a && v) { if (/PDC (premier|major)/i.test(sec)) best.push([a, v]); else if (!by[a.toLowerCase()]) by[a.toLowerCase()] = v; }
  });
  const g = (re) => { const k = Object.keys(by).find((x) => re.test(x)); return k ? by[k] : ""; };
  return { nick: g(/^nickname/).replace(/[“”"]/g, ""), born: g(/^born/), home: g(/^home ?town/), since: g(/since/), hand: g(/laterality/), darts: g(/^darts$/), music: g(/walk-on/), best: best.slice(0, 14) };
}
// ---- what the card's one-liners are made from (4.37.0) ----
// World Championships before this one, from each player's Wikipedia page (checked Dec 31, 2026): w = titles, was = an earlier quarter-final.
// An empty entry = never past the last 16 before. Next year: everyone who reaches the quarter-finals
const BEFORE = { littler: { w: [2025, 2026] }, humphries: { w: [2024] }, anderson: { w: [2015, 2016] }, cross: { w: [2018] }, joyce: { was: 2019 }, soutar: {}, smith: {}, gilding: {} }, YEAR = 2027;
// p.t = the titles; p.f = this year's run before the match: n matches, l sets lost, av best average and against whom, top = the best of
// anyone still in, up = the highest seed they beat, solo = the only unseeded player left. From the page; the last good answer's when it can't be read
export function addFacts(ms, text, base) {
  const all = allMatches(text), id = {}, seed = {}, same = (a, b) => fold(a) === fold(b);
  Object.entries(PLAYERS).forEach(([k, p]) => { id[fold(p[0])] = k; seed[fold(p[0])] = p[2] || 0; });
  const late = ms.filter((m) => /^(qf|sf|f)$/.test(m.rd));
  const run = (n, m) => {
    const o = m.p.find((p) => !same(p.n, n)).n, here = all.find((x) => x.p.some((y) => same(y, n)) && x.p.some((y) => same(y, o))), past = all.filter((x) => x.no && x.p.some((y) => same(y, n)) && (!here || x.no < here.no));
    const f = { n: past.length, l: 0 };
    past.forEach((x) => {
      const i = same(x.p[0], n) ? 0 : 1, v = x.p[1 - i], s = seed[fold(v)] || 0, me = seed[fold(n)] || 99; f.l += x.sc[1 - i];
      if (x.avg && (!f.av || x.avg[i] > f.av[0])) f.av = [x.avg[i], v];
      if (s && s < me && (!f.up || s < f.up[0])) f.up = [s, v];
    });
    return f;
  };
  // a round counts only with every earlier match on the page (four before a quarter-final)
  const need = { qf: 4, sf: 5, f: 6 };
  late.forEach((m) => m.p.forEach((p) => {
    if (!p.c) return; const t = BEFORE[id[fold(p.n)]]; if (t) p.t = Object.assign({ now: YEAR }, t);
    if (m.p[0].c && m.p[1].c && all.length) { const f = run(p.n, m); if (f.n === need[m.rd]) p.f = f; }
    if (!p.f && base) { const b = base.find((x) => x.id === m.id), q = b && b.p.find((x) => x.n === p.n); if (q && q.f) p.f = q.f; }
  }));
  ["qf", "sf", "f"].forEach((rd) => {
    const ps = late.filter((m) => m.rd === rd).flatMap((m) => m.p); if (!ps.length || ps.some((p) => !p.f)) return;
    const hi = Math.max(...ps.map((p) => (p.f.av ? p.f.av[0] : 0))), un = ps.filter((p) => !p.s);
    ps.forEach((p) => { delete p.f.top; delete p.f.solo; if (p.f.av && p.f.av[0] === hi) p.f.top = 1; if (un.length === 1 && un[0] === p && ps.length > 2) p.f.solo = 1; });
  });
  return ms;
}

async function playerFacts(n) {
  let why = "";
  for (const page of [n, n + " (darts player)"]) {
    const w = await wiki(page, "text", "&section=0"); if (!w.text) { why = w.why; if (/429|no answer/.test(why)) return { why }; continue; }
    const b = playerBox(w.text); if (b) return { b, page };
  }
  return { b: {}, none: true, why };
}

async function wiki(page, prop, more) {
  try {
    const r = await fetch("https://en.wikipedia.org/w/api.php?action=parse&prop=" + prop + "&format=json&formatversion=2&redirects=1&page=" + encodeURIComponent(page) + (more || ""),
      { headers: { "user-agent": "SlateSportsApp/4 (sports scores)" } });
    const text = r.ok ? (((await r.json()) || {}).parse || {})[prop] || "" : "";
    return { text, why: text ? "" : "status " + r.status };
  } catch (e) { return { text: "", why: "no answer" }; }
}
// ---- past meetings of a match's two players (4.42.0), for its quick look and matchup page ----
// Bzzoiro's archive, in the order Slate lists the players. Read once for each match from the quarter-finals on, before it ends
// (so the match itself is never counted), then kept in Supabase; it uses the same 100 reads a day and leaves the live scores the last 20
const MEET_DOC = "darts/h2h";
export function meetOf(x, p) {
  const a = fold(((x || {}).player1 || {}).name || ""), b = fold(((x || {}).player2 || {}).name || ""), k = fold(p[0]) === a && fold(p[1]) === b ? [1, 2] : fold(p[0]) === b && fold(p[1]) === a ? [2, 1] : null;
  const int = (v) => Number.isInteger(v) && v >= 0 && v < 200; if (!k || !int(x.total_matches) || !int(x.player1_wins) || !int(x.player2_wins)) return null;
  const last = (Array.isArray(x.recent_matches) ? x.recent_matches : []).filter((r) => r && /^\d{4}-\d\d-\d\d/.test(r.date) && int(r.player1_sets) && int(r.player2_sets)).sort((q, r) => (q.date < r.date ? 1 : -1)).slice(0, 5)
    .map((r) => ({ d: r.date.slice(0, 10), t: String((r.tournament || {}).name || "").slice(0, 60), r: String(r.round_name || "").slice(0, 30), sc: k.map((i) => r["player" + i + "_sets"]) }));
  return { n: x.total_matches, w: k.map((i) => x["player" + i + "_wins"]), last };
}
async function meetRead(env, h, id) {
  const doc = (await h.get(MEET_DOC)) || {}, by = doc.by || {}; if (by[id] && (by[id].n !== undefined || Date.now() < (by[id].next || 0))) return by[id];
  const w = await wiki(PAGE, "wikitext"), m = dartsList(w.text).find((x) => x.id === id); if (!m || m.over || !m.p[0].c || !m.p[1].c || !env.DARTS_KEY) return null;
  const lv = (await h.get(LIVE_DOC)) || {}; if (lv.day === new Date().toISOString().slice(0, 10) && lv.left <= 20) return null;
  const p = m.p.map((x) => x.n), k = pairKey(p[0], p[1]), ids = Object.assign({}, lv.ids, doc.ids); let why = "";
  await h.put(MEET_DOC, { ids, by: Object.assign({}, by, { [id]: { next: Date.now() + 3600000 } }) });  // claimed: a failed read is tried again after an hour
  const ask = async (path) => {
    const r = await fetch(BZ + path, { headers: { authorization: "Token " + env.DARTS_KEY.trim(), "user-agent": "SlateSportsApp/4 (sports scores)" }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) why = "status " + r.status; return r.ok ? r.json() : null;
  };
  try {
    if (!ids[k]) (((await ask("matches/?date_from=2027-01-01&date_to=2027-01-03&limit=20")) || {}).results || []).forEach((x) => { if (x.player1 && x.player2) ids[pairKey(x.player1.name, x.player2.name)] = x.id; });
    const got = ids[k] && meetOf(await ask("matches/" + ids[k] + "/h2h/"), p), out = got ? Object.assign({ p }, got) : { next: Date.now() + 3600000, why: why || "no answer" };
    await h.put(MEET_DOC, { ids, by: Object.assign({}, by, { [id]: out }) }); return out;
  } catch (e) { return { why: "no answer" }; }
}

// ---- everyone's world ranking (4.47.0, DJ: "Include world rankings by players, including in match previews showing who players beat to get there") ----
// Wikipedia's table stops at 32, so this is the whole PDC list from the same free account as the live scores: one read a day at most,
// kept in Supabase for every phone. The last good list stands in until a read works
const RANKS_DOC = "darts/ranks3";
export function ranksOf(x) {
  const seen = {}, rows = (Array.isArray((x || {}).results) ? x.results : []).filter((r) => r && Number.isInteger(r.position) && r.position > 0 && r.position < 1000 && r.player && typeof r.player.name === "string")
    .sort((a, b) => a.position - b.position).filter((r) => { const k = fold(r.player.name); return seen[k] ? false : (seen[k] = 1); }).map((r) => ({ r: r.position, n: r.player.name.slice(0, 50), e: Number(r.prize_money) > 0 ? "£" + Math.round(Number(r.prize_money)).toLocaleString("en-GB") : "" }));
  return rows.length > 32 ? rows : null;
}
async function ranksRead(env, h) {
  const doc = (await h.get(RANKS_DOC)) || {}, now = Date.now(); if (doc.rows && now - doc.at < 86400000 || now < (doc.next || 0) || !env.DARTS_KEY) return doc;
  const lv = (await h.get(LIVE_DOC)) || {}; if (lv.day === new Date(now).toISOString().slice(0, 10) && lv.left <= 20) return doc;
  const next = now + 3600000; await h.put(RANKS_DOC, Object.assign({}, doc, { next }));
  try {
    const r = await fetch(BZ + "rankings/?limit=200", { headers: { authorization: "Token " + env.DARTS_KEY.trim(), "user-agent": "SlateSportsApp/4 (sports scores)" }, signal: AbortSignal.timeout(8000) });
    const rows = r.ok ? ranksOf(await r.json()) : null; if (!rows) return Object.assign({}, doc, { why: "status " + r.status });
    const out = { rows, at: now }; await h.put(RANKS_DOC, out); return out;
  } catch (e) { return doc; }
}

// { rows, by: world ranking by folded name }; kept 6 hours at the edge so the scores' minute-by-minute answers don't read Supabase for it
async function ranksGet(ctx, h, env) {
  const c = caches.default, key = new Request("https://slate.cache/darts/ranks3"); let d = null;
  try { const hit = await c.match(key); d = hit ? await hit.json() : null; } catch (e) { /* read it */ }
  if (!d) { try { d = await ranksRead(env, h); } catch (e) { d = {}; } ctx.waitUntil(c.put(key, stamp(h.json({ rows: d.rows || [], at: d.at || 0 }), d.rows ? 21600 : 600))); }
  const by = {}; (d.rows || []).forEach((x) => { by[fold(x.n)] = x.r; }); return { rows: d.rows || [], at: d.at || 0, by };
}
// the rankings page: today's list with Wikipedia's spelling and flags; Move = against Wikipedia's official list (the Nov 29 one the seeds came from)
export function rankMerge(off, now) {
  if (!now.rows.length) return off;
  const was = {}, flag = {}; off.rows.forEach((x) => { was[fold(x.n)] = x; }); Object.values(PLAYERS).forEach((p) => { flag[fold(p[0])] = p; });
  return { asOf: off.asOf, live: new Date(now.at).toISOString(), rows: now.rows.slice(0, 128).map((x) => { const k = fold(x.n), o = was[k], p = flag[k] || []; return { r: x.r, n: o ? o.n : p[0] || x.n, e: o ? o.e : "", m: o ? o.r - x.r : 0, c: o ? o.c : p[1] || "" }; }) };
}
// ---- betting lines (4.56.0, DJ, Jan 1: "Add betting lines for darts"): the match winner prices of ONE sportsbook, by name, from the same free
// account as the live scores. Read when someone opens a match that hasn't started, every half hour at most; the last one before it starts stays
const ODDS_DOC = "darts/odds1", BOOKS = ["Betway", "Unibet", "888Sport", "Bwin"];
// { bk: the book, p: both decimal prices in our order, up: when that price was read }; null without a real price for both players
export function oddsOf(x, p) {
  const a = fold((x || {}).player1_name || ""), b = fold((x || {}).player2_name || ""), k = fold(p[0]) === a && fold(p[1]) === b ? [1, 2] : fold(p[0]) === b && fold(p[1]) === a ? [2, 1] : null; if (!k) return null;
  for (const bk of BOOKS) {
    const o = (Array.isArray(x.bookmakers) ? x.bookmakers : []).find((y) => y && y.bookmaker === bk), v = o && k.map((i) => Number(o["odds_player" + i]));
    if (v && v.every((n) => n > 1 && n < 1000) && !isNaN(Date.parse(o.updated_at))) return { bk, p: v, up: new Date(o.updated_at).toISOString() };
  }
  return null;
}
async function oddsRead(env, h, id) {
  const now = Date.now(), doc = (await h.get(ODDS_DOC)) || {}, by = doc.by || {}, had = by[id]; if (had && now < had.next) return had;
  const lv = (await h.get(LIVE_DOC)) || {}, w = await wiki(PAGE, "wikitext"), m = dartsList(w.text, lv.by).find((x) => x.id === id);
  if (!m || m.sc || now > Date.parse(m.t) || !m.p[0].c || !m.p[1].c || !env.DARTS_KEY || (lv.day === new Date(now).toISOString().slice(0, 10) && lv.left <= 20)) return had || null;
  const n = m.p.map((x) => x.n), k = pairKey(n[0], n[1]), ids = Object.assign({}, lv.ids, doc.ids), out = Object.assign({}, had, { next: now + 1800000 }), save = () => h.put(ODDS_DOC, { ids, by: Object.assign({}, by, { [id]: out }) });
  await save();   // claimed first, so two phones don't both read
  const ask = async (path) => {
    const r = await fetch(BZ + path, { headers: { authorization: "Token " + env.DARTS_KEY.trim(), "user-agent": "SlateSportsApp/4 (sports scores)" }, signal: AbortSignal.timeout(8000) });
    out.st = r.status; return r.ok ? r.json() : null;
  };
  if (!ids[k]) (((await ask("matches/?date_from=2027-01-01&date_to=2027-01-03&limit=20")) || {}).results || []).forEach((x) => { if (x.player1 && x.player2) ids[pairKey(x.player1.name, x.player2.name)] = x.id; });
  const got = ids[k] && oddsOf(await ask("matches/" + ids[k] + "/odds/"), n); if (got) Object.assign(out, got, { n });
  await save(); return out;
}
// Results: one read of Wikipedia a minute at most while a session is on, else every 10 minutes; the rankings (?v=rank) every 6 hours.
// Shared by every phone. Wikipedia turns shared servers away now and then (429), so the last good answer is kept (results a day,
// rankings a week) and stands in until the next read works
export async function dartsRoute(url, ctx, h, env) {
  const v = url.searchParams.get("v");
  if (v === "recap") return stamp(h.json(RECAP), 600);   // the World Darts page's recap (4.47.0)
  if (v === "meet") { // two players' past meetings (4.42.0)
    const id = String(url.searchParams.get("id") || ""); if (!/^(q[1-4]|s[12]|f1)$/.test(id)) return h.json({ error: "Which match?" }, 400);
    const c = caches.default, key = new Request("https://slate.cache/darts/meet1/" + id), hit = await c.match(key); if (hit) return hit;
    let x = null; try { x = await meetRead(env, h, id); } catch (e) { /* no answer */ }
    const out = x && x.n !== undefined ? x : { why: (x || {}).why || "none" };
    ctx.waitUntil(c.put(key, stamp(h.json(out), out.why ? 600 : 86400))); return stamp(h.json(out), 60);
  }
  if (v === "odds") {
    const id = String(url.searchParams.get("id") || ""); if (!/^(q[1-4]|s[12]|f1)$/.test(id)) return h.json({ error: "Which match?" }, 400);
    const c = caches.default, key = new Request("https://slate.cache/darts/odds1/" + id), hit = await c.match(key); if (hit) return hit;
    let x = null; try { x = await oddsRead(env, h, id); } catch (e) { /* no answer */ }
    const out = x && x.p ? { n: x.n, bk: x.bk, p: x.p, up: x.up } : { why: (x && x.st && x.st !== 200 && "status " + x.st) || "none" };
    ctx.waitUntil(c.put(key, stamp(h.json(out), 300))); return stamp(h.json(out), 60);
  }
  if (v === "all" || v === "player") { // this year's results (10 minutes), or one player's facts (a day); the last good answer stands in for a week
    const n = String(url.searchParams.get("n") || "").trim(); if (v === "player" && (n.length > 40 || !/^\p{L}[\p{L}'.-]*( [\p{L}'.-]+){1,4}$/u.test(n))) return h.json({ error: "Which player?" }, 400);
    const c = caches.default, k = "https://slate.cache/darts/" + v + "4/" + (v === "player" ? encodeURIComponent(fold(n)) : ""), key = new Request(k), good = new Request(k + "/good"), hit = await c.match(key); if (hit) return hit;
    let out = null, why = "";
    if (v === "all") { const w = await wiki(PAGE, "wikitext"), ms = allMatches(w.text); why = w.why; if (ms.length) { const rk = (await ranksGet(ctx, h, env)).by; ms.forEach((m) => { m.r = m.p.map((n) => rk[fold(n)] || 0); }); out = { ms }; } }
    else { const x = await playerFacts(n); why = x.why; if (x.b) out = Object.assign({ n }, x.b, x.none ? { none: true } : { page: x.page }); }
    const ok = !!out; if (ok) { out.at = new Date().toISOString(); ctx.waitUntil(c.put(good, stamp(h.json(out), 604800))); }
    else { const last = (await c.match(good)) || (await c.match(new Request(k.replace("4/", "3/") + "/good"))); out = last ? await last.json() : { ms: [], why: why || "nothing found" }; }
    ctx.waitUntil(c.put(key, stamp(h.json(out), !ok ? 60 : v === "all" ? 600 : 86400))); return stamp(h.json(out), 60);
  }
  const rank = v === "rank", id = rank ? "rank4" : "v9";
  const cache = caches.default, key = new Request("https://slate.cache/darts/" + id), good = new Request("https://slate.cache/darts/good-" + id);
  const kept = await cache.match(key); if (kept) return kept;
  const w = await wiki(rank ? "PDC Order of Merit" : PAGE, rank ? "text" : "wikitext"), now = Date.now();
  let out = null, why = w.why;
  if (w.text) {
    if (rank) { out = rankList(w.text); if (!out) why = "no table"; }
    else { const ms = addFacts(dartsList(w.text), w.text); out = { ms, live: true, read: ms.filter((m) => m.seen).length, field: fieldList(w.text) }; }
    if (out) out.at = new Date().toISOString();
  }
  if (rank && out && out.rows) out = Object.assign({ at: out.at }, rankMerge(out, await ranksGet(ctx, h, env)));
  const fresh = !!out;
  if (fresh) ctx.waitUntil(cache.put(good, stamp(h.json(out), rank ? 604800 : 86400)));
  if (!out) {
    const last = await cache.match(good);
    out = last ? Object.assign(await last.json(), { why }) : rank ? { rows: [], why } : { ms: dartsList(""), live: false, why };
  }
  const on = !rank && out.ms.some((m) => !m.over && now > Date.parse(m.t) - 300000 && now < Date.parse(m.t) + 5 * 3600000);
  // live scores on top of the page's (4.35.0); a problem there leaves the page's own answer as it was
  if (!rank && h.get && now > Date.parse("2027-01-01T12:00:00Z")) try {
    const x = await liveRead(env, h, w.text, out.ms, on, now);
    if (x) { out.ms = addFacts(dartsList(w.text, x.by, out.ms), w.text, out.ms); if (x.any) out.live = true; if (x.at) out.scoresAt = x.at; }
    // at = when a live match's score was last read, from whichever source it came from
    out.ms.forEach((m) => { if (m.sc && !m.over) m.at = (m.lv && out.scoresAt) || out.at; delete m.lv; });
  } catch (e) { out.lwhy = "live read failed"; }
  if (!rank) { const rk = (await ranksGet(ctx, h, env)).by; out.ms.forEach((m) => m.p.forEach((p) => { if (p.c && rk[fold(p.n)]) p.r = rk[fold(p.n)]; })); }
  ctx.waitUntil(cache.put(key, stamp(h.json(out), !fresh || on ? 60 : rank ? 21600 : 600)));
  return stamp(h.json(out), 30);
}
