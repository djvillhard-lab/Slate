// Friends (Web 3.257.0, DJ, Dec 16, 2026: "If you're friends with someone, you can view their slate for the day").
// POST /api/friends {pass, action, user?, id?, date?}
//   list                 → {ok, me, friends: [{id, name, user}], asks: [...people asking me], sent: [...people I asked]}
//   ask {user}           → asks someone by username; if they already asked you, you're friends now
//   accept {id} | no {id} | cancel {id} | remove {id}  → then the same answer as list
//   slate {id, date}     → {ok, name, games: [gameId, …] | null} only for a friend: their slate that day
//   search {q}           → {ok, people: [{id, name, user, is: "friend"|"sent"|"asks"|""}]} up to 8 whose username or name
//                          starts with what's typed; nothing typed = the family (3.257.1), so DJ can just tap Drew and Doug
// A new ask sends the other person a push ("DJ wants to be your friend"), and a yes tells the one who asked; inside the app
// the slate shows a card and the Friends button a dot while someone is asking (174-friends.js).
// Both people have to say yes before either sees the other's slate. Stored in users/friends:
//   {pairs: {"<id>|<id>" (sorted): time}, asks: {"<from>><to>": time}}
// A friend's slate is the list the alert job already keeps of everyone's slate games (alertsets/<day>.people, rebuilt by
// tick.py every 10 minutes and right away when someone adds a game), read as one small field. The test account can't
// find anyone and nobody can find it.
const SB = "https://xpkzcdaawaqiqgwkkwst.supabase.co";
const sbH = (env) => ({ apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET });
const MAX_ASKS = 20, MAX_FRIENDS = 50;
import { sendPush, sendApns } from "./alerts.js";
// a push to someone's own phones (<prefix>prefs/push), the same way alerts reach them; never fails the request
async function tell(env, id, msg) {
  try {
    const path = (id === "dj" ? "" : "u/" + id + "/") + "prefs/push", subs = ((await getDocs(env, [path]))[path] || {}).subs || [];
    await Promise.all(subs.slice(0, 6).map((sub) => (sub.apns ? sendApns : sendPush)(env, sub, msg).catch(() => 0)));
  } catch (e) {}
}
// people whose username, first name or id starts with what's typed, best match first
export function search(all, q, me) {
  const t = String(q || "").trim().toLowerCase().replace(/^@/, "");
  // 3.257.1 (DJ: "I don't see Drew and Doug listed"): nothing typed = the family (DJ and the people he added, not app sign-ups)
  if (!t) return Object.values(all).filter((p) => p.id !== me && (p.id === "dj" || p.fam)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 8);
  const hit = (p) => { const w = [p.user, p.id, ...p.name.toLowerCase().split(/\s+/)].filter(Boolean); return w.some((x) => x === t) ? 3 : w.some((x) => x.startsWith(t)) ? 2 : p.name.toLowerCase().includes(t) ? 1 : 0; };
  return Object.values(all).filter((p) => p.id !== me && hit(p)).sort((a, b) => hit(b) - hit(a) || a.name.localeCompare(b.name)).slice(0, 8);
}

async function getDocs(env, paths) {
  const q = paths.map((p) => encodeURIComponent(p)).join(",");
  const r = await fetch(`${SB}/rest/v1/docs?select=path,data&path=in.(${q})`, { headers: sbH(env) });
  const out = {}; if (!r.ok) return out;
  for (const x of await r.json()) out[x.path] = x.data;
  return out;
}

// everyone who can have friends: id → {id, name, user}
export function people(reg, owner) {
  const out = { dj: { id: "dj", name: "DJ", user: String((owner && owner.user) || "") } };
  for (const u of Object.values((reg && reg.users) || {})) {
    if (!u || !u.id || u.id === "dj" || u.id === "tester") continue;
    out[u.id] = { id: u.id, name: String(u.name || u.id).trim().slice(0, 30), user: String(u.user || ""), fam: u.via !== "app" };
  }
  return out;
}
// a typed username → that person's id: their username, or for people from before usernames their id or first name
export function findUser(all, typed) {
  const t = String(typed || "").trim().toLowerCase().replace(/^@/, "");
  if (!t) return null;
  for (const p of Object.values(all)) if (p.user && p.user === t) return p.id;
  for (const p of Object.values(all)) {
    if (p.user) continue;
    if (p.id.toLowerCase() === t || p.name.toLowerCase().replace(/[^a-z0-9]/g, "") === t) return p.id;
  }
  return null;
}
export const pairKey = (a, b) => [a, b].sort().join("|");
// One person's friends (both said yes), id → the name shown to them. The one rule for "whose things can I see": everyone is a
// user, there's no family list (DJ, Dec 29, 2026). Never a friend's friends. Reads users/registry, users/owner (may be left
// out: it only holds DJ's username) and users/friends. Two friends with the same first name get their last initial ("Sam R.").
export function friendsOf(reg, owner, doc, me) {
  const out = {}, n = {};
  const w = lists(doc, people(reg, owner), me).friends.map((f) => ({ id: f.id, p: f.name.split(/\s+/) }));
  for (const f of w) { const k = f.p[0].toLowerCase(); n[k] = (n[k] || 0) + 1; }
  for (const f of w) out[f.id] = f.p[0].slice(0, 20) + (n[f.p[0].toLowerCase()] > 1 && f.p.length > 1 ? " " + f.p[f.p.length - 1][0].toUpperCase() + "." : "");
  return out;
}
// my friends, the people asking me, the people I asked
export function lists(doc, all, me) {
  const pairs = (doc && doc.pairs) || {}, asks = (doc && doc.asks) || {};
  const pub = (id) => ({ id, name: all[id].name, user: all[id].user });  // never the fam flag
  const friends = [], inn = [], out = [];
  for (const k in pairs) { const [a, b] = k.split("|"); const o = a === me ? b : b === me ? a : null; if (o && all[o]) friends.push(pub(o)); }
  for (const k in asks) { const [f, t] = k.split(">"); if (t === me && all[f]) inn.push(pub(f)); else if (f === me && all[t]) out.push(pub(t)); }
  const byName = (x, y) => x.name.localeCompare(y.name);
  return { friends: friends.sort(byName), asks: inn.sort(byName), sent: out.sort(byName) };
}

export async function friendsRoute(env, me, p, { patchDoc }) {
  if (me.id === "tester" && p.action !== "list") return { error: "The test account can't add friends." };
  const d = await getDocs(env, ["users/registry", "users/owner", "users/friends"]);
  const all = people(d["users/registry"], d["users/owner"]);
  const doc = d["users/friends"] || {}; doc.pairs = doc.pairs || {}; doc.asks = doc.asks || {};
  const now = new Date().toISOString(), act = String(p.action || "list"), other = String(p.id || "");
  const save = async (field, set, drop) => {
    const w = await patchDoc(env, "users/friends", field, set, drop);
    if (w && w.ok === false) throw new Error("Couldn't save");
    Object.assign(doc[field], set); drop.forEach((k) => delete doc[field][k]);
  };
  const friends = (o) => !!doc.pairs[pairKey(me.id, o)];
  let note = "";
  if (act === "ask") {
    const o = p.id && all[String(p.id)] && String(p.id) !== "tester" ? String(p.id) : findUser(all, p.user);
    if (!o) return { error: "No one has that username." };
    if (o === me.id) return { error: "That's you." };
    if (friends(o)) note = all[o].name + " is already your friend.";
    else if (doc.asks[o + ">" + me.id]) { await save("pairs", { [pairKey(me.id, o)]: now }, []); await save("asks", {}, [o + ">" + me.id]); note = "You and " + all[o].name + " are friends now."; }
    else {
      if (Object.keys(doc.asks).filter((k) => k.startsWith(me.id + ">")).length >= MAX_ASKS) return { error: "Too many people waiting on you. Cancel one first." };
      if (!doc.asks[me.id + ">" + o]) {
        await save("asks", { [me.id + ">" + o]: now }, []);
        await tell(env, o, { title: "Friend request", body: (all[me.id] || {}).name + " wants to be your friend on Slate. Open Today's Slate and tap Friends to say yes.", tag: "friend-" + me.id, thread: "friends" });
      }
      note = "Asked " + all[o].name + ". You'll see each other's slates once they say yes.";
    }
  } else if (act === "accept") {
    if (!doc.asks[other + ">" + me.id] || !all[other]) return { error: "That ask is gone." };
    if (Object.keys(doc.pairs).filter((k) => k.split("|").includes(me.id)).length >= MAX_FRIENDS) return { error: "You have " + MAX_FRIENDS + " friends already." };
    await save("pairs", { [pairKey(me.id, other)]: now }, []);
    await save("asks", {}, [other + ">" + me.id, me.id + ">" + other]);
    await tell(env, other, { title: "New friend", body: (all[me.id] || {}).name + " said yes. You can see each other's slates now: tap Friends on Today's Slate.", tag: "friend-" + me.id, thread: "friends" });
  } else if (act === "no") await save("asks", {}, [other + ">" + me.id]);
  else if (act === "cancel") await save("asks", {}, [me.id + ">" + other]);
  else if (act === "remove") await save("pairs", {}, [pairKey(me.id, other)]);
  else if (act === "slate") {
    const date = String(p.date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "bad date" };
    if (!all[other] || !friends(other)) return { error: "Only a friend's slate can be seen." };
    const r = await fetch(`${SB}/rest/v1/docs?select=people:data->people&path=eq.${encodeURIComponent("alertsets/" + date)}`, { headers: sbH(env) });
    const rows = r.ok ? await r.json() : [], ppl = (rows[0] || {}).people;
    const prefix = other === "dj" ? "" : "u/" + other + "/";
    const w = Array.isArray(ppl) ? ppl.find((x) => x && x.prefix === prefix) : null;
    return { ok: true, name: all[other].name, games: w && Array.isArray(w.slate) ? [...new Set(w.slate.map(String))].slice(0, 60) : null };
  } else if (act === "search") {
    const l = lists(doc, all, me.id), is = {};
    l.friends.forEach((x) => { is[x.id] = "friend"; }); l.sent.forEach((x) => { is[x.id] = "sent"; }); l.asks.forEach((x) => { is[x.id] = "asks"; });
    return { ok: true, people: search(all, p.q, me.id).map((x) => ({ id: x.id, name: x.name, user: x.user, is: is[x.id] || "" })) };
  } else if (act !== "list") return { error: "bad action" };
  return Object.assign({ ok: true, me: (all[me.id] || {}).user || "", note }, lists(doc, all, me.id));
}
