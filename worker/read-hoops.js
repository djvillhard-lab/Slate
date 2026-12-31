// Slate's analysis for basketball (Web 3.316.0, DJ, Dec 27, 2026: "begin working on basketball's"). The basketball half of worker/read.js:
// ESPN's summary turned into plays, the moments worth a line, and the numbers Claude is given.
// Everything is counted from ESPN's own plays and box score. read.js does the rest (pace, writing, checking, saving) the same way for both sports.

import { pastSay, evenScores } from "./read-past.js";

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const secs = (c) => { const m = /^(\d+):(\d+)/.exec(String(c || "")); return m ? +m[1] * 60 + +m[2] : parseFloat(c) || 0; };
const mmss = (s) => Math.floor(s / 60) + ":" + ("0" + Math.round(s % 60)).slice(-2);
const count = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
const ORD = ["", "1st", "2nd", "3rd", "4th"], poss = (n) => n + (/s$/.test(n) ? "'" : "'s");

export function hoopsGame(sum, path) {
  const comp = (((sum || {}).header || {}).competitions || [])[0] || {}, st = comp.status || {}, ty = st.type || {}, teams = {}, sides = {}, names = {}, box = {}, tbox = {};
  for (const c of comp.competitors || []) {
    const t = c.team || {}, id = String(t.id || c.id || "");
    teams[id] = { id, name: clean(t.name || t.shortDisplayName || t.displayName), city: clean(t.location), home: c.homeAway === "home" }; sides[c.homeAway] = id;
  }
  for (const t of (sum.boxscore || {}).players || []) for (const g of t.statistics || []) for (const a of g.athletes || []) {
    const id = String((a.athlete || {}).id || ""), v = {}; if (!id) continue; names[id] = { id, name: clean(a.athlete.displayName), tid: String((t.team || {}).id || ""), start: !!a.starter };
    (g.keys || []).forEach((k, i) => { v[k] = (a.stats || [])[i]; }); if (!sum.cut) box[id] = v;
  }
  if (!sum.cut) for (const t of (sum.boxscore || {}).teams || []) { const v = tbox[String((t.team || {}).id || "")] = {}; for (const x of t.statistics || []) v[x.name] = parseInt(x.displayValue, 10); }
  // a missed heave isn't an attempt in the NBA's box score, and college's team offensive rebounds are in ESPN's total
  const men = /mens-college/.test(path) && !/womens/.test(path), seen = new Set(), plays = [];
  for (const p of (sum || {}).plays || []) {
    const id = String(p.id || p.sequenceNumber || ""); if (!id || seen.has(id)) continue; seen.add(id);
    const kt = clean((p.type || {}).text), t = clean(p.text), both = kt + " " + t, aid = String((((p.participants || [])[0] || {}).athlete || {}).id || ""), L = plays[plays.length - 1];
    const x = { i: plays.length, id, t, per: Number((p.period || {}).number) || 0, clock: clean((p.clock || {}).displayValue), left: secs((p.clock || {}).displayValue), wall: Date.parse(p.wallclock) || 0,
      away: p.awayScore != null ? Number(p.awayScore) : L ? L.away : 0, home: p.homeScore != null ? Number(p.homeScore) : L ? L.home : 0, tid: String((p.team || {}).id || ""), aid, made: !!p.scoringPlay, three: /three point/i.test(t) || Number(p.pointsAttempted) === 3 && !/free ?throw/i.test(both) };
    x.kind = /substitution/i.test(kt) ? "sub" : /free ?throw/i.test(both) ? "ft" : p.shootingPlay ? (/heave/i.test(kt) && !p.scoringPlay ? "other" : "fg") : /turnover|traveling/i.test(kt) ? "to" : /rebound/i.test(kt) ? (/offensive/i.test(both) ? "oreb" : "reb") : /technical/i.test(kt) ? "tech" : /foul/i.test(kt) ? "foul"
      : /time ?out/i.test(kt) ? (/tv|official/i.test(both) ? "tv" : "time") : /^End/i.test(kt) ? "end" : "other";
    if (x.kind === "fg" && x.made && /assist/i.test(t)) x.ast = String((((p.participants || [])[1] || {}).athlete || {}).id || "");
    x.rim = x.kind === "fg" && /layup|dunk|tip ?shot|finger roll|alley/i.test(both); x.pts = x.made ? Number(p.scoreValue) || 0 : 0; x.lead = x.home - x.away;
    if (x.kind === "sub") { const ps = (p.participants || []).map((q) => String((q.athlete || {}).id || "")); if (/enters the game for/i.test(t)) { x.in = ps[0]; x.out = ps[1]; } else if (/subbing out/i.test(t)) x.out = ps[0]; else x.in = ps[0]; }
    plays.push(x);
  }
  evenScores(plays).forEach((x) => { x.lead = x.home - x.away; });
  return { sport: "hoops", teams, sides, names, box, tbox, plays, men, reg: men ? 2 : 4, live: ty.state === "in", over: ty.state === "post", brk: /half ?time|^half$|^end of|delay/i.test(clean(ty.shortDetail || ty.detail)) };
}
// the same summary as it stood after its first n plays (tuning on finished games)
export function hoopsCut(sum, n) {
  const plays = (sum.plays || []).slice(0, n), h = JSON.parse(JSON.stringify(sum.header)), last = plays[plays.length - 1] || {};
  h.competitions[0].status = { period: (last.period || {}).number, type: { state: "in", shortDetail: /^End/i.test((last.type || {}).text || "") ? "Halftime" : "" } };
  return Object.assign({}, sum, { cut: true, header: h, plays });
}

const side = (G, s) => (G.teams[G.sides[s]] || {}).name || "";
// a player's points, rebounds and assists play by play; ESPN's box score, when there is one, has the last word
const tally = (x, id) => ({ pts: x.aid === id && x.made ? x.pts : 0, reb: x.aid === id && /^o?reb$/.test(x.kind) ? 1 : 0, ast: x.ast === id ? 1 : 0 });
export function lineOf(G, id) { const o = { pts: 0, reb: 0, ast: 0 }, b = G.box[id] || {}; G.plays.forEach((x) => { const t = tally(x, id); o.pts += t.pts; o.reb += t.reb; o.ast += t.ast; }); for (const [k, n] of [["pts", "points"], ["reb", "rebounds"], ["ast", "assists"]]) { const v = parseInt(b[n], 10); if (v >= 0) o[k] = v; } return o; }
export const hoopsNums = (G, id) => (G.names[id] ? lineOf(G, id) : null);
// the players worth looking up: each team's top three scorers tonight
export function hoopsStars(G) {
  const s = {}; G.plays.forEach((x) => { if (x.made && x.aid && G.names[x.aid]) s[x.aid] = (s[x.aid] || 0) + x.pts; }); const l = Object.keys(s).filter((id) => s[id] >= 6).sort((a, b) => s[b] - s[a]);
  const of = (sd) => l.filter((id) => G.names[id].tid === G.sides[sd]).slice(0, 3), a = of("away"), h = of("home"), out = []; for (let i = 0; i < 3; i++) { if (a[i]) out.push(a[i]); if (h[i]) out.push(h[i]); } return out;
}

// a run by one team up to now: { side, n, at: the play it started on }
function runNow(P) {
  let n = 0, s = "", at = null;
  for (let k = P.length - 1; k > 0; k--) { const da = P[k].away - P[k - 1].away, dh = P[k].home - P[k - 1].home; if (da <= 0 && dh <= 0) continue; const w = dh > 0 ? "home" : "away"; if (s && w !== s) break; s = w; n += Math.max(da, dh); at = P[k]; }
  return { side: s, n, at };
}
// why play is stopped, or "": a break between periods, a timeout, or nothing new from ESPN for STILL (a review, an injury)
const STILL = 100000;
function hoopsStop(G, L, now) {
  const q = G.plays.filter((x) => !/^(sub|other)$/.test(x.kind)).pop() || L;
  if (q.kind === "end") return L.per === G.reg / 2 ? "halftime" : L.per === G.reg ? "the end of regulation, with overtime to come" : L.per > G.reg ? "the end of an overtime period" : "the end of the " + ORD[L.per] + " quarter";
  return /^(time|tv)$/.test(q.kind) ? "a timeout" : L.wall > 0 && now - L.wall >= STILL && now - L.wall < 25 * 60000 ? "a long stoppage" : "";
}
// ---- is there something to say? ----
// DJ (Dec 27, 2026): "Ensure basketball is following a similar rule", like football's couple a drive: at most 3 lines a quarter (6 a half in men's college, 2 an
// overtime), and only at a turn in the game: a new quarter, a big run, a late lead change, a timeout after a while, or a long stretch with nothing said
export function hoopsMoment(G, reads, now) {
  const P = G.plays, L = P[P.length - 1], last = reads[reads.length - 1], said = reads.filter((x) => x.text).pop(); if (!G.live || !L) return null;
  // long stoppages, on top of the lines below (DJ, Dec 29, 2026): one line each, never soon after another
  const stop = hoopsStop(G, L, now), gap = Math.abs(L.lead), had = reads.filter((x) => x.stop).pop(), moved = (x) => P.slice(P.findIndex((y) => y.id === x.pid) + 1).some((y) => !/^(sub|other|time|tv|end)$/.test(y.kind));
  if (stop && P.length >= 30 && !(L.per >= G.reg && (gap >= 25 || (L.left < 240 && gap >= 16) || (L.left < 30 && gap > 0))) && !(had && !moved(had)) && !reads.some((x) => x.pid === L.id && x.text) && !(said && now - Date.parse(said.at) < (/^(halftime|the end of)/.test(stop) ? 45000 : 210000))) return { why: stop, stop: 1, poss: "p" + L.per, pid: L.id };
  if (G.brk || L.kind === "end") return null;
  const lead = Math.abs(L.lead); if (L.per >= G.reg && (L.left < 20 || lead >= 25 || (L.left < 240 && lead >= 16))) return null;   // the result is settled, or no time left to say anything
  const len = L.per > G.reg ? 300 : G.men ? 1200 : G.nba ? 720 : 600, max = L.per > G.reg ? 2 : G.men ? 6 : 3, yes = (why) => ({ why, poss: "p" + L.per, pid: L.id });
  const mine = reads.filter((x) => x.poss === "p" + L.per && !x.stop); if (mine.filter((x) => x.text).length >= max || mine.length >= max * 3) return null;
  const from = last ? P.findIndex((x) => x.id === last.pid) : -1, was = P[from], news = P.slice(from + 1).filter((x) => !/^(sub|other)$/.test(x.kind)); if (!news.length || (last && now - Date.parse(last.at) < 60000)) return null;
  const gone = was && was.per === L.per ? was.left - L.left : len - L.left, run = runNow(P), old = runNow(P.slice(0, from + 1));   // game time since the last line, or since this quarter began
  if (L.per > 1 && !mine.length && !(said && said.stop && was === P.find((x) => x.id === said.pid)) && gone >= 60 && gone < 240) return yes("a new period is under way");
  if (last && gone >= 60 && run.n >= 8 && (old.side !== run.side || old.n < 8)) return yes("a run of " + run.n + " points in a row");
  if (was && gone >= 45 && L.per >= G.reg && L.left <= 300 && lead <= 6 && Math.sign(was.lead) !== Math.sign(L.lead)) return yes("the lead changed hands or the game is tied, late");
  // a try that ended quiet doesn't start the wait over: ask again 75 seconds of game time later (Dec 29, 2026: two early quiet tries left Virginia at Clemson with nothing for ten minutes)
  const s = said && P.find((x) => x.id === said.pid), dry = s && s.per === L.per ? s.left - L.left : len - L.left;
  return dry >= 210 && gone >= (last && last.text ? 210 : 75) ? yes("a long stretch") : null;
}

// ---- what Claude is given ----
export function hoopsFacts(G, reads, last, past, stop) {
  const PT = (past || {}).teams || {}, PP = (past || {}).players || {};
  const P = G.plays, L = P[P.length - 1], A = G.teams[G.sides.away], H = G.teams[G.sides.home]; if (!A || !H || !L) return null;
  const f = [], add = (s) => f.push(s), perN = (n) => (n > G.reg ? "overtime" : ORD[n] + (G.men ? " half" : " quarter")), per = perN(L.per), here = P.filter((x) => x.per === L.per), T = [A, H], len = L.per > G.reg ? 300 : G.men ? 1200 : (G.nba ? 720 : 600);
  const lead = Math.abs(L.lead), up = L.lead > 0 ? H : A, down = L.lead > 0 ? A : H, us = up.home ? "home" : "away", them = up.home ? "away" : "home";
  add(`Score: ${A.name} ${L.away}, ${H.name} ${L.home}. ${L.clock} left in the ${per}.${lead ? ` The ${up.name} lead by ${lead}.` : " The game is tied."}`);
  if (stop) add(`Play is stopped: ${stop}.`);
  const talk = P.filter((x) => !/^(sub|other|tv)$/.test(x.kind)).slice(-4); add(`The latest plays, oldest first: ${talk.map((x) => x.t.replace(/\.$/, "")).join("; ")}.`);
  if (last) { const w = P.find((x) => x.id === last.pid); if (w && w.per === L.per && w.left - L.left >= 20) add(`Since the last line, ${mmss(w.left - L.left)} of game time ago: ${A.name} ${L.away - w.away}, ${H.name} ${L.home - w.home}.`); }
  const base = f.length;
  const at0 = here[0] ? P[here[0].i - 1] : null, a0 = at0 ? at0.away : 0, h0 = at0 ? at0.home : 0;
  if (at0 && len - L.left >= 90) add(`This ${G.men ? "half" : L.per > G.reg ? "overtime" : "quarter"} alone: ${A.name} ${L.away - a0}, ${H.name} ${L.home - h0}.`);
  else if (at0) { const b = P.filter((x) => x.per === L.per - 1), z = P[b[0].i - 1]; add(`The ${perN(L.per - 1)}: ${A.name} ${at0.away - (z ? z.away : 0)}, ${H.name} ${at0.home - (z ? z.home : 0)}.`); }
  // the last four minutes of play, when that much of this period is gone
  const w4 = here.filter((x) => x.left >= L.left + 240).pop(); if (w4) add(`The last 4 minutes: ${A.name} ${L.away - w4.away}, ${H.name} ${L.home - w4.home}.`);
  const run = runNow(P); if (run.n >= 6) add(`The ${side(G, run.side)} have scored the last ${run.n} points${run.at && run.at.per === L.per && run.at.left - L.left >= 30 ? `, over ${mmss(run.at.left - L.left)}` : ""}.`);
  // what the other team did while that run was going on
  if (run.n >= 6 && run.at) { const o = run.side === "home" ? A : H, z = P.slice(run.at.i).filter((x) => x.tid === o.id), ms = z.filter((x) => x.kind === "fg" && !x.made).length, tv = z.filter((x) => x.kind === "to").length; if (ms + tv >= 3) add(`During that run the ${o.name} missed ${count(ms, "shot")} and had ${count(tv, "turnover")}.`); }
  const big = { home: 0, away: 0 }; let chg = 0, ties = 0, sg = 0; P.forEach((x, k) => { big.home = Math.max(big.home, x.lead); big.away = Math.max(big.away, -x.lead); const s = Math.sign(x.lead); if (k && x.lead !== P[k - 1].lead) { if (!s) ties++; else { if (sg && s !== sg) chg++; sg = s; } } });
  if (big.home >= 8 || big.away >= 8) add(`Biggest leads: ${A.name} ${big.away}, ${H.name} ${big.home}.`);
  if (chg >= 5) add(`Lead changes so far: ${chg}. Ties: ${ties}.`);
  if (lead && lead < big[us] - 7) add(`The ${up.name} once led by ${big[us]}; the lead is now ${lead}.`);
  // teams: threes, turnovers, second chances, free throws and dry spells
  const by = (t, k) => P.filter((x) => x.tid === t.id && x.kind === k), can = {};
  for (const t of T) {
    const fg = by(t, "fg"), th = fg.filter((x) => x.three), th1 = th.filter((x) => x.made).length, l8 = fg.slice(-8), to = by(t, "to"), ft = by(t, "ft"), lastFg = fg.filter((x) => x.made).pop(); can[t.id] = { th: th.length, made: th1 };
    if (th.length >= 5) add(`${t.name} threes: ${th1} for ${th.length}${here.length && th.filter((x) => x.per === L.per).length >= 3 && L.per > 1 ? `, ${th.filter((x) => x.per === L.per && x.made).length} for ${th.filter((x) => x.per === L.per).length} this ${G.men ? "half" : "quarter"}` : ""}.${th.length >= 10 ? (th1 / th.length >= .4 ? " That is good shooting from three." : th1 / th.length <= .28 ? " That is cold shooting from three." : " That is ordinary shooting from three.") : ""}${(PT[t.id] || {}).p3 ? ` This season they make ${Math.round(PT[t.id].p3)}%.` : ""}`);
    // where the points come from, what changed since the last period, and who off the bench is helping
    const rim = fg.filter((x) => x.rim), jump = fg.filter((x) => !x.rim && !x.three), m = (l) => l.filter((x) => x.made).length; if (fg.length >= 20) add(`${t.name} shots, by kind: layups, dunks and tips ${m(rim)} for ${rim.length}, other twos ${m(jump)} for ${jump.length}, threes ${th1} for ${th.length}.`);
    const now = fg.filter((x) => x.per === L.per), old = fg.filter((x) => x.per < L.per), pc = (l) => Math.round(m(l) / l.length * 100); if (now.length >= 8 && old.length >= 12 && Math.abs(pc(now) - pc(old)) >= 15) add(`${t.name} shooting has changed: ${pc(old)}% before this ${G.men ? "half" : "quarter"}, ${m(now)} for ${now.length} in it.`);
    const bn = P.filter((x) => x.made && x.tid === t.id && G.names[x.aid] && !G.names[x.aid].start).reduce((a, x) => a + x.pts, 0), all0 = t.home ? L.home : L.away; if (all0 >= 30 && Object.values(G.names).some((x) => x.tid === t.id && x.start)) add(`${t.name} bench points: ${bn} of ${all0}.`);
    const tb = G.tbox[t.id] || {}; if (tb.turnoverPoints >= 8) add(`${t.name} points off the other team's turnovers: ${tb.turnoverPoints}.`); if (tb.fastBreakPoints >= 10) add(`${t.name} fast break points: ${tb.fastBreakPoints}.`);
    if (l8.length === 8) { const m = l8.filter((x) => x.made).length; if (m <= 2 || m >= 6) add(`The ${t.name} have made ${m} of their last 8 shots.`); }
    if (lastFg && lastFg.per === L.per && lastFg.left - L.left >= 150) add(`The ${poss(t.name)} last made shot from the field came ${mmss(lastFg.left - L.left)} of game time ago.`);
    if (to.length >= 8 || to.filter((x) => x.per === L.per).length >= 4) add(`${t.name} turnovers: ${to.length}, ${to.filter((x) => x.per === L.per).length} of them this ${G.men ? "half" : "quarter"}.${(PT[t.id] || {}).to ? ` They average ${Math.round(PT[t.id].to)} a game.` : ""}`);
    const or = by(t, "oreb").filter((x) => x.aid || !G.nba); if (or.length >= 6) add(`${t.name} offensive rebounds: ${or.length}.${(PT[t.id] || {}).or ? ` They average ${Math.round(PT[t.id].or)} a game.` : ""}`);
    if (ft.length >= 10) add(`${t.name} free throws: ${ft.filter((x) => x.made).length} for ${ft.length}.`);
  }
  // players: points, this period, their team's latest points, hot and cold shooting, fouls. ESPN's box score wins over the count from the plays
  const S = {}, off = {}; P.forEach((x) => { if (x.kind === "sub") { if (x.out) off[x.out] = 1; if (x.in) delete off[x.in]; return; } if (!x.aid || !G.names[x.aid]) return; if (x.kind !== "tech") delete off[x.aid];
    const s = S[x.aid] = S[x.aid] || { id: x.aid, n: G.names[x.aid].name, tid: G.names[x.aid].tid, pts: 0, now: 0, sh: [], th: 0, t3: 0, pf: 0, last: 0 }; s.last = x.i; if (x.made) { s.pts += x.pts; if (x.per === L.per) s.now += x.pts; } if (x.kind === "fg") { s.sh.push(x.made ? 1 : 0); if (x.three) { s.t3++; if (x.made) s.th++; } } if (x.kind === "foul") s.pf++; });
  Object.values(S).forEach((s) => { const b = G.box[s.id] || {}, n = (k) => (isNaN(parseInt(b[k], 10)) ? -1 : parseInt(b[k], 10)); s.pts = Math.max(s.pts, n("points")); s.pf = Math.max(s.pf, n("fouls")); s.reb = n("rebounds"); s.ast = n("assists"); });
  const all = Object.values(S).sort((a, b) => b.pts - a.pts), shown = new Set(), lim = G.nba ? 6 : 5;
  for (const t of T) all.filter((s) => s.tid === t.id && s.pts >= 6).slice(0, 2).forEach((s) => { shown.add(s.id); add(`${s.n} (${t.name}): ${s.pts} points on ${s.sh.reduce((a, b) => a + b, 0)} for ${s.sh.length} shooting${s.t3 >= 3 ? `, ${s.th} for ${s.t3} on threes` : ""}${L.per > 1 && s.now >= 4 ? `, ${s.now} of the points this ${G.men ? "half" : "quarter"}` : ""}${s.reb >= 8 ? `, ${s.reb} rebounds` : ""}${s.ast >= 6 ? `, ${s.ast} assists` : ""}${/^[+-]?\d+$/.test((G.box[s.id] || {}).plusMinus) && Math.abs(G.box[s.id].plusMinus) >= 8 ? `; in those minutes on the floor the ${t.name} ${+G.box[s.id].plusMinus > 0 ? "outscored the other team" : "were outscored"} by ${Math.abs(G.box[s.id].plusMinus)}` : ""}${off[s.id] ? ". On the bench right now" : ""}.${pastSay(PP[s.id], "pts", "points", [20, 25, 30, 35, 40, 50].find((v) => v > s.pts))}`); });
  all.forEach((s) => { let k = 0; while (k < s.sh.length && s.sh[s.sh.length - 1 - k] === s.sh[s.sh.length - 1]) k++; const tn = (G.teams[s.tid] || {}).name; if (s.last < L.i - 60) return;
    if (k >= 4 || (k === 3 && s.sh[s.sh.length - 1])) add(`${s.n} (${tn}) has ${s.sh[s.sh.length - 1] ? "made" : "missed"} ${k} shots in a row.`);
    if (!shown.has(s.id) && s.now >= 7) add(`${s.n} (${tn}): ${s.now} points this ${G.men ? "half" : "quarter"}, ${s.pts} in the game.`);
    if (s.pf >= lim) add(`${s.n} (${tn}) has fouled out with ${s.pf} fouls.`); else if (s.pf === lim - 1 || (s.pf === lim - 2 && L.per < G.reg)) add(`${s.n} (${tn}) has ${s.pf} fouls; ${lim} is the limit.`); });
  for (const t of T) { const mk = P.filter((x) => x.made && x.tid === t.id).slice(-12), one = {}; let sum = 0; const l = mk.slice().reverse(); for (const x of l) { sum += x.pts; one[x.aid] = (one[x.aid] || 0) + x.pts; if (sum >= 12) break; } const w = Object.keys(one).sort((a, b) => one[b] - one[a])[0]; if (w && G.names[w] && sum >= 12 && one[w] >= 8) add(`${G.names[w].name} has scored ${one[w]} of the ${poss(t.name)} last ${sum} points.`); }

  return { sport: "hoops", women: G.women, facts: f, base, stop, teams: T, pid: L.id };
}
// the basketball half of the instructions (readPrompt in read.js)
export const HOOPS_WORDS = {
  game: "basketball",
  why: (F, m) => (m.why === "a long stretch" ? "a few minutes have gone by since the last line" : m.why),
  tips: `- After a run, say who is behind it or what stopped working for the other team, only from the facts.
- A player on the bench right now can't be the one to watch, unless the line is about being without that player.
- Never guess who will be rested, sit or play how long.`,
  feel: `- "Harlan is already past a usual night of 17, with a whole half to go."
- "The Foxes make 37% of their threes this season. Today they are 4 for 22."
- "Harlan has 9 of the Comets' last 14 points, and nobody has slowed that down yet."
- "Seven turnovers this quarter have the Comets chasing a game they led by 11."`,
};
