// Explain this call (3.240.0, reworked 3.299.4): what Claude is told about one Live feed play, and the check every
// explanation passes before it is saved or shown. Notes: docs/pages/claude.md.
// 3.299.4 (DJ, Dec 25: an explanation said "Wait—the enforcement must be exact", started over and was cut off mid-sentence):
// ESPN's own spot, down, penalty and full names go to Claude, so there is nothing left to work out; the answer comes in
// three required parts; and explainCheck turns away thinking out loud, unfinished sentences, missing names and wrong yard lines.

export const XC_V = 3;  // the explanation's version: older saved ones are hidden and can be asked for again (151-explain-call.js has the same)
export const XC_SCHEMA = { type: "object", additionalProperties: false, required: ["call", "rule", "now"], properties: { call: { type: "string" }, rule: { type: "string" }, now: { type: "string" } } };

export const xcV = (path) => (/^soccer\//.test(path || "") ? 5 : XC_V);  // soccer moved on when VAR decisions were reworked (3.309.3, 3.309.4)

const clean = (s) => String(s || "").replace(/([a-z)])\.(?=[A-Z])/g, "$1. ").replace(/\s+/g, " ").trim();  // ESPN runs sentences together: "following a fast break.Goal awarded"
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

// 3.309.3 (DJ, Dec 27: "more about the exact VAR decision in this case? Less about what VAR is"): what was decided, which way it went
// and why, read from ESPN's own lines around it. "Goal awarded following VAR Review" and "Referee decision cancelled" mean the first call was
// changed; "confirmed" means it stood. The reason is the offside, handball, foul or card ESPN logs beside it; with none there, there is no reason to give.
function varFacts(list, i) {
  const typ = (y) => clean((((y.x.play || y.x).type) || {}).text), at = (y) => +(((y.x.time || (y.x.play || y.x).clock) || {}).value) || 0;
  const y = list[i], t = y.t, ty = typ(y), dec = (/^VAR Decision: (.+?)\.?$/i.exec(t) || [])[1] || "", over = /cancelled/i.test(ty), stood = /confirmed/i.test(ty);
  if (!dec && !/^VAR\b/i.test(ty) && !/\bVAR\b/.test(t)) return null;
  const near = (k, sec) => list[k] && Math.abs(at(list[k]) - at(y)) <= sec, back = (re, sec) => { for (let k = i; k >= 0 && k > i - 8; k--) if (near(k, sec) && re.test(list[k].t)) return list[k].t; return ""; }, ahead = (re, sec) => { for (let k = i + 1; k < list.length && k < i + 7; k++) if (near(k, sec) && re.test(list[k].t)) return list[k].t; return ""; };
  const f = [], out = (what, why, extra) => ({ facts: ["What was decided: " + what, "Why: " + (why || "the play-by-play gives no reason")].concat(extra || []), why: !!why });
  if (/^No Goal/i.test(dec) || /^GOAL OVERTURNED BY VAR/i.test(t)) {
    const g = back(/^GOAL OVERTURNED BY VAR/i, 240), m = /VAR: (.+?) \((.+?)\) scores/i.exec(g), team = m && m[2];
    const mine = (re) => { const s2 = back(re, 150) || ahead(re, 60); return s2 && (!team || s2.includes(team)) ? s2 : ""; };
    const sc = (/^No Goal (.+)$/i.exec(dec) || /^VAR Decision: No Goal (.+?)\.?$/i.exec(ahead(/^VAR Decision: No Goal/i, 240)) || [])[1];
    const why = mine(/caught offside/i) || mine(/^Hand ?ball by/i) || mine(/^Foul by/i);
    return out((m ? m[1] + " (" + team + ") put the ball in the net" : "The ball was put in the net") + (stood ? ", the referee ruled it out, and the video review agreed. No goal." : ", and the goal was taken away after a video review. No goal."), why, sc ? ["The score, before and after (the ruled-out goal was never in it): " + sc] : []);
  }
  if (/^Goal\b/i.test(dec) || /Goal (awarded|confirmed) following VAR/i.test(t)) {
    const g = back(/^(Own )?Goal\b.*VAR Review/i, 300) || back(/^(Own )?Goal\b/i, 300), given = /Goal awarded following VAR/i.test(g) || (over && !/Goal confirmed following VAR/i.test(g));
    return out(given ? "The goal was NOT given at first. The video review changed that, and the goal counts." : "The goal was given, the video review checked it, and it stands.", "", g ? ["The goal: " + g] : []);
  }
  if (/^No Penalty/i.test(dec)) return out(over ? "A penalty kick had been given to " + dec.slice(11) + ", and the video review took it away. No penalty." : "The video review looked at a possible penalty kick for " + dec.slice(11) + ", and the first call stood. No penalty.", "");
  if (/^Penalty/i.test(dec)) {
    const c = back(/^Penalty conceded/i, 240) || ahead(/^Penalty conceded/i, 60), d = back(/draws a foul in the penalty area/i, 240);
    return out(stood ? "A penalty kick had been given to " + dec.slice(8) + ", and the video review agreed." : "No penalty kick was given at first. The video review changed that and gave one to " + dec.slice(8) + ".", [c, d].filter(Boolean).join(" "), [ahead(/penalty (saved|missed)|converts the penalty/i, 600)].filter(Boolean).map((k) => "The penalty kick that followed: " + k));
  }
  if (/^Card upgraded/i.test(dec)) {
    const n = dec.slice(14).replace(/ \(.*/, ""), red = [ahead(/red card|second yellow/i, 300), back(/red card/i, 60)].find((k) => k && k.includes(n)) || "";
    const foul = back(/^(Foul|Hand ?ball) by/i, 240);
    return out("The video review raised the punishment for " + dec.slice(14) + (red ? " to a red card." : "."), [red, foul.includes(n) ? foul : ""].filter(Boolean).join(" "));
  }
  if (/^No Red Card/i.test(dec)) {
    const n = dec.slice(12).replace(/ \(.*/, ""), yc = [back(/yellow card/i, 240), ahead(/yellow card/i, 300)].find((k) => k && k.includes(n)) || "";
    return out("After a video review, no red card for " + dec.slice(12) + ". The player stays on the field.", "", yc ? ["The yellow card for the same player: " + yc] : []);
  }
  return out(/cancelled/i.test(dec + ty) ? "A referee's decision was changed after a video review, and the play-by-play doesn't say which." : "A video review took place.", "");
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
  const v = !football && list[i].x.time && varFacts(list, i) || !football && /\bVAR\b/.test(text + ((pl.type || {}).text || "")) && varFacts(list, i) || null;
  if (v) facts.push(...v.facts);
  const twin = fl && (text.match(new RegExp("\\b" + fl[1] + "\\b", "g")) || []).length > 1, full = twin && Object.entries(names).find(([k]) => new RegExp("PENALTY on [A-Z]{2,5}-" + k.replace(".", "\\.")).test(text));
  const who = fl ? (full ? full[1].replace(/ \(.*$/, "") : fl[1]) : hk && text.includes(hk) ? hk.split(" ").slice(1).join(" ") : "";
  return { text, teams, facts, names, var: v, who, football, after, when: [per ? "period " + per : "", ck].filter(Boolean).join(", "), before: list.slice(Math.max(0, i - 3), i).map((y) => y.t) };
}

// what ESPN says about the play: the same facts go to the writer and to the second read
const factText = (fp) => `The play, as ESPN wrote it: ${fp.text}
${fp.when ? "When: " + fp.when + "\n" : ""}${fp.facts.map((f) => f + "\n").join("")}${fp.before.length ? "The plays just before it, for context only:\n- " + fp.before.join("\n- ") + "\n" : ""}`;

// a soccer video review: the decision itself, never a lesson on what video review is
const VAR_HOW = `This is a video review in soccer. The reader knows that referees check replays. They want to know exactly what was decided here, so never explain what VAR or a video review is or does.
Answer in three parts. They are shown together as one short paragraph, so each follows on from the one before without repeating it:
- call: one sentence. The decision, by name, and which way it went: what the call was before the review and what it is now, as "What was decided" says.
- rule: one sentence. The reason in this case, from "Why", with only the few words needed to follow it, such as "Wissa was offside: he was ahead of the last defender when the pass was played to him". An offside player who isn't the scorer still rules the goal out; name him. When "Why" gives no reason, don't guess at offside, handball or a foul: for a goal, say how it was scored, and add "but no reason was listed for the first call" if the first call was changed; for anything else, say only that no reason was listed for the decision, and don't tie it to other plays.
- now: one sentence. What it means for this game: a goal more or none, a penalty kick and what came of it, a team down to ten players for the rest of the game. Give a score only as the facts have it, never one worked out: a ruled-out goal leaves the score exactly as it was. Leave out kickoffs and other routine restarts.
Don't say which card or call came before unless the facts do ("was raised to a red card" is enough), and leave out which side of the goal or goalkeeper a shot went to.`;

export function explainPrompt(fp, league) {
  return `Someone watching a live game (${league}; ${fp.teams.map((t) => (t.home ? "home: " : "away: ") + t.name).join(", ")}) tapped "Explain this call" on a play in a sports app. They may never have watched this sport before. Explain the call so anyone can follow it.

${factText(fp)}
${fp.var ? VAR_HOW : `Answer in three parts. They are shown together as one short paragraph, so each follows on from the one before without repeating it:
- call: one sentence. Who did what, by name: the player called for it, his or her team, and the other player involved when the play names one.
- rule: one sentence. What that rule means, the way you would tell a friend on the couch.
- now: one or two sentences. What it changes: does the play count, who has the ball and where, how many tries they get, who plays short and for how long.`}

How to write it:
- Everyday words and short sentences, 65 words at most in all. When a sports term is needed, say what it means in the same breath: "a first down, meaning a new set of four tries to gain 10 yards". Skip rulebook words such as enforced, spot of the foul, infraction, assessed and replayed down.
- Use full names when given; when a player has only an initial, write it as "K. Raymond" and never fill in the first name. Never add a position, and never use a jersey number for a player who has a name (a player ESPN gives only a number is "No. 30"). Call teams by their city or nickname, never an abbreviation.
- Be specific to this play. Use only the facts above and the sport's general rules. The facts give the result, so use those spots and downs as they are and don't work out your own. When the facts don't show who has the ball or where, leave that out. ${fp.var ? "" : "Never mention the score."}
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
${fp.var ? `- it explains what VAR or video review is, instead of this decision;
- it gets wrong which way the decision went, compared with "What was decided", or gives a reason that "Why" doesn't;
` : ""}- a sentence makes no sense, contradicts another, or would confuse someone new to the sport.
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
  if (/(^|[.!?] )Wait\b|\bwait ?[—–,:!]|\b(hold on|hmm+|scratch that|let me|let's|correction|on second thought|to be (exact|precise|clear)|must be (exact|precise)|re-?check|re-?read|double-check|rephrase|rather,|actually,|sorry|the (play )?(text|description|facts)|(doesn't|does not|didn't) (say|specify|mention)|not (specified|stated|given)|ESPN|word (count|limit))\b/i.test(fp.var ? t.replace(/\bnot given\b/gi, "") : t)) return "it had thinking out loud or talked about the facts it was given";
  if (fp.var) {
    if (/\b(VAR|video (assistant )?(review|referees?|officials?))\b[^.]{0,20}\b(is|are|means|stands for|refers to) (a|an|the|when|where|officials?|referees?)\b/i.test(t)) return "it explained what video review is instead of this decision";
    if (!fp.var.why && /\b(offside|hand ?ball)\b/i.test(t)) return "it gave a reason the play-by-play doesn't";
  }
  if (fp.var) {  // 3.309.4: a ruled-out goal was "goes back to 3" when the score never moved
    const known = (fp.text + " " + fp.facts.join(" ")).replace(/ (\d+), [^.\d]+ (\d+)(?=\.)/g, " $1-$2"), sc = new Set([...known.matchAll(/\b(\d+)-(\d+)\b/g)].flatMap((m) => [m[1] + "-" + m[2], m[2] + "-" + m[1]]));
    for (const m of t.matchAll(/\b(\d+)[-–](\d+)\b/g)) if (!sc.has(m[1] + "-" + m[2])) return "the score " + m[0] + " isn't in the facts";
    if (/\b(back|returns?|drops?|falls?) to (\d|one|two|three|four|five|six|no goals)/i.test(t)) return "it said the score went back; the score never included the ruled-out goal";
  }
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
