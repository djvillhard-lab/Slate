// Games that moved to another day (4.75.0, Jan 1, 2027: the Rose Bowl, rained out on Friday and played on Saturday).
// scripts/slates.py finds them and keeps slates/moved: { games: { "<ESPN event>": { lg, id, from, to, start, on, ... } } } (the fields are
// explained there). ESPN can leave such a game on its old day's list with the new time, so everything that asks ESPN for one day's games
// also has to read that list (on) and take just that game from it.
export async function movesOf(env, getDoc) { return ((await getDoc(env, "slates/moved").catch(() => null)) || {}).games || {}; }
const etDay = (iso) => (Date.parse(iso) ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)).replace(/-/g, "") : "");   // ESPN's lists go by Eastern dates
// [[event, list]]: this league's games now played on this date (YYYYMMDD) that ESPN still lists under another one
export function strays(moves, lg, ymd) {
  return Object.entries(moves || {}).filter(([, m]) => m && m.lg === lg && m.on && m.on !== ymd && etDay(m.start) === ymd).map(([ev, m]) => [ev, m.on]);
}
// games on this date's list that are now played on another day
export function gone(moves, lg, ymd) { return new Set(Object.entries(moves || {}).filter(([, m]) => m && m.lg === lg && m.on === ymd && etDay(m.start) !== ymd).map(([ev]) => ev)); }
