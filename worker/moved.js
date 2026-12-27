// Players in a team's season stats who aren't on the team any more, and where they went (Web 3.313.0, DJ Dec 27: "I want to show cousins
// here for the raiders, but some sort of way to show that he is no longer with the team... Maybe an asterisk that explains he was sent to
// the Vikings on x date"). GET /api/moved?lg=nfl&team=13 -> { moved: { "14880": "Traded to the Vikings on Nov 10" } }
// Someone is only listed when ESPN says so twice: he isn't on the team's roster (which includes injured reserve, suspended and the practice
// squad) AND his own ESPN page has him on another team or a free agent. How and when he left comes from ESPN's transaction list; when that
// doesn't say, the note only says who he plays for now, or that he's no longer with the team. Nothing is guessed. Public sports data.
const PATH = { nfl: "football/nfl" };   // the NFL first; other leagues once DJ likes it (college has no transactions, NHL/MLB rosters leave out the minors)
const GROUPS = new Set(["passing", "rushing", "receiving", "defensive"]), ROWS = 15;   // what the Player stats tables show (BX_SEASON, BX_SEASON_MAX)
const KEEP = 60 * 60, NEW_TEAM_MAX = 5, GONE_MAX = 15;   // the most any team had on Dec 27, 2026 was 5

const get = (u) => fetch(u, { cf: { cacheTtl: 900 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const day = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
// one transaction holds several sentences: "Waived WR Cody White. Elevated DT ..."
const sentences = (tx) => ((tx && tx.transactions) || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))
  .flatMap((x) => String(x.description || "").split(/(?<=\.)\s+(?=[A-Z])/).map((s) => ({ s, at: x.date })));
function at(s, name) {   // where the whole name is in the sentence ("Josh Allen" isn't "Josh Allenby"), or -1
  const i = s.indexOf(name); return i !== -1 && !/[\w'-]/.test(s[i + name.length] || "") ? i : -1;
}

// how he left, from his old team's newest line about him: { how, at } or null when that line isn't about leaving
export function leftLine(lines, name) {
  const x = lines.find((l) => at(l.s, name) !== -1); if (!x) return null;
  const s = x.s, i = at(s, name);
  if (/^(waived|released|terminated the contract)/i.test(s)) return { how: /^waived/i.test(s) ? "Waived" : "Released", at: x.at };
  const from = s.indexOf(" from "), to = s.indexOf(" to ", i);
  if ((/^acquired/i.test(s) && from !== -1 && from < i) || (/^traded/i.test(s) && to !== -1)) return { how: "Traded", at: x.at, s };
  return null;
}
// the same trade from his new team's side: "Acquired QB Kirk Cousins from Las Vegas for a 2027 third-round draft pick"
export function joinedByTrade(lines, name, old) {
  const x = lines.find((l) => { const i = at(l.s, name); return i !== -1 && /^acquired/i.test(l.s) && l.s.indexOf(" from ", i) !== -1 && named(l.s.slice(l.s.indexOf(" from ", i)), old); });
  return x ? { how: "Traded", at: x.at } : null;
}
const named = (s, t) => [t.location, t.name].some((w) => w && s.includes(w));

export function note(left, now) {
  if (!left) return now ? "Now with the " + now.name : "No longer with the team";
  if (left.how === "Traded" && now && (!left.s || named(left.s, now))) return "Traded to the " + now.name + " on " + day(left.at);
  return left.how + (left.how === "Traded" ? " away" : "") + " on " + day(left.at) + (now ? ", now with the " + now.name : "");
}

export async function movedFor(lg, team) {
  const base = "https://site.api.espn.com/apis/site/v2/sports/" + PATH[lg] + "/", txOf = (id) => get(base + "transactions?team=" + id + "&limit=300").then(sentences);
  const [st, ros] = await Promise.all([get(base + "teams/" + team + "/athletes/statistics"), get(base + "teams/" + team + "/roster")]);
  const on = new Set(((ros && ros.athletes) || []).flatMap((g) => (g.items || []).map((a) => String(a.id))));
  // no roster, or half of one, or another team's file (ESPN once answered the Bills with the Browns' stats): say nothing rather than mark
  // the whole team as gone
  const same = (d) => String(((d || {}).team || {}).id || "") === String(team);
  if (!same(st) || !same(ros) || on.size < 40) return null;
  const shown = new Map();
  (st.results || []).forEach((g) => { if (GROUPS.has(g.name)) (g.leaders || []).slice(0, ROWS).forEach((l) => { const a = l.athlete || {}; if (a.id && !on.has(String(a.id))) shown.set(String(a.id), String(a.displayName || "")); }); });
  const out = {}; if (!shown.size) return out;
  if (shown.size > GONE_MAX) return null;
  const ids = [...shown.keys()];
  const [lines, ...pages] = await Promise.all([txOf(team), ...ids.map((id) => get("https://site.api.espn.com/apis/common/v3/sports/" + PATH[lg] + "/athletes/" + id))]);
  const old = (ros && ros.team) || {}, them = new Map();
  for (let k = 0; k < ids.length; k++) {
    const id = ids[k], a = (pages[k] || {}).athlete; if (!a) continue;
    const t = a.team || {}, free = /free agent/i.test((a.status || {}).name || ""), other = !free && t.id && String(t.id) !== String(team) && t.name;
    if (!free && !other) continue;
    const now = other ? { id: String(t.id), name: t.name, location: t.location } : null;
    let left = leftLine(lines, shown.get(id));
    if (!left && now && (them.has(now.id) || them.size < NEW_TEAM_MAX)) {
      if (!them.has(now.id)) them.set(now.id, await txOf(now.id));
      left = joinedByTrade(them.get(now.id), shown.get(id), { location: old.location, name: old.name });
    }
    out[id] = note(left, now);
  }
  return out;
}

export async function movedRoute(req, url, ctx, { json }) {
  const lg = String(url.searchParams.get("lg") || ""), team = String(url.searchParams.get("team") || "");
  if (!Object.hasOwn(PATH, lg) || !/^\d{1,4}$/.test(team)) return json({ error: "unknown league or team" }, 400);
  const cache = caches.default, key = new Request("https://slate.cache/moved/v1/" + lg + "/" + team), kept = await cache.match(key);
  if (kept) return kept;
  const moved = await movedFor(lg, team);
  if (!moved) return json({ error: "ESPN didn't answer" }, 502);
  const res = new Response(JSON.stringify({ moved }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + KEEP } });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
