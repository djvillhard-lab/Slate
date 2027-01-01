// The day recap at the top of Explore (4.26.0). DJ, Dec 31, 2026: "Explore page at end of day should write a day recap".
// Once the last of the day's games is over, Slate writes one recap of the day, the same for everyone, with nobody tapping:
//   newsdeep/recap-<Central day> = { v, date, at, title, text, games: [the game's facts + text], stars: [Box Office's best] }
// Held tight, like the News write-up (newswire.js):
//   - looked at every 10 minutes from 6 PM to 4 AM Central, one small read when there's nothing to do (newsdeep/recap-auto)
//   - one recap a day, three tries at most, no web searches (about 3 cents), and never past the daily budget (index.js)
//   - 15 minutes after the last final, so ESPN's stories, the records and Box Office's list have caught up
//   - at 3 AM Central it's written without a game that still isn't over
// Every number and name is checked against ESPN's facts before it's saved (checkRecap); scores and winners on the card come
// from ESPN's final scores, never from Claude. Phone: src/app/209-day-recap.js. Notes: docs/pages/discover.md.
import { LGS, board, ctParts } from "./newswire.js";
import { cleanText, sentences } from "./cards.js";
import { movesOf } from "./moves.js";
import { wrongTeamLine, vagueStakes } from "./factcheck.js";

// V: raise it to have the newest recap written again under new instructions (4.26.2)
const V = 3, TRIES = 3, FROM = 18, TILL = 4, LAST = 3, SETTLE = 15 * 60000, MIN = 60000;
const BOARDS = LGS.map(([lg, path, , w]) => [lg, path, w]).concat([["ucl", "soccer/uefa.champions", 4], ["uel", "soccer/uefa.europa", 1], ["facup", "soccer/eng.fa", 1], ["mls", "soccer/usa.1", 1], ["wnba", "basketball/wnba", 2]]);
const NAMES = { nfl: "NFL", nba: "NBA", ncaaf: "college football", ncaam: "men's college basketball", nhl: "NHL", mlb: "MLB", epl: "Premier League", ncaaw: "women's college basketball", ucl: "Champions League", uel: "Europa League", facup: "FA Cup", mls: "MLS", wnba: "WNBA" };
const SOC = /^(epl|ucl|uel|facup|mls)$/;
// the day a recap would be about now: until 4 AM it's still last night's
const dayOf = (now) => { const ct = ctParts(now); return { hour: ct.hour, day: ct.hour < TILL ? ctParts(now - 12 * 3600000).day : ct.day }; };
const open = (hour) => hour >= FROM || hour < TILL;

// the cheap look: one read, and none at all outside the hours
export async function recapSoon(env, getDoc, nowMs) {
  const now = nowMs || Date.now(), d = dayOf(now); if (!open(d.hour)) return false;
  const st = (await getDoc(env, "newsdeep/recap-auto")) || {};
  return st.day !== d.day || st.v !== V || !(st.done || (st.n || 0) >= TRIES || now < (Number(st.next) || 0));
}

const won = (g) => { const a = Number(g.as), h = Number(g.hs); return a > h ? "a" : h > a ? "h" : ""; };
// "Utah Utes beat Miami Hurricanes 35-18", the winner's score first; a level soccer score is a draw, or settled on penalties
export function resultOf(g) {
  const w = won(g); if (!w) return `${g.home} and ${g.away} finished level, ${g.hs}-${g.as}${/pen/i.test(g.detail) ? " (decided on penalties)" : ""}`;
  return w === "a" ? `${g.away} beat ${g.home} ${g.as}-${g.hs}` : `${g.home} beat ${g.away} ${g.hs}-${g.as}`;
}
// how much a finished game counts: the write-up's own weight, plus an upset, overtime, a close finish and the Game of the day
function size(g, gotd) {
  const w = won(g), m = Math.abs(Number(g.as) - Number(g.hs)), foot = /^(nfl|ncaaf)$/.test(g.lg), low = SOC.test(g.lg) || g.lg === "nhl" || g.lg === "mlb";
  const wk = w === "a" ? g.ak : g.hk, lk = w === "a" ? g.hk : g.ak;
  return g.w + (w && lk && !wk ? 2 : 0) + (/OT|pen/i.test(g.detail) ? 1 : 0) + (m <= (foot ? 8 : low ? 1 : 3) ? 1 : 0) + (foot && g.post ? 3 : 0) + (gotd && gotd === g.ev ? 5 : 0);
}

// Is it time? Returns { state } to save, and { state, day, facts } when the recap should be written now
export async function recapDue(env, getDoc, nowMs) {
  const now = nowMs || Date.now(), { hour, day } = dayOf(now); if (!open(hour)) return null;
  const saved = (await getDoc(env, "newsdeep/recap-auto")) || {}, st = saved.day === day && saved.v === V ? saved : { v: V, day, n: 0, next: 0, over: (saved.day === day && saved.over) || 0 };
  if (st.done || (st.n || 0) >= TRIES || now < (Number(st.next) || 0)) return null;
  const last = hour >= LAST && hour < TILL;   // the last hour: whatever is over gets its recap
  const mv = await movesOf(env, getDoc);
  const lists = await Promise.all(BOARDS.map(([lg, path, w]) => board(lg, path, w, day.replace(/-/g, ""), mv).catch(() => Object.assign([], { failed: true }))));
  if (!last && lists.some((l) => l.failed)) return { state: Object.assign({}, st, { next: now + 8 * MIN }) };   // a league couldn't be read: its games may still be on
  const all = [].concat(...lists).filter((g) => ctParts(Date.parse(g.start)).day === day), on = all.filter((g) => g.status !== "final"), fin = all.filter((g) => g.status === "final" && g.as !== "" && g.hs !== "");
  if (on.length && !last) {   // not over yet: look again when the last game could be
    const next = Math.max(...on.map((g) => (g.status === "live" ? now + 8 * MIN : Math.max(now + 8 * MIN, Date.parse(g.start) + 105 * MIN))));
    return { state: Object.assign({}, st, { next, over: 0 }) };
  }
  if (!fin.length) return { state: Object.assign({}, st, { done: "no games" }) };
  if (!st.over && !last) return { state: Object.assign({}, st, { over: now, next: now + SETTLE - 2 * MIN }) };
  const [slate, so] = await Promise.all([getDoc(env, "slates/" + day), getDoc(env, "standouts/" + day)]);
  const gd = (((slate || {}).gotd || {}).g || {}).ev;
  fin.sort((a, b) => size(b, String(gd || "")) - size(a, String(gd || "")) || String(a.start).localeCompare(String(b.start)));
  return { day, state: Object.assign({}, st, { n: (st.n || 0) + 1, next: now + 18 * MIN }), facts: recapFacts(fin, so, on.map((g) => g.ev)) };
}

// what Claude is given. The best players are Box Office's own order (DJ's rule for any "best player"): the first of each league.
export function recapFacts(fin, so, still) {
  const games = fin.slice(0, 14).map((g, i) => { const o = { g: i + 1, ev: g.ev, lg: g.lg, league: NAMES[g.lg] || g.lg, result: resultOf(g), how: g.detail || "Final" };
    ["away", "home", "aa", "ha", "ac", "hc", "as", "hs", "ak", "hk", "start", "loc"].forEach((k) => { o[k] = g[k]; });
    if (g.note) o.event = g.note; if (g.headline) o.espn = g.headline; if (g.desc) o.story = g.desc; if ((g.leaders || []).length) o.leaders = g.leaders; return o; });
  const stars = [], by = (so || {}).leagues || {};
  LGS.concat([["wnba"]]).forEach(([lg]) => { const x = (Array.isArray(by[lg]) ? by[lg] : []).find((r) => r && r.name && r.line && /^[WLDT] /.test(r.result || "") && still.indexOf(String(r.ev)) < 0); if (x) stars.push({ lg, id: String(x.id || ""), ev: String(x.ev || ""), name: x.name, team: x.teamName || x.team, line: String(x.line).replace(/ \+\/-/g, "").split(" · ").slice(0, 5).join(" · "), result: x.result, opp: x.opp || "" }); });
  return { games, stars: stars.slice(0, 5), more: fin.slice(14, 40).map((g) => ({ league: NAMES[g.lg] || g.lg, result: resultOf(g) })), finals: fin.length };
}

export function recapPrompt(p, rules) {
  const f = JSON.parse(p.facts), day = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date(p.date + "T12:00:00Z"));
  const show = { games: f.games.map(({ ev, ac, hc, loc, start, as, hs, ...g }) => g), stars: f.stars.map(({ id, ev, ...s }) => s), more: f.more };
  return `You're writing the day recap for Slate, a sports fan's app: a short look back at the day in sports, the same for every person, read that night or the next morning. The day was ${day}. Every game below is over.
Facts (JSON): "games" are the day's biggest finished games, biggest first, each with a number "g", its league, the "result" (always right: who won and the final score), "how" it ended, ranks ("ak", "hk", 0 = unranked), the "event" when it has a name, ESPN's headline ("espn") and opening sentence ("story"), and each team's statistical leader. "stars" are the best individual games of the day, one a league. "more" are other results. Facts: ${JSON.stringify(show)}
${rules}
You have no web search here: everything must come from the facts above. Never add a play, a quote, a streak, a reason, a playoff consequence or any background the facts do not state, and never count or add anything up yourself (no "three upsets", no margins, no totals), never say a team is unbeaten, or how its season has gone, that a play came late or early, or what time of day a game was played (no "big night"), unless the facts say so. Copy every score and stat exactly. Write in the past tense, except the title, which is in the present tense like a headline. Never say "today", "tonight", "yesterday" or "last night": it is read on both days. Give a name in full the first time. Never write a rank or a seed ("No. 6 Miami", "sixth-ranked", "ranked"): the card shows each team's rank.
Answer with only this JSON inside <json></json> tags:
{"title": "a headline for the day, 5-10 words, in sentence case (only the first word and names capitalized), naming its biggest result or performance", "text": "two or three sentences, 35-60 words: the day in short. Lead with what mattered most, then the next thing worth knowing, from another league when there is one", "games": [{"g": 1, "text": "one sentence, 15-28 words: how it was won, who decided it or what it means. The card already shows the teams and the final score, so do not repeat the score"}]}
games: the ${Math.min(5, f.games.length)} most worth knowing about, most important first, from more than one league when more than one played; leave out any game the facts say too little about. Inside the JSON strings, never use double quotation marks.`;
}

// ---------- the check: a sentence that says something the facts don't is left out ----------
const WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const BEAT = "(?:beats?|beating|defeat(?:s|ed|ing)?|top(?:s|ped|ping)?|edge[sd]?|edging|rout(?:s|ed|ing)?|down(?:s|ed|ing)?|past|over|upset(?:s|ting)?|stun(?:s|ned|ning)?|hold(?:s|ing)? off|held off|outlast(?:s|ed|ing)?|knock(?:s|ed|ing)? (?:off|out)|blow(?:s|ing)? out|blew out|rall(?:y|ies|ied) past|eliminat(?:es|ed|ing)|handle[sd]?|crush(?:es|ed|ing)?|shut(?:s|ting)? out|sank|sinks?|thump(?:s|ed)?)";
const LOST = "(?:los(?:es|t|ing) to|f(?:alls?|ell|alling) to)";
const HOLLOW = /\b(today|tonight|yesterday|last night|the facts|on paper|this recap)\b/i;
const FREE = /^(League|Ten|East|West|North|South|Conference|Cup|Bowl|Playoffs?|Championship|Division|State|Football|Basketball|Hockey|Soccer|Saturday|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|December|January|February|March|April|May|June|July|August|September|October|November|Eve|Day)$/;
const PERFECT = /\b(unbeaten|undefeated|perfect (season|start|record))\b/i;
const CLAIMS = [[PERFECT], [/\b(mornings?|afternoons?|evenings?|nights?)\b/i], [/\bwinless\b/i], [/\bregular season\b/i], [/\b(season|career)[- ](high|best)\b/i], [/\b(late|in the final (seconds|minutes?|moments))\b/i], [/\b(buzzer|walk-?off|last-second)\b/i], [/\b(comeback|c(?:ame|ome|omes|oming) from behind|rall(y|ied|ies))\b/i], [/\b(first|only) time\b/i], [/\b(record|history|historic)\b/i]];
const words = (g) => [...new Set([g.away, g.home].concat(g.loc || []))].filter(Boolean);
const sides = (g) => ({ a: [...new Set([g.away, (g.loc || [])[0], (g.loc || [])[1]])].filter(Boolean), h: [...new Set([g.home, (g.loc || [])[2], (g.loc || [])[3]])].filter(Boolean) });
const has = (s, names) => names.some((n) => new RegExp("(^|[^\\w])" + esc(n) + "(?![\\w])").test(s));

// why a sentence can't stand, or "". gs: the games it may be about; stars: the day's best players
export function wrongLine(s, gs, stars) {
  if (HOLLOW.test(s)) return "words that depend on the day it's read"; if (vagueStakes(s)) return "stakes with no name";
  const about = gs.filter((g) => has(s, words(g))), use = about.length ? about : gs, st = stars.filter((x) => use.some((g) => g.ev === x.ev) || s.indexOf(x.name) >= 0);
  const blob = JSON.stringify([use.map(({ ev, start, ac, hc, g, ...o }) => o), st.map(({ id, ev, ...o }) => o)]);
  // every score, record or shooting line ("35-18") must be one in the facts, either way round; then every other number, in digits or words
  const pairs = s.match(/\b\d+(?:-\d+)+\b/g) || [];
  for (const q of pairs) { const r = q.split("-").reverse().join("-"); if (!new RegExp("(^|[^\\d-])(" + q + "|" + r + ")(?![\\d-])").test(blob)) return "a score or record that isn't in the facts: " + q; }
  const nums = (s.replace(/\b\d+(?:-\d+)+\b/g, " ").match(/\d+(?:\.\d+)?/g) || []);
  for (const n of nums) if (!new RegExp("(^|[^\\d.])" + esc(n) + "(?!\\.?\\d)").test(blob)) return "a number that isn't in the facts: " + n;
  for (const w of s.toLowerCase().match(/[a-z]+/g) || []) if (WORDS[w] && !new RegExp("\\b(" + w + "|" + WORDS[w] + "(st|nd|rd|th)?)\\b", "i").test(blob)) return "a number that isn't in the facts: " + w;
  // what a season or a finish is called: only when ESPN says it (Dec 30: "finished the regular season unbeaten at 14-0", which counted the bowl win)
  for (const [w, ok] of CLAIMS) if (w.test(s) && !(ok || w).test(blob)) return "a claim that isn't in the facts: " + s.match(w)[0];
  for (const g of use) {   // the winner the wrong way round
    const w = won(g); if (!w) continue; const sd = sides(g), any = (l) => "(?:" + l.map(esc).join("|") + ")", W = any(sd[w]), L = any(sd[w === "a" ? "h" : "a"]);
    if (new RegExp("\\b" + L + "\\b[^.;,]{0,40}\\b" + BEAT + "\\s(?:the |No\\. \\d+ |\\w+-ranked )*" + W + "\\b", "i").test(s) || new RegExp("\\b" + W + "\\b[^.;,]{0,30}\\b" + LOST + "\\s(?:the |No\\. \\d+ |\\w+-ranked )*" + L + "\\b", "i").test(s)) return "the wrong winner: " + g.result;
  }
  // a name the facts don't have: two capitalized words in a row whose last one appears nowhere
  for (const m of s.matchAll(/(?<![\w.])[A-Z][\w'\u2019.-]+ (?=([A-Z][\w'\u2019-]+))/g)) { const n = m[1].replace(/['\u2019]s?$/, ""); if (!FREE.test(n) && blob.toLowerCase().indexOf(n.toLowerCase()) < 0) return "a name that isn't in the facts: " + m[0] + m[1]; }
  const teams = use.flatMap((g) => { const sd = sides(g); return [{ key: g.aa, names: sd.a }, { key: g.ha, names: sd.h }]; }), players = {};
  use.forEach((g) => (g.leaders || []).forEach((l) => { const m = /^([^:]+): (\D+?) \d/.exec(l); if (m) players[m[2].trim()] = m[1]; }));
  return wrongTeamLine(s, teams, players) || "";
}

// ESPN's headlines and its scoreboard can give a team two different ranks (Miami, Dec 30: "No. 6" and 7), and DJ's rule is a small number
// beside the team, never "No. 6 Miami": ranks stay on the card
const noRank = (t) => String(t || "").replace(/\b(?:No\. ?\d{1,2}|[Nn]umber \d{1,2}|(?:\d{1,2}(?:st|nd|rd|th)|[A-Za-z]+(?:th|st|nd|rd))-(?:ranked|seeded)) (?=[A-Z])/g, "").replace(/(^|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
// the headline when Slate's own can't be used: "Utah beats Miami, 35-18"
function plainTitle(g) { const l = g.loc || [], w = won(g), a = l[0] || g.away, h = l[2] || g.home; return w === "a" ? `${a} beats ${h}, ${g.as}-${g.hs}` : w ? `${h} beats ${a}, ${g.hs}-${g.as}` : `${h} and ${a} finish level, ${g.hs}-${g.as}`; }
// Claude's answer -> the document to save, or null when too little is left. dropped: what was left out and why
export function checkRecap(ans, facts, date, at) {
  const dropped = [], keep = (t, gs) => sentences(noRank(cleanText(t, true))).filter((s) => { const why = wrongLine(s, gs, facts.stars); if (why) dropped.push(why + " | " + s); return !why; }).join(" ").trim().replace(/^(?:Elsewhere|Meanwhile|Also|Then),? (\w)/, (m, c) => c.toUpperCase());   // a sentence left on its own doesn't open with "Elsewhere"
  const games = [], seen = {};
  (Array.isArray(ans.games) ? ans.games : []).slice(0, 6).forEach((x) => {
    const g = facts.games.find((y) => y.g === Number((x || {}).g)); if (!g || seen[g.ev]) return; seen[g.ev] = 1;
    const o = { text: keep(x.text, [g]) }; ["ev", "lg", "away", "home", "aa", "ha", "ac", "hc", "as", "hs", "ak", "hk", "start", "how", "event"].forEach((k) => { if (g[k] !== undefined) o[k] = g[k]; }); if (o.text) games.push(o);
  });
  const text = keep(ans.text, facts.games); let title = noRank(String(ans.title || "")).trim().replace(/\.$/, "");
  const bad = !title || title.length > 90 ? "no usable title" : wrongLine(title, facts.games, facts.stars);
  if (bad) { dropped.push(bad + " | " + title); title = plainTitle(facts.games[0]); }
  if (!text) return { doc: null, dropped };
  return { doc: { v: V, date, at, title, text, games, stars: facts.stars, finals: facts.finals, writing: null, fc: dropped.slice(0, 20) }, dropped };
}
