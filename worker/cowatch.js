// "Watching too" on slate cards (Web 3.255.0, DJ, Dec 16, 2026: Olivia's idea, on for everyone by default).
// POST /api/cowatch {pass, date: "YYYY-MM-DD", off?: true|false} → {ok, off, games: {gameId: ["Drew", "Dad"]}}
// Which of today's games are also on someone else's slate in the family: DJ and the people he added (invites and the
// people from before invites). People who signed up inside the app on their own, and the test account, are never shown
// and see nothing, because nobody there knows them. Anyone can turn it off in Settings > My slate: then they see nothing
// and nobody sees them (users/cowatch {off: {id: time}}).
// Where the slates come from: alertsets/<day>.people, the list the alert job already keeps of everyone's slate games
// (tick.py rebuilds it every 10 minutes; /api/follow adds a game the minute someone adds it). Two small reads.
const SB = "https://xpkzcdaawaqiqgwkkwst.supabase.co";
const sbH = (env) => ({ apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET });

async function getDocs(env, paths) {
  const q = paths.map((p) => encodeURIComponent(p)).join(",");
  const r = await fetch(`${SB}/rest/v1/docs?select=path,data&path=in.(${q})`, { headers: sbH(env) });
  const out = {}; if (!r.ok) return out;
  for (const x of await r.json()) out[x.path] = x.data;
  return out;
}

// the family: DJ plus everyone in the registry who didn't sign up alone in the app; id → first name shown on the card
export function circle(reg) {
  const out = { dj: "DJ" };
  for (const u of Object.values((reg && reg.users) || {})) {
    if (!u || !u.id || u.id === "dj" || u.id === "tester" || u.via === "app") continue;
    out[u.id] = String(u.name || u.id).trim().split(/\s+/)[0].slice(0, 20);
  }
  return out;
}

// gameId → names of the other people in the family with that game on their slate
export function whoElse(aset, fam, off, meId) {
  const games = {};
  if (!fam[meId] || off[meId]) return games;
  for (const w of (aset && Array.isArray(aset.people) ? aset.people : [])) {
    if (!w || typeof w.prefix !== "string") continue;
    const id = w.prefix === "" ? "dj" : (w.prefix.match(/^u\/([^/]+)\/$/) || [])[1];
    if (!id || id === meId || !fam[id] || off[id]) continue;
    for (const g of new Set((Array.isArray(w.slate) ? w.slate : []).map(String))) (games[g] = games[g] || []).push(fam[id]);
  }
  for (const k in games) games[k].sort();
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
  const [d, ar] = await Promise.all([getDocs(env, ["users/registry", "users/cowatch"]),
    fetch(`${SB}/rest/v1/docs?select=people:data->people&path=eq.${encodeURIComponent("alertsets/" + date)}`, { headers: sbH(env) })]);
  const rows = ar.ok ? await ar.json() : [], aset = { people: (rows[0] || {}).people };
  const off = Object.assign({}, (d["users/cowatch"] || {}).off || {});
  if (typeof p.off === "boolean") { if (p.off) off[me.id] = 1; else delete off[me.id]; }  // the read may race the save
  const fam = circle(d["users/registry"]);
  return { ok: true, off: !!off[me.id], family: !!fam[me.id], games: whoElse(aset, fam, off, me.id) };
}
