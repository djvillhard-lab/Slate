// Phone alerts, every minute from the worker's cron: live scores straight from ESPN, sent as Web Push.
// Who follows what (each person's slate, teams and custom items, plus the day's games) comes from alertsets/<D>,
// written by the tick job. Settings: <prefix>prefs/notify, phones: <prefix>prefs/push, sent: <prefix>prefs/sent-<D>.
// The VAPID key is derived from SLATE_KEY (or, until that is set, SUPABASE_SECRET); its public half is in the app.

import { slateKey } from "./key.js";
import { keepList } from "./read.js";
const SB = "https://xpkzcdaawaqiqgwkkwst.supabase.co";
const VAPID_PUBLIC = "BGOiSg4w33W5Lui867BMvNq2fDnRLjdoOADhr5Vx_C2gOaibYV8joMK8K6ibx9o8sZFByk_K107NupNiJNORWNY";
const LA_LINGER = 30 * 60;  // a finished game's live notification stays this many seconds after the final (3.112.0: 20 minutes; 3.113.0, DJ: 30)
const PATHS = {
  nfl: ["football/nfl"], ncaaf: ["football/college-football&groups=80&limit=500", "football/college-football&groups=81&limit=500"],
  nba: ["basketball/nba"], wnba: ["basketball/wnba"], ncaam: ["basketball/mens-college-basketball&groups=50&limit=500"],
  ncaaw: ["basketball/womens-college-basketball&groups=50&limit=500"], nhl: ["hockey/nhl"], mlb: ["baseball/mlb"], mls: ["soccer/usa.1"],
  epl: ["soccer/eng.1"], ucl: ["soccer/uefa.champions"], uel: ["soccer/uefa.europa"], laliga: ["soccer/esp.1"], seriea: ["soccer/ita.1"],
  bundesliga: ["soccer/ger.1"], ligue1: ["soccer/fra.1"], facup: ["soccer/eng.fa"],
  intl: ["soccer/fifa.friendly", "soccer/uefa.nations", "soccer/concacaf.nations.league", "soccer/uefa.euroq", "soccer/fifa.worldq.uefa", "soccer/fifa.worldq.conmebol", "soccer/fifa.worldq.concacaf", "soccer/concacaf.gold", "soccer/conmebol.america", "soccer/fifa.world"],
};
const DEFAULTS = { enabled: true, brief: { on: true, hour: 9, myTeams: true, lineup: true, topGames: true }, reminders: { lineup: true, myTeams: true },
  finals: { myTeams: true, lineup: false }, live: { myTeams: false }, upsets: { on: false }, special: { on: false, bball: true, hockey: true, soccer: true, baseball: true },
  close: { lineup: true, myTeams: true }, ot: { lineup: true, myTeams: true }, goals: { myTeams: false }, lineups: { myTeams: true }, follow: { start: true, final: true }, lead: 0,
  liveAct: { on: true, lineup: true, myTeams: false }, quiet: { on: true, start: 23, end: 8 }, days: [0, 1, 2, 3, 4, 5, 6], spoilerFree: false };
const LEAGUE_NAME = { nfl: "NFL", ncaaf: "College Football", nba: "NBA", wnba: "WNBA", ncaam: "Men's College Hoops", ncaaw: "Women's College Hoops", nhl: "NHL", mlb: "MLB", mls: "MLS",
  epl: "Premier League", ucl: "Champions League", uel: "Europa League", laliga: "LaLiga", seriea: "Serie A", bundesliga: "Bundesliga", ligue1: "Ligue 1", facup: "FA Cup", intl: "International" };
const NATIONAL = ["ABC", "CBS", "NBC", "FOX", "ESPN", "ESPN2", "ESPNU", "ESPNEWS", "TNT", "TBS", "truTV", "FS1", "FS2", "CBSSN", "USA", "NBA TV", "NHL Network", "MLB Network", "NFL Network", "BTN", "SEC Network", "ACC Network", "CW", "Prime Video", "Peacock", "Netflix"];
const BIG_NET = ["ABC", "CBS", "NBC", "FOX", "ESPN", "TNT", "Prime Video", "Netflix"];
const COLLEGE = { ncaaf: 1, ncaam: 1, ncaaw: 1 };
const SPORT = { nba: "bball", wnba: "bball", ncaam: "bball", ncaaw: "bball", nfl: "football", ncaaf: "football", nhl: "hockey", mlb: "baseball",
  mls: "soccer", epl: "soccer", ucl: "soccer", uel: "soccer", laliga: "soccer", seriea: "soccer", bundesliga: "soccer", ligue1: "soccer", facup: "soccer", intl: "soccer" };

// ---------- Supabase ----------
function sbHeaders(env) { return { apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET }; }
async function getDocs(env, paths) {
  const q = paths.map((p) => encodeURIComponent(p)).join(",");
  const r = await fetch(`${SB}/rest/v1/docs?select=path,data&path=in.(${q})`, { headers: sbHeaders(env) });
  const out = {}; if (!r.ok) return out;
  for (const x of await r.json()) out[x.path] = x.data;
  return out;
}
// The minute job's copies (Dec 2, 2026, Supabase data use): it read the day's alert list (40+ KB) and everyone's alert
// settings every minute, about 70 MB a day, though they change a few times an hour. Now it asks Supabase only for each
// document's last-changed time, and reads in full just the ones that changed since this worker last read them. The copies live
// in the worker's memory, so a fresh start reads everything once, as before. Every answer is a copy, safe to change.
const MEMO = new Map();
async function getDocsFresh(env, paths) {
  const q = paths.map((p) => encodeURIComponent(p)).join(",");
  const r = await fetch(`${SB}/rest/v1/docs?select=path,updated_at&path=in.(${q})`, { headers: sbHeaders(env) });
  if (!r.ok) return getDocs(env, paths);
  const at = {}; for (const x of await r.json()) at[x.path] = x.updated_at;
  for (const p of paths) if (!(p in at)) MEMO.delete(p);
  for (const p of paths) { const m = MEMO.get(p), t = Date.parse(at[p]); if (m && m.mine && !m.u && t >= m.mine[0] && t <= m.mine[1]) m.u = at[p]; }  // our own save (putDoc)
  const need = paths.filter((p) => p in at && (MEMO.get(p) || {}).u !== at[p]);
  if (need.length) {
    const r2 = await fetch(`${SB}/rest/v1/docs?select=path,data,updated_at&path=in.(${need.map((p) => encodeURIComponent(p)).join(",")})`, { headers: sbHeaders(env) });
    if (!r2.ok) return getDocs(env, paths);
    for (const x of await r2.json()) MEMO.set(x.path, { u: x.updated_at, data: x.data });
  }
  if (MEMO.size > 400) for (const k of [...MEMO.keys()].slice(0, MEMO.size - 300)) MEMO.delete(k);
  const out = {}; for (const p of paths) { const m = MEMO.get(p); if (m && p in at) out[p] = structuredClone(m.data); }
  return out;
}
async function putDoc(env, path, data) {
  const t0 = Date.now();
  const r = await fetch(`${SB}/rest/v1/rpc/mirror_doc`, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, sbHeaders(env)), body: JSON.stringify({ p_path: path, p_data: data, p_merge: false }) });
  // Dec 12 (speed): the minute job now runs twice a minute. Its own sent-<D> record changes nearly every run while games are
  // on; keep what it just wrote, so the next run doesn't download it again only because its own save moved the time
  if (r && r.ok && /prefs\/sent-\d/.test(path)) MEMO.set(path, { data: structuredClone(data), mine: [t0 - 60000, Date.now() + 10000] });
  else MEMO.delete(path);
}

// ---------- time (Central) ----------
function ctParts(t, tz) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz || "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false });
  const p = {}; for (const x of f.formatToParts(t)) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24, wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}
// times in each person's own time zone (saved by their phone with their alert settings)
let TZ = "America/Chicago";
function clock(t) { return new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(t); }
function etDay(t) { const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }); return f.format(t).replace(/-/g, ""); }

// ---------- base64url ----------
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function unb64u(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); s += "===".slice((s.length + 3) % 4); const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const enc = new TextEncoder();

// ---------- Web Push (RFC 8291 aes128gcm + VAPID) ----------
async function hmac(key, data) { const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return new Uint8Array(await crypto.subtle.sign("HMAC", k, data)); }
let VAPID_KEY = null;
async function vapidKey(env) {
  if (VAPID_KEY) return VAPID_KEY;
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode("slate-vapid|" + slateKey(env))));
  const pub = unb64u(VAPID_PUBLIC);
  VAPID_KEY = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", d: b64u(d), x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return VAPID_KEY;
}
async function vapidAuth(env, endpoint) {
  const aud = new URL(endpoint).origin;
  const h = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const c = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://slate.djvillhard.workers.dev" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await vapidKey(env), enc.encode(h + "." + c));
  return `vapid t=${h}.${c}.${b64u(sig)}, k=${VAPID_PUBLIC}`;
}
export async function encryptPush(sub, text) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const prkKey = await hmac(auth, shared);
  const ikm = (await hmac(prkKey, cat(enc.encode("WebPush: info\0"), uaPub, asPub, new Uint8Array([1])))).slice(0, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
// Only real browser push services (3.178.3): the address comes from the phone's saved settings, so anything else is refused
// instead of the server posting to wherever a saved setting points.
const PUSH_HOST = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const pushOk = (u) => { try { const x = new URL(String(u)); return x.protocol === "https:" && !x.port && PUSH_HOST.test(x.hostname); } catch (e) { return false; } };
export async function sendPush(env, sub, msg) {
  if (!sub || !pushOk(sub.endpoint)) return 0;
  const body = await encryptPush(sub, JSON.stringify(msg));
  const r = await fetch(sub.endpoint, { method: "POST", body, headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "3600", Urgency: "high", Authorization: await vapidAuth(env, sub.endpoint) } });
  return r.status;
}

// ---------- Apple push (the Slate iPhone app) ----------
// Set in Cloudflare (Workers > slate > Settings > Variables and Secrets), never in the repo:
//   APNS_KEY     the .p8 key file's text (-----BEGIN PRIVATE KEY----- ...)
//   APNS_KEY_ID  the key's 10-character ID     APNS_TEAM_ID  the developer team ID
// Until they exist, app subscriptions simply wait (web push keeps working).
let APNS = null;
async function apnsCreds(env) {
  if (APNS && Date.now() - APNS.at < 10 * 60000) return APNS.key ? APNS : null;
  const pem = String(env.APNS_KEY || ""), kid = String(env.APNS_KEY_ID || "").trim(), team = String(env.APNS_TEAM_ID || "").trim();
  if (!pem || !kid || !team) { APNS = { at: Date.now(), key: null }; return null; }
  const b64 = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  APNS = { at: Date.now(), key, kid, team, topic: String(env.APNS_TOPIC || "com.djvillhard.slate"), jwt: "", jwtAt: 0 };
  return APNS;
}
async function apnsJwt(a) {
  if (a.jwt && Date.now() - a.jwtAt < 40 * 60000) return a.jwt;  // Apple wants a fresh token at most every 20-60 minutes
  const h = b64u(enc.encode(JSON.stringify({ alg: "ES256", kid: a.kid })));
  const c = b64u(enc.encode(JSON.stringify({ iss: a.team, iat: Math.floor(Date.now() / 1000) })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, a.key, enc.encode(h + "." + c));
  a.jwt = `${h}.${c}.${b64u(sig)}`; a.jwtAt = Date.now();
  return a.jwt;
}
export async function apnsReady(env) { return !!(await apnsCreds(env)); }
// one APNs request; 410 means the token is gone
async function apnsPost(env, token, envName, extra, payload) {
  const a = await apnsCreds(env); if (!a) return 0;
  const host = envName === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  const headers = Object.assign({ authorization: "bearer " + (await apnsJwt(a)), "content-type": "application/json" }, extra(a.topic));
  const r = await fetch(`${host}/3/device/${encodeURIComponent(token)}`, { method: "POST", headers, body: JSON.stringify(payload) });
  if (r.status === 200) return 200;
  let reason = ""; try { reason = (await r.json()).reason || ""; } catch (e) {}
  console.log("apns", r.status, reason);
  if (r.status === 410 || reason === "BadDeviceToken" || reason === "Unregistered" || reason === "DeviceTokenNotForTopic") return 410;
  return r.status;
}
// ---------- broadcast channels (3.28.0): one APNs channel per game; every live notification for it listens there ----------
// Channel management lives on its own host and port; production 2196, sandbox 2195.
export async function bcRequest(env, envName, method, path, body, hdrs) {
  const a = await apnsCreds(env); if (!a) return { status: 0 };
  const host = envName === "sandbox" ? "https://api-manage-broadcast.sandbox.push.apple.com:2195" : "https://api-manage-broadcast.push.apple.com:2196";
  const headers = Object.assign({ authorization: "bearer " + (await apnsJwt(a)), "content-type": "application/json" }, hdrs || {});
  try {
    const r = await fetch(`${host}/1/apps/${a.topic}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
    let text = ""; try { text = await r.text(); } catch (e) {}
    return { status: r.status, channel: r.headers.get("apns-channel-id") || "", text: text.slice(0, 300) };
  } catch (e) { return { status: -1, text: String(e).slice(0, 300) }; }
}
// The game → channel record, shared by every account: bc/channels = { games: { [id]: { production, sandbox, at, k, end } } }
let BC_OFF = 0;  // the broadcast capability isn't on (yet): don't ask again for 10 minutes
export async function bcChannel(env, doc, id, envName) {
  doc.games = doc.games || {};
  const g = doc.games[id] = doc.games[id] || {};
  if (g[envName]) return g[envName];
  if (BC_OFF && Date.now() - BC_OFF < 10 * 60000) return "";
  const r = await bcRequest(env, envName, "POST", "/channels", { "message-storage-policy": 1, "push-type": "LiveActivity" });
  if ((r.status === 201 || r.status === 200) && r.channel) { g[envName] = r.channel; g.at = new Date().toISOString(); doc.dirty = true; return r.channel; }
  if (/BroadcastFeatureNotEnabled/.test(r.text || "")) BC_OFF = Date.now();
  console.log("bc channel", r.status, r.text);
  return "";
}
async function bcSend(env, envName, channel, event, body, prio) {
  const a = await apnsCreds(env); if (!a) return 0;
  const host = envName === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  const r = await fetch(`${host}/4/broadcasts/apps/${a.topic}`, { method: "POST",
    headers: { authorization: "bearer " + (await apnsJwt(a)), "content-type": "application/json", "apns-channel-id": channel, "apns-push-type": "liveactivity", "apns-priority": String(prio),
      "apns-expiration": String(Math.floor(Date.now() / 1000) + 4 * 3600) },  // required for broadcasts (without it APNs answers BadExpirationDate)
    body: JSON.stringify({ aps: Object.assign({ timestamp: Math.floor(Date.now() / 1000), event }, body) }) });
  let t = ""; if (r.status !== 200) { try { t = await r.text(); } catch (e) {} console.log("bc send", r.status, t.slice(0, 200)); }
  BC_LAST = { status: r.status, text: t.slice(0, 300), id: r.headers.get("apns-id") || "" };
  return r.status;
}
let BC_LAST = null;
export async function bcTest(env, channel, state) { BC_LAST = null; await bcSend(env, "production", channel, "update", { "content-state": state, "stale-date": Math.floor(Date.now() / 1000) + 600 }, 5); return BC_LAST; }
export async function bcLoad(env, fresh) { const d = (await (fresh ? getDocsFresh : getDocs)(env, ["bc/channels"]))["bc/channels"] || {}; d.games = d.games || {}; return d; }
export async function bcSave(env, doc) {
  const cut = Date.now() - 2 * 864e5, games = {};
  for (const [i, g] of Object.entries(doc.games || {})) if (Date.parse(g.at || 0) > cut) games[i] = g;
  await putDoc(env, "bc/channels", { games, updatedAt: new Date().toISOString() });
}
// a game's channel is shared by everyone following it: keep the line someone's phone shared, if the next person has none
function bcPick(had, st) { let o = had && had.pv && !st.pv ? Object.assign({}, st, { pv: had.pv, line: had.line }) : st; if (had && had.tag && !o.tag) o = Object.assign({}, o, { tag: had.tag }); return o; }
let BC = null;  // this run's channel record, and the games whose channel needs this minute's score

// same return shape as sendPush: an HTTP status, with 410 meaning "this phone's token is gone, drop it"
// 3.32.0: each alert carries Apple's interruption level (msg.level: "active" lights the screen and plays the sound,
// "passive" goes quietly to the list; never Time Sensitive or Critical) and stacks with its game in Notification Center
// (msg.thread, "game-<id>"); without them it's Active, stacked under Slate
export async function sendApns(env, sub, msg) {
  const title = String(msg.title || "").trim(), passive = msg.level === "passive";
  const aps = { alert: title ? { title, body: msg.body } : { body: msg.body }, "interruption-level": passive ? "passive" : "active", "thread-id": String(msg.thread || "slate").slice(0, 64) };
  if (!passive) aps.sound = "default";
  const payload = { aps, tag: msg.tag || "", game: msg.game || "" };
  return apnsPost(env, sub.apns, sub.env, (topic) => Object.assign({ "apns-topic": topic, "apns-push-type": "alert", "apns-priority": "10", "apns-expiration": String(Math.floor(Date.now() / 1000) + 3600) }, msg.tag ? { "apns-collapse-id": String(msg.tag).slice(0, 64) } : {}), payload);
}

// ---------- live notifications (Live Activities in the iPhone app) ----------
// The app reports a "start" token (lets Slate start a live notification) and one token per running game
// (to update and end it) to <prefix>prefs/liveacts. Each game's state lives in sent-<D>.la[id] = {k, n, end}.
// 3.68.0 (DJ): the live notification's header, "Slate • CBB", with short league codes
const LA_CODE = { nfl: "NFL", ncaaf: "CFB", nba: "NBA", wnba: "WNBA", ncaam: "CBB", ncaaw: "WCBB", nhl: "NHL", mlb: "MLB", mls: "MLS",
  epl: "EPL", ucl: "UCL", uel: "UEL", laliga: "LaLiga", seriea: "Serie A", bundesliga: "Bundesliga", ligue1: "Ligue 1", facup: "FA Cup", intl: "Intl" };
// 3.130.5 (DJ: "Soccer home team should be on top or left side"): the iPhone draws the "away" side first (left, or on top), so a
// soccer game goes out with its two sides swapped: the home team in the away fields and the other way round, scores, scorers,
// standouts and the bet's side with them. Every other sport stays away first.
const LA_PAIRS = [["away", "home"], ["awayAbbr", "homeAbbr"], ["awayColor", "homeColor"], ["awayAlt", "homeAlt"], ["awayRank", "homeRank"], ["awayLogo", "homeLogo"],
  ["a", "h"], ["aa", "ha"], ["ac", "hc"], ["ax", "hx"], ["al", "hl"], ["ag", "hg"], ["ap", "hp"], ["at", "ht"]];
const LA_SIDE = { away: "home", home: "away" };
export function laFlip(o) {
  if (!o || typeof o !== "object") return o;
  const out = Object.assign({}, o);
  for (const [x, y] of LA_PAIRS) { delete out[x]; delete out[y]; if (o[y] !== undefined) out[x] = o[y]; if (o[x] !== undefined) out[y] = o[x]; }
  for (const k of ["poss", "p", "po"]) if (LA_SIDE[o[k]]) out[k] = LA_SIDE[o[k]];
  if (o.bet && LA_SIDE[o.bet.sd]) out.bet = Object.assign({}, o.bet, { sd: LA_SIDE[o.bet.sd] });
  return out;
}
function laHomeFirst(g) { return !!g && SPORT[g.league] === "soccer"; }
function laAttrs(id, g, s) { const at = laAttrs0(id, g, s); return laHomeFirst(g) ? laFlip(at) : at; }
function laAttrs0(id, g, s) {
  const at = { gameId: id, league: `Slate • ${LA_CODE[g.league] || String(g.league || "").toUpperCase()}`, away: g.awayShort || g.away || "", home: g.homeShort || g.home || "",
    awayAbbr: s.aa || g.awayAbbr || (g.awayShort || g.away || "").slice(0, 3).toUpperCase(), homeAbbr: s.ha || g.homeAbbr || (g.homeShort || g.home || "").slice(0, 3).toUpperCase(), awayColor: s.ac || g.awayColor || "", homeColor: s.hc || g.homeColor || "",
    // 3.20.0, the scorebug design: each chip's second-color stripe, college ranks, and the channel for the Watch button (all optional in the app)
    awayAlt: s.ax || g.awayAlt || "", homeAlt: s.hx || g.homeAlt || "", channel: String((g.tv || [])[0] || "") };
  for (const side of ["away", "home"]) { const r = Number(g[side + "Rank"]); if (COLLEGE[g.league] && Number.isInteger(r) && r > 0 && r < 26) at[side + "Rank"] = r; }  // a whole number, or the app can't read the notification
  // 3.67.0: ESPN's logo for each team ("nba/bos.png"); the app draws it in place of the chip once it has saved it
  const al = s.al || logoSeg(g.awayLogo), hl = s.hl || logoSeg(g.homeLogo); if (al) at.awayLogo = al; if (hl) at.homeLogo = hl;
  // 3.112.0: your bet on the game; only well-formed ones, since a bad field would stop the app reading the notification
  const b = LBT[id];
  if (b && typeof b.l === "string" && b.l && typeof b.k === "string") {
    const bt = { l: b.l.slice(0, 40), k: b.k.slice(0, 10) };
    if (typeof b.sd === "string") bt.sd = b.sd.slice(0, 6); if (typeof b.ou === "string") bt.ou = b.ou.slice(0, 6);
    if (typeof b.ln === "number" && isFinite(b.ln)) bt.ln = b.ln; if (b.d3 === true) bt.d3 = true;
    at.bet = bt;
  }
  return at;
}
// "https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/bos.png" -> "nba/bos.png" (the same name the page uses)
function logoSeg(href) { const m = /\/i\/teamlogos\/([a-z0-9]+)\/500(?:-dark)?\/(?:scoreboard\/)?([\w-]+\.png)/i.exec(String(href || "")); return m ? `${m[1]}/${m[2]}`.toLowerCase() : ""; }
// each person's preview lines for today, shared by their phone from the slate (prefs/pvlines, 3.58.0): game id → line
let PVL = {}, LVL = {}, TGL = {};
// 3.112.0: each person's bets for today by game (prefs/livebets, shared by their phone from My bets), for the live card
let LBT = {};
// 3.66.3: a one-liner made to fit a live notification instead of being cut mid-word: the first part of a two-part line
// ("Warriors are without Curry; Pelicans have lost five in a row" -> "Warriors are without Curry"), else whole words
// and "…". Soccer scorers drop the away side's first names already, so they fit two lines.
function fitLine(t, n) {
  t = String(t || "").replace(/\s+/g, " ").trim(); if (t.length <= n) return t;
  // 3.71.3: "and" starting a second clause counts as two parts too ("Chargers are without WR McConkey and have lost five")
  const first = t.split(/;\s+|\s+·\s+(?=[A-Z]{2,4} )|,?\s+and\s+(?=(?:have|has|are|is|were|was|won|lost|lead|leads|trail|trails)\b)/)[0];
  if (first.length <= n && first.length >= 12 && !/ · /.test(t)) return first;
  const cut = t.slice(0, n - 1), sp = cut.lastIndexOf(" ");
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[,;:·\s]+$/, "") + "…";
}
// 3.66.3: a standout made short enough for one line: last name and the first three numbers
// ("V. Wembanyama 26 PTS, 10 REB, 6 AST, 5 BLK" -> "Wembanyama 26 PTS 10 REB 6 AST")
function standout(ath, val) {
  const nm = String(ath.shortName || ath.displayName || "").replace(/^[A-Z]\.\s+/, "").trim();
  const v = String(val || "").split(/,\s*/).filter(Boolean).slice(0, 3).join(" ");
  return `${nm} ${v}`.replace(/\s+/g, " ").trim().slice(0, 34);
}
function laState(s, id) {
  const x = (s.ld || []).slice().sort((a, b) => b.v - a.v)[0];
  const st = { a: s.a || 0, h: s.h || 0, detail: s.state === "post" ? (s.detail || "Final") : (s.detail || ""), state: s.state };
  if (x && x.n && x.d) st.line = `${x.n} ${x.d}`.slice(0, 60);
  // football, while the ball is live: who has it and the down ("2nd & 7 at BC 34"), straight from ESPN; left out when ESPN has none
  if (s.state === "in" && (s.po === "away" || s.po === "home")) st.poss = s.po;
  // "MIN ball · 3rd & 4 at GB 35" (3.25.1: who has it, in words too, beside the football icon)
  // 3.71.3 (DJ): just the down and the spot ("1st & 10 at BAL 6"): the football icon by the team name already says who has it
  if (s.state === "in" && s.dd) { const who = s.po === "away" ? s.aa : s.po === "home" ? s.ha : ""; st.sit = (s.po ? String(s.dd) : (who ? who + " ball · " : "") + String(s.dd)).slice(0, 44); }
  // the expanded island's extra lines (3.38.0; builds before it ignore them)
  if (s.state === "in" || s.state === "post") for (const k of ["ap", "hp", "ox", "op", "at", "ht", "lp", "wp"]) if (s[k]) st[k] = s[k];
  // the slate's preview line for the game, while it's on (after the final it's old news)
  if (s.state === "in" && id && PVL[id]) st.pv = String(PVL[id]).slice(0, 140);
  // 3.61.1: the slate's red live one-liner, the line the slate card shows while the game is on: in place of the preview
  // line for new builds, and as the one-liner older builds show. 3.64.0: the last one shared stays until a newer one
  // comes, so the notification never falls back to the preview line while the card shows a live one
  if (s.state === "in" && id && LVL[id]) { st.pv = String(LVL[id]).slice(0, 140); st.line = st.pv.slice(0, 60); }
  // 3.64.0, soccer with a goal: the scorers and minutes instead (live notifications only, not the slate card)
  if (s.state === "in" && s.gl) { st.pv = String(s.gl).slice(0, 140); st.line = st.pv.slice(0, 60); }
  // 3.85.0: the same scorers split by side for the face-off card (it shows these instead of the line above)
  if (s.state !== "pre" && s.gl) { if ((s.ag || []).length) st.ag = s.ag.map((x) => String(x).slice(0, 40)); if ((s.hg || []).length) st.hg = s.hg.map((x) => String(x).slice(0, 40)); }
  // 3.85.0, football: the ball's spot and the drive's start for the field bar
  if (st.poss && Number.isFinite(s.yl)) { st.yl = s.yl; if (Number.isFinite(s.ds)) st.ds = s.ds; }
  // 3.68.0 (DJ): the line is a second thing to know about the game, never the standout's own numbers again. A line
  // about that player gives way to ESPN's win chance, then the two teams' shooting, then the slate's preview line
  if (s.state === "in" && s.tn) {
    const last = String(s.tn).split(" ").slice(-1)[0], about = (t) => !!t && last.length >= 3 && String(t).includes(last);
    if (!st.pv || about(st.pv)) {
      const fg = (t) => (/FG (\d+)%/.exec(t || "") || [])[1];
      const shoot = fg(s.at) && fg(s.ht) ? `Shooting: ${s.aa} ${fg(s.at)}% · ${s.ha} ${fg(s.ht)}%` : "";
      const alt = [s.wp, shoot, id && PVL[id]].find((t) => t && !about(t));
      if (alt) st.pv = String(alt); else delete st.pv;
    }
  }
  // 3.68.0: the slate card's tag for the header ("Slate • CBB  Upset watch"); app builds before 44 ignore it
  // DJ (Nov 28): no slate tag ("Ranked", "All EPL") on live notifications any more; the down and spot (sit) stay
  // 3.75.1: the Dynamic Island shows win chance on a line of its own; leave it off when the one-liner is there, so the
  // island has two lines under the scores (the last play and the one-liner)
  if (st.pv && st.wp) delete st.wp;
  // 3.66.3: sized to fit. Under the two standouts the Lock Screen has one line (about 44 letters); alone it has two
  // 3.100.9 (DJ): the face-off card has the full width under the standout, about 54 letters (it was cut at 44)
  if (st.pv) { st.pv = fitLine(st.pv, st.ap || st.hp || st.op ? 54 : 80); st.line = fitLine(st.pv, 60); }
  return st;
}
// before kickoff: 0-0, the start time where the clock goes, the channel on the line under it (current app builds show both)
function preState(g, kick, id) {
  const tv = String((g.tv || [])[0] || ""), st = { a: 0, h: 0, detail: Date.now() >= kick ? "Starting" : clock(new Date(kick)), state: "pre" };
  if (tv) st.line = `On ${tv}`.slice(0, 60);
  // the slate's preview line (3.58.0): its own field for new builds, and the one-liner for older ones
  if (id && PVL[id]) { st.pv = fitLine(PVL[id], 80); st.line = fitLine(st.pv, 60); }
  return st;
}
// Dec 12, 2026 (speed): live notifications get a fresh score twice a minute now. A score change still goes out at Apple's
// high priority, but at most once a minute per live notification (Apple holds back one that spends its high-priority
// budget too fast); a second change inside that minute goes at normal priority, which iPhone still shows right away when it's awake
function hiPrio(o, want) { const t = Math.floor(Date.now() / 1000); if (!want || t - (Number(o.p10) || 0) < 55) return 5; o.p10 = t; return 10; }
async function sendLive(env, tok, event, body, prio) {
  const aps = Object.assign({ timestamp: Math.floor(Date.now() / 1000), event }, body);
  return apnsPost(env, tok.token, tok.env, (topic) => ({ "apns-topic": topic + ".push-type.liveactivity", "apns-push-type": "liveactivity", "apns-priority": String(prio) }), { aps });
}
// returns true when liveacts (tokens) changed
async function runLive(env, p, sent, la, ids, games, sc, silent) {
  const cfg = p.liveAct || {}; let gone = false;
  // each game's own switch, from its tray on the slate (3.21.0): 1 = on even where the rules leave it out, 0 = off even where they'd include it
  const per = cfg.games && typeof cfg.games === "object" ? cfg.games : {};
  // DJ (Dec 2): while the Board is on, it's the one live notification: the slate and my-teams defaults don't start
  // their own; a game switched on by hand (per = 1) still gets one
  const bdOn = !!(cfg.board && cfg.board.on);
  const want = new Set(); if (!bdOn && cfg.lineup) ids.slate.forEach((i) => want.add(i)); if (!bdOn && cfg.myTeams) ids.mine.forEach((i) => want.add(i));
  for (const [i, v] of Object.entries(per)) { if (v === 1) want.add(i); else if (v === 0) want.delete(i); }
  const running = Object.values(sent.la).filter((x) => !x.end).length;
  let started = 0;
  for (const id of new Set(Object.keys(sent.la).concat([...want]))) {  // each game once a minute
    const g = games[id], s = sc[id]; if (!g || !s) continue;
    let cur = sent.la[id];
    // before kickoff (3.32.0): a new one starts 10 minutes early, showing 0-0 with the start time and channel
    const kick = Date.parse(s.start || g.start) || 0, soon = s.state === "pre" && kick > 0 && Date.now() >= kick - 10 * 60000 && Date.now() - kick <= 60 * 60000;
    if (s.state === "pre" && !cur && !soon) continue;
    const st = laHomeFirst(g) ? laFlip(s.state === "pre" ? preState(g, kick, id) : laState(s, id)) : s.state === "pre" ? preState(g, kick, id) : laState(s, id), key = `${st.a}-${st.h}-${st.detail}-${st.sit || ""}-${st.lp || ""}-${st.ap || ""}-${st.hp || ""}-${st.pv || ""}-${st.tag || ""}`;
    let tok = (la.acts || {})[id];
    // switched off on the slate while it's showing (live, or a final still on the Lock Screen): off right away
    // (and the Board switched on: a game nobody switched on by hand comes down, DJ Dec 2)
    if (cur && !cur.off && (per[id] === 0 || (bdOn && !cur.end && !want.has(id)))) {
      cur.end = 1; cur.off = 1; cur.offAt = Date.now();
      if (tok) await sendLive(env, tok, "end", { "content-state": st, "dismissal-date": Math.floor(Date.now() / 1000) }, 10);
      continue;
    }
    // switched back on: start it over (its old token belonged to the one that ended). After the final, only when asked by name.
    // (a token newer than the switch-off belongs to the one the app just started itself: keep it)
    if (cur && cur.end && cur.off && want.has(id) && (s.state === "in" || (s.state === "post" && per[id] === 1))) { delete sent.la[id]; if (la.acts && la.acts[id] && !(Date.parse(la.acts[id].at) > (cur.offAt || 0))) { delete la.acts[id]; gone = true; } cur = undefined; }
    // started by the app the moment you switched it on (3.23.2): take it over and keep it current, instead of starting a second one
    tok = (la.acts || {})[id];
    if (!cur && tok && Date.now() - Date.parse(tok.at) < 3 * 3600000 && want.has(id)) cur = sent.la[id] = tok.ch ? { k: "", n: 1, app: 1, ch: 1 } : { k: "", n: 1, app: 1 };
    if (tok && tok.ch && cur && !cur.ch && !cur.end) cur.ch = 1;
    if (tok && tok.ch) tok = null;  // listening on the game's channel: no token of its own
    if (!cur) {
      // a new one: only for a game that's live now, while alerts are on and not held back. A game switched on by name
      // on the slate starts even with the rules off or during quiet hours: that tap asked for it.
      // A finished game starts only when asked by name (3.22.0): its final score, kept on the Lock Screen like any final.
      const asked = per[id] === 1, fin = s.state === "post";
      if (!want.has(id) || !(s.state === "in" || soon || (fin && asked)) || !(cfg.on || asked) || (silent && !asked) || !(la.start || []).length || running + started >= 4) continue;
      const at = laAttrs(id, g, s), body = { "attributes-type": "SlateGameAttributes", attributes: at, "content-state": st,
        alert: { title: `${at.away} ${laHomeFirst(g) ? "vs" : "@"} ${at.home}`, body: soon ? (kick > Date.now() ? `Starts at ${clock(new Date(kick))}` : "Starting now") + (at.channel ? ` on ${at.channel}` : "")
          : `${fin ? "Final" : "Live now"}: ${at.awayAbbr} ${st.a}, ${at.homeAbbr} ${st.h}` } };
      // started listening on the game's broadcast channel (3.28.0) when there is one: its updates then reach it whether
      // or not the phone ever hands back a token
      let ch = false;
      for (const t of la.start) {
        const c = BC ? await bcChannel(env, BC.doc, id, t.env) : "";
        const r = await sendLive(env, t, "start", c ? Object.assign({ "input-push-channel": c }, body) : body, 10);
        if (c && r === 200) ch = true;
        if (r === 410) { t.gone = true; gone = true; }
      }
      sent.la[id] = ch ? { k: key, n: 1, ch: 1 } : { k: key, n: 1 }; started++;
      if (ch && BC) BC.want[id] = bcPick(BC.want[id], st);
      continue;
    }
    if (cur.end) continue;
    // on the game's channel: the score goes out once for everyone after this loop; the final ends it there too
    if (cur.ch) { if (BC) BC.want[id] = bcPick(BC.want[id], st); if (s.state === "post") cur.end = 1; else cur.k = key; continue; }
    if (s.state === "post") {
      // one started for a finished game has no token for a moment: wait a few minutes for it, so it can be ended properly
      if (!tok && (cur.w || 0) < 5) { cur.w = (cur.w || 0) + 1; continue; }
      cur.end = 1;
      if (tok) await sendLive(env, tok, "end", { "content-state": st, "dismissal-date": Math.floor(Date.now() / 1000) + LA_LINGER }, 10);  // the final score stays 30 minutes (3.113.0), then it goes (was 4 hours)
      continue;
    }
    if (!tok || cur.k === key) continue;
    const scored = !cur.k.startsWith(`${st.a}-${st.h}-`);
    const r = await sendLive(env, tok, "update", { "content-state": st, "stale-date": Math.floor(Date.now() / 1000) + 10 * 60 }, hiPrio(cur, scored));
    if (r === 410) { delete la.acts[id]; gone = true; cur.end = 1; (p.__off = p.__off || []).push(id); } else cur.k = key;  // gone from the phone (swiped away): its switch goes off
  }
  if (gone) la.start = (la.start || []).filter((t) => !t.gone);
  return gone;
}

// ---------- the live scoreboard (3.23.0): up to four games picked on the slate, in one live notification ----------
// Its settings: prefs/notify liveAct.board = { on, ids: [game ids, start order], at: when it was last switched on or changed }.
// Its state for the day: sent-<D>.board = { k, t (started), lead, sc (scores), end, off, w }.
function boardGame(id, g, s) {
  s = s || {};
  const at = laAttrs(id, g, s), st = s.state === "in" || s.state === "post" ? s.state : "pre";
  if (laHomeFirst(g)) s = laFlip(s);   // 3.130.5: soccer's scores in the same home-first order as laAttrs gave the teams
  const kick = Date.parse(s.start || g.start) || 0;
  // past the start time but not under way yet (tip-off comes a few minutes after the listed time): "Starting", not a time already gone
  const d = st === "pre" ? (kick > 0 && Date.now() >= kick ? "Starting" : clock(new Date(s.start || g.start))) : st === "post" ? (s.detail || "Final") : (s.detail || "");
  return { id, aa: at.awayAbbr, ha: at.homeAbbr, ac: at.awayColor, hc: at.homeColor, ax: at.awayAlt, hx: at.homeAlt,
    ...(at.awayLogo ? { al: at.awayLogo } : {}), ...(at.homeLogo ? { hl: at.homeLogo } : {}),
    a: st === "pre" ? 0 : (s.a || 0), h: st === "pre" ? 0 : (s.h || 0), d: String(d).slice(0, 24), s: st,
    // live football (3.25.0): who has the ball and the down and yardage line, when ESPN reports them
    ...(st === "in" && (s.po === "away" || s.po === "home") ? { p: s.po } : {}), ...(st === "in" && s.dd ? { dd: String(s.dd).slice(0, 32) } : {}),
    // 3.30.0, before kickoff: the start (seconds), the channel, and c once it's within the hour (the Dynamic Island counts down)
    ...(st === "pre" && kick > 0 ? { t: Math.floor(kick / 1000) } : {}), ...(st === "pre" && at.channel ? { tv: String(at.channel).slice(0, 16) } : {}),
    ...(st === "pre" && kick > 0 && kick - Date.now() <= 3600000 ? { c: true } : {}) };
  // no one-liner (ln) on the Board: DJ wants those only on single-game live notifications (3.65.8; the app still
  // reads ln if it's ever sent again)
}
// 3.13x (DJ, Nov 26): "Your slate, all day" (board.auto): the Board rolls through the whole slate instead of four picked
// games. It shows the first four games that are still to come or on, in start order; a final stays 15 minutes (from
// the minute this job first saw it final, kept in sent.bfin), then the next game on the slate takes its place.
const BOARD_FINAL = 15 * 60000;
function boardRoll(slate, games, sc, sent, now, pick) {
  const fin = sent.bfin = sent.bfin || {}, seen = sent.blive = sent.blive || {}, start = (i) => Date.parse((sc[i] || {}).start || games[i].start) || 0;
  const pool = [...new Set((slate || []).map(String))].filter((i) => games[i] && !games[i].custom).sort((x, y) => (start(x) - start(y)) || x.localeCompare(y));
  const out = [];
  for (const i of pool) {
    const st = (sc[i] || {}).state;
    if (st === "in") seen[i] = 1;
    // a final counts its 15 minutes from when this job saw it end; one that was already over the first time it was
    // seen (the Board switched on later in the day) ended long enough ago: it's gone at once (DJ, Nov 26)
    if (st === "post") { if (!fin[i]) fin[i] = seen[i] ? now : 1; if (now - fin[i] >= BOARD_FINAL) continue; }
    // no score for it any more (ESPN's day moved on) and it started hours ago: it's over
    else if (!sc[i] && start(i) && now - start(i) > 3 * 3600000) continue;
    out.push(i);
  }
  // DJ (Dec 2): starred games (board.pri) go first once they're on, a fresh final, or within an hour of starting, so
  // they win when games overlap; the other spots fill in start order (the page's boardRoll in 040-live.js does the same)
  const pri = new Set((Array.isArray(pick) ? pick : []).map(String));
  const first = out.filter((i) => pri.has(i) && ((sc[i] || {}).state === "in" || (sc[i] || {}).state === "post" || start(i) - now <= 3600000)).slice(0, 4);
  const ids = first.concat(out.filter((i) => !first.includes(i))).slice(0, 4).sort((x, y) => (start(x) - start(y)) || x.localeCompare(y));
  // more: a game left off the Board that isn't over yet, so four finals at once don't end the Board early
  return { ids, more: out.filter((i) => !ids.includes(i)).some((i) => (sc[i] || {}).state !== "post") };
}
async function runBoard(env, p, sent, la, games, sc, slate) {
  const b = (p.liveAct || {}).board || {}; let gone = false;
  const now = Date.now(), auto = !!b.auto;
  const roll = auto ? boardRoll(slate, games, sc, sent, now, b.pri) : null;
  const ids = roll ? roll.ids : (Array.isArray(b.ids) ? b.ids : []).map(String).filter((i) => games[i]).slice(0, 4);
  const at = Number(b.at) || 0, list = ids.map((i) => boardGame(i, games[i], sc[i]));
  let cur = sent.board, tok = la.board && la.board.token ? la.board : null;
  // a token left from an earlier day's Board (all day runs every day): not this one
  if (auto && !cur && tok && now - (Date.parse(tok.at) || 0) > 8 * 3600000) { delete la.board; gone = true; tok = null; }
  // all day (DJ, Nov 27): swiping it away hides it for the rest of today only; it's back tomorrow. iOS reports any end
  // as "dismissed" (a swipe and the server ending it look the same), so only a report while this one was still running,
  // and not right after the 7.5-hour swap, counts as a swipe. (Before this, any end switched it off for good.)
  const gn = Number(b.gone) || 0;
  if (auto && cur && !cur.end && gn > (cur.t || 0) + 60000 && !(sent.broll && Math.abs(gn - sent.broll) < 180000)) { cur.end = 1; cur.off = 1; cur.hid = 1; }
  // switched off, or nothing picked for today: take it down now
  if (!b.on || !list.length) {
    if (cur && !cur.off) {
      if (!tok && !cur.end && (cur.w || 0) < 5) { cur.w = (cur.w || 0) + 1; return gone; }  // just started: wait a minute or two for its token
      cur.end = 1; cur.off = 1;
      if (tok) await sendLive(env, tok, "end", { "content-state": { games: list }, "dismissal-date": Math.floor(now / 1000) }, 10);
    }
    return gone;
  }
  // switched on again, or the picks changed, after the last one ended: a fresh one
  // (a token from after the switch-on belongs to the one the app just started itself: keep it)
  const fresh = tok && Date.parse(tok.at) >= at - 60000;
  if (cur && cur.end && at > (cur.t || 0)) { cur = sent.board = null; if (la.board && !fresh) { delete la.board; gone = true; tok = null; } }
  const key = list.map((x) => `${x.id}:${x.a}-${x.h}-${x.d}-${x.p || ""}-${x.dd || ""}${x.c ? "-c" : ""}-${x.aa}${x.ac}${x.ha}${x.hc}${x.ln ? "~" + x.ln : ""}`).join("|"), scores = {};
  for (const x of list) scores[x.id] = `${x.a}-${x.h}`;
  // the game the Dynamic Island shows on its own: the one that last scored, else the first one live
  let lead = cur && cur.lead ? list.findIndex((x) => x.id === cur.lead) : -1;
  if (cur && cur.sc) list.forEach((x, i) => { if (cur.sc[x.id] && cur.sc[x.id] !== scores[x.id]) lead = i; });
  if (lead < 0) lead = Math.max(0, list.findIndex((x) => x.s === "in"));
  const state = { games: list, lead }, live = list.some((x) => x.s === "in"), done = list.every((x) => x.s === "post") && !(roll && roll.more);
  const soon = list.some((x) => x.s === "pre" && Date.parse((sc[x.id] || {}).start || games[x.id].start) - now <= 15 * 60000);
  // started by the app the moment you tapped Show on Lock Screen (3.23.2): take it over and keep it current
  if (!cur && fresh) cur = sent.board = { k: "", t: now, lead: list[lead].id, sc: scores, app: 1 };
  if (!cur) {
    // picked games: it starts 15 minutes before the first pick (a live notification only lasts 8 hours), or right away once
    // one is on. All day (DJ, Dec 2: "on all day if activated"): right away whenever the day still has games to come, so
    // a gap between games never leaves it off (the 7.5-hour swap below keeps it past iOS's 8 hours); not for finals
    // alone, so a day that's over doesn't bring it back
    if (!(live || soon || (auto && !done) || (done && !auto)) || !(la.startBoard || []).length) return gone;
    const body = { "attributes-type": "SlateBoardAttributes", attributes: { title: "Your slate" }, "content-state": state,
      alert: { title: "Your slate", body: list.map((x) => x.s === "pre" ? `${x.aa} ${laHomeFirst(games[x.id]) ? "vs" : "@"} ${x.ha} ${x.d}` : `${x.aa} ${x.a}, ${x.ha} ${x.h}`).join(" · ") } };
    for (const t of la.startBoard) { const r = await sendLive(env, t, "start", body, 10); if (r === 410) { t.gone = true; gone = true; } }
    if (gone) la.startBoard = la.startBoard.filter((t) => !t.gone);
    sent.board = { k: key, t: now, lead: list[lead].id, sc: scores };
    return gone;
  }
  if (cur.end) return gone;
  if (done) {
    // all four over: ended with the finals showing (30 minutes, 3.113.0); a new one waits a few minutes for its token
    if (!tok && (cur.w || 0) < 5) { cur.w = (cur.w || 0) + 1; return gone; }
    cur.end = 1;
    if (tok) await sendLive(env, tok, "end", { "content-state": state, "dismissal-date": Math.floor(now / 1000) + LA_LINGER }, 10);
    return gone;
  }
  // all day, past 7.5 hours (iOS ends a live notification at 8): end this one now; the next minute starts a fresh one
  if (auto && tok && now - (cur.t || now) > 7.5 * 3600000) {
    await sendLive(env, tok, "end", { "content-state": state, "dismissal-date": Math.floor(now / 1000) }, 10);
    delete la.board; gone = true; sent.board = null; sent.broll = now;
    return gone;
  }
  // nothing changed: still a fresh push every 8 minutes, so its 10-minute stale date never runs out in a quiet stretch
  // (iOS dims a stale live notification) (DJ, Dec 2: the Board stays on all day)
  if (!tok || (cur.k === key && now - (cur.u || cur.t || 0) < 8 * 60000)) return gone;
  const scored = list.some((x) => cur.sc && cur.sc[x.id] && cur.sc[x.id] !== scores[x.id]);
  const r = await sendLive(env, tok, "update", { "content-state": state, "stale-date": Math.floor(now / 1000) + 10 * 60 }, hiPrio(cur, scored));
  if (r === 410) { delete la.board; gone = true; cur.end = 1; } else { cur.k = key; cur.sc = scores; cur.lead = list[lead].id; cur.u = now; }
  return gone;
}

// ---------- alert rules (same as the old hourly run) ----------
function merged(p) {
  const out = JSON.parse(JSON.stringify(DEFAULTS));
  for (const [k, v] of Object.entries(p || {})) { if (v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object") Object.assign(out[k], v); else out[k] = v; }
  return out;
}
function side(g, s) { const r = g[s + "Rank"]; return (r && COLLEGE[g.league] ? `No. ${r} ` : "") + (g[s + "Short"] || g[s] || ""); }
// 3.130.5: the two teams as the app shows them, soccer home first with "vs" ("Man City vs Fulham"), everything else away @ home
function pair(g, f) { f = f || ((sd) => side(g, sd)); return laHomeFirst(g) ? `${f("home")} vs ${f("away")}` : `${f("away")} @ ${f("home")}`; }
function plain(g, sd) { return g[sd + "Short"] || g[sd] || ""; }
function matchup(g) { const tv = g.tv || []; return pair(g) + (tv.length ? ` on ${tv[0]}` : ""); }
function inQuiet(p, hr) { const q = p.quiet || {}; if (!q.on) return false; const a = Number(q.start ?? 23), b = Number(q.end ?? 8); return a < b ? (hr >= a && hr < b) : a > b ? (hr >= a || hr < b) : false; }
function lateTrailing(g, s) {
  const det = String(s.detail || ""), lg = g.league, a = Number(s.a), h = Number(s.h);
  if (isNaN(a) || isNaN(h)) return null;
  let late, need;
  if (lg === "ncaaf") { late = /\b(3rd|4th|OT)\b/.test(det); need = 8; }
  else if (lg === "ncaaw") { late = /\b(3rd|4th|Q3|Q4|OT)\b/.test(det); need = 7; }
  else { late = /\b(2nd|OT)\b/.test(det); need = 7; }
  if (!late) return null;
  const ra = g.awayRank || 99, rh = g.homeRank || 99;
  if (a < h && ra < rh && h - a >= need) return ["away", "home"];
  if (h < a && rh < ra && a - h >= need) return ["home", "away"];
  return null;
}
function topGames(games, sc, skip, now) {
  const score = (g) => {
    const tv = g.tv || []; if (!tv.some((t) => NATIONAL.includes(t))) return -1;
    let s = 0; const ra = g.awayRank, rh = g.homeRank;
    if (ra && rh) s += 10 + (50 - ra - rh) / 10; else if (ra || rh) s += 4;
    if (tv.some((t) => BIG_NET.includes(t))) s += 3;
    if (["nfl", "nba", "epl", "ucl"].includes(g.league)) s += 2;
    const t = new Date((sc[g.id] || {}).start || g.start); const hr = ctParts(t).hour; if (hr >= 18 && hr <= 21) s += 2;
    return s;
  };
  return games.filter((g) => !skip.has(g.id) && new Date(g.start) > now).map((g) => [score(g), g]).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x[1]);
}
// ---------- players you follow (3.117.0) ----------
// p.players (from the app, saved with prefs/notify): [{id, lg, name, team (ESPN abbreviation), teamName}]. A player is in a
// game when the league matches and his team is one of its two sides, by abbreviation or ESPN's full name.
function followedIn(p, games) {
  const out = {}, list = (Array.isArray(p.players) ? p.players : []).filter((x) => x && x.id && x.lg).slice(0, 40);
  if (!list.length) return out;
  for (const [id, g] of Object.entries(games)) {
    for (const x of list) {
      if (g.league !== x.lg) continue;
      const t = String(x.team || "").toUpperCase(), n = String(x.teamName || "");
      if ((t && (String(g.awayAbbr || "").toUpperCase() === t || String(g.homeAbbr || "").toUpperCase() === t)) || (n && (g.away === n || g.home === n))) (out[id] = out[id] || []).push(x);
    }
  }
  return out;
}
function lastName(n) { const p = String(n || "").trim().split(/\s+/); return p.length > 1 && !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(p[p.length - 1]) ? p[p.length - 1] : p.length > 2 ? p[p.length - 2] : p[0] || ""; }
function nameList(xs) { const n = xs.map((x) => x.name || "").filter(Boolean); return n.length > 1 ? n.slice(0, -1).join(", ") + " and " + n[n.length - 1] : n[0] || ""; }
// one player's line from ESPN's box score (the game summary), only numbers ESPN gives; "" when he isn't in it,
// null when he's listed as not playing
function playerLine(sum, pid, lg) {
  const sport = SPORT[lg], id = String(pid), parts = [];
  const z = (v) => { const n = parseFloat(String(v ?? "").replace("+", "")); return isNaN(n) ? 0 : n; };
  if (sport === "soccer") {
    for (const r of sum.rosters || []) for (const x of r.roster || []) {
      if (String((x.athlete || {}).id) !== id) continue;
      if (x.starter === false && !(x.subbedIn === true || (x.subbedIn && x.subbedIn.didSub === true))) return null;  // ESPN now sends subbedIn as {didSub}
      const st = {}; for (const y of x.stats || []) st[y.name] = y.displayValue;
      const g = z(st.totalGoals), a = z(st.goalAssists), sv = z(st.saves);
      if (g) parts.push(`${g} goal${g === 1 ? "" : "s"}`); if (a) parts.push(`${a} assist${a === 1 ? "" : "s"}`); if (sv) parts.push(`${sv} save${sv === 1 ? "" : "s"}`);
      if (!parts.length && z(st.shotsOnTarget)) parts.push(`${z(st.shotsOnTarget)} on target`);
      return parts.length ? parts.join(", ") : "no goals or assists";
    }
    return "";
  }
  let found = false;
  for (const t of (sum.boxscore || {}).players || []) for (const grp of t.statistics || []) {
    const a = (grp.athletes || []).find((x) => String((x.athlete || {}).id) === id); if (!a) continue;
    found = true;
    if (a.didNotPlay || !(a.stats || []).length) continue;
    const s = {}; (grp.labels || []).forEach((l, i) => { if (!(l in s)) s[l] = (a.stats || [])[i]; });
    const n = (k, w, keep) => { if (s[k] != null && (keep || z(s[k]))) parts.push(`${s[k]} ${w}`); };
    if (sport === "bball") { n("PTS", "PTS", 1); n("REB", "REB", 1); n("AST", "AST", 1); if (z(s.STL) >= 3) n("STL", "STL"); if (z(s.BLK) >= 3) n("BLK", "BLK"); if (s.FG) parts.push(`${s.FG} FG`); }
    else if (sport === "football") {
      const k = grp.name, q = [];
      const m = (key, w, keep) => { if (s[key] != null && (keep || z(s[key]))) q.push(`${s[key]} ${w}`); };
      if (k === "passing") { if (s["C/ATT"]) q.push(s["C/ATT"]); m("YDS", "pass yds", 1); m("TD", "TD"); m("INT", "INT"); }
      else if (k === "rushing" && z(s.CAR)) { m("CAR", "car", 1); m("YDS", "rush yds", 1); m("TD", "TD"); }
      else if (k === "receiving" && z(s.REC)) { m("REC", "rec", 1); m("YDS", "yds", 1); m("TD", "TD"); }
      else if (k === "defensive") { if (z(s.TOT)) q.push(`${s.TOT} tackle${z(s.TOT) === 1 ? "" : "s"}`); m("SACKS", "sacks"); }
      else if (k === "interceptions") { m("INT", "INT"); }
      else if (k === "kicking") { if (s.FG) q.push(`${s.FG} FG`); }
      if (q.length) parts.push(q.join(", "));
    }
    else if (sport === "hockey") { if (grp.name === "goalies") { n("SV", "saves", 1); n("GA", "GA", 1); } else { n("G", "G", 1); n("A", "A", 1); n("SOG", "SOG", 1); } }
    else if (sport === "baseball") {
      if (s["H-AB"] != null) { const q = [s["H-AB"]]; for (const [k2, w] of [["HR", "HR"], ["RBI", "RBI"], ["R", "R"], ["BB", "BB"]]) if (z(s[k2])) q.push(`${s[k2]} ${w}`); parts.push(q.join(", ")); }
      else if (s.IP != null) { const q = [`${s.IP} IP`]; for (const [k2, w] of [["H", "H"], ["ER", "ER"], ["K", "K"]]) if (s[k2] != null) q.push(`${s[k2]} ${w}`); parts.push(q.join(", ")); }
    }
  }
  if (!found) return "";
  return parts.length ? parts.join(sport === "bball" || sport === "hockey" ? ", " : " · ") : null;
}
// Soccer: "Lineups are out" (3.186.0, DJ, Nov 28, 2026: "create a notification for starting lineups for your favorite teams when they
// are announced"). ESPN's game summary carries both starting XIs about an hour before kickoff; one alert per game, with each XI
// from the keeper to the strikers (surnames, a semicolon between lines).
const LU_DEPTH = (p) => { p = String(p || "").toUpperCase(); return p === "G" || p === "GK" ? 0 : /^(CD|CB|RB|LB|D|WB|RWB|LWB|SW)/.test(p) ? 1 : /^DM/.test(p) ? 2 : /^AM/.test(p) ? 4 : /^(F|CF|ST|S|LW|RW|W|LF|RF)/.test(p) ? 5 : 3; };
export function lineupText(sum, g) {
  const rs = (sum && sum.rosters) || [], out = [];
  const side = (r) => { const id = String((r.team || {}).id || ""), c = ((((sum.header || {}).competitions || [])[0] || {}).competitors || []).find((k) => String((k.team || {}).id) === id); return c ? c.homeAway : ""; };
  const sorted = rs.slice().sort((a, b) => (side(a) === "home" ? 0 : 1) - (side(b) === "home" ? 0 : 1));  // soccer: home team first
  for (const r of sorted) {
    const xi = (r.roster || []).filter((x) => x.starter);
    if (xi.length < 11) continue;
    const by = {};
    for (const x of xi) { const d = LU_DEPTH((x.position || {}).abbreviation); const a = x.athlete || {}; (by[d] = by[d] || []).push({ n: a.lastName || String(a.shortName || a.displayName || "").replace(/^[A-Z]\.\s*/, ""), f: Number(x.formationPlace) || 0 }); }
    const lines = Object.keys(by).sort((a, b) => a - b).map((d) => by[d].map((q) => q.n).join(", "));
    const sd = side(r), nm = (g && sd && (g[sd + "Short"] || g[sd])) || (r.team || {}).shortDisplayName || (r.team || {}).displayName || "";
    out.push(`${nm}${r.formation ? ` (${r.formation})` : ""}: ${lines.join("; ")}`);
  }
  return out;
}
function dueAlerts(p, sent, games, byid, sc, slate, mine, customs, now, fol, box, lus) {
  fol = fol || {}; box = box || {}; lus = lus || {};
  const spoil = !!p.spoilerFree, out = [];
  const startOf = (i) => { const s = sc[i] || {}; return new Date(s.state === "pre" && s.start ? s.start : (byid[i] || {}).start); };
  const fin = new Set([...((p.finals || {}).lineup ? slate : []), ...((p.finals || {}).myTeams ? mine : [])]);
  for (const i of [...fin].sort()) {
    const s = sc[i] || {}, g = byid[i];
    if (!g || s.state !== "post" || sent.finals.includes(i)) continue;
    const a = Number(s.a), h = Number(s.h); if (isNaN(a) || isNaN(h)) continue;
    let body;
    if (spoil) body = `${pair(g, (sd) => plain(g, sd))} has ended`;
    else if (a === h) body = laHomeFirst(g) ? `Final: ${side(g, "home")} ${h}, ${side(g, "away")} ${a} (tied)` : `Final: ${side(g, "away")} ${a}, ${side(g, "home")} ${h} (tied)`;
    else { const [w, l] = a > h ? ["away", "home"] : ["home", "away"]; body = `Final: ${side(g, w)} ${Math.max(a, h)}, ${side(g, l)} ${Math.min(a, h)}`; }
    out.push(["finals", i, "Final", body]);
  }
  if ((p.upsets || {}).on) for (const g of games) {
    const s = sc[g.id] || {};
    if (!COLLEGE[g.league] || s.state !== "in" || sent.upsets.includes(g.id)) continue;
    const tr = lateTrailing(g, s); if (!tr) continue;
    const [lo, hi] = tr, a = Number(s.a), h = Number(s.h);
    out.push(["upsets", g.id, "Upset watch", spoil ? `No. ${g[lo + "Rank"]} ${g[lo + "Short"]} trailing ${side(g, hi)} late`
      : `No. ${g[lo + "Rank"]} ${g[lo + "Short"]} trails ${side(g, hi)} ${Math.max(a, h)}-${Math.min(a, h)} · ${s.detail || ""}`]);
  }
  // Something special (3.256.0): any game in the picked sports, once per player and level
  const sp = p.special || {};
  if (sp.on) { sent.special = sent.special || []; for (const g of games) {
    const s = sc[g.id] || {}, sport = SPORT[g.league]; if (s.state !== "in" || !(s.ms || []).length || sp[sport] === false) continue;
    const a = Number(s.a), h = Number(s.h), det = String(s.detail || "");
    const score = spoil || isNaN(a) || isNaN(h) ? pair(g, (sd) => plain(g, sd)) : (laHomeFirst(g) ? `${side(g, "home")} ${h}, ${side(g, "away")} ${a}` : `${side(g, "away")} ${a}, ${side(g, "home")} ${h}`) + (det ? ` · ${det}` : "");
    const other = (sd) => (sport === "soccer" ? "" : "the ") + plain(g, sd === "away" ? "home" : "away");
    for (const m of s.ms) {
      let key = "", say = "";
      if (m.k === "pts") {
        const lv = (SPECIAL_PTS[g.league] || []).filter((x) => m.v >= x); if (!lv.length) continue;
        key = `${g.id}:pts${lv[lv.length - 1]}:${m.id}`; say = `${m.n} has ${m.v} points against ${other(m.sd)}`;
        if (!sent.special.includes(key)) for (const x of lv.slice(0, -1)) { const k2 = `${g.id}:pts${x}:${m.id}`; if (!sent.special.includes(k2)) sent.special.push(k2); }
      } else if (m.k === "td") { key = `${g.id}:td:${m.id}`; say = `${m.n} has a triple-double (${m.d})`; }
      else if (m.k === "hat") { key = `${g.id}:hat:${m.id}`; say = (m.v > 3 ? `${m.n} has ${m.v} goals` : `${m.n} has a hat trick`) + ((m.m || []).length ? ` (${m.m.join(", ")})` : "") + ` against ${other(m.sd)}`; }
      else if (m.k === "nh") { key = `${g.id}:nh:${m.sd}`; say = `no hits yet for the ${plain(g, m.sd)} against ${other(m.sd)}, a no-hitter is on`; }
      if (!key || sent.special.includes(key)) continue;
      if (spoil) say = m.k === "nh" ? "A no-hitter could be on" : `${m.n} is having a big night`;
      out.push(["special", key, "Something special", `Something special: ${say}\n${score}`]);
    }
  } }
  const rem = new Set([...((p.reminders || {}).lineup ? slate : []), ...((p.reminders || {}).myTeams ? mine : [])]);
  for (const i of [...rem].sort((x, y) => startOf(x) - startOf(y))) {
    const g = byid[i], t = startOf(i);
    if (!g || isNaN(t) || sent.reminders.includes(i) || (sc[i] || {}).state === "post") continue;
    // right at the start time (the cron runs every minute); a game that already started within the last 10 minutes still counts
    const lead = Math.max(0, Math.min(60, Number(p.lead) || 0)) * 60000, at = new Date(t.getTime() - lead);
    if (now >= at && now - at <= 10 * 60000) {
      const orig = new Date(g.start), moved = Math.abs(orig - t) >= 60000;
      const head = lead ? `In ${Math.round(lead / 60000)} min (${clock(t)})` : "Starting now";
      // with the slate's preview line under it (3.58.0)
      const pvl = !spoil && PVL[i] ? `\n${String(PVL[i]).slice(0, 140)}` : "";
      // a player you follow is in it (3.117.0): said here, so the game doesn't get a second start alert
      const who = fol[i] && (p.follow || {}).start ? `\nYou follow ${nameList(fol[i])}` : "";
      out.push(["reminders", i, head, head + (moved ? ` (moved from ${clock(orig)})` : "") + `: ${matchup(g)}` + who + pvl]);
    }
  }
  if ((p.reminders || {}).lineup) for (const c of customs || []) {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(c.time || "")); if (!m) continue;
    // custom items: "HH:MM" Central on the slate's day
    const cp = ctParts(now), off = new Date(now.toLocaleString("en-US", { timeZone: "America/Chicago" })) - new Date(now.toLocaleString("en-US", { timeZone: "UTC" }));
    const t = new Date(Date.parse(`${cp.date}T${m[1].padStart(2, "0")}:${m[2]}:00Z`) - off);
    const k = "c:" + c.id;
    if (!sent.reminders.includes(k) && now >= t && now - t <= 10 * 60000) out.push(["reminders", k, "Starting now", `Starting now: ${c.title || ""}` + (c.tv ? ` on ${c.tv}` : "")]);
  }
  // during games: close finishes, overtime, your team scoring, someone having a huge night
  const pick = (o) => new Set([...((o || {}).lineup ? slate : []), ...((o || {}).myTeams ? mine : [])]);
  const closeSet = pick(p.close), otSet = pick(p.ot), goalSet = (p.goals || {}).myTeams ? new Set(mine) : new Set();
  for (const k of ["close", "ot", "goals"]) sent[k] = sent[k] || [];
  for (const i of new Set([...closeSet, ...otSet, ...goalSet])) {
    const s = sc[i] || {}, g = byid[i]; if (!g || s.state !== "in") continue;
    const a = Number(s.a), h = Number(s.h); if (isNaN(a) || isNaN(h)) continue;
    const m = Math.abs(a - h), det = String(s.detail || ""), sport = SPORT[g.league] || "", per = s.p || 0, ck = s.ck || 0, ot = /\b(OT|SO|ET)\b|extra time|shootout/i.test(det);
    const score = spoil ? pair(g, (sd) => plain(g, sd)) : (laHomeFirst(g) ? `${side(g, "home")} ${h}, ${side(g, "away")} ${a}` : `${side(g, "away")} ${a}, ${side(g, "home")} ${h}`) + ` · ${det}`;
    if (otSet.has(i) && ot && !sent.ot.includes(i)) { out.push(["ot", i, "Overtime", `Overtime: ${score}`]); sent.ot.push(i); continue; }
    if (closeSet.has(i) && !ot && !sent.close.includes(i)) {
      const min = parseInt(det, 10) || 0, inn = /(Top|Bot|Mid|End) (\d+)/i.exec(det);
      // the final 8 minutes (basketball and football, hockey's 3rd), from the 75th minute in soccer, the 7th inning on in baseball
      const late = sport === "bball" ? ((COLLEGE[g.league] && g.league !== "ncaaw" ? per > 2 || (per === 2 && ck > 0 && ck <= 480) : per > 4 || (per === 4 && ck > 0 && ck <= 480)))
        : sport === "football" ? per > 4 || (per === 4 && ck <= 480) : sport === "hockey" ? per > 3 || (per === 3 && ck <= 480) :  // the final 8 minutes (or overtime), like Worth a look
        sport === "soccer" ? per >= 2 && min >= 75 : sport === "baseball" ? !!inn && Number(inn[2]) >= 7 : false;
      const tight = sport === "bball" ? m <= 5 : sport === "football" ? m <= 8 : sport === "baseball" ? m <= 2 : m <= 1;
      if (late && tight) out.push(["close", i, "Close finish", `Close finish: ${score}`]);
    }
    if (goalSet.has(i) && !spoil && (sport === "hockey" || sport === "soccer")) {
      const tot = a + h, key = i + ":" + tot, prevMax = Math.max(-1, ...sent.goals.filter((x) => x.startsWith(i + ":")).map((x) => Number(x.split(":")[1])));
      if (tot > 0 && tot > prevMax && prevMax >= 0) out.push(["goals", key, "Goal", `Goal! ${score}`]);
      else if (prevMax < 0) sent.goals.push(key);  // first look at this game: remember the score, don't alert for goals already in
    }
  }
  if ((p.live || {}).myTeams && !spoil) for (const i of mine) {
    const s = sc[i] || {}, g = byid[i]; if (!g || s.state !== "in" || out.some((x) => x[0] === "reminders" && x[1] === i)) continue;  // the start alert already covers this minute
    const body = `${g.awayShort} ${s.a}, ${g.homeShort} ${s.h} · ${s.detail || ""}`, last = Date.parse((sent.liveAt || {})[i] || "");
    if (sent.live[i] !== body && (isNaN(last) || now - last >= 55 * 60000)) out.push(["live", i, "Live", body]);
  }
  // players you follow (3.117.0): when their game starts (unless the game's own start alert already said so), and their
  // line from ESPN's box score at the final
  const fo = p.follow || {};
  for (const k of ["plstart", "plfinal"]) sent[k] = sent[k] || [];
  for (const i of Object.keys(fol).sort((x, y) => startOf(x) - startOf(y))) {
    const g = byid[i], s = sc[i] || {}; if (!g) continue;
    if (fo.start && !sent.plstart.includes(i) && s.state !== "post" && !rem.has(i)) {
      const t = startOf(i), lead = Math.max(0, Math.min(60, Number(p.lead) || 0)) * 60000, at = new Date(t.getTime() - lead);
      if (!isNaN(t) && now >= at && now - at <= 10 * 60000) {
        const head = lead ? `In ${Math.round(lead / 60000)} min (${clock(t)})` : "Starting now";
        out.push(["plstart", i, head, `${head}: ${nameList(fol[i])}, ${matchup(g)}`]);
      }
    }
    if (fo.final && s.state === "post" && box[i]) {
      for (const x of fol[i]) {
        const key = `${i}:${x.id}`; if (sent.plfinal.includes(key)) continue;
        if (spoil) { out.push(["plfinal", key, "Final", `${pair(g, (sd) => plain(g, sd))} has ended. ${x.name}'s line is on the player page in Slate.`]); continue; }
        const line = playerLine(box[i], x.id, g.league);
        if (line === "") { sent.plfinal.push(key); continue; }  // not in the box score (traded, or a different team): nothing to say
        const a = Number(s.a), h = Number(s.h), fin = isNaN(a) || isNaN(h) ? "" : a === h ? `Final: ${side(g, "away")} ${a}, ${side(g, "home")} ${h}`
          : (() => { const [w, l] = a > h ? ["away", "home"] : ["home", "away"]; return `Final: ${side(g, w)} ${Math.max(a, h)}, ${side(g, l)} ${Math.min(a, h)}`; })();
        out.push(["plfinal", key, "Final", (line === null ? `${x.name} didn't play` : `${x.name}: ${line}`) + (fin ? `\n${fin}` : "")]);
      }
    }
  }
  sent.lineups = sent.lineups || [];
  for (const i of Object.keys(lus)) {
    const g = byid[i]; if (!g || sent.lineups.includes(i)) continue;
    const xs = lineupText(lus[i], g); if (!xs.length) continue;
    const t = startOf(i);
    out.push(["lineups", i, "Lineups", `Lineups are out: ${matchup(g)}${isNaN(t) ? "" : `, ${clock(t)}`}\n${xs.join("\n")}`]);
  }
  const b = p.brief || {}, hr = ctParts(now, TZ).hour, bh = Number(b.hour ?? 9);
  if (b.on && !sent.brief && hr >= bh && hr <= bh + 2) {
    // "Sat 11/14: 6 games", then one line per game in start order: "11 AM - Davidson @ Dayton"
    const ids0 = (b.lineup && slate.length ? slate : b.myTeams ? mine : []).filter((i) => byid[i]);
    const fs = [...new Set(ids0)].sort((x, y) => startOf(x) - startOf(y));
    const dp = ctParts(now, TZ), wd = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(now);
    const hm = (t) => clock(t).replace(/:00(\s)/, "$1");
    const lines = [`${wd} ${Number(dp.date.slice(5, 7))}/${Number(dp.date.slice(8, 10))}: ${fs.length} game${fs.length !== 1 ? "s" : ""}`];
    for (const i of fs) lines.push(`${hm(startOf(i))} - ${side(byid[i], "away")} @ ${side(byid[i], "home")}`);
    if (fs.length) out.push(["brief", "brief", "Today's games", lines.join("\n")]);
    else sent.brief = true;
  }
  return out;
}

// Apple's interruption level for each kind of alert (3.32.0, docs/NOTIFICATIONS-PLAN.md): Passive for things to read
// later (the morning brief, the hourly score, a final the live notification already shows), Active for the rest.
// Nothing is Time Sensitive, so no alert breaks through a Focus.
function alertLevel(p, sent, kind, id) {
  if (kind === "brief" || kind === "live") return "passive";
  if (kind === "finals") {
    const lv = p.liveAct || {}, cur = (sent.la || {})[id], bd = lv.board || {};
    const single = cur && !cur.off && ((lv.games || {})[id] !== 0);
    const board = bd.on && Array.isArray(bd.ids) && bd.ids.map(String).includes(id) && sent.board && !sent.board.off;
    if (single || board) return "passive";
  }
  return "active";
}

// ---------- live scores from ESPN ----------
const hex = (c) => /^[0-9a-f]{6}$/i.test(String(c || "")) ? "#" + c : "";
// teams ESPN gives the wrong main color (Dayton came back blue, DJ Dec 19): their real colors, main then second
const TEAM_HEX_FIX = { "dayton flyers": ["#ce1141", "#004b8d"], "manchester united": ["#da020e", "#fbe122"], "nottingham forest": ["#c8102e", "#ffffff"] };
const tcol = (t, alt) => { t = t || {}; const f = TEAM_HEX_FIX[String(t.displayName || "").toLowerCase()]; return f ? f[alt ? 1 : 0] : hex(alt ? t.alternateColor : t.color); };
// early: the scoreboard's picks, looked up all day (3.33.1) so a later game shows its real abbreviations and colors from the start
// 3.64.0, soccer: once there's a goal, the live notification's one-liner is just the scorers with their minutes, away
// side first like the score ("NED Gakpo 23' · GER Wirtz 12', 40' pen, Ferguson 51' OG"), from ESPN's goal list.
// An own goal counts for the other side; shootout kicks are left out.
function goalLine(c, cs) {
  const side = {}; for (const k of ["away", "home"]) side[String(((cs[k] || {}).team || {}).id || "")] = k;
  const by = { away: [], home: [] };
  for (const d of c.details || []) {
    if (!d || !d.scoringPlay || d.shootout) continue;
    const a = (d.athletesInvolved || [])[0] || {}, nm = String(a.shortName || a.displayName || "").split(" ").slice(-1)[0];
    let k = side[String((d.team || {}).id || "")];
    if (d.ownGoal && a.team && side[String(a.team.id)]) k = side[String(a.team.id)] === "away" ? "home" : "away";
    if (!k || !nm) continue;
    const min = String((d.clock || {}).displayValue || "").trim() + (d.ownGoal ? " OG" : d.penaltyKick ? " pen" : "");
    const L = by[k], hit = L.find((x) => x.nm === nm); if (hit) hit.m.push(min); else L.push({ nm, m: [min] });
  }
  const one = (k) => by[k].length ? `${((cs[k] || {}).team || {}).abbreviation || ""} ${by[k].map((x) => `${x.nm} ${x.m.join(", ")}`).join(", ")}`.trim() : "";
  const line = [one("away"), one("home")].filter(Boolean).join(" · ");
  // 3.85.0: the face-off card puts each side's scorers under that side, one scorer a line, two lines at most
  // ("Højlund 11', 52'"; a third scorer and on share the second line)
  const list = (k) => { const L = by[k].map((x) => `${x.nm} ${x.m.join(", ")}`); return L.length > 2 ? [L[0], L.slice(1).join(", ")] : L; };
  return { line, ag: list("away"), hg: list("home") };
}
// 3.85.0, football: a spot ("BAL 35", "midfield") on the face-off card's field bar, 0 = away's goal line, 100 = home's
function fieldSpot(text, aa, ha) {
  const t = String(text || "").trim();
  if (/(^|\s)(midfield|50)$/i.test(t)) return 50;
  const m = /([A-Z][A-Za-z0-9&]{0,5})\s+(\d{1,2})$/.exec(t); if (!m) return null;
  const n = Number(m[2]); if (!(n >= 0 && n <= 50)) return null;
  return m[1] === ha ? 100 - n : m[1] === aa ? n : null;
}
async function liveScores(games, want, now, early) {
  const leagues = {}, sc = {}, also = {};   // also: lists ESPN still keeps a moved game on (slates/moved, 4.75.0)
  for (const id of want) { const g = games[id]; if (!g || !g.ev || !PATHS[g.league]) continue; const t = new Date(g.start); if (t - now > (early && early.has(id) ? 14 * 3600000 : 75 * 60000) || now - t > 8 * 3600000) continue; leagues[g.league] = 1; if (/^\d{8}$/.test(g.on || "")) (also[g.league] = also[g.league] || new Set()).add(g.on); }
  const days = [etDay(new Date(now.getTime() - 6 * 3600000)), etDay(now)].filter((d, i, a) => a.indexOf(d) === i);
  const reqs = [];
  for (const lg of Object.keys(leagues)) for (const p of PATHS[lg]) for (const d of new Set([...days, ...(also[lg] || [])])) {
    const [path, ...extra] = p.split("&");
    reqs.push(fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard?dates=${d}` + (extra.length ? "&" + extra.join("&") : ""), { cf: { cacheTtl: 5 } }).then((r) => r.ok ? r.json() : null).catch(() => null));
  }
  const byEv = {};
  for (const j of await Promise.all(reqs)) for (const e of (j && j.events) || []) byEv[e.id] = e;
  for (const id of want) {
    const g = games[id]; const e = g && byEv[g.ev]; if (!e) continue;
    const c = (e.competitions || [])[0] || {}, st = ((c.status || e.status || {}).type) || {}, cs = {};
    for (const x of c.competitors || []) cs[x.homeAway] = x;
    // before the start too (3.33.1): ESPN's abbreviations and team colors, so a live notification or the scoreboard
    // shows DAL and BOS in their colors from the first minute instead of gray MAV and CEL
    const look = (x) => x ? { abbr: (x.team || {}).abbreviation || "", c: tcol(x.team), alt: tcol(x.team, 1), lg: logoSeg((x.team || {}).logo) } : { abbr: "", c: "", alt: "", lg: "" };
    const la0 = look(cs.away), lh0 = look(cs.home);
    if (st.state === "pre") { sc[id] = { state: "pre", start: e.date, aa: la0.abbr, ha: lh0.abbr, ac: la0.c, hc: lh0.c, ax: la0.alt, hx: lh0.alt, al: la0.lg, hl: lh0.lg }; continue; }
    if (!cs.away || !cs.home) continue;
    const ld = [];
    const tAb = {}; for (const x of c.competitors || []) tAb[String((x.team || {}).id)] = (x.team || {}).abbreviation || "";
    const take = (L) => { const x = (L.leaders || [])[0]; if (x && x.athlete) ld.push({ c: L.name, n: x.athlete.displayName || x.athlete.shortName || "", d: String(x.displayValue || ""), v: Number(x.value) || 0, t: tAb[String((x.team || (x.athlete || {}).team || {}).id || "")] || "" }); };
    (c.leaders || []).forEach(take); for (const x of c.competitors || []) (x.leaders || []).forEach((L) => { if (/^(points|goals)$/.test(L.name)) take(L); });
    sc[id] = { state: st.state, a: Number(cs.away.score), h: Number(cs.home.score), detail: st.shortDetail || "", p: Number((c.status || {}).period) || 0, ck: Number((c.status || {}).clock) || 0, ld,
      aa: (cs.away.team || {}).abbreviation || "", ha: (cs.home.team || {}).abbreviation || "", ac: tcol(cs.away.team), hc: tcol(cs.home.team),
      ax: tcol(cs.away.team, 1), hx: tcol(cs.home.team, 1), al: la0.lg, hl: lh0.lg };
    // football: ESPN's down and distance, and which side has the ball (its team id matched to away or home)
    const sit = c.situation || {}, pid = String(sit.possession || "");
    let dd = sit.downDistanceText || (sit.shortDownDistanceText && sit.possessionText ? `${sit.shortDownDistanceText} at ${sit.possessionText}` : "");
    if (!dd && Number(sit.down) > 0 && Number(sit.distance) > 0 && Number(sit.yardLine) > 0 && Number(sit.yardLine) < 100) {
      // between plays ESPN sometimes drops the text: work it out (yardLine counts from the home team's goal line)
      const y = Number(sit.yardLine), spot = y === 50 ? "midfield" : y < 50 ? `${sc[id].ha} ${y}` : `${sc[id].aa} ${100 - y}`;
      dd = `${["", "1st", "2nd", "3rd", "4th"][Number(sit.down)] || ""} & ${sit.distance} at ${spot}`;
    }
    if (dd) sc[id].dd = String(dd);
    if (pid) sc[id].po = pid === String((cs.away.team || {}).id) ? "away" : pid === String((cs.home.team || {}).id) ? "home" : "";
    if (st.state === "in" || st.state === "post") Object.assign(sc[id], islandStats(g, c, cs, sit, st.state === "post"));
    if (st.state === "in") { const ms = specials(g, c, cs); if (ms.length) sc[id].ms = ms; }
    if (SPORT[g.league] === "soccer") { const gl = goalLine(c, cs); if (gl.line) Object.assign(sc[id], { gl: gl.line, ag: gl.ag, hg: gl.hg }); }
    if (dd && sc[id].po) {
      const yl = fieldSpot(String(dd).split(" at ").pop(), sc[id].aa, sc[id].ha); if (yl != null) sc[id].yl = yl;
      const dr = (sit.lastPlay || {}).drive, ds = dr && dr.start ? fieldSpot(dr.start.text, sc[id].aa, sc[id].ha) : null;
      if (yl != null && ds != null) sc[id].ds = ds;
    }
  }
  return sc;
}

// ---------- follow right away ----------
// The app posts a person's slate and team games the moment they change, so the minute job follows an added game on its
// next run instead of waiting for the 10-minute tick job to rebuild alertsets. Only today's games that alertsets already
// knows are taken, and games are only added here (a phone still loading part of the day can't drop any): a removed game
// goes at the tick job's next rebuild, which works from the same saved slate and teams and replaces this patch.
export async function followNow(env, prefix, p) {
  const D = ctParts(new Date(Date.now() - 4 * 3600000)).date;
  if (p.date !== D) return { ok: false, why: "not today" };
  const path = `alertsets/${D}`, aset = (await getDocs(env, [path]))[path];
  if (!aset || !Array.isArray(aset.people)) return { ok: false, why: "not ready" };
  const games = aset.games || {}, ids = (x) => [...new Set((Array.isArray(x) ? x : []).map(String).filter((i) => games[i]))].slice(0, 200);
  const customs = (Array.isArray(p.customs) ? p.customs : []).slice(0, 30).filter((c) => c && typeof c === "object")
    .map((c) => ({ id: String(c.id || "").slice(0, 60), title: String(c.title || "").slice(0, 120), time: String(c.time || "").slice(0, 5), tv: String(c.tv || "").slice(0, 40) }));
  let w = aset.people.find((x) => x && x.prefix === prefix);
  if (!w) { w = { prefix, slate: [], mine: [], customs: [] }; aset.people.push(w); }
  const before = JSON.stringify(w);
  w.slate = ids([...(w.slate || []), ...ids(p.slate)]);
  w.mine = ids([...(w.mine || []), ...ids(p.mine)]);
  if (Array.isArray(p.customs)) w.customs = customs;
  if (JSON.stringify(w) === before) return { ok: true, changed: false };
  aset.updatedAt = new Date().toISOString(); delete aset.sig;  // the tick job's next run sees a changed list and rebuilds it
  await putDoc(env, path, aset);
  return { ok: true, changed: true };
}

// "Something special" (3.256.0, Jack's idea, DJ approved Dec 16): a rare night by one player in any game, from ESPN's own
// scoreboard numbers only (nothing estimated, and a miss beats a false alarm). Basketball: a team's points leader at 40+ (35+
// in the WNBA); a triple-double when ESPN's in-game standout line shows three stats at 10+, or one player leads his team in
// points, rebounds and assists with 10+ each. Hockey: a team's goals leader at 3 (hat trick). Soccer: three goals by one
// player in ESPN's scoring plays (own goals and shootout kicks don't count). Baseball: a team with no hits once the 8th starts.
const SPECIAL_LEAGUES = ["nba", "nhl", "epl", "ucl", "mlb", "wnba", "mls", "laliga", "seriea", "bundesliga", "ligue1", "uel", "facup"];
const SPECIAL_PTS = { nba: [40, 50, 60, 70], wnba: [35, 40, 45, 50] };
function specials(g, c, cs) {
  const sport = SPORT[g.league], out = [];
  for (const sd of ["away", "home"]) {
    const x = cs[sd]; if (!x) continue;
    const L = {}; for (const y of x.leaders || []) { const t = (y.leaders || [])[0]; if (t && t.athlete) L[y.name] = t; }
    const aid = (t) => String((t.athlete || {}).id || ""), nm = (t) => String((t.athlete || {}).displayName || (t.athlete || {}).shortName || "");
    if (sport === "bball" && SPECIAL_PTS[g.league]) {
      const pt = L.points; if (pt && aid(pt)) out.push({ k: "pts", sd, id: aid(pt), n: nm(pt), v: Number(pt.value) || 0 });
      const r = L.rating, big = r ? [...String(r.displayValue || "").matchAll(/(\d+) (PTS|REB|AST|STL|BLK)\b/g)].filter((m) => Number(m[1]) >= 10) : [];
      if (r && aid(r) && big.length >= 3) out.push({ k: "td", sd, id: aid(r), n: nm(r), d: big.map((m) => `${m[1]} ${m[2]}`).join(", ") });
      else if (L.points && L.rebounds && L.assists && aid(L.points) && aid(L.points) === aid(L.rebounds) && aid(L.points) === aid(L.assists)
        && [L.points, L.rebounds, L.assists].every((t) => Number(t.value) >= 10))
        out.push({ k: "td", sd, id: aid(L.points), n: nm(L.points), d: `${Number(L.points.value)} PTS, ${Number(L.rebounds.value)} REB, ${Number(L.assists.value)} AST` });
    }
    if (sport === "hockey" && L.goals && aid(L.goals) && Number(L.goals.value) >= 3) out.push({ k: "hat", sd, id: aid(L.goals), n: nm(L.goals), v: Number(L.goals.value) });
    if (sport === "baseball" && Number((c.status || {}).period) >= 8 && x.hits != null && Number(x.hits) === 0) out.push({ k: "nh", sd });
  }
  if (sport === "soccer") {
    const ids = {}; for (const sd of ["away", "home"]) ids[String(((cs[sd] || {}).team || {}).id || "")] = sd;
    const n = {};
    for (const d of c.details || []) {
      if (!d.scoringPlay || d.ownGoal || d.shootout) continue;
      const a = (d.athletesInvolved || [])[0], sd = ids[String((d.team || {}).id || "")]; if (!a || !a.id || !sd) continue;
      const o = n[a.id] = n[a.id] || { k: "hat", sd, id: String(a.id), n: String(a.displayName || a.shortName || ""), v: 0, m: [] };
      o.v++; const t = String((d.clock || {}).displayValue || ""); if (t) o.m.push(t);
    }
    for (const o of Object.values(n)) if (o.v >= 3) out.push(o);
  }
  return out;
}

// The expanded Dynamic Island's extra lines (3.38.0), only while the game is on and only what ESPN's scoreboard sends
// (before tip-off its numbers are season averages, so nothing is taken then): each team's standout, a team line,
// the last play and ESPN's win probability. Sports ESPN gives none of these for get nothing new.
function islandStats(g, c, cs, sit, fin) {
  const sport = SPORT[g.league], out = {}, rate = {}, names = {}, cut = (x, n) => String(x || "").replace(/\s+/g, " ").trim().slice(0, n);
  const stat = (x, k) => { const f = (x.statistics || []).find((y) => y.name === k); return f ? String(f.displayValue || "") : ""; };
  for (const [sd, k] of [["away", "a"], ["home", "h"]]) {
    const x = cs[sd]; if (!x) continue;
    if (sport === "bball") {
      // ESPN's own pick for the team's best game so far, with the full line: "V. Wembanyama 26 PTS, 10 REB, 6 AST, 5 BLK"
      const r = ((x.leaders || []).find((L) => L.name === "rating") || {}).leaders, top = r && r[0];
      if (top && top.athlete && top.displayValue) { out[k + "p"] = standout(top.athlete, top.displayValue); rate[k] = Number(top.value) || 0; names[k] = top.athlete; }
      const fg = stat(x, "fieldGoalPct"), tm = stat(x, "threePointFieldGoalsMade"), ta = stat(x, "threePointFieldGoalsAttempted"), rb = stat(x, "rebounds");
      const parts = [fg ? `FG ${Math.round(Number(fg))}%` : "", tm && ta ? `3PT ${tm}/${ta}` : "", rb ? `REB ${rb}` : ""].filter(Boolean);
      if (parts.length) out[k + "t"] = parts.join(" · ");
    }
    if (sport === "football") {
      // 3.75.1 (DJ): no timeouts line; it read like a stat and crowded the Dynamic Island
    }
  }
  // 3.68.0 (DJ): one standout for the whole game, not one per team. Basketball: the higher of the two teams' ESPN
  // in-game ratings. Football: of ESPN's game leaders (passing, rushing, receiving), the one with the most yards.
  if (sport === "football") {
    const side = {}; for (const [sd, k] of [["away", "a"], ["home", "h"]]) side[String(((cs[sd] || {}).team || {}).id || "")] = k;
    let best = null, by = -1;
    for (const L of c.leaders || []) {
      const top = (L.leaders || [])[0]; if (!top || !top.athlete || !side[String((top.team || {}).id || "")]) continue;
      const y = Number((/(\d+) YDS/.exec(top.displayValue || "") || [])[1]) || 0; if (y > by) { by = y; best = top; }
    }
    if (best) { const k = side[String((best.team || {}).id || "")]; out[k + "p"] = standout(best.athlete, best.displayValue); names[k] = best.athlete; rate[k] = 1; }
  }
  if (out.ap && out.hp) { if ((rate.a || 0) >= (rate.h || 0)) delete out.hp; else delete out.ap; }
  const tk = out.ap ? "a" : out.hp ? "h" : ""; if (tk && names[tk]) out.tn = String(names[tk].displayName || names[tk].shortName || "");
  if (fin) return { ap: out.ap, hp: out.hp, tn: out.tn };  // after the final: the game's standout stays on the Lock Screen (3.39.1)
  const lp = sit.lastPlay || {};
  // 3.75.1: not a timeout, quarter break or two-minute warning ("Timeout #1 by BLT at 05:49."): those say nothing about the game
  if ((sport === "bball" || sport === "football") && lp.text && !/^(timeout|end of|end (quarter|half|game)|two[- ]minute warning|official timeout)/i.test(String(lp.text).trim())) out.lp = cut(lp.text, 90);
  // decision 10 (docs/NOTIFICATIONS-PLAN.md): ESPN's win probability, labeled as ESPN's, for football and basketball
  const pr = lp.probability || {}, aw = Number(pr.awayWinPercentage), hw = Number(pr.homeWinPercentage);
  if ((sport === "bball" || sport === "football") && aw >= 0 && hw >= 0 && aw + hw > 0) {
    const [ab, pct] = aw >= hw ? [(cs.away.team || {}).abbreviation, aw] : [(cs.home.team || {}).abbreviation, hw];
    if (ab) out.wp = `ESPN win chance: ${ab} ${Math.round(pct * 100)}%`;
  }
  return out;
}

// ---------- the minute job ----------
// Dec 12, 2026 (speed): the worker runs this twice a minute (worker/index.js scheduled, each as its own request with its own
// 50-request allowance): at the top of the minute, and again 30 seconds later (half = true), so live notifications, the Board
// and score alerts trail ESPN by about 15 seconds on average instead of 30-plus. A run still going in this copy of the worker
// isn't started twice.
let ALERTS_BUSY = 0;
export async function runAlerts(env, half) {
  if (!env.SUPABASE_SECRET) return;
  if (ALERTS_BUSY && Date.now() - ALERTS_BUSY < 25000) return;
  ALERTS_BUSY = Date.now();
  const hold = {}; try { await runAlerts0(env, half, hold); } finally { ALERTS_BUSY = 0; await hold.keep; }   // the alerts never wait for Slate's analysis
}
// Slate's analysis keeps going for a game someone had open in the last half hour (worker/read.js, 3.321.0): each game is its own request to this worker
async function readKeep(env, on) {
  const l = env.SELF ? keepList(on, Date.now()) : [];
  await Promise.all(l.map(([ev, g]) => env.SELF.fetch("https://slate.internal/api/read/run", { method: "POST", headers: { "content-type": "application/json", "x-slate-run": slateKey(env) }, body: JSON.stringify({ ev, path: g.path }) }).then((r) => r.text())));
}
async function runAlerts0(env, half, hold) {
  const now = new Date(), D = ctParts(new Date(now.getTime() - 4 * 3600000)).date, ct = ctParts(now);
  if (!half && now.getUTCMinutes() % 10 === 0) await putDoc(env, "stats/cron", { at: now.toISOString() });  // heartbeat: shows the minute job is running
  if (!half && now.getUTCMinutes() % 10 === 5) await feedsAlert(env).catch((e) => console.log("feeds alert error", String(e)));
  const base = await getDocsFresh(env, [`alertsets/${D}`, "live/read-on"]);
  if (hold) hold.keep = readKeep(env, base["live/read-on"]).catch((e) => console.log("read keep error", String(e)));
  const aset = base[`alertsets/${D}`]; if (!aset || !aset.people) return;
  const people = aset.people, games = aset.games || {};
  const paths = []; for (const w of people) paths.push(w.prefix + "prefs/notify", w.prefix + "prefs/push", `${w.prefix}prefs/sent-${D}`, w.prefix + "prefs/liveacts", w.prefix + "prefs/pvlines", w.prefix + "prefs/livebets");
  const docs = await getDocsFresh(env, paths);
  const hasLive = (w) => { const l = docs[w.prefix + "prefs/liveacts"] || {}; return (l.start || []).length || Object.keys(l.acts || {}).length || (l.startBoard || []).length || !!l.board; };
  const active = people.filter((w) => (((docs[w.prefix + "prefs/push"] || {}).subs) || []).length || hasLive(w));
  if (!active.length) return;
  // which games need a live score: everyone's slate and teams, plus college games for upset watch
  const want = new Set(), early = new Set();
  for (const w of active) { (w.slate || []).forEach((i) => want.add(i)); (w.mine || []).forEach((i) => want.add(i)); if ((merged(docs[w.prefix + "prefs/notify"]).upsets || {}).on) for (const [i, g] of Object.entries(games)) if (COLLEGE[g.league] && (g.awayRank || g.homeRank)) want.add(i);
    const pw = merged(docs[w.prefix + "prefs/notify"]), bd = (pw.liveAct || {}).board || {};
    for (const [i, v] of Object.entries(((pw.liveAct || {}).games) || {})) if (v === 1 && games[i]) want.add(i);  // games switched on by name get live scores too
    for (const [i, v] of Object.entries(((pw.alerts || {}).games) || {})) if (v === 1 && games[i]) want.add(i);
    for (const i of Object.keys(followedIn(pw, games))) want.add(i);  // games of players you follow (3.117.0)
    if (bd.on && bd.auto) for (const i of w.slate || []) if (games[String(i)] && !games[String(i)].custom) { want.add(String(i)); early.add(String(i)); }
    if (bd.on && !bd.auto && Array.isArray(bd.ids)) for (const i of bd.ids) if (games[String(i)]) { want.add(String(i)); early.add(String(i)); } }
  // Something special (3.256.0): live games in the sports someone picked, a few leagues at most so the run stays under its
  // request limit (each league is one more ESPN scoreboard read; leagues already read for slates cost nothing)
  { const spSports = new Set(); for (const w of active) { const sp = merged(docs[w.prefix + "prefs/notify"]).special || {}; if (sp.on) for (const k of ["bball", "hockey", "soccer", "baseball"]) if (sp[k] !== false) spSports.add(k); }
    if (spSports.size) {
      const have = new Set([...want].map((i) => (games[i] || {}).league)), extra = new Set();
      for (const lg of SPECIAL_LEAGUES) {
        if (!spSports.has(SPORT[lg])) continue;
        const ids = Object.entries(games).filter(([, g]) => g.league === lg && g.ev && now - new Date(g.start) >= -60000 && now - new Date(g.start) <= 5 * 3600000).map(([i]) => i);
        if (!ids.length) continue;
        if (!have.has(lg)) { if (extra.size >= 6) continue; extra.add(lg); }
        ids.forEach((i) => want.add(i));
      } } }
  const sc = await liveScores(games, want, now, early);
  // ESPN's box score for finished games with a followed player whose final line hasn't gone out yet, once per game this minute
  const BOX = {}, boxFor = async (i) => {
    if (i in BOX) return BOX[i];
    const g = games[i], path = ((PATHS[(g || {}).league] || [])[0] || "").split("&")[0];
    BOX[i] = null;
    if (g && g.ev && path) try { const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${encodeURIComponent(g.ev)}`); if (r.ok) BOX[i] = await r.json(); } catch (e) {}
    return BOX[i];
  };
  const list = Object.entries(games).map(([id, g]) => Object.assign({ id }, g)), byid = {}; for (const g of list) byid[g.id] = g;
  BC = (await apnsReady(env)) ? { doc: await bcLoad(env, true), want: {} } : null;
  for (const w of active) {
    const pre = w.prefix, subs = (docs[pre + "prefs/push"] || {}).subs || [], p = merged(docs[pre + "prefs/notify"]), s0 = docs[`${pre}prefs/sent-${D}`] || {};
    TZ = typeof p.tz === "string" && /^[A-Za-z_]+\/[A-Za-z_\/-]+$/.test(p.tz) ? p.tz : "America/Chicago";
    { const pvd = docs[pre + "prefs/pvlines"] || {}; PVL = pvd.date === D && pvd.lines && typeof pvd.lines === "object" ? pvd.lines : {};
      LVL = pvd.date === D && pvd.live && typeof pvd.live === "object" ? pvd.live : {};
      TGL = pvd.date === D && pvd.tags && typeof pvd.tags === "object" ? pvd.tags : {}; }
    { const bd = docs[pre + "prefs/livebets"] || {}; LBT = bd.date === D && bd.bets && typeof bd.bets === "object" ? bd.bets : {}; }
    const lt = ctParts(now, TZ);
    const fol = followedIn(p, games), box = {};
    if ((p.follow || {}).final) for (const [i, xs] of Object.entries(fol)) if ((sc[i] || {}).state === "post" && xs.some((x) => !(s0.plfinal || []).includes(`${i}:${x.id}`))) box[i] = await boxFor(i);
    // favorite soccer teams' lineups (3.186.0): from 80 minutes before kickoff until 10 minutes after, until both XIs (or one) are out
    const lus = {};
    if ((p.lineups || {}).myTeams) for (const i of w.mine || []) {
      const g = byid[i], s = sc[i] || {}; if (!g || SPORT[g.league] !== "soccer" || (s0.lineups || []).includes(i) || s.state === "post") continue;
      const t = Date.parse(s.state === "pre" && s.start ? s.start : g.start); if (isNaN(t) || now < t - 80 * 60000 || now > t + 10 * 60000) continue;
      const sum = await boxFor(i); if (sum) lus[i] = sum;
    }
    const sent = { date: D, brief: !!s0.brief, lineups: [...(s0.lineups || [])], plstart: [...(s0.plstart || [])], plfinal: [...(s0.plfinal || [])], reminders: [...(s0.reminders || [])], finals: [...(s0.finals || [])], live: Object.assign({}, s0.live || {}), liveAt: Object.assign({}, s0.liveAt || {}), upsets: [...(s0.upsets || [])], special: [...(s0.special || [])],
      close: [...(s0.close || [])], ot: [...(s0.ot || [])], goals: [...(s0.goals || [])], la: JSON.parse(JSON.stringify(s0.la || {})),
      board: s0.board ? JSON.parse(JSON.stringify(s0.board)) : null, bfin: Object.assign({}, s0.bfin || {}), blive: Object.assign({}, s0.blive || {}), broll: Number(s0.broll) || 0 };
    const before = JSON.stringify(sent);
    let msgs = [];
    if (p.enabled !== false) {
      const silent = !(p.days || DEFAULTS.days).includes(lt.wd) || inQuiet(p, lt.hour);
      // a game's alerts switched off on the slate (its card's bell, or Game alerts in its tray): marked sent but not pushed;
      // switched on for a game off the slate: it gets the slate's alerts
      const ag = ((p.alerts || {}).games) || {}, offGames = new Set(Object.keys(ag).filter((i) => ag[i] === 0));
      const slateA = [...new Set([...(w.slate || []), ...Object.keys(ag).filter((i) => ag[i] === 1 && byid[i])])];
      for (const [kind, key, title, body] of dueAlerts(p, sent, list, byid, sc, slateA, w.mine || [], w.customs || [], now, fol, box, lus)) {
        if (kind === "brief") sent.brief = true;
        else if (kind === "live") { sent.live[key] = body; sent.liveAt[key] = now.toISOString(); }
        else if (kind !== "ot") sent[kind].push(key);
        const gid = String(key).startsWith("c:") ? String(key) : String(key).split(":")[0];
        const muted = kind !== "brief" && offGames.has(gid);
        // a blank title: iPhone then shows "from Slate" on top and the alert under it (two lines)
        if (!silent && body && !muted) msgs.push({ title: " ", body, tag: `${kind}-${key}`, level: alertLevel(p, sent, kind, gid), thread: kind === "brief" ? "brief" : "game-" + gid,
          // game: the alert's game id, so a tap opens its matchup (custom items and the brief have none)
          game: kind !== "brief" && byid[gid] ? gid : "" });
      }
    }
    msgs = msgs.slice(0, 8);
    const la = docs[pre + "prefs/liveacts"];
    if (la && hasLive(w) && await apnsReady(env)) {
      const held = p.enabled === false || !(p.days || DEFAULTS.days).includes(lt.wd) || inQuiet(p, lt.hour);
      try {
        let changed = await runLive(env, p, sent, la, { slate: w.slate || [], mine: w.mine || [] }, games, sc, held);
        if (await runBoard(env, p, sent, la, games, sc, w.slate || [])) changed = true;
        if (changed) await putDoc(env, pre + "prefs/liveacts", la);
        if ((p.__off || []).length) {  // live notifications swiped away: switch them off on the slate too (3.27.0)
          const nd = docs[pre + "prefs/notify"] || {}, lv = nd.liveAct = nd.liveAct && typeof nd.liveAct === "object" ? nd.liveAct : {};
          lv.games = lv.games && typeof lv.games === "object" ? lv.games : {};
          for (const i of p.__off) lv.games[i] = 0;
          nd.updatedAt = new Date().toISOString();
          await putDoc(env, pre + "prefs/notify", nd);
        }
      }
      catch (e) { console.log("live failed", String(e).slice(0, 120)); }
    }
    const appReady = subs.some((s) => s.apns) ? await apnsReady(env) : false;
    const welcome = subs.some((s) => !s.welcomed && (!s.apns || appReady));
    let keep = [], dirty = welcome;
    for (const s of subs) {
      if (s.apns && !appReady) { keep.push(s); continue; }  // the app's push key isn't set up yet: hold this phone until it is
      let gone = false;
      const mine2 = s.welcomed ? msgs : [{ title: " ", body: "Alerts are on for this phone.", tag: "welcome", level: "active", thread: "slate" }, ...msgs];
      for (const m of mine2) {
        try { const st = s.apns ? await sendApns(env, s, m) : await sendPush(env, s, m); if (st === 404 || st === 410) { gone = true; dirty = true; break; } if (st >= 400) console.log("push", st); }
        catch (e) { console.log("push failed", String(e).slice(0, 120)); }
      }
      if (!gone) keep.push(Object.assign({}, s, { welcomed: true }));
    }
    if (dirty) await putDoc(env, pre + "prefs/push", { subs: keep });
    if (JSON.stringify(sent) !== before) await putDoc(env, `${pre}prefs/sent-${D}`, Object.assign(sent, { updatedAt: now.toISOString() }));
    if (msgs.length) console.log("alerts", pre || "dj", msgs.map((m) => m.body.slice(0, 60)));
  }
  // the game channels: this minute's score once per game, for every live notification listening (3.28.0)
  if (BC) {
    for (const [id, st] of Object.entries(BC.want)) {
      const g = BC.doc.games[id]; if (!g) continue;
      const key = `${st.a}-${st.h}-${st.detail}-${st.sit || ""}-${st.line || ""}-${st.lp || ""}-${st.ap || ""}-${st.hp || ""}-${st.pv || ""}-${st.tag || ""}`;
      if (g.end || g.k === key) continue;
      const fin = st.state === "post", scored = !String(g.k || "").startsWith(`${st.a}-${st.h}-`);
      const pr = fin ? 10 : hiPrio(g, scored);
      for (const envName of ["production", "sandbox"]) {
        if (!g[envName]) continue;
        await bcSend(env, envName, g[envName], fin ? "end" : "update",
          fin ? { "content-state": st, "dismissal-date": Math.floor(Date.now() / 1000) + LA_LINGER } : { "content-state": st, "stale-date": Math.floor(Date.now() / 1000) + 10 * 60 }, pr);
      }
      g.k = key; if (fin) g.end = 1; BC.doc.dirty = true;
    }
    if (BC.doc.dirty) await bcSave(env, BC.doc);
  }
}

// ---------- ESPN feed check (3.103.1) ----------
// scripts/feedcheck.py (run hourly by tick.py) writes stats/feeds {at, problems, bad, told}. When the same check has failed
// twice in a row, DJ gets one push saying what changed; one more when the feeds are back. Only DJ's own devices (prefs/push).
async function feedsAlert(env) {
  const docs = await getDocs(env, ["stats/feeds", "prefs/push"]), f = docs["stats/feeds"];
  if (!f) return;
  const probs = Array.isArray(f.problems) ? f.problems : [], sig = probs.join("|");
  let msg = null, told = f.told || "";
  if (probs.length && (f.bad || 0) >= 2 && told !== sig) {
    msg = { title: "Slate: an ESPN feed changed", body: probs[0] + (probs.length > 1 ? " And " + (probs.length - 1) + " more." : ""), tag: "feeds", thread: "feeds" }; told = sig;
  } else if (!probs.length && told) {
    msg = { title: "Slate: ESPN feeds are back to normal", body: "The hourly check passed again.", tag: "feeds", thread: "feeds" }; told = "";
  }
  if (!msg) return;
  await putDoc(env, "stats/feeds", Object.assign({}, f, { told }));
  const subs = ((docs["prefs/push"] || {}).subs) || [];
  await Promise.all(subs.map((sub) => (sub.apns ? sendApns : sendPush)(env, sub, msg).catch(() => 0)));
}
