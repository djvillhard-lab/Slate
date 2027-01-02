import { friendsOf } from "./friends.js";
import { tellDJ } from "./signup.js";
// Best plays of the day (DJ, Dec 31, 2026: "Slate builds a series of the best plays from the previous day, users watch them all and rank
// their favorites"). The plays are picked by scripts/bestplays.py and saved once to plays/<day>, so everyone ranks the same list.
//   users/plays-<day>   { v, day, ranks: { "<user>": { n: first name, r: [play ids, the favorite first], at } } }   (test account: users/plays-test-<day>)
// A first place is worth 5 points, then 4, 3, 2, 1. Everyone's rankings are added up with no names on them; names are shown for friends
// only, and nothing about other people's rankings goes out until you have saved your own.
// Open to everyone who is logged in since DJ's yes on Jan 1, 2027 ("Make top 10 clips available to all users").
export const RANK_MAX = 5;
// DJ, Jan 2, 2027: "Remind me each day to view the clips and after I approve in app, it will release for all users. Allow me to select ones I
// want you to swap too". From FROM's plays on, only an admin gets a new set until he approves it (plays/<day>.ok = when). Everyone else
// keeps the set before until then. He starts with SHOW plays, Slate's ten and its next five ("Include 15 total clips and I'll cut 5 and/or ask for swaps"),
// and says keep (1), cut (2) or swap (3) for each. Each choice is saved by itself in plays/<day>.cuts, so nothing is lost if he stops halfway. A swapped play
// brings in the next of the spares. Approving saves the ids that go out (final). At AUTO the best ten he didn't cut go out, the ones he kept first.
// AUTO: the Central hour a set goes out by itself when nobody approved it, swaps included; 0 = never. DJ, Jan 2: "release them at noon actually. Even if I haven't approved".
export const FROM = "2027-01-01", AUTO = 12, LEAST = 5, TOP = 10, SHOW = 15;
const best = (doc) => [...(doc.plays || [])].sort((x, y) => (x.no || 99) - (y.no || 99)).concat((doc.spare || []).filter((x) => !(doc.plays || []).some((y) => y.id === x.id)));
const cutOf = (doc, x) => (doc.cuts || {})[x.id] || 0, swaps = (doc) => best(doc).filter((x) => cutOf(doc, x) === 3).length;
// the plays in front of DJ: the first 15 and one more for each swapped away; how many are left to swap in; and the set everyone gets
// plays DJ took from the headline check (plays-missed.js) join at the end: extra = { id: clip }
const extras = (doc) => Object.values(doc.extra || {}).filter((x) => x && x.id && !best(doc).slice(0, SHOW + swaps(doc)).some((y) => y.id === x.id));
export const shown = (doc) => best(doc).slice(0, SHOW + swaps(doc)).concat(extras(doc)).filter((x) => cutOf(doc, x) !== 3);
const spares = (doc) => Math.max(0, best(doc).length - SHOW - swaps(doc));
export function setOf(doc) {
  if (!doc || (doc.ok && !doc.final) || (!(doc.spare || []).length && !doc.final && !doc.cuts && !doc.extra)) return (doc && doc.plays) || [];
  const all = best(doc).filter((x) => !(doc.extra || {})[x.id]).concat(Object.values(doc.extra || {})), on = doc.final ? all.filter((x) => doc.final.indexOf(x.id) !== -1) : shown(doc).filter((x) => cutOf(doc, x) !== 2).sort((x, y) => (cutOf(doc, y) === 1) - (cutOf(doc, x) === 1)).slice(0, TOP);
  return on.sort((x, y) => String(x.at).localeCompare(String(y.at)));
}
export const ctHour = (ms) => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "2-digit", hourCycle: "h23" }).format(new Date(ms)));
export const isOut = (day, doc, now) => day < FROM || !!(doc && doc.ok) || (!!AUTO && (day0(now) > next(day) || (day0(now) === next(day) && ctHour(now) >= AUTO)));
// Jan 1's set was already out when DJ asked to approve it too ("Add the new clips feature for me as admin for today"). Until he does, whoever ranked it
// keeps it, a phone that has it open can still save, and the rest get no set rather than the one before, so the likes on their phones stay
const HELD = "2027-01-01";
const next = (day) => back(day, -1);
// a person's start over on one day's plays: { day: { user: when } }. Their ranking saved before then no longer counts, and their phone forgets
// what it had watched and liked (bpMem). DJ asked for his on Jan 1, 2027
const FRESH = { "2026-12-31": { dj: "2027-01-01T16:45:00.000Z" } };
const since = (day, ranks) => Object.fromEntries(Object.entries(ranks || {}).filter(([u, x]) => !(x.at < (FRESH[day] || {})[u])));
const DB = "https://xpkzcdaawaqiqgwkkwst.supabase.co/rest/v1/docs?select=path,data&";
const day0 = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const back = (day, n) => { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
export const yesterday = (now) => back(day0(now), 1);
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
const idsOf = (doc) => { const o = {}; setOf(doc).forEach((p) => { o[p.id] = 1; }); return o; };

export async function bestPlaysRoute(req, env, { json, whoIs, rpc, patchDoc }, now = Date.now()) {
  let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
  if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
  const pre = "users/plays-" + (me.id === "tester" ? "test-" : ""), days = [1, 2].map((n) => back(day0(now), n));
  let d; try { d = await read(env, [...days.map((x) => "plays/" + x), ...days.map((x) => pre + x), "users/registry", "users/owner", "users/friends"]); } catch { return json({ error: "Couldn't read the plays. Try again." }, 502); }
  // the newest series, yesterday's or (before it is built, or after a day with too few plays) the one before
  const has = (x) => (((d["plays/" + x] || {}).plays) || []).length > 0 && (me.admin || isOut(x, d["plays/" + x], now) || (x === HELD && (((d[pre + x] || {}).ranks || {})[me.id] || (p.action === "rank" && p.day === x)))), day = days[0] === HELD && !has(HELD) && d["plays/" + HELD] ? "" : days.find(has);
  if (!day) return json({ ok: true, day: "" });
  const doc = d["plays/" + day], ids = idsOf(doc), path = pre + day, ranks = since(day, (d[path] || {}).ranks), fresh = (FRESH[day] || {})[me.id];

  // DJ's look at a new set before anyone else has it
  const waiting = !isOut(day, doc, now);
  if (p.action === "swap") return json({ error: "Reviewing works a new way now. Close Slate and open it again." }, 409);   // pages from before 4.81
  if (p.action === "mark" || p.action === "approve") {
    if (!me.admin) return json({ error: "Only the admin can do that" }, 403);
    if (p.day !== day) return json({ error: "A new set of plays is ready. Close Slate and open it again." }, 409);
    if (!waiting) return json({ error: "This set is already out to everyone." }, 409);
    const on = shown(doc), has = (id) => on.some((x) => x.id === id);
    if (p.action === "approve") {
      const keep = [...new Set((Array.isArray(p.keep) ? p.keep : Array.isArray(p.has) ? p.has : []).map(String))];
      if (keep.length < LEAST || keep.length > TOP) return json({ error: "Keep between " + LEAST + " and " + TOP + " plays" }, 400);
      if (!keep.every(has)) return json({ error: "The plays changed on another device. Close Slate and open it again." }, 409);
      const last = { ok: new Date(now).toISOString(), final: keep }, w = await rpc(env, "mirror_doc", { p_path: "plays/" + day, p_data: last, p_merge: true }); if (!w.ok) return json({ error: "Couldn't save that. Try again." }, 502);
      return json({ ok: true, day, plays: setOf(Object.assign({}, doc, last)), mine: [] });
    }
    if (p.to === "add") {   // a clip from the headline check: in with the rest, still to be decided
      const m = await read(env, ["plays/missed-" + day]).catch(() => ({})), it = ((m["plays/missed-" + day] || {}).items || []).find((x) => x.clip && x.clip.id === String(p.id)); if (!it) return json({ error: "That clip isn't there anymore" }, 409);
      const w = await patchDoc(env, "plays/" + day, "extra", { [it.clip.id]: it.clip }); if (!w.ok) return json({ error: "Couldn't save that. Try again." }, 502);
      return json({ ok: true, day, add: it.clip, left: spares(doc) });
    }
    const id = String(p.id || ""), to = ["", "keep", "cut", "swap"].indexOf(p.to); if (to < 1 || !has(id)) return json({ error: "The plays changed on another device. Close Slate and open it again." }, 409);
    if (to === 3 && !spares(doc)) return json({ error: "Slate has no more good plays from that day. Cut it instead." }, 409);
    const w = await patchDoc(env, "plays/" + day, "cuts", { [id]: to }); if (!w.ok) return json({ error: "Couldn't save that. Try again." }, 502);
    const then = Object.assign({}, doc, { cuts: Object.assign({}, doc.cuts, { [id]: to }) }), add = to === 3 ? shown(then).filter((x) => !has(x.id))[0] : undefined;
    return json({ ok: true, day, add, left: spares(then) });
  }
  if (p.action === "rank") {
    if (waiting && me.admin) return json({ error: "Approve this set first" }, 409);
    if (p.day !== day) return json({ error: "A new set of plays is out. Open it again to rank them." }, 409);
    const r = Array.isArray(p.r) ? p.r.map(String) : [];
    if (r.some((id) => !ids[id])) return json({ error: "One of these plays was replaced. Close Slate and open it again." }, 409);
    if (!r.length || r.length > RANK_MAX || r.some((id) => !ids[id]) || new Set(r).size !== r.length) return json({ error: "That ranking couldn't be read" }, 400);
    const mine = { n: String(me.name || me.id).split(" ")[0].slice(0, 20), r, at: new Date(now).toISOString() };
    if (!d[path]) { const w = await rpc(env, "mirror_doc", { p_path: path, p_data: { v: 1, day, ranks: {} }, p_merge: true }); if (!w.ok) return json({ error: "Couldn't save your ranking. Try again." }, 502); }   // merge: never clears a ranking saved a moment ago
    const w = await patchDoc(env, path, "ranks", { [me.id]: mine }); if (!w.ok) return json({ error: "Couldn't save your ranking. Try again." }, 502);
    ranks[me.id] = mine;
  } else if (p.action !== "get") return json({ error: "bad request" }, 400);

  const onList = (u) => ((ranks[u] || {}).r || []).filter((id) => ids[id]);   // a list remade with new rules can lose a ranked play
  const out = { ok: true, day, v: doc.v, plays: p.action === "get" ? (waiting && me.admin ? shown(doc) : setOf(doc)) : undefined, mine: onList(me.id), review: waiting && me.admin ? { left: spares(doc), cuts: doc.cuts || {}, top: TOP, least: LEAST } : undefined, fresh: p.action === "get" ? fresh : undefined };
  if (out.mine.length) {
    const names = friendsOf(d["users/registry"], d["users/owner"], d["users/friends"], me.id);
    out.all = tally(ranks, ids); out.friends = Object.keys(ranks).filter((id) => id !== me.id && names[id] && onList(id).length).map((id) => ({ n: names[id], r: onList(id) }));
  }
  if (out.review && p.action === "get") { const m = (await read(env, ["plays/missed-" + day]).catch(() => ({})))["plays/missed-" + day]; if (m && m.done === "ok") out.review.missed = { n: m.n, items: m.items || [] }; }
  return json(out);
}

// the daily reminder on DJ's phones: once, from 8 AM Central, when yesterday's set is there and not approved yet (asked hourly until noon)
export async function playsRemind(env, getDoc, rpc, now = Date.now()) {
  const h = ctHour(now), day = back(day0(now), 1); if (h < 8 || h > 12 || day < FROM) return;
  const doc = await getDoc(env, "plays/" + day); if (!doc || !(doc.plays || []).length || doc.ok || doc.told || isOut(day, doc, now)) return;
  const w = await rpc(env, "mirror_doc", { p_path: "plays/" + day, p_data: { told: new Date(now).toISOString() }, p_merge: true }); if (!w.ok) return;   // noted first: one reminder a day, never two
  await tellDJ(env, getDoc, { title: "Yesterday's best plays need your OK", body: shown(doc).length + " plays to check. Open the bell in Slate. Everyone gets them when you approve, or at noon.", tag: "plays-ok", thread: "plays" });
}
