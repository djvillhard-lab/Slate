// DJ picks the Game of the day (DJ, Dec 29, 2026). Admin only; the feedback reader key may list, so a later thread can learn from
// the picks (scripts/gotd.py --report).
//   POST /api/gotd {pass, action: "list"}                        → {days, picks, now: today's gotd}
//   POST /api/gotd {pass, action: "picks"}                       → {picks: {day: {id, name}}, open}   today and later, for the row on the slate
//   POST /api/gotd {pass, action: "pick", day, id, tags, note}   → {pick, live}   live: today's slate changed right away
// open: [{day, was?}], the days that can be picked and have no pick of DJ's, for the alert in the bell (4.77.0). was: the game DJ had chosen, when it
// moved to another day or was postponed (slates/moved, scripts/slates.py); that day then counts as not picked, here and in the picker.
// The games come from users/gotd-options (scripts/gotd.py, after the morning build); picks are kept in users/gotd-picks. A pick for
// a later day is put on that day's slate by the morning build. One for today replaces slates/<day>.gotd here, and only that field,
// so it can't undo a save the ten-minute run is making; that run puts it back if its own save crossed this one.
import { READER_HASH } from "./usage.js";
const SB = "https://xpkzcdaawaqiqgwkkwst.supabase.co";
export const GOTD_TAGS = ["More at stake", "Better teams", "Rivalry", "Bigger names", "Star players", "Bigger sport", "One of my teams"];
const FIELDS = ["id", "why", "awayRecord", "homeRecord", "by", "slate", "rule", "at", "g"];
const ctDay = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const shaHex = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s || ""))))].map((x) => x.toString(16).padStart(2, "0")).join("");
export const gameName = (g) => (g ? `${g.away} at ${g.home}` : "");

// can this day's pick still change? Not once the game that is the pick now, or the new one, has started
export function gotdLocked(games, curId, newId, now) {
  return [curId, newId].some((id) => { const g = id && games.find((x) => x.id === id); return !!g && Date.parse(g.start) <= now; });
}
async function curGotd(env, day) {
  const r = await fetch(`${SB}/rest/v1/docs?select=gotd:data->gotd&path=eq.${encodeURIComponent("slates/" + day)}`, { headers: { apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET } });
  if (!r.ok) throw new Error("Couldn't read the day's slate. Try again.");
  return ((await r.json())[0] || {}).gotd || null;
}

// a few small values out of one document, never the whole thing: the options hold every game of four days
async function docBits(env, path, select) {
  const r = await fetch(`${SB}/rest/v1/docs?select=${encodeURIComponent(select)}&path=eq.${encodeURIComponent(path)}`, { headers: { apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET } });
  if (!r.ok) throw new Error("Couldn't read the picks. Try again.");
  return (await r.json())[0] || {};
}
// did this day lose this game? (a moved game can get "-2" on its new day; baseball's "-2" is a doubleheader's second game)
export function gotdGone(moved, day, id) {
  return Object.values((moved && moved.games) || {}).some((m) => m && m.from === day && m.to !== day && (m.id === id || (m.lg !== "mlb" && String(m.id).replace(/-\d+$/, "") === id)));
}
// DJ's picks that still stand, and the days still to choose
export function gotdOpen(picks, moved, days) {
  const live = {}, was = {};
  for (const d of Object.keys(picks || {})) { if (!gotdGone(moved, d, picks[d].id)) live[d] = picks[d]; else was[d] = { id: picks[d].id, name: picks[d].name }; }
  return { live, open: days.filter((d) => !live[d]).sort().map((d) => (was[d] ? { day: d, was: was[d] } : { day: d })) };
}
const addDays = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

export async function gotdRoute(env, p, { whoIs, getDoc, patchDoc, json }, now = Date.now()) {
  p = p || {};
  const admin = !!p.pass && ((await whoIs(env, p.pass)) || {}).admin === true;
  if (!admin && !((p.action === "list" || p.action === "picks") && p.key && (await shaHex(p.key)) === READER_HASH)) return json({ error: "Not allowed" }, 403);
  if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
  if (p.action === "picks") {
    const t = ctDay(now), four = [0, 1, 2, 3].map((n) => addDays(t, n));
    const [pk, bits, mv] = await Promise.all([getDoc(env, "users/gotd-picks"), docBits(env, "users/gotd-options", four.map((d, i) => `d${i}:data->days->"${d}"->slate`).join(",")), getDoc(env, "slates/moved")]);
    const o = gotdOpen((pk && pk.days) || {}, mv, four.filter((d, i) => bits["d" + i])), out = {};
    for (const d of Object.keys(o.live)) if (d >= t) out[d] = { id: o.live[d].id, name: o.live[d].name };
    return json({ ok: true, picks: out, open: o.open });
  }
  const today = ctDay(now), [opt, pk, cur, mv] = await Promise.all([getDoc(env, "users/gotd-options"), getDoc(env, "users/gotd-picks"), curGotd(env, today), getDoc(env, "slates/moved")]);
  const days = {}, picks = (pk && pk.days) || {};
  for (const d of Object.keys((opt && opt.days) || {}).sort()) if (d >= today) {
    // the options are written once a morning: a game that has left the day since can't be chosen
    const o = opt.days[d], games = o.games.filter((g) => !gotdGone(mv, d, g.id)), has = (id) => games.some((g) => g.id === id);
    if (games.length) days[d] = games.length === o.games.length ? o : { ...o, games, top: o.top.filter(has), slate: has(o.slate) ? o.slate : games[0].id };
  }
  if (p.action === "list") { const o = gotdOpen(picks, mv, Object.keys(days)); return json({ ok: true, today, days, picks: admin ? o.live : picks, open: o.open, now: cur }); }
  if (p.action !== "pick") return json({ error: "bad request" }, 400);

  const day = String(p.day || ""), o = Object.hasOwn(days, day) ? days[day] : null, g = o && o.games.find((x) => x.id === String(p.id || ""));
  if (!g) return json({ error: "That game isn't on that day's list" }, 400);
  const live = day === today && !!(cur && cur.id), curId = day === today ? (cur && cur.id) || "" : "", old = Object.hasOwn(picks, day) ? picks[day] : null;
  // the reasons can still be added after the start; the game can't change
  if (gotdLocked(o.games, curId, curId === g.id ? "" : g.id, now) && !(curId === g.id && old)) return json({ error: "Too late to change this one: a game has started" }, 409);
  const sid = (live && cur.slate && cur.slate.id) || (live && cur.by !== "dj" && cur.id) || o.slate, sg = o.games.find((x) => x.id === sid);
  const pick = { id: g.id, name: gameName(g), lg: g.league, at: new Date(now).toISOString(), slate: { id: sid || "", name: gameName(sg), lg: sg ? sg.league : "" }, shown: o.top,
    tags: (Array.isArray(p.tags) ? p.tags : []).filter((t) => GOTD_TAGS.includes(t)), note: String(p.note || "").replace(/\s+/g, " ").trim().slice(0, 200) };
  const r = await patchDoc(env, "users/gotd-picks", "days", { [day]: pick });
  if (!r || r.ok === false) return json({ error: "Couldn't save that. Try again." }, 502);
  let put = null;
  if (live && cur.id !== g.id) {
    put = { id: g.id, why: g.why, by: "dj", slate: cur.slate || { id: cur.id, why: cur.why }, rule: cur.rule || 1, at: pick.at };
    if (g.awayRecord) put.awayRecord = g.awayRecord;
    if (g.homeRecord) put.homeRecord = g.homeRecord;
    // every field of the old game goes, its event number too: the next ten-minute run fills that in for the new one
    const w = await patchDoc(env, "slates/" + day, "gotd", put, FIELDS.filter((k) => !(k in put)));
    if (!w || w.ok === false) put = null;   // saved all the same: the ten-minute run puts it on
  }
  return json({ ok: true, day, pick, live: put });
}
