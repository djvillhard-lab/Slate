// The fact check (3.113.3, DJ: "I do want the server check"). Every Claude write-up is compared with ESPN's own facts
// (the ones sent with it: each team's record and this season's dated results) before it's saved. A sentence that
// contradicts them is dropped, and what was dropped is kept with the write-up (fc) so it can be reviewed.
// What it catches, from the Nov 18 accuracy review:
// - a result on the wrong date ("Orlando beat Boston 115-105 on Nov 17" for a Nov 16 game) or with the wrong score
// - a record that isn't the team's ("Boston is 11-2" on an 11-3 team)
// - a loss or win against a team that isn't on this season's schedule ("first loss, 67-61 to Iowa" was last March)
// - a streak the results don't show ("won five in a row" when it was six), or "unbeaten"/"winless" against the record
// - a record a team "entered at" (or came in, arrived at) that isn't the one it had before the game (Dec 21, 2026: "Both teams
//   entered at 8-5" for Western Michigan, 8-4 before, and Texas State, 7-5 before)
// - (3.299.1) stakes with no name ("Houston still has something to play for"), an eliminated team written up as alive, and a player
//   who is out written up as playing ("leans on Saquon Barkley", on injured reserve)
// - (3.300.1) an injured player who has barely played this season (worker/injuries.js), and "no injuries" claims
// It never adds or rewrites anything; it only leaves sentences out. Anything it can't check stays.

const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const num = (w) => (/^\d+$/.test(w) ? +w : NUMW[String(w).toLowerCase()] || 0);
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// words people read; ids, names, urls and stat lines are left alone
const TEXT_KEYS = /^(summary|bullets|long|text|take|hunch|story|why|note|series|line_note|question|decides|headline|means)$/;
const ITEM_KEYS = /^(watch|sides|timeline|hits|latest|top|games|parts)$/;

function parse(json) { try { return JSON.parse(json || "{}") || {}; } catch (e) { return {}; } }

// "Nov 16: L vs Orlando Magic (ORL) 115-105" -> { mon, day, res, home, opp, oppAbbr, a, b }
function parseResult(s) {
  const m = /^([A-Z][a-z]{2,3})\.? (\d{1,2}): ([WLT])? ?(vs|@)? ?(.*?) (\d{1,3})-(\d{1,3})(?: ?(OT|SO|\d?OT))?\s*$/.exec(String(s || "").trim());
  if (!m) return null;
  const opp = m[5].replace(/\s*\(([A-Z0-9&]{2,6})\)$/, ""), ab = (/\(([A-Z0-9&]{2,6})\)$/.exec(m[5]) || [])[1] || (/^[A-Z0-9&]{2,6}$/.test(m[5]) ? m[5] : "");
  return { mon: MON[m[1].toLowerCase()], day: +m[2], res: m[3] || "", home: m[4] === "vs", opp: /^[A-Z0-9&]{2,6}$/.test(opp) ? "" : opp, oppAbbr: ab, a: +m[6], b: +m[7] };
}

function recOf(s) { const r = String(s || "").split("-").map(Number); if (r.length < 2 || r.some(isNaN)) return null; return { raw: String(s), w: r[0], l: r.length === 3 ? r[1] + r[2] : r[1], parts: r }; }

// the teams this write-up is about, with every way the text may name them
function teamsOf(facts, game) {
  const out = [], add = (full, abbr, short, record, results) => {
    if (!full && !short) return; full = String(full || short);
    const words = full.split(" "), names = [full, short, abbr, words.length > 1 ? words.slice(0, -1).join(" ") : "", words.length > 1 ? words[words.length - 1] : ""]
      .filter((x) => x && x.length >= 3 && !/^(The|State|City|United|FC|Club)$/i.test(x));
    const t = out.find((x) => x.full === full || (abbr && x.abbr === abbr));
    if (t) { if (!t.rec && record) t.rec = recOf(record); if (!t.results.length && results) t.results = results; names.forEach((n) => t.names.indexOf(n) < 0 && t.names.push(n)); return t; }
    const n = { full, abbr: abbr || "", names: [...new Set(names)], rec: recOf(record), results: results || [] }; out.push(n); return n;
  };
  const l5 = {}; (facts.last5 || []).forEach((t) => { l5[t.team] = (t.newestFirst || []).map(parseResult).filter(Boolean); });
  (facts.teams || []).forEach((t) => { if (t && typeof t === "object") add(t.name, t.abbr, "", t.record, l5[t.abbr]); });
  if (game.away) add(game.away, game.awayAbbr, game.awayShort, game.awayRecord, l5[game.awayAbbr]);
  if (game.home) add(game.home, game.homeAbbr, game.homeShort, game.homeRecord, l5[game.homeAbbr]);
  // the News page: many games at once (records only)
  [].concat(facts.games || [], facts.slate || []).forEach((g) => { if (g && typeof g === "object" && g.away) { add(g.away, g.awayAbbr, g.awayShort, g.awayRecord); add(g.home, g.homeAbbr, g.homeShort, g.homeRecord); } });
  out.forEach((t) => { t.rx = new RegExp("(^|[^\\w])(" + t.names.map(esc).sort((a, b) => b.length - a.length).join("|") + ")(?![\\w])"); t.seasonAll = !!(t.rec && t.results.length && t.rec.w + t.rec.l <= t.results.length); });
  return out;
}

// 3.113.5 (DJ: "the Heat's depth beyond Giannis"): a line that puts a player on the wrong team. teams: [{ key, names }],
// players: { name: team key } (names that both rosters share are left out). Only phrases that say whose player it is count:
// "the Heat's Giannis", "Heat star Giannis", "the Heat's depth beyond Giannis", "the Heat without Giannis", "Giannis leads the Heat",
// "Giannis and the Heat". "Giannis faces the Heat" is fine. Returns "Giannis plays for MIL" or ""
export function wrongTeamLine(s, teams, players) {
  s = String(s || "").replace(/[‘’]/g, "'");
  var esc = function (x) { return String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }, ROLE = "star|guard|forward|center|centre|big man|wing|rookie|veteran|quarterback|QB|receiver|running back|tight end|linebacker|goalkeeper|keeper|striker|winger|midfielder|defender|pitcher|ace|captain|scorer|sharpshooter|point guard|playmaker";
  var names = Object.keys(players).sort(function (a, b) { return b.length - a.length; });
  for (var i = 0; i < names.length; i++) {
    var P = names[i], own = players[P]; if (!new RegExp("(^|[^\\w])" + esc(P) + "(?![\\w])").test(s)) continue;
    for (var j = 0; j < teams.length; j++) { var t = teams[j]; if (t.key === own) continue;
      var N = "(?:" + t.names.map(esc).join("|") + ")", p = esc(P), w = "(?![\\w])";
      var rx = [N + "'s? (?:[\\w-]+ ){0,5}?(?:beyond|behind|besides|other than|around|without|apart from|alongside|next to|led by|anchored by|built around) " + p + w,
        N + "'s? (?:(?:" + ROLE + ") )?" + p + w, N + " (?:" + ROLE + ") " + p + w,
        N + " (?:will be |are |is |could be |may be )?(?:without|missing) " + p + w,
        p + " (?:leads|carries|paces|powers|anchors|headlines|and) (?:the )?" + N + w, p + "'s? " + N + w, p + " (?:of|for) (?:the )?" + N + w];
      if (rx.some(function (r) { return new RegExp("(^|[^\\w])" + r).test(s); })) return P + " plays for " + own;
    }
  }
  return "";
}

// the players the facts list for each team (leaders "Points: Giannis Antetokounmpo 31.2", injuries "Name (Out)"): { name: team abbr }
function playersOf(facts, T) {
  const map = {}, dup = {}, put = (n, k) => { n = String(n || "").trim(); if (!k || n.length < 4) return; if (map[n] && map[n] !== k) dup[n] = 1; map[n] = k; };
  const name = (n, k) => { n = String(n || "").replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/, "").trim(); if (!n) return; put(n, k); const w = n.split(" "); if (w.length > 1) { put(w[w.length - 1], k); put(w[0], k); } };
  (facts.leaders || []).forEach((t) => (t && t.cats || []).forEach((c) => name(String(c).replace(/^[^:]*:\s*/, "").replace(/\s+[-\d.,%]+$/, ""), t.team)));
  (facts.injuries || []).forEach((t) => (t && t.out || []).forEach((x) => name(String(x).replace(/\s*\([^)]*\)\s*$/, ""), t.team)));
  Object.keys(dup).forEach((n) => delete map[n]);
  const tn = T.flatMap((t) => t.names.join(" ").toLowerCase().split(/\s+/));
  Object.keys(map).forEach((n) => { if (tn.indexOf(n.toLowerCase()) >= 0 || !T.some((t) => t.abbr === map[n])) delete map[n]; });
  return map;
}

// The record(s) a team can have had before a finished game: the record after it, less that game. More than one only where the
// score alone can't say (hockey: a loss in overtime or in regulation). Pro playoff games aren't in the record at all.
export function preRecs(rec, mine, theirs, lg, post) {
  const r = recOf(rec); if (!r) return []; const p = r.parts, a = Number(mine), b = Number(theirs);
  if (mine === "" || theirs === "" || mine == null || theirs == null || isNaN(a) || isNaN(b)) return [];
  if (post && !/^ncaa/.test(lg)) return [r.raw];
  const less = (i) => (p[i] > 0 ? p.map((x, k) => (k === i ? x - 1 : x)).join("-") : ""), soc = /^(epl|mls|ucl|uel|laliga|seriea|bundesliga|ligue1|facup|intl)$/.test(lg);   // soccer is won-drawn-lost
  const out = a > b ? [less(0)] : a === b ? [less(soc ? 1 : 2)] : soc ? [less(2)] : lg === "nhl" ? [less(1), less(2)] : [less(1)];
  return out.filter((x) => x && x.indexOf("NaN") < 0).flatMap((x) => (/^\d+-\d+-0$/.test(x) && !soc && lg !== "nhl" ? [x, x.slice(0, -2)] : [x]));   // 6-7 may be written for 6-7-0
}
// "entered at 8-5", "came in 9-2", "arrive with a 7-3 record": the record is the one before the game, for every team it's said of.
// T: [{ full, names, rx, pre: [records] }]. A home, road or league record, a score, and "entered December at 8-5" are left alone.
const ENTER = /\b(?:enter(?:s|ed|ing)?|(?:came|comes?|coming|went|goes|go|going) in(?:to)?|arriv(?:e|es|ed|ing))\b/gi;
const NOT_REC = /\b(half|halftime|quarter|period|third|fourth|fifth|sixth|seventh|eighth|ninth|inning|up|down|leading|trailing|ahead|behind|after|off|following|won|win|wins|lost|loss|losses|beat|beating|streak|skid|since|season|week|weeks|month|year|break|Jan\w*|Feb\w*|Mar|March|Apr\w*|May|June?|July?|Aug\w*|Sep\w*|Oct\w*|Nov\w*|Dec\w*)\b/;
export function enteredWrong(s, T) {
  s = String(s || ""); ENTER.lastIndex = 0; let m;
  const all = [...s.matchAll(/(?<![\d-])\d{1,2}-\d{1,2}(?:-\d{1,2})?(?![\d-])/g)];
  while ((m = ENTER.exec(s))) {
    let from = m.index + m[0].length, first = true;
    for (const r of all.filter((x) => x.index >= from)) {
      const gap = s.slice(from, r.index), next = s.slice(r.index + r[0].length), named = T.filter((t) => t.rx.test(gap));
      if (gap.length > 45 || /[.;!?]/.test(gap) || NOT_REC.test(gap)) break;
      if (!first && !named.length) break;   // "entered 8-4 and Texas State 7-5": a second record needs its own team
      if (/^\s*(?:mark |record )?(?:at home|on the road|away|against|vs\b|versus|in (?:the |its |their )?(?:[A-Z]|conference|league|division)|in conference|win\b|loss\b|victory|defeat|rout|run\b|lead\b|start in)/.test(next)) break;
      // who it's said of: the team named since the last record, "both teams", or the last team named before the verb
      let who = [];
      if (!first) who = named;
      else if (/\b(both|each)\b/i.test(s.slice(Math.max(0, m.index - 60), r.index))) who = T;
      else { let at = -1; T.forEach((t) => t.names.forEach((n) => { const i = s.lastIndexOf(n, m.index); if (i > at && i < m.index) { at = i; who = [t]; } })); if (!who.length) who = null; }
      const fits = (t) => !t.pre.length || t.pre.indexOf(r[0]) >= 0;
      if (who ? who.some((t) => !fits(t)) : T.length > 0 && T.every((t) => !fits(t))) return "record: " + (who || T).filter((t) => !fits(t)).map((t) => t.full + " came in at " + t.pre.join(" or ")).join(", ") + ", not " + r[0];
      from = r.index + r[0].length; first = false;
    }
  }
  return "";
}
// the scheduled write-up's words about one of its games (recaps, previews, the day's theme), checked the same way. g is the game as
// the write-up was given it (worker/newswire.js). Returns the words without the sentences that are wrong.
// With named (the theme, which can be about several games), only sentences naming one of this game's teams are checked.
export function enteredClean(text, g, dropped, named) {
  if (!text || !g) return text || "";
  const T = teamsOf({}, { away: g.away, awayAbbr: g.aa, awayShort: (g.loc || [])[0], awayRecord: g.ar, home: g.home, homeAbbr: g.ha, homeShort: (g.loc || [])[2], homeRecord: g.hr });
  T.forEach((t) => { const a = t.full === String(g.away); t.pre = g.status === "final" ? preRecs(a ? g.ar : g.hr, a ? g.as : g.hs, a ? g.hs : g.as, g.lg, g.post) : t.rec ? [t.rec.raw] : []; });
  return splitUp(text).filter((x) => { const why = named && !T.some((t) => t.rx.test(x)) ? "" : enteredWrong(x, T); if (why && dropped) dropped.push({ where: g.aa + "@" + g.ha, said: x.trim().slice(0, 300), why }); return !why; }).join("").trim();
}

// 3.299.1 (DJ: "Houston has something to play for but then it doesn't say what that is"): a claim of stakes has to name them, in the
// same sentence or the next one
const VAGUE = /\b(?:(?:something|plenty|lots?|a lot|much|more|everything|a great deal) (?:still |left |more )*(?:to play for|to gain|at stake|on the line)|(?:stakes|a lot|plenty|much) (?:is|are|remains?) (?:still )?(?:high|real|huge|big|clear|on the line|at stake)|must-win)\b/i;
const NAMED = /\b(play-?offs?|post-?season|play-in|wild.?card|seed(?:s|ing)?|division|conference|title|crown|championship|first place|top (?:spot|two|three|four|five|six|seven|eight)|relegat\w+|drop zone|bowl|berth|home[- ](?:field|ice|court)|bye|Europe\w*|Champions League|Europa|Cup|trophy|tournament|elimination|draft|streak|record|round|rivalry|bragging)\b/i;
const ALIVE = /\b(?:something|plenty|lots?|more|everything) (?:still |left )*(?:to play for|to gain|at stake|on the line)\b|\b(?:still|remains?|stays?|staying|keeps?) (?:\w+ ){0,3}(?:alive|in the (?:\w+ )?(?:hunt|mix|race|picture))\b|\bplay-?off (?:hopes?|push|chances?|chase)\b|\bmust-win\b|\bneeds? (?:a win|wins|to win)\b/i;
const GONE = /\b(out of|eliminated|no|not|never|nothing|without|over|ended|ending|ends|gone|missed|dashed|officially|spoil\w*|knocked|last season|last year|next season|next year)\b|n't\b/i;
export const vagueStakes = (s) => VAGUE.test(s) && !NAMED.test(s);
function stakesWrong(s, next, T) {
  if (VAGUE.test(s) && !NAMED.test(s) && !NAMED.test(next || "")) return "stakes: doesn't say what is at stake";
  const named = T.filter((t) => t.rx.test(s)), who = named.length ? named : T;
  if (who.length && who.every((t) => t.out) && ALIVE.test(s) && !GONE.test(s)) return "stakes: " + who.map((t) => t.full).join(" and ") + (who.length > 1 ? " are" : " is") + " out of the playoff race";
  return "";
}
// a player listed as out, written about as if he plays. Previews only; any word that says he's missing keeps the sentence
const OUT_ST = /\((?:out\b|[^)]*(?:reserve|suspen|\bIL\b|injured list))[^)]*\)\s*$/i;
const MISSING = /\b(out|without|miss(?:es|ed|ing)?|injur\w*|reserve|IR|IL|sidelined|absen\w+|unavailable|hurt|surgery|suspen\w+|season-ending|replac\w+|in place of|fill\w*|step\w* in|backup|instead of|return\w*|ruled|shelved|went down|lost|loss of|torn|broken|recover\w*|rehab\w*|sit\w*)\b|n't\b/i;
function outOf(facts) { return [...new Set((facts.injuries || []).flatMap((t) => (t && t.out) || []).filter((x) => OUT_ST.test(x)).map((x) => String(x).replace(/\s*\([^)]*\)\s*$/, "").trim()).filter((n) => n.indexOf(" ") > 0))]; }
const nameRx = (n) => new RegExp("(^|[^\\w])" + esc(n) + "(?![\\w])");

// one sentence: the reason to leave it out, or ""
function judge(s, T, kind) {
  if (kind === "preview" && T.minor && T.minor.length) { const n = T.minor.find((x) => x.rx.test(s)); if (n && !T.hurt.some((x) => nameRx(x).test(s))) return "injury: " + n.name + " has barely played"; }
  if (kind === "preview" && T.hurt && /\b(?:no|zero) (?:\w+ )?injur(?:y|ies)\b|\binjury-free\b|\b(?:fully|completely) healthy\b|\bfull strength\b/i.test(s)) return "injury: a team with no injuries isn't a story";
  if (kind === "preview" && T.outP) { const n = T.outP.find((x) => nameRx(x).test(s)); if (n && !MISSING.test(s)) return "player: " + n + " is out"; }
  const named = T.filter((t) => t.rx.test(s)), one = named.length === 1 ? named[0] : null;
  // 0. a player put on the other team ("the Heat's depth beyond Giannis")
  if (T.players && Object.keys(T.players).length) { const w = wrongTeamLine(s, T.filter((t) => t.abbr).map((t) => ({ key: t.abbr, names: t.names })), T.players); if (w) return "player: " + w; }
  const ent = enteredWrong(s, T.filter((t) => t.pre)); if (ent) return ent;
  // 1. a dated result: the score must be on that date (any team's list), and a team's game on that date must have that score
  const MS = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec", dm = [...s.matchAll(new RegExp("\\b(" + MS + ")\\.? (\\d{1,2})\\b", "g"))], sm = [...s.matchAll(/\b(\d{1,3})-(\d{1,3})\b/g)];
  // each score with its date: "98-93 on Nov 12", "Nov 10: … 123-101", or the sentence's only date
  for (const m of sm) {
    const end = m.index + m[0].length, after = dm.find((d) => d.index >= end && d.index - end <= 30 && !/[.;]/.test(s.slice(end, d.index)) && !sm.some((o) => o.index > end && o.index < d.index)),
      before = [...dm].reverse().find((d) => d.index < m.index && m.index - d.index <= 60 && !/[.;]/.test(s.slice(d.index, m.index)) && !sm.some((o) => o.index > d.index && o.index < m.index));
    const d = after || before || (dm.length === 1 && sm.length === 1 ? dm[0] : null); if (!d) continue;
    const mon = MON[d[1].toLowerCase()], day = +d[2], x = +m[1], y = +m[2], on = [], off = [];
    T.forEach((t) => t.results.forEach((r) => { if (r.a === x && r.b === y || r.a === y && r.b === x) (r.mon === mon && r.day === day ? on : off).push(r); }));
    // 3.309.2: soccer's past meetings ("May 17, 2026: Manchester United 3-2 Nottingham Forest"): that score on that day is right
    if ((T.meets || []).some((r) => r.mon === mon && r.day === day && (r.a === x && r.b === y || r.a === y && r.b === x))) continue;
    if (!on.length && off.length) return "date: " + m[0] + " was on " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][off[0].mon] + " " + off[0].day;
  }
  // 2. a record next to a team's name: "Boston is 11-3", "Boston (11-3)", "the 4-5 Ravens"
  for (const t of T) {
    if (!t.rec) continue;
    const N = "(?:" + t.names.map(esc).join("|") + ")";
    const rx = [new RegExp("(?:^|[^\\w])" + N + "(?:'s?)? (?:is|are|sits at|stands at|now|improved to|improves to|moved to|moves to|fell to|falls to|dropped to|drops to|went to|goes to|at) (\\d{1,2}-\\d{1,2}(?:-\\d{1,2})?)(?![\\d-])"),
      new RegExp("(?:^|[^\\w])" + N + " \\((\\d{1,2}-\\d{1,2}(?:-\\d{1,2})?)(?:,[^)]*)?\\)"), new RegExp("\\b[Tt]he (\\d{1,2}-\\d{1,2}(?:-\\d{1,2})?) " + N + "(?![\\w])")];
    if (/\b(would|could|can|might|if|unless|with a (win|loss)|a (win|loss) (would|puts|makes))\b/i.test(s)) break;   // "a loss would leave Baltimore at 4-6"
    for (const r of rx) { const m = r.exec(s); if (!m) continue; const said = recOf(m[1]); if (!said) continue;
      const ok = [t.rec.raw].concat(kind === "recap" ? [[t.rec.w - 1, t.rec.l].join("-"), [t.rec.w, t.rec.l - 1].join("-")] : []);
      if (said.parts.length === t.rec.parts.length ? said.raw !== t.rec.raw && ok.indexOf(said.raw) < 0 : !(said.w === t.rec.w && said.l === t.rec.l) && !(kind === "recap" && (said.w === t.rec.w - 1 && said.l === t.rec.l || said.w === t.rec.w && said.l === t.rec.l - 1))) return "record: " + t.full + " is " + t.rec.raw + ", not " + m[1]; }
  }
  // the team a streak is about: the one named just before it ("The Celtics have won five in a row, ... the Magic ...")
  const subj = (re) => { const m = re.exec(s); if (!m) return null; const pre = s.slice(0, m.index); let best = null, at = -1;
    T.forEach((t) => t.names.forEach((n) => { const i = pre.lastIndexOf(n); if (i > at && /^[^\w]?/.test(pre.slice(i + n.length))) { at = i; best = t; } })); return best && pre.length - at < 60 ? best : null; };
  const STR = /\b(won|lost|winning|losing)\s+(?:their |its |his |her )?(?:last )?(\w+)\s+(?:straight|in a row|consecutive|games? in a row)\b|\b(\w+)-game (win(?:ning)?|los(?:ing|s)) (?:streak|skid|run)\b/i;
  const sub = subj(STR) || one;
  if (sub && sub !== one) return streakCheck(s, sub, kind);
  // 3. a win or loss against a team that isn't on this season's schedule ("Both lost to UConn"), when the results cover the whole season
  const scope = named.length ? named : /\bboth\b/i.test(s) ? T.slice(0, 2) : [];
  if (scope.length && scope.every((t) => t.seasonAll && t.results.some((r) => r.opp)) && kind !== "recap") {
    const LM = /\b(?:loss|losses|lost|fell|falling|defeat|defeated|beat|beating|win over|wins over|victory over|won (?:at|against|over)|routed|upset)\s+(?:\d{1,3}-\d{1,3} )?(?:to |at |against |over |by |in )?(?:the |a |an )?(?:No\. \d+ )?([A-Z][A-Za-z.&'-]+(?: [A-Z][A-Za-z.&'-]+){0,2})/g;
    for (const lm of s.matchAll(LM)) { const ws = lm[1].replace(/[.,;:!?'-]+$/, "").split(" ").filter((w) => !/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.?,?$/.test(w)).map((w) => w.replace(/[.,;:!?'-]+$/, ""));
      if (!ws.length) continue; const cand = ws.slice(0, 2).join(" ");   // two words, so "Illinois State" isn't taken for "Northern Illinois"
      const known = cand.length < 3 || scope.some((t) => t.results.some((r) => (r.opp && r.opp.indexOf(cand) >= 0) || r.oppAbbr === cand.toUpperCase())) || T.some((t) => t.names.some((n) => n.indexOf(cand) >= 0)) || /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Game|No|The|Division|Big|SEC|ACC|NCAA|NBA|NFL|NHL|Both|Each|They|It)$/.test(ws[0]);
      if (!known) return "opponent: " + scope.map((t) => t.full).join(" and ") + " haven't played " + cand + " this season"; }
  }
  if (!one) return "";
  const sc = streakCheck(s, one, kind); if (sc) return sc;
  return "";
}

// 4. streaks and unbeaten/winless, against the record and the dated results (previews and breakdowns: a recap's game moves them)
function streakCheck(s, one, kind) {
  if (one.rec) {
    const st = /\b(won|lost|winning|losing)\s+(?:their |its |his |her )?(?:last )?(\w+)\s+(?:straight|in a row|consecutive|games? in a row)\b/i.exec(s) || /\b(\w+)-game (win(?:ning)?|los(?:ing|s)) (?:streak|skid|run)\b/i.exec(s);
    if (st) { const isWin = /^win|^won/i.test(st[1]) || /^win/i.test(st[2] || ""), n = num(/\d|^[a-z]+$/i.test(st[1]) && !/won|lost|winning|losing/i.test(st[1]) ? st[1] : st[2]);
      if (n >= 2 && !/\b(ended|snapped|broke|stopped|halted|over)\b/i.test(s)) {
        if (n > (isWin ? one.rec.w : one.rec.l)) return "streak: " + one.full + " has only " + (isWin ? one.rec.w : one.rec.l) + (isWin ? " wins" : " losses");
        const rs = one.results; if (kind !== "recap" && rs.length && /\b(won|lost|winning|losing)\b/i.test(st[0])) { let k = 0; while (k < rs.length && rs[k].res === rs[0].res) k++;
          const cur = rs[0].res === "W" ? "W" : rs[0].res === "L" ? "L" : "";
          if (cur && (cur === "W") === isWin && (k < rs.length ? n !== k : n < k)) return "streak: " + one.full + "'s run is " + k + (k === rs.length ? "+" : "");
          if (cur && (cur === "W") !== isWin && k >= 1 && !/\b(had|before|earlier|previous)\b/i.test(s)) return "streak: " + one.full + "'s last game was a " + (cur === "W" ? "win" : "loss"); } }
    }
    // 3.309.1: "unbeaten in their last five" is a run too, checked against the dated results, not the season
    const ub = /\b(?:unbeaten|undefeated|not lost|without (?:a )?(?:loss|defeat))\s+(?:in|for|over)\s+(?:their |its |the )?(?:last |past )?(\w+)\b/i.exec(s);
    if (kind !== "recap" && ub && num(ub[1]) >= 2) { const n = num(ub[1]), rs = one.results;
      if (rs.length >= n && rs.slice(0, n).some((r) => r.res === "L")) return "streak: " + one.full + " lost one of its last " + n; }
    else if (kind !== "recap" && /\b(unbeaten|undefeated|perfect start|yet to lose)\b/i.test(s) && one.rec.l > 0 && !/\b(no longer|first loss|lost|ended|snapped)\b/i.test(s)) return "record: " + one.full + " has lost (" + one.rec.raw + ")";
    // 3.187.0: "winless in five" / "winless in their last five" is a run, not the season: check it against the dated results
    const wl = /\bwin(?:less|-less)\s+in\s+(?:their |its |the )?(?:last |past )?(\w+)\b/i.exec(s);
    if (kind !== "recap" && wl && num(wl[1]) >= 2) { const n = num(wl[1]), rs = one.results;
      if (rs.length >= n && rs.slice(0, n).some((r) => r.res === "W")) return "streak: " + one.full + " won one of its last " + n; }
    else if (kind !== "recap" && /\b(winless|yet to win|still looking for (a|its|their) first win)\b/i.test(s) && one.rec.w > 0 && !/\b(no longer|first win|ended)\b/i.test(s)) return "record: " + one.full + " has won (" + one.rec.raw + ")";
  }
  return "";
}

// a sentence ending in "No.", an initial ("C.J. Stroud") or a decimal is split back together
function splitUp(str) { const parts = []; sentences(str).forEach((x) => { if (parts.length && (/\b(No|vs|St|Jr|Mt|Ft)\.\s*$/.test(parts[parts.length - 1]) || /(^|[^\w])[A-Z]\.\s*$/.test(parts[parts.length - 1]) || /\d\.$/.test(parts[parts.length - 1]) && /^\d/.test(x))) parts[parts.length - 1] += x; else parts.push(x); }); return parts; }
const sentences = (t) => String(t).match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)(?:\s+|$)|[^.!?]*[.!?]+(?=\S)/g) || [String(t)];

// 3.113.15: a team page's facts (130-teams.js: name, record, recent results oldest first) in the shape factCheck reads,
// so Claude's take on a team gets the same record and dated-result check as a preview
export function teamFacts(factsJson, key) {
  const f = parse(factsJson), abbr = String(key || "").split("-").slice(1).join("-").toUpperCase() || "TEAM";
  const day = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }); };
  const res = (Array.isArray(f.recent) ? f.recent : []).slice().reverse().filter((r) => r && r.score && day(r.date))
    .map((r) => day(r.date) + ": " + (r.result || "") + " " + (r.home ? "vs" : "@") + " " + (r.opp || "") + " " + r.score);
  return JSON.stringify({ teams: [{ name: f.name, abbr, record: f.record }], last5: [{ team: abbr, newestFirst: res }] });
}

// race: worker/stakes.js raceFrom, for a preview or recap
// minor: injuries.js, the injured who barely play
export function factCheck(kind, ans, factsJson, gameJson, race, minor) {
  const dropped = [];
  const facts = parse(factsJson), game = parse(gameJson), T = teamsOf(facts, game);
  T.meets = (facts.meetings || []).map((m) => /^([A-Z][a-z]{2})\w* (\d{1,2}), \d{4}: .*? (\d+)-(\d+) /.exec(String(m))).filter(Boolean).map((m) => ({ mon: MON[m[1].toLowerCase()], day: +m[2], a: +m[3], b: +m[4] }));
  T.players = playersOf(facts, T); T.outP = outOf(facts);
  if (game.away) {
    T.hurt = (facts.injuries || []).flatMap((t) => (t && t.out) || []).map((x) => String(x).replace(/\s*\([^)]*\)\s*$/, "").trim()).filter(Boolean);
    // by full name, or by last name once the write-up has used his full name and no other player has that last name
    const all = JSON.stringify(ans || "");
    T.minor = (minor || []).map((name) => { const last = name.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, "").split(" ").slice(1).join(" "), first = name.split(" ")[0];
      const alone = last && nameRx(name).test(all) && ![...all.matchAll(new RegExp("([A-Z][\\w.'-]+) " + esc(last) + "(?![\\w])", "g"))].some((m) => m[1] !== first) && !Object.keys(T.players).some((p) => p !== name && p !== last && p.endsWith(" " + last));
      return { name, rx: alone ? new RegExp("(^|[^\\w])" + esc(last) + "(?![\\w])") : nameRx(name) }; });
  }
  (race || []).forEach((r) => { const t = r.out && T.find((x) => x.full === String(game[r.side])); if (t) t.out = true; });
  // the record each team brought into this game ("entered at"): only when the write-up is about one game
  const pair = [game.away, game.home].map((n) => T.find((t) => n && t.full === String(n)));
  if (pair[0] && pair[1]) { const sc = pair.map((t) => (Array.isArray(facts.teams) ? facts.teams : []).find((x) => x && x.name === t.full) || {});
    pair.forEach((t, i) => { t.pre = kind === "recap" ? preRecs(t.rec && t.rec.raw, sc[i].score, sc[1 - i].score, game.league || "", game.post) : t.rec ? [t.rec.raw] : []; }); }
  if (!T.length || !ans || typeof ans !== "object") return { ans, dropped };
  const clean = (str, where) => {
    const keep = splitUp(str).filter((x, i, all) => { const why = judge(x.trim(), T, kind) || (game.away ? stakesWrong(x.trim(), all[i + 1], T) : ""); if (why) dropped.push({ where, said: x.trim().slice(0, 300), why }); return !why; });
    return keep.join("").trim();
  };
  const walk = (v, key, where) => {
    if (typeof v === "string") return TEXT_KEYS.test(key) ? clean(v, where) : v;
    if (Array.isArray(v)) {
      const out = v.map((x, i) => walk(x, key, where + "[" + i + "]"));
      if (TEXT_KEYS.test(key)) return out.filter((x) => typeof x !== "string" || x);
      // a timeline entry or a hit whose only sentence was wrong goes too
      if (ITEM_KEYS.test(key)) return out.filter((x, i) => !(x && typeof x === "object" && "text" in x && !x.text && v[i].text));
      return out;
    }
    if (v && typeof v === "object") {
      const o = {};
      for (const [k, x] of Object.entries(v)) {
        // a timeline's date belongs to its line: check them together
        if (k === "text" && typeof x === "string" && typeof v.when === "string") { const why = judge(v.when + ": " + x, T, kind); if (why) { dropped.push({ where: where + ".text", said: (v.when + ": " + x).slice(0, 300), why }); o[k] = ""; continue; } }
        o[k] = k === "text" && typeof x === "string" ? clean(x, where + "." + k) : walk(x, k, where + "." + k);
      }
      return o;
    }
    return v;
  };
  let out = walk(ans, "", "");
  if (kind === "preview" && Array.isArray(out.watch)) out.watch = out.watch.filter((x) => { const bad = x && T.outP.indexOf(String(x.name || "").trim()) >= 0; if (bad) dropped.push({ where: "watch", said: String(x.name), why: "player: out" }); return !bad; });
  // never save an empty summary or recap: if every sentence went, keep what was written (rare) and say so
  ["summary", "text"].forEach((k) => { if (typeof ans[k] === "string" && ans[k] && !out[k]) { out[k] = ans[k]; dropped.push({ where: k, said: "", why: "kept: every sentence was flagged" }); } });
  return { ans: out, dropped };
}
