// Slate worker: serves the app, and writes Claude summaries on demand.
// POST /api/summary {pass, kind: "preview"|"recap"|"team", date, id | key, game, facts}
//   → checks the passcode, marks the item "writing", starts a background workflow, answers at once.
// The workflow asks Claude (with web search) for the summary and saves it to Supabase; the app sees it appear.
// Secrets (Cloudflare → Workers → slate → Settings → Variables and Secrets): ANTHROPIC_API_KEY, SUPABASE_SECRET.
// SLATE_KEY (optional): the key everything that is NOT the database is made from. worker/key.js explains it and
// checks it; docs/security/second-key.md has DJ's steps.
import { slateKey, keyGuard, keyCheck } from "./key.js";
import { WorkflowEntrypoint } from "cloudflare:workers";
import { runAlerts, followNow, sendPush, sendApns, bcRequest, bcChannel, bcLoad, bcSave, bcTest } from "./alerts.js";
import { runNewsletters, rss } from "./newsletters.js";
import { runMorningEmail, morningApi, confirmEmail, morningStatus, linesApi } from "./morning-email.js";
import { feedbackRoute } from "./feedback.js";
import { factCheck, teamFacts, enteredClean } from "./factcheck.js";
import { raceOf, raceText } from "./stakes.js";
import { injuryFacts } from "./injuries.js";
import { withOut } from "./eplout.js";
import { xcV, XC_SCHEMA, explainFind, explainPrompt, explainCheck, explainText, XC_REVIEW, explainReview } from "./explain.js";  // Explain this call: what Claude is told, and the check before anyone sees it
import { readRoute } from "./read.js";  // Slate's analysis: short lines in a live football or basketball feed (3.314.0, 3.316.0)
import { usageRoute } from "./usage.js";
import { photosRoute } from "./photos.js";
import { weatherRoute } from "./weather.js";
import { dartsRoute } from "./darts.js";  // the PDC World Darts Championship (4.29.0)
import { snowingRoute } from "./snowing.js";
import { cowatchRoute } from "./cowatch.js";
import { iceRoute } from "./ice.js";  // who is on the power play, from the NHL's own feed
import { clipsRoute } from "./clips.js";  // official play clips beyond ESPN: NHL.com goals, league YouTube channels (3.283.0)
import { reactRoute } from "./reacts.js";  // family reactions on Live feed plays (3.279.0)  // "watching too" on slate cards (3.255.0)
import { friendsRoute } from "./friends.js";  // Friends: see a friend's slate (3.257.0)
import { gotdRoute } from "./gotd.js";
import { leadersRoute } from "./leaders.js";  // season stat leaders for Explore league pages (3.254.0)
import { tranksRoute } from "./tranks.js";  // league ranks on team pages' Team stats (3.287.0)
import OFFICIAL_VIDEOS from "./official-videos.json";  // game highlights from official channels only (DJ, Dec 13)  // weather on football, soccer and baseball cards (3.241.0)
import { googleRoutes } from "./google.js";
import { wireRoute } from "./wire.js";
import { movedRoute } from "./moved.js";  // players who left a team, and where they went (3.313.0)
import { LW_V, LW_MIN, lastMatches, lineupOuts, lineupPrompt, lineupCheck } from "./lineup-why.js";  // why last match's starters are out of a soccer lineup
import { playRoute } from "./play.js";
import { askRoute } from "./ask.js";  // Ask Slate: questions and requests typed in Search (3.330.0)
import { checkPage } from "./cards.js";  // Discover's games: picks and the weekly leaderboard (3.202.0)
import { wireDue, wireSoon, WIRE_AUTO, SOC, soccerWord } from "./newswire.js";  // the News wire, written without a tap when there is news (3.138.0)
import { qbSoon, qbDue, qbGame, depthCollege } from "./qbcheck.js";  // college starting QBs and who is out, from the news (4.33.0)
import { recapSoon, recapDue, recapPrompt, checkRecap } from "./dayrecap.js";  // the day recap on Explore (4.26.0)
import { playsSoon, pickPlays } from "./plays-pick.js";  // Claude picks them, once a day (4.54.0)
import { missedDue, findMissed } from "./plays-missed.js";  // big plays in the headlines that aren't among them, for DJ only
import { bestPlaysRoute, playsRemind } from "./best-plays.js";  // yesterday's best plays and everyone's rankings (4.49.0)

const SB = "https://xpkzcdaawaqiqgwkkwst.supabase.co";
const PUB = "sb_publishable_G7sLoJ7ihWxKivYsmkxRJw_CgomPngZ";
const MODEL = "claude-sonnet-5-5";
// web searches allowed per summary: each one adds a cent plus thousands of input tokens
const SEARCHES = { preview: 2, team: 2, recap: 1, moments: 2, news: 4, deep: 2 };

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" } });

async function rpc(env, fn, body, key) {
  const k = key || env.SUPABASE_SECRET;
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: k, Authorization: "Bearer " + k, "content-type": "application/json" }, body: JSON.stringify(body) });
  const t = await r.text(); return { ok: r.ok, status: r.status, text: t };
}
// deep-merge a patch into a document (service key)
const mergeDoc = (env, path, data) => rpc(env, "mirror_doc", { p_path: path, p_data: data, p_merge: true });
const putDoc = (env, path, data) => rpc(env, "mirror_doc", { p_path: path, p_data: data, p_merge: false });
// One-step saves (code review, Nov 27, 2026): the lists several people can change at once (the people, the phones logged in,
// invites, sign-in tickets, today's Claude count) are changed inside the database, one entry at a time, so two changes
// in the same second can't overwrite each other. patchDoc: in the document's `field` list, add or replace the entries
// in `set` and remove the keys in `drop`. addDoc: add the numbers in `add` to the same places in the document.
// The two database functions come from docs/security/one-step-saves.sql. Until DJ has run it in Supabase they aren't
// there (404), and the save goes the old way: read the list, change it, write it back.
async function patchDoc(env, path, field, set, drop) {
  const r = await rpc(env, "doc_patch", { p_path: path, p_field: field, p_set: set || {}, p_drop: drop || [] });
  if (r.ok || r.status !== 404) return r;
  const d = (await getDoc(env, path)) || {};
  d[field] = Object.assign({}, d[field], set || {}); (drop || []).forEach((k) => delete d[field][k]);
  return putDoc(env, path, d);
}
async function addDoc(env, path, add, old) {
  const r = await rpc(env, "doc_add", { p_path: path, p_add: add });
  return r.ok || r.status !== 404 ? r : old();
}

async function getDoc(env, path) {
  const r = await fetch(`${SB}/rest/v1/docs?select=data&path=eq.${encodeURIComponent(path)}`, { headers: { apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET } });
  const rows = r.ok ? await r.json() : []; return rows[0] ? rows[0].data : null;
}
// the same read, but a read that failed (undefined) is told apart from a document that isn't there (null)
async function readDoc(env, path) {
  try {
    const r = await fetch(`${SB}/rest/v1/docs?select=data&path=eq.${encodeURIComponent(path)}`, { headers: { apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET } });
    if (!r.ok) return undefined;
    const rows = await r.json(); return rows[0] ? rows[0].data || {} : null;
  } catch (e) { return undefined; }
}
async function sha(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
import { signupRoutes, passKey } from "./signup.js";  // invite-only sign-up; kept down here, next to the one place that uses passKey
// who a passcode belongs to: DJ (the Supabase passcode) or someone listed (by passcode hash) in users/registry
async function whoIsRaw(env, pass) {
  pass = String(pass || ""); if (pass.length < 8) return null;
  // 3.253.8 (security review S2): asked with the server's own key, so the public key can lose the right to call save_doc
  // at all (docs/security/owner-saves.sql). If that call fails for any reason other than a wrong passcode, ask the old way.
  const ownerAsk = (key) => rpc(env, "save_doc", { p_path: "prefs/passcheck", p_data: { at: new Date().toISOString(), via: "worker" }, p_pass: pass, p_merge: false }, key);
  let chk = await ownerAsk();
  if (!chk.ok && !/not allowed/i.test(chk.text)) chk = await ownerAsk(PUB);
  // admin: may invite and remove people and use the other admin-only actions. The owner's passcode always is one;
  // anyone else only if their users/registry entry says admin: true (nobody does today, and nothing in the app sets it).
  if (chk.ok && !/not allowed|error/i.test(chk.text)) return { id: "dj", name: "DJ", cap: 0, admin: true, user: String(((await getDoc(env, "users/owner")) || {}).user || "") };  // the owner's username (3.213.0) lives in users/owner
  // the passcode DJ made for himself (3.303.0, POST /api/password), kept sealed in users/ownerpass. The first one, in the
  // database's save_doc, keeps working as the way back in. srv: save_doc doesn't know this one, so /api/save writes with the server's key
  const [regDoc, ownDoc] = await Promise.all([getDoc(env, "users/registry"), getDoc(env, "users/ownerpass")]);
  const asDJ = async () => ({ id: "dj", name: "DJ", cap: 0, admin: true, srv: true, user: String(((await getDoc(env, "users/owner")) || {}).user || "") });
  if (ownDoc && ownDoc.k && ownDoc.k === (await passKey(env, pass))) return asDJ();
  const reg = regDoc || {}, plainKey = await sha(pass), old = (reg.users || {})[plainKey];
  const u = old || (reg.users || {})[await passKey(env, pass)];  // the second: a passcode chosen at sign-up (signup.js)
  // 3.253.2 (security review, DJ said yes Dec 15, 2026): an entry stored the old way (under a plain SHA-256 of the passcode:
  // Drew, Dad and the test account, added by the GitHub action before invites) moves to the sealed kind the first time its
  // passcode is seen here. Same passcode, same entry, one step in the database; if the move fails the old entry stays and works.
  if (old && old.id) { try { await patchDoc(env, "users/registry", "users", { [await passKey(env, pass)]: old }, [plainKey]); } catch (e) { console.log("passcode re-store failed", String(e).slice(0, 120)); } }
  // a phone signed in with Google (worker/google.js, 3.95.0) has its own device key, kept in users/devices; it acts as that profile
  if (!u && pass.startsWith("g1-")) {
    const dv = ((await getDoc(env, "users/devices")) || {}).keys || {}, d = dv[await passKey(env, pass)];
    if (d && d.id === "dj") return asDJ();  // DJ's own phones since 3.304.0 (he said yes, Dec 26, 2026)
    const p = d && d.id ? Object.values(reg.users || {}).find((x) => x && x.id === d.id) : null;
    if (p) return { id: p.id, name: p.name || p.id, cap: Math.min(Number(p.cap) || 10, 10), admin: p.admin === true, user: p.user || "" };
  }
  // everyone but DJ gets at most 10 Claude summaries a day (a lower cap in the registry still applies)
  return u && u.id ? { id: u.id, name: u.name || u.id, cap: Math.min(Number(u.cap) || 10, 10), admin: u.admin === true, user: u.user || "" } : null;
}
// a username typed at log in: theirs if it's the one they picked at sign-up, or, for people from before usernames
// (no "user" saved), their id or first name in lower case
function userMatches(me, typed) {
  const t = String(typed || "").trim().toLowerCase().replace(/^@/, "");
  if (!t) return false;
  if (me.user) return t === me.user;
  return t === String(me.id || "").toLowerCase() || t === String(me.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}
// ---- login limits and the passcode check's short memory (security review, 3.82.0) ----
// A wrong passcode is counted per network address (Cloudflare's cache, per data center, 15 minutes). After 20 wrong
// tries every /api call from that address waits 15 minutes, so passcodes can't be guessed by trying them one by one.
// A right passcode is remembered for 5 minutes (keyed by an HMAC of it, never the passcode), so the app's regular calls
// don't each re-check it in Supabase.
const FAIL_MAX = 20, FAIL_SECS = 900, WHO_SECS = 300;
// the no-login addresses' daily count per network address (Cloudflare's cache, per data center, like the login limit).
// A phone on a busy day makes a few hundred of these calls; 3,000 leaves room for a whole household on one address.
const PUB_PATH = /^\/api\/(wire|moved|depth|photos|photos\/img|wx|darts|snowing|athletic|videos)$/, PUB_MAX = 3000;
async function pubOver(ip, ctx) {
  if (!ip || typeof caches === "undefined") return false;
  try {
    const key = new Request("https://slate.cache/pub-day/" + new Date().toISOString().slice(0, 10) + "/" + encodeURIComponent(ip));
    const hit = await caches.default.match(key), n = (hit ? Number(await hit.text()) || 0 : 0) + 1;
    if (n > PUB_MAX) return true;
    ctx.waitUntil(caches.default.put(key, new Response(String(n), { headers: { "cache-control": "max-age=86400" } })).catch(() => {}));
    return false;
  } catch (e) { return false; }
}
const failReq = (ip) => new Request("https://slate.cache/login-fail/" + encodeURIComponent(ip));
async function failCount(ip) {
  if (!ip || typeof caches === "undefined") return 0;
  try { const r = await caches.default.match(failReq(ip)); return r ? Number(await r.text()) || 0 : 0; } catch (e) { return 0; }
}
async function noteFail(ip) {
  if (!ip || typeof caches === "undefined") return;
  try { const n = (await failCount(ip)) + 1; await caches.default.put(failReq(ip), new Response(String(n), { headers: { "cache-control": "max-age=" + FAIL_SECS } })); } catch (e) {}
  console.log("wrong passcode", ip.replace(/[.:][^.:]*$/, ".x"));  // the address without its last part
}
async function whoIsCached(env, pass) {
  pass = String(pass || ""); if (pass.length < 8) return null;
  let key = null;
  if (typeof caches !== "undefined" && env.SUPABASE_SECRET) {
    key = new Request("https://slate.cache/who/" + (await passKey(env, "who|" + pass)).slice(3));
    try { const hit = await caches.default.match(key); if (hit) return await hit.json(); } catch (e) {}
  }
  const me = await whoIsRaw(env, pass);
  if (me && key) { try { await caches.default.put(key, new Response(JSON.stringify(me), { headers: { "content-type": "application/json", "cache-control": "max-age=" + WHO_SECS } })); } catch (e) {} }
  return me;
}
// the passcode check every route uses: remembers right ones, counts wrong ones for this address
const guardWho = (ip) => async (env, pass) => {
  const me = await whoIsCached(env, pass);
  if (!me && String(pass || "")) await noteFail(ip);
  return me;
};
const ctDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
// running cost log: stats/usage {days: {D: {n, in, out, search, usd, by: {user: n}}}}
const PRICE = { in: 2 / 1e6, out: 10 / 1e6, search: 10 / 1000 };
const HAIKU = { in: 1 / 1e6, out: 5 / 1e6 };   // the old Haiku helper lines (none run today)
const HAIKU55 = { in: 0.1 / 1e6, out: 0.5 / 1e6 };  // Claude Haiku 5.5: recaps since 3.85.0
async function logUsage(env, user, u, model, failed) {
  const d = ctDay();
  const inT = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), outT = u.output_tokens || 0, sr = ((u.server_tool_use || {}).web_search_requests) || 0;
  const pr = model === "haiku" ? HAIKU : model === "haiku55" ? HAIKU55 : PRICE, cost = inT * pr.in + outT * pr.out + sr * PRICE.search;
  // Haiku lines (free-tier helpers) don't count toward anyone's daily summary limit
  // a request that failed (an answer that ran too long) is still paid for, so its cost is logged, but it doesn't use up one of the person's 10
  // what this one request adds to the day: the database does the adding (addDoc), so two summaries finishing together both count
  const add = { n: model === "haiku" ? 0 : 1, in: inT, out: outT, search: sr, usd: Math.round(cost * 1e6) / 1e6 };
  if (model === "haiku") add.hl = 1; else if (failed) add.fail = 1; else add.by = { [user]: 1 };
  await addDoc(env, "stats/usage", { days: { [d]: add } }, async () => {
    const doc = (await getDoc(env, "stats/usage")) || { days: {} }, day = (doc.days || {})[d] || { n: 0, in: 0, out: 0, search: 0, usd: 0, by: {} };
    day.n += add.n; day.in += inT; day.out += outT; day.search += sr;
    day.usd = Math.round((day.usd + cost) * 10000) / 10000;
    day.by = day.by || {};
    if (add.hl) day.hl = (day.hl || 0) + 1; else if (add.fail) day.fail = (day.fail || 0) + 1; else day.by[user] = (Number(day.by[user]) || 0) + 1;
    return mergeDoc(env, "stats/usage", { days: { [d]: day } });
  });
}

// the daily Claude budget ran out: note it once, and tell the admin's phones
async function budgetAlert(env, capUsd) {
  const d = ctDay(), cur = (((await getDoc(env, "stats/usage")) || {}).days || {})[d] || {};
  if (cur.capNote) return;
  await mergeDoc(env, "stats/usage", { days: { [d]: { capNote: new Date().toISOString() } } });
  const doc = (await getDoc(env, "prefs/push")) || {};
  for (const sub of doc.subs || []) await (sub.apns ? sendApns : sendPush)(env, sub, { title: " ", body: "Today's summary budget ($" + capUsd + ") is used up. Summaries for others are paused until tomorrow.", tag: "budget" }).catch(() => {});
}
// Claude cost cuts (3.85.0, security and cost review). How long one write-up is handed to everyone who asks, in
// minutes: a second tap within this time gets the same write-up instead of a new (paid) one. News and tap-in
// breakdowns keep 3 minutes (the News page's own rules).
const PREVIEW_V = 6; // the preview instructions' version (2: the quick read is about storylines, not a list of recent results, Web 3.183.4; 3: the long read comes in parts, 3.187.0; 4: stories first, stats only when extraordinary, 3.189.0; 5: names what is at stake, 3.299.1; 6: only injuries that matter, 3.300.1)
// soccer's preview has instructions of its own (7: team news, meetings and records spelled out, no stock lines, 3.309.0; 8: lineups, and no sums or tallies of its own, 3.309.1). CL_PV_S in src/app/080-claude.js mirrors it
const PREVIEW_VS = 8, SOCCER = /^(epl|mls|ucl|uel|laliga|seriea|bundesliga|ligue1|facup|intl)$/, pvV = (lg) => (SOCCER.test(lg || "") ? PREVIEW_VS : PREVIEW_V);
const lgOf = (json) => { try { return (JSON.parse(json || "{}") || {}).league || ""; } catch (e) { return ""; } };
const RECAP_V = 4;  // the recap instructions' version (2: standout performances lead, 3.100.6; 3: the long recap in parts; 4: stories first, 3.189.0)
const SHARE_MIN = { preview: 360, team: 720, recap: 720, moments: 360 };
// How each kind is written: the newer web search (it filters results before Claude reads them, so far fewer input
// tokens), and less thinking for short write-ups. Recaps are written by Claude Haiku 5.5 (a twentieth of the price)
// from ESPN's facts plus one search; if Haiku can't, Sonnet writes it as before. News and tap-ins are unchanged.
const LEAN = { preview: { effort: "low" }, team: { effort: "low" }, moments: { effort: "medium" }, recap: { effort: "low", model: "claude-haiku-5-5" } };
const MOMENT_LGS = { nfl: "NFL", nba: "NBA", ncaam: "men's college basketball", ncaaf: "college football (FBS)", epl: "Premier League", nhl: "NHL", ncaaw: "women's college basketball", ucl: "Champions League", mlb: "MLB", wnba: "WNBA" };
// News briefs: My slate and My teams are personal (under the person's own space); league briefs are shared
// The News page (3.45.0): one personal page a day ("page"), written only when its Generate button is tapped.
// Tap-in breakdowns ("deep": g-<game id>, t-<league>-<team>, l-<league>) are written on first tap and shared by everyone.
const DEEP_KEY = /^(g|t|l|w)-[a-z0-9-]{2,70}$/;  // w-wire (3.136.0): the shared News wire, one write-up every News layout draws from
const NEWS_KEY = /^(page|slate|teams|nfl|ncaaf|nba|mlb|nhl|ncaam|ncaaw|wnba|mls|epl|ucl|uel|facup|laliga|seriea|bundesliga|ligue1|intl)$/;
function target(p) {
  if (p.kind === "deep") return { path: "newsdeep/" + p.date + "-" + p.key, patch: (x) => x };
  if (p.kind === "news" && p.key === "page") return { path: (p.user && p.user !== "dj" ? "u/" + p.user + "/" : "") + "mine/news-" + p.date, patch: (x) => x };
  if (p.kind === "news") {
    const mine = p.key === "slate" || p.key === "teams", path = mine ? (p.user && p.user !== "dj" ? "u/" + p.user + "/" : "") + "mine/newsbrief-" + p.date + "-" + p.key : "newsbrief/" + p.date + "-" + p.key;
    return { path, patch: (x) => x };
  }
  if (p.kind === "moments") return { path: "moments/" + p.date, patch: (x) => ({ date: p.date, leagues: { [p.key]: x } }) };
  if (p.kind === "team") return { path: "teams/" + p.key, patch: (x) => x };
  return { path: "previews/" + p.date, patch: (x) => ({ games: { [p.id]: x } }) };
}

// the Anthropic key may be saved as ANTHROPIC_API_KEY or as dj-api-key
const apiKey = (env) => env.ANTHROPIC_API_KEY || env["dj-api-key"] || env.DJ_API_KEY || "";

async function startTick(env) {
  const r = await fetch("https://api.github.com/repos/djvillhard-lab/Slate/actions/workflows/tick.yml/dispatches", {
    method: "POST", body: JSON.stringify({ ref: "main" }),
    headers: { authorization: "Bearer " + env.GH_TOKEN, accept: "application/vnd.github+json", "user-agent": "slate-worker", "x-github-api-version": "2022-11-28", "content-type": "application/json" },
  });
  if (r.status !== 204) console.log("tick dispatch", r.status, (await r.text()).slice(0, 200));
}

// The News wire writes itself when there is news (3.138.0; DJ said yes on Nov 25, 2026). worker/newswire.js decides
// (new headlines, time since the last write, at most 8 a day); this starts the same write-up the Update button does.
// It stops at Slate's daily Claude budget like everyone else, and its cost is logged under the name "wire".
async function runNewsWire(env) {
  // 3.139.2: the check itself (about 35 requests to ESPN and The Athletic) runs inside the workflow, not here. The
  // every-minute job shares one request allowance with the phone alerts, and the first scheduled pass never started.
  if (!(await wireSoon(env, getDoc))) return;
  await env.SUMMARY.create({ params: { kind: "wirecheck", at: new Date().toISOString() } });
}
// inside the workflow: is a pass due? If so, mark the page as being written and hand back the write-up's parameters
async function newsWireStart(env) {
  const due = await wireDue(env, getDoc); if (!due) return { skip: "nothing new" };
  const p = { kind: "deep", key: "w-wire", date: due.day, user: "wire" }, t = target(p), at = new Date().toISOString();
  const cur = (await getDoc(env, t.path)) || {}, w = cur.writing, now = Date.now();
  if (w && w.at && !w.error && now - Date.parse(w.at) < 10 * 60000) return { skip: "already writing" };
  const day = (((await getDoc(env, "stats/usage")) || {}).days || {})[ctDay()] || {};
  if ((Number(day.usd) || 0) >= (Number(env.CLAUDE_DAY_USD) || 15)) return { skip: "daily budget" };
  await putDoc(env, "newsdeep/wire-auto", due.state);
  await mergeDoc(env, t.path, t.patch({ writing: { at, kind: "deep" } }));
  return { p: { user: "wire", kind: "deep", date: due.day, id: null, key: "w-wire", at, size: null, game: JSON.stringify({ page: "News wire" }), facts: JSON.stringify(due.facts).slice(0, 40000) } };
}

// The day recap on Explore (4.26.0; DJ, Dec 31, 2026: "Explore page at end of day should write a day recap"), worker/dayrecap.js.
// The same shape as the News wire above: a cheap look here, the ESPN check in its own run, the write-up in another
async function runDayRecap(env) {
  if (!(await recapSoon(env, getDoc))) return;
  await env.SUMMARY.create({ params: { kind: "recapcheck", at: new Date().toISOString() } });
}
async function dayRecapStart(env) {
  const due = await recapDue(env, getDoc); if (!due) return null;
  if (due.facts) {
    const day = (((await getDoc(env, "stats/usage")) || {}).days || {})[ctDay()] || {};
    if ((Number(day.usd) || 0) >= (Number(env.CLAUDE_DAY_USD) || 15)) return null;
  }
  await putDoc(env, "newsdeep/recap-auto", due.state);   // counted before it's written: a run that dies can't be tried forever
  return due.facts ? { kind: "dayrecap", date: due.day, user: "wire", facts: JSON.stringify(due.facts) } : null;
}
async function writeDayRecap(env, step, p) {
  const note = (x) => step.do("day recap: state", async () => { const st = (await getDoc(env, "newsdeep/recap-auto")) || {}; if (st.day === p.date) await putDoc(env, "newsdeep/recap-auto", Object.assign({}, st, x)); return true; });
  try {
    const res = await step.do("day recap: ask Claude", { retries: { limit: 0, delay: "10 seconds" }, timeout: "5 minutes" }, async () => {
      const b = await claudeStream(env, { model: MODEL, max_tokens: 6000, output_config: { effort: "low" }, messages: [{ role: "user", content: recapPrompt(p, RULES) }] });
      if (!b.ok) throw new Error("Claude API " + b.status + ": " + (((b.body || {}).error || {}).message || "").slice(0, 160));
      return { usage: b.body.usage || {}, stop: b.body.stop_reason || "", text: (b.body.content || []).filter((x) => x.type === "text").map((x) => x.text).join("\n") };
    });
    await step.do("day recap: log cost", async () => { try { await logUsage(env, "wire", res.usage, null, res.stop !== "end_turn"); } catch (e) {} return true; });
    const m = /<json>([\s\S]*?)<\/json>/.exec(res.text) || /(\{[\s\S]*\})/.exec(res.text); if (!m) throw new Error("no recap in the answer (" + res.stop + ")");
    const out = checkRecap(tidy(stripCites(JSON.parse(fixJson(m[1].trim()).replace(/,\s*([\]}])/g, "$1")))), JSON.parse(p.facts), p.date, new Date().toISOString());
    if (out.dropped.length) console.log("day recap left out", JSON.stringify(out.dropped).slice(0, 1500));
    if (!out.doc) throw new Error("nothing passed the check: " + out.dropped.join(" / ").slice(0, 200));
    await step.do("day recap: save", { retries: { limit: 2, delay: "5 seconds" } }, async () => { const r = await putDoc(env, "newsdeep/recap-" + p.date, out.doc); if (r && r.ok === false) throw new Error("save " + r.status); return true; });
    await note({ done: "written", error: "" });
  } catch (e) { console.log("day recap failed", String(e)); await note({ error: String(e && e.message || e).slice(0, 300) }); }
}

// College starting quarterbacks (4.33.0; DJ picked "Build both parts", Dec 31, 2026), worker/qbcheck.js. A cheap look here, which games are
// due in its own run, and each game's search in a run of its own
async function runQBCheck(env) {
  if (!(await qbSoon(env, getDoc))) return;
  await env.SUMMARY.create({ params: { kind: "qbcheck", at: new Date().toISOString() } });
}
async function qbStart(env) {
  const day = (((await getDoc(env, "stats/usage")) || {}).days || {})[ctDay()] || {};
  if ((Number(day.usd) || 0) >= (Number(env.CLAUDE_DAY_USD) || 15)) return [];
  return qbDue(env, { getDoc, putDoc, patchDoc, mergeDoc });
}

export default {
  // every minute: phone alerts from live ESPN scores
  async scheduled(event, env, ctx) {
    await keyGuard(env);
    // the morning email (worker/morning-email.js) has its own run every 2 minutes (wrangler.jsonc): sharing the minute run with
    // alerts cut off a big day's email mid-build (Drew's 53 games, Nov 27, 2026), with no error saved
    // Nov 27: even alone, the timed run stopped partway through that 53-game email, while the same build over /api took under a
    // second. So the timed run only knocks, through the worker's binding to itself (SELF, wrangler.jsonc), and the work runs as a request.
    if (event.cron === "*/2 * * * *") {
      const run = env.SELF && env.SUPABASE_SECRET
        ? env.SELF.fetch("https://slate.internal/api/morning-email/run", { method: "POST", headers: { "x-slate-run": slateKey(env) } }).then((r) => r.text())
        : runMorningEmail(env);
      ctx.waitUntil(run.catch((e) => console.log("morning email error", String(e)))); return;
    }
    // Dec 12, 2026 (speed): phone alerts, live notifications and the Board run twice a minute, now and 30 seconds later. Each
    // pass is its own request through the worker's binding to itself, so each gets its own 50 outside requests (a busy night's
    // pass no longer shares one allowance with the newsletters check)
    if (env.SELF) {
      const pass = (half) => env.SELF.fetch("https://slate.internal/api/alerts/run" + (half ? "?half=1" : ""), { method: "POST", headers: { "x-slate-run": slateKey(env) } }).then((r) => r.text());
      ctx.waitUntil(pass(false).catch((e) => console.log("alerts error", String(e))));
      ctx.waitUntil(new Promise((r) => setTimeout(r, 30000)).then(() => pass(true)).catch((e) => console.log("alerts error", String(e))));
    } else ctx.waitUntil(runAlerts(env).catch((e) => console.log("alerts error", String(e))));
    ctx.waitUntil(runNewsletters(env, getDoc, putDoc).catch((e) => console.log("newsletters error", String(e))));
    // the number job (scripts/tick.py on GitHub) every 10 minutes, started from here: GitHub's own schedule only
    // ran it every few hours at night. Needs a GitHub token (Actions: read and write on this repo) saved in Cloudflare as GH_TOKEN.
    if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() % 10 === 6) ctx.waitUntil(runNewsWire(env).catch((e) => console.log("news wire error", String(e))));
    if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() % 10 === 9) ctx.waitUntil(runDayRecap(env).catch((e) => console.log("day recap error", String(e))));
    if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() % 10 === 1) ctx.waitUntil(runQBCheck(env).catch((e) => console.log("qb check error", String(e))));
    if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() % 10 === 7) ctx.waitUntil(playsSoon(env, getDoc).then((y) => y && env.SUMMARY.create({ params: { kind: "bestplays", at: new Date().toISOString() } })).catch((e) => console.log("best plays error", String(e))));
    if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() === 7) ctx.waitUntil(playsRemind(env, getDoc, rpc).catch((e) => console.log("best plays reminder error", String(e))));   // DJ's daily look at the plays
    if (new Date(event.scheduledTime || Date.now()).getUTCMinutes() % 30 === 17) ctx.waitUntil(missedDue(env, getDoc).then((y) => y && env.SUMMARY.create({ params: { kind: "playsmissed", at: new Date().toISOString() } })).catch((e) => console.log("plays check error", String(e))));
    if (env.GH_TOKEN && new Date(event.scheduledTime || Date.now()).getUTCMinutes() % 10 === 3) ctx.waitUntil(startTick(env).catch((e) => console.log("tick error", String(e))));
  },
  async fetch(req, env, ctx) {
    await keyGuard(env);  // worker/key.js: is the second key the right one? (before anything uses it)
    const url = new URL(req.url);
    // which key is in use, and its fingerprint (worker/key.js). Tells nothing about the key itself.
    if (url.pathname === "/api/keycheck") return json(await keyCheck(env));
    // the link in a morning-email confirmation (worker/morning-email.js, 3.86.0): no passcode, a one-time token
    if (url.pathname === "/api/morning-email/confirm") return confirmEmail(env, req, url);
    // a big slate's preview lines, 10 games at a time (worker/morning-email.js buildEmail): only from this worker
    if (url.pathname === "/api/morning-email/lines" && req.method === "POST") { const out = await linesApi(env, req).catch((e) => ({ error: String(e && e.message || e).slice(0, 200) })); return json(out, out.error ? 403 : 200); }
    // the timed run's knock (scheduled() above): only from this worker, which knows the secret
    // the timed run's knock for the phone alerts (scheduled() above, twice a minute): only from this worker
    if (url.pathname === "/api/alerts/run" && req.method === "POST") {
      if (!env.SUPABASE_SECRET || req.headers.get("x-slate-run") !== slateKey(env)) return json({ error: "no" }, 403);
      try { await runAlerts(env, url.searchParams.get("half") === "1"); return json({ ok: true }); } catch (e) { return json({ error: String(e && e.message || e).slice(0, 200) }, 500); }
    }
    if (url.pathname === "/api/morning-email/run" && req.method === "POST") {
      if (!env.SUPABASE_SECRET || req.headers.get("x-slate-run") !== slateKey(env)) return json({ error: "no" }, 403);
      try {
        await runMorningEmail(env);
        // heartbeat (Dec 16, 2026): once every 10 minutes, for the Project status page (/api/health)
        if (new Date().getUTCMinutes() % 10 < 2) await putDoc(env, "stats/email", { at: new Date().toISOString() });
        return json({ ok: true });
      } catch (e) { return json({ error: String(e && e.message || e).slice(0, 200) }, 500); }
    }
    // every passcode check below goes through the login limit (see guardWho)
    const ip = req.headers.get("cf-connecting-ip") || "", whoIs = guardWho(ip);
    // Dec 16, 2026 (Marcus's heartbeat): when each background job last ran, for DJ's Project status page. Admin only;
    // three small stamps: the alert pass (stats/cron, every 10 minutes), the tick (stats/tick), the morning email (stats/email)
    if (url.pathname === "/api/health" && req.method === "POST") {
      const b = await req.json().catch(() => ({})), me = await whoIs(env, b && b.pass);
      if (!me || !me.admin) return json({ error: "Wrong passcode" }, 403);
      const [a, t, e] = await Promise.all(["stats/cron", "stats/tick", "stats/email"].map((p) => getDoc(env, p).catch(() => null)));
      return json({ now: new Date().toISOString(), alerts: (a || {}).at || null, tick: (t || {}).at || null, games: (t || {}).games, email: (e || {}).at || null });
    }
    // 3.221.3 (Dec 9 write-up outage): can this worker reach Claude at all? The admin's passcode (3.243.5); one tiny Haiku call, its status and time
    if (url.pathname === "/api/claude-ping" && req.method === "POST") {
      const b = await req.json().catch(() => ({})), me = await whoIs(env, b && b.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      if (!me.admin) return json({ error: "Only the admin can run this check" }, 403);  // 3.243.5 (security review, S5): each run is a Claude call nobody's daily 10 counts
      const t0 = Date.now(), plain = b.plain === true;
      try {
        if (plain) { const ac = new AbortController(); setTimeout(() => ac.abort(), 60000); const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal: ac.signal, headers: { Authorization: "Bearer " + apiKey(env).trim(), "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 5, messages: [{ role: "user", content: "Say ok" }] }) }); const j = await r.json().catch(() => ({})); return json({ status: r.status, ms: Date.now() - t0, err: ((j.error || {}).message || "").slice(0, 200), stop: j.stop_reason || "" }); }
        if (b.wfid) { const st = await (await env.SUMMARY.get(String(b.wfid))).status(); return json({ wf: st }); }
        const r = await claudeStream(env, { model: b.model === "sonnet" ? MODEL : "claude-haiku-5-5", max_tokens: 5, messages: [{ role: "user", content: "Say ok" }] });
        return json({ status: r.status, ms: Date.now() - t0, err: (((r.body || {}).error || {}).message || "").slice(0, 200), stop: (r.body || {}).stop_reason || "" });
      } catch (e) { return json({ error: String(e && e.message || e).slice(0, 300), ms: Date.now() - t0 }); }
    }
    if (url.pathname.startsWith("/api/") && req.method === "POST" && (await failCount(ip)) >= FAIL_MAX)
      return json({ error: "Too many wrong passcodes from this network. Try again in 15 minutes." }, 429);
    // 3.243.5 (security review, S6): the addresses below that need no login (injury wire, player pictures, weather, The Athletic's
    // feed, highlight videos) are held to PUB_MAX calls a day per network address, so one script can't use up Cloudflare's
    // free 100,000 requests a day (which would stop logins, saves and Claude for everyone until midnight UTC)
    if (PUB_PATH.test(url.pathname) && (await pubOver(ip, ctx))) return json({ error: "Too many requests from this network today." }, 429);
    // News: ESPN's injury report and trades and signings, trimmed for the phone (worker/wire.js, 3.114.0)
    if (url.pathname === "/api/wire") return wireRoute(req, url, { json });
    // Players in a team's season stats who have left it, for the matchup page's Player stats (worker/moved.js, 3.313.0)
    if (url.pathname === "/api/moved") return movedRoute(req, url, ctx, { json });
    // Soccer player pictures for the lineup pitch, from TheSportsDB (worker/photos.js, 3.124.0)
    if (url.pathname === "/api/photos" || url.pathname === "/api/photos/img") return photosRoute(req, url, ctx, { json, env });
    // Weather at football, soccer and baseball games, from Open-Meteo (worker/weather.js, 3.241.0)
    if (url.pathname === "/api/wx") return weatherRoute(req, url, ctx, { json });
    // The PDC World Darts Championship: order of play and results (worker/darts.js, 4.29.0)
    if (url.pathname === "/api/darts") return dartsRoute(url, ctx, { json, get: (p) => getDoc(env, p), put: (p, d) => putDoc(env, p, d) }, env);
    // Is it snowing where this person is: yes or no, for the slate's falling snow (worker/snowing.js, 3.302.0)
    if (url.pathname === "/api/snowing") return snowingRoute(req, ctx, { json });
    // Season stat leaders for Explore's league pages, trimmed from ESPN's 1 MB file (worker/leaders.js, 3.254.0)
    if (url.pathname === "/api/leaders") return leadersRoute(req, url, ctx, { json, sb: { url: SB, key: env.SUPABASE_SECRET } });
    // League ranks for a team page's Team stats card, from every team's ESPN numbers (worker/tranks.js, 3.287.0)
    if (url.pathname === "/api/tranks") return tranksRoute(req, url, ctx, { json, sb: { url: SB, key: env.SUPABASE_SECRET } });
    // 3.249.2 (DJ: the slate card showed "PIT: Jaylen Warren…" with no QB): ESPN's depth charts send no CORS header, so a phone can't
    // read them. This passes on just each offensive spot's first two names (ESPN's file is ~230 KB), kept 10 minutes. Public sports data.
    if (url.pathname === "/api/depth") {
      const path = url.searchParams.get("path") || "", team = url.searchParams.get("team") || "";
      if (!/^football\/(nfl|college-football)$/.test(path) || !/^\d{1,6}$/.test(team)) return json({ error: "path and team needed" }, 400);
      // 4.33.0: ESPN has none for college, so that answer is the news check's, or the last game's starter (worker/qbcheck.js)
      if (path === "football/college-football") {
        const k2 = new Request("https://slate.cache/depth/v3/cfb/" + team), had = await caches.default.match(k2); if (had) return had;
        const r2 = new Response(JSON.stringify(await depthCollege(team, env, getDoc)), { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } });
        ctx.waitUntil(caches.default.put(k2, r2.clone())); return r2;
      }
      const key = new Request("https://slate.cache/depth/v1/" + path + "/" + team), kept = await caches.default.match(key); if (kept) return kept;
      const d = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/teams/${team}/depthcharts`, { cf: { cacheTtl: 600 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (!d) return json({ error: "Couldn't reach ESPN" }, 502);
      const off = (d.depthchart || []).filter((x) => x && x.positions && x.positions.qb)[0], pos = {};
      if (off) for (const k of ["qb", "rb", "wr1", "wr2", "wr3", "te"]) { const a = ((off.positions[k] || {}).athletes || []).slice(0, 2).filter((x) => x && x.id).map((x) => ({ id: String(x.id), displayName: String(x.displayName || "") })); if (a.length) pos[k] = { athletes: a }; }
      const res = new Response(JSON.stringify({ depthchart: off ? [{ positions: pos }] : [] }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=600" } });
      ctx.waitUntil(caches.default.put(key, res.clone()));
      return res;
    }
    // Full-game highlight videos found for a day's finished games (scripts/videos.py writes videos/<day>; Web 3.212.0).
    // Kept 2 minutes in this location's edge cache, so phones opening finished games don't each read Supabase.
    if (url.pathname === "/api/videos") {
      const d = url.searchParams.get("d") || "";
      if (!/^\d{4}-\d\d-\d\d$/.test(d)) return json({ error: "bad day" }, 400);
      const key = new Request("https://slate.cache/videos2/" + d);
      try { const hit = await caches.default.match(key); if (hit) return new Response(hit.body, hit); } catch (e) {}
      const r = await fetch(`${SB}/rest/v1/docs?select=data&path=eq.videos/${d}`, { headers: { apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET } });
      if (!r.ok) return json({ error: "Couldn't read " + r.status }, 502);
      const row = (await r.json())[0], games = {};
      const fold = (x) => String(x || "").toLowerCase().replace(/[’'`]/g, "").replace(/\s+/g, " ").trim(), ok = new Set(OFFICIAL_VIDEOS.names.map(fold));
      // a search result saved before Dec 13 could be any verified channel's re-upload: only official channels' videos go out
      const clean = (v) => v && /^[\w-]{11}$/.test(v.v || "") && (v.src !== "search" || v.team || ok.has(fold(v.ch))) ? { v: v.v, ch: String(v.ch || "").slice(0, 60), len: v.len || "" } : null;
      const D = (row && row.data) || {};
      Object.entries(D.games || {}).forEach(([id, v]) => { const x = clean(v); if (x) games[id] = x; });
      // the condensed game: stands in until there are highlights, then goes along as "c" when it's another video (DJ, Dec 31)
      Object.entries(D.cond || {}).forEach(([id, v]) => { const x = clean(v); if (!x) return; if (!games[id]) games[id] = { ...x, cond: true }; else if (games[id].v !== x.v) games[id].c = { ...x, cond: true }; });
      const out = new Response(JSON.stringify({ games }), { headers: { "content-type": "application/json", "cache-control": "max-age=120", "x-content-type-options": "nosniff" } });
      try { ctx.waitUntil(caches.default.put(key, out.clone())); } catch (e) {}
      return out;
    }
    // Discover's games: a pick, or a finished game's score for the leaderboard (worker/play.js)
    if (url.pathname === "/api/play" && req.method === "POST") return playRoute(req, env, { json, whoIs, getDoc, putDoc, patchDoc });
    // Explore's best plays of the day: the series, and a person's ranking (worker/best-plays.js)
    if (url.pathname === "/api/best-plays" && req.method === "POST") return bestPlaysRoute(req, env, { json, whoIs, rpc, patchDoc });
    // Settings → Send feedback, and the daily report that reads it (worker/feedback.js)
    if (url.pathname.startsWith("/api/feedback")) return feedbackRoute(req, env, url, { rpc, whoIs, json });
    // how much each person uses Slate, for DJ's Project status page (worker/usage.js)
    if (url.pathname === "/api/usage" || url.pathname === "/api/usage/all" || url.pathname === "/api/usage/marks" || url.pathname === "/api/usage/reset" || url.pathname === "/api/usage/versions" || url.pathname === "/api/usage/app-build") return usageRoute(req, env, url, { whoIs, getDoc, putDoc, json });
    // The Athletic FC is email-only: a small Google Apps Script in DJ's Gmail sends each morning's subject line and
    // "View Online" link here. Only DJ's passcode is accepted, and only the link and subject are stored.
    if (url.pathname === "/api/newsletter" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass);
      if (!me || !me.admin) return json({ error: "Wrong passcode" }, 403);
      if (!p || p.key !== "fc" || !/^https:\/\/(links\.e1\.nytimes\.com|www\.nytimes\.com)\//.test(String(p.url || ""))) return json({ error: "bad newsletter" }, 400);
      const at = String(p.at || new Date().toISOString()).slice(0, 30), title = String(p.title || "The Athletic FC").slice(0, 200);
      const doc = (await getDoc(env, "news/email-dj")) || {}, items = { ...(doc.items || {}) };
      const list = (items.fc || []).filter((x) => x.url !== p.url);
      items.fc = [{ title, url: String(p.url).slice(0, 600), at }, ...list].slice(0, 14);  // two weeks, for earlier days' slates
      await putDoc(env, "news/email-dj", { updatedAt: new Date().toISOString(), items });
      return json({ ok: true });
    }
    // the iPhone app reports its live-notification tokens here (it may be in the background, so it posts directly)
    if (url.pathname === "/api/live-token" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass);
      if (!me) return json({ error: "Wrong passcode" }, 403);
      // started by the app on the game's broadcast channel (3.28.0): no token to keep, just that it's running there
      if (p.kind === "activity-ch") {
        if (!/^[a-z0-9-]{3,60}$/.test(String(p.gameId || ""))) return json({ error: "bad game" }, 400);
        const lp = (me.id === "dj" ? "" : "u/" + me.id + "/") + "prefs/liveacts", ld = (await getDoc(env, lp)) || {};
        ld.acts = ld.acts || {}; ld.acts[p.gameId] = { ch: 1, env: p.env === "sandbox" ? "sandbox" : "production", at: new Date().toISOString() };
        ld.updatedAt = new Date().toISOString(); ld.start = ld.start || [];
        await putDoc(env, lp, ld);
        return json({ ok: true });
      }
      // swiped away on the phone (3.27.0): that game's Live notification switch goes off (the scoreboard's too), so the
      // slate's button matches what's showing, and the server doesn't put it back
      if (p.kind === "gone" || p.kind === "board-gone") {
        const np = (me.id === "dj" ? "" : "u/" + me.id + "/") + "prefs/notify", nd = (await getDoc(env, np)) || {};
        const lv = nd.liveAct = nd.liveAct && typeof nd.liveAct === "object" ? nd.liveAct : {};
        if (p.kind === "gone") { if (!/^[a-z0-9-]{3,60}$/.test(String(p.gameId || ""))) return json({ error: "bad game" }, 400); lv.games = lv.games && typeof lv.games === "object" ? lv.games : {}; lv.games[p.gameId] = 0; }
        // all day (DJ, Nov 27): hidden for today only (the minute job decides if it was a swipe); picked games: off
        else if (lv.board && typeof lv.board === "object") { if (lv.board.auto) lv.board.gone = Date.now(); else lv.board.on = false; }
        nd.updatedAt = new Date().toISOString();
        await putDoc(env, np, nd);
        return json({ ok: true });
      }
      const tok = String(p.token || ""), kind = p.kind, ev = p.env === "sandbox" ? "sandbox" : "production";
      // kinds: "start" and "activity" (one game's live notification), "start-board" and "board" (the four-game scoreboard, 3.23.0)
      if (!/^[0-9a-f]{32,400}$/i.test(tok) || !["start", "activity", "start-board", "board"].includes(kind) || (kind === "activity" && !/^[a-z0-9-]{3,60}$/.test(String(p.gameId || "")))) return json({ error: "bad token" }, 400);
      const path = (me.id === "dj" ? "" : "u/" + me.id + "/") + "prefs/liveacts", now = Date.now(), at = new Date().toISOString();
      const doc = (await getDoc(env, path)) || {}, acts = {};
      for (const [k, v] of Object.entries(doc.acts || {})) if (v && now - Date.parse(v.at) < 20 * 3600000) acts[k] = v;  // a day's games only
      let start = (doc.start || []).filter((x) => x.token !== tok), startBoard = (doc.startBoard || []).filter((x) => x.token !== tok);
      let board = doc.board && now - Date.parse(doc.board.at) < 20 * 3600000 ? doc.board : null;
      if (kind === "start") start = [{ token: tok, env: ev, at }, ...start].slice(0, 3);
      else if (kind === "start-board") startBoard = [{ token: tok, env: ev, at }, ...startBoard].slice(0, 3);
      else if (kind === "board") board = { token: tok, env: ev, at };
      else acts[p.gameId] = { token: tok, env: ev, at };
      const out = { start, acts, startBoard, updatedAt: at }; if (board) out.board = board;
      await putDoc(env, path, out);
      return json({ ok: true });
    }
    // 3.240.0 (DJ, Dec 12: "Explain this call"): a tap on a Live feed play asks Claude (Sonnet: Haiku got hockey rules wrong in testing) to explain the call in plain words.
    // One answer per play, saved for everyone in live/calls-<ESPN event> and never rewritten. The server reads the play from
    // ESPN itself (the app only names it), so nothing the app sends goes to Claude. Counts toward the tapper's 10 a day (DJ).
    if (url.pathname === "/api/explain" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const ev = String((p || {}).ev || ""), pid = String((p || {}).pid || ""), path = String((p || {}).path || "");
      if (!/^\d{3,14}$/.test(ev) || !/^[a-z0-9-]{1,40}$/i.test(pid) || !/^(football|basketball|hockey|soccer|baseball)\/[a-z0-9.\-]{2,40}$/.test(path)) return json({ error: "bad target" }, 400);
      if (!apiKey(env) || !env.SUPABASE_SECRET) return json({ error: "Slate's write-ups aren't set up yet." }, 503);
      const me = await whoIs(env, p.pass);
      if (!me) return json({ error: "Wrong passcode" }, 403);
      const docPath = "live/calls-" + ev, cur = (await getDoc(env, docPath)) || {}, had = (cur.plays || {})[pid];
      if (had && had.text && had.v === xcV(path)) return json({ ok: true, play: had, shared: true });  // ones from older instructions are written again
      if (me.cap || !me.admin) {
        const day = (((await getDoc(env, "stats/usage")) || {}).days || {})[ctDay()] || {};
        if (me.cap && ((day.by || {})[me.id] || 0) >= me.cap) return json({ error: "That's today's limit of " + me.cap + " Slate write-ups. More tomorrow." }, 429);
        if (!me.admin && (Number(day.usd) || 0) >= (Number(env.CLAUDE_DAY_USD) || 15)) return json({ error: "Slate has used today's summary budget. Back tomorrow." }, 429);
      }
      const sum = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${ev}`, { cf: { cacheTtl: 10 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (!sum) return json({ error: "Couldn't reach ESPN. Try again." }, 502);
      const fp = explainFind(sum, pid);
      if (!fp) return json({ error: "That play isn't in ESPN's feed anymore." }, 404);
      const league = String((((sum.header || {}).league) || {}).name || path), text = explainPrompt(fp, league), spent = { input_tokens: 0, output_tokens: 0 };
      const ask = async (schema, words) => {   // one structured answer: { o } parsed, { bad } not finished, or { fail } for the person
        let out;
        try { out = await claudeStream(env, { model: MODEL, max_tokens: 8000, output_config: { effort: "high", format: { type: "json_schema", schema } }, messages: [{ role: "user", content: words }] }); }
        catch (e) { return { fail: { error: "Slate didn't answer. Try again.", why: String(e && e.message || e).slice(0, 160) } }; }
        if (!out.ok) return { fail: { error: /credit balance/i.test(JSON.stringify(out.body || {})) ? "Slate is out of API credits." : "Slate didn't answer. Try again.", why: out.status + " " + JSON.stringify(out.body || {}).slice(0, 160) } };
        const u = out.body.usage || {}; spent.input_tokens += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0); spent.output_tokens += u.output_tokens || 0;
        if (out.body.stop_reason === "refusal") return { fail: { error: "Slate declined to explain this one.", why: "refusal" } };
        if (out.body.stop_reason !== "end_turn") return { bad: "it was not finished" };
        try { return { o: JSON.parse((out.body.content || []).filter((b) => b.type === "text").map((b) => b.text).join("")) }; } catch (e) { return { bad: "it was not finished" }; }
      };
      // 3.299.4: nothing is saved or shown until it passes explainCheck and (3.300.1) a second read against ESPN's facts.
      // Up to two rewrites, each told what was wrong; after that, an error instead of a bad explanation
      let ans = "", bad = "", fail = null;
      for (let go = 0; go < 3 && !ans; go++) {
        const w = await ask(XC_SCHEMA, text + (bad ? "\n\nAn earlier answer was turned away: " + bad + ". Write a finished one without that problem." : ""));
        if (w.fail) { fail = w.fail; break; }
        bad = w.bad || explainCheck(w.o, fp);
        if (!bad) {
          const rv = await ask(XC_REVIEW, explainReview(fp, league, w.o));
          if (rv.fail) { fail = rv.fail; break; }
          bad = rv.bad ? "it could not be checked" : String(rv.o.problem || "").trim().replace(/\.$/, "").slice(0, 300);
        }
        if (bad) console.log("explain turned away", ev, pid, bad, JSON.stringify(w.o || "").slice(0, 700)); else ans = explainText(w.o);
      }
      if (spent.output_tokens) ctx.waitUntil(logUsage(env, me.id, spent, null, !ans).catch(() => {}));
      if (!ans) return json(fail || { error: "That explanation didn't come out right, so it wasn't saved. Try again.", why: bad }, 502);
      const play = { text: ans, at: new Date().toISOString(), v: xcV(path) };
      await mergeDoc(env, docPath, { plays: { [pid]: play }, updatedAt: play.at });
      return json({ ok: true, play });
    }
    // 3.314.0 (DJ, Dec 27, 2026): Slate's analysis, written without a tap but only while someone has that game's Live feed open (worker/read.js)
    // /api/read/run: the alert pass asking for a game someone had open in the last half hour (3.321.0); only from this worker
    if ((url.pathname === "/api/read" || url.pathname === "/api/read/run") && req.method === "POST") {
      const keep = url.pathname === "/api/read/run"; if (keep && (!env.SUPABASE_SECRET || req.headers.get("x-slate-run") !== slateKey(env))) return json({ error: "no" }, 403);
      if (Number(req.headers.get("content-length")) > 300000) return json({ error: "too big" }, 413);   // soccer's full feed is about 80 KB
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      if (!apiKey(env) || !env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
      const me = keep ? { id: "", admin: true } : await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      const ask = (schema, words) => claudeStream(env, { model: MODEL, max_tokens: 1500, output_config: { effort: "low", format: { type: "json_schema", schema } }, messages: [{ role: "user", content: words }] }).catch((e) => { console.log("read", String(e).slice(0, 160)); return null; });
      return readRoute(env, me, p, { json, ctx, getDoc, putDoc, mergeDoc, ask, logUsage, ctDay, keep });
    }
    if (url.pathname === "/api/ask" && req.method === "POST") {
      if (!apiKey(env) || !env.SUPABASE_SECRET) return json({ error: "Ask Slate isn't set up yet." }, 503);
      return askRoute(req, env, { json, ctx, whoIs, getDoc, claude: (b) => claudeStream(env, b), logUsage, ctDay, model: MODEL, sb: { url: SB, key: env.SUPABASE_SECRET } });
    }
    // Learn more on an Explore story (Web 3.262.0, DJ, Dec 16, 2026): on a tap, Claude reads up on the story (web search) and
    // writes the background, why it matters and what's next. One write-up per story, shared by everyone (live/learn-<key>,
    // public read); a new one only after LEARN_MIN (208-story-learn.js shows the wait). Counts toward the 10 a day and the budget.
    if (url.pathname === "/api/learn" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const title = String((p || {}).title || "").replace(/\s+/g, " ").trim(), sumIn = String(p.text || "").replace(/\s+/g, " ").trim().slice(0, 1200);
      const link = /^https:\/\/([a-z0-9-]+\.)*(espn\.com|nytimes\.com|theathletic\.com)\//i.test(String(p.url || "")) ? String(p.url).slice(0, 400) : "";
      if (title.length < 8 || title.length > 240 || String(p.key || "") !== learnKey(link || title)) return json({ error: "bad story" }, 400);
      if (!apiKey(env) || !env.SUPABASE_SECRET) return json({ error: "Slate's write-ups aren't set up yet." }, 503);
      const me = await whoIs(env, p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      const docPath = "live/learn-" + p.key, cur = await getDoc(env, docPath);
      if (cur && cur.bg && Date.now() - Date.parse(cur.at) < LEARN_MIN * 60000) return json({ ok: true, doc: cur, shared: true });
      if (me.cap || !me.admin) {
        const day = (((await getDoc(env, "stats/usage")) || {}).days || {})[ctDay()] || {};
        if (me.cap && ((day.by || {})[me.id] || 0) >= me.cap) return json({ error: "That's today's limit of " + me.cap + " Slate write-ups. More tomorrow." }, 429);
        if (!me.admin && (Number(day.usd) || 0) >= (Number(env.CLAUDE_DAY_USD) || 15)) return json({ error: "Slate has used today's summary budget. Back tomorrow." }, 429);
      }
      const text = `A sports fan reading a news story in a sports app tapped "Learn more". Today is ${etToday()} (US Eastern).

The story's headline: ${title}
${sumIn ? "The app's short version of it: " + sumIn + "\n" : ""}${link ? "The story: " + link + "\n" : ""}
Search the web to read up on this story, then write three short parts for a casual fan:
- bg: the background, what led to this (2 or 3 sentences)
- why: why it matters (2 or 3 sentences)
- next: what happens next, with dates when they are known (1 or 2 sentences)
Each part 60 words at most. Write like a news report: never "I", "we", "us" or "our", no questions, no hype. Use only facts you found in your searches; if something isn't known, leave it out. Dates are US Eastern.
Answer with only <json>{"bg": "...", "why": "...", "next": "..."}</json>`;
      let out;
      try { out = await askClaude(env, text, 2500, 3, { effort: "low" }); }
      catch (e) { return json({ error: "Slate didn't answer. Try again.", why: String(e && e.message || e).slice(0, 160) }, 502); }
      ctx.waitUntil(logUsage(env, me.id, out.usage || {}, null).catch(() => {}));
      const a = out.ans || {}, part = (k) => tidy(String(a[k] || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()).slice(0, 500);
      const doc = { title, bg: part("bg"), why: part("why"), next: part("next"), at: new Date().toISOString() };
      if (!doc.bg || !doc.why) return json({ error: "Slate didn't answer. Try again." }, 502);
      await mergeDoc(env, docPath, doc);
      return json({ ok: true, doc });
    }
    // Why last match's starters aren't in a soccer lineup (3.305.0, DJ, Dec 26, 2026): on a tap, Claude looks through the team news for
    // both teams (worker/lineup-why.js). One answer per match for everyone (live/lineup-<event>, public read), again after LW_MIN,
    // and only until kickoff. Counts toward the 10 a day and the budget.
    if (url.pathname === "/api/lineup-why" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const ev = String((p || {}).ev || ""), path = String((p || {}).path || "");
      if (!/^\d{3,14}$/.test(ev) || !/^soccer\/[a-z0-9.\-]{2,40}$/.test(path)) return json({ error: "bad target" }, 400);
      if (!apiKey(env) || !env.SUPABASE_SECRET) return json({ error: "Slate's write-ups aren't set up yet." }, 503);
      const me = await whoIs(env, p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      const docPath = "live/lineup-" + ev, cur = await getDoc(env, docPath);
      if (cur && cur.at && cur.v === LW_V && Date.now() - Date.parse(cur.at) < LW_MIN * 60000) return json({ ok: true, doc: cur, shared: true });
      if (me.cap || !me.admin) {
        const day = (((await getDoc(env, "stats/usage")) || {}).days || {})[ctDay()] || {};
        if (me.cap && ((day.by || {})[me.id] || 0) >= me.cap) return json({ error: "That's today's limit of " + me.cap + " Slate write-ups. More tomorrow." }, 429);
        if (!me.admin && (Number(day.usd) || 0) >= (Number(env.CLAUDE_DAY_USD) || 15)) return json({ error: "Slate has used today's summary budget. Back tomorrow." }, 429);
      }
      const espn = (id) => fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${id}`, { cf: { cacheTtl: 60 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const sum = await espn(ev); if (!sum) return json({ error: "Couldn't reach ESPN. Try again." }, 502);
      const comp = (((sum.header || {}).competitions || [])[0]) || {};
      if ((((comp.status || {}).type || {}).state || "pre") !== "pre") return json({ error: "This match has already started." }, 409);
      const last = lastMatches(sum), prev = {};
      await Promise.all(Object.keys(last).slice(0, 2).map(async (t) => { prev[t] = await espn(last[t].id); }));
      const outs = lineupOuts(sum, last, prev);
      if (!outs.length) return json({ error: "ESPN doesn't have both lineups yet. Try again soon." }, 404);
      const nm = (h) => (((comp.competitors || []).find((c) => c.homeAway === h) || {}).team || {}).displayName || "", league = String(((sum.header || {}).league || {}).name || "soccer");
      let out;
      try { out = await askClaude(env, lineupPrompt(outs, nm("home") + " vs " + nm("away") + " (" + league + ")", comp.date || Date.now(), etToday()), 6000, 8, { effort: "medium" }); }
      catch (e) { return json({ error: "Slate didn't answer. Try again.", why: String(e && e.message || e).slice(0, 160) }, 502); }
      ctx.waitUntil(logUsage(env, me.id, out.usage || {}, null, !out.ans).catch(() => {}));
      if (!out.ans) return json({ error: "Slate didn't answer. Try again.", why: out.why || "" }, 502);
      const why = lineupCheck(out.ans, outs, out.urls), all = Array.isArray(out.ans.reasons) ? out.ans.reasons : [], said = all.filter((x) => x && x.why).length, got = Object.keys(why).length;
      outs.forEach((t) => t.players.forEach((x) => { const o = cur && (cur.why || {})[x.id]; if (o && !why[x.id]) why[x.id] = o; }));   // a reason found earlier stays when a new look misses it
      if (said > got) console.log("lineup reasons turned away", ev, JSON.stringify(all).slice(0, 900), (out.urls || []).length + " pages seen");
      const doc = { v: LW_V, why, asked: outs.flatMap((t) => t.players.map((x) => x.id)), at: new Date().toISOString() };
      await putDoc(env, docPath, doc);
      return json({ ok: true, doc, found: all.map((x) => String((x && x.saw) || "").slice(0, 200)), turned: said - got, pages: (out.urls || []).length });   // the last three: what a check from the command line reads
    }
    if (url.pathname === "/api/summary" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      if (!p || !["preview", "recap", "team", "moments", "news", "deep"].includes(p.kind)) return json({ error: "bad kind" }, 400);
      if (p.kind === "deep" ? !(DEEP_KEY.test(p.key || "") && /^\d{4}-\d{2}-\d{2}$/.test(p.date || "")) : p.kind === "news" ? !(NEWS_KEY.test(p.key || "") && /^\d{4}-\d{2}-\d{2}$/.test(p.date || "")) : p.kind === "moments" ? !(MOMENT_LGS[p.key] && /^\d{4}-\d{2}-\d{2}$/.test(p.date || "")) : p.kind === "team" ? !/^[a-z0-9-]{2,40}$/.test(p.key || "") : !(/^\d{4}-\d{2}-\d{2}$/.test(p.date || "") && /^[a-z0-9-]{3,60}$/.test(p.id || ""))) return json({ error: "bad target" }, 400);
      if (!apiKey(env) || !env.SUPABASE_SECRET) return json({ error: "Summaries aren't set up yet (missing keys in Cloudflare)." }, 503);
      const me = (env.SUPABASE_SECRET && p.pass === env.SUPABASE_SECRET) ? { id: "dj", cap: 0, admin: true } : await whoIs(env, p.pass);
      if (!me) return json({ error: "Wrong passcode" }, 403);
      if (me.cap || !me.admin) {
        const day = (((await getDoc(env, "stats/usage")) || {}).days || {})[ctDay()] || {};
        if (me.cap && ((day.by || {})[me.id] || 0) >= me.cap) return json({ error: "That's today's limit of " + me.cap + " Slate summaries. More tomorrow." }, 429);
        // Slate's daily Claude budget for everyone together (CLAUDE_DAY_USD in Cloudflare, $15 if unset); the admin isn't held to it
        const capUsd = Number(env.CLAUDE_DAY_USD) || 15;
        if (!me.admin && (Number(day.usd) || 0) >= capUsd) {
          if (!day.capNote) ctx.waitUntil(budgetAlert(env, capUsd).catch((e) => console.log("budget alert", String(e))));
          return json({ error: "Slate has used today's summary budget. Summaries are back tomorrow." }, 429);
        }
      }
      if (p.kind === "moments" && !p.facts) {  // the app only says which night; the free tick job saved the facts
        const fd = await getDoc(env, "mfacts/" + p.date + "-" + p.key);
        if (!fd || !fd.facts) return json({ error: "This night's stats aren't ready yet. Try again in a few minutes." }, 404);
        p.facts = fd.facts;
      }
      p.user = me.id;
      const t = target(p), at = new Date().toISOString();
      // one write-up for everyone: previews, recaps, team pages and Box Office are shared by every account, so if
      // anyone's already having Claude write this one (or just did, in the last 3 minutes), that's the one everyone
      // gets: no second Claude call, no second charge
      const curDoc = (await getDoc(env, t.path)) || {};
      const entry = p.kind === "moments" ? (curDoc.leagues || {})[p.key] : (p.kind === "team" || p.kind === "news" || p.kind === "deep") ? curDoc : (curDoc.games || {})[p.id];
      const w = entry && entry.writing, nowMs = Date.now();
      if (w && w.at && !w.error && nowMs - Date.parse(w.at) < 10 * 60000) return json({ ok: true, at: w.at, shared: true }, 202);
      const last = entry && (p.kind === "recap" ? (entry.recap || {}).at : p.kind === "preview" ? entry.newsAt : entry.at);
      // (a person's own News page is the exception: Regenerate with different picks must write a new page)
      // 3.100.6: a recap written before the current recap instructions can be rewritten once (Regenerate), instead of waiting 12 hours
      const oldRecap = p.kind === "recap" && entry && entry.recap && entry.recap.v !== RECAP_V;
      const oldPreview = p.kind === "preview" && entry && entry.summary && (entry.pv || 1) !== pvV((p.game || {}).league);
      if (last && !oldRecap && !oldPreview && !(p.kind === "news" && p.key === "page") && nowMs - Date.parse(last) < (SHARE_MIN[p.kind] || 3) * 60000) return json({ ok: true, at: last, shared: true, done: true }, 202);
      await mergeDoc(env, t.path, t.patch({ writing: { at, kind: p.kind } }));
      // a big News pick: thin the headlines until the facts fit, so Claude gets whole JSON instead of a cut-off end (3.113.12)
      let size = null;
      if (p.kind === "news" && p.key === "page" && p.facts && typeof p.facts === "object") {
        const f = p.facts, hl = f.headlines || {};
        size = { g: (f.games || []).length, t: (f.teams || []).length, l: (f.leagues || []).length };
        const thin = (o, n) => { for (const k of Object.keys(o || {})) if (Array.isArray(o[k])) o[k] = o[k].slice(0, n); };
        for (const [part, n] of [["byLeague", 5], ["around", 3], ["byLeague", 3], ["byTeam", 1], ["byGame", 2], ["around", 1], ["byLeague", 1]]) {
          if (JSON.stringify(f).length <= 60000) break; thin(hl[part], n);
        }
      }
      const params = { user: me.id, kind: p.kind, date: p.date || null, id: p.id || null, key: p.key || null, at, size,
        game: JSON.stringify(p.game || {}).slice(0, 6000), facts: JSON.stringify(p.facts || {}).slice(0, p.kind === "moments" ? 60000 : p.kind === "news" && p.key === "page" ? 60000 : p.kind === "deep" ? 24000 : 16000) };
      try { await env.SUMMARY.create({ params }); }
      catch (e) { await mergeDoc(env, t.path, t.patch({ writing: { at, kind: p.kind, error: "Couldn't start: " + String(e).slice(0, 120) } })); return json({ error: "Couldn't start" }, 500); }
      return json({ ok: true, at }, 202);
    }
    // The Athletic's public RSS feed for one section (News page); cached 15 minutes at the edge
    if (url.pathname === "/api/athletic") {
      const slug = String(url.searchParams.get("slug") || "");
      if (!/^[a-z0-9-]{2,40}$/.test(slug)) return json({ error: "bad slug" }, 400);
      const cache = caches.default, key = new Request("https://slate.cache/athletic/" + slug);
      const hit = await cache.match(key); if (hit) return hit;
      const items = (await rss(slug)).slice(0, 30).map((x) => ({ title: x.title, url: x.url, at: x.at ? new Date(x.at).toISOString() : "", desc: x.desc }));
      const res = new Response(JSON.stringify({ items }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=900" } });
      ctx.waitUntil(cache.put(key, res.clone()));
      return res;
    }
    // live highlights are written by the app's own rules now (free); Claude no longer words them
    if (url.pathname === "/api/highlight") return json({ error: "off" }, 410);
    // a test notification to this person's phones (Settings experiments): {pass, title, body}
    if (url.pathname === "/api/testpush" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      const doc = (await getDoc(env, (me.id === "dj" ? "" : "u/" + me.id + "/") + "prefs/push")) || {};
      const out = [];
      for (const sub of doc.subs || []) out.push(await (sub.apns ? sendApns : sendPush)(env, sub, { title: typeof p.title === "string" ? p.title.slice(0, 80) : "", body: String(p.body || "Test from Slate").slice(0, 200), tag: "test" }).catch((e) => String(e)));
      return json({ ok: true, sent: out });
    }
    // the game's broadcast channel, for a live notification the app starts itself (3.28.0); made on first ask
    if (url.pathname === "/api/live-channel" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      if (!/^[a-z0-9-]{3,60}$/.test(String(p.gameId || ""))) return json({ error: "bad game" }, 400);
      const doc = await bcLoad(env), ch = await bcChannel(env, doc, String(p.gameId), p.env === "sandbox" ? "sandbox" : "production");
      if (doc.dirty) await bcSave(env, doc);
      return json(ch ? { channel: ch } : { channel: "" });
    }
    // a quick check that the server can reach Apple's broadcast channel host (DJ only)
    if (url.pathname === "/api/bc-probe" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass); if (!me || !me.admin) return json({ error: "no" }, 403);
      if (p.channel && p.state) return json({ send: await bcTest(env, String(p.channel), p.state) });
      return json({ prod: await bcRequest(env, "production", "GET", "/all-channels"), sandbox: await bcRequest(env, "sandbox", "GET", "/all-channels") });
    }
    // the slate or teams just changed on the phone: follow those games now, not at the next 10-minute tick
    // "👀 Drew is watching too": who else in the family has each of today's games on their slate (worker/cowatch.js, 3.255.0)
    if (url.pathname === "/api/cowatch" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
      const out = await cowatchRoute(env, me, p, { patchDoc }).catch((e) => ({ error: String(e && e.message || e).slice(0, 200) }));
      return json(out, out.error ? 400 : 200);
    }
    // family reactions on Live feed plays: hold a play to send 🔥 😱 😂 👏 (worker/reacts.js, 3.279.0)
    if (url.pathname === "/api/ice") return iceRoute(url, ctx, { json });
    if (url.pathname === "/api/clips") return clipsRoute(env, url, ctx, { json });
    if (url.pathname === "/api/react" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
      const out = await reactRoute(env, me, p, { patchDoc }).catch((e) => ({ error: String(e && e.message || e).slice(0, 200) }));
      return json(out, out.error ? 400 : 200);
    }
    // DJ picks the Game of the day (worker/gotd.js)
    if (url.pathname === "/api/gotd" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      return gotdRoute(env, p, { whoIs, getDoc, patchDoc, json }).catch((e) => json({ error: String(e && e.message || e).slice(0, 200) }, 502));
    }
    // Friends: ask, accept, remove, and a friend's slate for the day (worker/friends.js, 3.257.0)
    if (url.pathname === "/api/friends" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
      const out = await friendsRoute(env, me, p, { patchDoc }).catch((e) => ({ error: String(e && e.message || e).slice(0, 200) }));
      return json(out, out.error ? 400 : 200);
    }
    if (url.pathname === "/api/follow" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      if (p && p.action === "status" && p.key) { const out = await morningStatus(env, p).catch((e) => ({ error: String(e && e.message || e).slice(0, 200) })); return json(out, out.error ? 400 : 200); }
      const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
      return json(await followNow(env, me.id === "dj" ? "" : "u/" + me.id + "/", p));
    }
    // the morning email's settings, test send and preview (worker/morning-email.js)
    if (url.pathname === "/api/morning-email" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      if (p && p.action === "status" && p.key) { const out = await morningStatus(env, p).catch((e) => ({ error: String(e && e.message || e).slice(0, 200) })); return json(out, out.error ? 400 : 200); }
      const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
      try { const out = await morningApi(env, me, p); return json(out, out.error ? 400 : 200); } catch (e) { return json({ error: String(e && e.message || e).slice(0, 200) }, 500); }
    }
    // a person's own documents (settings, alerts, their News page...): read here, with their passcode, instead of with the
    // app's public key, so nobody can read anyone else's (security review, 3.82.0). {pass, paths: [...]} → {rows: [{path, data, updated_at}]}
    if (url.pathname === "/api/docs" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
      const own = (x) => (me.id === "dj" ? /^(mine|prefs)\//.test(x) : x.startsWith("u/" + me.id + "/"));
      const paths = [...new Set((Array.isArray(p.paths) ? p.paths : []).map(String))].slice(0, 60)
        .filter((x) => x.length <= 200 && /^[A-Za-z0-9._\/-]+$/.test(x) && (own(x) || (me.admin && /^(news\/email-dj|stats\/usage)$/.test(x))));
      if (!paths.length) return json({ ok: true, rows: [] });
      const inList = (xs) => xs.map((x) => encodeURIComponent('"' + x + '"')).join(","), sbh = { apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET };
      // 3.179.3 (code review): the app's 15-second check says what it already has ({since: {path: updated_at | "none"}}); documents
      // that haven't changed come back as a name in "same", not as the whole document again
      const since = p.since && typeof p.since === "object" ? p.since : null;
      let want = paths, same = [];
      if (since && paths.some((x) => typeof since[x] === "string")) {
        const h = await fetch(`${SB}/rest/v1/docs?select=path,updated_at&path=in.(${inList(paths)})`, { headers: sbh });
        if (!h.ok) return json({ error: "Couldn't read " + h.status }, 502);
        const at = {}; (await h.json()).forEach((x) => { at[x.path] = x.updated_at; });
        same = paths.filter((x) => typeof since[x] === "string" && (at[x] || "none") === since[x]);
        want = paths.filter((x) => !same.includes(x) && at[x]);   // changed and still there; a deleted one is simply absent from rows
        if (!want.length) return json({ ok: true, rows: [], same });
      }
      const r = await fetch(`${SB}/rest/v1/docs?select=path,data,updated_at&path=in.(${inList(want)})`, { headers: sbh });
      if (!r.ok) return json({ error: "Couldn't read " + r.status }, 502);
      return json({ ok: true, rows: await r.json(), same });
    }
    if (url.pathname === "/api/whoami" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass);
      // log in with a username and passcode (3.212.0): the username has to be theirs. People from before usernames use
      // their id or first name (DJ: "dj"); the passcode alone still works for the app's own calls and older screens
      if (me && p && typeof p.user === "string" && !userMatches(me, p.user)) {
        await noteFail(req.headers.get("cf-connecting-ip") || "");
        return json({ error: "Wrong username or passcode" }, 403);
      }
      // picked: false for people from before usernames, so the app asks them to pick one (DJ, Dec 3: "They pick one")
      // own (DJ only): has he made his own passcode yet? The app asks him to when it's false; left out when it couldn't be read
      let own; if (me && me.id === "dj") { const od = await readDoc(env, "users/ownerpass"); if (od !== undefined) own = !!(od && od.k); }
      if (me) return json({ id: me.id, name: me.name, admin: !!me.admin, user: me.user || me.id, picked: !!me.user, own });
      // sure: the database itself said this passcode is nobody's (3.253.8). Only then does a phone forget its saved
      // passcode; when the database couldn't be asked, the phone keeps it and tries again later.
      let sure = false;
      try {
        const pw = String((p && p.pass) || "");
        if (pw.length < 8) sure = true;
        else {
          const c = await rpc(env, "save_doc", { p_path: "prefs/passcheck", p_data: { at: new Date().toISOString(), via: "worker" }, p_pass: pw, p_merge: false });
          // read the people again and look: the check above treats a list it couldn't read as "not on it", so one failed
          // read used to sign out a phone whose passcode was right (Dec 26, 2026)
          const sealed = await passKey(env, pw), reg = await readDoc(env, "users/registry"), users = reg && reg.users, od = await readDoc(env, "users/ownerpass");
          let known = !users || od === undefined || (!!od && od.k === sealed) || !!users[await sha(pw)] || !!users[sealed];  // couldn't read it counts as known: the phone keeps its passcode
          if (!known && pw.startsWith("g1-")) {
            const dv = await readDoc(env, "users/devices"), d = dv && (dv.keys || {})[sealed];
            known = !dv || (!!d && d.id === "dj") || (!!d && Object.values(users).some((x) => x && x.id === d.id));
          }
          sure = !c.ok && /not allowed/i.test(c.text) && !known;
        }
      } catch (e) {}
      return json({ error: "Wrong passcode", sure }, 403);
    }
    // saves: everyone but DJ only inside their own u/<id>/ space. DJ's saves come here too since 3.253.8 (they used to
    // go from the phone straight to the database's save_doc with the public key, which let anyone guess at his passcode
    // there with no limit); the server passes them to the same save_doc, which checks his passcode again.
    if (url.pathname === "/api/save" && req.method === "POST") {
      let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
      const me = await whoIs(env, p && p.pass);
      const path = String(p.path || "");
      // failed saves are noted (last 20) so a problem on someone's phone can be traced
      const fail = async (why, code) => { try { const d = (await getDoc(env, "stats/savefail")) || {}; const l = (d.list || []).slice(-19); l.push({ at: new Date().toISOString(), who: me ? me.id : "?", path: path.slice(0, 80), why, ua: String(req.headers.get("user-agent") || "").slice(0, 80) }); await rpc(env, "mirror_doc", { p_path: "stats/savefail", p_data: { list: l }, p_merge: false }); } catch (e) {} return json({ error: why }, code); };
      if (!me) return fail("Wrong passcode", 403);
      if (me.id === "dj") {
        if (!path || path.length > 200 || JSON.stringify(p.data || {}).length > 2000000) return fail("Not allowed", 403);
        const r = me.srv ? await putDoc(env, path, p.data || {}) : await rpc(env, "save_doc", { p_path: path, p_data: p.data || {}, p_pass: String(p.pass || ""), p_merge: false });
        return r.ok ? json({ ok: true }) : fail(/not allowed/i.test(r.text) ? "Not allowed" : "Couldn't save " + r.status, /not allowed/i.test(r.text) ? 403 : 502);
      }
      if (!path.startsWith("u/" + me.id + "/") || path.length > 200 || JSON.stringify(p.data || {}).length > 400000) return fail("Not allowed", 403);
      const r = await rpc(env, "mirror_doc", { p_path: path, p_data: p.data || {}, p_merge: !!p.merge });
      return r.ok ? json({ ok: true }) : fail("Couldn't save " + r.status, 502);
    }
    // Sign in with Google, tied to an existing profile (worker/google.js)
    if (url.pathname.startsWith("/api/google/")) return googleRoutes(req, env, url, { json, whoIs, getDoc, putDoc, patchDoc, passKey });
    // invite-only sign-up (signup.js)
    if (url.pathname === "/api/invite" || url.pathname === "/api/invite-check" || url.pathname === "/api/signup" || url.pathname === "/api/handoff" || url.pathname === "/api/username" || url.pathname === "/api/password") return signupRoutes(req, env, url, { json, whoIs, getDoc, putDoc, patchDoc });
    return env.ASSETS.fetch(req);
  }
};

// 3.113.2 (DJ: "lots of errors in the claude summaries"): today's date as US fans have it. The worker runs on UTC, so after
// 7 PM Eastern "today" was already tomorrow, and Claude dated night games a day late
const etToday = () => new Date().toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "long", year: "numeric", month: "long", day: "numeric" });
const RULES = `Rules for all writing: call soccer "soccer", never "football" (the Premier League, Boxing Day and every other league too): in this app "football" always means American football; whenever you mention that a team plays, name its opponent in the same clause, so nobody has to guess who plays whom: never pair two teams that are not playing each other as if they were ("Chelsea and Manchester United are also in action" reads like one game; write "Chelsea visits Coventry and Manchester United hosts Nottingham Forest"), and leave a team out when there is no room for its opponent; call every conference by its short name, the way fans do (SEC, ACC, Big Ten, AFC, AL, "the East"), never the full one ("Southeastern Conference", "Eastern Conference"); plain text only, no citation tags or markup; every fact must come from the facts you were given or your web searches; never guess rosters or injuries; no betting talk at all (no spreads, totals, moneylines, odds or sportsbooks; the app shows the lines separately); no quote longer than five words; write in your own words, plain and specific, for a knowledgeable fan, as a news report: never in the first person (no I, me, my, we, our) and never about your own searching or sources (no "I found", "the last table I saw", "my search"); state the fact and, if it may be out of date, say as of when. Before you answer, reread every headline and line against its facts: each must say exactly who or what is affected (a player, a coach, a team, a league) and never widen it (a player out for the season is not his team's season ending; one loss is not a team eliminated; a report is not a confirmation); fix any that overstate. Then check every win, loss, streak and "last game" against each team's record and dated results: a team's latest game is the first one in its newestFirst list; a game from last season is never "recent" or "last time out"; the number of losses you mention this season can never be more than the record shows (a 4-0 team has not lost; a 3-1 team has lost once); when a web result disagrees with the record you were given, trust the record and leave that result out. Injuries: name an injured player only when he is a regular whose absence matters; one who has barely played is not news. Stakes: never say a team has something to play for, that much is at stake or on the line, or that a game matters or is a must-win, without naming in the same sentence exactly what (the last wild card, first place in the division, a bowl berth, staying out of relegation) from the facts or your searches; a record or a place in the standings is not a stake by itself, and if you can't name it, leave the claim out. Dates: every date you write is the US Eastern date; use the "day" given for this game and the dates in the facts as they are, and never work a date out from a UTC start time. Seasons: a game from before this season began (last season's tournament, bowl game, playoffs or March results) is last season, never a recent result, a "first loss" or a "last game"; web pages often describe last season, so check every result you take from a search against this season's dated results in the facts and leave out any that isn't there. Head-to-head lists in the facts cover only recent meetings: say "the last N meetings", never all-time. Player lines are numbers only (26.5 PPG, 7.1 AST, 3 goals), never a role, a position or a description.`;

function prompt(p) {
  const game = p.game, facts = p.facts;
  // 3.113.12: with many leagues picked (DJ follows 15) the page ran past Claude's length limit and was lost, so a big pick
  // gets shorter league sections; a few leagues keep the full ones
  const nL = Number((p.size || {}).l) || 0, lgHits = nL > 8 ? "2" : nL > 4 ? "2-3" : "3-5";
  const lgStory = nL > 8 ? "one or two sentences, 20-35 words: the state of the league right now" : "two or three sentences, 35-60 words: the state of the league right now";
  if (p.kind === "news" && p.key === "page") return `You're writing the News page of a sports fan's app: a quick-look dashboard of everything this person would want to know today. Today is ${etToday()} (US Eastern).
Facts (JSON): "cover" (what they asked this page to cover), "games" (the games on their slate today: id, league, teams, records, start time in UTC, status (not started, live now or finished), TV, note (the round or event), playoff (true for a playoff or postseason game: write about it as one, never about regular-season standings as still at stake)), "teams" (their favorite teams), "leagues" (leagues they picked), "headlines" (free ESPN and The Athletic headlines with url: byGame by slate game id, byTeam by team name, byLeague by league key, and around: the newest headlines from the major leagues, whether or not this person follows them) and "prev" (the top stories from the last time this page was written today, if any): ${facts}
Do up to four web searches for what the headlines don't tell you: breaking news from the last day or two about these teams (injuries, trades, coaching, lineup changes), the biggest sports stories anywhere today, and the story behind the biggest games. Compile everything first, then decide what this person most needs to know.
${RULES}
Answer with only this JSON inside <json></json> tags:
{"top": [{"title": "a headline in your own words, 4-9 words, exactly true: say who it happened to (an injury ends a player's season, not his team's)", "why": "one or two sentences, 15-35 words: what happened and why it matters to this person today", "tag": "one or two words: Injury, Trade, Result, Streak, Milestone, Coaching, Tonight, Record or similar", "team": "the one team the story is mainly about, its full name (such as Detroit Lions); for a league-wide story, the team most involved; empty only when no single team is", "lg": "the story's league key (nfl, nba, ncaam...), always given", "reason": "breaking" | "mine" | "trending" | "league", "new": true}],
 "games": [{"id": "the slate game's id", "story": "two sentences, 30-50 words: the story of this game and why to watch", "hits": [{"tag": "one or two words (Injury, Streak, Milestone, Coaching, Storyline, Hot, Matchup...)", "team": "the team it is about, full name, or empty", "text": "one line, 8-20 words, with the specific fact"}], "read": {"title": "...", "url": "...", "source": "ESPN"}}],
 "teams": [{"name": "the team's name exactly as given in the facts", "lg": "its league key from the facts", "chip": "its status in one to three words: Won 6, Lost 3, Injury, Back-to-back, Winless, Clinched...", "tone": "up" | "down" | "alert" | "", "line": "one line, 8-16 words: the one thing to know about this team right now"}],
 "leagues": [{"key": "the league key from the facts", "story": "${lgStory}", "hits": [{"tag": "...", "team": "the team it is about, full name, or empty", "text": "a short summary of the story in two or three sentences, 30-55 words: what happened, the key detail, and why it matters; not a headline"}], "read": {"title": "...", "url": "...", "source": "ESPN"}}]}
Keep to the lengths given: with many games and teams this page is long, and an answer that runs over is lost. top: exactly 10 stories, most important first: breaking news always comes first (a major injury, trade, firing, signing, suspension or other news from the last day that fans everywhere are talking about), anywhere in sports; then the biggest stories about this person's teams and leagues; then the biggest headlines from around sports even outside what they follow, anything popular enough that a fan would want to know. "reason": breaking for breaking news, mine for a story about their teams or the games on their slate, trending for a big story outside what they follow, league for a story from a league they picked. "new" is true unless the story was already in "prev". games: every game in "games", in the order given, 5 hits each: two about the away team (its "team" set to that team), then two about the home team, then one about the matchup itself (tag Matchup, "team" empty): how the two sides line up against each other; [] if none. A hit is never just how a team's previous game went (no "The Bucks lost to the Hawks on Sunday"): a past result belongs in a hit only as part of a real story, such as a streak, a milestone, an injury or a coaching change. The app prints each game's score and result on the card itself, so a game's "story" and "hits" never give that game's score (no 35-10, no "won by 12"): for a finished or live game write how it was won, who decided it and what it means; for one not started, why to watch. teams: every team in "teams" and no others, each once; [] if "teams" is empty; "tone" is up for good form, down for bad form, alert for an injury or other trouble. leagues: every league in "leagues", ${lgHits} hits each on the biggest stories league-wide, each hit a short two-to-three-sentence summary (never a one-line headline) (not just this person's teams); [] if none. read: the one provided headline (use its exact url) most worth opening for that game or league, or null; never invent a url. Inside the JSON strings, never use double quotation marks.`;
  if (p.kind === "deep" && p.key[0] === "w") return `You're writing the News front page of Slate, a sports fan's app: one page that is the same for every person, checked a few times a day. People do not come here for a list of links; ESPN and The Athletic already do that. They come for what you do best: tell them, in your own words, what happened, what it means and what to watch next. Preview the games coming up, recap the ones that just ended, sum up each league, and surface the numbers and odd facts worth repeating. Sharp, specific and fun, like the best-informed friend they have.
Today is ${etToday()} (US Eastern), and it is ${new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(new Date())} ET as you write.
Tense (3.195.3): write the whole page in the present tense, the way a newspaper front page and its headlines do, as the reader finds it right now. A game that has ended today: "Ohio State routs Michigan 45-0", "Smith breaks the school record", not "routed" or "broke". A game going on as you write is read later, often after it ends (DJ, Dec 19, 2026: "Iowa and Tennessee are in the second quarter" sat on the page after Iowa won), so never say a game is live, going on, under way, in a quarter, half, period or inning, at halftime, who leads it or its score: write about it like a game still to come, by what is at stake ("Iowa and Tennessee play for a quarterfinal spot"); the app shows its live status itself. A game still to come: "Tennessee plays for a playoff spot at Vanderbilt at 7 ET", "Alabama hosts Auburn tonight". Standing facts stay in the present too: "Dallas is 5-6". Use the past tense only for something from an earlier day that needs it for sense ("the record stood since 1995"). Never refer to the moment of writing ("was still being played when this page was written", "late this afternoon games were still underway", "at press time"): say what is true now in the present. This holds for every piece of the page: the feature paragraph and its games, the lead, the stories, why it matters, what's next, previews, recaps, league snapshots, numbers and your own sections. Never write "I" or "we".
Facts (JSON): "headlines" are real stories from ESPN and The Athletic, each with a number "n", its league "lg", when it was published "at" and its "type" (ESPN's HeadlineNews are its short breaking items). "games" are real games from ESPN's scoreboard, each with a number "g", its "status" (not started, live or final), teams, records ("ar" the away team's, "hr" the home team's: each is that team's whole season, never its record at home or on the road), AP ranks ("ak", "hk", 0 = unranked), TV, and for live and finished games the score ("as" away, "hs" home), ESPN's own headline and each team's statistical leader. "prev" are the titles already on the page from earlier today. Facts: ${facts}
Do up to ${WIRE_AUTO.SEARCHES} web searches for what the facts don't tell you: the latest on the lead and on each story you break down (the background, what led to it, what people around the team are saying, what comes next), and how the biggest finished game was won or what is at stake in the biggest game still to come. Search for the newest information; do not rely on memory for anything recent. Write nothing between searches: no notes, no plans, no drafts. After the last search write only the JSON, once. Keep to the word counts below: the whole answer must stay under about 3,000 words.
${RULES}
Every number, score, record, date and statement must come from the facts or your searches. Never invent or estimate a statistic. A live game's score will be out of date by the time this is read: never state a live score, and never write a recap for a game that is not final.
Answer with only this JSON inside <json></json> tags:
{"lead": {"n": 12, "title": "the single biggest story right now as a headline in your own words, 5-10 words", "text": "three or four sentences, 55-85 words: what happened, with the background a headline leaves out", "why": "why it matters, one sentence, 14-28 words", "next": "what comes next, one sentence, 10-24 words"},
 "stories": [{"n": 7, "tag": "one or two words: Injury, Trade, Coaching, Result, Upset, Ruling, Record, Rankings, Media or similar", "lg": "the league key from the facts", "team": "the team it is mainly about, full name, or empty", "title": "a headline in your own words, 4-10 words", "text": "three sentences, 45-70 words: the breakdown: what happened, the context from the facts and your searches, and the detail most people missed", "why": "why it matters, one sentence, 12-26 words", "next": "what comes next, one sentence, 10-22 words, or empty"}],
 "items": [{"kind": "breaking, news, number or fun", "n": 3, "tag": "one or two words: Injury, Trade, Coaching, Result, Upset, Ruling, Record, Rankings, Media or similar", "lg": "the league key from the facts", "team": "the team it is mainly about, full name, or empty", "title": "a headline in your own words, 4-10 words", "text": "one or two sentences, 15-40 words, with the detail that makes it worth knowing", "value": "number and fun items only: the figure alone, such as 77.1%, 19-3-3 or 25-12-10, 9 characters at most"}],
 "previews": [{"g": 4, "title": "a headline for this game, 4-9 words", "text": "two or three sentences, 35-60 words: what is at stake, how each side comes in, and the matchup that decides it", "watch": "one thing to watch for, 8-18 words"}],
 "recaps": [{"g": 9, "title": "a headline for how it ended, 4-9 words, without the score", "text": "two or three sentences, 35-60 words: how it was won, who decided it, and what it means for both teams", "star": "the player of the game and his line, such as John Blackwell, 25 points, or empty"}],
 "rundown": {"line": "two sentences, 30-45 words: the biggest things in sports right now, named plainly, for someone who has ten seconds", "now": [{"lg": "league key", "team": "the team it is mainly about, full name, or empty", "head": "3-6 words", "text": "one or two sentences, 18-35 words"}], "today": [{"lg": "league key", "team": "full name or empty", "head": "3-6 words", "text": "one or two sentences, 18-35 words"}]},
 "leagues": [{"key": "league key", "title": "the state of this league today in 3-7 words", "text": "two or three sentences, 30-55 words: what happened, what is next, what everyone is talking about"}],
 "picks": [4, 11, 2, 7, 15],
 "pnotes": [{"g": 4, "read": "two sentences, 25-45 words: the matchup and what decides it", "away": "one or two sentences, 14-30 words: how the away team comes in", "home": "the same for the home team"}],
 "page": {"emoji": {"lead": "one emoji for each standard section (lead, stories, next, recaps, nums, leagues) that fits what is in it today"}, "feature": {"emoji": "one emoji for the day, such as 🦃 on Thanksgiving", "lg": "the lg of the sport your title is about, copied from its games (SEC/ACC Challenge Night = ncaam; a named day = the sport that day is known for, so Boxing Day = epl), so the card's photo comes from that sport; empty only when the title is about several sports", "main": "the g number of the one game your title is about (Monday Night in Tampa = that game), or 0 when the title is about the whole day", "big": "true only on a holiday or a major event day (Thanksgiving, Christmas, a title game, a draft, opening day); false on an ordinary day", "title": "what today is about, 2-6 words, such as Thanksgiving Day, Rivalry Saturday, Trade Deadline Day, Monday Night in Buffalo", "text": "a paragraph, 55-90 words: what makes today what it is, what is at stake across it, and how to watch it",
   "games": [{"g": 4, "label": "one to three words on this game's place in the day, such as Early game, Main event, Nightcap", "text": "two sentences, 25-45 words: what is at stake and the matchup that decides it"}],
   "stories": [{"n": 7, "title": "a headline in your own words, 4-10 words", "text": "one or two sentences, 20-45 words"}]},
  "specials": [{"emoji": "one emoji for this section", "title": "a section title of your own, 2-6 words", "intro": "one sentence, 10-25 words, or empty", "style": "exactly one of these words: games, list, qa, numbers", "items": [{"g": 4, "label": "games only: one to three words on this game's place in the day, such as Early game, Main event, Nightcap", "title": "a headline, question or what the number is, 4-12 words", "text": "two or three sentences, 30-60 words", "value": "numbers only: the figure alone, 9 characters at most"}]}],
  "titles": {"stories": "optional: your own title for a standard section today, 2-5 words"},
  "order": ["s1", "lead", "next", "stories", "recaps", "s2", "nums", "leagues"]}}
lead: never null; "n" is the number of the headline it is based on. stories: the 4 or 5 biggest stories after the lead, biggest first, each a different story, from different leagues where the news allows; these are the heart of the page, so give each a real breakdown and not a rewritten headline. items: 7 to 9 quick ones, the newest first, each a different story and not the lead or one of the stories; "n" is the headline it is based on (leave it out only when it comes from a game in the facts or from a search). Use "breaking" only for real news from the last few hours. Among the items include 3 or 4 "number" items (a striking figure from a story or game, with the title saying what it is) and 1 or 2 "fun" items (a did-you-know from the facts or a search). For number and fun items (3.203.2, DJ: "cards don't read right"): the value is shown big with the title right under it as its label, so the title must say in plain words exactly what the number counts and whose it is ("Syla Swords' points against Southern Indiana, a season high"; never a headline that leaves the number unexplained); "text" is one or two complete sentences that stand on their own, with a subject, and never starts mid-sentence or leans on the value to make sense; the value is a real figure from the story (points, yards, dollars, a record, a streak), never a bare place such as "3rd" unless the title says third of what; and "team" is the team the story is really about, left empty when the story is about another sport or a person outside that team. previews: the 3 or 4 biggest games with status "not started", soonest and biggest first ("g" is the game's number); [] when none are left. recaps: the 3 to 5 biggest games with status "final" ("g" is the game's number); the score is shown beside your words, so do not repeat it; [] when none are final. leagues: one entry for each of up to 6 leagues with news or games today, biggest first. Spread everything across leagues.
pnotes (3.217.0): the quick read people see on each Make Picks game, just above their picks: one entry for every game marked "pick": true in the facts and for every game in your picks, with its "g". "read" is the matchup: the styles or players that collide and the thing most likely to decide it. "away" and "home" are a short preview of each team: its recent form (last few results, a streak), its key player with a real number from your searches, and any injury or absence that matters. Search for these games' latest news. Never restate what the card already shows (the two records, the rankings, the start time, the TV channel), never write filler that fits any game ("both teams want a win", "it should be a good one"), and never mention the spread, the total, odds or who is favored: people are about to pick those. Name each team the way fans do. Every sentence must be true as of today and come from the facts or your searches. These notes are previews, so earlier games take the past tense ("UConn beat Rider 103-49 on Monday"), not the page's present tense. Never mention the facts, your searches or what you could not find; when nothing real and specific is known about a team, leave its note empty instead of writing around it (an empty note is hidden).
picks (3.208.0, tightened 3.268.6): the five games for today's pick 'em, where everyone in the app picks the winner, the spread and the total of the same games: five "g" numbers, each a game with status "not started", the biggest first. They are the day's big games, the same ones the page leads with: start with the feature's games that are still to play, then the next biggest games of the day. A game earns a spot by how much fans care about it: playoff or title stakes, two ranked teams or two contenders, a rivalry, a national TV window, a star. Never pick a mismatch: no ranked team at home to an unranked or small-conference side, no double-digit favorite. Name five whenever five such games are left to play, from any league, going on to smaller close games if you have to. Mix sports and leagues only to choose between games of about the same size, never to put a smaller game ahead of a bigger one. Fewer than five only when fewer than five close games are left to play; [] when none are.
cards (3.203.3): every piece is checked before it is shown and a piece that fails is left out, so follow these exactly. Never write a clock time or a time zone for a game anywhere on the page (no "9 ET", "tips at 8", "the 7 PM games"): each card shows the start time in the reader's own time zone. Every text is whole sentences that start with a capital letter and end with a period. A team is named on a card ("team") only when the title or text names that team. Do not put a team's ranking in an item's title. Each item is a different story and each number is used once.
rundown (3.202.0): the short read at the top of the page for someone catching up. "now": the 3 or 4 biggest stories in sports of the last few days that people are still talking about (a result that changed a race, a streak, a major injury, a trade), each with the detail that matters. "today": 3 or 4 things about today itself (the games tonight, news from this morning). Every one a different story, biggest first, present tense, only what the facts or your searches support.
page: you are the editor, and the page must not look the same every time. Decide what today is about and design the page around it. On a holiday or a big event day (Thanksgiving and its NFL games, Christmas basketball, rivalry weekend, a draft, a deadline, a title game, opening day, a tournament) the event leads the page; on an ordinary day find the angle that makes today different. feature: the day's main event as one card that leads the page, and the same pattern every time: your paragraph, then the matchups that make up the event ("games": the best games of the whole day, 4 or 5 when the day has that many and never more than 5, in the order they are played, each with "g"; on Thanksgiving that is the three NFL games first. choose them from all of today's games in the facts whatever their status: a game that is final or live belongs here just as much as one still to come, and a game you featured earlier today stays in the card after it ends, so the card shows the day's best games at once and not only what is left to play. For a finished game its two sentences say how it ended and what it means; for a live one or one to come, what is at stake, never where it stands), then the stories from the facts or your searches that are about those matchups and their teams ("stories": 2 to 4, each with the headline number "n" it is based on when there is one). The games in the feature get their words there: do not write a preview or a recap for them as well, and do not repeat its stories in "stories" or "items". On a day with no event, feature the single biggest game or story line of the day the same way. specials: one or two sections that exist only today, built for today's news; they are the most creative part of the page and should carry real information. Each has a style: "games" (2 to 5 games from the facts shown as a set, each with "g", a label, a headline and your take, such as the day's tripleheader hour by hour), "list" (3 to 6 ranked or ordered points, such as storylines, winners and losers, what changed overnight), "qa" (3 to 5 questions a fan is asking today, each "title", with a straight answer in "text"), or "numbers" (3 to 6 figures, each with "value", what it is in "title" and why it matters in "text"). A day with a name belongs to the sport it is known for: the feature's title, "lg", paragraph and first games are all about that sport, and other sports come last and briefly. When the facts have "theme" (its "name", its league "lg" and "league"), that is today's event and this is not optional: "lg" is the theme's lg, "main" is 0, the title carries its name, and the paragraph is a preview of the theme's own day: what makes this day special in that league, what is at stake in the table, the matches still to come first, and what the results already in have changed (say how a finished match ended; never tell the reader to watch one that is over). Only the paragraph's last sentence or two may name the other sports today, the NFL first when it plays. The feature's "games" are then up to 8: the theme's best 5, then up to 3 from other sports, the NFL first; its "stories" are mostly about the theme's league, and so are your searches, the first special and the rundown's "line" and first "today" item. Do not repeat in a special what a preview, recap or story already says: give a different angle. titles: rename any standard section (lead, stories, next, recaps, nums, leagues) when a better name fits today, or leave it out. order: every section once, in the order that serves today best: "s1" and "s2" are your specials, "lead" the lead, "stories" the story breakdowns, "next" the previews, "recaps" the recaps, "nums" the number and fun items, "leagues" the league snapshots. Lead with whatever matters most today. Inside the JSON strings, never use double quotation marks.`;
  if (p.kind === "deep") {
    const type = p.key[0], shape = type === "g" ? `{"verdict": "your watchability call in two to five words, such as Must watch, Worth the first half, Background game",
 "take": ["two paragraphs, 90-140 words in all: your honest read on this game: form, stakes, what makes it interesting or not"],
 "number": {"value": "one striking number or score from your sources, such as 42-9: the figure alone or with one or two words, 14 characters at most", "text": "one sentence on what it is and why it matters"},
 "watch": [{"tag": "one or two words", "text": "one line: a specific thing to watch for"}],
 "sides": [{"team": "team name as given", "text": "one line: what this team needs tonight"}],
 "timeline": [{"when": "a short date like Nov 11", "text": "one line: what happened"}],
 "hunch": "one sentence: how it likely plays out, worded as an opinion without first person (Expect..., Feels like..., Likeliest script:...), never My hunch or I think",
 "reads": [{"title": "...", "url": "...", "source": "..."}]}
watch: exactly 3. sides: both teams, away first. timeline: 3-4 dated events that led to this game, oldest first.` : type === "t" ? `{"mood": "the mood around this team in one or two words, such as Rolling, Anxious, Rebuilding",
 "take": ["two paragraphs, 90-140 words in all: the state of this team right now and what its season turns on"],
 "number": {"value": "one striking number from your sources: the figure alone or with one or two words, such as 7 straight, 14 characters at most", "text": "one sentence on what it is and why it matters"},
 "latest": [{"tag": "one or two words", "text": "one line: a recent development"}],
 "said": {"text": "one sentence paraphrasing what a coach or player said this week, quoting at most five words", "who": "who said it and where it was reported"},
 "timeline": [{"when": "a short date like Nov 11", "text": "one line: what happened"}],
 "next": "one line: the next game or two, with day and opponent",
 "reads": [{"title": "...", "url": "...", "source": "..."}]}
latest: 3-4, newest first. timeline: 3-4 dated events in the team's biggest current storyline, oldest first. said: null if your sources have nothing.` : `{"lead": {"title": "the single biggest story right now, as a headline in your own words, 5-10 words", "text": "two sentences, 25-45 words: what happened and why it matters", "team": "the team it is about, full name such as Philadelphia 76ers, or empty", "url": "the exact url of the provided headline about it, or empty"},
 "take": ["two paragraphs, 90-140 words in all: what is going on around this league right now, the newest news first; don't just repeat the lead"],
 "latest": [{"tag": "one or two words: Trade, Injury, Result, Upset, Coaching, Signing, Record, Streak, Suspension, Rumor, Rankings or similar", "team": "the team it is mainly about, full name, or empty", "fresh": true, "text": "one line: a specific development from the last day or two"}],
 "hot": [{"team": "team name", "text": "two to four words, such as won 12 straight"}],
 "cold": [{"team": "team name", "text": "two to four words"}],
 "perf": [{"player": "the player's full name, such as Joel Embiid", "team": "his or her team, full name", "tag": "the stat line or feat in a few words, such as 43 points or 223 yards, 3 TDs: 30 characters at most", "text": "one line: the game and why it stood out"}],
 "number": {"value": "one striking number or milestone from your sources: the figure alone or with one or two words, such as 223 yards, 14 characters at most", "text": "one sentence on what it is and why it matters", "team": "the team it belongs to, full name, or empty"},
 "injuries": [{"player": "full name", "team": "team, full name", "status": "one or two words: Out, Out for season, Day-to-day, Questionable, Returning", "text": "one line: the injury and how long"}],
 "reads": [{"title": "...", "url": "...", "source": "..."}]}
lead: never null. latest: 4-6 of the newest stories (last 48 hours), newest first, each a different story and not the lead; "fresh" is true only for news from today. hot and cold: up to 3 each. perf: 3-5 standout performances from the last two days. injuries: up to 4; [] if none.`;
    return `${type === "l" ? "You're writing a league news briefing for the News page of a sports fan's app: the most up-to-date news around one league, the kind a fan taps to catch up in a minute. Lead with what happened most recently." : `You're writing a tap-in breakdown for the News page of a sports fan's app: a deeper, more creative look at one ${type === "g" ? "game" : "team"} than the dashboard card they just tapped.`} Today is ${etToday()} (US Eastern).
Subject (JSON): ${game}
Facts (JSON: free ESPN data and headlines with url, plus what the dashboard card already said, so go beyond it): ${facts}
${type === "l" ? "Do up to three web searches for the newest news around this league (today and the last two days): trades, injuries, firings, results, rankings." : "Do up to two web searches for the latest news and the story behind it (last 3 days)."}
${RULES}
Every number, date and statement must come from the facts or your searches; your opinions (the take${type === "g" ? ", the verdict and the hunch" : type === "t" ? " and the mood" : ""}) are yours and should read like a sharp friend's.
Answer with only this JSON inside <json></json> tags:
${shape}
reads: 2-3 stories most worth opening, only from the provided headlines or pages your searches actually returned, with their exact url; never invent a url. Leave out any section you have no sourced material for (use null or []). Inside the JSON strings, never use double quotation marks.`;
  }
  if (p.kind === "news" && p.key === "slate") return `You're writing the News page of a sports fan's app, built around this person's slate of games today. Today is ${etToday()} (US Eastern).
Facts (JSON): "slate" (today's games on their slate: id, league, teams, time, TV, why it's on the slate), "byGame" (ESPN and The Athletic headlines about each slate game's teams, with url), "top" (today's top headlines across all of sports, with url), and "interests" (what this person reads most): ${facts}
Do up to three web searches: the biggest storylines behind the most important slate games, and the biggest sports stories of the last day across all sports.
${RULES}
Answer with only this JSON inside <json></json> tags:
{"games": [{"id": "the slate game's id", "game": "Away at Home", "story": "one paragraph, 70-120 words: why this is one of the day's biggest games and the story behind it (stakes, rivalry, form, a player or coach angle, injuries)", "read": {"title": "...", "url": "...", "source": "ESPN" | "The Athletic"}}],
 "around": ["4-6 quick hits, one line each, 12-25 words: the top stories in all of sports right now (not limited to the slate), most important first"]}
games: pick only the 2-4 biggest or most meaningful games on the slate, best first; never list the rest. read: the one headline from byGame for that game (use its exact url) most worth opening, or null if none fits; never invent a url. Inside the JSON strings, never use double quotation marks.`;
  if (p.kind === "news") return `You're writing the News page of a sports fan's app. Today is ${etToday()} (US Eastern).
This brief is for: ${JSON.parse(game || "{}").label || p.key}.
Facts (JSON): the headlines the app already shows for this page (ESPN and The Athletic: title, source, time, description, url)${p.key === "slate" ? ", the games on this person's slate today (teams, time, TV, why it's on the slate)" : p.key === "teams" ? ", this person's favorite teams" : ""}, and what this person reads most ("interests"): ${facts}
Do up to three web searches for the biggest storylines here right now (news from the last 2 days: injuries, trades, coaching, results, what's next). Use your own research, not just the headlines.
${RULES}
Answer with only this JSON inside <json></json> tags:
{"quick": ["5-7 quick hits, one line each, 12-25 words: the most important things to know right now, most important first${p.key === "slate" ? "; lead with what matters for tonight's games" : ""}"],
 "long": ["3-5 paragraphs, 300-450 words in all: a longer read that connects the storylines, with context and what to watch next${p.key === "slate" ? "; walk through tonight's slate in viewing order: why each game matters, who to watch, injuries" : ""}"],
 ${p.key === "slate" ? `"watch": [{"game": "AWY at HOM", "why": "one line: why to watch tonight"}],
 ` : ""}"reads": [{"title": "...", "url": "...", "source": "ESPN" | "The Athletic", "why": "a few words on why it's worth reading"}]}
${p.key === "slate" ? "watch: every game on the slate, in start order. " : ""}reads: 2-4 of the provided headlines (use their exact url) that are most worth opening${p.key === "slate" || p.key === "teams" ? ", favoring this person's interests" : ""}; never invent a url. Inside the JSON strings, never use double quotation marks.`;
  if (p.kind === "moments") return `You're writing the "Moments" page of a sports fan's app: what mattered in ${MOMENT_LGS[p.key]} on the night of ${p.date}.
ESPN facts (JSON): every finished game that night (score, ranks, records, pregame line, overtime, notes, team leaders), plus "performers" (the night's best stat lines, ranked) and, where present, "lines" (every regular's box line): ${facts}
You may do up to two web searches (for example "${MOMENT_LGS[p.key]} last night upsets" or a player's season averages) to judge what was unusual.
${RULES}
Answer with only this JSON inside <json></json> tags:
{"over": [{"name": "full name", "id": "the player's ESPN id from the facts, or empty", "team": "ABBR", "line": "that night's box line in this form: 31 PTS · 9 REB · 5 AST (football: 312 YDS · 3 TD; hockey: 2 G · 1 A · 5 SOG; baseball: 3-4 · HR · 3 RBI or 7 IP · 9 K; soccer: 2 G · 1 A)", "why": "one line, 10-20 words: why this was well above his usual level, with the comparison (season average, role, opponent)"}],
 "under": [{"name": "...", "id": "...", "team": "ABBR", "line": "same form", "why": "one line, 10-20 words: why this was well below what's expected of him"}],
 "games": [{"away": "ABBR", "home": "ABBR", "score": "AWY 98, HOM 101", "tag": "Upset" | "Thriller" | "Comeback" | "Overtime" | "Blowout" | "Statement", "why": "one or two sentences, 20-40 words: what happened and how it ended"}],
 "top": [{"name": "...", "team": "ABBR", "line": "...", "why": "a few words"}]}
over: exactly 5 players who beat their norms by the most (not just the biggest totals). under: exactly 5 established players (starters or stars, judged against their own season averages, which you may look up) who fell well short; take them from "lines" when present; never someone who left hurt unless you say so. In both lists use five different teams: one player per team. games: the 5 most dramatic games (crazy endings, upsets by rank or line, comebacks, overtime, one-score finishes), best first; fewer only if fewer were played. top: only for soccer (Premier League, Champions League: the 10 best performances from goals, assists and key moments); [] otherwise. Use only players and games in the facts. Inside the JSON strings, never use double quotation marks; use single quotes if you must quote.`;
  if (p.kind === "team") return `Write a short summary of this team for a sports fan's app. Today is ${etToday()} (US Eastern).
Team facts (JSON): ${facts}
Do two web searches for this team's news and season story (recent news from the last 4 days, and one including "The Athletic").
${RULES}
Answer with only this JSON inside <json></json> tags:
{"summary": "4-6 sentences, 80-120 words: how the team is playing (record, recent results, streaks, what's working or not), the storylines from the news (injuries, trades, coaching, a standout player), and what's next (the next one or two games, with day)",
 "bullets": ["3-5 short one-line points covering the same ground"],
 "long": ["4-6 paragraphs, 350-550 words in all, going well beyond the summary: the season so far (how they got here, best and worst stretches), the key players with their numbers, injuries and roster moves, coaching and tactics, where they stand in the standings or rankings and what's at stake, and the schedule ahead with the games that matter most"],
 "headlines": [{"title": "...", "source": "The Athletic", "url": "https://www.nytimes.com/athletic/..."}]}
Headlines: only The Athletic stories about this team from the last 2 weeks that your searches actually found, newest first, at most 4; [] if none.`;
  if (p.kind === "recap") return `Write a recap of this finished game for a sports fan's app.
Game (JSON): ${game}
ESPN facts (JSON: final score, box score leaders, team stats, key notes, and "standouts": the night's big individual games from the box score, such as 30+ points, a triple-double, a hat trick or 150 rushing yards): ${facts}
${raceText(p.race)}
Standouts lead: if "standouts" has anyone, or your search finds a record or a career high, put the biggest one in the first or second sentence with its full line (Stojakovic scored 46 on 14-of-21 shooting), make it the first bullet after the score, and list that player first in "stars". Never leave a standout out.
Best players: "best" in the facts is the app's own player ratings: "game" is the best player in the game, "teams" each team's best, best first. Whenever you call someone the best, the star or the standout of the game or of a team, or say who led the way, it must be that player, and "stars" follows that order after any standout. A plain fact, such as who scored the most points, is fine as long as it's worded as that. Don't mention the ratings.
Do one web search for "<away> <home> recap" to find how it was decided.
${RULES}
Answer with only this JSON inside <json></json> tags:
{"text": "4-6 sentences, 80-120 words, easy to read: final score and winner, the standout performance if there is one, how it was decided and the moments that decided it, what it means; the app lists the box score and top performers separately, so numbers only for the standout or anything extraordinary",
 "bullets": ["3-4 short points covering the same ground"],
 "stars": [{"name": "...", "team": "ABBR", "line": "tonight's box line"}],
 "story": {"headline": "the story of the game as a headline, 8-16 words, naming the winning team and what decided it",
  "parts": [{"tag": "one or two words: Turning point, Standout, Stat, The finish, Comeback, Collapse, Defense, Milestone, Injury or similar", "side": "home or away for a part mainly about one team, empty for both", "title": "a headline, 4-8 words", "text": "2-4 sentences, 40-75 words: how it happened, with the players and moments that made it"}],
  "means": "one or two sentences, 20-40 words: what the result means for both teams (standings, streaks, what comes next)"},
 "headlines": [{"title": "...", "source": "The Athletic", "url": "..."}]}
Story: this is the long read on the matchup page, shown under graphics the app draws from ESPN (the score, the line score, team stats side by side, top performers), so tell how the game was won rather than repeating the final score. parts: 4 (how it turned, the standout, what went wrong for the loser, the finish or the stat that decided it), at least one about each team; when the facts and your search only support fewer, give fewer, or [] when there is nothing beyond the box score: never pad. Stats come second: the app shows the numbers in its own graphics, so the words are about stories, people, stakes, moments and things to watch for, easy to read; use a number only when it is extraordinary and is the story itself (a record, a career high, a streak, a 40-point night), at most one or two in a part.
Stars: 2-4 players. Headlines: only The Athletic stories about this game your search found; [] if none.`;
  return `Write a preview of this upcoming game for a sports fan's app. Today is ${etToday()} (US Eastern).
Game (JSON: teams, records, standings or conferences, ranks, TV, start time in UTC, notes): ${game}
ESPN facts (JSON: injuries, season leaders, last5 (each team's results this season, newestFirst, each with its date; the first one is its most recent game), season series, venue): ${facts}
${raceText(p.race)}
Players listed in "injuries" as Out, Injured Reserve or suspended are not playing: never write about one as part of tonight's game (no "leans on", "led by" or "watch"); mention one only as missing, even if he leads the team this season. The games and minutes beside a name show how much he plays: name an injured player only when his absence changes this game (a star, a starter, a real part of the rotation, or a star who has missed the whole season), never to fill out a list, and never a player who has barely played this season, even if a search result mentions him. The app shows the full injury report separately, so never say a team has no injuries or is healthy.
${SOCCER.test(lgOf(game)) ? `This is soccer. Records are won-drawn-lost: "2-5-9" is 2 wins, 5 draws and 9 defeats, and in writing say it in words. "meetings" lists the last meetings with dates, scores and competitions, going back past this season: say which season one was in.
ESPN has no injury list for soccer. When "injuries" is empty it means unknown, not healthy: take team news only from your searches.
Do two web searches: "<home> <away> team news" and "<home> <away> preview". Name a manager only when a result from this season names him.
"lineups" (when it is there) is the official team sheet for this match: build the preview on who really starts, and treat a listed player who is neither starting nor on the bench as out. When it is missing, say nothing about who starts.
Do no arithmetic: the only points gaps and what-if results you may give are the ones written in the race ("ifWin", "ifDraw", "safety", "gaps"). Never count or sum up the meetings or recent results ("goals from both sides in all but one", "high-scoring"): give one of them with its score, or none; the app lists them all.
Every claim about how a team plays or a habit it has (sits deep, presses, comes from behind, drops leads, struggles at home) must come from a search result or be shown by the results in the facts; otherwise leave it out. Never write lines that fit any match: "the first goal decides it", "the crowd will grow anxious", "every match matters", "need to be clinical", "find space on the counter". What decides it names a specific player, absence or match-up and why.` : `Do two web searches: "<away short> <home short> preview" and "<away short> <home short> The Athletic".`} Use results from the last 3 days about this game or these teams.
If the game has "post": true, it is a playoff or postseason game (its round is in "note"): frame it that way (the round, the series or aggregate score, win or go home only if it truly is), and never write about regular-season standings, playoff races or seeding as still at stake.
Look for what makes the game matter: standings stakes, rivalries, recent meetings, a player facing his old team, streaks, injuries, coaching angles.
${RULES}
Answer with only this JSON inside <json></json> tags:
{"summary": "one paragraph, 4-6 sentences, 70-110 words, easy to read, about the storylines and what to watch for, with numbers only when extraordinary: lead with why this game matters (name exactly what is at stake; when both teams are out of the race, say so and lead with the best real story instead), then the two or three stories around it (what is at stake in the table or the race, a manager or coach under pressure, a player back from injury or facing an old team, a rivalry, a style clash, a trend in how a team plays), close with what decides it. The app shows each team's recent results separately, so do not walk through recent games one by one: at most one past result in the whole paragraph, and only when it is the story itself (a heavy defeat that put a coach under pressure); describe form in a few words (winless in five, three straight clean sheets) instead of listing scores and dates",
 "bullets": ["3-5 short one-line points, about 8-16 words each, covering the same storylines; no list of recent scores"],
 "deep": {"question": "the one question this game answers, as a headline, 8-16 words, ending with a question mark; name the team each part is about (United's defense, not a defense or they), so it can only be read one way",
  "parts": [{"tag": "one or two words naming the kind of story: Stakes, Pressure, Rivalry, Old club, Injury, Return, Tactics, Coaching, Milestone, Form, Debut, Watch for or similar", "side": "home or away for a story mainly about one team, empty for both", "title": "the storyline as a headline, 4-8 words", "text": "3-4 sentences, 50-85 words: the story itself in plain words, with the people involved and what to watch for"}],
  "decides": "one or two sentences, 20-40 words: what decides it"},
 "watch": [{"name": "...", "team": "ABBR", "line": "short season stat line", "note": "optional few words; a team lead names the exact stat (\"leads Denver in rebounds and assists\"), never \"both categories\""}],
 "series": "one short line on the season series, or empty",
 "headlines": [{"title": "...", "source": "The Athletic", "url": "..."}]}
Deep: this is the long read on the matchup page, shown beside graphics the app draws from ESPN (each team's recent results, form, season leaders, past meetings), so it must not walk through recent results either: tell the stories. parts: 4, each a different storyline and together a full preview of the game (what is at stake, each team's situation, the people and the tactics that decide it), with at least one about each team; when the facts and searches only support fewer real storylines (a small game with little written about it), give fewer, or [] with an empty question when there is nothing beyond the basic facts: never pad with filler, the app then shows its data-only version. Stats come second: the app shows the numbers in its own graphics, so the words are about stories, people, stakes, moments and things to watch for, easy to read; use a number only when it is extraordinary and is the story itself (a record, a career high, a streak, a 40-point night), at most one or two in a part. One part may be a Watch for: the thing to keep an eye on during the game. Watch: 2-4 players, never one who is out. Each "line" is real numbers from the ESPN facts or your searches, the ones that fit why the player is worth watching (3-point percentage for a shooter, rebounds for a big man), never a role or position such as "Boston guard"; if you can't find numbers for a player, pick another. Headlines: only The Athletic stories about this game or these two teams your searches found, newest first, at most 4; [] if none.`;
}

// 3.187.0 (DJ: "more creative... graphics, colors and other layouts"): the matchup page's long preview, in parts the app lays out
function deepOf(d) {
  if (!d || typeof d !== "object") return null;
  const S = (x, n) => String(x || "").slice(0, n), parts = (Array.isArray(d.parts) ? d.parts : []).filter((x) => x && x.title && x.text).slice(0, 5)
    .map((x) => ({ tag: S(x.tag, 24), side: x.side === "home" || x.side === "away" ? x.side : "", title: S(x.title, 90), text: S(x.text, 700) }));
  if (!parts.length) return null;
  return { question: S(d.question, 160), parts, decides: S(d.decides, 400) };
}

// web search answers can carry <cite index='…'>…</cite> markers: keep the words, drop the tags, everywhere in the answer
// 3.113.2 (DJ: accuracy review): a last check on every write-up before it's saved, for the slips the instructions alone didn't stop.
// First person ("My hunch is that…", "the last table I found") is reworded or the sentence dropped; player lines with no
// number in them ("Boston guard", "Bicycle kick that helped decide the game") are left out of Watch and Stars.
const FIRST = /(^|[^\w'])(I|I'm|I've|I'd|I'll|[Mm]e|[Mm]y|[Ww]e|[Ww]e're|[Ww]e've|[Oo]ur|[Oo]urs|us)(?![\w'])/;
function noFirst(t) {
  t = t.replace(/^(My|Our) (hunch|guess|pick|read|take|call|bet|sense) (is|says) (that )?/i, "").replace(/^I (think|expect|suspect|believe|bet|reckon|would guess|'d guess) (that )?/i, "");
  t = t.replace(/^\s*\S/, (c) => c.toUpperCase());
  if (!FIRST.test(t)) return t;
  const parts = t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [t], keep = parts.filter((x) => !FIRST.test(x));
  return keep.length ? keep.join("").trim() : t;
}
function tidy(v, key) {
  if (typeof v === "string") return /^(url|id|title|source|name|team|player|lg|key|tag|tone|reason|value)$/.test(key || "") ? v : noFirst(v);
  if (Array.isArray(v)) return v.map((x) => tidy(x, key)).filter((x) => !((key === "watch" || key === "stars") && x && typeof x === "object" && "line" in x && !/\d/.test(String(x.line || ""))));
  if (v && typeof v === "object") { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = tidy(x, k); return o; }
  return v;
}
function stripCites(v) {
  if (typeof v === "string") return v.replace(/<\/?cite\b[^>]*>/gi, "").replace(/\s{2,}/g, " ").trim();
  if (Array.isArray(v)) return v.map(stripCites);
  if (v && typeof v === "object") { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = stripCites(x); return o; }
  return v;
}
// escape raw line breaks and tabs that Claude sometimes leaves inside JSON strings (paragraph breaks in long text)
function fixJson(t) {
  let out = "", inStr = false, esc = false;
  for (const ch of t) {
    if (inStr) {
      if (esc) { out += ch; esc = false; continue; }
      if (ch === "\\") { out += ch; esc = true; continue; }
      if (ch === '"') { inStr = false; out += ch; continue; }
      if (ch === "\n") { out += "\\n"; continue; }
      if (ch === "\r") continue;
      if (ch === "\t") { out += " "; continue; }
      if (ch < " ") continue;
      out += ch;
    } else { if (ch === '"') inStr = true; out += ch; }
  }
  return out;
}
// 3.220.3 (DJ, Dec 9: "Please find why the write ups broke"): every stage of a News wire pass is noted in newsdeep/wire-log
// (trail, newest first), outside the page itself, so a pass that stops without an error still shows where it stopped
async function wireTrail(env, stage, extra) {
  try { const lg = (await getDoc(env, "newsdeep/wire-log")) || {}; await putDoc(env, "newsdeep/wire-log", Object.assign({}, lg, { trail: [Object.assign({ at: new Date().toISOString(), stage }, extra || {})].concat(lg.trail || []).slice(0, 60) })); } catch (e) { console.log("wire trail", String(e)); }
}
// one Messages API call, streamed, put back together as the plain answer would have been ({ ok, status, body: { content, stop_reason, usage } })
const LEARN_MIN = 720;  // a story's Learn more can be written again after 12 hours (208-story-learn.js SL_WAIT has the same)
// a story's key: two FNV-1a hashes of its link (or headline), 16 hex letters (208-story-learn.js slKey is the same)
function learnKey(s) { let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995; s = String(s); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 16777619) ^ (b >>> 13); } return ((a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0")); }
// The News page had no effort set, so it thought at full length and that thinking used up the answer's room: 20 passes were lost
// from Dec 19 to 26 ("ran too long", 32,000 tokens for a page of about 5,000). Medium, with the search it always used.
const WIRE_LEAN = { effort: "medium", search1: true };
async function claudeStream(env, payload) {
  const ac = new AbortController(), all = setTimeout(() => ac.abort("8 minutes"), 8 * 60000); let idle = setTimeout(() => ac.abort("3 minutes without a word"), 3 * 60000);
  const poke = () => { clearTimeout(idle); idle = setTimeout(() => ac.abort("3 minutes without a word"), 3 * 60000); };
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal: ac.signal,
      headers: Object.assign({ Authorization: "Bearer " + apiKey(env).trim(), "anthropic-version": "2023-06-01", "content-type": "application/json" }, env.ANTHROPIC_WORKSPACE_ID ? { "anthropic-workspace-id": env.ANTHROPIC_WORKSPACE_ID } : {}),
      body: JSON.stringify(Object.assign({}, payload, { stream: true })) });
    if (!r.ok) { const b = await r.json().catch(() => ({})); return { ok: false, status: r.status, body: b }; }
    const msg = { content: [], stop_reason: "", usage: {} }, parts = {}, rd = r.body.getReader(), dec = new TextDecoder(); let buf = "";
    const onEvent = (ev) => {
      if (ev.type === "message_start") Object.assign(msg.usage, (ev.message || {}).usage || {});
      else if (ev.type === "content_block_start") { const b = Object.assign({}, ev.content_block); if (b.type === "text") b.text = b.text || ""; if (b.type === "server_tool_use" || b.type === "tool_use") parts[ev.index] = ""; msg.content[ev.index] = b; }
      else if (ev.type === "content_block_delta") { const b = msg.content[ev.index], d = ev.delta || {}; if (!b) return;
        if (d.type === "text_delta") b.text += d.text; else if (d.type === "input_json_delta") parts[ev.index] += d.partial_json || ""; else if (d.type === "citations_delta") (b.citations = b.citations || []).push(d.citation); }
      else if (ev.type === "content_block_stop") { const b = msg.content[ev.index]; if (b && parts[ev.index] !== undefined) { try { b.input = parts[ev.index] ? JSON.parse(parts[ev.index]) : {}; } catch (e) { b.input = {}; } } }
      else if (ev.type === "message_delta") { if ((ev.delta || {}).stop_reason) msg.stop_reason = ev.delta.stop_reason; Object.assign(msg.usage, ev.usage || {}); }
      else if (ev.type === "error") throw new Error("Claude API stream: " + (((ev.error || {}).message) || "error").slice(0, 160));
    };
    for (;;) {
      const { done, value } = await rd.read(); if (done) break; poke(); buf += dec.decode(value, { stream: true });
      let k; while ((k = buf.indexOf("\n\n")) >= 0) { const chunk = buf.slice(0, k); buf = buf.slice(k + 2); const line = chunk.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join(""); if (line) { let ev; try { ev = JSON.parse(line); } catch (e) { continue; } onEvent(ev); } }
    }
    msg.content = msg.content.filter(Boolean);
    return { ok: true, status: r.status, body: msg };
  } catch (e) {
    throw new Error("Claude API: " + (ac.signal.aborted ? "no answer, cut off after " + (ac.signal.reason || "too long") : String(e && e.message || e).slice(0, 160)));
  } finally { clearTimeout(all); clearTimeout(idle); }
}
async function askClaude(env, text, big, searches, lean, trail) {
  if (lean && lean.model) { try { const r = await askClaude(env, text, big, searches, { effort: lean.effort, model: lean.model, only: true }); r.model = "haiku55"; return r; } catch (e) { console.log("lean model failed, Sonnet instead", String(e).slice(0, 160)); lean = { effort: lean.effort }; } }
  const msgs = [{ role: "user", content: text }], usage = { input_tokens: 0, output_tokens: 0, server_tool_use: { web_search_requests: 0 } };
  let out = ""; const urls = [];   // urls: every page the searches returned (lineup-why.js checks a source against them)
  for (let turn = 0; turn < 4; turn++) {
    const t0 = Date.now(); if (trail) await wireTrail(env, "claude: turn " + (turn + 1) + " sent");
    // 3.221.2 (DJ, Dec 9: "Please find why the write ups broke"): the answer comes back as a stream. A plain request held the
    // connection silent for the whole long write-up (six searches, up to 32,000 words), and from Dec 8 evening those requests
    // never came back: the pass hung with no error until the step was dropped. A stream keeps the line busy, and a request
    // with nothing new for 3 minutes, or past 8 minutes in all, is cut off as an error, so the pass fails cleanly and retries.
    const r = await claudeStream(env, Object.assign({ model: (lean && lean.model) || MODEL, max_tokens: big === true ? 10000 : big || 4000, tools: [{ type: lean && !lean.model && !lean.search1 ? "web_search_20260209" : "web_search_20250305", name: "web_search", max_uses: searches || 2 }], messages: msgs }, lean && lean.effort ? { output_config: { effort: lean.effort } } : {}));
    const body = r.body;
    if (trail) await wireTrail(env, "claude: turn " + (turn + 1) + " answered", { status: r.status, stop: body.stop_reason || "", secs: Math.round((Date.now() - t0) / 1000), err: ((body.error || {}).message || "").slice(0, 160) });
    // 3.270.6 (DJ, Dec 19 bug check): a 400 used to go again "the old way" (from 3.85.0, when effort and the newer search were new),
    // which dropped the low-effort setting and ran at full effort, the most expensive way. Sonnet 5.5 takes both settings, so a 400
    // now means a real mistake in the request: it fails below with the API's reason instead of paying for a second, pricier try.
    if (!r.ok) throw new Error("Claude API " + r.status + ": " + ((body.error || {}).message || "").slice(0, 160));
    const u = body.usage || {}; usage.input_tokens += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); usage.output_tokens += u.output_tokens || 0;
    usage.server_tool_use.web_search_requests += ((u.server_tool_use || {}).web_search_requests) || 0;
    (body.content || []).forEach((b) => { if (b.type === "web_search_tool_result" && Array.isArray(b.content)) b.content.forEach((x) => { if (x && x.url) urls.push(String(x.url)); }); });
    out += (body.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    // a long search turn can pause; hand the partial answer back so Claude finishes it
    if (body.stop_reason === "pause_turn") { msgs.push({ role: "assistant", content: body.content }); continue; }
    // 3.270.6 (DJ, Dec 19 bug check): Claude can decline a request (stop_reason "refusal", no text). That used to surface as "No
    // summary in Claude's answer", so the step tried again and paid twice, and neither try was logged. Asking again gets the same
    // answer: hand it back like an answer that ran too long, so its cost is logged and nothing is retried.
    if (body.stop_reason === "refusal") return { ans: null, tooLong: true, refused: true, usage, why: "Claude declined to write this" + (((body.stop_details || {}).category) ? " (" + body.stop_details.category + ")" : "") };
    // an answer cut off at the limit would be cut off again: hand that back instead of throwing, so the step isn't retried (and paid for) a second time
    if (body.stop_reason === "max_tokens") return { ans: null, tooLong: true, usage, why: "turn " + (turn + 1) + ", " + (u.output_tokens || 0) + " out of " + (big === true ? 10000 : big || 4000) + ", " + usage.input_tokens + " in, " + usage.server_tool_use.web_search_requests + " searches" };
    break;
  }
  const all = [...out.matchAll(/<json>([\s\S]*?)<\/json>/g)], m = all.length ? all[all.length - 1] : /(\{[\s\S]*\})/.exec(out);
  if (!m) throw new Error("No summary in Claude's answer: " + out.slice(-140));
  let raw = m[1].trim().replace(/^```(json)?/, "").replace(/```$/, "");
  try { return { ans: JSON.parse(raw), usage, urls }; }
  catch (e) {  // the usual slips: line breaks or tabs inside strings, curly quotes, stray trailing commas
    raw = fixJson(raw).replace(/,\s*([\]}])/g, "$1");
    try { return { ans: JSON.parse(raw), usage, urls }; }
    catch (e2) { return { ans: JSON.parse(raw.replace(/[\u201c\u201d]/g, '\\"')), usage, urls }; }
  }
}

// Links in write-ups everyone sees (code review, Nov 27, 2026; DJ picked "Only lock down the links"): a write-up is built
// from facts the tapping phone sends, so a link in it could be anything. Only ESPN and The Athletic get saved; a link
// to anywhere else is dropped (a "read" without a good link is left out, a headline keeps its words and loses its link).
const okLink = (u) => {
  let x; try { x = new URL(String(u || "")); } catch { return false; }
  if (x.protocol !== "https:" || x.username || x.password || x.port) return false;
  const h = x.hostname.toLowerCase();
  return /(^|\.)espn\.com$/.test(h) || /(^|\.)theathletic\.com$/.test(h) || (/^(www\.)?nytimes\.com$/.test(h) && x.pathname.startsWith("/athletic"));
};
const athletic = (list) => (Array.isArray(list) ? list : []).filter((h) => h && h.title && okLink(h.url) && /^https:\/\/(www\.)?(nytimes\.com\/athletic|theathletic\.com)/.test(h.url || "")).slice(0, 4).map((h) => ({ title: String(h.title).slice(0, 200), source: "The Athletic", url: h.url }));
const strs = (a, n) => (Array.isArray(a) ? a : []).map((x) => String(x || "").trim()).filter(Boolean).slice(0, n);

export class SummaryWorkflow extends WorkflowEntrypoint {
  async run(event, step) {
    await keyGuard(this.env);
    let p = event.payload;
    if (p.kind === "wirecheck") {   // the News page's scheduled check (worker/newswire.js); most runs end right here
      let st;
      try { st = await step.do("news wire: anything new?", { retries: { limit: 0, delay: "20 seconds" }, timeout: "2 minutes" }, async () => newsWireStart(this.env)); }
      catch (e) { await step.do("news wire: note the failure", async () => { await putDoc(this.env, "newsdeep/wire-log", { at: new Date().toISOString(), error: String(e && e.message || e).slice(0, 300) }); return true; }); return; }
      if (!st || !st.p) return;
      // 3.221.4 (DJ, Dec 9: "Please find why the write ups broke"): the write-up runs as its own new pass. On Slate's free
      // Cloudflare plan one run may make only 50 outside requests, and the check above already makes about 35 (ESPN, The
      // Athletic, Supabase). From Dec 8 evening the check plus the write-up went past 50: Claude's answer came back, but
      // saving it, and even noting the failure, was refused, so every pass stayed "writing" with no error. A new pass starts
      // with a fresh 50.
      await step.do("news wire: hand off the write-up", async () => { await this.env.SUMMARY.create({ params: st.p }); return true; });
      return;
    }
    if (p.kind === "recapcheck") {   // is the day over? The write-up then runs on its own, with a fresh 50 outside requests
      const q = await step.do("day recap: is the day over?", { retries: { limit: 0, delay: "20 seconds" }, timeout: "2 minutes" }, async () => dayRecapStart(this.env));
      if (q) await step.do("day recap: hand off", async () => { await this.env.SUMMARY.create({ params: q }); return true; });
      return;
    }
    if (p.kind === "dayrecap") return writeDayRecap(this.env, step, p);
    if (p.kind === "bestplays" || p.kind === "playsmissed") return (p.kind === "bestplays" ? pickPlays : findMissed)(this.env, step, { getDoc, putDoc, claudeStream, logUsage, model: MODEL,
      over: async () => (Number(((((await getDoc(this.env, "stats/usage")) || {}).days || {})[ctDay()] || {}).usd) || 0) >= (Number(this.env.CLAUDE_DAY_USD) || 15) });
    if (p.kind === "qbcheck") {   // college games whose starting quarterbacks are due a look; one new run for each
      const due = await step.do("qb: which games?", { retries: { limit: 0, delay: "20 seconds" }, timeout: "2 minutes" }, async () => qbStart(this.env));
      for (const g of due || []) await step.do("qb: start " + g.ev, async () => { await this.env.SUMMARY.create({ params: { kind: "qbgame", g } }); return true; });
      return;
    }
    if (p.kind === "qbgame") return qbGame(this.env, step, p.g, { getDoc, putDoc, patchDoc, askClaude, logUsage });
    const t = target(p);
    if (p.user === "wire") await step.do("news wire: trail start", async () => { await wireTrail(this.env, "pass started", { pass: p.at, id: event.instanceId || "", facts: JSON.stringify(p.facts || "").length, prompt: prompt(p).length }); return true; });
    // 3.299.1: who is still in the race, clinched or out (stakes.js), for the instructions and the fact check
    if (p.kind === "preview" || p.kind === "recap") { const race = await step.do("the race", { retries: { limit: 0, delay: "1 second" }, timeout: "30 seconds" }, async () => raceOf(p.game, lgOf(p.game) === "nfl" ? await getDoc(this.env, "live/nfl-clinch").catch(() => null) : null)).catch(() => null); p = Object.assign({}, p, { race }); }
    // 3.300.1: which of the injured actually play (injuries.js)
    if (p.kind === "preview") { const inj = await step.do("who is out", { retries: { limit: 0, delay: "1 second" }, timeout: "30 seconds" }, async () => injuryFacts(p.facts, p.game)).catch(() => null); if (inj) p = Object.assign({}, p, inj);
      if (lgOf(p.game) === "epl") { const fx = await step.do("Premier League team news", { retries: { limit: 0, delay: "1 second" }, timeout: "30 seconds" }, async () => withOut(p.facts, p.game, await getDoc(this.env, "live/epl-out"))).catch(() => null); if (fx) p = Object.assign({}, p, { facts: fx }); } }
    try {
      const res = await step.do("ask Claude", { retries: { limit: 1, delay: "10 seconds" }, timeout: "9 minutes" }, async () => askClaude(this.env, prompt(p), p.kind === "moments" ? true : p.kind === "news" && p.key === "page" ? 32000 : p.kind === "deep" ? (p.key[0] === "w" ? 40000 : 6000) : false, p.kind === "deep" && p.key[0] === "l" ? 3 : p.kind === "deep" && p.key[0] === "w" ? WIRE_AUTO.SEARCHES : SEARCHES[p.kind], p.kind === "deep" && p.key[0] === "w" ? WIRE_LEAN : LEAN[p.kind], p.user === "wire"));
      // 3.113.3 (DJ: "I do want the server check"): sentences that contradict ESPN's records and dated results are left out (factcheck.js)
      if (res.refused) { await step.do("log cost", async () => { try { await logUsage(this.env, p.user || "dj", res.usage || {}, res.model || null, true); } catch (e) {} return true; }); console.log("declined", p.kind, p.key, res.why); throw new Error(res.why); }
      const fcKind = p.kind === "recap" ? "recap" : p.kind === "preview" || !p.kind || p.kind === "deep" && p.key[0] === "g" || p.kind === "news" && p.key === "page" || p.kind === "team" ? "preview" : "";
      const chk = fcKind ? factCheck(fcKind, tidy(stripCites(res.ans || res)), p.kind === "team" ? teamFacts(p.facts, p.key) : p.facts, p.kind === "team" ? "{}" : p.game, p.race, p.minor) : { ans: tidy(stripCites(res.ans || res)), dropped: [] }, ans = chk.ans, fc = chk.dropped.slice(0, 20);
      if (fc.length) console.log("fact check left out", fc.length, JSON.stringify(fc).slice(0, 1500));
      await step.do("log cost", async () => { try { await logUsage(this.env, p.user || "dj", res.usage || {}, res.model || null, !!res.tooLong); } catch (e) {} return true; });
      if (p.user === "wire") await step.do("news wire: trail answered", async () => { await wireTrail(this.env, "answer in hand", { tooLong: !!res.tooLong, why: res.why || "" }); return true; });
      if (res.tooLong) { console.log("ran too long", p.kind, p.key, res.why || ""); throw new Error("Claude's answer ran too long" + (res.why ? " (" + res.why + ")" : "")); }
      const now = new Date().toISOString();
      await step.do("save", { retries: { limit: 2, delay: "5 seconds" } }, async () => {
        // H cuts hard (ids, keys, urls). S is for words people read: text over the limit is cut back to a whole word
        // and ends in an ellipsis, never mid-word ("3 T", "65+ yar").
        const H = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
        const S = (v, n) => { const t = String(v == null ? "" : v).trim(); if (t.length <= n) return t; const c = t.slice(0, n - 1), i = c.lastIndexOf(" "); return (i > n * 0.4 ? c.slice(0, i) : c).replace(/[\s,;:.\-]+$/, "") + "\u2026"; };
        const rd = (r) => r && r.title && okLink(r.url) ? { title: S(r.title, 200), url: H(r.url, 600), source: S(r.source, 40) } : null;
        const hits = (a, n, len) => (Array.isArray(a) ? a : []).filter((h) => h && h.text).slice(0, n).map((h) => ({ tag: S(h.tag, 48), team: H(h.team, 60), text: S(h.text, len || 260) }));
        const num = (x) => x && x.value && x.text ? { value: S(x.value, 28), text: S(x.text, 300), team: H(x.team, 60) } : null;
        if (p.kind === "news" && p.key === "page") {
          let f = {}; try { f = JSON.parse(p.facts || "{}"); } catch (e) {}
          const top = (Array.isArray(ans.top) ? ans.top : []).filter((x) => x && x.title).slice(0, 10).map((x) => ({ title: S(x.title, 140), why: S(x.why, 360), tag: S(x.tag, 32), team: H(x.team, 60), lg: H(x.lg, 12), reason: ["breaking", "mine", "trending", "league"].indexOf(x.reason) !== -1 ? x.reason : "", new: x.new !== false }));
          const games = (Array.isArray(ans.games) ? ans.games : []).filter((g) => g && g.id && g.story).slice(0, 40).map((g) => ({ id: H(g.id, 60), story: S(g.story, 600), hits: hits(g.hits, 5), read: rd(g.read) }));
          const teams = (Array.isArray(ans.teams) ? ans.teams : []).filter((x) => x && x.name).slice(0, 100).map((x) => ({ name: H(x.name, 60), lg: H(x.lg, 12), chip: S(x.chip, 24), tone: ["up", "down", "alert"].includes(x.tone) ? x.tone : "", line: S(x.line, 240), hits: hits(x.hits, 3) }));
          const leagues = (Array.isArray(ans.leagues) ? ans.leagues : []).filter((x) => x && x.key && x.story).slice(0, 16).map((x) => ({ key: H(x.key, 12), story: S(x.story, 700), hits: hits(x.hits, 6, 520), read: rd(x.read) }));
          if (!top.length && !games.length && !teams.length && !leagues.length) throw new Error("Claude's page came back empty");
          await putDoc(this.env, t.path, { date: p.date, cover: f.cover || {}, top, games, teams, leagues, fc, took: Math.max(0, Math.round((Date.parse(now) - Date.parse(p.at)) / 1000)) || 0, at: now, by: p.user || "dj", writing: null });
        } else if (p.kind === "deep" && p.key[0] === "w") {
          // the News wire (3.136.0): each item takes its link, league and time from the headline Claude based it on; items from
          // earlier writes today stay underneath, so the wire grows through the day
          let f = {}; try { f = JSON.parse(p.facts || "{}"); } catch (e) {}
          const hl = {}; (Array.isArray(f.headlines) ? f.headlines : []).forEach((h) => { if (h && h.n != null) hl[String(h.n)] = h; });
          const KINDS = ["breaking", "news", "number", "fun"];
          const item = (x) => { const h = hl[String(x.n)] || {}; return { kind: KINDS.includes(x.kind) ? x.kind : "news", tag: S(x.tag, 28), lg: H(x.lg || h.lg, 12), team: H(x.team, 60), title: S(x.title, 120), text: S(x.text, 340), value: S(x.value, 12), url: okLink(h.url) ? H(h.url, 600) : "", src: H(h.source, 40), at: Number(h.ts) > 0 ? new Date(Number(h.ts)).toISOString() : now, w: now }; };
          const items = (Array.isArray(ans.items) ? ans.items : []).filter((x) => x && x.title && (x.text || x.value)).slice(0, 18).map(item);
          const deep = (x) => Object.assign(item(Object.assign({}, x, { kind: "news", value: "" })), { text: S(x.text, 620), why: S(x.why, 240), next: S(x.next, 220) });   // 3.143.0: a breakdown, not a headline
          const lead = ans.lead && ans.lead.title ? deep(ans.lead) : null;
          const stories = (Array.isArray(ans.stories) ? ans.stories : []).filter((x) => x && x.title && x.text).slice(0, 6).map(deep);
          if (!lead && !items.length) throw new Error("Claude's wire came back empty");
          const have = {}; items.concat(stories, lead ? [lead] : []).forEach((x) => { have[x.title.toLowerCase()] = 1; if (x.url) have[x.url] = 1; });
          const prev = await getDoc(this.env, t.path).catch(() => null);
          const old = ((prev && Array.isArray(prev.items)) ? prev.items : []).filter((x) => x && x.title && !have[String(x.title).toLowerCase()] && !(x.url && have[x.url]));
          const all = items.concat(old).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 40);
          // 3.139.0: Claude's previews and recaps, each tied to a real game from the facts by its number, so the teams, colors,
          // start time and final score shown beside the words are ESPN's and never Claude's
          const gm = {}; (Array.isArray(f.games) ? f.games : []).forEach((g) => { if (g && g.g != null) gm[String(g.g)] = g; });
          const gbase = (g) => ({ ev: H(g.ev, 20), id: H(g.id, 60), lg: H(g.lg, 12), away: H(g.away, 60), home: H(g.home, 60), aa: H(g.aa, 8), ha: H(g.ha, 8), ac: H(g.ac, 7), hc: H(g.hc, 7), ar: H(g.ar, 12), hr: H(g.hr, 12), ak: Number(g.ak) || 0, hk: Number(g.hk) || 0, start: H(g.start, 30), tv: (Array.isArray(g.tv) ? g.tv : []).slice(0, 2).map((x) => H(x, 24)), note: H(g.note, 90) });
          const previews = (Array.isArray(ans.previews) ? ans.previews : []).filter((x) => x && x.title && x.text && gm[String(x.g)] && gm[String(x.g)].status === "not started").slice(0, 6)
            .map((x) => Object.assign(gbase(gm[String(x.g)]), { title: S(x.title, 110), text: S(x.text, 460), watch: S(x.watch, 170), w: now }));
          const recNew = (Array.isArray(ans.recaps) ? ans.recaps : []).filter((x) => x && x.title && x.text && gm[String(x.g)] && gm[String(x.g)].status === "final").slice(0, 8)
            .map((x) => { const g = gm[String(x.g)]; const st = S(x.star, 90), hd = (Array.isArray(g.heads) ? g.heads : []).find((y) => y && y[0] && st.includes(String(y[0]).split(" ").pop())); return Object.assign(gbase(g), { as: H(g.as, 4), hs: H(g.hs, 4), title: S(x.title, 110), text: S(x.text, 460), star: st, head: hd && /^[a-z0-9\/._-]+$/i.test(hd[1]) ? "https://a.espncdn.com/i/headshots/" + hd[1] : "", w: now }); });
          const got = {}; recNew.forEach((x) => { got[x.ev] = 1; });
          const recaps = recNew.concat(((prev && Array.isArray(prev.recaps)) ? prev.recaps : []).filter((x) => x && x.ev && !got[x.ev])).slice(0, 14);
          // 3.208.0 (DJ: "how we could include more variety in the day's games for the pick 'em games", then chose "Have Claude pick the five"):
          // Claude's games for Make Picks, by ESPN game. The first names of the day stay first, so the list doesn't reshuffle on a later
          // write-up; later names are spares for when an earlier one can't be used (worker/play.js daySlate).
          const pkOld = ((prev && Array.isArray(prev.picks)) ? prev.picks : []).filter((x) => x && x.ev), pkHave = {}; pkOld.forEach((x) => { pkHave[x.ev] = 1; });
          const picks = pkOld.concat((Array.isArray(ans.picks) ? ans.picks : []).map((y) => gm[String(y && typeof y === "object" ? y.g : y)]).filter((g) => g && g.status === "not started" && !pkHave[g.ev] && (pkHave[g.ev] = 1)).slice(0, 5).map(gbase)).slice(0, 12);
          // 3.217.0 (DJ: "on the make picks tab, I want a quick read on the matchup and a quick preview for each team, shown before the
          // available picks"): the notes on each game still to start, kept by ESPN game; a later write-up replaces a game's notes,
          // games it didn't write keep theirs. A note that names a clock time, talks betting or speaks in the first person is dropped.
          const PNX = (v, n) => { const t = S(v, n); return !t || t.length < 20 || /\b\d{1,2}(:\d\d)?\s*(a\.?m\.?|p\.?m\.?|ET|CT|PT)\b/i.test(t) || /\b(I|me|my|we|our|us)\b/.test(t) || /\b(the facts|in the facts|my search|searches|on paper)\b/i.test(t) || /\b(spread|odds|moneyline|over\/under|sportsbook|favou?red|favorites? by|underdogs?|point total|betting|bettors?)\b/i.test(t) ? "" : t; };
          const nowMs = Date.parse(now) || Date.now(), pnotes = {}; Object.keys((prev && prev.pnotes) || {}).forEach((ev) => { const x = prev.pnotes[ev]; if (x && x.w && nowMs - Date.parse(x.w) < 36 * 3600000) pnotes[ev] = x; });
          (Array.isArray(ans.pnotes) ? ans.pnotes : []).forEach((x) => { const g = x && gm[String(x.g)]; if (!g || g.status !== "not started") return; const n = { read: PNX(x.read, 320), a: PNX(x.away, 240), h: PNX(x.home, 240), w: now }; if (n.read || n.a || n.h) pnotes[H(g.ev, 20)] = n; });
          const leagues = (Array.isArray(ans.leagues) ? ans.leagues : []).filter((x) => x && x.key && (x.text || x.line)).slice(0, 7).map((x) => ({ key: H(x.key, 12), title: S(x.title, 80), text: S(x.text || x.line, 420) }));
          // 3.163.0 (DJ: "The format doesn't always need to be the same. It should redo it each time it rewrites"): the page Claude
          // designed for this write-up: the day's theme, its own special sections, section names and their order. Games in a
          // special are tied to ESPN's game by number, like previews and recaps.
          const EMJ = (v) => { const t = String(v || "").trim(); return t && t.length <= 8 && !/[A-Za-z0-9<>&"'\s]/.test(t) ? t : ""; };   // 3.166.0: one emoji, nothing else
          const pg = ans.page && typeof ans.page === "object" ? ans.page : {}, SEC = ["lead", "stories", "next", "recaps", "nums", "leagues", "s1", "s2"], STY = ["games", "list", "qa", "numbers"];
          const specials = (Array.isArray(pg.specials) ? pg.specials : []).filter((x) => x && x.title && Array.isArray(x.items)).slice(0, 2).map((x, si) => {
            // the style word as Claude gave it, or, when it is missing or unclear, what the items themselves are
            const sw = String(x.style || "").toLowerCase(), named = STY.filter((k) => sw.includes(k)), live = x.items.filter((y) => y && y.title);
            const style = named.length === 1 ? named[0] : live.length && live.every((y) => gm[String(y.g)]) ? "games" : live.filter((y) => y.value).length >= live.length / 2 && live.length ? "numbers" : live.length && live.every((y) => /\?\s*$/.test(String(y.title))) ? "qa" : "list";
            const its = x.items.filter((y) => y && y.title && (y.text || y.value) && (style !== "games" || gm[String(y.g)])).slice(0, 6).map((y) => {
              const g = style === "games" ? gm[String(y.g)] : null, o = { label: S(y.label, 28), title: S(y.title, 130), text: S(y.text, 460), value: style === "numbers" ? S(y.value, 12) : "" };
              return g ? Object.assign(gbase(g), g.status === "final" ? { as: H(g.as, 4), hs: H(g.hs, 4) } : {}, o) : o;
            });
            return { id: "s" + (si + 1), emoji: EMJ(x.emoji), title: S(x.title, 48), intro: S(x.intro, 200), style, items: its };
          }).filter((x) => x.items.length >= 2);
          const titles = {}; if (pg.titles && typeof pg.titles === "object") SEC.slice(0, 6).forEach((k) => { if (pg.titles[k]) titles[k] = S(pg.titles[k], 40); });
          const order = (Array.isArray(pg.order) ? pg.order : typeof pg.order === "string" ? pg.order.split(/[\s,]+/) : []).map((k) => String(k).toLowerCase().trim()).filter((k, i, a) => SEC.includes(k) && a.indexOf(k) === i);
          // 3.164.0 (DJ: "thanksgiving day should be like its own section card, and include a Claude paragraph, and the three matchups
          // listed, and stories related to those matchups within the section"): the day's feature card
          // 3.164.1: the noon pass listed the three NFL games but only one came through with a number that matched. A featured
          // game is found by its number first, then by both teams being named in what Claude wrote for it; each game once.
          const fused = {}, fword = (t) => String(t || "").toLowerCase().split(" ").pop();
          const fgame = (y) => {
            let k = gm[String(y.g)] && !fused[String(y.g)] ? String(y.g) : "";
            if (!k) { const txt = " " + Object.keys(y).map((q) => (typeof y[q] === "string" ? y[q] : "")).join(" ").toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ";
              const has = (g, side) => [g[side === "a" ? "away" : "home"], fword(g[side === "a" ? "away" : "home"]), g[side === "a" ? "aa" : "ha"]].some((w) => w && txt.includes(" " + String(w).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " "));
              k = Object.keys(gm).find((q) => !fused[q] && has(gm[q], "a") && has(gm[q], "h")) || ""; }
            if (k) fused[k] = 1; return k;
          };
          const ft = pg.feature && typeof pg.feature === "object" && pg.feature.title ? pg.feature : pg.theme && pg.theme.title ? pg.theme : null;
          const emoji = {}; if (pg.emoji && typeof pg.emoji === "object") SEC.slice(0, 6).forEach((k) => { const e = EMJ(pg.emoji[k]); if (e) emoji[k] = e; });
          const feature = ft ? { emoji: EMJ(ft.emoji), lg: /^[a-z0-9]{2,12}$/.test(String(ft.lg || "")) ? String(ft.lg) : "", main: gm[String(ft.main)] ? H(gm[String(ft.main)].ev, 20) : "", big: ft.big === true || /^true$/i.test(String(ft.big)), title: S(ft.title, 48), text: soccerWord(S(ft.text, 760), f.theme && SOC.test(f.theme.lg)),
            games: (Array.isArray(ft.games) ? ft.games : []).map((y) => (y && typeof y === "object" ? y : { g: y })).map((y) => Object.assign({}, y, { g: fgame(y) })).filter((y) => y.g).slice(0, f.theme ? 8 : 5).map((y) => { const g = gm[String(y.g)], so = SOC.test(g.lg); return Object.assign(gbase(g), g.status === "final" ? { as: H(g.as, 4), hs: H(g.hs, 4) } : {}, { label: soccerWord(S(y.label, 28), so), text: soccerWord(S(y.text, 340), so), w: now }); }),
            stories: (Array.isArray(ft.stories) ? ft.stories : []).filter((y) => y && y.title && y.text).slice(0, 4).map((y) => item(Object.assign({}, y, { kind: "news", value: "" }))) } : null;
          // Dec 26, 2026 (DJ: "Should be focused on Boxing Day"): a named day's league is certain here, whatever Claude answered, and
          // the games of the sport the card is about always come before the others (the photo follows lg, on the phone)
          if (feature && f.theme) { feature.lg = f.theme.lg; feature.main = ""; }
          if (feature && feature.lg) feature.games = feature.games.filter((g) => g.lg === feature.lg).concat(feature.games.filter((g) => g.lg !== feature.lg));
          const fev = {}; if (feature) feature.games.forEach((g) => { fev[g.ev] = 1; });
          if (feature) feature.sent = JSON.stringify((ft && ft.games) || null).slice(0, 700);   // what Claude sent, for checking a pass
          const page = { feature, theme: feature ? { title: feature.title, text: "" } : null, specials, emoji, titles, order };
          // 3.202.0 (DJ: "a short preview of biggest sports headlines and news at the top ... that updates in real time throughout the day"): the rundown Discover shows closed at its top
          const rdl = (a) => (Array.isArray(a) ? a : []).filter((x) => x && x.head && x.text).slice(0, 5).map((x) => ({ lg: /^[a-z0-9]{2,12}$/.test(String(x.lg || "")) ? String(x.lg) : "", team: H(x.team, 60), head: S(x.head, 60), text: S(x.text, 320) }));
          const rdn = ans.rundown && typeof ans.rundown === "object" && ans.rundown.line ? { line: S(ans.rundown.line, 420), now: rdl(ans.rundown.now), today: rdl(ans.rundown.today) } : null;
          // 3.203.3 (DJ: "ensure they will be accurate and read correctly"): every card is checked before it is saved (worker/cards.js)
          // Dec 21, 2026 ("Both teams entered at 8-5"): the record a team came in with has to be its record before that game
          const byEv = {}, ent = []; Object.values(gm).forEach((g) => { byEv[g.ev] = g; });
          previews.concat(recNew, feature ? feature.games : []).forEach((x) => { x.text = enteredClean(x.text, byEv[x.ev], ent); if (x.watch) x.watch = enteredClean(x.watch, byEv[x.ev], ent); });
          if (feature && feature.main) feature.text = enteredClean(feature.text, byEv[feature.main], ent, true);
          if (ent.length) console.log("fact check left out", ent.length, JSON.stringify(ent).slice(0, 1500));
          const chk = { lead, stories, items: all, previews, recaps, feature, rundown: rdn }, cut = checkPage(chk);
          await putDoc(this.env, t.path, { key: p.key, date: p.date, type: "w", v: 2, page, rundown: chk.rundown, lead: chk.lead, stories: chk.stories, items: chk.items, cut, previews: previews.filter((x) => !fev[x.ev]), picks, pnotes, recaps, leagues, n: ((prev && prev.n) || 0) + 1, took: Math.max(0, Math.round((Date.parse(now) - Date.parse(p.at)) / 1000)) || 0, at: now, by: p.user || "dj", writing: null });
        } else if (p.kind === "deep") {
          const type = p.key[0], pairs = (a, n, k) => (Array.isArray(a) ? a : []).filter((x) => x && x[k] && x.text).slice(0, n).map((x) => ({ [k]: S(x[k], 60), text: S(x.text, 260) }));
          const out = { key: p.key, date: p.date, type, take: strs(ans.take, 3).map((x) => x.slice(0, 1200)), number: num(ans.number), reads: (Array.isArray(ans.reads) ? ans.reads : []).map(rd).filter(Boolean).slice(0, 3), at: now, by: p.user || "dj", writing: null };
          if (!out.take.length) throw new Error("Claude's breakdown came back empty");
          if (fc.length) out.fc = fc;
          if (type === "g") Object.assign(out, { verdict: S(ans.verdict, 40), watch: hits(ans.watch, 3), sides: pairs(ans.sides, 2, "team"), timeline: pairs(ans.timeline, 4, "when"), hunch: S(ans.hunch, 300) });
          else if (type === "t") Object.assign(out, { mood: S(ans.mood, 32), latest: hits(ans.latest, 4), said: ans.said && ans.said.text ? { text: S(ans.said.text, 300), who: S(ans.said.who, 120) } : null, timeline: pairs(ans.timeline, 4, "when"), next: S(ans.next, 200) });
          else Object.assign(out, { lead: ans.lead && ans.lead.title ? { title: S(ans.lead.title, 140), text: S(ans.lead.text, 400), team: H(ans.lead.team, 60), url: okLink(ans.lead.url) ? H(ans.lead.url, 600) : "" } : null,
            latest: (Array.isArray(ans.latest) ? ans.latest : []).filter((h) => h && h.text).slice(0, 6).map((h) => ({ tag: S(h.tag, 48), team: H(h.team, 60), fresh: h.fresh === true, text: S(h.text, 260) })),
            perf: (Array.isArray(ans.perf) ? ans.perf : []).filter((h) => h && h.text).slice(0, 5).map((h) => ({ player: H(h.player, 60), team: H(h.team, 60), tag: S(h.tag, 48), text: S(h.text, 260) })),
            injuries: (Array.isArray(ans.injuries) ? ans.injuries : []).filter((x) => x && (x.text || typeof x === "string")).slice(0, 5).map((x) => typeof x === "string" ? { text: S(x, 240) } : { player: H(x.player, 60), team: H(x.team, 60), status: S(x.status, 24), text: S(x.text, 240) }),
            hot: pairs(ans.hot, 3, "team"), cold: pairs(ans.cold, 3, "team") });
          await putDoc(this.env, t.path, out);
        } else if (p.kind === "news") {
          const reads = (Array.isArray(ans.reads) ? ans.reads : []).filter((r) => r && r.title && okLink(r.url)).slice(0, 4).map((r) => ({ title: String(r.title).slice(0, 200), url: String(r.url).slice(0, 600), source: String(r.source || "").slice(0, 40), why: String(r.why || "").slice(0, 160) }));
          const watch = (Array.isArray(ans.watch) ? ans.watch : []).slice(0, 12).map((w) => ({ game: String((w || {}).game || "").slice(0, 80), why: String((w || {}).why || "").slice(0, 200) })).filter((w) => w.game);
          const games = (Array.isArray(ans.games) ? ans.games : []).filter((g) => g && g.story).slice(0, 4).map((g) => {
            const r = g.read && okLink(g.read.url) ? { title: String(g.read.title || "").slice(0, 200), url: String(g.read.url).slice(0, 600), source: String(g.read.source || "").slice(0, 40) } : null;
            return { id: String(g.id || "").slice(0, 60), game: String(g.game || "").slice(0, 100), story: String(g.story).slice(0, 1200), read: r };
          });
          await putDoc(this.env, t.path, { key: p.key, date: p.date, games, around: strs(ans.around, 6), quick: strs(ans.quick, 7), long: strs(ans.long, 6), watch, reads, at: now, by: p.user || "dj", writing: null });
        } else if (p.kind === "moments") {
          const pick = (a, n) => (Array.isArray(a) ? a : []).filter((x) => x && (x.name || x.away)).slice(0, n).map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, String(v == null ? "" : v).slice(0, 300)])));
          await mergeDoc(this.env, t.path, t.patch({ over: pick(ans.over, 5), under: pick(ans.under, 5), games: pick(ans.games, 5), top: pick(ans.top, 10), at: now, writing: null }));
        } else if (p.kind === "team") {
          const g = JSON.parse(p.facts || "{}");
          await putDoc(this.env, t.path, { key: p.key, name: g.name || "", league: g.league || "", summary: String(ans.summary || ""), bullets: strs(ans.bullets, 5), long: strs(ans.long, 6), headlines: athletic(ans.headlines), at: now, by: "request", writing: null });
        } else if (p.kind === "recap") {
          await mergeDoc(this.env, t.path, t.patch({ recap: { v: RECAP_V, fc, deep: deepOf(ans.story && { question: ans.story.headline, parts: ans.story.parts, decides: ans.story.means }), text: String(ans.text || ""), bullets: strs(ans.bullets, 4), stars: (ans.stars || []).slice(0, 4), endedAt: now, at: now }, headlines: athletic(ans.headlines), writing: null, updatedAt: now }));
        } else {
          await mergeDoc(this.env, t.path, t.patch({ fc, summary: String(ans.summary || ""), bullets: strs(ans.bullets, 5), long: strs(ans.long, 5), deep: deepOf(ans.deep), pv: pvV(lgOf(p.game)), watch: (ans.watch || []).slice(0, 4), series: String(ans.series || ""), headlines: athletic(ans.headlines), newsAt: now, updatedAt: now, writing: null, by: "request" }));
        }
        return true;
      });
      if (p.user === "wire") await step.do("news wire: trail saved", async () => { await wireTrail(this.env, "saved"); return true; });
    } catch (e) {
      if (p.user === "wire") await wireTrail(this.env, "failed", { error: String(e && e.message || e).slice(0, 300) });
      await step.do("note the failure", async () => { await mergeDoc(this.env, t.path, t.patch({ writing: { at: p.at, kind: p.kind, error: String(e && e.message || e).slice(0, 200) } })); return true; });
      // 3.220.0: a failed News wire pass is also logged where the next pass can't overwrite it (the page's own note is replaced by the next try)
      if (p.user === "wire") await step.do("news wire: log the failure", async () => { const lg = (await getDoc(this.env, "newsdeep/wire-log")) || {}; await putDoc(this.env, "newsdeep/wire-log", { fails: [{ at: new Date().toISOString(), error: String(e && e.message || e).slice(0, 300) }].concat(lg.fails || []).slice(0, 20) }); return true; });
      // the scheduled News pass (3.140.5): a failed one still counts toward the day's limit, but the next try comes in about 20 minutes, not 90
      if (p.user === "wire") await step.do("news wire: try again sooner", async () => { const st = await getDoc(this.env, "newsdeep/wire-auto"); if (st && st.lastAt) await putDoc(this.env, "newsdeep/wire-auto", Object.assign({}, st, { lastAt: Date.now() - (WIRE_AUTO.EVERY * 60 + 1) * 60000, seen: (st.seen || []).slice(40) })); return true; });
    }
  }
}
