// College football: who starts at quarterback, and who isn't playing (4.33.0). DJ, Dec 31, 2026: "Going forward, how can you check for
// accurate starting qbs? Or how can slate check automatically", then picked "Build both parts" on a card. ESPN has no depth charts,
// injury report or transactions for college football, and keeps players who left for the draft or the portal as active.
//   1. The news: on game day Slate searches the web for each team's starter and the players sitting out, once in the morning and once
//      shortly before kickoff (bowl and playoff games, games on people's slates, and the day's big games). No tap needed.
//      Bowls and the playoff use Sonnet (about 8 cents a look, measured Dec 31, 2026: it found more of the players sitting out), the regular
//      season Haiku (about 4 cents; it named the same starters, all 16 right).
//   2. The fallback, for every college game: whoever started the team's last game, from ESPN's play-by-play. No Claude, free.
// Held tight: 12 games a day, two passes a game, one more try when a pass fails, never past the daily budget (index.js).
// Nothing Claude says is taken on its word (checkQB): a name must be on ESPN's roster, and a page its searches really returned must be behind it.
// live/cfb-qb = { teams: { ESPN team id: { ev, til, qb: [id, name], by: "news"|"last", src, out: [[id, name, position, why]], at } }, games: { "event|pass": { at, n, fail } } }
// live/cfb-qb-log = { runs: { "event|pass": what was found, left out, and what it cost } }. The phone gets it all through /api/depth (depthCollege).
import { movesOf, strays, gone } from "./moves.js";
export const QB = { MAX: 12, FROM: 7, PRE: 100, LAST: 5, SEARCHES: 4, ONCE: "2026-12-31b" };   // ONCE: change the label to check the next three days' games right away, once
export const DOC = "live/cfb-qb", LOG = "live/cfb-qb-log";
// a correction typed in by a person, used only while the news check has nothing for the team: { team id: { til, qb: [id, name], out: [[id, name, position, why]] } }
export const BY_HAND = {
  "142": { til: "2027-01-01T10:00Z", qb: ["5195300", "Matt Zollers"], out: [["5141684", "Austin Simmons", "QB", "draft"]] },
  "239": { til: "2027-01-01T10:00Z", qb: ["5145459", "Nate Bennett"], out: [["5079555", "DJ Lagway", "QB", "portal"], ["5295723", "Caden Knighten", "RB", "portal"]] },
  "235": { til: "2027-01-03T06:00Z", qb: ["5079548", "Air Noland"], out: [["5165807", "Marcus Stokes", "QB", "portal"]] },
  "2348": { til: "2027-01-03T06:00Z", qb: ["5215381", "Brady Vodicka"], out: [["5150998", "Blake Baker", "QB", "portal"], ["5296376", "Trey Kukuk", "QB", "portal"], ["5218381", "Jalen Mickens", "WR", "portal"]] },
  "99": { til: "2027-01-03T10:00Z", out: [["5114311", "Jackson Harris", "WR", "draft"], ["5079420", "Trey'Dez Green", "TE", "draft"]] },
};
const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/college-football/", MIN = 60000;
const get = (u, ttl) => fetch(u, { headers: { "user-agent": "Mozilla/5.0 (compatible; Slate)" }, cf: { cacheTtl: ttl || 300 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const clean = (s) => String(s || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const nameKey = (s) => clean(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z]/g, "");
// a player by name: the same name, or the same last name with one first name the start of the other ("Cam" and "Cameron"), when only one fits
function match(list, n) {
  const k = nameKey(n); if (!k) return null; const same = list.filter((p) => nameKey(p.name) === k); if (same.length) return same[0];
  const cut = (x) => { const w = clean(x).replace(/ (Jr|Sr|II|III|IV)\.?$/, "").split(" "); return [nameKey(w[0]), nameKey(w.slice(1).join(" "))]; }, [a, z] = cut(n), near = list.filter((p) => { const [b, y] = cut(p.name); return y && y === z && a.length > 2 && b.length > 2 && (a.startsWith(b.slice(0, 3)) || b.startsWith(a.slice(0, 3))); });
  return near.length === 1 ? near[0] : null;
}
const ct = (ms) => { const p = {}; new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; }); return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) }; };
const inSeason = (day) => { const m = Number(day.slice(5, 7)); return m >= 8 || m === 1; };

// ---------- the fallback: who started the team's last game ----------
// the first player to throw or be sacked for this team in the play-by-play ("#8 N.Poulos pass complete"), matched to its passers in the
// box score. ESPN's play-by-play has no starters list for college. null when it can't tell.
export function firstPasser(sum, team) {
  const t = (((sum || {}).boxscore || {}).players || []).find((x) => String((x.team || {}).id) === String(team));
  const ps = (((t || {}).statistics || []).find((x) => x.name === "passing") || {}).athletes || [], list = ps.map((x) => x.athlete).filter((a) => a && a.id && a.displayName); if (!list.length) return null;
  for (const d of (((sum || {}).drives || {}).previous) || []) {
    if (String((d.team || {}).id || "") !== String(team) && (d.team || {}).displayName !== (t.team || {}).displayName) continue;
    for (const p of d.plays || []) {
      const m = /#\d+ ([A-Z])[\w'’-]*\.\s?([A-Z][^#(]*?) (?:pass|sacked)\b/.exec(String(p.text || "")) || /^(?:\([\d:]+\) )?([A-Z])[\w'’.-]* ([A-Z][\w'’.-]+(?: (?:Jr\.|II|III|IV))?) (?:pass|sacked)\b/.exec(String(p.text || "")); if (!m) continue;
      const hit = list.filter((a) => a.displayName[0] === m[1] && nameKey(a.displayName.slice(a.displayName.indexOf(" "))) === nameKey(m[2]));
      if (hit.length === 1) return { id: String(hit[0].id), name: clean(hit[0].displayName) };
    }
  }
  return list.length === 1 ? { id: String(list[0].id), name: clean(list[0].displayName) } : null;
}
// kept 6 hours in Cloudflare's cache: two or three requests to ESPN, one of them large
export async function lastStarter(team) {
  const store = typeof caches !== "undefined" && caches.default, key = store && new Request("https://slate.cache/cfb-last/v1/" + team);
  if (store) { const hit = await store.match(key); if (hit) return hit.json(); }
  let ev = null, read = true;
  for (const type of [3, 2]) {   // bowls and the playoff first, then the regular season
    const s = await get(SITE + `teams/${team}/schedule?seasontype=${type}`, 900); if (!s) { read = false; continue; }
    ev = (s.events || []).filter((e) => ((((e.competitions || [])[0] || {}).status || {}).type || {}).completed).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0]; if (ev) break;
  }
  const sum = ev ? await get(SITE + "summary?event=" + ev.id, 3600) : null, out = sum ? firstPasser(sum, team) : null;
  if (store && read && (sum || !ev)) await store.put(key, new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=21600" } }));
  return out;
}

// what /api/depth answers for a college team, in the shape of ESPN's NFL depth chart plus who is out
export async function depthCollege(team, env, getDoc, now = Date.now()) {
  const doc = (await getDoc(env, DOC).catch(() => null)) || {}, live = (x) => (x && Date.parse(x.til) > now ? x : null), T = live((doc.teams || {})[team]), H = live(BY_HAND[team]);
  const use = T && T.by === "news" ? T : H || T, out = []; [T, H].forEach((x) => ((x && x.out) || []).forEach((o) => { if (!out.some((y) => y[0] === o[0]) && !(use && use.qb && use.qb[0] === o[0])) out.push(o); }));
  let qb = use && use.qb ? { id: use.qb[0], name: use.qb[1] } : await lastStarter(team);
  if (qb && out.some((o) => o[0] === qb.id)) qb = null;   // never name someone who isn't playing
  return { depthchart: qb ? [{ positions: { qb: { athletes: [{ id: qb.id, displayName: qb.name }] } } }] : [], out, by: use && use.qb ? (use === H ? "hand" : use.by) : "last" };
}

// ---------- which games are due ----------
export async function qbSoon(env, getDoc, now = Date.now()) {
  const c = ct(now); if (!inSeason(c.day) || (c.hour < QB.FROM && c.hour > 1)) return false;
  const d = (await getDoc(env, DOC)) || {}; return (QB.ONCE && d.once !== QB.ONCE) || now >= (Number(d.next) || 0);
}
// events: ESPN's scoreboard. want: ids on people's slates and the day's big games ("ncaaf-usc-miss"). Returns { due, next }
export function dueGames(events, done, want, now, once) {
  const due = [], all = [];
  for (const e of events || []) {
    const c = (e.competitions || [])[0] || {}, st = ((e.status || {}).type || {}), cs = c.competitors || [], A = cs.find((x) => x.homeAway === "away"), H = cs.find((x) => x.homeAway === "home"), t = Date.parse(e.date);
    if (st.state !== "pre" || /postponed|cancell?ed/i.test(st.description || "") || !A || !H || c.timeValid === false && !once) continue;
    const ab = (x) => String((x.team || {}).abbreviation || "").toLowerCase(), id = `ncaaf-${ab(A)}-${ab(H)}`, post = Number((e.season || {}).type) === 3;
    if (!post && !want.has(id)) continue;
    const team = (x) => ({ id: String(x.team.id), name: clean(x.team.displayName), lead: (x.leaders || []).map((l) => { const p = (l.leaders || [])[0]; return p && p.athlete ? { id: String(p.athlete.id), name: clean(p.athlete.displayName), pos: ((p.athlete.position || {}).abbreviation) || "", cat: clean(l.displayName), v: clean(p.displayValue) } : null; }).filter(Boolean) });
    const rank = (x) => { const r = Number((x.curatedRank || {}).current); return r > 0 && r <= 25 ? 1 : 0; };
    all.push({ post, ev: String(e.id), start: e.date, t, note: clean(((c.notes || [])[0] || {}).headline), teams: [team(A), team(H)], w: (post ? 4 : 0) + rank(A) + rank(H) });
  }
  // the day's 12: bowls and ranked teams first. The same games keep their place all day, so no 13th is ever added to the bill
  const kept = new Set(Object.keys(done).map((k) => k.split("|")[0])); all.sort((a, b) => (kept.has(b.ev) ? 1 : 0) - (kept.has(a.ev) ? 1 : 0) || b.w - a.w || a.t - b.t);
  const gs = all.slice(0, QB.MAX); let next = now + 60 * MIN;
  for (const g of gs) {
    const free = (p) => { const x = done[g.ev + "|" + p]; return !x || (x.fail && (x.n || 1) < 2); }, left = g.t - now;
    const pass = once ? "once-" + QB.ONCE : left <= QB.PRE * MIN && left >= QB.LAST * MIN ? "pre" : left > QB.PRE * MIN + 60 * MIN ? "am" : "";
    if (pass && free(pass)) due.push(Object.assign({}, g, { pass, n: ((done[g.ev + "|" + pass] || {}).n || 0) + 1 }));
    if (left > QB.PRE * MIN) next = Math.min(next, g.t - QB.PRE * MIN);
  }
  return { due, next: due.length ? now + 9 * MIN : next };
}
export async function qbDue(env, h, now = Date.now()) {
  const doc = (await h.getDoc(env, DOC)) || null, once = !!QB.ONCE && (doc || {}).once !== QB.ONCE, c = ct(now), day = c.hour < 2 ? ct(now - 3 * 3600000).day : c.day;
  const days = (once ? [0, 1, 2] : [0]).map((n) => ct(Date.parse(day + "T18:00:00Z") + n * 864e5).day.replace(/-/g, ""));   // one day a request: ESPN refuses a range here
  const mv = await movesOf(env, h.getDoc), extra = [...new Set([].concat(...days.map((x) => strays(mv, "ncaaf", x).map((s) => s[1]))))].filter((x) => !days.includes(x));   // a game moved here that ESPN still lists under its old date
  const [sbs, set, big] = await Promise.all([Promise.all(days.concat(extra).map((x) => get(SITE + `scoreboard?dates=${x}&groups=80&limit=300`, 60))), h.getDoc(env, "alertsets/" + day), h.getDoc(env, "slates/big")]);
  if (sbs.some((x) => !x || !Array.isArray(x.events))) return [];
  const seen = new Set(), here = new Set([].concat(...days.map((x) => strays(mv, "ncaaf", x).map((s) => s[0])))), off = new Set([].concat(...days.map((x) => [...gone(mv, "ncaaf", x)])));
  const events = [].concat(...sbs.map((x, i) => x.events.filter((e) => { const ev = String(e.id); if (seen.has(ev) || (i < days.length ? off.has(ev) && !here.has(ev) : !here.has(ev))) return false; seen.add(ev); return true; })));
  const want = new Set(); (((set || {}).people) || []).forEach((p) => (p.slate || []).forEach((i) => want.add(String(i)))); (((((big || {}).days || {})[day] || {}).games) || []).forEach((g) => want.add(String(g.id)));
  if (!doc) await h.putDoc(env, DOC, { teams: {}, games: {} });
  const games = (doc || {}).games || {}, r = dueGames(events, games, want, now, once), set1 = {}, old = Object.keys(games).filter((k) => now - Date.parse(games[k].at) > 3 * 864e5);
  r.due.forEach((g) => { set1[g.ev + "|" + g.pass] = { at: new Date(now).toISOString(), n: g.n }; });   // counted before it runs: a pass that dies can't be tried forever
  if (r.due.length || old.length) { const s = await h.patchDoc(env, DOC, "games", set1, old); if (!s || s.ok === false) return []; }
  const gone = Object.keys((doc || {}).teams || {}).filter((k) => Date.parse(doc.teams[k].til) < now); if (gone.length) await h.patchDoc(env, DOC, "teams", {}, gone);
  await h.mergeDoc(env, DOC, { next: r.next, once: QB.ONCE });
  return r.due;
}

// ---------- the search ----------
const et = (d, time) => new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric", year: "numeric" }, time ? { hour: "numeric", minute: "2-digit" } : {})).format(new Date(d));
export function qbPrompt(g, last, qbs, now = Date.now()) {
  return `A sports app shows each college football team's starting quarterback before the game, and which key players aren't playing. Find both for this game from today's news. Now: ${et(now, true)} (US Eastern).

The game: ${g.teams[0].name} vs ${g.teams[1].name}${g.note ? ", " + g.note : ""}, ${et(g.start, true)} Eastern.
${g.teams.map((t, i) => `\n${t.name} (team ${t.id}):\n- started the last game at quarterback: ${last[i] ? last[i].name : "not known"}\n- season leaders: ${t.lead.map((l) => `${l.name} (${l.cat}, ${l.v})`).join("; ") || "not known"}\n- quarterbacks ESPN lists: ${qbs[i].join(", ") || "not known"}`).join("\n")}

Search for each team's starting quarterback for this game and its opt-outs, transfer portal departures and injuries. ESPN's list above can be out of date and can miss a player.

For each team give:
- qb: the full name of the quarterback who will start this game. "" when the pages don't settle it, for example when he is a game-time decision.
- sure: "named" when the coach or the team said he starts, or a report states it as settled; "expected" when reporters expect or project it; "same" when you found nothing that says last game's starter won't start; "unclear" when it isn't settled.
- urls: up to 3 pages, exactly as they were in the search results, that say who starts THIS game. [] when sure is "same" or "unclear".
- out: up to 8 players a page says will NOT play in this game: every quarterback and season leader who is out first, then other starters. Each with "name" (full), "why" ("draft", "portal", "injury", "suspended", or "other" when the page gives no reason) and "url" (the page, exactly as in the results).

Rules:
- It has to be about this game. A page about an earlier game or an earlier season says nothing.
- Entering the portal or the draft doesn't mean a player is out: some play the bowl. List him in out only when a page says he won't play, has opted out or has left the team. Leave out anyone questionable, probable or still deciding.
- Never guess and never fill a gap from memory.
Answer with only <json>{"teams": [{"team": "${g.teams[0].id}", "qb": "...", "sure": "named", "urls": ["https://..."], "out": [{"name": "...", "why": "draft", "url": "https://..."}]}, {"team": "${g.teams[1].id}", "qb": "...", "sure": "named", "urls": [], "out": []}]}</json>`;
}
const page = (u) => { try { const x = new URL(String(u)); return /^https?:$/.test(x.protocol) ? x.hostname.replace(/^(www|m|amp)\./, "") + x.pathname.replace(/\/$/, "") : ""; } catch (e) { return ""; } };
// people: { team id: [{ id, name, pos }] } ESPN's roster and leaders; find(name, team): a player ESPN's roster file left out, from its search
export async function checkQB(ans, g, last, people, urls, find) {
  const seen = new Set((urls || []).map(page).filter(Boolean)), res = {}, drop = [];
  for (let i = 0; i < g.teams.length; i++) {
    const t = g.teams[i], a = ((ans && Array.isArray(ans.teams) && ans.teams) || []).find((x) => String((x || {}).team) === t.id) || {}, who = async (n) => match(people[t.id] || [], n) || (nameKey(n) && find ? find(clean(n), t.name) : null);
    const out = [];
    for (const o of (Array.isArray(a.out) ? a.out : []).slice(0, 8)) {
      if (!o || !o.name) continue; if (!seen.has(page(o.url))) { drop.push("no page behind out: " + clean(o.name)); continue; }
      if (!/^(draft|portal|injury|suspended)$/.test(o.why)) { drop.push("no reason given: " + clean(o.name)); continue; }   // an opt-out list named three Oklahoma players "out, reason not given" (Dec 31, 2026)
      const p = match(people[t.id] || [], o.name); if (!p) { drop.push("not on the roster: " + clean(o.name)); continue; }
      if (!out.some((x) => x[0] === p.id)) out.push([p.id, p.name, p.pos || "", o.why]);
    }
    const L = last[i], good = [...new Set((Array.isArray(a.urls) ? a.urls : []).map(String).filter((u) => seen.has(page(u))))], hosts = new Set(good.map((u) => page(u).split("/")[0]));
    let qb = null, by = "last";
    if (a.qb && /^(named|expected)$/.test(a.sure)) {
      let p = await who(a.qb); const same = p && L && p.id === L.id;
      // a name ESPN can't match still counts when the pages do: he is shown by name, without numbers or a photo, never last game's starter instead
      if (!p && /^[A-Z][\w.'’-]+(?: [A-Z][\w.'’-]+){1,3}$/.test(clean(a.qb))) { drop.push("QB ESPN doesn't know: " + clean(a.qb)); p = { id: "n-" + nameKey(a.qb), name: clean(a.qb) }; }
      if (!p) drop.push("no usable name: " + clean(a.qb).slice(0, 60)); else if (out.some((x) => x[0] === p.id)) { drop.push("named to start and out: " + p.name); out.splice(out.findIndex((x) => x[0] === p.id), 1); }
      // a change from last game's starter needs the team's word, or two different sites that expect it
      else if (!same && !(a.sure === "named" ? good.length : hosts.size >= 2)) drop.push("not enough behind a change to " + p.name + " (" + a.sure + ", " + hosts.size + " sites)");
      else { qb = [p.id, p.name]; if (good.length) by = "news"; }
    }
    if (!qb && L && !out.some((x) => x[0] === L.id)) qb = [L.id, L.name];
    res[t.id] = { ev: g.ev, til: new Date(Date.parse(g.start) + 6 * 3600000).toISOString(), qb, by, sure: clean(a.sure).slice(0, 12), src: good[0] || "", out, at: new Date().toISOString() };
  }
  return { teams: res, drop };
}
// one game: h = { getDoc, putDoc, patchDoc, askClaude, logUsage }. About 15 outside requests
export async function qbGame(env, step, g, h) {
  const k = g.ev + "|" + g.pass, opt = { retries: { limit: 1, delay: "10 seconds" }, timeout: "1 minute" };
  try {
    const f = await step.do("qb: ESPN", opt, async () => {
      const [last, ros] = await Promise.all([Promise.all(g.teams.map((t) => lastStarter(t.id).catch(() => null))), Promise.all(g.teams.map((t) => get(SITE + `teams/${t.id}/roster`, 3600)))]), people = {};
      g.teams.forEach((t, i) => { const l = [].concat(...(((ros[i] || {}).athletes) || []).map((x) => x.items || [])).map((a) => ({ id: String(a.id), name: clean(a.displayName), pos: ((a.position || {}).abbreviation) || "" })); t.lead.concat(last[i] ? [{ id: last[i].id, name: last[i].name, pos: "QB" }] : []).forEach((x) => { if (!l.some((y) => y.id === x.id)) l.push({ id: x.id, name: x.name, pos: x.pos }); }); people[t.id] = l; });
      return { last, people };
    });
    const res = await step.do("qb: ask Claude", { retries: { limit: 0, delay: "10 seconds" }, timeout: "5 minutes" }, async () => { const t0 = Date.now(), r = await h.askClaude(env, qbPrompt(g, f.last, g.teams.map((t) => f.people[t.id].filter((p) => p.pos === "QB").map((p) => p.name))), 3000, QB.SEARCHES, g.post || g.model === "sonnet" ? { effort: "low", search1: true } : { effort: "low", model: "claude-haiku-5-5" }); return { ans: r.ans, usage: r.usage, urls: [...new Set(r.urls || [])], model: r.model || "", why: r.why || "", secs: Math.round((Date.now() - t0) / 1000) }; });
    await step.do("qb: log cost", async () => { try { await h.logUsage(env, "qb", res.usage || {}, res.model || null, !res.ans); } catch (e) {} return true; });
    if (!res.ans) throw new Error(res.why || "no answer");
    const out = await step.do("qb: check", opt, async () => checkQB(res.ans, g, f.last, f.people, res.urls, async (n, team) => {
      for (const base of ["site.web.api.espn.com", "site.api.espn.com"]) {
        const x = await get("https://" + base + "/apis/search/v2?limit=5&query=" + encodeURIComponent(n), 3600), c = [].concat(...((x || {}).results || []).filter((y) => y.type === "player").map((y) => y.contents || [])).find((y) => nameKey(y.displayName) === nameKey(n) && y.subtitle === team && y.sport === "football"), id = c && /a:(\d+)/.exec(c.uid || "");
        if (id) return { id: id[1], name: clean(c.displayName), pos: "QB" };
        console.log("qb search", base, n, x ? (x.totalFound || 0) + " found" : "no answer");
      }
      return null; }));
    const u = res.usage || {}, log = { at: new Date().toISOString(), game: g.teams.map((t) => t.name).join(" vs "), model: res.model || "sonnet", in: u.input_tokens, out: u.output_tokens, search: (u.server_tool_use || {}).web_search_requests, secs: res.secs, said: res.ans.teams, last: f.last.map((x) => x && x.name), drop: out.drop, teams: out.teams };
    await step.do("qb: save", { retries: { limit: 2, delay: "5 seconds" } }, async () => { const r = await h.patchDoc(env, DOC, "teams", out.teams); if (!r || r.ok === false) throw new Error("save"); return true; });
    await step.do("qb: log", async () => { const d = await h.getDoc(env, LOG); if (!d) await h.putDoc(env, LOG, { runs: {} }); const runs = (d && d.runs) || {}, old = Object.keys(runs).sort((a, b) => String(runs[b].at).localeCompare(String(runs[a].at))).slice(40); await h.patchDoc(env, LOG, "runs", { [k]: log }, old); return true; });
  } catch (e) {
    console.log("qb check failed", k, String(e));
    await step.do("qb: note the failure", async () => { await h.patchDoc(env, DOC, "games", { [k]: { at: new Date().toISOString(), n: g.n, fail: String(e && e.message || e).slice(0, 200) } }); return true; });
  }
}
