// Invite-only sign-up (3.55.0). DJ makes a one-time invite link in Settings; the person who opens it picks
// their own name and passcode, and lands in users/registry like someone added with the "Add a person" action.
//   POST /api/invite        {pass, action: "new" | "list" | "cancel" | "remove", note, k, id}   an admin's passcode only (whoIs: admin)
//                           every answer carries the invites ("list") and the people with accounts ("people")
//   POST /api/invite-check  {code}                → {ok, note, app} or {error}
//   POST /api/signup        {code, name, user, pass} → {ok, id, name, user, app} or {error}   user: the username (3.212.0)
//                           {app: true, name, pass} (no code): the iPhone app's "New here?" (3.210.0), no invite needed
//   POST /api/handoff       {action: "new", pass} → {ok, t}   Safari, right after setting up: a one-time ticket, 20 minutes
//                           {action: "redeem", t} → {ok, key, id, name}   the iPhone app, opened by slatedj://open#h=<t>
// The handoff (3.156.0) logs the app in as the person who just set up in Safari, without typing the passcode again.
// The app gets its own device key ("g1-…", users/devices, HMAC only), the same kind Sign in with Google makes, so
// whoIs needs no change and People > Remove takes it away too. Only tickets' HMACs are stored (users/handoff).
// "app" is the iPhone app's public TestFlight link (3.155.0), which the admin pastes in once on the invite sheet
// (action "applink", {url}); kept in config/app. The invite page and the end of the walkthrough point new people to it.
// The docs table can be read by anyone with the page's public key, so nothing stored here can be used by itself:
// invite codes and new passcodes are kept only as HMAC-SHA256 keyed with the worker's SUPABASE_SECRET (a plain
// SHA-256 of a passcode someone chose could be guessed offline). If that secret is ever replaced, people who signed
// up by invite need a new invite; people added with the GitHub action (plain SHA-256) are not affected.
const DAYS = 7, MAX_OPEN = 20, MAX_TRIES = 8, APP_DAY = 10, APP_MISS = 30;
import { sendPush, sendApns } from "./alerts.js";
// a push to DJ's own phones (prefs/push), like new feedback (worker/feedback.js)
export async function tellDJ(env, getDoc, msg) {
  try { const subs = ((await getDoc(env, "prefs/push")) || {}).subs || []; await Promise.all(subs.map((sub) => (sub.apns ? sendApns : sendPush)(env, sub, msg).catch(() => 0))); } catch (e) {}
}
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";  // no 0/O, 1/I/L

async function hmac(env, s) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("slate-signup:" + slateKey(env)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const b = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(String(s)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
// the key a passcode chosen at sign-up is stored under in users/registry
import { slateKey } from "./key.js";
import { TEST_IDS } from "./usage.js";
export const passKey = async (env, pass) => "h2:" + (await hmac(env, "pass:" + pass));
const codeKey = (env, code) => hmac(env, "invite:" + String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
const newCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map((x) => ABC[x % ABC.length]).join("");
const expired = (v) => Date.now() - Date.parse(v.at || 0) > DAYS * 86400000;
const APP_RE = /^https:\/\/testflight\.apple\.com\/join\/[A-Za-z0-9]{4,20}$/;
const appLink = async (getDoc, env) => { const u = String(((await getDoc(env, "config/app")) || {}).testflight || ""); return APP_RE.test(u) ? u : ""; };
const state = (v) => (v.used ? "used" : v.tries >= MAX_TRIES ? "locked" : expired(v) ? "expired" : "open");

export async function signupRoutes(req, env, url, h) {
  const { json, whoIs, getDoc, putDoc, patchDoc } = h;  // patchDoc: one entry at a time, inside the database (worker/index.js)
  if (req.method !== "POST") return json({ error: "bad request" }, 400);
  if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
  let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  p = p || {};
  const load = async () => { const d = (await getDoc(env, "users/invites")) || {}; d.list = d.list || {}; return d; };

  if (url.pathname === "/api/invite") {
    const me = await whoIs(env, p.pass);
    if (!me || !me.admin) return json({ error: "Only the admin can invite people" }, 403);
    const d = await load();
    // tidy: used or dead invites drop off the list after 30 days
    const old = Object.keys(d.list).filter((k) => Date.now() - Date.parse(d.list[k].at || 0) > 30 * 86400000);
    old.forEach((k) => delete d.list[k]);
    let code = "";
    if (p.action === "new") {
      if (Object.values(d.list).filter((v) => state(v) === "open").length >= MAX_OPEN) return json({ error: "Too many open invites. Cancel one first." }, 400);
      code = newCode();
      const ik = await codeKey(env, code);
      d.list[ik] = { at: new Date().toISOString(), note: String(p.note || "").trim().slice(0, 30) };
      await patchDoc(env, "users/invites", "list", { [ik]: d.list[ik] }, old);
    } else if (p.action === "cancel") {
      const k = Object.keys(d.list).find((x) => x.slice(0, 10) === String(p.k || ""));
      if (k && !d.list[k].used) { delete d.list[k]; await patchDoc(env, "users/invites", "list", {}, old.concat(k)); }
    }
    // the iPhone app's public TestFlight link: set, or cleared with an empty url
    if (p.action === "applink") {
      const u = String(p.url || "").trim().replace(/\/+$/, "");
      if (u && !APP_RE.test(u)) return json({ error: "That isn't a TestFlight public link. It looks like https://testflight.apple.com/join/AbCd1234" }, 400);
      const w = await putDoc(env, "config/app", { testflight: u, at: new Date().toISOString() });
      if (!w.ok) return json({ error: "Couldn't save. Try again." }, 502);
    }
    // the people with accounts (however they were added), with today's Claude summaries; "remove" takes one off
    const reg = (await getDoc(env, "users/registry")) || {}, users = reg.users || {};
    if (p.action === "remove") {
      const gone = Object.keys(users).filter((k) => users[k].id === String(p.id || "") && users[k].id !== "dj" && users[k].admin !== true);
      if (gone.length) { gone.forEach((k) => delete users[k]); await patchDoc(env, "users/registry", "users", {}, gone); }
      // and the phones they signed in on with Google (worker/google.js); their Google link goes too
      const dv = (await getDoc(env, "users/devices")) || {}, ks = Object.keys(dv.keys || {}).filter((k) => dv.keys[k].id === String(p.id || ""));
      if (ks.length && gone.length) { await patchDoc(env, "users/devices", "keys", {}, ks); }
      const gl = (await getDoc(env, "users/google")) || {}, gs = Object.keys(gl.links || {}).filter((k) => gl.links[k].id === String(p.id || ""));
      if (gs.length && gone.length) { await patchDoc(env, "users/google", "links", {}, gs); }
    }
    // "setpass" (security review, 3.83.0): the admin gives someone a new passcode, kept the safe way (HMAC, like sign-up).
    // Their old passcode stops working (within 5 minutes, the server's memory of right passcodes); their data stays theirs.
    // For moving the people added by the GitHub action off plain SHA-256 hashes, which anyone could read and guess offline.
    if (p.action === "setpass") {
      const id = String(p.id || ""), np = String(p.newPass || "");
      const keys = Object.keys(users).filter((k) => users[k].id === id && users[k].id !== "dj" && users[k].admin !== true);
      if (!keys.length) return json({ error: "No one with that id." }, 400);
      if (np.length < 10 || np.length > 100 || /^(.)\1+$/.test(np) || /^(12345678|password|passcode)/i.test(np)) return json({ error: "Pick a passcode of 10 or more characters that isn't easy to guess." }, 400);
      if (await whoIs(env, np)) return json({ error: "That passcode can't be used. Pick a different one." }, 400);
      const keep = Object.assign({}, users[keys[0]], { rekeyed: new Date().toISOString() });
      keys.forEach((k) => delete users[k]);
      const nk = await passKey(env, np);
      users[nk] = keep;
      const w = await patchDoc(env, "users/registry", "users", { [nk]: keep }, keys.filter((k) => k !== nk));
      if (!w.ok) return json({ error: "Couldn't save. Try again." }, 502);
    }
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const by = ((((await getDoc(env, "stats/usage")) || {}).days || {})[day] || {}).by || {};
    const seen = {}, people = [];
    Object.values(users).forEach((u) => { if (!u.id || seen[u.id] || TEST_IDS.includes(u.id)) return; seen[u.id] = 1; people.push({ id: u.id, name: u.name || u.id, admin: u.admin === true, at: u.at || "", via: u.via || "", today: Number(by[u.id]) || 0, cap: Math.min(Number(u.cap) || 10, 10) }); });
    const list = Object.keys(d.list).map((k) => ({ k: k.slice(0, 10), at: d.list[k].at, note: d.list[k].note || "", state: state(d.list[k]), name: d.list[k].name || "" }))
      .sort((a, b) => (a.at < b.at ? 1 : -1));
    return json({ ok: true, code, days: DAYS, list, people, app: await appLink(getDoc, env) });
  }

  // POST /api/username {pass, user} (3.213.0): someone from before usernames picks theirs, once (DJ, Dec 3: "They pick one").
  // Nobody else's username, id or first name; after that, log in takes this username, not the first name
  if (url.pathname === "/api/username") {
    const me = await whoIs(env, p.pass);
    if (!me) return json({ error: "Log in first." }, 403);
    if (me.user) return json({ error: "You already have a username." }, 400);
    const user = String(p.user || "").trim().toLowerCase().replace(/^@/, "");
    if (!/^[a-z0-9._]{3,20}$/.test(user)) return json({ error: "Pick a username of 3 to 20 letters or numbers (dots and underscores are fine too)." }, 400);
    const reg = (await getDoc(env, "users/registry")) || {}, users = reg.users || {};
    const names = new Set(["admin", "slate", "tester"]); if (me.id !== "dj") names.add("dj");
    Object.values(users).forEach((u) => { if (!u || u.id === me.id) return; if (u.user) names.add(u.user); else { names.add(String(u.id || "").toLowerCase()); names.add(String(u.name || "").toLowerCase().replace(/[^a-z0-9]/g, "")); } });
    const owner = (await getDoc(env, "users/owner")) || {}; if (me.id !== "dj" && owner.user) names.add(owner.user);
    if (names.has(user)) return json({ error: "That username is taken. Pick another." }, 400);
    let w;
    if (me.id === "dj") w = await putDoc(env, "users/owner", Object.assign({}, owner, { user, at: new Date().toISOString() }));
    else {
      const keys = Object.keys(users).filter((k) => users[k] && users[k].id === me.id);
      if (!keys.length) return json({ error: "Couldn't find your account." }, 400);
      const patch = {}; keys.forEach((k) => { patch[k] = Object.assign({}, users[k], { user }); });
      w = await patchDoc(env, "users/registry", "users", patch);
    }
    return w && w.ok ? json({ ok: true, user }) : json({ error: "Couldn't save. Try again." }, 502);
  }
  // POST /api/password {pass, next} (3.303.0, DJ, Dec 26: "have it prompt me to make my own password"): DJ makes his own
  // passcode. Only his profile for now: everyone else picked theirs or keeps the one they have until he says so. Kept
  // sealed in users/ownerpass, read by whoIs (worker/index.js). His first passcode still works, so he can't lock himself out
  if (url.pathname === "/api/password") {
    const me = await whoIs(env, p.pass);
    if (!me) return json({ error: "Log in first." }, 403);
    if (me.id !== "dj") return json({ error: "Ask DJ to change your passcode." }, 403);
    const next = String(p.next || "");
    if (next.length < 8 || next.length > 100 || next !== next.trim()) return json({ error: "Use at least 8 characters, with no space at the start or end." }, 400);
    if (/^(.)\1+$/.test(next) || /^(12345678|password|passcode)/i.test(next) || next.startsWith("g1-")) return json({ error: "That passcode is too easy to guess. Pick another." }, 400);
    if (await whoIs(env, next)) return json({ error: "That passcode can't be used. Pick a different one." }, 400);
    const k = await passKey(env, next), w = await putDoc(env, "users/ownerpass", { k, at: new Date().toISOString() });
    const back = w.ok ? await getDoc(env, "users/ownerpass") : null;  // read back: the phone switches only to one that's really there
    return back && back.k === k ? json({ ok: true }) : json({ error: "Couldn't save. Try again." }, 502);
  }
  if (url.pathname === "/api/handoff") {
    const hk = (t) => hmac(env, "handoff:" + String(t || ""));
    const hd = (await getDoc(env, "users/handoff")) || {}, list = hd.list || {};
    const stale = Object.keys(list).filter((k) => Date.now() - Date.parse(list[k].at || 0) > 20 * 60000);
    stale.forEach((k) => delete list[k]);
    if (p.action === "new") {
      const me = await whoIs(env, p.pass);
      if (!me || me.id === "dj") return json({ error: "Log in first." }, 403);  // DJ's own passcode is checked by the database, not a device key
      if (Object.keys(list).length >= 50) return json({ error: "Try again in a few minutes." }, 429);
      const t = [...crypto.getRandomValues(new Uint8Array(18))].map((x) => x.toString(16).padStart(2, "0")).join("");
      const tk = await hk(t);
      list[tk] = { id: me.id, at: new Date().toISOString() };
      const w = await patchDoc(env, "users/handoff", "list", { [tk]: list[tk] }, stale);
      return w.ok ? json({ ok: true, t }) : json({ error: "Couldn't save. Try again." }, 502);
    }
    if (p.action === "redeem") {
      const k = await hk(p.t), h = list[k];
      if (!/^[0-9a-f]{36}$/.test(String(p.t || "")) || !h) return json({ error: "That link ran out. Open Slate and log in with your passcode." }, 403);
      delete list[k]; await patchDoc(env, "users/handoff", "list", {}, stale.concat(k));  // one use, even if the rest fails
      const reg = (await getDoc(env, "users/registry")) || {}, u = Object.values(reg.users || {}).find((x) => x && x.id === h.id);
      if (!u) return json({ error: "That account isn't there any more." }, 403);
      const key = "g1-" + [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
      const w = await patchDoc(env, "users/devices", "keys", { [await passKey(env, key)]: { id: h.id, via: "handoff", at: new Date().toISOString(), ua: String(req.headers.get("user-agent") || "").slice(0, 80) } });
      return w.ok ? json({ ok: true, key, id: h.id, name: u.name || h.id, admin: u.admin === true }) : json({ error: "Couldn't log in. Try again." }, 502);
    }
    return json({ error: "bad request" }, 400);
  }

  const d = await load(), ck = await codeKey(env, p.code), inv = d.list[ck];
  const st = inv ? state(inv) : "none";
  const why = { none: "That invite link isn't right. Ask DJ for a new one.", used: "That invite was already used. Ask DJ for a new one.", expired: "That invite ran out. Ask DJ for a new one.", locked: "That invite is locked. Ask DJ for a new one." };
  if (url.pathname === "/api/invite-check") return st === "open" ? json({ ok: true, note: inv.note || "", app: await appLink(getDoc, env) }) : json({ error: why[st] }, 403);

  if (url.pathname === "/api/signup") {
    // in the iPhone app, no invite is needed (DJ, Dec 3, 2026): only people DJ adds as TestFlight testers have the app,
    // so a tester opens it and sets up right there. They get the same 10 Claude summaries a day, DJ's phone is pinged,
    // and People > Remove takes anyone away. The "in the app" flag can be faked from the public site, so app sign-ups
    // are held to APP_DAY a day and passcode misses to APP_MISS a day, for everyone together.
    const viaApp = !p.code && p.app === true;
    let aj = null;
    if (viaApp) {
      aj = (await getDoc(env, "users/appjoin")) || {};
      const today = new Date().toISOString().slice(0, 10);
      if (aj.day !== today) aj = { day: today, n: 0, miss: 0 };
      if (aj.n >= APP_DAY || aj.miss >= APP_MISS) return json({ error: "Too many new accounts today. Try again tomorrow." }, 429);
    } else if (st !== "open") return json({ error: why[st] }, 403);
    const name = String(p.name || "").replace(/\s+/g, " ").trim().slice(0, 20), pass = String(p.pass || "");
    if (name.length < 2) return json({ error: "Type your first name." }, 400);
    // the username they log in with (3.212.0): 3 to 20 letters, numbers, dots or underscores, saved in lower case.
    // Screens from before usernames don't send one; those sign-ups log in with their first name, like the people before them
    const user = typeof p.user === "string" ? p.user.trim().toLowerCase().replace(/^@/, "") : null;
    if (user !== null && !/^[a-z0-9._]{3,20}$/.test(user)) return json({ error: "Pick a username of 3 to 20 letters or numbers (dots and underscores are fine too)." }, 400);
    if (pass.length < 8 || pass.length > 100) return json({ error: "Your passcode needs at least 8 characters." }, 400);
    if (/^(.)\1+$/.test(pass) || /^(12345678|password|passcode)/i.test(pass)) return json({ error: "That passcode is too easy to guess. Pick another." }, 400);
    if (await whoIs(env, pass)) {
      // never say whose it is; a few misses and the invite locks, so an invite can't be used to guess passcodes
      if (viaApp) { aj.miss = (aj.miss || 0) + 1; await putDoc(env, "users/appjoin", aj); }
      else { inv.tries = (inv.tries || 0) + 1; await patchDoc(env, "users/invites", "list", { [ck]: inv }); }
      return json({ error: "That passcode can't be used. Pick a different one." }, 400);
    }
    const reg = (await getDoc(env, "users/registry")) || {}, users = reg.users || {};
    const taken = new Set(Object.values(users).map((u) => u.id)); taken.add("dj");
    if (user !== null) {
      // nobody else's username, and nobody's id or first name either (people from before usernames log in with those)
      const names = new Set(["dj", "admin", "slate", "tester"]);
      Object.values(users).forEach((u) => { if (!u) return; if (u.user) names.add(u.user); else { names.add(String(u.id || "").toLowerCase()); names.add(String(u.name || "").toLowerCase().replace(/[^a-z0-9]/g, "")); } });
      const ow = String(((await getDoc(env, "users/owner")) || {}).user || ""); if (ow) names.add(ow);
      if (names.has(user)) return json({ error: "That username is taken. Pick another." }, 400);
    }
    // their space is u/<id>/: letters only, never one that already holds someone's data
    let base = name.toLowerCase().replace(/[^a-z]/g, "").slice(0, 12); if (base.length < 2) base = "user";
    const used = async (id) => {
      const r = await fetch(`https://xpkzcdaawaqiqgwkkwst.supabase.co/rest/v1/docs?select=path&path=like.${encodeURIComponent("u/" + id + "/")}*&limit=1`, { headers: { apikey: env.SUPABASE_SECRET, Authorization: "Bearer " + env.SUPABASE_SECRET } });
      return !r.ok || (await r.json()).length > 0;
    };
    let id = "";
    for (const sfx of ["", "b", "c", "d", "e", "f", "g", "h", "j", "k"]) { const c = base + sfx; if (!taken.has(c) && !(await used(c))) { id = c; break; } }
    if (!id) return json({ error: "Couldn't set that name up. Try a different name." }, 400);
    const w = await patchDoc(env, "users/registry", "users", { [await passKey(env, pass)]: Object.assign({ id, name, cap: 10, at: new Date().toISOString(), via: viaApp ? "app" : "invite" }, user ? { user } : {}) });
    if (!w.ok) return json({ error: "Couldn't save. Try again." }, 502);
    if (viaApp) {
      aj.n = (aj.n || 0) + 1; await putDoc(env, "users/appjoin", aj);
      await tellDJ(env, getDoc, { title: name + " joined Slate", body: name + " set up an account in the iPhone app. Settings > Account and people > People lists everyone.", tag: "join-" + id, thread: "people" });
      return json({ ok: true, id, name, user: user || id, app: "" });
    }
    inv.used = new Date().toISOString(); inv.name = name; inv.id = id;
    await patchDoc(env, "users/invites", "list", { [ck]: inv });
    return json({ ok: true, id, name, user: user || id, app: await appLink(getDoc, env) });
  }
  return json({ error: "bad request" }, 400);
}
