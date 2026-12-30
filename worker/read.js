// Slate's analysis (called "Slate's read" until 3.316.0; DJ, Dec 27, 2026): a few short lines in a live game's feed: at most two a drive
// in football and three or four a quarter in basketball, only when there is something worth saying (DJ: "focus more on value than quantity"). Each says what to watch for or what just changed, and it may make a call ("points on this drive") that Slate then marks right or wrong.
// The numbers and the marks are worked out here, from ESPN's own plays. Claude only picks which of those numbers is worth
// a sentence, picks one of the calls offered (or none), and writes the sentence. Nothing here is a projection or a made-up stat.
// Written only while someone has that game's feed open (worker/index.js, /api/read), once for everyone. Notes: docs/pages/live-feed.md.
// Football is in this file; basketball's plays, moments, numbers and calls are in read-hoops.js, hockey's in read-hockey.js.
import { hoopsGame, hoopsCut, hoopsMoment, hoopsFacts, hoopsMark, hoopsSay, hoopsStars, HOOPS_WORDS } from "./read-hoops.js";
import { hockeyGame, hockeyCut, hockeyMoment, hockeyFacts, hockeyMark, hockeySay, hockeyStars, HOCKEY_WORDS } from "./read-hockey.js";
import { pastFill, pastSay, avgOf, chance, usual, open2, agrees, TD_FROM, POINTS_FROM } from "./read-past.js";

export const RD_V = 4;                       // the instructions' version, kept with each read
export const RD_GAME = 90, RD_DAY = 400;     // most tries for one game (quiet ones count), and lines for all games in a day
const PER_DRIVE = 2, TRIES = 3, GAP_SNAPS = 3;   // football: lines shown a drive, tries a drive, and snaps between them

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const ord = (n) => ["", "1st", "2nd", "3rd", "4th"][n] || (n > 4 ? "overtime" : "");
const secs = (c) => { const m = /^(\d+):(\d{2})/.exec(String(c || "")); return m ? +m[1] * 60 + +m[2] : 0; };
const count = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
// a play that was reversed: what stood is the part after the word
const stood = (t) => { const k = t.search(/play was REVERSED\.?/i); return k < 0 ? t : t.slice(k).replace(/^play was REVERSED\.?/i, "").trim() || t; };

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
      const ty = clean((p.type || {}).text), raw = clean(p.text), t = stood(raw), s = p.start || {}, e = p.end || {}, off = String((s.team || {}).id || "");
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

// ---- the calls Slate can make, and how each is marked ----
// Each is offered only when this game's plays back it up (`why`), and marked from the plays after the read: 1 right, -1 wrong, 0 no result (the half ended first)
const SCORE = /^(touchdown|field goal)$/;
export const CALLS = {
  points: { say: "Points on this drive", mark: (d) => (d.done ? (d.done === "clock ran out" ? 0 : SCORE.test(d.done) ? 1 : -1) : null) },
  stop: { say: "No points on this drive", mark: (d) => (d.done ? (d.done === "clock ran out" ? 0 : SCORE.test(d.done) ? -1 : 1) : null) },
  td: { say: "Touchdown on this drive", mark: (d) => (d.done ? (d.done === "clock ran out" ? 0 : d.done === "touchdown" ? 1 : -1) : null) },
  first: { say: "A new 1st down before this drive ends", mark: (d, after) => { const x = after.find((y) => y.first || (y.kind === "flag" && y.eDown === 1 && y.eOff === d.off && (y.down > 1 || y.dist !== y.eDist))); return x ? [1, x.id] : d.done ? (d.done === "clock ran out" ? 0 : -1) : null; } },
  short3: { say: "The next 3rd down comes up short", mark: next3 },
  run1: { say: "The next new 1st down opens with a run", mark: (d, after) => next1(d, after, "run") },
  pass1: { say: "The next new 1st down opens with a pass", mark: (d, after) => next1(d, after, "pass") },
  big: { say: "A gain of 20 yards or more on this drive", mark: (d, after) => { const x = after.find((y) => /^(pass|run|scramble)$/.test(y.kind) && !y.lost && y.yds >= 20 && (y.kind !== "pass" || y.caught)); return x ? [1, x.id] : d.done ? (d.done === "clock ran out" ? 0 : -1) : null; } },
};
// calls that run to the end of the game: "win:<team>", "by10:<team>", "yds:<rec|rush|pass>:<player>:<yards>"
const LONG = /^(win|by10|yds):/, YDS = { rec: ["receiving", "receivingYards"], rush: ["rushing", "rushingYards"], pass: ["passing", "passingYards"] };
const gainOf = (x, kind, tid, n) => (x.snap && x.off === tid && (kind === "rush" ? x.kind === "run" && x.by === n : x.kind === "pass" && x.caught && (kind === "rec" ? x.to : x.qb) === n) ? x.yds : 0);
// a player's yards now: ESPN's box score when there is one, else counted from the plays
function ydsNow(G, kind, p) { const b = Number((G.box[YDS[kind][0] + "|" + p.tid + "|" + p.name] || {})[YDS[kind][1]]); return b >= 0 || b < 0 ? b : G.plays.reduce((a, x) => a + gainOf(x, kind, p.tid, p.name), 0); }
function longSay(G, call) {
  const [k, a, b, c] = call.split(":"), t = (G.teams[a] || {}).name; if (k === "win") return `The ${t} come back and win`; if (k === "by10") return `The ${t} win by 10 or more`;
  return `${(G.names[b] || {}).name} reaches ${c} ${a === "rec" ? "receiving" : a === "rush" ? "rushing" : "passing"} yards`;
}
function longMark(G, rd) {
  const [k, a, b, c] = rd.call.split(":"), L = G.plays[G.plays.length - 1];
  if (k !== "yds") { if (!G.over) return null; const m = score(G, a, L); return { r: (k === "win" ? m > 0 : m >= 10) ? 1 : -1, pid: L.id }; }
  const p = G.names[b]; if (!p) return G.over ? { r: 0, pid: "" } : null;
  if (ydsNow(G, a, p) < +c) return G.over ? { r: -1, pid: L.id } : null;
  let sum = 0; const x = G.plays.find((y) => (sum += gainOf(y, a, p.tid, p.name)) >= +c) || L;
  return { r: x.wall && rd.at && x.wall < Date.parse(rd.at) ? 0 : 1, pid: x.id };
}
// how the next new set of downs opens: the first play after a first down is gained. A scramble can't be told apart from a called run, so it's no result
function next1(d, after, want) {
  for (let k = 0; k < after.length; k++) {
    const x = after[k]; if (!(x.snap && x.down === 1 && after.slice(0, k).some((y) => y.eDown === 1))) continue;
    return [x.kind === "scramble" ? 0 : (x.kind === "run") === (want === "run") ? 1 : -1, x.id];
  }
  return d.done ? 0 : null;
}
// the next 3rd down that is really played out (not wiped out by a flag). A flag that gives the first down is a conversion
function next3(d, after) {
  const x = after.find((y) => y.down === 3 && (y.snap || (y.kind === "flag" && y.eDown === 1))); if (!x) return d.done ? 0 : null;
  return [x.first || x.kind === "flag" ? -1 : 1, x.id];
}
export const callSay = (id, G) => (G && LONG.test(id || "") ? longSay(G, id) : (CALLS[id] || {}).say || "");
// one read's call against the game as it is now: { r, pid } once it is settled, or null while it is open
export function markCall(G, rd) {
  if (LONG.test(rd.call || "")) return longMark(G, rd);
  const C = CALLS[rd.call]; if (!C) return null;
  const i = G.plays.findIndex((x) => x.id === rd.pid), d = G.poss.find((x) => x.start === rd.poss); if (i < 0 || !d) return G.over ? { r: 0, pid: "" } : null;
  const after = d.plays.filter((x) => x.i > i), m = C.mark(d, after);
  if (m == null) return G.over ? { r: 0, pid: "" } : null;
  const o = Array.isArray(m) ? { r: m[0], pid: m[1] } : { r: m, pid: d.endId || "" }, by = G.plays.find((x) => x.id === o.pid);
  // fair play: a call settled by a snap that came before the line was written counts for nothing, right or wrong
  if (by && by.wall && rd.at && by.wall < Date.parse(rd.at)) o.r = 0;
  return o;
}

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
  lines.forEach((x, i) => { const p = G.plays.find((y) => y.id === x.pid); if ((p && part(p.per) === now) || i >= lines.length - (foot ? 8 : 4)) (x.on || []).forEach((t) => used.add(t)); });
  F.facts = F.facts.filter((t, i) => i < F.base || !used.has(topicOf(t))); F.past = lines.slice(-10).map((x) => x.text); return F;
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
  const f = [], calls = [], o = O.name, df = D.name, snaps = G.plays.filter((x) => x.snap), mine = snaps.filter((x) => x.off === O.id), sc = score(G, O.id, L), A = G.teams[G.sides.away], H = G.teams[G.sides.home];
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
  if (run >= 10) add(`The ${who} have scored the last ${run} points.`);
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
    return { top, car, qb, big };
  };
  const { top, car, qb, big } = about(O, D); if (stop) about(D, O);   // a stoppage is time to look at both teams
  if (L.per === 2 || L.per >= 4) { const s = secs(L.clock); if (s <= 240) add(L.per === 2 ? `Halftime is ${L.clock} away.` : `${L.clock} left in the ${L.per > 4 ? "overtime" : "game"}; the ${o} ${sc > 0 ? "lead by " + sc : sc < 0 ? "trail by " + -sc : "are tied"}.`); }
  // the predictions on offer (DJ, Dec 28, 2026: "the predictions can't be obvious"): only ones that came true between about 3 and 6 times in 10 from
  // this kind of spot on finished games (`p`, never shown). Claude takes one only when tonight or the season gives a reason
  const all = (reads || []).filter((x) => x.call), open = new Set(all.filter((x) => !x.res).map((x) => x.call)), done = new Set(all.filter((x) => x.poss === d.start || LONG.test(x.call)).map((x) => x.call)), left = secs(L.clock), game = L.per > 4 ? 0 : (4 - L.per) * 900 + left;
  const can = (id, p, why) => { if (open.size < 4 && open2(p) && !open.has(id) && !done.has(id)) calls.push({ id, say: callSay(id, G), why, p }); };
  if (!idle && !((L.per === 2 || L.per >= 4) && left < 100)) {   // too little time left for a drive to play out
    const down = S.eDown >= 3 ? .7 : 1; can("td", usual(TD_FROM, y2e) * down, y2e + " yards from the end zone"); can("points", usual(POINTS_FROM, y2e) * down, y2e + " yards from the end zone");
    if (big.length >= 2 && y2e > 40) can("big", .33, big.length + " gains of 20 or more already");
  }
  if ((L.per >= 3 || stop === "halftime") && L.per <= 4 && game >= 240) {
    if (sc < 0 && sc >= -3) can("win:" + O.id, .45, "they trail by " + -sc); if (sc > 0 && sc <= 3) can("win:" + D.id, .42, `the ${df} trail by ${sc}`);
    const ahead = sc > 0 ? O : D, m = Math.abs(sc); if (m >= 4 && m <= 9) can("by10:" + ahead.id, game > 1200 ? .45 : .38, `the ${ahead.name} lead by ${m}`);
  }
  if (L.per >= 2 && game >= 480 && [...open].filter((x) => /^yds/.test(x)).length < 2) for (const [k, list] of [["rec", top.map((r) => r.n)], ["rush", Object.keys(car)], ["pass", qb ? [qb] : []]]) for (const n of list) {
    const id = G.ids[O.id + "|" + n], av = avgOf(PP[id], k), y = id ? ydsNow(G, k, G.names[id]) : 0; if (av == null || (k !== "pass" && y < 20) || all.some((x) => x.call.startsWith(`yds:${k}:${id}:`))) continue;
    // the most eye-catching target that is still a real question
    const t = (k === "pass" ? QY.slice(1) : RY).filter((v) => v > y && v >= (k === "pass" ? 250 : 75) && open2(chance(k, y, av, game / 3600, v))).pop(); if (t) can(`yds:${k}:${id}:${t}`, chance(k, y, av, game / 3600, t), `${y} now, ${Math.round(av)} a game lately`);
  }
  // which team a prediction is good for, and what it's about (agrees in read-past.js). A drive's is good for the team with the ball; a player's yards take no side
  const view = (x) => { const [k, a] = x.call.split(":"); return /^(win|by10)$/.test(k) ? { side: a, idea: "score", long: 1 } : /^(td|points|big)$/.test(k) ? { side: (G.poss.find((y) => y.start === x.poss) || d).off, idea: "drive" } : { side: "", idea: "" }; };
  const now = all.filter((x) => !x.res), views = now.map(view);
  return { sport: "football", teams: [O, D], facts: f, base, calls: calls.filter((c) => agrees(view({ call: c.id, poss: d.start }), views, false)), held: now.map((x) => callSay(x.call, G)).filter(Boolean), stop, fresh: !d.plays.length, off: O, def: D, pid: L.id, poss: d.start };
}

export const RD_SCHEMA = { type: "object", additionalProperties: false, required: ["from", "text", "call", "worth"], properties: { from: { type: "array", items: { type: "integer" } }, text: { type: "string" }, call: { type: "string" }, worth: { type: "boolean" } } };
const STOP_WHY = (w) => `play is stopped (${w}), so there is time to read. Take a step back: ${/^(halftime|the end of)/.test(w) ? "what has decided the game so far, or the one thing to watch when play starts again" : "one thing about how this game is going, for either team, that is easy to miss while the ball is moving"}. ${w === "a long stoppage" ? "Why play is stopped is not known: never mention or guess the reason" : "Don't mention the stoppage itself"}`;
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
  const W = F.sport === "hoops" ? HOOPS_WORDS : F.sport === "hockey" ? HOCKEY_WORDS : FOOT_WORDS, past = (reads || []).filter((x) => x.text).slice(-10).map((x) => "- " + x.text);
  return `You write the running analysis inside a live ${W.game} game's play-by-play in a sports app: a few lines a game, each one worth stopping for. It is what a sharp friend on the couch would say right now: something to watch for, what just changed, or where this is headed.

What is known, counted from this game's plays:
${F.facts.map((x, i) => i + 1 + ". " + x).join("\n")}

Why now: ${F.stop ? STOP_WHY(F.stop) : W.why(F, moment)}.
${past.length ? "\nThe latest lines already shown, oldest first. Never the same player, stat or idea again:\n" + past.join("\n") + "\n" : ""}
Predictions you may make. The app prints it under your line and keeps score of how many come true. Each could really go either way:
${F.calls.length ? F.calls.map((c) => `- ${c.id} = "${c.say}" (${c.why}; from a spot like this it comes true about ${Math.round(c.p * 10)} times in 10)`).join("\n") : "- none this time"}
${(F.held || []).length ? "\nSlate's predictions still open, already on the page:\n" + F.held.map((x) => "- " + x).join("\n") + "\nThe line must not argue the other way as if these weren't there. When the game is going against one, say so plainly.\n" : ""}
from: the numbers of the one or two facts your line is built on, and no more.
text: ONE idea, in one or two short sentences, 120 characters at most.
- Best of all is this game set against the season: a player far above or below their usual, a team strength that has gone missing. Say "this season" or "today" so it is clear which is which. Never "tonight": it may be an afternoon game.
${F.sport !== "football" ? "" : "- 3rd down numbers are the easy way out: use them only when they are startling and no line has yet.\n"}- Pick the fact that tells a fan something they may not have noticed, then say what it means for the next few plays. A line is not a list: compare two things at most ("36% this season, 0 for 6 today" is one comparison and is already plenty). Four numbers in the whole line at most, counting both halves of "3 for 11".
- Use only the facts you listed in from (and where things stand), with their numbers and names exactly as given and about the same thing. No other stats, no injuries, no guesses at why something is so.
- Never just repeat the score, the clock or the last play: they can see those.
- Lead with the point, then the number that proves it. "X averages 48 a game. He has 71 today" is one way to build a line and gets old fast: never build it that way when one of the last three lines did, and then look at the flow instead (how the drives have gone, runs of points, what a team keeps doing, who has the ball lately).
- Vary how the lines are built: no "Watch if" or "Watch for" when one of the last three lines had it. Say what a player or team did, never what they are trying to do or looking for, and no verdicts on a player ("not the man to trust").
${W.tips}${F.women ? "\n- The players are women: she and her, never he or his." : ""}
- Look ahead with care: "watch for", "could", "look for" are fine. Never state the future as a fact or say how likely something is.
- Players by last name, teams by nickname. Everyday words, not coach talk. No exclamation marks, no dashes between clauses, no emoji, no "I", "we" or "you", nothing about data or how things are counted.
call: the id of one prediction exactly as written, or "none". Predictions are the fun of it: a fan should want to argue with it and then watch to see if it comes in. Make one when the flow of this game or the season numbers give a real reason to think it beats its usual rate, and make that reason the line. The boldest one with a good reason is the best one. When predictions are offered, look there first: pick the one this game argues for best, then write the line as the case for it, from the flow of the drives, a player running hot or cold, or the season. Aim for a prediction on about two lines in three. If nothing known points toward any of them, answer "none". Never a line that leans one way with a prediction that leans the other, and don't repeat the prediction's words or its usual rate in the line.
The right feel (made-up teams and numbers; never borrow their phrases):
${W.feel}
worth: true only if a fan who is watching closely would still say "huh, I didn't know that" or would watch the next plays differently because of it. A line that says again where the ball is, what down it is, what the last play did or that a down is important is not worth it.
A good case for a prediction that could go either way is worth it. When there is neither, answer with an empty from, an empty text, "none" and worth false. Staying quiet is better than filler.${F.stop ? " But play is stopped now and a fan is waiting, so try harder: unless every fact here is dull or already used, there is a line in one of them." : ""}`;
}

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
// is this line fit to show? "" when it is, or the reason it isn't. The numbers and names have to be ones Claude was given
export function readCheck(ans, F) {
  const t = clean(ans && ans.text), id = String((ans && ans.call) || "none");
  if (id !== "none" && !F.calls.some((c) => c.id === id)) return "the call " + id.slice(0, 40) + " wasn't offered";
  if (!t) return id === "none" ? "" : "a call without a line";
  if (t.length < 25) return "it was too short"; if (t.length > 160) return "it was too long (" + t.length + " characters, 130 at most)";
  if (!/[.?]$/.test(t)) return "the sentence was not finished";
  if ((t.replace(/\b\d(st|nd|rd|th)\b/g, "").match(/\d+/g) || []).length > (F.sport === "football" ? 4 : 5)) return "it was a list of numbers";
  if (/[{}<>*#_`!—–]|\p{Extended_Pictographic}/u.test(t)) return "it had an exclamation mark, a dash or stray symbols";
  if (/(^|[^\w'’])(I|I['’]\w+|me|my|we|we['’]\w+|our|us|you|your)(?![\w'’])/i.test(t)) return "it used I, we or you";
  if (/\b(never|career|ever)\b/i.test(t) && !/this season|today/i.test((t.match(/[^.?]*\b(never|career|ever)\b[^.?]*/i) || [""])[0])) return "it said never or ever, and the numbers only cover this season";
  const yr = /this season|usual|average|norm\b/i; if (yr.test(t) && (F.past || []).length > 1 && F.past.slice(-2).every((x) => yr.test(x))) return "the last two lines set someone against their season too: build this one on how the game itself has gone";
  if (/\btonight\b/i.test(t)) return "it said tonight, which may be wrong for the time of day: say today, or so far";
  if (/\b(play-?action|trick play|flea flicker|screen)\b/i.test(t)) return "it guessed at a kind of play the facts don't cover";
  if (/\b(ESPN|data|facts?|stats? (say|show)|according|likely|probab\w*|guarantee\w*|will (score|punt|win|run|throw|convert))\b/i.test(t)) return "it said how likely something is, stated the future as a fact, or talked about its source";
  const from = [...new Set(ans.from || [])].map((n) => F.facts[n - 1]).filter(Boolean); if (!from.length || from.length > 3) return "from has to name the one or two facts the line is built on";
  const swing = /^(sack|backed up|flag)$/.test(F.why || "") && /field goal/i.test(t);   // what a loss did to a kick is news; anything else about the last play isn't
  if (!swing && !ans.from.some((n) => n > F.base && F.facts[n - 1] && topicOf(F.facts[n - 1]) !== "clock")) return "it only says what a fan can already see on the screen";
  const src = F.facts.slice(0, F.base).join(" ") + " " + from.join(" ") + " " + ((F.calls.find((c) => c.id === id) || {}).why || ""), known = new Set((src.match(/\d+/g) || []).map(Number));
  for (const m of t.match(/\d+/g) || []) if (!known.has(+m)) return "the number " + m + " isn't in the facts it named";
  for (const w of t.toLowerCase().match(/[a-z]+/g) || []) if (WORDS[w] > 2 && !known.has(WORDS[w])) return "the number " + w + " isn't in the facts it named";
  const has = new Set((F.facts.join(" ") + " " + F.teams.map((x) => x.name + " " + x.city).join(" ") + " Red Zone").match(/[A-Z][\w'’\-]+/g) || []);
  for (const m of t.matchAll(/[A-Z][\w'’\-]+/g)) { const w = m[0].replace(/['’]s?$/, ""); if (m.index && !/[.?:] $/.test(t.slice(0, m.index)) && !has.has(w) && !has.has(m[0])) return "the name " + m[0] + " isn't in what it was given"; }
  return "";
}
// the second read, before anyone sees it: does every part of the line follow from the numbers?
export const RD_REVIEW = { type: "object", additionalProperties: false, required: ["check", "ok", "problem", "worth"], properties: { check: { type: "string" }, ok: { type: "boolean" }, problem: { type: "string" }, worth: { type: "boolean" } } };
export function readReview(F, ans) {
  const c = F.calls.find((x) => x.id === ans.call);
  return `A sports app is about to show this line during a live ${F.sport === "hoops" ? "basketball" : F.sport} game: "${clean(ans.text)}"

What is known, counted from this game's plays:
${F.facts.map((x) => "- " + x).join("\n")}

check: go through the line one claim at a time, next to what is known, in 60 words at most.
ok: false only when something in it is really wrong:
- a number is put on the wrong player, team${F.sport === "football" ? ", down" : ""} or part of the game;
- it says something happened, or is true of this game, that isn't above or doesn't follow from it;
- it says what a player or team is trying to do, wants or is looking for, when the numbers can't show that;
- it mixes up the teams${F.sport === "football" ? " or which one has the ball" : ""}, or gives a cause the numbers don't show;
- a sentence makes no sense to a fan of the sport.${c ? `
- it leads a fan to expect the opposite of the prediction shown under it: "${c.say}".` : ""}
Otherwise ok is true. Looking ahead ("watch for", "could", "look for") is an opinion and always fine, and so is leaving things out, rounding down to the point, or a wording you would have put differently.${c ? " The prediction itself is a guess on purpose: don't judge whether it will come true." : ""}
problem: when ok is false, what is wrong in one short sentence; otherwise an empty string.
worth: is it worth interrupting someone who is watching? true when it points out something about this game they likely hadn't put together (a pattern, a player taking over or going quiet, what one play changed for both teams).${F.stop ? " Play is stopped right now and the fan has time, so a line that sums up something true and specific about how this game has gone is worth it too." : ""} false when it mostly says again what is on the screen (score, down, spot, last play), only says that a moment matters, strings unrelated numbers together, or repeats an idea from the lines already shown.${c ? " With a prediction under it, a line that gives a real reason for that prediction is worth it." : ""} Already shown:
${(F.past || []).map((x) => "- " + x).join("\n") || "- none yet"}`;
}

// ---- POST /api/read {pass, ev, path} ----
// The Live feed asks after each new play while the page is open and on screen. Everything is decided here, from ESPN's own summary (the app
// only names the game): marks the calls made so far, sees if there is a moment worth a line, and if so writes one for everyone.
// Saved in live/read-<ESPN event> { reads: { <play id>: { poss, pid, text, call, at, quiet } }, lock }.
// DJ's exception to "Claude only on a tap" (Dec 27, 2026), for this feature alone. Stopped by RD_GAME, RD_DAY and the daily Claude budget.
export const RD_OPEN = { football: true, basketball: true, hockey: true };   // who gets it: true = everyone (football, DJ, Dec 27, 2026: "Add the analysis for all users"; basketball and hockey, DJ, Dec 29), false = only the admin (DJ) and the test account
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
    bad = w.o ? readCheck(w.o, F) : "it was not finished";
    if (!bad && !clean(w.o.text)) return { quiet: true, why: "nothing to say", spent, tries };
    if (!bad && !w.o.worth) { tries.push({ text: clean(w.o.text), call: w.o.call, bad: "not worth it (writer)" }); return { quiet: true, why: "not worth it", spent, tries }; }
    let dull = false;
    if (!bad) { const v = await go(RD_REVIEW, readReview(F, w.o)); if (v.err) return { err: v.err, spent, tries }; dull = !!(v.o && v.o.ok && !v.o.worth); bad = !v.o ? "it could not be checked" : v.o.ok ? "" : clean(v.o.problem).replace(/\.$/, "").slice(0, 300) || "the second read turned it away"; }
    tries.push({ text: clean((w.o || {}).text), call: (w.o || {}).call, bad });
    if (dull) { tries[tries.length - 1].bad = "not worth it (second read)"; return { quiet: true, why: "not worth it", spent, tries }; }
    if (!bad) return { ans: { text: clean(w.o.text), call: w.o.call === "none" ? "" : w.o.call, on: [...new Set(w.o.from.filter((n) => n > F.base && F.facts[n - 1]).map((n) => topicOf(F.facts[n - 1])))] }, spent, tries };
  }
  return { quiet: true, why: bad, spent, tries };
}

// the two sports: how each reads ESPN's summary, picks its moments, counts its facts and marks its calls
const FOOT = { game: (sum) => readGame(sum), cut: readCut, moment: readMoment, facts: readFacts, mark: markCall, say: (G, r) => callSay(r.call, G), stars: footStars, max: 4 };
const HOOPS = { game: (sum, path) => Object.assign(hoopsGame(sum, path), { nba: /\/nba$/.test(path), women: /wnba|womens/.test(path) }), cut: hoopsCut, moment: hoopsMoment, facts: hoopsFacts, mark: hoopsMark, say: hoopsSay, stars: hoopsStars, max: 2 };
const HOCKEY = { game: (sum) => hockeyGame(sum), cut: hockeyCut, moment: hockeyMoment, facts: hockeyFacts, mark: hockeyMark, say: hockeySay, stars: hockeyStars, max: 4 };
export const kitOf = (path) => (/^football\//.test(path) ? FOOT : /^hockey\//.test(path) ? HOCKEY : HOOPS);
// what the page gets: every line so far, oldest first, with its call's words and mark
const shown = (K, G, reads) => reads.filter((x) => x.text).map((x) => { const m = x.call ? K.mark(G, x) : null; return { pid: x.pid, text: x.text, at: x.at, say: x.call ? K.say(G, x) : "", r: m ? m.r : null, gpid: m ? m.pid : "" }; });
// a tuning run may bring the lines a replay has shown so far
const prevOf = (p) => (Array.isArray(p) ? p : []).slice(-RD_GAME).map((x) => ({ pid: String(x.pid || ""), poss: String(x.poss || ""), text: clean(x.text).slice(0, 200), call: String(x.call || "").slice(0, 40), at: String(x.at || "").slice(0, 30), quiet: x.quiet ? 1 : 0, stop: x.stop ? 1 : 0, on: (Array.isArray(x.on) ? x.on : []).slice(0, 3).map((t) => String(t).slice(0, 80)) }));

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
  if (!/^\d{3,14}$/.test(ev) || !/^(football\/(nfl|college-football)|basketball\/(nba|wnba|mens-college-basketball|womens-college-basketball)|hockey\/nhl)$/.test(path)) return x.json({ error: "bad target" }, 400);
  if (!RD_OPEN[path.split("/")[0]] && !me.admin && me.id !== "tester") return x.json({ ok: true, off: true, reads: [] });
  const docPath = "live/read-" + ev, tune = me.id === "tester" && Number(p.at) > 0;
  const espn = fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${ev}`, { cf: { cacheTtl: 5 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const K = kitOf(path), doc = tune ? {} : (await x.getDoc(env, docPath)) || {}, reads = (tune ? prevOf(p.prev) : Object.values(doc.reads || {})).sort((a, b) => (a.at < b.at ? -1 : 1));
  const sum = await espn; if (!sum) return x.json({ error: "Couldn't reach ESPN" }, 502);
  const G = K.game(tune ? K.cut(sum, Math.min(900, Number(p.at))) : sum, path), last = reads[reads.length - 1], now = tune ? (G.plays[G.plays.length - 1] || {}).wall + (p.late ? STILL : 0) || 0 : Date.now();   // late: as if nothing had happened since that play
  if (!tune && !x.keep && G.live && !(Date.now() - Date.parse(doc.followed) < KEEP_MARK)) x.ctx.waitUntil(follow(env, x, ev, path, docPath).catch(() => {}));
  const moment = reads.length >= RD_GAME ? null : K.moment(G, reads, now);
  const done = (more) => x.json(Object.assign({ ok: true, reads: shown(K, G, reads) }, more));
  if (!moment) return done();
  const lock = doc.lock || {}; if (lock.pid === moment.pid && Date.now() - Date.parse(lock.at) < LOCK_MS) return done({ busy: true });
  const marked = reads.map((r) => Object.assign({ res: r.call && K.mark(G, r) }, r)); let past = doc.past || {};
  // the season's numbers for whoever matters right now, read once a game (worker/read-past.js), then what Claude is given
  const facts = async () => {
    const add = await pastFill(path, ev, Object.keys(G.teams), K.stars(G), past, tune ? 8 : K.max).catch(() => null);
    if (add) { past = { teams: Object.assign({}, past.teams, add.teams), players: Object.assign({}, past.players, add.players) }; if (!tune) await x.mergeDoc(env, docPath, { past: add }); }
    const F = K.facts(G, marked, last, past, moment.stop ? moment.why : ""); if (F) { F.why = moment.why; freshFacts(F, G, reads); } return F;
  };
  const day = (((await x.getDoc(env, "stats/usage")) || {}).days || {})[x.ctDay()] || {};
  if ((Number(day.usd) || 0) >= (Number(env.CLAUDE_DAY_USD) || 15) || ((day.by || {}).read || 0) >= RD_DAY) return done({ paused: true });
  if (tune) {
    const F = await facts(); if (!F) return done();
    if (p.dry) return x.json({ ok: true, moment, facts: F.facts, calls: F.calls });
    const w = await readWrite(x.ask, F, moment, reads); if (w.spent.output_tokens) x.ctx.waitUntil(x.logUsage(env, "read", w.spent).catch(() => {}));
    return x.json(Object.assign({ ok: true, moment, facts: F.facts, calls: F.calls }, w));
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
    const rd = Object.assign({ v: RD_V, poss: moment.poss, pid: moment.pid, at: new Date().toISOString() }, moment.stop ? { stop: 1 } : {}, w.ans || { quiet: 1 });
    await x.mergeDoc(env, docPath, { reads: { [moment.pid]: rd } }); return rd;
  })();
  x.ctx.waitUntil(job.catch(() => {}));   // finishes and is saved for everyone even if this phone closes the page
  const rd = await job.catch(() => null); if (rd) reads.push(rd);
  return done();
}
