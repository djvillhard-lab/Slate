// Slate's analysis for soccer (DJ, Jan 1, 2027: "Add slate analysis to soccer"): the soccer half of worker/read.js.
// The commentary in ESPN's summary gives the match, the score and the moments worth a line. When there is a moment, ESPN's full feed (every pass, tackle and
// dribble with its spot on the pitch, coreOf) is counted for who is on top, where the attacks come from, who is running it and what a change did.
// Only what had happened by the play the line sits on is ever counted, so a line can't say more than the feed above it has shown.
import { evenScores } from "./read-past.js";

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const count = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
const mins = (s) => count(Math.max(1, Math.round(s / 60)), "minute");
const esc = (w) => w.replace(/[^\w\s]/g, "\\$&");
const HALF = ["", "1st half", "2nd half", "first period of extra time", "second period of extra time"], FROM = [0, 0, 2700, 5400, 6300];
// "45'+3'" -> 2880, so a half's added time counts on
const clockOf = (c) => { const m = /^(\d+)'(?:\+(\d+)'?)?/.exec(clean((c || {}).displayValue)); return m ? (+m[1] + (+m[2] || 0)) * 60 : Number((c || {}).value) || 0; };

export function soccerGame(sum) {
  const comp = (((sum || {}).header || {}).competitions || [])[0] || {}, st = comp.status || {}, ty = st.type || {}, teams = {}, sides = {}, names = {}, final = {}, full = {}, byName = {};
  for (const c of comp.competitors || []) { const t = c.team || {}, id = String(t.id || c.id || ""); teams[id] = { id, name: clean(t.shortDisplayName || t.displayName || t.name), city: clean(t.displayName || t.location), home: c.homeAway === "home" }; full[id] = clean(t.displayName || t.name); sides[c.homeAway] = id; final[c.homeAway] = Number(c.score) || 0; }
  for (const r of (sum || {}).rosters || []) for (const p of r.roster || []) { const a = p.athlete || {}, id = String(a.id || ""), pos = clean((p.position || {}).name); if (!id) continue; names[id] = { id, name: clean(a.displayName || a.fullName), tid: String((r.team || {}).id || ""), goalie: /^goalkeeper/i.test(pos), pos, start: !!p.starter }; byName[names[id].name] = id; }
  const tidOf = (t) => (t && t.id && teams[t.id] ? String(t.id) : Object.keys(full).find((id) => t && full[id] === clean(t.displayName || t.name)) || "");
  const seen = new Set(), plays = [], score = (t) => { const H = new RegExp(esc(full[sides.home] || "-") + " (\\d+)(?: ?\\(\\d+\\))?, " + esc(full[sides.away] || "-") + " (\\d+)").exec(t); return H ? [+H[1], +H[2]] : null; };
  let h = 0, a = 0;
  for (const c of (sum || {}).commentary || []) {
    const p = c.play || {}, id = String(p.id || ""); if (!id || seen.has(id)) continue; seen.add(id);
    const kt = clean((p.type || {}).text), t = clean(p.text || c.text), per = Number((p.period || {}).number) || 1, T = clockOf(p.clock || c.time), L = plays[plays.length - 1];
    const x = { i: plays.length, id, t, kt, per, T, wall: Date.parse(p.wallclock) || 0, tid: tidOf(p.team), who: (p.participants || []).map((q) => String((q.athlete || {}).id || "") || byName[clean((q.athlete || {}).displayName)] || "") };
    x.kind = /^own goal/i.test(kt) ? "own" : /^(goal$|goal - |penalty - scored)/i.test(kt) ? "goal" : /^(shot|penalty - )/i.test(kt) ? "shot" : /^(red card|second yellow)/i.test(kt) ? "red" : /^yellow/i.test(kt) ? "yellow" : /^substitution/i.test(kt) ? "sub" : /^corner/i.test(kt) ? "corner" : /^foul/i.test(kt) ? "foul" : /^offside/i.test(kt) ? "off" : /^(var|deleted)/i.test(kt) ? "var" : /^start delay/i.test(kt) ? "delay" : /^(halftime|end (?!delay))/i.test(kt) ? "end" : /^(kickoff|start (?!delay))/i.test(kt) ? "start" : "other";
    if (per > 4) { if (x.kind !== "end") x.kind = "pens"; }
    if (x.kind === "own") { const o = names[x.who[0]]; if (o) x.tid = Object.keys(teams).find((k) => k !== o.tid) || x.tid; }   // the side it counts for
    const s = /^(goal|own)$/.test(x.kind) ? score(t) : null; if (s) { h = s[0]; a = s[1]; } else if (/^(goal|own)$/.test(x.kind)) { if ((teams[x.tid] || {}).home) h++; else a++; }
    x.home = h; x.away = a; x.lead = h - a; x.on = x.kind === "goal" || /on target|penalty - saved/i.test(kt); x.aid = x.who[0] || ""; x.ast = x.kind === "goal" && /assisted by/i.test(t) ? x.who[1] || "" : ""; x.set = x.kind === "shot" && /assisted by/i.test(t) ? x.who[1] || "" : "";
    x.head = /\bheader\b/i.test(t); x.pen = /^penalty/i.test(kt); x.box = x.pen || /(six yard box|centre of the box|side of the box|close range|inside the box)/i.test(t); x.how = (/(following a (?:corner|fast break|set piece situation)|with a cross|with a through ball)/i.exec(t) || [])[1] || "";
    plays.push(x);
  }
  evenScores(plays).forEach((x) => { x.lead = x.home - x.away; });
  const E = plays[plays.length - 1];
  return { sport: "soccer", teams, sides, names, final, plays, core: null, sum: sum || {}, live: ty.state === "in", over: ty.state === "post", brk: /half ?time|^HT$|delay|suspend/i.test(clean(ty.shortDetail || ty.detail)) || !!E && E.kind === "end",
    ht: /half ?time|^HT$/i.test(clean(ty.shortDetail || ty.detail)),
    even: !E || (E.home === final.home && E.away === final.away) };   // false while the commentary and the score bar disagree: a goal one of them doesn't have yet, or one being taken away
}
// the same summary as it stood after its first n plays (tuning on finished matches)
export function soccerCut(sum, n) {
  let k = 0; const seen = new Set(), out = []; for (const c of sum.commentary || []) { const id = (c.play || {}).id; if (id && !seen.has(id)) { if (k >= n) break; seen.add(id); k++; } out.push(c); }
  const h = JSON.parse(JSON.stringify(sum.header)), part = Object.assign({}, sum, { cut: true, header: h, commentary: out }), G = soccerGame(part), L = G.plays[G.plays.length - 1] || {};
  h.competitions[0].status = { period: L.per, type: { state: "in", shortDetail: L.kind === "end" ? "HT" : "" } }; for (const c of h.competitions[0].competitors) c.score = String(c.homeAway === "home" ? L.home || 0 : L.away || 0); return part;
}
// ESPN's full feed, sent by the phone that asked (154-slates-read.js): ESPN refuses it to Slate's server (403), and the phone has already read it for the feed's own
// lines. Rows of plain numbers only, [id, kind (CORE_TY), 0 home 1 away, player, x, y, x2, y2, seconds, half], so nothing a phone sends can reach Claude as words.
// Checked against the commentary before it counts: same match, known players, as many shots. Cut at the newest play the commentary has.
export const CORE_TY = ["pass", "ball touch", "out", "clear", "throw in", "cross", "take on", "tackle", "aerial", "free kick", "foul", "interception", "save", "goal kick", "blocked pass", "dispossessed", "corner awarded", "shot", "goal", "offside", "claim", "punch", "smother", "keeper sweeper", "other"];
export function coreOf(rows, G) {
  const L = G.plays[G.plays.length - 1]; if (!L || !L.wall || !Array.isArray(rows) || rows.length < 60 || rows.length > 3000) return null;
  const E = [], ids = [G.sides.home, G.sides.away], n = (v) => (typeof v === "number" && v >= 0 && v <= 100 ? v : null), end = rows.findIndex((r) => Array.isArray(r) && String(r[0]) === L.id); let was = 0;
  for (let k = 0; k < rows.length; k++) { const r = rows[k]; if (!Array.isArray(r) || (end >= 0 && k > end)) { if (end >= 0 && k > end) break; continue; }
    const wall = Number(r[8]) * 1000, per = Number(r[9]), aid = String(Number(r[3]) || ""), tid = ids[r[2]] || ""; if (!CORE_TY[r[1]] || !(wall > 0) || !(per >= 1 && per <= 4) || wall > L.wall + 999) continue; was = wall;
    E.push({ id: String(Number(r[0]) || ""), ty: CORE_TY[r[1]], tid, aid: G.names[aid] && G.names[aid].tid === tid ? aid : "", x: n(r[4]), y: n(r[5]), x2: n(r[6]), y2: n(r[7]), wall, per }); }
  const sh = (l) => l.filter((x) => x).length, a = sh(E.map((e) => /^(shot|goal)$/.test(e.ty))), b = sh(G.plays.map((x) => x.per < 5 && /^(shot|goal|own)$/.test(x.kind)));
  return E.length >= 60 && E.some((e) => e.ty === "pass") && Math.abs(a - b) <= 3 && L.wall - was < 300000 ? E : null;
}

const isShot = (x) => x.kind === "shot" || x.kind === "goal", isGoal = (x) => x.kind === "goal" || x.kind === "own";
// what each player has done: shots and goals from the commentary, the rest from the full feed
function tally(G, from) {
  const o = {}, at = (id) => (o[id] = o[id] || { id, sh: 0, on: 0, g: 0, a: 0, set: 0, drib: 0, tk: 0, int: 0, clr: 0, air: 0, box: 0, ball: 0, lost: 0, won: 0, high: 0 }), ok = (x) => !from || (x.wall && x.wall >= from);
  for (const x of G.plays) { if (!ok(x) || x.per > 4) continue; if (isShot(x) && x.aid) { const p = at(x.aid); p.sh++; if (x.on) p.on++; if (x.kind === "goal") p.g++; } if (x.ast) at(x.ast).a++; if (x.ast || x.set) at(x.ast || x.set).set++; if (x.kind === "foul" && x.who[1]) at(x.who[1]).won++; }
  const E = (G.core || []).filter((e) => e.ty !== "corner awarded"); E.forEach((e, i) => {
    if (!ok(e) || !e.aid || e.x == null) return; const p = at(e.aid), q = E[i + 1], r = E[i - 1], own = q && q.tid === e.tid, near = (z) => z && z.tid && z.tid !== e.tid && Math.abs(z.wall - e.wall) <= 2000;
    if (/^(pass|ball touch|take on|cross|shot|goal|free kick|throw in|clear|interception|tackle|dispossessed|goal kick|claim|keeper sweeper)$/.test(e.ty)) p.ball++;
    if (e.ty === "take on") { const beat = (!near(r) && !near(q) && own) || (own && !(r && r.ty === "tackle" && near(r)) && q.ty !== "tackle"); if (beat) p.drib++; else p.lost++; }
    else if (e.ty === "dispossessed") p.lost++; else if (e.ty === "tackle" || e.ty === "interception") { p[e.ty === "tackle" ? "tk" : "int"]++; if (e.x > 50) p.high++; } else if (e.ty === "clear") p.clr++; else if (e.ty === "aerial") p.air++;
    else if (/^(pass|cross|free kick)$/.test(e.ty) && e.x2 >= 83 && e.y2 > 21 && e.y2 < 79 && !(e.x >= 83 && e.y > 21 && e.y < 79) && own && !/^(foul|offside|out|dispossessed)$/.test(q.ty)) p.box++;
  });
  return o;
}
const posWord = (p) => (/^goalkeeper/i.test(p) ? "goalkeeper" : /forward|striker/i.test(p) ? "forward" : /midfield/i.test(p) ? "midfielder" : /defender|back/i.test(p) ? "defender" : "");
export const soccerNums = (G, id) => { const t = (G.tal = G.tal || tally(G))[id]; return G.names[id] ? { sg: t ? t.g : 0, sa: t ? t.a : 0 } : null; };
const weigh = (p) => p.g * 6 + p.a * 4 + p.sh * 1.2 + p.set * 1.5 + p.drib + p.box * .8 + (p.tk + p.int) * .6 + p.high * .6;
export function soccerStars(G) {
  const t = G.tal = G.tal || tally(G), out = [], l = Object.values(t).filter((p) => G.names[p.id] && !G.names[p.id].goalie).sort((a, b) => weigh(b) - weigh(a));
  G.plays.filter((x) => x.kind === "goal").slice(-1).forEach((x) => out.push(x.aid)); for (const k of [G.sides.home, G.sides.away]) out.push(...l.filter((p) => G.names[p.id].tid === k).slice(0, 2).map((p) => p.id)); return [...new Set(out)].filter((id) => G.names[id]);
}

// ---- is there something to say? ----
// A handful a match (DJ on football: "value than quantity"): at most 3 lines a half and 1 in each part of extra time, about 12 minutes apart or after a goal, a red card or a
// spell of pressure, plus one at halftime and one in a long delay. A goal waits 80 seconds, so a video review can take it away first
const GOAL_WAIT = 80000, GAP = 720;
const gone = (a, b) => (a.per === b.per ? b.T - a.T : b.T - FROM[b.per] + Math.max(0, (FROM[a.per + 1] || 0) - a.T));
export function soccerMoment(G, reads, now) {
  const P = G.plays, L = P[P.length - 1], last = reads[reads.length - 1], said = reads.filter((x) => x.text).pop(); if (!G.live || !L || L.per > 4 || P.length < 8 || !G.even) return null;
  const gap = Math.abs(L.lead), find = (r) => r && P.find((x) => x.id === r.pid), s = find(said), was = find(last), yes = (why) => ({ why, poss: "p" + L.per, pid: L.id }), wallGap = (r) => (r ? now - Date.parse(r.at) : 1e9);
  if (L.kind === "end" || G.ht) return L.per === 1 && !reads.some((x) => x.stop && x.pid === L.id) && wallGap(said) >= 45000 ? { why: "halftime", stop: 1, poss: "p1", pid: L.id } : null;
  if ((gap >= 3 && L.T >= 4800) || gap >= 5 || (L.per > 1 && L.T >= 5520 && gap > 1)) return null;   // settled
  const goal = P.filter(isGoal).pop(), red = P.filter((x) => x.kind === "red").pop(), fresh = (x) => x && L.per === x.per && L.T - x.T <= 360 && (!was || was.i < x.i);
  if (goal && goal.wall && now - goal.wall < GOAL_WAIT) return null;
  const v = P.slice(-3).find((x) => x.kind === "var"); if (v && now - v.wall < GOAL_WAIT) return null;
  if (L.kind === "delay" && L.wall && now - L.wall >= 60000 && now - L.wall < 1500000 && (!s || gone(s, L) >= 360) && !reads.some((x) => x.pid === L.id)) return { why: "a long stoppage", stop: 1, poss: "p" + L.per, pid: L.id };
  const mine = reads.filter((x) => x.poss === "p" + L.per && !x.stop), max = L.per > 2 ? 1 : 3; if (mine.filter((x) => x.text).length >= max || mine.length >= max * 4 || wallGap(last) < 60000 || (was && was.id === L.id)) return null;
  const into = L.T - FROM[L.per], dry = s && s.per === L.per ? L.T - s.T : into, idle = was && was.per === L.per ? L.T - was.T : into;
  if (dry >= 180 && fresh(red)) return yes("a player was sent off");
  if (dry >= 180 && fresh(goal)) return yes("a goal was just scored");
  const w = P.filter((x) => x.per === L.per && L.T - x.T <= 480), push = Object.keys(G.teams).some((t) => w.filter((x) => (isShot(x) || x.kind === "corner") && x.tid === t).length - w.filter((x) => (isShot(x) || x.kind === "corner") && x.tid !== t).length >= 5); if (push && dry >= 420 && idle >= 180) return yes("one team has been pushing for several minutes");
  return dry >= GAP && idle >= (last && last.text ? GAP : 150) ? yes("a long stretch") : null;
}

// ---- what Claude is given ----
const ATT = /^(pass|cross|take on|free kick|throw in|corner awarded|goal|shot)$/;
const say = (p) => [p.g && count(p.g, "goal"), p.a && count(p.a, "assist"), p.sh && count(p.sh, "shot") + (p.on > p.g ? ` (${p.on} on target)` : ""), p.set > p.a && count(p.set, "pass", "passes") + " that led straight to a shot", p.drib > 1 && `went past a defender ${p.drib} times`, p.box > 1 && `${p.box} passes into the box that found a teammate`, p.tk + p.int > 2 && `${p.tk + p.int} tackles and interceptions`, p.air > 2 && `${p.air} headers won`, p.clr > 4 && `${p.clr} clearances`, p.won > 2 && `fouled ${p.won} times`].filter(Boolean);
const swing = (was, now, us, them) => { const a = was * (us.home ? 1 : -1), b = now * (us.home ? 1 : -1); return b <= a ? "" : b === 0 ? "tied the match" : a < 0 && b < 0 ? `cut ${them.name}'s lead from ${-a} to ${-b}` : a <= 0 ? `put ${us.name} ahead by ${b}` : `stretched ${us.name}'s lead from ${a} to ${b}`; };
const minute = (x) => { const c = [0, 2700, 5400, 6300, 7200][x.per]; return x.T > c ? `${c / 60}+${Math.round((x.T - c) / 60)}'` : Math.round(x.T / 60) + "'"; };
const third = (E, tid) => E.filter((e) => e.tid === tid && e.x > 66.7 && ATT.test(e.ty));
export function soccerFacts(G, reads, last, past, stop) {
  const P = G.plays, L = P[P.length - 1], A = G.teams[G.sides.away], H = G.teams[G.sides.home], PP = (past || {}).players || {}; if (!A || !H || !L) return null;
  const f = [], add = (s) => f.push(s), T = [H, A], other = (t) => (t === H ? A : H), nm = (id) => (G.names[id] || {}).name || "", tm = (x) => (G.teams[x.tid] || {}).name || "", E = G.core || [], lead = Math.abs(L.lead), up = L.lead > 0 ? H : A, tal = G.tal = G.tal || tally(G);
  const half = P.filter((x) => x.per === L.per), into = L.T - FROM[L.per];
  add(`Score: ${H.name} ${L.home}, ${A.name} ${L.away}. ${L.kind === "end" || stop === "halftime" ? "The " + HALF[L.per] + " is over." : `Minute ${minute(L).replace("'", "")}, ${HALF[L.per]}.`}${lead ? ` ${up.name} lead by ${lead}.` : " The match is tied."}`);
  if (stop) add(stop === "halftime" ? "It is halftime." : "Play is stopped.");
  const talk = P.filter((x) => isShot(x) || /^(own|red|yellow|sub|off|corner|var)$/.test(x.kind)).slice(-5); if (talk.length) add(`The latest shots, corners, cards and changes, oldest first: ${talk.map((x) => `${minute(x)} ${x.t.replace(/\.$/, "")}`).join("; ").slice(0, 700)}.`);
  const reds = P.filter((x) => x.kind === "red" && G.teams[x.tid] && G.names[x.aid] && (G.names[x.aid].start || P.some((y) => y.kind === "sub" && y.who[0] === x.aid))), nRed = (t) => reds.filter((x) => x.tid === t.id).length; T.forEach((t) => { if (nRed(t)) add(`${t.name} are down to ${11 - nRed(t)} players: ${reds.filter((x) => x.tid === t.id).map((x) => `${nm(x.aid) || "a player"} was sent off at ${minute(x)}`).join(", ")}.`); });
  const base = f.length;

  // goals: who, and how
  const goals = P.filter((x) => isGoal(x) && x.per < 5); if (goals.length) add(`Goals so far, first to last: ${goals.map((x) => `${nm(x.aid) || "a goal"} (${x.kind === "own" ? "own goal, for " : ""}${tm(x)}, ${minute(x)}${x.pen ? ", penalty" : x.head ? ", header" : ""}${x.how ? ", " + x.how : ""}${x.ast ? ", set up by " + nm(x.ast) : ""})`).join("; ")}.`);
  const top = { home: 0, away: 0 }; goals.forEach((x) => { top.home = Math.max(top.home, x.lead); top.away = Math.max(top.away, -x.lead); }); for (const t of T) { const k = t.home ? "home" : "away"; if (top[k] >= 1 && L.lead * (t.home ? 1 : -1) <= top[k] - 2) add(`${t.name}'s lost lead: they were ahead by ${top[k]} earlier.`); }
  // chances against the score
  const sh = (t, l) => (l || P).filter((x) => isShot(x) && x.tid === t.id && x.per < 5), S = T.map((t) => sh(t)), on = S.map((l) => l.filter((x) => x.on).length), ib = S.map((l) => l.filter((x) => x.box).length);
  if (S[0].length + S[1].length >= 3) add(`Shots so far: ${T.map((t, i) => `${t.name} ${S[i].length} (${on[i]} on target, ${ib[i]} from inside the box)`).join(", ")}.`);
  T.forEach((t, i) => { const wood = S[i].filter((x) => /woodwork/i.test(x.kt)); if (wood.length) add(`${t.name} shots off the post or bar: ${wood.map((x) => `${nm(x.aid)} at ${minute(x)}`).join(", ")}.`); const r = S[i][S[i].length - 1], d = r ? gone(r, L) : L.T; if (d >= 1200) add(`${t.name} without a shot: ${r ? "none in the last " + mins(d) : "none all match, " + mins(L.T) + " in"}.`); });
  const lg = goals[goals.length - 1]; if (lg && lg !== L && gone(lg, L) >= 600) { const z = P.slice(lg.i + 1); add(`Since the last goal, ${mins(gone(lg, L))} ago: shots are ${T.map((t) => t.name + " " + sh(t, z).length).join(", ")}.`); }
  if (L.per === 2 && into >= 720) add(`Shots in the 2nd half only: ${T.map((t) => t.name + " " + sh(t, half).length).join(", ")}. In the 1st half: ${T.map((t) => t.name + " " + sh(t, P.filter((x) => x.per === 1)).length).join(", ")}.`);
  T.forEach((t, i) => { const o = other(t), n = P.filter((x) => x.kind === "shot" && x.on && x.tid === o.id && x.per < 5).length, k = Object.values(G.names).filter((p) => p.tid === t.id && p.goalie && p.start)[0]; if (k && n >= 3 && !P.some((x) => x.kind === "sub" && x.who.includes(k.id))) add(`${k.name} (${t.name}), goalkeeper: ${count(n, "save")} so far, ${count(goals.filter((x) => x.tid === o.id).length, "goal")} allowed.`); });
  const cor = T.map((t) => P.filter((x) => x.kind === "corner" && x.tid === t.id).length); if (Math.abs(cor[0] - cor[1]) >= 4) add(`Corners: ${T.map((t, i) => t.name + " " + cor[i]).join(", ")}.`);
  const offs = T.map((t) => P.filter((x) => x.kind === "off" && x.tid === t.id).length); T.forEach((t, i) => { if (offs[i] >= 4) add(`${t.name} caught offside: ${offs[i]} times.`); });

  // who is on top and how it moved: plays in the final third (the same count as the Who's on top chart)
  if (E.length) {
    const all = T.map((t) => third(E, t.id).length), tenAgo = L.wall - 600000, start = Math.min(...E.filter((e) => e.per === L.per && e.wall).map((e) => e.wall)), W = (a, b) => T.map((t) => third(E.filter((e) => e.per === L.per && e.wall > a && e.wall <= b), t.id).length);
    if (all[0] + all[1] >= 30) add(`Plays in the final third (the attacking end) all match: ${T.map((t, i) => t.name + " " + all[i]).join(", ")}.`);
    if (L.wall - start >= 1200000) { const a = W(tenAgo - 600000, tenAgo), b = W(tenAgo, L.wall); if (b[0] + b[1] >= 12) add(`Plays in the final third, how it is moving: ${T.map((t, i) => `${t.name} ${b[i]} in the last 10 minutes, ${a[i]} in the 10 before that`).join("; ")}.`); }
    if (L.per === 2 && into >= 720) { const r = (p) => T.map((t) => third(E.filter((e) => e.per === p), t.id).length), a = r(1), b = r(2), sa = Math.round(100 * a[0] / Math.max(1, a[0] + a[1])), sb = Math.round(100 * b[0] / Math.max(1, b[0] + b[1])); if (Math.abs(sa - sb) >= 12) { const k = sb > sa ? 0 : 1; add(`${T[k].name} since halftime: ${k ? 100 - sb : sb}% of both teams' plays in the final third, up from ${k ? 100 - sa : sa}% in the 1st half.`); } }
    // which side the attacks come down
    T.forEach((t) => { const z = third(E, t.id), n = z.length, l = z.filter((e) => e.y >= 66.7).length, r = z.filter((e) => e.y <= 33.3).length, m = n - l - r; if (n < 25) return; const [k, v] = [["down the left", l], ["down the right", r], ["through the middle", m]].sort((a, b) => b[1] - a[1])[0]; if (v / n >= .48) add(`${t.name} attacks by side: ${Math.round(100 * v / n)}% of their ${n} plays in the final third have come ${k}.`); });
    // balls won in the other team's half, and shots that came straight from one
    const hi = T.map((t) => E.filter((e) => e.tid === t.id && e.x > 50 && /^(tackle|interception)$/.test(e.ty))); if (hi[0].length + hi[1].length >= 6) add(`Tackles and interceptions in the other team's half: ${T.map((t, i) => t.name + " " + hi[i].length).join(", ")}.`);
    T.forEach((t, i) => { const n = new Set(hi[i].map((e) => { const k = E.indexOf(e); for (let j = k + 1; j < E.length && E[j].per === e.per && E[j].wall - e.wall <= 15000; j++) { if (/^(shot|goal)$/.test(E[j].ty) && E[j].tid === t.id) return E[j].id; if (E[j].tid && E[j].tid !== t.id && /^(pass|clear|goal kick|throw in)$/.test(E[j].ty)) return ""; } return ""; }).filter(Boolean)).size; if (n >= 2) add(`${t.name} shots within 15 seconds of winning the ball in the other team's half: ${n}.`); });
    // what a change did: the same stretch of time before and after it
    const turn = (x, label) => { const d = Math.min(900000, L.wall - x.wall), s0 = Math.min(...E.filter((e) => e.per === x.per && e.wall).map((e) => e.wall)); if (!x.wall || x.per !== L.per || d < 420000 || x.wall - s0 < d) return; const a = W(x.wall - d, x.wall), b = W(x.wall, L.wall - (L.wall - x.wall - d)); if (Math.abs((a[0] - a[1]) - (b[0] - b[1])) < 12) return; add(`${label}: plays in the final third in the ${mins(d / 1000)} after it were ${T.map((t, i) => t.name + " " + b[i]).join(", ")}; in the ${mins(d / 1000)} before it, ${T.map((t, i) => t.name + " " + a[i]).join(", ")}.`); };
    reds.slice(-1).forEach((x) => turn(x, `Since the red card to ${nm(x.aid) || "a player"} (${tm(x)}) at ${minute(x)}`));
    T.forEach((t) => { const l = P.filter((x) => x.kind === "sub" && x.tid === t.id && x.per === L.per && !/injury/i.test(x.t)), x = l[0]; if (x) { const g = l.filter((y) => y.T - x.T <= 90); turn(x, `Since ${t.name} brought on ${g.map((y) => nm(y.who[0])).filter(Boolean).join(" and ")} at ${minute(x)}`); } });
    // a starter who has hardly been in it
    if (L.T >= 1800) { const off = new Set(P.filter((x) => x.kind === "sub").map((x) => x.who[1]).concat(reds.map((x) => x.aid))), l = Object.values(G.names).filter((p) => p.start && !p.goalie && !off.has(p.id)).map((p) => ({ p, n: (tal[p.id] || {}).ball || 0, g: tal[p.id] || {} })).sort((a, b) => a.n - b.n), q = l[0]; if (l.length >= 14 && q.n <= l[Math.floor(l.length / 2)].n * .45 && !q.g.g && !q.g.a && /forward|striker|midfield/i.test(q.p.pos)) add(`${q.p.name} (${G.teams[q.p.tid].name}), ${posWord(q.p.pos)}, a quiet match: on the ball ${q.n} times in ${mins(L.T)}, the fewest of any outfield player who started, ${q.g.sh ? count(q.g.sh, "shot") : "no shots"}.`); }
  }
  // the players: who is running it, and anyone who came on and made a difference
  const subs = {}; P.filter((x) => x.kind === "sub" && x.who[0]).forEach((x) => { subs[x.who[0]] = x; });
  const szn = (id) => { const q = PP[id]; if (!q || !(q.g >= 5) || !q.sg) return ""; const s = (a) => (a || []).reduce((x, y) => x + y, 0); return ` In this competition this season before today: ${count(s(q.sg), "goal")} and ${count(s(q.sa), "assist")} in ${count(q.g, "match", "matches")}.`; };
  const tell = (p) => { const n = G.names[p.id], w = say(p); if (w.length) add(`${n.name} (${G.teams[n.tid].name})${subs[p.id] ? `, on as a substitute at ${minute(subs[p.id])}` : ""}: ${w.join(", ")}.${szn(p.id)}`); }, rank = Object.values(tal).filter((p) => G.names[p.id] && G.teams[G.names[p.id].tid] && !G.names[p.id].goalie).sort((a, b) => weigh(b) - weigh(a)), did = new Set();
  for (const t of T) rank.filter((p) => G.names[p.id].tid === t.id && weigh(p) >= 3.5).slice(0, 3).forEach((p) => { did.add(p.id); tell(p); }); rank.filter((p) => subs[p.id] && !did.has(p.id) && weigh(p) >= 2.4).slice(0, 2).forEach((p) => { did.add(p.id); tell(p); });
  rank.filter((p) => !did.has(p.id) && p.tk + p.int + p.air + p.clr >= 9).sort((a, b) => b.tk + b.int - a.tk - a.int).slice(0, 2).forEach(tell);
  const beat = rank.filter((p) => p.lost >= 5 && p.lost > p.drib).sort((a, b) => b.lost - a.lost)[0]; if (beat) add(`Lost the ball most, ${nm(beat.id)} (${G.teams[G.names[beat.id].tid].name}): ${beat.lost} times while dribbling or tackled, and past a defender ${beat.drib ? count(beat.drib, "time") : "not once"}.`);
  const yl = P.filter((x) => x.kind === "yellow" && x.aid && !P.some((y) => y.kind === "sub" && y.who[1] === x.aid && y.i > x.i) && !reds.some((y) => y.aid === x.aid)); if (yl.length && !stop) { const w = yl.map((x) => ({ x, n: P.filter((y) => y.kind === "foul" && y.aid === x.aid).length })).filter((o) => o.n >= 3)[0]; if (w) add(`On a yellow card, ${nm(w.x.aid)} (${tm(w.x)}): booked at ${minute(w.x)}, ${w.n} fouls in the match. A second yellow is a red.`); }

  return { sport: "soccer", facts: f, base, stop, teams: T, pid: L.id };
}
// what the latest plays were about (nowFacts in read-now.js)
export function soccerNow(G) {
  const names = new Set(), tids = new Set(), facts = [], P = G.plays, L = P[P.length - 1], T = [G.teams[G.sides.home], G.teams[G.sides.away]], nm = (id) => (G.names[id] || {}).name || "", put = (id) => nm(id) && names.add(nm(id)); T.forEach((t) => tids.add(t.id));
  const near = (x, s) => x.per === L.per && L.T - x.T <= s, goals = P.filter((x) => isGoal(x) && x.per < 5), g = goals[goals.length - 1], hot = g && near(g, 420), red = P.filter((x) => x.kind === "red").pop(), hotRed = red && near(red, 420), E = G.core || [], other = (t) => T.find((x) => x !== t);
  P.filter((x) => near(x, 600) && /^(goal|own|shot|red|sub|foul|yellow)$/.test(x.kind)).slice(-9).forEach((x) => x.who.slice(0, 2).forEach(put));
  if (hotRed) { const t = G.teams[red.tid]; if (t) facts.push(`Just now, ${nm(red.aid) || "a player"} (${t.name}) was sent off at ${minute(red)}, with the score ${T[0].name} ${red.home}, ${T[1].name} ${red.away}.`); }
  if (hot) {
    const us = G.teams[g.tid], them = us && other(us), b = P[g.i - 1]; if (us) {
      const s = swing(b ? b.lead : 0, g.lead, us, them), n = goals.filter((x) => x.kind === "goal" && x.aid === g.aid).length, prev = goals[goals.length - 2]; put(g.aid); put(g.ast);
      facts.push(`Just now, ${nm(g.aid) || "a player"} (${g.kind === "own" ? them.name : us.name}) ${g.kind === "own" ? "scored an own goal" : "scored"}${g.pen ? " from a penalty" : g.head ? " with a header" : ""}${g.how ? " " + g.how : ""} at ${minute(g)}${s ? ", and it " + s : ""}.${n > 1 ? ` It is goal number ${n} today for ${nm(g.aid)}.` : ""}${g.ast ? ` Set up by ${nm(g.ast)}.` : ""}`);
      if (prev && prev.per === g.per && g.T - prev.T <= 900) facts.push(`Just now, that goal came ${mins(g.T - prev.T)} after the one before it, by ${nm(prev.aid) || "the other side"} (${(G.teams[prev.tid] || {}).name}).`);
      const w = P.filter((x) => x.i < g.i && x.per === g.per && g.T - x.T <= 900 && isShot(x)); if (g.T - FROM[g.per] >= 900) facts.push(`Just now, shots in the 15 minutes before that goal: ${T.map((t) => t.name + " " + w.filter((x) => x.tid === t.id).length).join(", ")}.`);
      if (E.length && g.wall) { const z = E.filter((e) => e.per === g.per && e.wall < g.wall && e.wall >= g.wall - 600000), c = T.map((t) => third(z, t.id).length); if (g.T - FROM[g.per] >= 600 && c[0] + c[1] >= 10) facts.push(`Just now, plays in the final third in the 10 minutes before that goal: ${T.map((t, i) => t.name + " " + c[i]).join(", ")}.`);
        const k = E.findIndex((e) => e.id === g.id); let n0 = 0, j = k - 1, from = null; for (; j >= 0 && E[j].per === g.per && E[j].tid === g.tid; j--) { if (/^(pass|cross|free kick|throw in)$/.test(E[j].ty)) n0++; if (E[j].x != null) from = E[j]; } if (k > 0 && n0 >= 6) facts.push(`Just now, the move for that goal: ${n0} ${us.name} passes in a row before the finish.`); else if (k > 0 && from && /^(tackle|interception)$/.test(from.ty) && from.x > 50 && nm(from.aid)) { put(from.aid); facts.push(`Just now, the move for that goal began with ${nm(from.aid)} (${us.name}) winning the ball in ${them.name}'s half.`); } }
    }
  } else if (L.T - FROM[L.per] >= 600) {
    const w = P.filter((x) => near(x, 600)), c = (k, t) => w.filter((x) => (k === "shot" ? isShot(x) : x.kind === k) && x.tid === t.id).length; facts.push(`Just now, the last 10 minutes: ${T.map((t) => `${t.name} ${count(c("shot", t), "shot")} and ${count(c("corner", t), "corner")}`).join(", ")}.`);
    if (E.length && L.wall) { const z = E.filter((e) => e.per === L.per && e.wall > L.wall - 600000), n = T.map((t) => third(z, t.id).length); if (n[0] + n[1] >= 10) facts.push(`Just now, plays in the final third in the last 10 minutes: ${T.map((t, i) => t.name + " " + n[i]).join(", ")}.`);
      Object.values(tally(G, L.wall - 600000)).filter((p) => G.names[p.id] && !G.names[p.id].goalie && weigh(p) >= 3.5).sort((a, b) => weigh(b) - weigh(a)).slice(0, 2).forEach((p) => { put(p.id); facts.push(`Just now, ${nm(p.id)} (${G.teams[G.names[p.id].tid].name}) in the last 10 minutes: ${say(p).join(", ")}.`); }); }
  }
  return { names, tids, facts, big: !!(hot || hotRed) };
}
// did something bigger happen while the line was being written?
export const soccerLate = (news) => (news.some(isGoal) ? "a goal since" : news.some((x) => x.kind === "red") ? "a red card since" : news.some((x) => x.kind === "end") ? "the half ended" : news.some((x) => x.kind === "var") ? "a video review since" : "");
// shared sentences say "the Comets"; clubs go without "the"
export const noThe = (s, teams) => teams.reduce((t, x) => t.replace(new RegExp("\\b[Tt]he (?=" + esc(x.name) + "(?!\\w))", "g"), ""), s);
export const noTheName = (s, teams) => teams.reduce((t, x) => t.replace(new RegExp("\\b([Tt])he (?=" + esc(x.name) + "['’]s? [^\\sa-z0-9])", "g"), ""), s);   // "the Arsenal's Rice"
// the soccer half of the instructions (readPrompt in read.js)
export const SOCCER_WORDS = {
  game: "soccer",
  why: (F, m) => (m.why === "a long stretch" ? "several minutes have gone by since the last line" : m.why === "a goal was just scored" ? "a goal was just scored: say what it changes or what led to it, not that it happened" : m.why === "a player was sent off" ? "a player was just sent off: say what it does to this match as it stood, only from the facts" : m.why),
  tips: `- American readers: match, tied, final third, corner, halftime. Goals, never points. Write out shots, goals and saves: "5 shots", never a bare "5".
- Team names exactly as given above, without "the" in front ("Arsenal have", not "the Arsenal have").
- "Plays in the final third" counts every pass, cross, dribble and shot at the attacking end. One spell of pressure is many of them, so say "32 plays near Hull's goal", never "had the ball near Hull's goal 32 times", and never call them touches, shots, chances or attacks. When the gap is big, plain words beat both numbers: "nearly everything in the last 10 minutes has been at Hull's end".
- "Pressure" needs a real gap in the numbers. Never say a goal was coming, deserved, or that pressure paid off. Give the time a number covers ("in the last 10 minutes"), never "in one spell" or "in the next".
- After an own goal, don't credit the other side's player with anything, and no jokes about it. Say a player "scored" or "set up" a goal, never "had a hand in".
- More of the ball or more shots does not mean a team deserves to lead. Say what the numbers show, and set it against the score when the two disagree.
- Best here: who has taken over and since when, which side a team keeps attacking down, a player in the middle of everything or one who has hardly had the ball, what a change or a red card did, a team winning the ball high up, and chances that don't match the score.
- Two things happening one after the other is not proof that one caused the other: "since the change" is fine, "because of the change" is not. Never call a player tired, unlucky or due.`,
  feel: `- "Norvale have had one shot from inside the box all match, and it is the only goal."
- "Most of Eastmoor's play has gone down the left, and Harlan has beaten a defender there 5 times."
- "Since the red card Norvale have barely been out of their own half: 6 plays at the other end, Eastmoor 48."
- "Reed has been on the ball 11 times in an hour, the fewest of anyone who started for Norvale or Eastmoor."`,
};
