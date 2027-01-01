// Slate's analysis (called "Slate's read" until 3.316.0; DJ, Dec 27, 2026): a few short lines in a live game's feed, at most two a drive in football and
// three or four a quarter in basketball, only when there is something worth saying (DJ: "focus more on value than quantity"). Mostly smart analysis
// of the game on screen: what is working, what changed, who is driving it, what to watch for. Now and then a fun fact, a mark within reach or an earlier meeting. No predictions (DJ, Dec 30, 2026).
// The numbers are worked out here, from ESPN's own plays and pages. Claude only picks which of them is worth a sentence, and writes the sentence.
// Written only while someone has that game's feed open (worker/index.js, /api/read), once for everyone. Notes: docs/pages/live-feed.md.
// Football is in this file; basketball's and hockey's plays, moments and numbers are in read-hoops.js and read-hockey.js, the callouts for all three in read-fun.js.
import { hoopsGame, hoopsCut, hoopsMoment, hoopsFacts, hoopsNums, hoopsStars, HOOPS_WORDS } from "./read-hoops.js";
import { hockeyGame, hockeyCut, hockeyMoment, hockeyFacts, hockeyNums, hockeyStars, HOCKEY_WORDS } from "./read-hockey.js";
import { soccerGame, soccerCut, soccerMoment, coreOf, soccerFacts, soccerNums, soccerStars, noThe, noTheName, SOCCER_WORDS } from "./read-soccer.js";
import { pastFill, pastSay, evenScores } from "./read-past.js";
import { nowFacts, teamsIn, wrongTeam, tellApart, outOfDate, aboutScore, scoreMoved, tryPending } from "./read-now.js";
import { funFacts, aroundOf, kindOf, KINDS, ONCE } from "./read-fun.js";

export const RD_V = 6;                       // the instructions' version, kept with each read
export const RD_GAME = 90, RD_DAY = 400;     // most tries for one game (quiet ones count), and lines for all games in a day
const PER_DRIVE = 2, TRIES = 3, GAP_SNAPS = 3;   // football: lines shown a drive, tries a drive, and snaps between them

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const ord = (n) => ["", "1st", "2nd", "3rd", "4th"][n] || (n > 4 ? "overtime" : "");
const secs = (c) => { const m = /^(\d+):(\d{2})/.exec(String(c || "")); return m ? +m[1] * 60 + +m[2] : 0; };
const count = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
// a play that was reversed: what stood is the part after the word
const stood = (t) => { const k = t.search(/play was REVERSED\.?/i); return k < 0 ? t : t.slice(k).replace(/^play was REVERSED\.?/i, "").trim() || t; };

// a touchdown without its extra point: a failed two-point pass after a run made the run read as a touchdown pass (Baylor at Missouri, Dec 31, 2026)
const bareTd = (t) => t.replace(/(, for a TD)\b.*$/, "$1").replace(/\b(TOUCHDOWN)\b.*$/, "$1").replace(/\((?=[^()]*(?:two.?point|conversion|pass|run)).*$/i, (m, i) => (/ Yd (?:pass from .+|Run) $/i.test(t.slice(0, i)) ? "(Kick)" : m));

// every player in ESPN's box score by team: full name -> jersey number, to turn "J.Brissett" or "#2 J.Curtis" into one full name
function rosterOf(sum) {
  const out = {};
  for (const t of (sum.boxscore || {}).players || []) {
    const s = out[String((t.team || {}).id)] = new Map();
    for (const c of t.statistics || []) for (const a of c.athletes || []) if ((a.athlete || {}).displayName) s.set(clean(a.athlete.displayName), String(a.athlete.jersey || ""));
  }
  return out;
}
// ESPN's own totals so far, so a line never disagrees with the box score under it: "passing|33|Jacoby Brissett" -> { completions: 12, ... }
function boxOf(sum) {
  const out = {};
  for (const t of (sum.boxscore || {}).players || []) for (const c of t.statistics || []) for (const a of c.athletes || []) {
    const v = out[c.name + "|" + (t.team || {}).id + "|" + clean((a.athlete || {}).displayName)] = {};
    (c.keys || []).forEach((k, i) => { const ks = k.split("/"), vs = String((a.stats || [])[i]).split("/"); ks.forEach((q, j) => { v[q] = Number(vs[j]); }); });
  }
  return out;
}
const bare = (n) => n.replace(/ (Jr\.?|Sr\.?|I{2,3}|IV|V)$/, "");
function nameIn(roster, raw) {
  const no = (/^#?(\d+) /.exec(clean(raw)) || [])[1], w = clean(raw).replace(/^#?\d+ /, ""), m = /^([A-Z][A-Za-z]{0,2})\. ?(.+)$/.exec(w);
  let hit = [...(roster || new Map()).keys()].filter((n) => (m ? n.startsWith(m[1]) && bare(n).endsWith(" " + bare(m[2])) : bare(n) === bare(w)));
  if (hit.length > 1 && no) hit = hit.filter((n) => roster.get(n) === no);
  return hit.length === 1 ? hit[0] : "";
}
const NM = "((?:#?\\d+ )?[A-Z][A-Za-z]{0,2}\\. ?(?:St\\. ?)?[A-Z][\\w'’\\-]+(?: (?:Jr|Sr|II|III|IV)\\b\\.?)?|(?:[A-Z][\\w'’.\\-]*) [A-Z][\\w'’\\-]+(?: (?:Jr|Sr|II|III|IV)\\b\\.?)?)";
const RX = { target: new RegExp("\\bpass\\b.*?\\b(?:to|intended for) " + NM), passer: new RegExp(NM + " (?:pass|sacked|scrambles|steps back|spiked)\\b"), runner: new RegExp("^(?:\\([^)]*\\) ?|Shotgun |No Huddle ?-?|Direct snap to [^ ]+ |[A-Z][\\w.'’\\-]+ (?:and [A-Z][\\w.'’\\-]+ )?reported in as eligible\\. ?)*" + NM + " (?:rush|run|left|right|up the middle|to |for )"),
  // college touchdowns: "Craig Dandridge 22 Yd pass from Gunner Stockton (Kick)", "Byrum Brown 1 Yd Run (Kick)"
  tdPass: /^(.+?) \d+ Yd pass from (.+?) \(/i, tdRun: /^(.+?) \d+ Yd Run \(/i };

// ESPN's summary → the game as a list of plays, each with who had the ball before and after it
export function readGame(sum) {
  const comp = (((sum || {}).header || {}).competitions || [])[0] || {}, st = comp.status || {}, dr = (sum || {}).drives || {}, ros = rosterOf(sum || {});
  const teams = {}, sides = {}, ids = {}, names = {};
  for (const t of ((sum || {}).boxscore || {}).players || []) for (const c of t.statistics || []) for (const a of c.athletes || []) if ((a.athlete || {}).id) { const n = clean(a.athlete.displayName), id = String(a.athlete.id); ids[(t.team || {}).id + "|" + n] = id; names[id] = { name: n, tid: String((t.team || {}).id || "") }; }
  for (const c of comp.competitors || []) {
    const t = c.team || {}, id = String(t.id || c.id || "");
    teams[id] = { id, name: clean(t.name || t.shortDisplayName || t.displayName), city: clean(t.location), abbr: clean(t.abbreviation), home: c.homeAway === "home" }; sides[c.homeAway] = id;
  }
  const seen = new Set(), plays = [], drives = [], did = new Set();
  for (const d of [...(dr.previous || []), ...(dr.current ? [dr.current] : [])]) {
    if (!did.has(String(d.id))) { did.add(String(d.id)); }
    for (const p of d.plays || []) {
      const id = String(p.id || p.sequenceNumber || ""); if (!id || seen.has(id)) continue; seen.add(id);
      const ty = clean((p.type || {}).text), raw = clean(p.text), t = bareTd(stood(raw)), s = p.start || {}, e = p.end || {}, off = String((s.team || {}).id || "");
      const x = { id, ty, t: raw, off, wall: Date.parse(p.wallclock) || 0, per: Number((p.period || {}).number) || 0, clock: clean((p.clock || {}).displayValue), away: Number(p.awayScore) || 0, home: Number(p.homeScore) || 0,
        down: Number(s.down) || 0, dist: Number(s.distance) || 0, y2e: Number(s.yardsToEndzone), yds: Number(p.statYardage) || 0,
        eOff: Number(e.down) >= 1 ? String((e.team || {}).id || "") : "", eDown: Number(e.down) || 0, eDist: Number(e.distance) || 0, eY2e: Number(e.yardsToEndzone), score: !!p.scoringPlay };
      const nop = /no play/i.test(raw) || /^Penalty$/i.test(ty);
      x.kind = /timeout|warning|^End |coin toss/i.test(ty) ? "note" : /kickoff/i.test(ty) ? "kickoff" : /punt/i.test(ty) ? "punt" : /field goal/i.test(ty) ? "fg" : nop ? "flag"
        : /^two.?point|^extra point/i.test(ty) ? "note" : /\bkneel|\bspike[sd]?\b/i.test(t) ? "kneel" : /sack/i.test(ty) || /\bsacked\b/i.test(t) ? "sack" : /scrambles?\b/i.test(t) ? "scramble" : /pass|interception/i.test(ty) || /\bpass\b/i.test(t) ? "pass" : /rush|fumble/i.test(ty) ? "run" : "note";
      x.pick = /interception/i.test(ty) && !/two.?point/i.test(ty); x.lost = x.pick || /fumble recovery \(opponent\)|fumble return|opp fumble/i.test(ty);
      x.caught = x.kind === "pass" && !x.pick && !/incomplete/i.test(t) && !/incompletion/i.test(ty);
      const r = ros[off];
      if (x.kind === "pass") x.to = nameIn(r, (RX.target.exec(t.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ")) || [])[1]);
      if (/pass|sack|scramble/.test(x.kind)) x.qb = nameIn(r, (RX.passer.exec(t.replace(/\((?!\d)[^)]*\) ?/g, "")) || [])[1]);
      const tp = RX.tdPass.exec(t), tr = RX.tdRun.exec(t); if (tp && x.kind === "pass") { x.to = nameIn(r, tp[1]); x.qb = nameIn(r, tp[2]); }
      if (x.kind === "run") x.by = tr ? nameIn(r, tr[1]) : nameIn(r, (RX.runner.exec(t) || [])[1]);
      x.snap = /^(pass|run|sack|scramble)$/.test(x.kind);
      x.td = x.snap && /touchdown/i.test(ty) && !x.lost;
      x.first = x.snap && !x.lost && (x.td || (x.eOff === off && x.eDown === 1 && x.yds >= x.dist));
      plays.push(x);
    }
  }
  // possessions: each starts when a kickoff, a punt, a turnover or a missed kick hands the ball over. start = the play that did it
  // the newest plays can't be checked against later ones yet: more than a conversion's points with no scoring play beside it isn't believed until three plays agree
  evenScores(plays).forEach((x, i) => { x.i0 = i; });
  for (let k = Math.max(1, plays.length - 3); k < plays.length; k++) { const x = plays[k], w = plays[k - 1]; if (x.away + x.home - w.away - w.home > 2 && !x.score && !plays.slice(Math.max(1, k - 3), k).some((y) => y.score && y.away === plays[y.i0 - 1].away && y.home === plays[y.i0 - 1].home)) { x.away = w.away; x.home = w.home; } }
  const poss = []; let cur = null;
  plays.forEach((x, i) => {
    x.i = i;
    if (x.snap || x.kind === "fg" || x.kind === "punt" || x.kind === "flag") {
      if (x.off && (!cur || cur.done || cur.off !== x.off)) poss.push(cur = { off: x.off, start: i ? plays[i - 1].id : x.id, at: i - 1, plays: [], done: "", from: x.y2e });
      if (cur && cur.off === x.off) { cur.plays.push(x); x.p = poss.length - 1; }
    }
    if (cur && !cur.done && cur.off === x.off) {
      if (x.td) cur.done = "touchdown"; else if (x.kind === "fg") cur.done = /good/i.test(x.ty) && x.score ? "field goal" : "missed field goal"; else if (x.kind === "punt") cur.done = "punt"; else if (x.lost) cur.done = x.pick ? "interception" : "lost fumble";
      else if (x.snap && x.eOff && x.eOff !== cur.off) cur.done = x.down === 4 ? "stopped on 4th down" : "lost fumble"; else if (/safety/i.test(x.ty)) cur.done = "safety";
      if (cur.done) cur.endId = x.id;
    }
    if (cur && !cur.done && /^End of (Half|Game|Regulation)/i.test(x.ty)) { cur.done = "clock ran out"; cur.endId = x.id; }
    // the ball changed hands on this play and the next snap hasn't come yet: the next possession has already begun
    if (x.eOff && (x.kind === "kickoff" || (cur && cur.done && cur.done !== "clock ran out" && x.eOff !== cur.off)) && (!cur || cur.done || x.kind === "kickoff")) poss.push(cur = { off: x.eOff, start: x.id, at: i, plays: [], done: "", from: x.eY2e });
  });
  const ty = st.type || {};
  return { teams, sides, ids, names, plays, poss, box: sum.cut ? {} : boxOf(sum || {}), live: ty.state === "in", over: ty.state === "post", brk: /half ?time|^end of|delay/i.test(clean(ty.shortDetail || ty.detail)), per: Number(st.period) || 0, clock: clean(st.displayClock), league: clean(((sum.header || {}).league || {}).name) };
}
// the same summary as it stood after its first n plays (tuning on finished games: /api/read with `at`)
export function readCut(sum, n) {
  let left = n, last = null; const out = [], dr = sum.drives || {}, seen = new Set();
  for (const d of [...(dr.previous || []), ...(dr.current ? [dr.current] : [])]) { if (left <= 0 || seen.has(String(d.id))) continue; seen.add(String(d.id)); const p = (d.plays || []).slice(0, left); left -= p.length; if (p.length) { out.push(Object.assign({}, d, { plays: p })); last = p[p.length - 1]; } }
  const h = JSON.parse(JSON.stringify(sum.header)), c = h.competitions[0];
  c.status = { period: ((last || {}).period || {}).number, displayClock: ((last || {}).clock || {}).displayValue, type: { state: "in", shortDetail: /^End of Half/i.test(((last || {}).type || {}).text || "") ? "Halftime" : "" } };
  return Object.assign({}, sum, { cut: true, header: h, drives: { previous: out } });
}

const SCORE = /^(touchdown|field goal)$/, YDS = { rec: ["receiving", "receivingYards"], rush: ["rushing", "rushingYards"], pass: ["passing", "passingYards"] };
const gainOf = (x, kind, tid, n) => (x.snap && x.off === tid && (kind === "rush" ? x.kind === "run" && x.by === n : x.kind === "pass" && x.caught && (kind === "rec" ? x.to : x.qb) === n) ? x.yds : 0);
// a player's yards now: ESPN's box score when there is one, else counted from the plays
function ydsNow(G, kind, p) { const b = Number((G.box[YDS[kind][0] + "|" + p.tid + "|" + p.name] || {})[YDS[kind][1]]); return b >= 0 || b < 0 ? b : G.plays.reduce((a, x) => a + gainOf(x, kind, p.tid, p.name), 0); }
const footNums = (G, id) => (G.names[id] ? { pass: ydsNow(G, "pass", G.names[id]), rush: ydsNow(G, "rush", G.names[id]), rec: ydsNow(G, "rec", G.names[id]) } : null);

// ---- when there is something to say ----
// Football (DJ, Dec 27, 2026: "maybe a couple times per drive ... value than quantity"): one try as a drive starts, then one more after a play that changed it
// (a long gain, a sack or big loss, a long flag, into the red zone, a 4th down made), or on a long drive that has had nothing yet
// Long stoppages (DJ, Dec 29, 2026: "try to write analysis of some sort during longer stoppages of play"): breaks between quarters, halftime, the two-minute
// warning, timeouts, and anything else that holds up play for STILL. One line a stoppage, on top of the drive's own two, never soon after another line
export const STILL = 100000, stopGap = (why) => (/^(halftime|the end of)/.test(why) ? 45000 : 210000);
export const stalled = (L, now) => L.wall > 0 && now - L.wall >= STILL && now - L.wall < 25 * 60000;
function footStop(G, L, now) {
  if (/^End of Half/i.test(L.ty) || (G.brk && L.per === 2 && !secs(L.clock))) return L.per === 2 ? "halftime" : "the end of regulation, with overtime to come";
  if (/^End /i.test(L.ty)) return L.per === 4 ? "the end of regulation, with overtime to come" : "the end of the " + (L.per > 4 ? "overtime period" : ord(L.per) + " quarter");
  return /warning/i.test(L.ty) ? "the two-minute warning" : /timeout/i.test(L.ty) ? "a timeout" : stalled(L, now) ? "a long stoppage" : "";
}
export function readMoment(G, reads, now) {
  const L = G.plays[G.plays.length - 1], d = G.poss[G.poss.length - 1], last = reads[reads.length - 1];
  const said = reads.filter((x) => x.text).pop(), since = (x) => { const i = G.plays.findIndex((y) => y.id === x.pid); return G.plays.filter((y) => y.i > i && y.snap).length; };
  const why0 = G.live && L && d && G.plays.filter((x) => x.snap).length >= 8 ? footStop(G, L, now) : "", gap = L ? Math.abs(L.home - L.away) : 0;
  if (why0) {
    const over = L.per >= 4 && (gap >= 25 || (!secs(L.clock) && gap > 0) || (L.per === 4 && secs(L.clock) <= 120 && gap > 8)), had = reads.filter((x) => x.stop).pop();
    if (!over && !(had && !since(had)) && !reads.some((x) => x.pid === L.id && x.text) && !(said && now - Date.parse(said.at) < stopGap(why0))) return { why: why0, stop: 1, poss: d.start, pid: L.id };
  }
  if (said && said.stop && since(said) < 3) return null;   // the stoppage's line covers the start of what comes next
  if (!G.live || G.brk || !L || !d || d.done || !L.eOff && !d.plays.length) return null;
  const lead = Math.abs(L.home - L.away), left = secs(L.clock), yes = (why) => ({ why, poss: d.start, pid: L.id });
  if (L.per === 4 && ((left <= 120 && lead > 0 && score(G, d.off, L) > 0) || lead >= 25)) return null;   // running out the clock
  if (last && (last.pid === L.id || now - Date.parse(last.at) < 25000)) return null;
  const mine = reads.filter((x) => x.poss === d.start && !x.stop), snaps = d.plays.filter((x) => x.snap);
  if (!mine.length && snaps.length < 3) return yes("new");
  if (mine.filter((x) => x.text).length >= PER_DRIVE || mine.length >= TRIES || !L.snap && L.kind !== "flag" || L.eOff !== d.off) return null;
  const from = mine.length ? G.plays.findIndex((x) => x.id === mine[mine.length - 1].pid) : -1; if (snaps.filter((x) => x.i > from).length < GAP_SNAPS) return null;
  const mv = L.y2e - L.eY2e, why = L.kind === "sack" ? "sack" : mv >= 20 ? "long gain" : mv <= -5 ? "backed up" : L.kind === "flag" && Math.abs(mv) >= 10 ? "flag" : L.down === 4 && L.first ? "4th down made" : L.y2e > 20 && L.eY2e <= 20 ? "red zone" : "";
  return why ? yes(why) : !mine.some((x) => x.text) && snaps.length >= 6 ? yes("long drive") : null;
}
// ---- one idea, once ----
// What a fact is about: a player, or a team's 3rd downs, drives, threes... An idea used in a line can't come back in the same half (basketball: the same
// quarter) or in the next few lines, so a game never gets the same stat again and again
export function topicOf(t) {
  const m = /^([^(:,]+) \(|^([^:]+?) has scored \d|^([^:,]+), [^:]*quarterback:/.exec(t); if (m) return "p " + clean(m[1] || m[2] || m[3]);
  if (/^Halftime is|left in the (game|overtime);/.test(t)) return "clock";
  const d = /^(?:The )?(.+?) (?:drives so far|have no points on|have scored on each)/.exec(t); if (d) return "drives " + d[1];
  const c = /^(?:The )?(.+?) on 3rd down/.exec(t); if (c) return "3rd " + c[1];
  return clean(t.split(":")[0].replace(/\d+/g, "")).split(" ").slice(0, 7).join(" ");
}
export function freshFacts(F, G, reads) {
  const foot = F.sport === "football", part = (n) => (foot ? (n > 4 ? 3 : n > 2 ? 2 : 1) : n), now = part(G.plays[G.plays.length - 1].per), lines = reads.filter((x) => x.text), used = new Set();
  lines.forEach((x, i) => { const p = G.plays.find((y) => y.id === x.pid); if ((p && part(p.per) === now) || i >= lines.length - (foot ? 8 : 4)) (x.on || []).forEach((t) => used.add(t)); (x.on || []).forEach((t) => { if (ONCE.test(t.replace(/^p /, ""))) used.add(t); }); });
  F.facts = F.facts.filter((t, i) => i < F.base || /^Just now/.test(t) || !used.has(topicOf(t))); 
  // soccer: who has more of the ball up front is the easy line, so never twice running unless a red card makes it news
  const end = lines[lines.length - 1]; if (F.sport === "soccer" && end && /final third|attacking end|near [^.]{2,30} goal|at [^.]{2,30} end\b/i.test(end.text) && !/sent off/.test(F.why || "")) F.facts = F.facts.filter((t) => !/final third/.test(t));
  // mostly about the game being played (DJ, Dec 30, 2026): background only when none of the last three lines was, and never two marks within reach in a row
  const had = lines.slice(-3).map((x) => x.k); if (had.some((k) => /^(fun|vs|form)$/.test(k)) || !lines.length) F.facts = F.facts.filter((t) => !/^(About|Shared|Earlier|Coming in|Season rank)/.test(t)); if (had[had.length - 1] === "near") F.facts = F.facts.filter((t) => !/^Within reach/.test(t));
  F.past = lines.slice(-10).map((x) => x.text); return F;
}
const score = (G, tid, L) => { const h = G.teams[tid] && G.teams[tid].home; return h ? L.home - L.away : L.away - L.home; };

// ---- what Claude is given ----
// the players worth looking up: the quarterbacks, and each side's leaders in yards tonight, the team with the ball first
export function footStars(G) {
  const d = G.poss[G.poss.length - 1], out = [], sum = {}; G.plays.forEach((x) => { if (!x.snap) return; for (const [k, n] of [["pass", x.qb], ["rush", x.by], ["rec", x.to]]) if (n) { const o = sum[x.off + k + n] = sum[x.off + k + n] || { t: x.off, k, n, y: 0 }; o.y += gainOf(x, k, x.off, n); } });
  for (const t of [d && d.off, ...Object.keys(G.teams).filter((x) => !d || x !== d.off)]) for (const [k, n] of [["rec", 2], ["rush", 1], ["pass", 1]]) Object.values(sum).filter((o) => o.t === t && o.k === k && o.y >= 15).sort((a, b) => b.y - a.y).slice(0, n).forEach((o) => { const id = G.ids[t + "|" + o.n]; if (id && !out.includes(id)) out.push(id); });
  return out;
}
export function readFacts(G, reads, last, past, stop) {
  const PT = (past || {}).teams || {}, PP = (past || {}).players || {}, pOf = (tid, n) => PP[G.ids[tid + "|" + n]], up = (y, all) => all.find((t) => t > y), RY = [50, 75, 100, 125, 150, 200], QY = [200, 250, 300, 350, 400];
  const L = G.plays[G.plays.length - 1], d = G.poss[G.poss.length - 1], O = G.teams[d.off], D = Object.values(G.teams).find((t) => t.id !== d.off); if (!O || !D) return null;
  const f = [], o = O.name, df = D.name, snaps = G.plays.filter((x) => x.snap), mine = snaps.filter((x) => x.off === O.id), sc = score(G, O.id, L), A = G.teams[G.sides.away], H = G.teams[G.sides.home];
  const add = (s) => f.push(s), old = G.poss.filter((x) => x.off === O.id && x.done && x.plays.length), S = stop ? G.plays.filter((x) => x.eOff === O.id && x.i >= d.at).pop() || { eDown: 0, eY2e: d.from } : L, y2e = d.plays.length || S.eOff === O.id ? S.eY2e : d.from, idle = !!stop && !!d.done;   // S: the last play that says where the ball is. idle: nobody has it (halftime, after a score)
  add(`Score: ${A.name} ${L.away}, ${H.name} ${L.home}. ${L.per > 4 ? "Overtime" : ord(L.per) + " quarter"}, ${L.clock} left in it.`);
  if (stop) add(`Play is stopped: ${stop}.${idle ? ` The last drive, by the ${o}, ended with ${/^t|^m|^f/.test(d.done) ? "a " + d.done : d.done}.` : ""}`);
  if (!idle) {
    add(`The ${o} have the ball${S.eDown ? ": " + ord(S.eDown) + " and " + (S.eY2e <= S.eDist ? "goal" : S.eDist) + ", " : ", "}${y2e} yards from the end zone (${y2e > 50 ? "their own " + (100 - y2e) : y2e === 50 ? "midfield" : "the " + df + " " + y2e}).${y2e <= 45 ? " A field goal from here would be about " + (y2e + 18) + " yards." : ""}`);
    if (d.plays.length) {
      const s = d.plays.filter((x) => x.snap), rn = s.filter((x) => x.kind === "run"), P = d.plays[d.plays.length - 1], mv = P.y2e - P.eY2e;
      add(`This drive: started ${d.from} yards from the end zone, ${count(s.length, "play")}, ${count(rn.length, "run")} and ${count(s.length - rn.length, "pass play")}.`);
      if (s.length >= 3) add(`This drive's plays before the last one: ${s.filter((x) => x !== P).slice(-3).map((x) => `${ord(x.down)} and ${x.dist}, ${x.kind === "run" ? "a run" : x.kind === "sack" ? "a sack" : x.kind === "scramble" ? "a scramble" : x.caught ? "a catch" : "an incomplete pass"}${x.kind === "pass" && !x.caught ? "" : ` for ${x.yds} yards`}`).join("; ")}.`);
      add(`The last play: ${P.t.slice(0, 260)}${P.eOff === O.id && Math.abs(mv) < 100 ? ` It moved the ball ${mv >= 0 ? "forward " + mv : "back " + -mv} yards.` : ""}${mv < 0 && P.y2e <= 45 ? ` Before it, a field goal would have been about ${P.y2e + 18} yards.` : ""}`);
    } else {
      add(`This drive is just starting. How they got the ball: ${L.t.slice(0, 260)}`);
      if (old.length >= 3 && y2e < Math.min(...old.map((x) => x.from)) - 4) add(`This is the ${o}' best starting spot of the game.`);
    }
    if (!d.plays.length) add(y2e >= 60 ? "That is an ordinary starting spot or a long field, not a head start." : y2e <= 45 ? "That is a short field." : "That is a slightly better starting spot than usual.");
  }
  const base = f.length;   // where things stand: always known, whatever the line is built on
  if (old.length) add(`${o} drives so far, first to latest: ${old.map((x) => x.done).join(", ")}.`);
  const theirs = G.poss.filter((x) => x.off === D.id && x.done && x.plays.length); if (theirs.length) add(`${df} drives so far, first to latest: ${theirs.map((x) => x.done).join(", ")}.`);
  let dry = 0; while (dry < old.length && !SCORE.test(old[old.length - 1 - dry].done)) dry++; if (dry >= 3 && dry < old.length) add(`The ${o} have no points on their latest ${dry} drives.`);
  let hot = 0; while (hot < old.length && SCORE.test(old[old.length - 1 - hot].done)) hot++; if (hot >= 2) add(`The ${o} have scored on each of their latest ${hot} drives.`);
  // points in a row by one team
  let run = 0, who = ""; for (let k = G.plays.length - 1; k > 0; k--) { const a = G.plays[k], b = G.plays[k - 1], da = a.away - b.away, dh = a.home - b.home; if (da > 0 || dh > 0) { const w = da > 0 ? A.name : H.name; if (who && w !== who) break; who = w; run += Math.max(da, dh); } }
  // a score that isn't on the board yet (the points can arrive a play or two late) may have ended the run: say nothing until it is
  const late = G.plays.slice(-3).some((x) => x.score && x.i && x.away === G.plays[x.i - 1].away && x.home === G.plays[x.i - 1].home && L.away === x.away && L.home === x.home);
  if (run >= 10 && !late) add(`The ${who} have scored the last ${run} points.`);
  // one team's side of it: habits, receivers and runners, the quarterback, sacks taken, big gains, trips near the end zone
  const about = (O, D) => {
    const o = O.name, df = D.name, mine = snaps.filter((x) => x.off === O.id), old = G.poss.filter((x) => x.off === O.id && x.done && x.plays.length);
    // how they open each new set of downs
    const f1 = mine.filter((x) => x.down === 1 && x.kind !== "scramble"), r1 = f1.filter((x) => x.kind === "run").length, h1 = f1.slice(-6);
    if (f1.length >= 6) add(`${o} on 1st down in this game: runs on ${r1} of ${f1.length}, passes on ${f1.length - r1}. Of the latest ${h1.length}: runs on ${h1.filter((x) => x.kind === "run").length}, passes on ${h1.filter((x) => x.kind !== "run").length}.`);
    const t3 = mine.filter((x) => x.down === 3), c3 = t3.filter((x) => x.first).length; if (t3.length >= 3) add(`${o} on 3rd down: ${c3} for ${t3.length}.${(PT[O.id] || {}).third ? ` This season they make ${Math.round(PT[O.id].third)}% of them.` : ""}`);
    const t7 = t3.filter((x) => x.dist >= 7); if (t7.length >= 3 && t7.length < t3.length) add(`${o} on 3rd down with 7 yards or more to go: ${t7.filter((x) => x.first).length} for ${t7.length}.`);
    // receivers and runners, counted from the plays
    const rec = {}; mine.forEach((x) => { if (x.kind !== "pass" || !x.to) return; const r = rec[x.to] = rec[x.to] || { n: x.to, tgt: 0, c: 0, y: 0, half: 0, t3: 0 }; r.tgt++; if (x.down === 3) r.t3++; if (x.per > 2) r.half++; if (x.caught) { r.c++; r.y += x.yds; } });
    const B = (k, n) => G.box[k + "|" + O.id + "|" + n] || {}, own = (a, b) => (a >= 0 ? a : b);
    Object.values(rec).forEach((r) => { const b = B("receiving", r.n); r.c = own(b.receptions, r.c); r.y = own(b.receivingYards, r.y); r.tgt = Math.max(r.c, own(b.receivingTargets, r.tgt)); });
    const top = Object.values(rec).sort((a, b) => b.tgt - a.tgt || b.y - a.y).slice(0, 3).filter((r) => r.tgt >= 3);
    top.forEach((r) => add(`${r.n} (${o}): ${count(r.c, "catch", "catches")} for ${r.y} yards on ${count(r.tgt, "target")}${L.per > 2 && r.half ? ", " + count(r.half, "target") + " since halftime" : ""}${r.t3 >= 2 ? ", " + r.t3 + " of the targets on 3rd down" : ""}.${pastSay(pOf(O.id, r.n), "rec", "receiving yards", up(r.y, RY))}`));
    const car = {}; mine.forEach((x) => { if (x.kind !== "run" || !x.by) return; const r = car[x.by] = car[x.by] || { n: x.by, c: 0, y: 0 }; r.c++; r.y += x.yds; });
    Object.values(car).forEach((r) => { const b = B("rushing", r.n); r.c = own(b.rushingAttempts, r.c); r.y = own(b.rushingYards, r.y); });
    Object.values(car).sort((a, b) => b.c - a.c).slice(0, 2).filter((r) => r.c >= 4).forEach((r) => add(`${r.n} (${o}): ${r.c} carries for ${r.y} yards.${pastSay(pOf(O.id, r.n), "rush", "rushing yards", up(r.y, RY))}`));
    const qb = (mine.filter((x) => x.qb).slice(-1)[0] || {}).qb; if (qb) { const q = mine.filter((x) => x.kind === "pass" && x.qb === qb), c = q.filter((x) => x.caught), l5 = q.slice(-6), b = B("passing", qb); if (q.length >= 5) add(`${qb}, ${o} quarterback: ${own(b.completions, c.length)} for ${own(b.passingAttempts, q.length)}, ${own(b.passingYards, c.reduce((s, x) => s + x.yds, 0))} yards, ${count(own(b.passingTouchdowns, q.filter((x) => x.td).length), "touchdown")}, ${count(own(b.interceptions, q.filter((x) => x.pick).length), "interception")}. ${l5.filter((x) => x.caught).length} for the latest ${l5.length}.${pastSay(pOf(O.id, qb), "pass", "passing yards")}`); }
    const sk = mine.filter((x) => x.kind === "sack"); if (sk.length >= 2) add(`The ${df} have ${sk.length} sacks in this game${sk.filter((x) => x.p === G.poss.length - 1).length ? ", " + sk.filter((x) => x.p === G.poss.length - 1).length + " on this drive" : ""}.${(PT[D.id] || {}).sacks ? ` They average ${PT[D.id].sacks} a game.` : ""}`);
    const big = mine.filter((x) => /pass|run|scramble/.test(x.kind) && !x.lost && x.yds >= 20 && (x.kind !== "pass" || x.caught)); if (big.length >= 2) add(`${o} gains of 20 yards or more: ${big.length}, the longest ${Math.max(...big.map((x) => x.yds))} yards.`);
    const rz = old.filter((x) => x.plays.some((y) => y.y2e <= 20)); if (rz.length >= 2) add(`${o} drives that reached the ${df} 20 in this game: ${rz.length}, with ${count(rz.filter((x) => x.done === "touchdown").length, "touchdown")} and ${count(rz.filter((x) => x.done === "field goal").length, "field goal")}.${(PT[O.id] || {}).rz ? ` This season ${Math.round(PT[O.id].rz)}% of their trips there end in a touchdown.` : ""}`);
    // what is working: yards a play on the ground and through the air (sacks and scrambles belong to passing), and before and after halftime
    const avg = (l) => (l.reduce((a, x) => a + (x.pick ? 0 : x.yds), 0) / l.length).toFixed(1), R = mine.filter((x) => x.kind === "run"), W = mine.filter((x) => x.kind !== "run"), a1 = mine.filter((x) => x.per <= 2), a2 = mine.filter((x) => x.per > 2);
    if (R.length >= 6 && W.length >= 6) add(`${o} yards a play today: ${avg(R)} on ${R.length} runs, ${avg(W)} on ${W.length} pass plays.`);
    if (a1.length >= 12 && a2.length >= 8 && Math.abs(avg(a1) - avg(a2)) >= 1.5) add(`${o} yards a play, by half: ${avg(a1)} before halftime, ${avg(a2)} since.`);
    const gift = G.poss.filter((x, i) => x.off === O.id && x.done && i && /interception|lost fumble/.test(G.poss[i - 1].done) && G.poss[i - 1].off === D.id); if (gift.length) add(`${o} drives that began with a takeaway: ${gift.map((x) => x.done).join(", ")}.`);
  };
  about(O, D); about(D, O);   // which of them have to do with the latest plays is sorted out in read-now.js
  if (L.per === 2 || L.per >= 4) { const s = secs(L.clock); if (s <= 240) add(L.per === 2 ? `Halftime is ${L.clock} away.` : `${L.clock} left in the ${L.per > 4 ? "overtime" : "game"}; the ${o} ${sc > 0 ? "lead by " + sc : sc < 0 ? "trail by " + -sc : "are tied"}.`); }
  return { sport: "football", teams: [O, D], facts: f, base, stop, fresh: !d.plays.length, off: O, def: D, pid: L.id, poss: d.start };
}

export const RD_SCHEMA = { type: "object", additionalProperties: false, required: ["from", "text", "kind", "about", "worth"], properties: { from: { type: "array", items: { type: "integer" } }, text: { type: "string" }, kind: { type: "string", enum: Object.keys(KINDS) }, about: { type: "string", enum: ["away", "home", "both"] }, worth: { type: "boolean" } } };
const STOP_WHY = (w, wide) => `play is stopped (${w}), so there is time to read. ${!wide ? "Explain what just happened: how that drive, run or goal came about, who was behind it, or what it changed" : "Take a step back: " + (/^(halftime|the end of)/.test(w) ? "what has decided the game so far, or the one thing to watch when play starts again" : "one thing about how this game is going, for either team, that is easy to miss while the ball is moving")}. ${w === "a long stoppage" ? "Why play is stopped is not known: never mention or guess the reason" : "Don't mention the stoppage itself"}`;
const FOOT_WORDS = {
  game: "football",
  why: (F, m) => (m.why === "new" ? "the " + F.off.name + " have the ball" + (F.fresh ? " and this drive is just starting" : "") : m.why === "long drive" ? "this drive is getting long. Say what is keeping it going or what could stop it" : "the last play mattered (" + m.why + ")"),
  tips: `- After a sack, a flag or a long gain, say what it changed.
- A habit means more of the same: when a team keeps running on 1st down, never tell a fan to expect a pass, or the other way round.`,
  feel: `- "Harlan has already blown past his usual 48 yards, and there is still a half to play."
- "The Comets make 46% of their 3rd downs this season. Today they are 1 for 7."
- "Harlan sees the ball when it matters: 4 of his 6 targets have come on 3rd down."
- "The Comets have run on 9 of 11 1st downs. One throw there would catch everybody leaning."
- "Nobody has slowed the Comets on the ground: 5 runs on this drive, 41 yards."
- "Reed has gone cold: 2 of his last 8, after hitting his first six."
- "That sack hurts: a 41-yard field goal is now about 50."
- "Three straight Comets drives have ended without a 1st down, after scoring on their first three."`,
};
export function readPrompt(F, moment, reads) {
  const W = F.sport === "hoops" ? HOOPS_WORDS : F.sport === "hockey" ? HOCKEY_WORDS : F.sport === "soccer" ? SOCCER_WORDS : FOOT_WORDS, past = (reads || []).filter((x) => x.text).slice(-10).map((x) => "- " + x.text);
  const kinds = (reads || []).filter((x) => x.text && x.k).slice(-3).map((x) => x.k);
  // over a game: an extra in a stoppage once four lines have gone by without one, and something to watch for when it has been a while
  const ks = (reads || []).filter((x) => x.text).map((x) => x.k), nudge = !F.wide ? "" : F.stop && ks.length >= 4 && !ks.slice(-4).some((k) => /^(fun|vs|form|near)$/.test(k)) ? " It has been a while since an extra, and there is time now: use one if a good one is above." : ks.length >= 3 && !ks.slice(-3).includes("watch") ? " It has been a while since something to watch for: make this one if the facts point at it." : "";
  const words = `You write the analysis inside a live ${W.game} game's play-by-play in a sports app: a few lines a game, each one there to make the game smarter and more fun to follow. Most of them are about this game: what is working and what isn't, what changed, who is driving it, why the score looks the way it does, and what that means for what to watch next. Now and then a fun fact, a mark somebody is closing in on, or an earlier meeting is a nice extra.

What is known, counted from this game's plays and looked up from this season:
${F.facts.map((x, i) => i + 1 + ". " + x).join("\n")}

Why now: ${F.stop ? STOP_WHY(F.stop, F.wide) : W.why(F, moment)}. ${F.wide ? "The line doesn't have to be about that moment, but it should help make sense of this game." : "The line has to be about what just happened: the latest plays, the drive, run or goal they were part of, the players in them, or what they changed. A fan who has just seen those plays has to get at once why this line is here. The facts that start with Just now are the best place to begin, and a player's or team's numbers today can show why it matters."}
${past.length ? "\nThe latest lines already shown, oldest first. Never the same stat or idea again, and the same player only when he has just done something new:\n" + past.join("\n") + "\n" : ""}
from: the numbers of the one or two facts your line is built on, and no more.
kind: what the line is.
${Object.entries(KINDS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
about: the team the line is about, ${F.teams.map((t) => `${t.home ? "home" : "away"} for the ${t.name}`).join(", ")}, or both only when it really compares the two. 
${kinds.length ? `The latest lines were: ${kinds.join(", ")}. Go for a different kind from the last one when a good one is there. watch, stat and flow are the main ones; fun, near, vs and form are the extras.` : "watch, stat and flow are the main ones; fun, near, vs and form are the extras."}${nudge}
text: ONE idea, in one or two short sentences, 140 characters at most.
- Never predict. Nothing about who will win, score or finish with what, and no hints at how likely something is. "watch" points at a player, a matchup, a foul count or a habit and says why it's worth an eye, and leaves the outcome open.
- Best of all is a line that connects two things in this game: a run and what the other team stopped doing, a lead and where it was built, a player and what everyone around him has done, a habit and what it is costing them. Say what it means, not only the number, and only what the facts support.
- The season is there to explain today (a team far off its usual, a player well past his). An extra has to be better than anything this game offers right now, and is best when it ties to something happening.
- Pick what would make a fan turn to the person next to them. A line is not a list: compare two things at most ("36% this season, 0 for 6 today" is one comparison and is already plenty). Four numbers in the whole line at most, counting both halves of "3 for 11".
- A fun fact stands on its own: one or two details about the player, tied to today when the facts allow it (a home state, a birthday, a big game going). Heights, drafts and hometowns are only worth it when they are surprising, or when that player is in the middle of this game.
${F.sport !== "football" ? "" : "- 3rd down numbers are the easy way out: use them only when they are startling and no line has yet.\n"}- Use only the facts you listed in from (and where things stand, and the ones that start with Just now), with their numbers and names exactly as given and about the same thing. No other stats, nothing you know from elsewhere, no injuries, no guesses at why something is so.
- Season numbers and today's numbers must be clear apart: say "this season", "coming in" or "today". Never "tonight": it may be an afternoon game.
- Never just repeat the score, the clock or the last play: they can see those.
- Lead with the point. "X averages 48 a game. He has 71 today" is one way to build a line and gets old fast: never build it that way when one of the last three lines did.
- Vary how the lines are built: no "Watch" or "Keep an eye on" when one of the last three lines had it. Say what a player or team did, never what they are trying to do or looking for, and no verdicts on a player ("not the man to trust").
${W.tips}${F.women ? "\n- The players are women: she and her, never he or his." : ""}
- Read it back as a person would say it: "both Comets goals", not "two of the Comets' 2 goals". Who starts and who comes off the bench is known only where a fact says so.
- It has to be plain which team it is about. Whenever a player is named, name that player's team in the line too: "Harlan has 3 of the Comets' 4 runs", "the Comets' Harlan", "Harlan has done it all for the Comets here". Never a player alone, never "Comets Harlan", and never a team stat without the team. A position (guard, center, winger) only when a fact gives it. There is no logo beside the line, so the words have to do it.
- Players by last name, teams by nickname. Everyday words, not coach talk. No exclamation marks, no dashes between clauses, no emoji, no "I", "we" or "you", nothing about data or how things are counted.
The right feel (made-up teams, names and numbers; never borrow their phrases):
${W.feel}
- "Harlan is a long way from home: he grew up in Oslo, Norway, and is only a freshman."
- "Harlan and Reed both went to college at Tulsa. Today they are on opposite sides."
worth: true when a fan who is watching closely would understand this game better for it, say "huh, I didn't know that", or watch the next plays with something new to look at. A line that says again where things stand, what the last play did and nothing more, or that a moment is important is not worth it. Showing how a score or a swing came about, who was behind it, or what it changed in the game is.
When nothing here is, answer with an empty from, an empty text and worth false. Staying quiet is better than filler.${F.stop ? " But play is stopped now and a fan is waiting, so try harder: unless every fact here is dull or already used, there is a line in one of them." : ""}`;
  return F.sport === "soccer" ? noThe(words.replace("teams by nickname. ", "teams as named above. ").replace(/ A position \(guard[^.]*\./, " A position only when a fact gives it."), F.teams) : words;
}

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
// is this line fit to show? "" when it is, or the reason it isn't. The numbers and names have to be ones Claude was given
export function readCheck(ans, F) {
  const t = clean(ans && ans.text); if (!t) return "";
  if (t.length < 25) return "it was too short"; if (t.length > 170) return "it was too long (" + t.length + " characters, 140 at most)";
  if (F.G) { const m = teamsIn(t, F.G); if (!m.named) return "it doesn't say which team it is about: name the team, and the team of any player in it"; const off = wrongTeam(t, F.G); if (off) return off; }
  if (F.sport === "soccer") { const w = (/\b(striker|midfielder|winger|defender|(?:full|left|right|cent(?:er|re))[- ]?back)\b/i.exec(t) || [])[1], c = ((ans || {}).from || []).map((n) => F.facts[n - 1]).join(" "); if (w && !c.toLowerCase().includes(w.toLowerCase())) return "it gave a player's position, which isn't in the facts"; }
  else if (F.sport !== "football" && /\b(guard|forward|center|winger|wing|defenseman|big man)\b/i.test(t)) return "it gave a player's position, which isn't in the facts";
  if (!/[.?]$/.test(t)) return "the sentence was not finished";
  if ((t.replace(/\b\d(st|nd|rd|th)\b/g, "").match(/\d+(\.\d+)?/g) || []).length > (F.sport === "football" ? 5 : 6)) return "it was a list of numbers";
  if (/[{}<>*#_`!—–]|\p{Extended_Pictographic}/u.test(t)) return "it had an exclamation mark, a dash or stray symbols";
  if (/(^|[^\w'’])(I|I['’]\w+|me|my|we|we['’]\w+|our|us|you|your)(?![\w'’])/i.test(t)) return "it used I, we or you";
  const cited = [...new Set((ans || {}).from || [])].map((n) => F.facts[n - 1]).filter(Boolean).join(" "); if (/\b(never|career|ever)\b/i.test(t) && !(/career/i.test(t) && /career/.test(cited)) && !/this season|today/i.test((t.match(/[^.?]*\b(never|career|ever)\b[^.?]*/i) || [""])[0])) return "it said never or ever, and the numbers only cover this season";
  const yr = /this season|usual|average|norm\b/i; if (yr.test(t) && (F.past || []).length > 1 && F.past.slice(-2).every((x) => yr.test(x))) return "the last two lines set someone against their season too: build this one on how the game itself has gone";
  if (/\btonight\b/i.test(t)) return "it said tonight, which may be wrong for the time of day: say today, or so far";
  if (/\b(play-?action|trick play|flea flicker|screen)\b/i.test(t)) return "it guessed at a kind of play the facts don't cover";
  if (/\b(ESPN|data|facts?|stats? (say|show)|according|likely|probab\w*|guarantee\w*|predict\w*|(will|should|going to) (score|punt|win|lose|run|throw|convert|finish|reach|get|break|hold))\b/i.test(t)) return "it said how likely something is, stated the future as a fact, or talked about its source";
  const from = [...new Set(ans.from || [])].map((n) => F.facts[n - 1]).filter(Boolean); if (!from.length || from.length > 3) return "from has to name the one or two facts the line is built on";
  const swing = /^(sack|backed up|flag)$/.test(F.why || "") && /field goal/i.test(t);   // what a loss did to a kick is news; anything else about the last play isn't
  if (!swing && !ans.from.some((n) => n > F.base && F.facts[n - 1] && topicOf(F.facts[n - 1]) !== "clock")) return "it only says what a fan can already see on the screen";
  const src = F.facts.filter((x, i) => i < F.base || /^Just now/.test(x)).join(" ") + " " + from.join(" "), known = new Set((src.match(/\d+(\.\d+)?/g) || []).map(Number));
  for (const m of t.match(/\d+(\.\d+)?/g) || []) if (!known.has(+m)) return "the number " + m + " isn't in the facts it named";
  for (const w of t.toLowerCase().match(/[a-z]+/g) || []) if (WORDS[w] > 2 && !known.has(WORDS[w])) return "the number " + w + " isn't in the facts it named";
  const has = new Set((F.facts.join(" ") + " " + F.teams.map((x) => x.name + " " + x.city).join(" ") + " Red Zone").match(/[A-Z][\w'’\-]+/g) || []);
  for (const m of t.matchAll(/[A-Z][\w'’\-]+/g)) { const w = m[0].replace(/['’]s?$/, ""); if (m.index && !/[.?:] $/.test(t.slice(0, m.index)) && !has.has(w) && !has.has(m[0])) return "the name " + m[0] + " isn't in what it was given"; }
  return "";
}
// the second read, before anyone sees it: does every part of the line follow from the numbers?
export const RD_REVIEW = { type: "object", additionalProperties: false, required: ["check", "ok", "problem", "recent", "worth"], properties: { check: { type: "string" }, ok: { type: "boolean" }, problem: { type: "string" }, recent: { type: "boolean" }, worth: { type: "boolean" } } };
export function readReview(F, ans) {
  return `A sports app is about to show this callout during a live ${F.sport === "hoops" ? "basketball" : F.sport} game: "${clean(ans.text)}"

What is known, counted from this game's plays and looked up from this season:
${F.facts.map((x) => "- " + x).join("\n")}

check: go through the line one claim at a time, next to what is known, in 60 words at most.
ok: false only when something in it is really wrong:
- a number is put on the wrong player, team${F.sport === "football" ? ", down" : ""} or part of the game, or a season number is passed off as today's;
- it says something happened, or is true of a player or this game, that isn't above or doesn't follow from it;
- it says what a player or team is trying to do, wants or is looking for, when the numbers can't show that;
- it predicts: who will win, score or reach a number, or how likely that is. Pointing at something to watch, or at how close a mark is, isn't a prediction;
- it mixes up the teams${F.sport === "football" ? " or which one has the ball" : ""}, or gives a cause the numbers don't show;
- a sentence makes no sense to a fan of the sport.
Otherwise ok is true. Leaving things out, rounding down to the point, or a wording you would have put differently is always fine.
problem: when ok is false, what is wrong in one short sentence; otherwise an empty string.
recent: is it about what just happened? true when it is about the latest plays above (the facts that start with Just now are all about them): the players in them, the drive, run or goal they belong to, or what they changed for a team. false when it is about a player or a team's numbers that the latest plays had nothing to do with.
worth: does it add to the game for someone who is watching? true when it helps make sense of this game (what is working, what changed, who is behind it), gives something specific to keep an eye on, ${F.sport === "soccer" ? "shows a player running this match or one who started and has hardly been in it, " : ""}or points out a pattern they likely hadn't put together, and for a really good fun fact, a mark a player is close to or a telling earlier meeting.${F.stop ? " Play is stopped right now and the fan has time, so a line that sums up something true and specific about how this game has gone is worth it too." : ""} false when it mostly says again what is on the screen (score, down, spot, last play), only says that a moment matters, is a dull detail about a player nobody is watching, strings unrelated numbers together, or repeats an idea from the lines already shown. Already shown:
${(F.past || []).map((x) => "- " + x).join("\n") || "- none yet"}`;
}

// ---- POST /api/read {pass, ev, path} ----
// The Live feed asks after each new play while the page is open and on screen. Everything is decided here, from ESPN's own summary (the app
// only names the game): sees if there is a moment worth a line, and if so writes one for everyone.
// Saved in live/read-<ESPN event> { reads: { <play id>: { poss, pid, text, k: what kind of line (KINDS), at, quiet } }, lock }.
// DJ's exception to "Claude only on a tap" (Dec 27, 2026), for this feature alone. Stopped by RD_GAME, RD_DAY and the daily Claude budget.
export const RD_OPEN = { football: true, basketball: true, hockey: true, soccer: true };   // who gets it: true = everyone (football, DJ, Dec 27, 2026: "Add the analysis for all users"; basketball and hockey, DJ, Dec 29; soccer, DJ, Jan 1, 2027), false = only the admin (DJ) and the test account
const LOCK_MS = 60000, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const parsed = (b) => { try { return JSON.parse((b.content || []).filter((x) => x.type === "text").map((x) => x.text).join("")); } catch (e) { return null; } };

// writes one line and has it read a second time; up to one rewrite. { ans } or { quiet, why } or { err }, with what it cost
export async function readWrite(ask, F, moment, reads) {
  const spent = { input_tokens: 0, output_tokens: 0 }, tries = []; let bad = "";
  const go = async (schema, words) => {
    const out = await ask(schema, words); if (!out || !out.ok) return { err: out ? out.status + " " + JSON.stringify(out.body || {}).slice(0, 160) : "no answer" };
    const u = out.body.usage || {}; spent.input_tokens += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0); spent.output_tokens += u.output_tokens || 0;
    return { o: out.body.stop_reason === "end_turn" ? parsed(out.body) : null };
  };
  for (let k = 0; k < 2; k++) {
    const w = await go(RD_SCHEMA, readPrompt(F, moment, reads) + (bad ? "\n\nAn earlier line was turned away: " + bad + ". Write one without that problem, or stay quiet." : "")); if (w.err) return { err: w.err, spent, tries };
    if (w.o && F.sport === "soccer") w.o.text = noTheName(clean(w.o.text), F.teams);
    bad = w.o ? readCheck(w.o, F) : "it was not finished";
    if (!bad && !clean(w.o.text)) return { quiet: true, why: "nothing to say", spent, tries };
    if (!bad && !w.o.worth) { tries.push({ text: clean(w.o.text), bad: "not worth it (writer)" }); return { quiet: true, why: "not worth it", spent, tries }; }
    let dull = false;
    if (!bad) { const v = await go(RD_REVIEW, readReview(F, w.o)); if (v.err) return { err: v.err, spent, tries }; dull = !!(v.o && v.o.ok && !v.o.worth); bad = !v.o ? "it could not be checked" : v.o.ok ? "" : clean(v.o.problem).replace(/\.$/, "").slice(0, 300) || "the second read turned it away"; w.recent = !!(v.o && v.o.recent); if (!bad && !dull && !w.recent && !F.wide) bad = "it has nothing to do with what just happened"; }
    tries.push({ text: clean((w.o || {}).text), bad });
    if (dull) { tries[tries.length - 1].bad = "not worth it (second read)"; return { quiet: true, why: "not worth it", spent, tries }; }
    // the logo on it: the one team it names, or when it names both, the one it is about
    const sd = bad || !F.G ? "" : teamsIn(clean(w.o.text), F.G).side;
    if (!bad) return { ans: { text: clean(w.o.text), t: sd === "both" || !sd ? w.o.about : sd, w: w.recent ? 0 : 1, k: kindOf(w.o.from.filter((n) => n > F.base).map((n) => F.facts[n - 1] || ""), w.o.kind), on: [...new Set(w.o.from.filter((n) => n > F.base && F.facts[n - 1]).map((n) => topicOf(F.facts[n - 1])))] }, spent, tries };
  }
  return { quiet: true, why: bad, spent, tries };
}

// the three sports: how each reads ESPN's summary, picks its moments and counts its facts
const FOOT = { game: (sum) => readGame(sum), cut: readCut, moment: readMoment, facts: readFacts, nums: footNums, stars: footStars, max: 4 };
const HOOPS = { game: (sum, path) => Object.assign(hoopsGame(sum, path), { nba: /\/nba$/.test(path), women: /wnba|womens/.test(path) }), cut: hoopsCut, moment: hoopsMoment, facts: hoopsFacts, nums: hoopsNums, stars: hoopsStars, max: 3 };
const HOCKEY = { game: (sum) => hockeyGame(sum), cut: hockeyCut, moment: hockeyMoment, facts: hockeyFacts, nums: hockeyNums, stars: hockeyStars, max: 4 };
const SOCCER = { game: (sum) => soccerGame(sum), cut: soccerCut, moment: soccerMoment, core: coreOf, facts: soccerFacts, nums: soccerNums, stars: soccerStars, max: 4 };
export const kitOf = (path) => (/^football\//.test(path) ? FOOT : /^hockey\//.test(path) ? HOCKEY : /^soccer\//.test(path) ? SOCCER : HOOPS);
// what the page gets: every line so far, oldest first. Lines from before Dec 30, 2026 have no kind, and any prediction they made is left out
// FIXED: lines that turned out wrong, by play, with what they should have said (Miami at Utah, Dec 30, 2026: it said "the last 14 points"; it was 7)
// The Bears line (Dec 31, 2026): ESPN had the extra point good at first, so it said "from 9 to 2"
const FIXED = { "401874431704": "The Bears went 76 yards in 11 plays, 10 of them throws, and the touchdown cut the Tigers' lead from 9 to 3.", "401874299486": "The Utes' offense still comes in bursts: an 85-yard gain is one of only 2 plays of 20 or more." };
const shown = (reads, G) => reads.filter((x) => x.text).map((x) => ({ pid: x.pid, t: x.t || teamsIn(x.text, G).side, s: x.s && aboutScore(x.text, G) ? x.s : undefined, text: FIXED[x.pid] || x.text, at: x.at, k: KINDS[x.k] ? x.k : "" }));
// a tuning run may bring the lines a replay has shown so far
const prevOf = (p) => (Array.isArray(p) ? p : []).slice(-RD_GAME).map((x) => ({ pid: String(x.pid || ""), poss: String(x.poss || ""), text: clean(x.text).slice(0, 200), k: String(x.k || "").slice(0, 10), at: String(x.at || "").slice(0, 30), quiet: x.quiet ? 1 : 0, stop: x.stop ? 1 : 0, w: x.w ? 1 : 0, on: (Array.isArray(x.on) ? x.on : []).slice(0, 3).map((t) => String(t).slice(0, 80)) }));

// Followed games (DJ, Dec 29, 2026: "only write for live feeds being followed, but I find myself leaving the Slate app for short periods"): an open Live feed
// puts its game on live/read-on { games: { <ESPN event>: { path, at } } }, refreshed every few minutes. The twice-a-minute alert pass (worker/alerts.js) reads
// that list with its own documents and keeps asking for each game until KEEP after the last time anyone had it open
export const KEEP = 30 * 60000, KEEP_MAX = 4; const KEEP_MARK = 3 * 60000;
export const keepList = (doc, now) => Object.entries((doc || {}).games || {}).filter(([ev, g]) => /^\d+$/.test(ev) && g && now - Date.parse(g.at) < KEEP).sort((a, b) => (a[1].at < b[1].at ? 1 : -1)).slice(0, KEEP_MAX);
async function follow(env, x, ev, path, docPath) {
  const now = Date.now(), at = new Date(now).toISOString(), on = Object.fromEntries(keepList(await x.getDoc(env, "live/read-on"), now)); on[ev] = { path, at };
  await Promise.all([x.putDoc(env, "live/read-on", { games: on }), x.mergeDoc(env, docPath, { followed: at })]);
}

export async function readRoute(env, me, p, x) {   // x: { json, ctx, getDoc, putDoc, mergeDoc, ask, logUsage, ctDay, keep: asked by the alert pass, not a phone }
  const ev = String(p.ev || ""), path = String(p.path || "");
  if (!/^\d{3,14}$/.test(ev) || !/^(football\/(nfl|college-football)|basketball\/(nba|wnba|mens-college-basketball|womens-college-basketball)|hockey\/nhl|soccer\/(all|eng\.(1|fa)|uefa\.(champions|europa|nations|euroq)|esp\.1|ita\.1|ger\.1|fra\.1|usa\.1|fifa\.(friendly|world|worldq\.(uefa|conmebol|concacaf))|conmebol\.america|concacaf\.(gold|nations\.league)))$/.test(path)) return x.json({ error: "bad target" }, 400);
  if (!RD_OPEN[path.split("/")[0]] && !me.admin && me.id !== "tester") return x.json({ ok: true, off: true, reads: [] });
  const docPath = "live/read-" + ev, tune = me.id === "tester" && Number(p.at) > 0;
  const espn = fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${ev}`, { cf: { cacheTtl: 5 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const K = kitOf(path), doc = tune ? {} : (await x.getDoc(env, docPath)) || {}, all = (tune ? prevOf(p.prev) : Object.values(doc.reads || {})).sort((a, b) => (a.at < b.at ? -1 : 1));
  const sum = await espn; if (!sum) return x.json({ error: "Couldn't reach ESPN" }, 502);
  const G = K.game(tune ? K.cut(sum, Math.min(900, Number(p.at))) : sum, path), reads = all.filter((x) => !scoreMoved(x, G)), last = reads[reads.length - 1], now = tune ? (G.plays[G.plays.length - 1] || {}).wall + (p.late ? STILL : 0) || 0 : Date.now();   // late: as if nothing had happened since that play
  // the app asks for soccer as "all"; the season's numbers are looked up under the match's own league
  const slug = ((sum.header || {}).league || {}).slug, home = path === "soccer/all" && /^[a-z0-9._]{3,40}$/.test(slug || "") ? "soccer/" + slug : path;
  tellApart(G); G.around = aroundOf(sum, path);
  if (!tune && !x.keep && G.live && !(Date.now() - Date.parse(doc.followed) < KEEP_MARK)) x.ctx.waitUntil(follow(env, x, ev, path, docPath).catch(() => {}));
  const moment = reads.length >= RD_GAME || (!tune && /^football/.test(path) && tryPending(G, now)) ? null : K.moment(G, reads, now);
  const done = (more) => x.json(Object.assign({ ok: true, reads: shown(reads, G) }, more));
  if (!moment) return done();
  const lock = doc.lock || {}; if (lock.pid === moment.pid && Date.now() - Date.parse(lock.at) < LOCK_MS) return done({ busy: true });
  if (K.core && x.keep && Date.now() - Date.parse(doc.followed) < KEEP_MARK + 90000) return done();   // soccer: a phone is still there, and its line has the full feed to go on
  if (K.core && !tune && !x.keep && p.core === undefined) return done({ core: 1 });   // soccer: a moment is due, so the phone sends ESPN's full feed with its next ask
  let past = doc.past || {};
  // the season's numbers for whoever matters right now, read once a game (worker/read-past.js), then what Claude is given
  const facts = async () => {
    if (K.core) G.core = K.core(p.core, G);
    const add = await pastFill(home, ev, Object.keys(G.teams), K.stars(G), past, tune ? 8 : K.max, { when: G.around.when, type: G.around.type, teams: Object.keys(G.teams) }).catch(() => null);
    if (add) { past = { teams: Object.assign({}, past.teams, add.teams), players: Object.assign({}, past.players, add.players) }; if (!tune) await x.mergeDoc(env, docPath, { past: add }); }
    const F = K.facts(G, reads, last, past, moment.stop ? moment.why : ""); if (F) { F.why = moment.why; F.facts.push(...funFacts(G, F, past, (id) => K.nums(G, id))); nowFacts(F, G, reads); freshFacts(F, G, reads); if (F.sport === "soccer") F.facts = F.facts.map((t) => noThe(t, F.teams)); F.G = G; } return F;
  };
  const day = (((await x.getDoc(env, "stats/usage")) || {}).days || {})[x.ctDay()] || {};
  if ((Number(day.usd) || 0) >= (Number(env.CLAUDE_DAY_USD) || 15) || ((day.by || {}).read || 0) >= RD_DAY) return done({ paused: true });
  if (tune) {
    const F = await facts(); if (!F) return done();
    if (p.dry) return x.json({ ok: true, moment, facts: F.facts, core: (G.core || []).length });
    const w = await readWrite(x.ask, F, moment, reads); if (w.spent.output_tokens) x.ctx.waitUntil(x.logUsage(env, "read", w.spent).catch(() => {}));
    return x.json(Object.assign({ ok: true, moment, facts: F.facts }, w));
  }
  // one phone writes, the others wait for it: take the lock, then make sure it's still ours
  const tok = crypto.randomUUID(); await x.mergeDoc(env, docPath, { lock: { pid: moment.pid, at: new Date().toISOString(), tok } }); await wait(150);
  if (((((await x.getDoc(env, docPath)) || {}).lock) || {}).tok !== tok) return done({ busy: true });
  const job = (async () => {
    const F = await facts(); if (!F) return null;
    const w = await readWrite(x.ask, F, moment, reads);
    if (w.spent.output_tokens) await x.logUsage(env, "read", w.spent).catch(() => {});
    if (w.err) { console.log("read failed", ev, w.err); return null; }
    if (w.quiet) console.log("read quiet", ev, moment.pid, w.why, JSON.stringify(w.tries).slice(0, 500));
    // something bigger happened while it was being written: a late line is a wrong line (DJ, Dec 31, 2026), so it is dropped and the new moment gets its own
    if (w.ans) {
      const again = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${ev}&late=1`, { cf: { cacheTtl: 2 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null), late = again ? outOfDate(G, K.game(again, path)) : "";
      if (late) { console.log("read late", ev, moment.pid, late, w.ans.text); return null; }
    }
    const rd = Object.assign({ v: RD_V, s: (G.plays[G.plays.length - 1] || {}).away + "-" + (G.plays[G.plays.length - 1] || {}).home, poss: moment.poss, pid: moment.pid, at: new Date().toISOString() }, moment.stop ? { stop: 1 } : {}, w.ans || { quiet: 1 });
    await x.mergeDoc(env, docPath, { reads: { [moment.pid]: rd } }); return rd;
  })();
  x.ctx.waitUntil(job.catch(() => {}));   // finishes and is saved for everyone even if this phone closes the page
  const rd = await job.catch(() => null); if (rd) reads.push(rd);
  return done();
}
