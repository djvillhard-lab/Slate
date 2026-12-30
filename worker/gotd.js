// DJ picks the Game of the day (DJ, Dec 29, 2026). Admin only; the feedback reader key may list, so a later thread can learn from
// the picks (scripts/gotd.py --report).
//   POST /api/gotd {pass, action: "list"}                        → {days, picks, now: today's gotd}
//   POST /api/gotd {pass, action: "picks"}                       → {picks: {day: {id, name}}}   today and later, for the row on the slate
//   POST /api/gotd {pass, action: "pick", day, id, tags, note}   → {pick, live}   live: today's slate changed right away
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

export async function gotdRoute(env, p, { whoIs, getDoc, patchDoc, json }, now = Date.now()) {
  p = p || {};
  const admin = !!p.pass && ((await whoIs(env, p.pass)) || {}).admin === true;
  if (!admin && !(p.action === "list" && p.key && (await shaHex(p.key)) === READER_HASH)) return json({ error: "Not allowed" }, 403);
  if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
  if (p.action === "picks") {
    const all = ((await getDoc(env, "users/gotd-picks")) || {}).days || {}, out = {};
    for (const d of Object.keys(all)) if (d >= ctDay(now)) out[d] = { id: all[d].id, name: all[d].name };
    return json({ ok: true, picks: out });
  }
  const today = ctDay(now), [opt, pk, cur] = await Promise.all([getDoc(env, "users/gotd-options"), getDoc(env, "users/gotd-picks"), curGotd(env, today)]);
  const days = {}, picks = (pk && pk.days) || {};
  for (const d of Object.keys((opt && opt.days) || {}).sort()) if (d >= today) days[d] = opt.days[d];
  if (p.action === "list") return json({ ok: true, today, days, picks, now: cur });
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
