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
const FRESH = { "2026-12-31": { dj: "2027-01-01T07:00:00.000Z" } };
// Days DJ picks the ten himself from every clip of the day (Jan 1, 2027: "Let me pick clips today for yesterday"), a one-time thing, not a daily job.
// scripts/bestplays.py has the same list and saves the clips as plays/in-try-<day>. His ten become plays/<day> (by: "dj", "was": what each
// picker had, to judge them by); rankings of the list before it no longer count. The test account's ten go to plays/test-<day> instead.
const CHOOSE = ["2026-12-31"], CH_MIN = 5, CH_MAX = 10;
const since = (day, ranks, doc) => Object.fromEntries(Object.entries(ranks || {}).filter(([u, x]) => !(x.at < (FRESH[day] || {})[u]) && !(doc && doc.by === "dj" && x.at < doc.at)));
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
  const mayChoose = me.admin || me.id === "tester", sets = me.id === "tester" ? "plays/test-" : "plays/";
  if (p.action === "pool" || p.action === "choose") {
    const day = String(p.day || ""); if (!mayChoose || CHOOSE.indexOf(day) === -1) return json({ error: "Not open" }, 403);
    let q; try { q = await read(env, ["plays/in-try-" + day, "plays/try-" + day, "plays/" + day, "plays/test-" + day]); } catch { return json({ error: "Couldn't read the clips. Try again." }, 502); }
    const src = q["plays/in-try-" + day], set = q[sets + day] || {}; if (!src) return json({ error: "The clips aren't ready yet. Try again in a few minutes." }, 503);
    const all = [...(src.cands || []), ...(src.rest || [])], ids = (x) => ((x && x.plays) || []).map((c) => c.id), claude = ids(q["plays/try-" + day]), rules = ids(src.backup), say = {};
    ((q["plays/try-" + day] || {}).plays || []).forEach((c) => { if (c.say) say[c.id] = c.say; });
    if (p.action === "pool") {
      const games = {}; all.forEach((c) => { games[c.ev] = games[c.ev] || { lg: c.lg, start: c.start, note: c.note, a: c.a, h_: c.h_, fin: c.fin }; });
      return json({ ok: true, day, games, claude, rules, mine: set.by === "dj" ? ids(set) : [], clips: all.map((c, i) => ({ id: c.id, ev: c.ev, h: c.h, ds: c.ds || undefined, say: say[c.id], why: c.why, when: c.when, sa: c.sa, sh: c.sh, d: c.d, mp4: c.mp4, th: c.th, at: c.at, x: i >= (src.cands || []).length ? 1 : undefined })) });
    }
    const r = Array.isArray(p.r) ? p.r.map(String) : [], by = Object.fromEntries(all.map((c) => [c.id, c]));
    if (r.length < CH_MIN || r.length > CH_MAX || r.some((id) => !Object.prototype.hasOwnProperty.call(by, id)) || new Set(r).size !== r.length) return json({ error: "Pick between " + CH_MIN + " and " + CH_MAX + " plays" }, 400);
    const plays = r.map((id) => { const { pid, ds, ...c } = by[id]; return say[id] ? { ...c, say: say[id] } : c; }).sort((x, y) => String(x.at).localeCompare(String(y.at)));
    const doc = { v: (q["plays/" + day] || {}).v || (src.backup || {}).v || 1, day, at: new Date(now).toISOString(), n: all.length, by: "dj", was: { rules, claude }, plays };
    const w = await rpc(env, "mirror_doc", { p_path: sets + day, p_data: doc, p_merge: false }); if (!w.ok) return json({ error: "Couldn't save your plays. Try again." }, 502);
    return json({ ok: true, day, plays, mine: [], choose: 2 });
  }
  let d; try { d = await read(env, [...days.map((x) => "plays/" + x), ...(me.id === "tester" ? CHOOSE.map((x) => sets + x) : []), ...days.map((x) => pre + x), "users/registry", "users/owner", "users/friends"]); } catch { return json({ error: "Couldn't read the plays. Try again." }, 502); }
  if (me.id === "tester") CHOOSE.forEach((x) => { if (d[sets + x]) d["plays/" + x] = d[sets + x]; });
  // the newest series, yesterday's or (before it is built, or after a day with too few plays) the one before
  const has = (x) => (((d["plays/" + x] || {}).plays) || []).length > 0, day = days.slice(0, 2).find(has);
  if (!day) return json({ ok: true, day: "" });
  const doc = d["plays/" + day], ids = idsOf(doc), path = pre + day, ranks = since(day, (d[path] || {}).ranks, doc), fresh = (FRESH[day] || {})[me.id];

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
  const out = { ok: true, day, plays: p.action === "get" ? doc.plays : undefined, mine: onList(me.id), fresh: p.action === "get" ? fresh : undefined };
  if (p.action === "get" && mayChoose && CHOOSE.indexOf(day) !== -1) out.choose = doc.by === "dj" ? 2 : 1;   // 2: his ten are in
  if (out.mine.length) {
    const names = friendsOf(d["users/registry"], d["users/owner"], d["users/friends"], me.id);
    out.all = tally(ranks, ids); out.friends = Object.keys(ranks).filter((id) => id !== me.id && names[id] && onList(id).length).map((id) => ({ n: names[id], r: onList(id) }));
  }
  // the day before's top play, once anyone ranked it
  const was = days[days.indexOf(day) + 1], t = has(was) ? tally(since(was, (d[pre + was] || {}).ranks, d["plays/" + was]), idsOf(d["plays/" + was])) : { n: 0, by: {} }, w = t.n ? d["plays/" + was].plays.find((x) => x.id === winner(t)) : null;
  if (w) out.last = { day: was, h: w.h, n: t.n };
  return json(out);
}
