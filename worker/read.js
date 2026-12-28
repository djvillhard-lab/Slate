// Slate's analysis (called "Slate's read" until 3.316.0; DJ, Dec 27, 2026): short lines in a live game's feed, about one a minute while play is
// moving. Each says what to watch for or what just changed, and it may make a call ("points on this drive") that Slate then marks right or wrong.
// The numbers and the marks are worked out here, from ESPN's own plays. Claude only picks which of those numbers is worth
// a sentence, picks one of the calls offered (or none), and writes the sentence. Nothing here is a projection or a made-up stat.
// Written only while someone has that game's feed open (worker/index.js, /api/read), once for everyone. Notes: docs/pages/live-feed.md.
// Football is in this file; basketball's plays, moments, numbers and calls are in read-hoops.js.
import { hoopsGame, hoopsCut, hoopsMoment, hoopsFacts, hoopsMark, hoopsSay, HOOPS_WORDS } from "./read-hoops.js";

export const RD_V = 2;                       // the instructions' version, kept with each read
export const RD_GAME = 140, RD_DAY = 400;    // most lines for one game, and for all games in a day
export const PACE = { football: 45, hoops: 55 };   // seconds between lines while play is moving. A football snap comes every 40 or so, so 45 works out to about a minute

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
  const teams = {}, sides = {};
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
  return { teams, sides, plays, poss, box: sum.cut ? {} : boxOf(sum || {}), live: ty.state === "in", over: ty.state === "post", brk: /half ?time|^end of|delay/i.test(clean(ty.shortDetail || ty.detail)), per: Number(st.period) || 0, clock: clean(st.displayClock), league: clean(((sum.header || {}).league || {}).name) };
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
};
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
export const callSay = (id) => (CALLS[id] || {}).say || "";
// one read's call against the game as it is now: { r, pid } once it is settled, or null while it is open
export function markCall(G, rd) {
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
// A new possession or a play that changed one (a long gain, a sack or big loss, a long flag, into the red zone, a 4th down made) gets a line
// sooner; otherwise one after each `pace` seconds of real time with a new snap in it. `since` = seconds since the last line
export function readMoment(G, last, since, pace) {
  const L = G.plays[G.plays.length - 1], d = G.poss[G.poss.length - 1];
  if (!G.live || G.brk || !L || !d || d.done || !L.eOff && !d.plays.length) return null;
  const lead = Math.abs(L.home - L.away), left = secs(L.clock), yes = (why) => ({ why, poss: d.start, pid: L.id });
  if (L.per === 4 && ((left <= 120 && lead > 0 && score(G, d.off, L) > 0) || lead >= 25)) return null;   // running out the clock
  if (last && last.pid === L.id) return null;
  if (!last) return yes("new");
  if (since < 25) return null;
  if (last.poss !== d.start) return yes("new");
  if (!L.snap && L.kind !== "flag" || L.eOff !== d.off) return null;
  const mv = L.y2e - L.eY2e, why = L.kind === "sack" ? "sack" : mv >= 20 ? "long gain" : mv <= -5 ? "backed up" : L.kind === "flag" && Math.abs(mv) >= 10 ? "flag" : L.down === 4 && L.first ? "4th down made" : L.y2e > 20 && L.eY2e <= 20 ? "red zone" : "";
  return why ? yes(why) : since >= pace ? yes("steady") : null;
}
const score = (G, tid, L) => { const h = G.teams[tid] && G.teams[tid].home; return h ? L.home - L.away : L.away - L.home; };

// ---- what Claude is given ----
export function readFacts(G, reads) {
  const L = G.plays[G.plays.length - 1], d = G.poss[G.poss.length - 1], O = G.teams[d.off], D = Object.values(G.teams).find((t) => t.id !== d.off); if (!O || !D) return null;
  const f = [], calls = [], o = O.name, df = D.name, snaps = G.plays.filter((x) => x.snap), mine = snaps.filter((x) => x.off === O.id), sc = score(G, O.id, L), A = G.teams[G.sides.away], H = G.teams[G.sides.home];
  const add = (s) => f.push(s), old = G.poss.filter((x) => x.off === O.id && x.done && x.plays.length), y2e = d.plays.length || L.eOff === O.id ? L.eY2e : d.from;
  add(`Score: ${A.name} ${L.away}, ${H.name} ${L.home}. ${L.per > 4 ? "Overtime" : ord(L.per) + " quarter"}, ${L.clock} left in it.`);
  add(`The ${o} have the ball${L.eDown ? ": " + ord(L.eDown) + " and " + (L.eY2e <= L.eDist ? "goal" : L.eDist) + ", " : ", "}${y2e} yards from the end zone (${y2e > 50 ? "their own " + (100 - y2e) : y2e === 50 ? "midfield" : "the " + df + " " + y2e}).${y2e <= 45 ? " A field goal from here would be about " + (y2e + 18) + " yards." : ""}`);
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
  const base = f.length;   // where things stand: always known, whatever the line is built on
  if (old.length) add(`${o} drives so far, first to latest: ${old.map((x) => x.done).join(", ")}.`);
  const theirs = G.poss.filter((x) => x.off === D.id && x.done && x.plays.length); if (theirs.length) add(`${df} drives so far, first to latest: ${theirs.map((x) => x.done).join(", ")}.`);
  let dry = 0; while (dry < old.length && !SCORE.test(old[old.length - 1 - dry].done)) dry++; if (dry >= 3 && dry < old.length) add(`The ${o} have no points on their latest ${dry} drives.`);
  let hot = 0; while (hot < old.length && SCORE.test(old[old.length - 1 - hot].done)) hot++; if (hot >= 2) add(`The ${o} have scored on each of their latest ${hot} drives.`);
  // points in a row by one team
  let run = 0, who = ""; for (let k = G.plays.length - 1; k > 0; k--) { const a = G.plays[k], b = G.plays[k - 1], da = a.away - b.away, dh = a.home - b.home; if (da > 0 || dh > 0) { const w = da > 0 ? A.name : H.name; if (who && w !== who) break; who = w; run += Math.max(da, dh); } }
  if (run >= 10) add(`The ${who} have scored the last ${run} points.`);
  // how they open each new set of downs
  const f1 = mine.filter((x) => x.down === 1 && x.kind !== "scramble"), r1 = f1.filter((x) => x.kind === "run").length, h1 = f1.slice(-6);
  if (f1.length >= 6) add(`${o} on 1st down in this game: runs on ${r1} of ${f1.length}, passes on ${f1.length - r1}. Of the latest ${h1.length}: runs on ${h1.filter((x) => x.kind === "run").length}, passes on ${h1.filter((x) => x.kind !== "run").length}.`);
  const t3 = mine.filter((x) => x.down === 3), c3 = t3.filter((x) => x.first).length; if (t3.length >= 3) add(`${o} on 3rd down: ${c3} for ${t3.length}.`);
  const t7 = t3.filter((x) => x.dist >= 7); if (t7.length >= 3 && t7.length < t3.length) add(`${o} on 3rd down with 7 yards or more to go: ${t7.filter((x) => x.first).length} for ${t7.length}.`);
  // receivers and runners, counted from the plays
  const rec = {}; mine.forEach((x) => { if (x.kind !== "pass" || !x.to) return; const r = rec[x.to] = rec[x.to] || { n: x.to, tgt: 0, c: 0, y: 0, half: 0, t3: 0 }; r.tgt++; if (x.down === 3) r.t3++; if (x.per > 2) r.half++; if (x.caught) { r.c++; r.y += x.yds; } });
  const B = (k, n) => G.box[k + "|" + O.id + "|" + n] || {}, own = (a, b) => (a >= 0 ? a : b);
  Object.values(rec).forEach((r) => { const b = B("receiving", r.n); r.c = own(b.receptions, r.c); r.y = own(b.receivingYards, r.y); r.tgt = Math.max(r.c, own(b.receivingTargets, r.tgt)); });
  const top = Object.values(rec).sort((a, b) => b.tgt - a.tgt || b.y - a.y).slice(0, 3).filter((r) => r.tgt >= 3);
  top.forEach((r) => add(`${r.n} (${o}): ${count(r.c, "catch", "catches")} for ${r.y} yards on ${count(r.tgt, "target")}${L.per > 2 && r.half ? ", " + count(r.half, "target") + " since halftime" : ""}${r.t3 >= 2 ? ", " + r.t3 + " of the targets on 3rd down" : ""}.`));
  const car = {}; mine.forEach((x) => { if (x.kind !== "run" || !x.by) return; const r = car[x.by] = car[x.by] || { n: x.by, c: 0, y: 0 }; r.c++; r.y += x.yds; });
  Object.values(car).forEach((r) => { const b = B("rushing", r.n); r.c = own(b.rushingAttempts, r.c); r.y = own(b.rushingYards, r.y); });
  Object.values(car).sort((a, b) => b.c - a.c).slice(0, 2).filter((r) => r.c >= 4).forEach((r) => add(`${r.n} (${o}): ${r.c} carries for ${r.y} yards.`));
  const qb = (mine.filter((x) => x.qb).slice(-1)[0] || {}).qb; if (qb) { const q = mine.filter((x) => x.kind === "pass" && x.qb === qb), c = q.filter((x) => x.caught), l5 = q.slice(-6), b = B("passing", qb); if (q.length >= 5) add(`${qb}, ${o} quarterback: ${own(b.completions, c.length)} for ${own(b.passingAttempts, q.length)}, ${own(b.passingYards, c.reduce((s, x) => s + x.yds, 0))} yards, ${count(own(b.passingTouchdowns, q.filter((x) => x.td).length), "touchdown")}, ${count(own(b.interceptions, q.filter((x) => x.pick).length), "interception")}. ${l5.filter((x) => x.caught).length} for the latest ${l5.length}.`); }
  const sk = mine.filter((x) => x.kind === "sack"); if (sk.length >= 2) add(`The ${df} have ${sk.length} sacks in this game${sk.filter((x) => x.p === G.poss.length - 1).length ? ", " + sk.filter((x) => x.p === G.poss.length - 1).length + " on this drive" : ""}.`);
  const big = mine.filter((x) => /pass|run|scramble/.test(x.kind) && !x.lost && x.yds >= 20 && (x.kind !== "pass" || x.caught)); if (big.length >= 2) add(`${o} gains of 20 yards or more: ${big.length}, the longest ${Math.max(...big.map((x) => x.yds))} yards.`);
  const rz = old.filter((x) => x.plays.some((y) => y.y2e <= 20)); if (rz.length >= 2) add(`${o} drives that reached the ${df} 20 in this game: ${rz.length}, with ${count(rz.filter((x) => x.done === "touchdown").length, "touchdown")} and ${count(rz.filter((x) => x.done === "field goal").length, "field goal")}.`);
  if (L.per === 2 || L.per >= 4) { const s = secs(L.clock); if (s <= 240) add(L.per === 2 ? `Halftime is ${L.clock} away.` : `${L.clock} left in the ${L.per > 4 ? "overtime" : "game"}; the ${o} ${sc > 0 ? "lead by " + sc : sc < 0 ? "trail by " + -sc : "are tied"}.`); }
  // the calls this game's plays back up. Each threshold was set by marking the calls on finished games (docs/pages/live-feed.md)
  const pts = old.slice(-5), ps = pts.filter((x) => SCORE.test(x.done)).length, open = new Set((reads || []).filter((x) => x.call && !x.res && x.poss === d.start).map((x) => x.call)), done = new Set((reads || []).filter((x) => x.call && x.poss === d.start).map((x) => x.call)), left = secs(L.clock);
  // two calls open at once at most, each once a drive (the next 3rd down can come up again), and never one that says the opposite of another
  const can = (id, why) => { const no = { stop: ["points", "td", "first"], points: ["stop"], td: ["stop"], first: ["stop"], run1: ["pass1"], pass1: ["run1"] }[id] || []; if (open.size < 2 && !open.has(id) && (id === "short3" || !done.has(id)) && !no.some((k) => open.has(k))) calls.push({ id, say: callSay(id), why }); }, did = `they scored on ${ps} of their latest ${count(pts.length, "drive")}`, fresh = !d.plays.length;
  const mv = old.slice(-4).filter((x) => x.plays.some((y) => y.first)).length, n4 = Math.min(4, old.length);
  if (!((L.per === 2 || L.per >= 4) && left < 100)) {   // too little time left for a drive to play out
    if (y2e <= 40) can("points", y2e + " yards from the end zone now");
    if (y2e <= 5) can("td", y2e + " yards from the end zone now");
    if (y2e >= 60 && (pts.length ? ps / pts.length <= .4 : y2e >= 75)) can("stop", (pts.length ? did + ", with " : "") + y2e + " yards to go");
    if (fresh && n4 >= 3 && mv / n4 >= .75) can("first", `they gained a 1st down on ${mv} of their latest ${n4} drives`);
    if (L.eDown === 3 && L.eDist >= 8 || L.eDown === 2 && L.eDist >= 10) can("short3", `${ord(L.eDown)} and ${L.eDist} now`); else if (L.eDown !== 3 && t3.length >= 4 && c3 / t3.length <= .3) can("short3", `${c3} for ${t3.length} on 3rd down`);
    if (!fresh && f1.length >= 8 && y2e > 25) { const share = r1 / f1.length; if (share >= .7) can("run1", `${r1} runs on ${f1.length} 1st downs`); else if (share < .3) can("pass1", `${f1.length - r1} passes on ${f1.length} 1st downs`); }
  }
  return { sport: "football", teams: [O, D], facts: f, base, calls, fresh: !d.plays.length, off: O, def: D, pid: L.id, poss: d.start };
}

export const RD_SCHEMA = { type: "object", additionalProperties: false, required: ["from", "text", "call"], properties: { from: { type: "array", items: { type: "integer" } }, text: { type: "string" }, call: { type: "string" } } };
const FOOT_WORDS = {
  game: "football",
  why: (F, m) => (m.why === "new" ? "the " + F.off.name + " have the ball" + (F.fresh ? " and this drive is just starting" : "") : m.why === "steady" ? "a play or two since the last line. Say how this drive is going, or what to watch on the next few plays" : "the last play mattered (" + m.why + ")"),
  tips: `- After a sack, a flag or a long gain, say what it changed.
- A habit means more of the same: when a team keeps running on 1st down, never tell a fan to expect a pass, or the other way round.`,
  feel: `- "Harlan sees the ball when it matters: 4 of his 6 targets have come on 3rd down."
- "The Comets have run on 9 of 11 1st downs, so the first snap here is no mystery until they throw one."
- "That sack hurts: a 41-yard field goal is now about 50."
- "The Comets are 1 for 7 on 3rd down, so the first two plays matter most here."`,
};
export function readPrompt(F, moment, reads) {
  const W = F.sport === "hoops" ? HOOPS_WORDS : FOOT_WORDS, past = (reads || []).filter((x) => x.text).slice(-8).map((x) => "- " + x.text);
  return `You write the running analysis inside a live ${W.game} game's play-by-play in a sports app: a new line about once a minute that a fan follows along with while watching. It is what a sharp friend on the couch would say right now: something to watch for, what just changed, or where this is headed.

What is known, counted from this game's plays:
${F.facts.map((x, i) => i + 1 + ". " + x).join("\n")}

Why now: ${W.why(F, moment)}.
${past.length ? "\nThe latest lines already shown, oldest first. Move the story on. Don't use a player, a stat or an idea from the last few again unless something new just happened with it:\n" + past.join("\n") + "\n" : ""}
Calls you may attach. The app prints a call under your line and later marks it right or wrong:
${F.calls.length ? F.calls.map((c) => `- ${c.id} = "${c.say}" (${c.why})`).join("\n") : "- none this time"}

from: the numbers of the one or two facts your line is built on, and no more.
text: ONE idea, in one or two short sentences, 120 characters at most.
- Pick the fact that tells a fan something they may not have noticed, then say what it means for the next few plays. A line is not a list: one number is best, two at most.
- Use only the facts you listed in from (and where things stand), with their numbers and names exactly as given and about the same thing. No other stats, no season talk, no injuries, no guesses at why something is so.
- Never just repeat the score, the clock or the last play: they can see those.
- Vary how the lines are built: no "Watch if" or "Watch for" when one of the last three lines had it. Say what a player or team did, never what they are trying to do or looking for, and no verdicts on a player ("not the man to trust").
${W.tips}
- Look ahead with care: "watch for", "could", "look for" are fine. Never state the future as a fact or say how likely something is.
- Players by last name, teams by nickname. Everyday words, not coach talk. No exclamation marks, no dashes between clauses, no emoji, no "I", "we" or "you", nothing about data or how things are counted.
call: the id of one call exactly as written, or "none". The marked calls are the fun of it: when calls are offered, pick the one worth making and build the line on a fact that leads to it. Answer "none" only when every call offered would clash with what is worth saying. Never a line that leans one way with a call that leans the other. Don't repeat the call's words in the line.
The right feel (made-up teams and numbers):
${W.feel}
If no fact here is new and worth a fan's time, answer with an empty from, an empty text and "none". Staying quiet is better than filler or a repeat.`;
}

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
// is this line fit to show? "" when it is, or the reason it isn't. The numbers and names have to be ones Claude was given
export function readCheck(ans, F) {
  const t = clean(ans && ans.text), id = String((ans && ans.call) || "none");
  if (id !== "none" && !F.calls.some((c) => c.id === id)) return "the call " + id.slice(0, 40) + " wasn't offered";
  if (!t) return id === "none" ? "" : "a call without a line";
  if (t.length < 25) return "it was too short"; if (t.length > 160) return "it was too long (" + t.length + " characters, 130 at most)";
  if (!/[.?]$/.test(t)) return "the sentence was not finished";
  if ((t.replace(/\b\d(st|nd|rd|th)\b/g, "").match(/\d+/g) || []).length > 4) return "it was a list of numbers";
  if (/[{}<>*#_`!—–]|\p{Extended_Pictographic}/u.test(t)) return "it had an exclamation mark, a dash or stray symbols";
  if (/(^|[^\w'’])(I|I['’]\w+|me|my|we|we['’]\w+|our|us|you|your)(?![\w'’])/i.test(t)) return "it used I, we or you";
  if (/\b(play-?action|trick play|flea flicker|screen)\b/i.test(t)) return "it guessed at a kind of play the facts don't cover";
  if (/\b(ESPN|data|facts?|stats? (say|show)|according|percent|likely|probab\w*|guarantee\w*|will (score|punt|win|run|throw|convert))\b|%/i.test(t)) return "it said how likely something is, stated the future as a fact, or talked about its source";
  const from = [...new Set(ans.from || [])].map((n) => F.facts[n - 1]).filter(Boolean); if (!from.length || from.length > 3) return "from has to name the one or two facts the line is built on";
  const src = F.facts.slice(0, F.base).join(" ") + " " + from.join(" ") + " " + ((F.calls.find((c) => c.id === id) || {}).why || ""), known = new Set((src.match(/\d+/g) || []).map(Number));
  for (const m of t.match(/\d+/g) || []) if (!known.has(+m)) return "the number " + m + " isn't in the facts it named";
  for (const w of t.toLowerCase().match(/[a-z]+/g) || []) if (WORDS[w] > 2 && !known.has(WORDS[w])) return "the number " + w + " isn't in the facts it named";
  const has = new Set((F.facts.join(" ") + " " + F.teams.map((x) => x.name + " " + x.city).join(" ") + " Red Zone").match(/[A-Z][\w'’\-]+/g) || []);
  for (const m of t.matchAll(/[A-Z][\w'’\-]+/g)) { const w = m[0].replace(/['’]s?$/, ""); if (m.index && !/[.?:] $/.test(t.slice(0, m.index)) && !has.has(w) && !has.has(m[0])) return "the name " + m[0] + " isn't in what it was given"; }
  return "";
}
// the second read, before anyone sees it: does every part of the line follow from the numbers?
export const RD_REVIEW = { type: "object", additionalProperties: false, required: ["check", "ok", "problem"], properties: { check: { type: "string" }, ok: { type: "boolean" }, problem: { type: "string" } } };
export function readReview(F, ans) {
  const c = F.calls.find((x) => x.id === ans.call);
  return `A sports app is about to show this line during a live ${F.sport === "hoops" ? "basketball" : "football"} game: "${clean(ans.text)}"

What is known, counted from this game's plays:
${F.facts.map((x) => "- " + x).join("\n")}

check: go through the line one claim at a time, next to what is known, in 60 words at most.
ok: false only when something in it is really wrong:
- a number is put on the wrong player, team${F.sport === "hoops" ? "" : ", down"} or part of the game;
- it says something happened, or is true of this game, that isn't above or doesn't follow from it;
- it says what a player or team is trying to do, wants or is looking for, when the numbers can't show that;
- it mixes up the teams${F.sport === "hoops" ? "" : " or which one has the ball"}, or gives a cause the numbers don't show;
- a sentence makes no sense to a fan of the sport.${c ? `
- it leads a fan to expect the opposite of the prediction shown under it: "${c.say}".` : ""}
Otherwise ok is true. Looking ahead ("watch for", "could", "look for") is an opinion and always fine, and so is leaving things out, rounding down to the point, or a wording you would have put differently.${c ? " The prediction itself is a guess on purpose: don't judge whether it will come true." : ""}
problem: when ok is false, what is wrong in one short sentence; otherwise an empty string.`;
}

// ---- POST /api/read {pass, ev, path} ----
// The Live feed asks after each new play while the page is open and on screen. Everything is decided here, from ESPN's own summary (the app
// only names the game): marks the calls made so far, sees if there is a moment worth a line, and if so writes one for everyone.
// Saved in live/read-<ESPN event> { reads: { <play id>: { poss, pid, text, call, at, quiet } }, lock }.
// DJ's exception to "Claude only on a tap" (Dec 27, 2026), for this feature alone. Stopped by RD_GAME, RD_DAY and the daily Claude budget.
export const RD_OPEN = { football: true, basketball: false };   // who gets it: true = everyone (football, DJ, Dec 27, 2026: "Add the analysis for all users"), false = only the admin (DJ) and the test account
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
    if (!bad) { const v = await go(RD_REVIEW, readReview(F, w.o)); if (v.err) return { err: v.err, spent, tries }; bad = !v.o ? "it could not be checked" : v.o.ok ? "" : clean(v.o.problem).replace(/\.$/, "").slice(0, 300) || "the second read turned it away"; }
    tries.push({ text: clean((w.o || {}).text), call: (w.o || {}).call, bad });
    if (!bad) return { ans: { text: clean(w.o.text), call: w.o.call === "none" ? "" : w.o.call }, spent, tries };
  }
  return { quiet: true, why: bad, spent, tries };
}

// the two sports: how each reads ESPN's summary, picks its moments, counts its facts and marks its calls
const FOOT = { pace: PACE.football, game: (sum) => readGame(sum), cut: readCut, moment: readMoment, facts: (G, reads) => readFacts(G, reads), mark: markCall, say: (G, r) => callSay(r.call) };
const HOOPS = { pace: PACE.hoops, game: (sum, path) => Object.assign(hoopsGame(sum, path), { nba: /\/nba$/.test(path) }), cut: hoopsCut, moment: hoopsMoment, facts: hoopsFacts, mark: hoopsMark, say: hoopsSay };
export const kitOf = (path) => (/^football\//.test(path) ? FOOT : HOOPS);
// what the page gets: every line so far, oldest first, with its call's words and mark
const shown = (K, G, reads) => reads.filter((x) => x.text).map((x) => { const m = x.call ? K.mark(G, x) : null; return { pid: x.pid, text: x.text, at: x.at, say: x.call ? K.say(G, x) : "", r: m ? m.r : null, gpid: m ? m.pid : "" }; });
// a tuning run may bring the lines a replay has shown so far
const prevOf = (p) => (Array.isArray(p) ? p : []).slice(-RD_GAME).map((x) => ({ pid: String(x.pid || ""), poss: String(x.poss || ""), text: clean(x.text).slice(0, 200), call: String(x.call || "").slice(0, 40), at: String(x.at || "").slice(0, 30), quiet: x.quiet ? 1 : 0 }));

export async function readRoute(env, me, p, x) {   // x: { json, ctx, getDoc, mergeDoc, ask, logUsage, ctDay }
  const ev = String(p.ev || ""), path = String(p.path || "");
  if (!/^\d{3,14}$/.test(ev) || !/^(football\/(nfl|college-football)|basketball\/(nba|wnba|mens-college-basketball|womens-college-basketball))$/.test(path)) return x.json({ error: "bad target" }, 400);
  if (!RD_OPEN[path.split("/")[0]] && !me.admin && me.id !== "tester") return x.json({ ok: true, off: true, reads: [] });
  const docPath = "live/read-" + ev, tune = me.id === "tester" && Number(p.at) > 0;
  const espn = fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${ev}`, { cf: { cacheTtl: 5 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const K = kitOf(path), doc = tune ? {} : (await x.getDoc(env, docPath)) || {}, reads = (tune ? prevOf(p.prev) : Object.values(doc.reads || {})).sort((a, b) => (a.at < b.at ? -1 : 1));
  const sum = await espn; if (!sum) return x.json({ error: "Couldn't reach ESPN" }, 502);
  const G = K.game(tune ? K.cut(sum, Math.min(900, Number(p.at))) : sum, path), last = reads[reads.length - 1], now = tune ? (G.plays[G.plays.length - 1] || {}).wall || 0 : Date.now();
  const moment = reads.length >= RD_GAME ? null : K.moment(G, last, last ? (now - Date.parse(last.at)) / 1000 : 1e9, K.pace);
  const done = (more) => x.json(Object.assign({ ok: true, reads: shown(K, G, reads) }, more));
  if (!moment) return done();
  const lock = doc.lock || {}; if (lock.pid === moment.pid && Date.now() - Date.parse(lock.at) < LOCK_MS) return done({ busy: true });
  const F = K.facts(G, reads.map((r) => Object.assign({ res: r.call && K.mark(G, r) }, r)), last); if (!F) return done();
  const day = (((await x.getDoc(env, "stats/usage")) || {}).days || {})[x.ctDay()] || {};
  if ((Number(day.usd) || 0) >= (Number(env.CLAUDE_DAY_USD) || 15) || ((day.by || {}).read || 0) >= RD_DAY) return done({ paused: true });
  if (tune) {
    const w = await readWrite(x.ask, F, moment, reads); if (w.spent.output_tokens) x.ctx.waitUntil(x.logUsage(env, "read", w.spent).catch(() => {}));
    return x.json(Object.assign({ ok: true, moment, facts: F.facts, calls: F.calls }, w));
  }
  // one phone writes, the others wait for it: take the lock, then make sure it's still ours
  const tok = crypto.randomUUID(); await x.mergeDoc(env, docPath, { lock: { pid: moment.pid, at: new Date().toISOString(), tok } }); await wait(150);
  if (((((await x.getDoc(env, docPath)) || {}).lock) || {}).tok !== tok) return done({ busy: true });
  const job = (async () => {
    const w = await readWrite(x.ask, F, moment, reads);
    if (w.spent.output_tokens) await x.logUsage(env, "read", w.spent).catch(() => {});
    if (w.err) { console.log("read failed", ev, w.err); return null; }
    if (w.quiet) console.log("read quiet", ev, moment.pid, w.why, JSON.stringify(w.tries).slice(0, 500));
    const rd = Object.assign({ v: RD_V, poss: moment.poss, pid: moment.pid, at: new Date().toISOString() }, w.ans || { quiet: 1 });
    await x.mergeDoc(env, docPath, { reads: { [moment.pid]: rd } }); return rd;
  })();
  x.ctx.waitUntil(job.catch(() => {}));   // finishes and is saved for everyone even if this phone closes the page
  const rd = await job.catch(() => null); if (rd) reads.push(rd);
  return done();
}
