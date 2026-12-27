// Players in a team's season stats who aren't on the team any more, and where they went (Web 3.313.0, DJ Dec 27: "I want to show cousins
// here for the raiders, but some sort of way to show that he is no longer with the team... Maybe an asterisk that explains he was sent to
// the Vikings on x date"). GET /api/moved?lg=nfl&team=13 -> { moved: { "14880": "Traded to the Vikings on Nov 10" } }
// Every sport since 3.314.0 (DJ: "Build that for all sports"), except soccer: ESPN takes a player off the club's list the day he leaves, so
// there's no row to mark, and its own player pages there put first-team players on youth or wrong clubs.
// Someone is only listed when he isn't on ESPN's roster file (which includes the injured, suspended and practice squad) AND
//   - his own ESPN page has him on another team, or as a free agent; or
//   - his old team's newest transaction about him says it waived, released or traded him, and he isn't in its minors.
// A player sent to the minors is still the team's, so he's never marked. How and when he left comes from ESPN's transactions: his old team's
// first, then his new team's. When neither says, the note only says where he is now. College has no transactions at ESPN, so a college player
// gets "Now at Keiser". Nothing is guessed. Public sports data.
const FB = ["passing", "rushing", "receiving", "defensive"], HOOPS = ["game"];
// path, the groups the Player stats tables show (BX_SEASON in 090-box-data.js), and the smallest roster that can be a whole one
const LG = {
  nfl: ["football/nfl", FB, 40], ncaaf: ["football/college-football", FB, 40],
  nba: ["basketball/nba", HOOPS, 10], wnba: ["basketball/wnba", HOOPS, 8], ncaam: ["basketball/mens-college-basketball", HOOPS, 8], ncaaw: ["basketball/womens-college-basketball", HOOPS, 8],
  nhl: ["hockey/nhl", ["team", "goalkeeping"], 18], mlb: ["baseball/mlb", ["batting", "pitching"], 25],
};
const ROWS = 15, KEEP = 60 * 60;             // BX_SEASON_MAX; an hour
const PAGES_MAX = 20, NEW_TEAM_MAX = 4;      // at most 2 + 2 + 20 + 4 x 2 = 32 requests to ESPN (docs/STANDARDS.md: under 35)

const get = (u) => fetch(u, { cf: { cacheTtl: 900 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const day = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");   // "José Caballero" on one page, "Jose" on another
// one transaction holds several sentences: "Waived WR Cody White. Elevated DT ..." (but not after an initial: "the L.A. Clippers", "St. Louis")
const sentences = (txs) => txs.flatMap((tx) => (tx && tx.transactions) || []).sort((a, b) => String(b.date).localeCompare(String(a.date)))
  .flatMap((x) => plain(x.description).split(/(?<=\.)(?<!\b[A-Z]\.)(?<!\bSt\.)\s+(?=[A-Z])/).map((s) => ({ s, at: x.date })));
function at(s, name) {   // where the whole name is in the sentence ("Josh Allen" isn't "Josh Allenby"), or -1
  const i = s.indexOf(name); return i !== -1 && !/[\w'-]/.test(s[i + name.length] || "") ? i : -1;
}
// does the text name this team: "Yankees", or its city when no other team's name follows ("Chicago White Sox" isn't the Cubs)
const named = (s, t) => { const n = plain(t.name), c = plain(t.location); return !!(n && s.includes(n)) || (!!c && s.split(c).slice(1).some((r) => !/^ [A-Z]/.test(r))); };

// how he left, from his old team's newest line about him: { how, at } or null when that line isn't about leaving
export function leftLine(lines, name) {
  const x = lines.find((l) => at(l.s, name) !== -1); if (!x) return null;
  const s = x.s, i = at(s, name);
  if (/^(waived|released|terminated the contract)/i.test(s)) return { how: /^waived/i.test(s) ? "Waived" : "Released", at: x.at };
  // "Acquired G Jalen Green from Phoenix for G Dejounte Murray": he's on the far side of "from" (or "in a trade with"), so he went there
  const from = s.search(/ (from|trade with) /), to = s.indexOf(" to ", i);
  if ((/^acquired/i.test(s) && from !== -1 && from < i) || (/^traded/i.test(s) && to !== -1)) return { how: "Traded", at: x.at, s };
  return null;
}
// the same move from his new team's side: "Acquired QB Kirk Cousins from Las Vegas for ...", "Claimed G Clay Stevenson off waivers from Winnipeg",
// "Signed ..." when that's the first the team says of him and it came after his old team's last word on him
export function joinedLine(lines, name, old, since) {
  const all = lines.filter((l) => at(l.s, name) !== -1 && (!since || l.at >= since));
  const x = all.find((l) => { const i = at(l.s, name), f = l.s.slice(i).search(/ (from|trade with) /); return /^(acquired|claimed)/i.test(l.s) && f !== -1 && named(l.s.slice(i + f), old); });
  if (x) return { how: /^claimed/i.test(x.s) ? "Claimed" : "Traded", at: x.at };
  const first = all[all.length - 1];
  return first && /^(signed|agreed to terms)/i.test(first.s) && !/extension/i.test(first.s) ? { how: "Signed", at: first.at } : null;
}

export function note(left, now, free) {
  const the = now && (now.college ? now.location : "the " + now.name);
  if (left && the && left.how === "Signed") return "Signed with " + the + " on " + day(left.at);
  if (left && the && left.how === "Claimed") return "Claimed off waivers by " + the + " on " + day(left.at);
  if (left && the && left.how === "Traded" && (!left.s || named(left.s, now))) return "Traded to " + the + " on " + day(left.at);
  if (left) return left.how + (left.how === "Traded" ? " away" : "") + " on " + day(left.at) + (the ? ", now with " + the : free && left.how === "Traded" ? ", now a free agent" : "");
  return the ? (now.college ? "Now at " : "Now with ") + the : "Now a free agent";
}

export async function movedFor(lg, team) {
  const [path, groups, min] = LG[lg], college = lg.startsWith("ncaa"), base = "https://site.api.espn.com/apis/site/v2/sports/" + path + "/";
  const [st, ros] = await Promise.all([get(base + "teams/" + team + "/athletes/statistics"), get(base + "teams/" + team + "/roster")]);
  // football, hockey and baseball rosters come in groups (offense, injured reserve...), basketball's is one list
  const on = new Set(((ros && ros.athletes) || []).flatMap((g) => (g.items || [g]).map((a) => String(a.id))));
  // no roster, or half of one, or another team's file (ESPN once answered the Bills with the Browns' stats): say nothing rather than mark
  // the whole team as gone
  const same = (d) => String(((d || {}).team || {}).id || "") === String(team);
  if (!same(st) || !same(ros) || on.size < min) return null;
  const shown = new Map();
  (st.results || []).forEach((g) => { if (groups.includes(g.name)) (g.leaders || []).slice(0, ROWS).forEach((l) => { const a = l.athlete || {}; if (a.id && !on.has(String(a.id))) shown.set(String(a.id), plain(a.displayName)); }); });
  const out = {}; if (!shown.size) return out;
  const ids = [...shown.keys()].slice(0, PAGES_MAX), thisYear = new Date().getUTCFullYear();
  // ESPN files transactions by calendar year (its "season" here is a year, whatever the league), and shows only this year's unless asked: from the
  // year the stats' season began (the NBA's and NHL's 2027 season began in 2026) to now, so a November trade is still found in January
  const began = (Number((st.season || {}).year) || thisYear) - (lg === "nba" || lg === "nhl" ? 1 : 0), years = began < thisYear ? [thisYear - 1, thisYear] : [thisYear];
  const txOf = (id) => Promise.all(years.map((y) => get(base + "transactions?team=" + id + "&limit=300&season=" + y))).then(sentences);
  const [lines, ...pages] = await Promise.all([college ? [] : txOf(team), ...ids.map((id) => get("https://site.api.espn.com/apis/common/v3/sports/" + path + "/athletes/" + id))]);
  const old = ros.team, them = new Map(), found = [];
  ids.forEach((id, k) => {
    const a = (pages[k] || {}).athlete; if (!a) return;
    const t = a.team || {}, s = String((a.status || {}).name || ""), free = /free agent/i.test(s), other = !free && t.id && String(t.id) !== String(team) && t.name;
    const name = shown.get(id), left = leftLine(lines, name);
    if (!free && !other && (!left || /minors/i.test(s))) return;
    found.push({ id, name, left, free, now: other ? { id: String(t.id), name: t.name, location: t.location, college } : null });
  });
  // ask the new teams about those his old team's list doesn't explain, the ones with the most players to explain first
  const need = {}; found.forEach((f) => { if (!f.left && f.now && !college) need[f.now.id] = (need[f.now.id] || 0) + 1; });
  await Promise.all(Object.keys(need).sort((a, b) => need[b] - need[a]).slice(0, NEW_TEAM_MAX).map(async (id) => { them.set(id, await txOf(id)); }));
  found.forEach((f) => {
    if (!f.left && f.now && them.has(f.now.id)) { const last = lines.find((l) => at(l.s, f.name) !== -1); f.left = joinedLine(them.get(f.now.id), f.name, old, last && last.at); }
    out[f.id] = note(f.left, f.now, f.free);
  });
  return out;
}

export async function movedRoute(req, url, ctx, { json }) {
  const lg = String(url.searchParams.get("lg") || ""), team = String(url.searchParams.get("team") || "");
  if (!Object.hasOwn(LG, lg) || !/^\d{1,7}$/.test(team)) return json({ error: "unknown league or team" }, 400);
  const cache = caches.default, key = new Request("https://slate.cache/moved/v2/" + lg + "/" + team), kept = await cache.match(key);
  if (kept) return kept;
  const moved = await movedFor(lg, team);
  if (!moved) return json({ error: "ESPN didn't answer" }, 502);
  const res = new Response(JSON.stringify({ moved }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + KEEP } });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
