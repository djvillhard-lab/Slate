// Slate's analysis, the callouts beyond the plays (DJ, Dec 30, 2026: "let's remove predictions altogether and change the analysis to just add to the
// experience for the user. Calling out things to watch for, fun facts, stats, and other similar callouts. Be creative with this"). Turns what read-past.js
// looked up into plain facts for Claude to pick from: who a player is, what two players share, streaks, marks within reach, and earlier meetings.
// Every fact starts with its own words before the colon ("About", "Within reach for"...), which say what kind it is (kindOf) and stop it from coming back (topicOf).

const ordn = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"), comma = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
// the kinds a line can be, shown on its card (154-slates-read.js)
export const KINDS = { watch: "something to keep an eye on next", fun: "a fun fact about a player, or something two players share", stat: "a number that stands out", flow: "how the game is swinging right now", near: "a mark within reach, or one just passed", vs: "an earlier meeting between these teams this season", form: "how a team or player came into today" };
const NEED = [["fun", /^(About|Shared) /], ["near", /^Within reach /], ["vs", /^Earlier (meeting|game)/], ["form", /^(Coming in|Season rank)/]];
// what the line really is, from the facts it was built on: Claude's own answer stands only where the facts leave it open
export const kindOf = (facts, said) => (NEED.find(([, rx]) => facts.some((f) => rx.test(f))) || [/^(watch|stat|flow)$/.test(said) ? said : "stat"])[0];
export const ONCE = /^(About|Shared|Within reach|Earlier|Coming in|Season rank)/;   // said once a game

// each mark: [key in the player's past, words, today's number, how close counts as close, the smallest season high worth a mention, career step, career words]
const MARKS = {
  football: [["pass", "passing yards", 75, 250, 5000, 300], ["rush", "rushing yards", 30, 70, 1000, 60], ["rec", "receiving yards", 30, 70, 1000, 60]],
  hoops: [["pts", "points", 8, 18, 1000, 15], ["reb", "rebounds", 3, 9, 0, 0], ["ast", "assists", 3, 8, 0, 0]],
  hockey: [["gl", "goals", 0, 9, 100, 1], ["pts", "points", 1, 3, 100, 2], ["sv", "saves", 6, 25, 0, 0]],
  soccer: [],
};
// nums(id) = today's numbers under the same keys as the past ({ pts, reb, ast }...), or null for a player who isn't in the game yet
export function funFacts(G, F, past, nums) {
  const PT = (past || {}).teams || {}, PP = (past || {}).players || {}, out = [], add = (s) => out.push(s), T = Object.values(G.teams), L = G.plays[G.plays.length - 1], sport = F.sport, A = G.around || {};
  const who = Object.keys(PP).filter((id) => G.names[id] && G.teams[G.names[id].tid]).map((id) => ({ id, n: G.names[id].name, t: G.teams[G.names[id].tid], p: PP[id], b: PP[id].bio || {}, now: nums(id) || {} })), pro = !A.college;
  // marks within reach today: a season high, a career round number
  for (const w of who) for (const [k, word, near, least, step, close] of MARKS[sport]) {
    const v = w.now[k]; if (!(v > 0)) continue; const hi = ((w.p.hi || {})[k]), c = (w.p.car || {})[k];
    if (w.p.g >= 5 && hi >= least && v >= hi) add(`Within reach for ${w.n} (${w.t.name}): ${v} ${word} today ${v === hi ? "ties" : "is a new"} season high.${v === hi ? "" : ` The old one was ${hi}.`}`);
    else if (w.p.g >= 5 && hi >= least && hi - v <= near && v >= hi * .55) add(`Within reach for ${w.n} (${w.t.name}): the season high is ${hi} ${word}, and today's count is ${v}, so ${hi - v} away.`);
    if (step && c >= step) { const m = Math.ceil((c + .5) / step) * step, d = m - c - v; if (d <= 0) add(`Within reach for ${w.n} (${w.t.name}), career: passed ${comma(m)} regular season ${word} for a career today.`); else if (d <= close) add(`Within reach for ${w.n} (${w.t.name}), career: ${d} more ${word} makes ${comma(m)} in the regular season for a career.`); }
  }
  for (const w of who) {
    const v = w.now;
    if (sport === "hoops" && v.pts >= 8 && v.reb >= 6 && v.ast >= 6 && !(v.pts >= 10 && v.reb >= 10 && v.ast >= 10)) add(`Within reach for ${w.n} (${w.t.name}), all-around: a triple-double. Today: ${v.pts} points, ${v.reb} rebounds, ${v.ast} assists.`);
    if (sport === "hockey" && v.gl === 2) add(`Within reach for ${w.n} (${w.t.name}), hat trick: 2 goals today, one short of a hat trick.`);
    // streaks that were alive coming in
    if (sport === "hockey" && w.p.pts) { let s = 0; while (s < w.p.pts.length && w.p.pts[s] > 0) s++; if (s >= 4 && s < 25) add(`Coming in, ${w.n} (${w.t.name}): a goal or an assist in ${s} straight games. Today: ${v.pts > 0 ? "yes, the streak is " + (s + 1) : "none yet"}.`); }
    if (sport === "hoops" && w.p.pts) { let s = 0; while (s < w.p.pts.length && w.p.pts[s] >= 20) s++; if (s >= 3 && s < 25) add(`Coming in, ${w.n} (${w.t.name}): 20 points or more in ${s} straight games. Today: ${v.pts || 0} points.`); }
    for (const [name, val, rank] of w.b.rk || []) add(`Season rank, ${name}, ${w.n} (${w.t.name}): ${rank.replace("Tied-", "tied for ")} in ${A.league || "the league"} with ${val}.`);
    const m = w.p.met, mk = m && MARKS[sport].filter(([k, , , least]) => m[k] >= least * .4).map(([k, word]) => `${m[k]} ${m[k] === 1 ? word.replace(/s$/, "") : word}`); if (mk && mk.length) { const o = T.find((t) => t !== w.t); add(`Earlier game, ${w.n} (${w.t.name}): ${mk.join(", ")} against the ${o.name} on ${m.d}, earlier this season.`); }
    // who they are
    const b = w.b, bits = []; if (b.bd && A.md && b.bd[1] === A.md[0] && b.bd[0] === A.md[1]) bits.push(`today is this player's birthday${b.age ? ` (${b.age})` : ""}`);
    if (b.from) bits.push("from " + b.from + (A.state && b.st === A.state && !w.t.home && !A.neutral ? ", the state this road game is in" : "")); if (b.h) bits.push(b.h); if (b.exp) bits.push(pro ? (/^1st/.test(b.exp) || /rookie/i.test(b.exp) ? "a rookie" : `in the ${b.exp.toLowerCase()} in the league`) : "a " + b.exp.toLowerCase());
    if (pro && b.draft) bits.push(b.draft[1] === 1 ? `picked ${ordn(b.draft[2])} overall in the ${b.draft[0]} draft` : `a ${ordn(b.draft[1])}-round pick in the ${b.draft[0]} draft`); if (pro && b.col) bits.push(`went to college at ${b.col}`); if (pro && b.age && b.age >= 36 || b.age && b.age <= 20) bits.push(`${b.age} years old`);
    if (bits.length >= 2) add(`About ${w.n} (${w.t.name}): ${bits.join("; ")}.`);
  }
  // two players, one from each team, with something in common
  let n = 0; for (const a of who) for (const b of who) if (a.t.home && !b.t.home && n < 3) {
    const has = a.b.from && a.b.from === b.b.from ? `both are from ${a.b.from}` : pro && a.b.col && a.b.col === b.b.col ? `both went to college at ${a.b.col}` : pro && a.b.draft && b.b.draft && a.b.draft[0] === b.b.draft[0] && a.b.draft[1] === 1 && b.b.draft[1] === 1 ? `both were first-round picks in ${a.b.draft[0]}, ${ordn(a.b.draft[2])} and ${ordn(b.b.draft[2])} overall` : "";
    if (has) { n++; add(`Shared by ${a.n} (${a.t.name}) and ${b.n} (${b.t.name}): ${has}.`); }
  }
  // the teams: earlier meetings, streaks, home and road, close games, a season's most points. Season-long claims only when ESPN's list has every game
  if (sport === "soccer") return out.concat(soccerFun(T, PT, who, A));
  const met = ((PT[T[0].id] || {}).res || {}).met || []; if (met.length) { const x = met[met.length - 1], [w, l] = x.us > x.them ? [T[0], T[1]] : [T[1], T[0]], wins = met.filter((y) => y.us > y.them).length; add(`Earlier meeting this season, ${x.d}: the ${w.name} beat the ${l.name} ${Math.max(x.us, x.them)} to ${Math.min(x.us, x.them)}.${met.length > 1 ? ` The ${T[0].name} have won ${wins} of the ${met.length} meetings this season, the ${T[1].name} ${met.length - wins}.` : ""}`); }
  for (const t of T) {
    const r = (PT[t.id] || {}).res, rec = (A.recs || {})[t.id]; if (!r || !rec || r.n < 5 || r.n > rec || r.n < rec - 1) continue; const pts = t.home ? L.home : L.away;
    if (Math.abs(r.run) >= 3) add(`Coming in, ${t.name} streak: they had ${r.run > 0 ? "won" : "lost"} ${Math.abs(r.run)} in a row.`);
    const s = t.home ? r.home : r.away; if (!A.neutral && s[1] >= 4 && (s[0] / s[1] >= .75 || s[0] / s[1] <= .25)) add(`Coming in, ${t.name} ${t.home ? "at home" : "on the road"}: ${s[0]} wins in ${s[1]} games this season.`);
    if (r.close[1] >= 4 && (r.close[0] / r.close[1] >= .7 || r.close[0] / r.close[1] <= .3)) add(`Coming in, ${t.name} in close games: ${r.close[0]} wins in ${r.close[1]} games decided by ${sport === "football" ? "7 points or fewer" : sport === "hoops" ? "5 points or fewer" : "one goal"} this season.`);
    if (r.hi && pts >= r.hi * .8) add(`Within reach for the ${t.name}: ${pts > r.hi ? `${pts} ${sport === "hockey" ? "goals" : "points"} is already their most in a game this season. The old high was ${r.hi}.` : `their most ${sport === "hockey" ? "goals" : "points"} in a game this season is ${r.hi}; they have ${pts} now.`}`);
  }
  return out;
}
// soccer: draws count, and the numbers are this competition's only
function soccerFun(T, PT, who, A) {
  const out = [], add = (s) => out.push(s), sum = (a) => (a || []).reduce((x, y) => x + y, 0), met = ((PT[T[0].id] || {}).res || {}).met || [], x = met[met.length - 1];
  if (x) add(`Earlier meeting this season, ${x.d}: ${x.us === x.them ? `${T[0].name} and ${T[1].name} tied ${x.us} to ${x.them}` : `${(x.us > x.them ? T[0] : T[1]).name} beat ${(x.us > x.them ? T[1] : T[0]).name} ${Math.max(x.us, x.them)} to ${Math.min(x.us, x.them)}`}.`);
  for (const t of T) {
    const r = (PT[t.id] || {}).res, rec = (A.recs || {})[t.id]; if (!r || !rec || r.n < 5 || r.n !== rec) continue;
    if (r.run >= 3) add(`Coming in, ${t.name} streak: they had won ${r.run} matches in a row in this competition.`); else if (r.un >= 5) add(`Coming in, ${t.name} streak: no loss in their last ${r.un} matches in this competition.`); else if (r.run <= -3) add(`Coming in, ${t.name} streak: they had lost ${-r.run} matches in a row in this competition.`); else if (r.wl >= 5) add(`Coming in, ${t.name} streak: no win in their last ${r.wl} matches in this competition.`);
  }
  for (const w of who) { let s = 0; const g = w.p.sg || []; while (s < g.length && g[s] > 0) s++; if (s >= 3) add(`Coming in, ${w.n} (${w.t.name}): a goal in ${s} straight matches played in this competition. Today: ${w.now.sg > 0 ? "yes, again" : "none yet"}.`); if (w.now.sg === 2) add(`Within reach for ${w.n} (${w.t.name}), hat trick: 2 goals today, one short of a hat trick.`); if (w.now.sg && g.length >= 5 && sum(g) + w.now.sg >= 10) add(`Within reach for ${w.n} (${w.t.name}), the season: ${sum(g) + w.now.sg} goals in this competition counting today.`); }
  return out;
}
// what the summary says around the game: how many games each team's record holds, the date, the state it is played in
export function aroundOf(sum, path) {
  const h = (sum || {}).header || {}, c = (h.competitions || [])[0] || {}, recs = {}, over = (((c.status || {}).type || {}).state) === "post", ad = (((sum || {}).gameInfo || {}).venue || {}).address || {}, when = Date.parse(c.date) || Date.now(), md = new Date(when).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "numeric", day: "numeric" }).split("/").map(Number);
  for (const x of c.competitors || []) { const r = (x.record || []).find((y) => y.type === "total"); if (r) recs[String((x.team || {}).id || x.id)] = String(r.summary).split("-").reduce((a, b) => a + (+b || 0), 0) - (over ? 1 : 0); }
  return { recs, when, md, type: Number((h.season || {}).type) || 2, state: ad.state || "", neutral: !!c.neutralSite, college: /college/.test(path), league: { nfl: "the NFL", nba: "the NBA", wnba: "the WNBA", nhl: "the NHL" }[path.split("/")[1]] || "the country" };
}
