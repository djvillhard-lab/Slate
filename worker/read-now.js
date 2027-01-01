// Slate's analysis, tied to the latest plays (DJ, Dec 31, 2026: "Slate analysis isn't obvious what team it's referring to, and oftentimes analysis is not
// related to recent plays"). Works out who and what the last plays were about, adds facts on just that ("Just now, ..."), leaves out the facts that have
// nothing to do with it unless a wider look is due, says which team a line is about, and when a line came too late to show.
import { soccerNow, soccerLate } from "./read-soccer.js";
const count = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s"), NTH = ["", "", "2nd", "3rd", "4th", "5th", "6th"];
const mmss = (s) => Math.floor(s / 60) + ":" + ("0" + Math.round(s % 60)).slice(-2);
const sideOf = (t) => (t.home ? "home" : "away"), leadOf = (x) => x.home - x.away;
const bare = (n) => n.replace(/ (Jr\.?|Sr\.?|I{2,3}|IV|V)$/, ""), lastName = (n) => { const w = bare(n).split(" "); return w.length > 1 ? w.slice(1).join(" ") : w[0]; };
// what a score did to the lead, from the scoring team's side
function swing(was, now, us, them) {
  const a = was * (us.home ? 1 : -1), b = now * (us.home ? 1 : -1); if (b <= a) return "";
  return b === 0 ? `tied the game` : a < 0 && b < 0 ? `cut the ${them.name} lead from ${-a} to ${-b}` : a <= 0 ? `put the ${us.name} ahead by ${b}` : `stretched the ${us.name} lead from ${a} to ${b}`;
}

// { names: the players in the last plays, tids: the teams they are about, big: a score or a takeaway, facts: what just happened, in numbers }
const NOW = {
  soccer: soccerNow,
  football(G) {
    const names = new Set(), tids = new Set(), facts = [], L = G.plays[G.plays.length - 1]; let d = G.poss[G.poss.length - 1]; const fresh = d && !d.plays.some((x) => x.snap);
    if (fresh) { if (d && !/touchdown|field goal/.test((G.poss[G.poss.length - 2] || {}).done || "")) tids.add(d.off); d = G.poss.slice(0, -1).filter((x) => x.plays.length).pop(); }
    if (!d) return { names, tids, facts, big: false };
    const s = d.plays.filter((x) => x.snap), us = G.teams[d.off], them = Object.values(G.teams).find((t) => t.id !== d.off), P = s[s.length - 1], lost = /interception|fumble|4th|missed/.test(d.done); tids.add(d.off);
    s.slice(-4).forEach((x) => [x.qb, x.by, x.to].forEach((n) => n && names.add(n))); if (lost || (P && P.kind === "sack")) tids.add(them.id);
    const big = !!d.done && !/punt|clock/.test(d.done);
    if (s.length >= 2) {
      const yd = d.plays.reduce((a, x) => a + (x.kind === "flag" || x.pick ? 0 : x.snap ? x.yds : 0), 0), had = {}; s.forEach((x) => { const n = x.kind === "run" ? x.by : x.caught ? x.to : ""; if (n) { const o = had[n] = had[n] || { c: 0, r: 0, y: 0 }; if (x.kind === "run") o.r++; else o.c++; o.y += x.yds; } });
      const how = G.poss[G.poss.indexOf(d) - 1], gift = how && how.off !== d.off && /interception|lost fumble|4th down/.test(how.done) ? `, after ${how.done === "interception" ? "an interception" : how.done === "lost fumble" ? "a fumble" : "a 4th down stop"}` : "";
      facts.push(`Just now, the ${us.name} drive${d.done ? ` that ended with ${/^t|^m|^f/.test(d.done) ? "a " + d.done : /^i/.test(d.done) ? "an " + d.done : d.done}` : ""}: ${count(s.length, "play")} for ${yd} yards, started ${d.from} yards from the end zone${gift}. ${count(s.filter((x) => x.kind === "run").length, "run")}, ${count(s.filter((x) => x.kind !== "run").length, "pass play")}, ${count(s.filter((x) => x.down === 3 && x.first).length, "3rd down")} made.`);
      Object.entries(had).filter(([, o]) => o.r + o.c >= 2).sort((a, b) => b[1].y - a[1].y).slice(0, 2).forEach(([n, o]) => { names.add(n); facts.push(`Just now, ${n} (${us.name}) on that drive: ${[o.r && count(o.r, "run"), o.c && count(o.c, "catch", "catches")].filter(Boolean).join(" and ")} for ${o.y} yards, out of its ${count(s.length, "play")}.`); });
    }
    if (d.done === "touchdown" || d.done === "field goal") {
      const e = G.plays.find((x) => x.id === d.endId), b = e && G.plays[e.i - 1], w = b && swing(leadOf(b), leadOf(L), us, them); if (w) facts.push(`Just now, the score: that ${d.done} ${w}.`);
      const who = e && (e.to || e.by), n = who ? G.plays.filter((x) => x.td && x.off === d.off && (x.to || x.by) === who).length : 0; if (n >= 2 && n < 7) facts.push(`Just now, ${who} (${us.name}) scored: the ${NTH[n]} touchdown today.`);
    }
    if (P && P.kind !== "sack" && P.yds >= 20 && !P.lost && P.yds === Math.max(...G.plays.filter((x) => x.snap && x.off === d.off && !x.lost).map((x) => x.yds))) facts.push(`Just now, ${P.to || P.by || "the last play"} (${us.name}) gained ${P.yds} yards on the last play: their longest gain of the game.`);
    return { names, tids, facts, big };
  },
  hoops(G, last) {
    const names = new Set(), tids = new Set(), facts = [], all = G.plays.filter((x) => !/^(sub|other|tv|time|end)$/.test(x.kind)), L = all[all.length - 1] || G.plays[G.plays.length - 1], T = Object.values(G.teams);
    const w = all.filter((x) => x.per === L.per && x.left <= L.left + 150).slice(-24), b = w.length && G.plays[w[0].i - 1]; if (!b) return { names, tids, facts, big: false };
    const got = (t) => (t.home ? L.home - b.home : L.away - b.away), span = Math.max(1, w[0].left - L.left), by = {};
    w.forEach((x) => { if (G.names[x.aid] && /^(fg|ft|oreb|to)$/.test(x.kind)) { const o = by[x.aid] = by[x.aid] || { p: 0, m: 0, a: 0 }; o.p += x.pts; if (x.kind === "fg") { o.a++; if (x.made) o.m++; } } });
    Object.entries(by).filter(([, o]) => o.p || o.a >= 2).forEach(([id]) => names.add(G.names[id].name)); w.slice(-5).forEach((x) => G.names[x.aid] && x.kind !== "reb" && names.add(G.names[x.aid].name)); T.forEach((t) => tids.add(t.id));
    if (w.length >= 6 && span >= 45) {
      facts.push(`Just now, the last ${mmss(span)} of play: ${T.map((t) => { const f = w.filter((x) => x.tid === t.id && x.kind === "fg"), to = w.filter((x) => x.tid === t.id && x.kind === "to").length; return `${t.name} ${count(got(t), "point")} on ${f.filter((x) => x.made).length} for ${f.length} shooting${to ? " with " + count(to, "turnover") : ""}`; }).join("; ")}.`);
      Object.entries(by).filter(([, o]) => o.p >= 4).sort((a, c) => c[1].p - a[1].p).slice(0, 2).forEach(([id, o]) => { const t = G.teams[G.names[id].tid]; facts.push(`Just now, ${G.names[id].name} (${t.name}): ${o.p} of the ${t.name}${/s$/.test(t.name) ? "'" : "'s"} ${got(t)} points in that stretch.`); });
      const a = leadOf(b), c = leadOf(L), up = T.find((t) => (c > 0) === t.home && c !== 0), dn = T.find((t) => t !== up); if (Math.abs(a - c) >= 4) { const g = T.find((t) => (c > a) === t.home), o = T.find((t) => t !== g), s = swing(a, c, g, o); if (s) facts.push(`Just now, the plays in those minutes ${s}.`); }
    }
    return { names, tids, facts, big: false };
  },
  hockey(G) {
    const names = new Set(), tids = new Set(), facts = [], P = G.plays, L = P[P.length - 1], T = Object.values(G.teams), nm = (id) => (G.names[id] || {}).name || "", ok = (x) => x.per <= (G.playoffs ? 99 : 4);
    const g = P.filter((x) => x.kind === "goal" && ok(x)), lg = g[g.length - 1], hot = lg && L.T - lg.T <= 120; T.forEach((t) => tids.add(t.id));
    P.filter((x) => /^(goal|shot|miss|pen|block)$/.test(x.kind) && L.T - x.T <= 240).slice(-8).forEach((x) => [x.aid, ...x.ast].forEach((id) => nm(id) && names.add(nm(id)))); Object.values(G.names).filter((p) => p.goalie).forEach((p) => names.add(p.name));
    if (hot) {
      const us = G.teams[lg.tid], them = T.find((t) => t !== us), b = P[lg.i - 1]; [lg.aid, ...lg.ast].forEach((id) => nm(id) && names.add(nm(id)));
      const s = b && swing(leadOf(b), leadOf(lg), us, them), prev = g[g.length - 2], n = g.filter((x) => x.aid === lg.aid).length, h = P.filter((x) => x.i < lg.i && x.sog && x.per === lg.per && lg.T - x.T <= 360);
      facts.push(`Just now, ${nm(lg.aid) || "the goal"} (${us.name}) scored${lg.str === "power-play" ? " on the power play" : lg.str === "short-handed" ? " shorthanded" : ""}${s ? ", and it " + s : ""}.${n > 1 ? ` It is goal number ${n} today for ${nm(lg.aid)}.` : ""}${lg.ast.length ? ` Assists: ${lg.ast.map(nm).filter(Boolean).join(", ")}.` : ""}`);
      if (prev) facts.push(`Just now, that goal came ${mmss(lg.T - prev.T)} of play after the one before it, by ${nm(prev.aid)} (${G.teams[prev.tid].name}).`);
      if (h.length >= 3) facts.push(`Just now, shots on goal in the 6 minutes before that goal: ${T.map((t) => t.name + " " + h.filter((x) => x.tid === t.id).length).join(", ")}.`);
      for (const id of lg.ast.concat(lg.aid)) { const pts = g.filter((x) => x.aid === id || x.ast.includes(id)).length; if (pts >= 2 && nm(id)) facts.push(`Just now, ${nm(id)} (${us.name}) had a hand in that goal, and in ${pts} of their ${g.filter((x) => x.tid === us.id).length} today.`); }
    } else {
      const w = P.filter((x) => x.per === L.per && L.T - x.T <= 240), gone = w.length ? L.T - w[0].T : 0; if (gone >= 120 && w.some((x) => x.sog)) facts.push(`Just now, the last ${mmss(gone)} of play: ${T.map((t) => `${t.name} ${count(w.filter((x) => x.sog && x.tid === t.id).length, "shot")} on goal`).join(", ")}.`);
    }
    return { names, tids, facts, big: !!hot };
  },
};
// A wider look is fine at a break between periods, or in another stoppage or a long lull when none of the last three lines was one. Never right after a score or a takeaway
export function nowFacts(F, G, reads) {
  const N = NOW[F.sport](G), had = reads.filter((x) => x.text).slice(-3).some((x) => x.w), brk = /^(halftime|the end of)/.test(F.stop || "");
  F.wide = brk || ((!!F.stop || F.why === "a long stretch") && !N.big && !had); const at = F.base, T = Object.values(G.teams), full = Object.values(G.names).map((p) => p.name);
  if (!F.wide) F.facts = F.facts.filter((t, i) => {
    if (i < at) return true; const who = full.filter((n) => t.includes(n)); if (who.length) return who.some((n) => N.names.has(n));
    const first = T.filter((x) => t.includes(x.name)).sort((a, b) => t.indexOf(a.name) - t.indexOf(b.name))[0]; return !first || N.tids.has(first.id);
  });
  F.facts.splice(at, 0, ...N.facts); return F;
}
// the teams a line names, by nickname, city or player: "away", "home", "both" or "". named: the team itself is in the words, not only a player
export function teamsIn(text, G) {
  const hit = new Set(), T = Object.values(G.teams), has = (w) => w && new RegExp("(^|[^\\w])" + w.replace(/[^\w\s]/g, "\\$&") + "(?![\\w])").test(text); let named = false;
  for (const t of T) if (has(t.name) || has(t.name.replace(/s$/, "")) || has(t.city)) { hit.add(t.id); named = true; }
  const by = {}; for (const p of Object.values(G.names)) { const l = lastName(p.name); (by[l] = by[l] || new Set()).add(p.tid); }
  for (const [l, s] of Object.entries(by)) if (s.size === 1 && l.length > 2 && has(l) && !T.some((t) => (t.name + " " + t.city).split(" ").includes(l))) hit.add([...s][0]);
  const l = [...hit].filter((id) => G.teams[id]); return { side: l.length === 1 ? sideOf(G.teams[l[0]]) : l.length ? "both" : "", named };
}
// "Panthers goalie Luukkonen" when he plays for the Sabres: a player put right behind, or "for", the other team
export function wrongTeam(text, G) {
  const T = Object.values(G.teams), esc = (w) => w.replace(/[^\w\s]/g, "\\$&"), by = {}; for (const p of Object.values(G.names)) { const l = lastName(p.name); (by[l] = by[l] || new Set()).add(p.tid); }
  for (const [l, s] of Object.entries(by)) if (s.size === 1 && l.length > 2) for (const t of T) if (!s.has(t.id)) for (const w of [t.name, t.city]) if (w && w !== l && new RegExp("\\b" + esc(w) + "(['’]s?)? (?:(?:goalie|quarterback|receiver|back|running back|tight end|star|scorer|rookie|freshman|sophomore|junior|senior) )?" + esc(l) + "(?!\\w)").test(text)) return l + " doesn't play for the " + t.name;
  return "";
}
// two teams with the same nickname (Auburn and Clemson are both the Tigers) go by their schools
export function tellApart(G) { const [a, b] = Object.values(G.teams); if (a && b && a.name === b.name) for (const t of [a, b]) if (t.city) t.name = t.city; return G; }
// did something bigger happen while the line was being written? G: the game when it was asked for, H: the game now
export function outOfDate(G, H) {
  const L = G.plays[G.plays.length - 1], k = H.plays.findIndex((x) => x.id === L.id); if (k < 0) return ""; if (H.plays[k].away !== L.away || H.plays[k].home !== L.home) return "ESPN changed the score"; const was = H.plays[k], news = H.plays.slice(k + 1), E = H.plays[H.plays.length - 1]; if (!news.length) return "";
  const pts = Math.abs(E.away - was.away) + Math.abs(E.home - was.home);
  if (H.sport === "hoops") return news.some((x) => x.kind === "end") ? "the period ended" : pts >= 6 ? "6 points since" : Math.sign(leadOf(E)) * Math.sign(leadOf(was)) < 0 ? "the lead changed" : "";
  if (H.sport === "soccer") return soccerLate(news);
  if (H.sport === "hockey") return news.some((x) => x.kind === "goal") ? "a goal since" : news.some((x) => x.kind === "end") ? "the period ended" : "";
  return pts > 2 || news.some((x) => x.td) ? "a score since" : news.some((x) => x.lost) ? "a turnover since" : news.filter((x) => x.snap).length > 2 ? "three plays since" : "";
}
// does the line say anything about the score? Those are checked against ESPN's score again every time they are sent out
export const aboutScore = (t, G) => (G && G.sport === "soccer" && /\b(goals?|equali[sz]\w*|level)\b/i.test(t)) || /\b(lead|leads|led|leading|trail\w*|behind|ahead|deficit|margin|tie[sd]?|tying|points?|score|(?:one|full|two)[- ]score|(?:up|down)(?: by| to)? \d+|\d+[- ]to[- ]\d+|\d+-\d+)\b/i.test(t);
// a saved line on a play whose score ESPN has changed since (an extra point first called good, then missed: Baylor at Missouri, Dec 31, 2026)
export function scoreMoved(x, G) { if (!x.text || !x.s || !aboutScore(x.text, G)) return false; const p = G.plays.find((y) => y.id === x.pid); return !!p && p.away + "-" + p.home !== x.s; }
// a touchdown with no word yet on what came after it: a line now would soon have the wrong score
export function tryPending(G, now) {
  const L = G.plays.filter((x) => x.kind !== "note").pop(); if (!L || !L.td || !(now - L.wall < 90000)) return false;
  return !/\b(kick|extra point|PAT|conversion|attempt)\b/i.test(L.t);
}
