import { friendsOf } from "./friends.js";
// Best plays of the day (DJ, Dec 31, 2026: "Slate builds a series of the best plays from the previous day, users watch them all and rank
// their favorites"). The plays are picked by scripts/bestplays.py and saved once to plays/<day>, so everyone ranks the same list.
//   users/plays-<day>   { v, day, ranks: { "<user>": { n: first name, r: [play ids, the favorite first], at } } }   (test account: users/plays-test-<day>)
// A first place is worth 5 points, then 4, 3, 2, 1. Everyone's rankings are added up with no names on them; names are shown for friends
// only, and nothing about other people's rankings goes out until you have saved your own.
// FOR_ALL stays false until DJ says yes: until then only the admin account (and the test account, for checks) gets an answer.
export const FOR_ALL = false, RANK_MAX = 5;
// a person's start over on one day's plays: { day: { user: when } }. Their ranking saved before then no longer counts, and their phone forgets
// what it had watched and liked (bpMem). DJ asked for his on Jan 1, 2027
const FRESH = { "2026-12-31": { dj: "2027-01-01T16:45:00.000Z" } };
const since = (day, ranks) => Object.fromEntries(Object.entries(ranks || {}).filter(([u, x]) => !(x.at < (FRESH[day] || {})[u])));
const DB = "https://xpkzcdaawaqiqgwkkwst.supabase.co/rest/v1/docs?select=path,data&";
const day0 = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const back = (day, n) => { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
async function read(env, paths) {
  const r = await fetch(DB + "path=in.(" + paths.map((p) => encodeURIComponent('"' + p + '"')).join(",") + ")", { headers: { apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET } });
  if (!r.ok) throw new Error("read " + r.status);
  const out = {}; (await r.json()).forEach((x) => { out[x.path] = x.data || {}; }); return out;
}

// everyone's rankings added up: { n: people, by: { id: [points, first places] } }
export function tally(ranks, ids) {
  const by = {}; let n = 0;
  Object.values(ranks || {}).forEach((x) => {
    const r = ((x && x.r) || []).filter((id) => ids[id]).slice(0, RANK_MAX); if (!r.length) return; n++;
    r.forEach((id, i) => { const b = by[id] || (by[id] = [0, 0]); b[0] += RANK_MAX - i; if (!i) b[1]++; });
  });
  return { n, by };
}
// the top play: most points, then most first places
export const winner = (t) => Object.keys(t.by).sort((a, b) => t.by[b][0] - t.by[a][0] || t.by[b][1] - t.by[a][1])[0] || "";
const idsOf = (doc) => { const o = {}; ((doc && doc.plays) || []).forEach((p) => { o[p.id] = 1; }); return o; };

export async function bestPlaysRoute(req, env, { json, whoIs, rpc, patchDoc }, now = Date.now()) {
  let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
  if (!FOR_ALL && !me.admin && me.id !== "tester") return json({ error: "Not open yet" }, 403);
  if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
  const pre = "users/plays-" + (me.id === "tester" ? "test-" : ""), days = [1, 2, 3].map((n) => back(day0(now), n));
  let d; try { d = await read(env, [...days.map((x) => "plays/" + x), ...days.map((x) => pre + x), "users/registry", "users/owner", "users/friends"]); } catch { return json({ error: "Couldn't read the plays. Try again." }, 502); }
  // the newest series, yesterday's or (before it is built, or after a day with too few plays) the one before
  const has = (x) => (((d["plays/" + x] || {}).plays) || []).length > 0, day = days.slice(0, 2).find(has);
  if (!day) return json({ ok: true, day: "" });
  const doc = d["plays/" + day], ids = idsOf(doc), path = pre + day, ranks = since(day, (d[path] || {}).ranks), fresh = (FRESH[day] || {})[me.id];

  if (p.action === "rank") {
    if (p.day !== day) return json({ error: "A new set of plays is out. Open it again to rank them." }, 409);
    const r = Array.isArray(p.r) ? p.r.map(String) : [];
    if (!r.length || r.length > RANK_MAX || r.some((id) => !ids[id]) || new Set(r).size !== r.length) return json({ error: "That ranking couldn't be read" }, 400);
    const mine = { n: String(me.name || me.id).split(" ")[0].slice(0, 20), r, at: new Date(now).toISOString() };
    if (!d[path]) { const w = await rpc(env, "mirror_doc", { p_path: path, p_data: { v: 1, day, ranks: {} }, p_merge: true }); if (!w.ok) return json({ error: "Couldn't save your ranking. Try again." }, 502); }   // merge: never clears a ranking saved a moment ago
    const w = await patchDoc(env, path, "ranks", { [me.id]: mine }); if (!w.ok) return json({ error: "Couldn't save your ranking. Try again." }, 502);
    ranks[me.id] = mine;
  } else if (p.action !== "get") return json({ error: "bad request" }, 400);

  const onList = (u) => ((ranks[u] || {}).r || []).filter((id) => ids[id]);   // a list remade with new rules can lose a ranked play
  const out = { ok: true, day, v: doc.v, plays: p.action === "get" ? doc.plays : undefined, mine: onList(me.id), fresh: p.action === "get" ? fresh : undefined };
  if (out.mine.length) {
    const names = friendsOf(d["users/registry"], d["users/owner"], d["users/friends"], me.id);
    out.all = tally(ranks, ids); out.friends = Object.keys(ranks).filter((id) => id !== me.id && names[id] && onList(id).length).map((id) => ({ n: names[id], r: onList(id) }));
  }
  // the day before's top play, once anyone ranked it
  const was = days[days.indexOf(day) + 1], t = has(was) ? tally(since(was, (d[pre + was] || {}).ranks), idsOf(d["plays/" + was])) : { n: 0, by: {} }, w = t.n ? d["plays/" + was].plays.find((x) => x.id === winner(t)) : null;
  if (w) out.last = { day: was, h: w.h, n: t.n };
  return json(out);
}
