// "Watching too" on slate cards (Web 3.255.0, DJ, Dec 16, 2026: Olivia's idea, on for everyone by default).
// Dec 29, 2026 (DJ: "All are users, there can be friends in the app"): it shows your accepted friends (friendsOf in
// friends.js), no family list. Never a friend's friends.
// POST /api/cowatch {pass, date: "YYYY-MM-DD", off?: true|false} → {ok, off, friends: <has any>, family, games: {gameId: ["Drew", "Doug"]}}
// Which of today's games are also on a friend's slate. Anyone can turn it off in Settings > My slate: then they see
// nothing and nobody sees them (users/cowatch {off: {id: time}}).
// Where the slates come from: alertsets/<day>.people, the list the alert job already keeps of everyone's slate games
// (tick.py rebuilds it every 10 minutes; /api/follow adds a game the minute someone adds it). Two small reads.
import { friendsOf } from "./friends.js";
const SB = "https://xpkzcdaawaqiqgwkkwst.supabase.co";
const sbH = (env) => ({ apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET });

async function getDocs(env, paths) {
  const q = paths.map((p) => encodeURIComponent(p)).join(",");
  const r = await fetch(`${SB}/rest/v1/docs?select=path,data&path=in.(${q})`, { headers: sbH(env) });
  const out = {}; if (!r.ok) return out;
  for (const x of await r.json()) out[x.path] = x.data;
  return out;
}

// the family, now only for Live feed reactions (reacts.js): DJ plus everyone who didn't sign up alone in the app; id → first name
export function circle(reg) {
  const out = { dj: "DJ" };
  for (const u of Object.values((reg && reg.users) || {})) {
    if (!u || !u.id || u.id === "dj" || u.id === "tester" || u.via === "app") continue;
    out[u.id] = String(u.name || u.id).trim().split(/\s+/)[0].slice(0, 20);
  }
  return out;
}

// gameId → names of the friends with that game on their slate; pals = friendsOf's id → name
export function whoElse(aset, pals, off, meId) {
  const games = {};
  if (off[meId]) return games;
  for (const w of (aset && Array.isArray(aset.people) ? aset.people : [])) {
    if (!w || typeof w.prefix !== "string") continue;
    const id = w.prefix === "" ? "dj" : (w.prefix.match(/^u\/([^/]+)\/$/) || [])[1];
    if (!id || id === meId || !Object.hasOwn(pals, id) || off[id]) continue;
    for (const g of new Set((Array.isArray(w.slate) ? w.slate : []).map(String))) (games[g] = games[g] || []).push(pals[id]);
  }
  for (const k in games) games[k].sort((a, b) => a.localeCompare(b));
  return games;
}

export async function cowatchRoute(env, me, p, { patchDoc }) {
  const date = String((p && p.date) || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "bad date" };
  if (typeof p.off === "boolean") {
    const w = await patchDoc(env, "users/cowatch", "off", p.off ? { [me.id]: new Date().toISOString() } : {}, p.off ? [] : [me.id]);
    if (w && w.ok === false) return { error: "Couldn't save" };
  }
  // only the people list of the day's alert document (it also carries every game, 40+ KB: Supabase data use)
  const [d, ar] = await Promise.all([getDocs(env, ["users/registry", "users/cowatch", "users/friends"]),
    fetch(`${SB}/rest/v1/docs?select=people:data->people&path=eq.${encodeURIComponent("alertsets/" + date)}`, { headers: sbH(env) })]);
  const rows = ar.ok ? await ar.json() : [], aset = { people: (rows[0] || {}).people };
  const off = Object.assign({}, (d["users/cowatch"] || {}).off || {});
  if (typeof p.off === "boolean") { if (p.off) off[me.id] = 1; else delete off[me.id]; }  // the read may race the save
  const pals = friendsOf(d["users/registry"], null, d["users/friends"], me.id);
  // family is still sent because the page's Live feed reactions read it (slate-cw-fam)
  return { ok: true, off: !!off[me.id], friends: Object.keys(pals).length > 0, family: !!circle(d["users/registry"])[me.id], games: whoElse(aset, pals, off, me.id) };
}
