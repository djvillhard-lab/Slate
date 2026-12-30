// Slate's analysis for hockey (4.7.0; DJ, Dec 29, 2026: "Add new hockey live feed and analysis for everyone"): the hockey half of worker/read.js.
// ESPN's summary turned into plays, the moments worth a line, the numbers Claude is given, and the predictions with how each is marked.
// ESPN's play clock counts up from the start of a period; everything here is turned into time left, like the score bar.
import { avgOf, open2, agrees } from "./read-past.js";

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const secs = (c) => { const m = /^(\d+):(\d+)/.exec(String(c || "")); return m ? +m[1] * 60 + +m[2] : 0; };
const mmss = (s) => Math.floor(s / 60) + ":" + ("0" + Math.round(s % 60)).slice(-2);
const count = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
const int = (v) => { const n = parseInt(v, 10); return isNaN(n) ? -1 : n; };
const ORD = ["", "1st", "2nd", "3rd"], perN = (n) => (n > 3 ? "overtime" : ORD[n] + " period");

export function hockeyGame(sum) {
  const comp = (((sum || {}).header || {}).competitions || [])[0] || {}, st = comp.status || {}, ty = st.type || {}, teams = {}, sides = {}, names = {}, box = {}, tbox = {}, final = {};
  const playoffs = Number((((sum || {}).header || {}).season || {}).type) === 3;
  for (const c of comp.competitors || []) { const t = c.team || {}, id = String(t.id || c.id || ""); teams[id] = { id, name: clean(t.name || t.shortDisplayName || t.displayName), city: clean(t.location), home: c.homeAway === "home" }; sides[c.homeAway] = id; final[c.homeAway] = Number(c.score) || 0; }
  for (const t of (sum.boxscore || {}).players || []) for (const g of t.statistics || []) for (const a of g.athletes || []) {
    const id = String((a.athlete || {}).id || ""), v = {}; if (!id) continue; (g.keys || []).forEach((k, i) => { v[k] = (a.stats || [])[i]; });
    names[id] = { id, name: clean(a.athlete.displayName), tid: String((t.team || {}).id || ""), goalie: /goal/i.test(g.name || ""), ytd: int(v.ytdGoals) }; if (!sum.cut) box[id] = v;
  }
  if (!sum.cut) for (const t of (sum.boxscore || {}).teams || []) { const v = tbox[String((t.team || {}).id || "")] = {}; for (const x of t.statistics || []) v[x.name] = int(x.displayValue); }
  const seen = new Set(), plays = [];
  for (const p of (sum || {}).plays || []) {
    const id = String(p.id || p.sequenceNumber || ""); if (!id || seen.has(id)) continue; seen.add(id);
    const kt = clean((p.type || {}).text), t = clean(p.text), per = Number((p.period || {}).number) || 0, len = per > 3 && !playoffs ? 300 : 1200, at = secs((p.clock || {}).displayValue), L = plays[plays.length - 1], who = (k) => (p.participants || []).filter((q) => q.type === k).map((q) => String((q.athlete || {}).id || ""));
    const x = { i: plays.length, id, t, kt, per, left: Math.max(0, len - at), T: per * 1200 - 1200 + at, wall: Date.parse(p.wallclock) || 0, away: p.awayScore != null ? Number(p.awayScore) : L ? L.away : 0, home: p.homeScore != null ? Number(p.homeScore) : L ? L.home : 0, tid: String((p.team || {}).id || ""), str: clean((p.strength || {}).abbreviation) };
    x.kind = kt === "Goal" ? "goal" : kt === "Shot" ? "shot" : kt === "Missed" ? "miss" : kt === "Blocked" ? "block" : kt === "Hit" ? "hit" : kt === "Giveaway" ? "give" : kt === "Takeaway" ? "take" : kt === "Face Off" ? "fo" : /^(Period End|End of Game|Shootout End)$/.test(kt) ? "end" : kt === "Period Start" ? "start"
      : kt === "Stoppage" ? (/^TV Timeout/i.test(t) ? "tv" : /^Timeout/i.test(t) ? "time" : /^Injury/i.test(t) ? "hurt" : /challenge|- (no )?goal$/i.test(t) ? "look" : "stop") : p.participants && p.participants.length ? "pen" : "other";
    x.aid = who(x.kind === "goal" ? "scorer" : "shooter")[0] || ""; x.ast = who("assister"); x.saver = who("saver")[0] || ""; x.lead = x.home - x.away; x.sog = x.kind === "goal" || x.kind === "shot";
    // goals in ESPN's text: "Tyler Bertuzzi Goal (8) Snap Shot, assists: ..."
    plays.push(x);
  }
  return { sport: "hockey", teams, sides, names, box, tbox, final, plays, playoffs, live: ty.state === "in", over: ty.state === "post", brk: /intermission|^end of|delay/i.test(clean(ty.shortDetail || ty.detail)) };
}
// the same summary as it stood after its first n plays (tuning on finished games)
export function hockeyCut(sum, n) {
  const plays = (sum.plays || []).slice(0, n), h = JSON.parse(JSON.stringify(sum.header)), last = plays[plays.length - 1] || {};
  h.competitions[0].status = { period: (last.period || {}).number, type: { state: "in", shortDetail: /^Period End/i.test((last.type || {}).text || "") ? "End of period" : "" } };
  return Object.assign({}, sum, { cut: true, header: h, plays });
}

// ---- the predictions, and how each is marked: 1 right, -1 wrong, 0 no result, null still open ----
// g1, g2, tie and out run to the end of the period they were made in; the rest to the end of the game (LONG)
const LONG = /^(next|win|by2|by3|tot|sog|goal|pt|sv):/;
const side = (G, s) => (G.teams[G.sides[s]] || {}).name || "", other = (s) => (s === "home" ? "away" : "home");
export function hockeySay(G, rd) {
  const [k, a, n] = String(rd.call || "").split(":"), p = G.plays.find((x) => x.id === rd.pid), e = p ? (p.per > 3 ? "overtime" : "the " + perN(p.per)) + " ends" : "", who = (G.names[a] || {}).name; if (!p) return "";
  return { next: `The ${side(G, a)} score the next goal`, g1: `A goal before ${e}`, g2: `Two more goals before ${e}`, tie: `The ${side(G, a)} pull even before ${e}`, out: `The ${side(G, a)} outshoot the ${side(G, other(a))} the rest of ${e.replace(/ ends$/, "")}`, win: `The ${side(G, a)} come back and win`,
    by2: `The ${side(G, a)} win by 2 or more`, by3: `The ${side(G, a)} win by 3 or more`, tot: `This game gets to ${a} goals`, sog: `The ${side(G, a)} reach ${n} shots on goal`, goal: `${who} scores a goal before this one is over`, pt: +n === 1 ? `${who} gets a goal or an assist` : `${who} finishes with ${n} points or more`, sv: `${who} reaches ${n} saves` }[k] || "";
}
// a player's numbers today, counted from the plays; ESPN's box score, when there is one, has the last word
export function skater(G, id) {
  const o = { g: 0, a: 0, s: 0 }; G.plays.forEach((x) => { if (x.kind === "goal" && x.per <= (G.playoffs ? 99 : 4)) { if (x.aid === id) o.g++; if (x.ast.includes(id)) o.a++; } if (x.sog && x.aid === id) o.s++; });
  const b = G.box[id]; if (b) for (const [k, n] of [["g", "goals"], ["a", "assists"], ["s", "shotsTotal"]]) if (int(b[n]) >= 0) o[k] = int(b[n]); o.p = o.g + o.a; return o;
}
const saves = (G, id) => { const b = G.box[id]; return b && int(b.saves) >= 0 ? int(b.saves) : G.plays.filter((x) => x.kind === "shot" && x.saver === id).length; };
const sog = (P, tid) => P.filter((x) => x.sog && x.tid === tid).length;
// which team a prediction is good for, and what it's about (agrees in read-past.js). A skater's goal or point takes no side
const hockeyView = (call) => { const [k, a] = String(call).split(":"), idea = /^(next|tie|win|by2|by3)$/.test(k) ? "score" : /^(sog|out|sv)$/.test(k) ? "shots" : /^(g1|g2|tot)$/.test(k) ? "goals" : ""; return { side: idea && !/^(sv|g1|g2|tot)$/.test(k) ? a : "", idea, long: /^(win|by2|by3|sog|sv|tot)$/.test(k) }; };
export function hockeyMark(G, rd) {
  if (!rd.call) return null;
  const [k, a, n] = String(rd.call).split(":"), i = G.plays.findIndex((x) => x.id === rd.pid), none = G.over ? { r: 0, pid: "" } : null; if (i < 0) return none;
  const p = G.plays[i], P = G.plays, L = P[P.length - 1], later = P.slice(i + 1), q = later.filter((x) => x.per === p.per), ended = q.find((x) => x.kind === "end") || later.find((x) => x.per > p.per), end = q[q.length - 1] || p, sg = a === "home" ? 1 : -1, goals = later.filter((x) => x.kind === "goal");
  let hit = null;   // which way, and the play that settles it
  if (k === "next") hit = goals[0] ? [goals[0].tid === G.sides[a] ? 1 : -1, goals[0]] : G.over ? [-1, L] : null;
  else if (/^(win|by2|by3)$/.test(k)) { if (!G.over) return null; const m = (G.final.home - G.final.away) * sg; return { r: m >= (k === "win" ? 1 : +k[2]) ? 1 : -1, pid: L.id }; }
  else if (k === "tot") { const x = goals.find((y) => y.away + y.home >= +a); hit = x ? [1, x] : G.over ? [G.final.home + G.final.away >= +a ? 1 : -1, L] : null; }
  else if (k === "sog") { const own = P.filter((x) => x.sog && x.tid === G.sides[a]), x = own[+n - 1]; hit = x ? [1, x] : G.over ? [-1, L] : null; }
  else if (k === "goal") { const x = goals.find((y) => y.aid === a); hit = x ? [1, x] : G.over ? [-1, L] : null; }
  else if (k === "pt") hit = skater(G, a).p >= +n ? [1, P.filter((y) => y.kind === "goal" && (y.aid === a || y.ast.includes(a)))[+n - 1] || L] : G.over ? [-1, L] : null;
  else if (k === "sv") hit = saves(G, a) >= +n ? [1, P.filter((y) => y.kind === "shot" && y.saver === a)[+n - 1] || L] : G.over ? [-1, L] : null;
  else {
    const g = q.filter((x) => x.kind === "goal"), x = k === "g1" ? g[0] : k === "g2" ? g[1] : k === "tie" ? g.find((y) => y.lead * sg >= 0) : null;
    if (k === "out") { if (ended || G.over) { const d = sog(q, G.sides[a]) - sog(q, G.sides[other(a)]); hit = [d ? (d > 0 ? 1 : -1) : 0, end]; } } else hit = x ? [1, x] : ended || G.over ? [-1, end] : null;
  }
  if (!hit) return none;
  // fair play: a prediction settled by a play from before the line was written counts for nothing, right or wrong
  return { r: hit[1].wall && rd.at && hit[1].wall < Date.parse(rd.at) ? 0 : hit[0], pid: hit[1].id };
}

// who has been in net: the last goalie to make a save for each team, else the one with ESPN's minutes
const goalieOf = (G, tid) => { const x = G.plays.filter((y) => y.kind === "shot" && y.saver && (G.names[y.saver] || {}).tid === tid).pop(); return x ? x.saver : ""; };
// the players worth looking up: both goalies, whoever has a point today, then each team's top goal scorers this season
export function hockeyStars(G) {
  const T = [G.sides.away, G.sides.home], out = [], put = (id) => { if (id && G.names[id] && !out.includes(id)) out.push(id); }; T.forEach((t) => put(goalieOf(G, t)));
  const pts = {}; G.plays.forEach((x) => { if (x.kind === "goal") [x.aid, ...x.ast].forEach((id) => { pts[id] = (pts[id] || 0) + (id === x.aid ? 1.5 : 1); }); }); Object.keys(pts).sort((a, b) => pts[b] - pts[a]).slice(0, 4).forEach(put);
  for (let k = 0; k < 2; k++) T.forEach((t) => put((Object.values(G.names).filter((p) => p.tid === t && !p.goalie).sort((a, b) => b.ytd - a.ytd)[k] || {}).id));
  return out.slice(0, 12);
}

// ---- is there something to say? ----
// Like basketball: at most 3 lines a period (1 in overtime), at a turn in the game, plus one in a long stoppage (a TV timeout, a timeout, a review, an intermission)
const STILL = 100000, QUIET = /^(fo|stop|other|start)$/;
function hockeyStop(G, L, now) {
  const q = G.plays.filter((x) => x.kind !== "other").pop() || L;
  if (q.kind === "end") return L.per === 3 ? "the end of regulation, with overtime to come" : L.per > 3 ? "the end of an overtime period" : "the end of the " + perN(L.per);
  return /^(tv|time|hurt|look)$/.test(q.kind) ? (q.kind === "look" ? "a video review" : q.kind === "hurt" ? "a long stoppage" : "a timeout") : L.wall > 0 && now - L.wall >= STILL && now - L.wall < 25 * 60000 ? "a long stoppage" : "";
}
// a penalty that puts one team a man down: not a fight, a misconduct, or one for each team at the same moment
const manDown = (P, x) => x.kind === "pen" && !/fight|misconduct|instigator/i.test(x.kt) && !P.some((y) => y !== x && y.kind === "pen" && y.per === x.per && y.left === x.left && y.tid !== x.tid && !/fight|misconduct/i.test(y.kt));
export function hockeyMoment(G, reads, now) {
  const P = G.plays, L = P[P.length - 1], last = reads[reads.length - 1], said = reads.filter((x) => x.text).pop(); if (!G.live || !L || (L.per > 4 && !G.playoffs)) return null;
  const gap = Math.abs(L.lead), stop = hockeyStop(G, L, now), had = reads.filter((x) => x.stop).pop(), moved = (x) => P.slice(P.findIndex((y) => y.id === x.pid) + 1).some((y) => /^(shot|goal|miss|block|hit|give|take)$/.test(y.kind));
  const settled = (L.per >= 3 && (gap >= 5 || (L.left < 600 && gap >= 4) || (L.left < 240 && gap >= 3) || (L.left < 30 && gap > 0))) || (L.per > 3 && L.kind === "end" && gap > 0);
  if (settled) return null;
  if (stop && P.length >= 25 && !(L.per > 3 && !G.playoffs && L.kind === "end") && !(had && !moved(had)) && !reads.some((x) => x.pid === L.id && x.text) && !(said && now - Date.parse(said.at) < (/^the end of/.test(stop) ? 45000 : 210000))) return { why: stop, stop: 1, poss: "p" + L.per, pid: L.id };
  if (G.brk || L.kind === "end" || L.left < 40) return null;
  const max = L.per > 3 ? 1 : 3, yes = (why) => ({ why, poss: "p" + L.per, pid: L.id }), mine = reads.filter((x) => x.poss === "p" + L.per && !x.stop); if (mine.filter((x) => x.text).length >= max || mine.length >= max * 3) return null;
  const from = last ? P.findIndex((x) => x.id === last.pid) : -1, was = P[from], news = P.slice(from + 1); if (!news.some((x) => !QUIET.test(x.kind)) || (last && now - Date.parse(last.at) < 60000)) return null;
  const s = said && P.find((x) => x.id === said.pid), start = P.find((x) => x.per === L.per), gone = L.T - (was && was.per === L.per ? was.T : start.T), dry = L.T - (s && s.per === L.per ? s.T : start.T);
  if (news.some((x) => x.kind === "goal" && L.T - x.T <= 60) && (dry >= 60 || !s)) return yes("a goal was just scored");
  if (dry >= 120 && P.slice(-4).some((x) => news.includes(x) && manDown(P, x))) return yes("a power play is starting");
  if (L.per > 1 && !mine.length && !(said && said.stop && was === s) && gone >= 75 && gone < 300) return yes("a new period is under way");
  // a try that ended quiet doesn't start the wait over
  return dry >= 270 && gone >= (last && last.text ? 270 : 90) ? yes("a long stretch") : null;
}

// ---- how likely ----
// Checked on 96 finished games (Dec 2026): used only to choose which predictions to offer, never shown
const pois = (mu, n) => { let s = 0, t = Math.exp(-mu); for (let k = 0; k < n; k++) { s += t; t *= mu / (k + 1); } return 1 - s; };
const phi = (z) => .5 * (1 + Math.sign(z) * Math.sqrt(1 - Math.exp(-2 * z * z / Math.PI)));
const PACE = (need, min) => (min < 6 ? 0 : Math.max(0, Math.min(.95, .65 - (need / min * 60 - 25) * .045)));   // a team's shots: how fast they'd have to come from here

// ---- what Claude is given ----
export function hockeyFacts(G, reads, last, past, stop) {
  const PT = (past || {}).teams || {}, PP = (past || {}).players || {}, P = G.plays, L = P[P.length - 1], A = G.teams[G.sides.away], H = G.teams[G.sides.home]; if (!A || !H || !L) return null;
  const f = [], calls = [], add = (s) => f.push(s), T = [A, H], here = P.filter((x) => x.per === L.per), lead = Math.abs(L.lead), up = L.lead > 0 ? H : A, down = L.lead > 0 ? A : H, us = up.home ? "home" : "away", them = other(us), per = perN(L.per), done = L.per * 1200 - 1200 >= 0 ? L.T : 0;
  add(`Score: ${A.name} ${L.away}, ${H.name} ${L.home}. ${L.kind === "end" ? "The " + per + " is over." : mmss(L.left) + " left in " + (L.per > 3 ? "" : "the ") + per + "."}${lead ? ` The ${up.name} lead by ${lead}.` : " The game is tied."}`);
  if (stop) add(`Play is stopped: ${stop}.`);
  const talk = P.filter((x) => /^(goal|shot|miss|block|pen)$/.test(x.kind)).slice(-4); if (talk.length) add(`The latest shots, goals and penalties, oldest first: ${talk.map((x) => x.t.replace(/\.$/, "") + ` (${(G.teams[x.tid] || {}).name || ""})`).join("; ")}.`);
  const act = P.filter((x) => x.tid && /^(shot|goal|miss|block|hit|fo|give|take)$/.test(x.kind)).pop(), lp = P.filter((x) => manDown(P, x)).pop(), fresh = lp && lp.per === L.per && L.T - lp.T <= 120 && !P.some((x) => x.i > lp.i && x.kind === "goal");
  const pp = fresh && (lp.i > (act || lp).i - 1 || /power-play|short-handed/.test(act.str)) ? T.find((t) => t.id !== lp.tid) : null; if (pp) add(`The ${pp.name} are on a power play, started with ${mmss(lp.left)} left in the ${per}: ${lp.t}.`);
  const base = f.length;

  // shots: the game, this period, the last 6 minutes, and how long since each team's last one
  const S = T.map((t) => sog(P, t.id)), s0 = T.map((t) => sog(here, t.id)), w6 = here.filter((x) => x.T >= L.T - 360), s6 = T.map((t) => sog(w6, t.id)), gone = L.T - (here[0] || L).T;
  add(`Shots on goal: ${A.name} ${S[0]}, ${H.name} ${S[1]}.${T.map((t) => ((PT[t.id] || {}).sog ? ` The ${t.name} average ${Math.round(PT[t.id].sog)} a game this season.` : "")).join("")}`);
  if (L.per > 1 && gone >= 240) add(`Shots on goal in this period: ${A.name} ${s0[0]}, ${H.name} ${s0[1]}.`);
  if (gone >= 480 && Math.abs(s6[0] - s6[1]) >= 4) add(`Shots on goal in the last 6 minutes: ${A.name} ${s6[0]}, ${H.name} ${s6[1]}.`);
  T.forEach((t) => { const x = P.filter((y) => y.sog && y.tid === t.id).pop(); if (x && x.per === L.per && L.T - x.T >= 300) add(`The ${t.name} have gone ${mmss(L.T - x.T)} without a shot on goal.`); });
  T.forEach((t) => { const x = P.filter((y) => y.kind === "miss" && y.tid === t.id && /post|off (the )?crossbar/i.test(y.t)); if (x.length) add(`${t.name} shots off the post or crossbar: ${x.length} (${x.map((y) => (G.names[y.aid] || {}).name || y.t).join(", ")}).`); });
  // goals
  const goals = P.filter((x) => x.kind === "goal" && x.per <= (G.playoffs ? 99 : 4)), nm = (id) => (G.names[id] || {}).name || "";
  if (goals.length) add(`Goals so far, first to last: ${goals.map((x) => `${nm(x.aid) || x.t} (${(G.teams[x.tid] || {}).name}, ${x.per > 3 ? "overtime" : ORD[x.per]}${x.str === "power-play" ? ", power play" : x.str === "short-handed" ? ", shorthanded" : x.str === "empty-net" ? ", empty net" : ""})`).join(", ")}.`);
  let run = 0; while (run < goals.length && goals[goals.length - 1 - run].tid === goals[goals.length - 1].tid) run++; if (run >= 2 && run < goals.length) add(`The ${G.teams[goals[goals.length - 1].tid].name} have scored the last ${run} goals.`);
  const top = { home: 0, away: 0 }; goals.forEach((x) => { top.home = Math.max(top.home, x.lead); top.away = Math.max(top.away, -x.lead); }); for (const s of ["home", "away"]) if (top[s] >= 2 && (L.lead * (s === "home" ? 1 : -1)) <= top[s] - 2) add(`The ${side(G, s)} led by ${top[s]} earlier.`);
  if (goals.length && L.T - goals[goals.length - 1].T >= 1200) add(`No goals in the last ${Math.floor((L.T - goals[goals.length - 1].T) / 60)} minutes of play.`); else if (!goals.length && L.T >= 900) add(`No goals yet, ${Math.floor(L.T / 60)} minutes in.`);
  // teams: the season, power plays, faceoffs, hits, giveaways, blocks
  T.forEach((t) => { const p = PT[t.id] || {}; if (p.gf && p.ga) add(`${t.name} this season: ${p.gf} goals scored and ${Math.round(p.ga * 10) / 10} allowed a game.`); });
  T.forEach((t) => { const b = G.tbox[t.id] || {}, g = goals.filter((x) => x.tid === t.id && x.str === "power-play").length, n = b.powerPlayOpportunities; if (n >= 2) add(`${t.name} power play today: ${Math.max(g, b.powerPlayGoals)} for ${n}.${pp === t ? " That count may include the one going on now." : ""}`); });
  const by = (t, k) => P.filter((x) => x.kind === k && x.tid === t.id).length, pair = (k) => T.map((t) => by(t, k)), diff = (label, k, min, d) => { const v = pair(k); if (v[0] + v[1] >= min && Math.abs(v[0] - v[1]) >= d) add(`${label}: ${A.name} ${v[0]}, ${H.name} ${v[1]}.`); };
  diff("Faceoffs won", "fo", 20, 8); diff("Hits", "hit", 16, 7); diff("Giveaways", "give", 10, 5);
  // goalies
  T.forEach((t) => { const id = goalieOf(G, t.id), q = PP[id], opp = T.find((x) => x !== t); if (!id) return; const sv = saves(G, id), ga = goals.filter((x) => x.tid === opp.id && x.str !== "empty-net").length, a = avgOf(q, "sv"), g = ((q || {}).ga || []).slice(0, 3);
    if (sv >= 5) add(`${nm(id)} (${t.name}), goalie: ${count(sv, "save")} so far; the ${t.name} have allowed ${count(ga, "goal")}.${a != null ? ` He makes ${Math.round(a)} saves in a usual game this season; goals allowed in the last 3: ${g.join(", ")}.` : ""}`); });
  // skaters: who has points or shots today, and the season's scorers who have been quiet
  const ids = [...new Set([...goals.flatMap((x) => [x.aid, ...x.ast]), ...P.filter((x) => x.sog).map((x) => x.aid), ...hockeyStars(G)])].filter((id) => G.names[id] && !G.names[id].goalie), line = ids.map((id) => Object.assign({ id, q: PP[id] }, skater(G, id)));
  const szn = (o) => { const q = o.q; if (!q || q.g < 5 || !q.pts || !q.gl) return ""; const n = q.pts.length, l5 = q.pts.slice(0, 5), g5 = q.gl.slice(0, 5); const sum = (a) => a.reduce((x, y) => x + y, 0), gp = (a, b) => `${count(sum(a), "goal")} and ${count(sum(b), "point")}`; return ` Before today: ${gp(q.gl, q.pts)} in his last ${n} games; ${gp(g5, l5)} in his last 5.`; };
  const say = (o) => add(`${nm(o.id)} (${G.teams[G.names[o.id].tid].name}): ${count(o.g, "goal")}, ${count(o.a, "assist")}, ${count(o.s, "shot")} on goal.${szn(o)}`);
  const busy = line.filter((o) => o.p >= 2 || o.g || o.s >= 3).sort((a, b) => b.p * 3 + b.g + b.s * .5 - a.p * 3 - a.g - a.s * .5).slice(0, 5); busy.forEach(say);
  if (L.T >= 1500) line.filter((o) => !busy.includes(o) && !o.p && o.q && (avgOf(o.q, "pts") || 0) >= .7).slice(0, 2).forEach(say);

  // the predictions on offer: only ones that came true between about 3 and 6 times in 10 from this kind of spot on finished games
  const was = (reads || []).filter((x) => x.call), open = new Set(was.filter((x) => !x.res).map((x) => x.call)), kind = (x) => x.split(":")[0], period = new Set(was.filter((x) => x.poss === "p" + L.per && !LONG.test(x.call)).map((x) => kind(x.call))), longs = new Set(was.filter((x) => LONG.test(x.call)).map((x) => (kind(x.call) === "next" ? (x.res ? "" : "next") : x.call))), min = Math.max(0, 3600 - L.T) / 60, left = L.kind === "end" ? 0 : L.left, why = `${L.kind === "end" ? "after the " + per : "with " + mmss(left) + " left in the " + per}`;
  const offer = (id, p, w, lo) => { if (open.size < 4 && (open2(p) || (lo && p >= lo && p <= .6)) && !longs.has(id) && !(kind(id) === "next" && longs.has("next")) && !period.has(kind(id))) calls.push({ id, say: hockeySay(G, { call: id, pid: L.id }), why: w, p }); };
  if (L.per <= 3 && min >= 3) {
    const nx = min >= 40 ? .48 : min >= 20 ? .42 : .37; if (min >= 5) for (const s of ["away", "home"]) if (!(lead >= 3 && s === them) && !(lead >= 2 && min < 15)) offer("next:" + s, nx, "nobody scoring again counts as wrong");
    if (left >= 960) offer("g2", .55, why); else if (left >= 720) offer("g2", .38, why); if (left >= 260 && left < 500) offer("g1", .47, why);
    if (lead === 1 && left >= 480) offer("tie:" + them, left >= 960 ? .43 : left >= 720 ? .4 : .34, `down 1 ${why}`);
    if (lead === 1) { if (min >= 38) offer("win:" + them, .36, `down 1 ${why}`); if (min >= 6) offer("by2:" + us, min >= 20 ? .43 : .33, `up 1 ${why}`); }
    if (lead === 2 && min >= 5) offer("by3:" + us, .55, `up 2 ${why}`);
    const mu = min * .107 + .2, sum = L.away + L.home; for (const n of [8, 7, 6, 5]) if (n - sum >= 2 && open2(pois(mu, n - sum))) { offer("tot:" + n, pois(mu, n - sum), `${sum} so far, ${why}`); break; }
    T.forEach((t, i) => { for (const n of [40, 35, 30]) if (n - S[i] >= 4 && L.T >= 900 && open2(PACE(n - S[i], min))) { offer(`sog:${t.home ? "home" : "away"}:${n}`, PACE(n - S[i], min), `${S[i]} now, ${why}`); break; } });
    if (left >= 480 && Math.abs(S[0] - S[1]) >= 4) { const s = S[0] < S[1] ? "away" : "home"; offer("out:" + s, .42, `outshot ${Math.max(...S)} to ${Math.min(...S)} so far`); }
    let pl = 0; line.slice().sort((a, b) => (avgOf(b.q, "pts") || 0) - (avgOf(a.q, "pts") || 0)).forEach((o) => { const p = avgOf(o.q, "pts"), g = avgOf(o.q, "gl"); if (p == null || pl >= 3 || was.some((x) => x.call.split(":")[1] === o.id)) return; const c = calls.length;
      const pg = pois(g * min / 60, 1) * .78; if (!o.g) offer(`goal:${o.id}`, pg, `no goals today, ${Math.round(g * 12)} in his last 12 games`, .2); const n = o.p + 1, pn = pois(p * min / 60, 1) * (n > 1 ? .9 : 1); if (n <= 4) offer(`pt:${o.id}:${n}`, pn, `${count(o.p, "point")} today, about ${Math.round(p * 10)} every 10 games lately`); if (calls.length > c) pl++; });
    T.forEach((t) => { const id = goalieOf(G, t.id), a = avgOf(PP[id], "sv"); if (a == null || L.T < 900) return; const sv = saves(G, id), mu2 = (a * .6 + sv / (L.T / 3600) * .4) * min / 60; for (const n of [40, 35, 30]) { const pr = phi((mu2 + sv - n + .5) / Math.sqrt(mu2 * 1.6 + 1)) * .85; if (n - sv >= 4 && open2(pr)) { offer(`sv:${id}:${n}`, pr, `${sv} now, about ${Math.round(a)} a game lately`); break; } } });
  }
  const now = was.filter((x) => !x.res), views = now.map((x) => hockeyView(x.call));
  return { sport: "hockey", facts: f, base, calls: calls.filter((c) => agrees(hockeyView(c.id), views, L.per >= 3)), held: now.map((x) => hockeySay(G, x)).filter(Boolean), stop, teams: T, pid: L.id };
}
// the hockey half of the instructions (readPrompt in read.js)
export const HOCKEY_WORDS = {
  game: "hockey",
  why: (F, m) => (m.why === "a long stretch" ? "a few minutes have gone by since the last line" : m.why === "a goal was just scored" ? "a goal was just scored: say what it changes or what led to it, not that it happened" : m.why),
  tips: `- "Shots" here always means shots on goal. More shots does not mean a team is playing better: say what the numbers show, no more.
- Always write the word: "5 shots", "2 goals", "24 saves". A bare "5 in the last 6 minutes" reads like goals. Saves are not shots faced, and not goals allowed.
- Never say who is getting a player the puck, who is tired, or that a team is due.
- A goalie's saves, a scorer's streak or drought, and who has had the puck lately make better lines than faceoffs or hits.
- After a penalty, say what the power play means in this game, only from the facts.`,
  feel: `- "Harlan has 5 goals in his last 5 games, and he already has four shots today."
- "The Comets have not had a shot in over seven minutes, and the lead is only one."
- "Reed has 24 saves and it is still the 2nd period. A usual night for him is 26."
- "The Foxes led by 2 and have been outshot 11 to 2 since."`,
};
