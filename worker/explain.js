// Explain this call (3.240.0, reworked 3.299.4): what Claude is told about one Live feed play, and the check every
// explanation passes before it is saved or shown. Notes: docs/pages/claude.md.
// 3.299.4 (DJ, Dec 25: an explanation said "Wait—the enforcement must be exact", started over and was cut off mid-sentence):
// ESPN's own spot, down, penalty and full names go to Claude, so there is nothing left to work out; the answer comes in
// three required parts; and explainCheck turns away thinking out loud, unfinished sentences, missing names and wrong yard lines.

export const XC_V = 3;  // the explanation's version: older saved ones are hidden and can be asked for again (151-explain-call.js has the same)
export const XC_SCHEMA = { type: "object", additionalProperties: false, required: ["call", "rule", "now"], properties: { call: { type: "string" }, rule: { type: "string" }, now: { type: "string" } } };

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const INIT = /\b([A-Z][a-z]?)\. ?([A-Z][\w'’\-]+)/g;  // "E.Williams"

// full names for the initials in an NFL or college play, from the box score. A name with its team ("GB-E.Williams", "PENALTY TENN
// Holding (#31 J.Wyatt)") is looked up on that team; any other on the team with the ball, then on the other one (returners,
// tacklers). No match, or two, and the name stays as ESPN wrote it.
function fullNames(sum, text, teams, ballId) {
  const by = {}, out = {};
  for (const t of ((sum.boxscore || {}).players) || []) {
    const s = by[String((t.team || {}).id)] = new Set();
    for (const c of t.statistics || []) for (const a of c.athletes || []) if ((a.athlete || {}).displayName) s.add(a.athlete.displayName);
  }
  for (const m of text.matchAll(INIT)) {
    const pre = text.slice(0, m.index), tag = (/([A-Z]{2,5})-$/.exec(pre) || /PENALTY ([A-Z]{2,6}) [^(]{3,60}\(#?\d* ?$/.exec(pre) || [])[1];
    const look = tag ? teams.filter((t) => t.abbr === tag) : [...teams].sort((a, b) => (b.id === ballId) - (a.id === ballId));
    for (const tm of look) {
      const hit = [...(by[tm.id] || [])].filter((n) => n.startsWith(m[1]) && n.replace(/ (Jr\.?|Sr\.?|I{2,3}|IV|V)$/, "").endsWith(" " + m[2]));
      if (hit.length === 1) out[m[0]] = hit[0] + " (" + tm.name + ")";
      if (hit.length) break;
    }
  }
  return out;
}

// one play in an ESPN game summary by the id the Live feed gives it (football drives, basketball and hockey plays, soccer
// commentary "c<sequence>" or key events), with the 3 plays before it for context and the facts ESPN keeps beside its words
export function explainFind(sum, pid) {
  const list = [], txt = (x) => clean((x && (x.text || (x.play || {}).text)) || "").slice(0, 400);
  const add = (id, x) => { const t = txt(x); if (t) list.push({ id: String(id), x, t }); };
  const dr = sum.drives || {};
  [...(dr.previous || []), ...(dr.current ? [dr.current] : [])].forEach((d) => (d.plays || []).forEach((pl) => { if (!list.some((y) => y.id === String(pl.id || pl.sequenceNumber))) add(pl.id || pl.sequenceNumber, pl); }));
  const football = !!list.length;
  if (!list.length) (sum.plays || []).forEach((pl) => add(pl.id || pl.sequenceNumber, pl));
  if (!list.length) (sum.commentary || []).forEach((c, i) => add("c" + (c.sequence != null ? c.sequence : i), c));
  (sum.keyEvents || []).forEach((k, i) => { if (!list.some((y) => y.id === String(k.id || "k" + i))) add(k.id || "k" + i, k); });
  const i = list.findIndex((y) => y.id === pid); if (i < 0) return null;
  const x = list[i].x, pl = x.play || x, text = list[i].t, st = pl.start || {}, en = pl.end || {};
  const comp = (((sum.header || {}).competitions || [])[0]) || {};
  const teams = (comp.competitors || []).map((c) => ({ id: String((c.team || {}).id || c.id || ""), abbr: String((c.team || {}).abbreviation || ""), name: String((c.team || {}).displayName || ""), home: c.homeAway === "home" }));
  const nameOf = (id) => (teams.find((t) => t.id === String(id || "")) || {}).name || "";
  const per = ((pl.period || {}).number) || ((pl.period || {}).displayValue) || "", ck = ((pl.clock || x.time || {}).displayValue) || "";
  const facts = [], pen = pl.penalty || {}, names = football ? fullNames(sum, text, teams, String((st.team || {}).id || "")) : {};
  if (football && teams.length) facts.push("Team abbreviations: " + teams.map((t) => t.abbr + " = " + t.name).join(", "));
  if (Object.keys(names).length) facts.push("Full names: " + Object.entries(names).map(([k, v]) => k + " = " + v).join(", "));
  if ((pen.type || {}).text) facts.push("Penalty: " + pen.type.text + (pen.yards ? ", " + pen.yards + " yards" : "") + ((pen.status || {}).text ? ", " + pen.status.text.toLowerCase() : ""));
  if (st.downDistanceText) facts.push("Before the play: " + (nameOf((st.team || {}).id) || "the offense") + " ball, " + st.downDistanceText);
  // where the ball is after the play and any penalty: only when the next play starts from the same spot (or hasn't happened yet)
  const nx = list[i + 1] && list[i + 1].x.start, after = en.downDistanceText && (!nx || !nx.downDistanceText || nx.downDistanceText === en.downDistanceText) ? en.downDistanceText : "";
  if (after) facts.push("After the play and any penalty: " + (nameOf((en.team || {}).id) || "the offense") + " ball, " + after);
  if (!football) {
    const own = nameOf((pl.team || {}).id) || clean((pl.team || {}).displayName), ty = pl.type || {};
    if (own) facts.push("ESPN lists the play under: " + own);
    if (ty.penaltyMinutes) facts.push("Penalty: " + [ty.penaltyType, ty.penaltyMinutes + " minutes"].filter(Boolean).join(", "));
    if (list[i + 1]) facts.push("The next play, only to see what followed: " + list[i + 1].t.slice(0, 160));
  }
  // the flagged player's last name has to be in the explanation: "PENALTY on GB-E.Williams", "PENALTY IOWA Holding (#31 J.Wyatt)", or hockey's first player
  const fl = /PENALTY on [A-Z]{2,5}-(?:[A-Z][a-z]?\. ?)([A-Z][\w'’\-]+)/.exec(text) || /PENALTY [A-Z]{2,6} [^(]{3,60}\(#?\d* ?(?:[A-Z][a-z]?\. ?)([A-Z][\w'’\-]+)\)/i.exec(text);
  const hk = !football && (pl.type || {}).penaltyMinutes && (((pl.participants || [])[0] || {}).athlete || {}).displayName;
  // two players with that last name in the play (Evan and Caleb Williams): the full name, when the box score has it
  const twin = fl && (text.match(new RegExp("\\b" + fl[1] + "\\b", "g")) || []).length > 1, full = twin && Object.entries(names).find(([k]) => new RegExp("PENALTY on [A-Z]{2,5}-" + k.replace(".", "\\.")).test(text));
  const who = fl ? (full ? full[1].replace(/ \(.*$/, "") : fl[1]) : hk && text.includes(hk) ? hk.split(" ").slice(1).join(" ") : "";
  return { text, teams, facts, names, who, football, after, when: [per ? "period " + per : "", ck].filter(Boolean).join(", "), before: list.slice(Math.max(0, i - 3), i).map((y) => y.t) };
}

// what ESPN says about the play: the same facts go to the writer and to the second read
const factText = (fp) => `The play, as ESPN wrote it: ${fp.text}
${fp.when ? "When: " + fp.when + "\n" : ""}${fp.facts.map((f) => f + "\n").join("")}${fp.before.length ? "The plays just before it, for context only:\n- " + fp.before.join("\n- ") + "\n" : ""}`;

export function explainPrompt(fp, league) {
  return `Someone watching a live game (${league}; ${fp.teams.map((t) => (t.home ? "home: " : "away: ") + t.name).join(", ")}) tapped "Explain this call" on a play in a sports app. They may never have watched this sport before. Explain the call so anyone can follow it.

${factText(fp)}
Answer in three parts. They are shown together as one short paragraph, so each follows on from the one before without repeating it:
- call: one sentence. Who did what, by name: the player called for it, his or her team, and the other player involved when the play names one.
- rule: one sentence. What that rule means, the way you would tell a friend on the couch.
- now: one or two sentences. What it changes: does the play count, who has the ball and where, how many tries they get, who plays short and for how long.

How to write it:
- Everyday words and short sentences, 65 words at most in all. When a sports term is needed, say what it means in the same breath: "a first down, meaning a new set of four tries to gain 10 yards". Skip rulebook words such as enforced, spot of the foul, infraction, assessed and replayed down.
- Use full names when given; when a player has only an initial, write it as "K. Raymond" and never fill in the first name. Never add a position, and never use a jersey number for a player who has a name (a player ESPN gives only a number is "No. 30"). Call teams by their city or nickname, never an abbreviation.
- Be specific to this play. Use only the facts above and the sport's general rules. The facts give the result, so use those spots and downs as they are and don't work out your own. When the facts don't show who has the ball or where, leave that out. Never mention the score.
- Say only what the play says happened. An offensive foul isn't always a charge, a foul doesn't mean there was a shot or a basket, and a review doesn't say who asked for it.
- In football, "enforced at" is the spot the penalty is counted from. A run or return past that spot doesn't count, so say it was wiped out; when it says "No Play", the whole play is wiped out.
- Be exact about the rule, and leave out any detail you aren't sure of. Don't guess how the foul looked: "was called for getting in the way of" is fine, "shoved him in the back" is not, unless the play says so. "Served by" on a bench penalty names the player who sits in the box for the team.
- If this isn't a call or a rule, say plainly what happened, what it means and what it changes.
- This is the finished text that people read. No corrections or second thoughts, nothing about the facts, the play text or what is missing, no "I" or "we", no markdown.`;
}

// the second read: a fresh look at the finished explanation next to ESPN's facts, before anyone sees it
export const XC_REVIEW = { type: "object", additionalProperties: false, required: ["problem"], properties: { problem: { type: "string" } } };
export function explainReview(fp, league, ans) {
  return `A sports app is about to show this explanation of a call in a live game (${league}; ${fp.teams.map((t) => (t.home ? "home: " : "away: ") + t.name).join(", ")}) to people who may never have watched the sport.

${factText(fp)}
The explanation: ${explainText(ans)}

Check it like an editor who knows the rulebook. It has a problem when:
- it says something happened that ESPN's facts don't show, such as a basket, a shove, a challenge, a position or a first name that isn't there;
- the rule is wrong, or isn't the rule for this call;
- it gets the result wrong: who has the ball, where, which down, whether the play or the return counts, who plays short and for how long;
- a sentence makes no sense, contradicts another, or would confuse someone new to the sport.
A plain rule everyone who knows the sport would agree with is fine even though ESPN's facts don't state it, and so is leaving something out or a wording you would only have put differently.
problem: what is wrong, in one short sentence, or an empty string when it is right.`;
}

// is this explanation fit to show? Returns "" when it is, or the reason it isn't (told to Claude on the second try, and logged)
export function explainCheck(ans, fp) {
  const parts = [ans && ans.call, ans && ans.rule, ans && ans.now].map(clean);
  if (parts.some((p) => p.length < 12)) return "a part was missing";
  if (parts.some((p) => !/[.!?]["”’)]?$/.test(p))) return "a sentence was not finished";
  const t = parts.join(" "), words = t.split(" ").length;
  if (words > 90) return "it was too long (" + words + " words)";
  // thinking out loud, or talking about the instructions instead of the call
  if (/(^|[.!?] )Wait\b|\bwait ?[—–,:!]|\b(hold on|hmm+|scratch that|let me|let's|correction|on second thought|to be (exact|precise|clear)|must be (exact|precise)|re-?check|re-?read|double-check|rephrase|rather,|actually,|sorry|the (play )?(text|description|facts)|(doesn't|does not|didn't) (say|specify|mention)|not (specified|stated|given)|ESPN|word (count|limit))\b/i.test(t)) return "it had thinking out loud or talked about the facts it was given";
  if (/[{}<>*#_`]/.test(t)) return "it had markdown, a jersey number or stray symbols";
  const noInit = t.replace(/\bI\. ?(?=[A-Z])/g, "");  // a player's initial ("I. Yiadom") isn't the word "I"
  if (/(^|[^\w'’])(I|I['’](m|ve|d|ll)|me|my|we|we['’](re|ve|ll)|our|ours|us)(?![\w'’])/.test(noInit) || /(^|[.!?] )(My|We|Our)\b/.test(noInit)) return "it used I, we, my or our";
  const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").toLowerCase();
  if (fp.who && !plain(t).includes(plain(fp.who))) return "it didn't name " + fp.who + ", the player who was called for it";
  // a first name ESPN doesn't give: "K.Raymond" written as "Keisean Raymond"
  for (const m of fp.football ? fp.text.matchAll(INIT) : []) for (const f of t.matchAll(new RegExp("([A-Z][\\w'’\\-]+) " + m[2] + "\\b", "g")))
    if (f[1][0] === m[1][0] && !Object.values(fp.names).some((n) => plain(n).startsWith(plain(f[1] + " " + m[2]))) && !fp.teams.some((x) => x.name.includes(f[1]))) return "ESPN doesn't give the first name " + f[1] + " for " + m[0];
  // the same sentence twice is Claude starting over
  const ss = (t.match(/[^.!?]+[.!?]+/g) || []).map((s) => plain(s).replace(/[^a-z0-9 ]/g, "").trim()).filter((s) => s.length > 20);
  if (new Set(ss).size < ss.length) return "it repeated a sentence";
  // football: every yard line it names has to be one the play or ESPN's facts name
  if (fp.football) {
    const known = new Set((fp.text + " " + fp.facts.join(" ")).match(/\d+/g) || []);
    for (const m of t.matchAll(/\b(\d+)[- ]yard[- ]line/gi)) if (!known.has(m[1])) return "the " + m[1] + "-yard line isn't in the facts";
  }
  return "";
}
export const explainText = (ans) => [ans.call, ans.rule, ans.now].map(clean).join(" ");
