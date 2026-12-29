// Friends' reactions on Live feed plays (Web 3.279.0, DJ, Dec 19, 2026: "implement everything, including the extras").
// POST /api/react {pass, date: "YYYY-MM-DD", game: "<game id>", pid?: "<play id>", emoji?: "🔥" | "" }
//   → {ok, family, plays: {pid: {"🔥": ["DJ", "Drew"]}}, mine: {pid: "🔥"}}
// Hold a play in the Live feed to send 🔥 😱 😂 👏; your accepted friends (friendsOf in friends.js;
// DJ, Dec 29, 2026, before that a family list) see it on that play's top line. "family" in the answer = has any friends. One reaction per person per play;
// sending the same one again (or "") takes it back. Stored in reacts/<date>/<game> {r: {"<pid>|<person id>": "🔥"}},
// which only the worker reads (not in lockdown.sql's public list). Nothing written by Claude, nothing that costs money.
import { friendsOf } from "./friends.js";
const SB = "https://xpkzcdaawaqiqgwkkwst.supabase.co";
const sbH = (env) => ({ apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET });
export const REACTS = ["🔥", "😱", "😂", "👏"];

async function getDocs(env, paths) {
  const q = paths.map((p) => encodeURIComponent(p)).join(",");
  const r = await fetch(`${SB}/rest/v1/docs?select=path,data&path=in.(${q})`, { headers: sbH(env) });
  const out = {}; if (!r.ok) return out;
  for (const x of await r.json()) out[x.path] = x.data;
  return out;
}

// the saved reactions → what one person sees: plays by emoji with names (their friends and themselves, oldest first), and their own picks
export function readReacts(r, fam, meId) {
  const plays = {}, mine = {};
  for (const [k, e] of Object.entries(r || {})) {
    const i = k.lastIndexOf("|"); if (i < 1) continue;
    const pid = k.slice(0, i), uid = k.slice(i + 1);
    if (!Object.hasOwn(fam, uid) || !REACTS.includes(e)) continue;
    if (uid === meId) mine[pid] = e;
    ((plays[pid] = plays[pid] || {})[e] = plays[pid][e] || []).push(uid === meId ? "You" : fam[uid]);
  }
  return { plays, mine };
}

export async function reactRoute(env, me, p, { patchDoc }) {
  const date = String((p && p.date) || ""), game = String((p && p.game) || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[\w.-]{1,80}$/.test(game)) return { error: "bad request" };
  const path = `reacts/${date}/${game}`;
  let d = await getDocs(env, ["users/registry", "users/friends", path]);
  const fam = friendsOf(d["users/registry"], null, d["users/friends"], me.id);
  if (!Object.keys(fam).length) return { ok: true, family: false, plays: {}, mine: {} };
  fam[me.id] = "You";
  if (p.pid != null) {
    const pid = String(p.pid), e = String(p.emoji || "");
    if (!/^[\w.-]{1,40}$/.test(pid) || (e && !REACTS.includes(e))) return { error: "bad request" };
    const key = pid + "|" + me.id, had = ((d[path] || {}).r || {})[key];
    const w = e && e !== had ? await patchDoc(env, path, "r", { [key]: e }, []) : await patchDoc(env, path, "r", {}, [key]);
    if (w && w.ok === false) return { error: "Couldn't save" };
    const r = Object.assign({}, (d[path] || {}).r || {}); if (e && e !== had) r[key] = e; else delete r[key];  // the read may race the save
    d = { [path]: { r } };
  }
  return Object.assign({ ok: true, family: true }, readReacts(((d[path] || {}).r) || {}, fam, me.id));
}
