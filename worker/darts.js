// The PDC World Darts Championship (Web 4.29.0, DJ, Dec 31, 2026: "I want to add it to slate"). GET /api/darts
// Answers { ms: [match] }: every match from Dec 28 on, in playing order, with results as they come in.
// ESPN's feeds have no darts at all (checked Dec 31, 2026), and the live score services want a paid key. So the order of play
// is kept here by hand (sources: PDC order of play as printed by Sky Sports, Alexandra Palace and Flashscore) and results are read
// from Wikipedia's page for the tournament through its free public API. Winners move into the next round by themselves.
// Nothing is guessed: a score that isn't on that page yet is left out. Next year: a new PAGE, PLAYERS and MATCHES
// (and DARTS_DAYS in src/app/167-darts.js).
const PAGE = "2027 PDC World Darts Championship";
const PLAYERS = { // name, country (ESPN's flag file), seed
  littler: ["Luke Littler", "eng", 1], veen: ["Gian van Veen", "ned", 2], humphries: ["Luke Humphries", "eng", 4], gerwen: ["Michael van Gerwen", "ned", 6],
  smith: ["Ross Smith", "eng", 7], bunting: ["Stephen Bunting", "eng", 10], schindler: ["Martin Schindler", "ger", 12], anderson: ["Gary Anderson", "sco", 18],
  wattimena: ["Jermaine Wattimena", "ned", 20], cross: ["Rob Cross", "eng", 24], zonneveld: ["Niels Zonneveld", "ned", 26], joyce: ["Ryan Joyce", "eng", 27],
  gilding: ["Andrew Gilding", "eng", 28], springer: ["Niko Springer", "ger", 30], gurney: ["Daryl Gurney", "nir", 31], soutar: ["Alan Soutar", "sco"],
  crabtree: ["Cam Crabtree", "eng"], leung: ["Man Lok Leung", "hkg"], chisnall: ["Dave Chisnall", "eng"], hopp: ["Max Hopp", "ger"],
  barneveld: ["Raymond van Barneveld", "ned"], greaves: ["Beau Greaves", "eng"], dekker: ["Cor Dekker", "ned"], self: ["Archie Self", "eng"],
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

export function dartsList(text) {
  const rows = wikiRows(text), by = {}, ms = [];
  const who = (p) => {
    if (p[1] !== ":") return p;
    const m = by[p.slice(2)]; return m && m.over ? (m.sc[0] > m.sc[1] ? m.k[0] : m.k[1]) : null;
  };
  // "Soutar or Joyce" until that match is over
  const tbd = (p) => { const m = by[p.slice(2)] || {}; return m.k && m.k[0] && m.k[1] ? m.k.map((k) => PLAYERS[k][0].split(" ").slice(1).join(" ")).join(" or ") : "Winner of semi-final " + p.slice(-1); };
  for (const [id, rd, t, a, b, done, after] of MATCHES) {
    const k = [who(a), who(b)], f = k[0] && k[1] ? findMatch(rows, PLAYERS[k[0]][0], PLAYERS[k[1]][0], NEED[rd]) : null;
    const m = { id, rd, t: t.replace("Z", ":00Z"), need: NEED[rd], k, sc: done || (f && f.sc) || null, row: f ? f.row : -1, found: !!(f && f.sc) };
    if (after) m.after = after;
    if (f && f.avg) m.avg = f.avg;
    if (f && f.sets) m.sets = f.sets;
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
  Portugal: "por", Spain: "esp", France: "fra", Denmark: "den", "New Zealand": "nzl", "Hong Kong": "hkg", Finland: "fin" };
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

async function wiki(page, prop) {
  try {
    const r = await fetch("https://en.wikipedia.org/w/api.php?action=parse&prop=" + prop + "&format=json&formatversion=2&redirects=1&page=" + encodeURIComponent(page),
      { headers: { "user-agent": "SlateSportsApp/4 (sports scores)" } });
    const text = r.ok ? (((await r.json()) || {}).parse || {})[prop] || "" : "";
    return { text, why: text ? "" : "status " + r.status };
  } catch (e) { return { text: "", why: "no answer" }; }
}
// Results: one read of Wikipedia a minute at most while a session is on, else every 10 minutes; the rankings (?v=rank) every 6 hours.
// Shared by every phone. Wikipedia turns shared servers away now and then (429), so the last good answer is kept (results a day,
// rankings a week) and stands in until the next read works
export async function dartsRoute(url, ctx, h, env) {
  if (url.searchParams.get("v") === "bztest") { // temporary: does the free key answer, and with what (Dec 31; removed in the next push)
    const c = caches.default, k = new Request("https://slate.cache/darts/bztest1"), hit = await c.match(k); if (hit) return hit;
    const out = { key: !!(env && env.DARTS_KEY), t: [] };
    if (out.key) for (const p of ["matches/?date_from=2026-12-30&date_to=2027-01-03&limit=20", "matches/live/"]) {
      try {
        const r = await fetch("https://sports.bzzoiro.com/darts/api/v2/" + p, { headers: { authorization: "Token " + env.DARTS_KEY.trim(), "user-agent": "SlateSportsApp/4 (sports scores)" } });
        out.t.push({ p, s: r.status, q: r.headers.get("ratelimit"), pol: r.headers.get("ratelimit-policy"), b: (await r.text()).slice(0, 9000) });
      } catch (e) { out.t.push({ p, s: "no answer" }); }
    }
    const res = h.json(out); res.headers.set("cache-control", "public, max-age=3600"); ctx.waitUntil(c.put(k, res.clone())); return res;
  }
  const rank = url.searchParams.get("v") === "rank", id = rank ? "rank1" : "v7";
  const cache = caches.default, key = new Request("https://slate.cache/darts/" + id), good = new Request("https://slate.cache/darts/good-" + id);
  const kept = await cache.match(key); if (kept) return kept;
  const w = await wiki(rank ? "PDC Order of Merit" : PAGE, rank ? "text" : "wikitext");
  let out = null, why = w.why;
  if (w.text) {
    if (rank) { out = rankList(w.text); if (!out) why = "no table"; }
    else { const ms = dartsList(w.text); out = { ms, live: true, read: ms.filter((m) => m.seen).length, field: fieldList(w.text) }; }
    if (out) out.at = new Date().toISOString();
  }
  const fresh = !!out;
  if (!out) {
    const last = await cache.match(good);
    out = last ? Object.assign(await last.json(), { why }) : rank ? { rows: [], why } : { ms: dartsList(""), live: false, why };
  }
  const now = Date.now(), on = !rank && out.ms.some((m) => !m.over && now > Date.parse(m.t) - 300000 && now < Date.parse(m.t) + 5 * 3600000);
  const answer = (secs) => { const res = h.json(out); res.headers.set("cache-control", "public, max-age=" + secs); return res; };
  if (fresh) ctx.waitUntil(cache.put(good, answer(rank ? 604800 : 86400)));
  ctx.waitUntil(cache.put(key, answer(!fresh || on ? 60 : rank ? 21600 : 600)));
  return answer(30);
}
