// Why a soccer team's starters from its last match aren't starting this one (3.305.0, DJ, Dec 26, 2026: "Could you add a reasoning for
// each player that is no longer in starting lineup, if there is one out there"). ESPN has no injury or suspension list for soccer,
// so Claude looks in the team news reports, on a tap. Here: who is out (from ESPN, never from the phone), what Claude is told,
// and the check each reason passes before it is saved. Notes: docs/pages/soccer-lineups.md.

export const LW_V = 3;  // the instructions' version: reasons found with older ones can be looked up again at once (142-lineup-why.js has the same)
export const LW_MIN = 30;  // minutes before the reasons can be looked up again (142-lineup-why.js LW_WAIT has the same)
const clean = (s) => String(s || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const rosters = (sum) => (sum && sum.rosters) || [];
const teamId = (t) => String((t.team || {}).id || "");
const starters = (t) => (t.roster || []).filter((p) => p.starter && (p.athlete || {}).id);

// each team's last match in ESPN's own list for this game, the same one the matchup page compares with: { team id: event }
export function lastMatches(sum) {
  const out = {};
  for (const t of (sum && sum.lastFiveGames) || []) {
    const e = [...(t.events || [])].filter((x) => x && x.id && x.gameDate).sort((a, b) => Date.parse(b.gameDate) - Date.parse(a.gameDate))[0];
    if (e && /^\d{3,14}$/.test(String(e.id))) out[teamId(t)] = { id: String(e.id), date: e.gameDate, opp: clean((e.opponent || {}).displayName), comp: clean(e.competitionName || e.leagueName) };
  }
  return out;
}

// who started the last match and doesn't start this one, with whether he is on the bench. prev: { team id: that match's summary }
export function lineupOuts(sum, last, prev) {
  const out = [];
  for (const t of rosters(sum)) {
    const id = teamId(t), now = starters(t), was = rosters(prev[id]).find((x) => teamId(x) === id), before = was ? starters(was) : [];
    if (now.length < 11 || before.length < 11) continue;
    const on = new Set(now.map((p) => String(p.athlete.id))), squad = new Set((t.roster || []).map((p) => String((p.athlete || {}).id)));
    const players = before.filter((p) => !on.has(String(p.athlete.id))).map((p) => ({ id: String(p.athlete.id), name: clean(p.athlete.displayName), bench: squad.has(String(p.athlete.id)) }));
    if (players.length) out.push({ team: clean((t.team || {}).displayName), last: last[id], players });
  }
  return out;
}

export function lineupPrompt(outs, match, kickoff, today) {
  const et = (d) => new Date(d).toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return `A sports app shows which soccer players started their team's last match but don't start this one. Find out why, for each player below. Today is ${today} (US Eastern).

The match: ${match}, ${et(kickoff)}. The lineups are out.
${outs.map((t) => `\n${t.team} (last match: ${et(t.last.date)} against ${t.last.opp}${t.last.comp ? ", " + t.last.comp : ""}):\n${t.players.map((p) => `- id ${p.id}: ${p.name}, ${p.bench ? "on the bench" : "not in the squad"}`).join("\n")}`).join("\n")}

Search the web for each team's confirmed lineup and team news for this match: the club's own site, the manager's comments, and reporters who cover the team. Start with one search per team. Then, for every player still without a reason, search his name with the match and words such as "why is he out", "injury" or "benched" (one search can cover two or three teammates) before giving up on him: reporters often explain it in a separate story minutes after the lineups come out.

Answer with one entry for every player listed above, in that order:
- saw: in one short sentence, what the pages you found say about him for this match, or "nothing found".
- why: "" when no report gives a reason. Otherwise the reason in 12 words or fewer, as plain words for a fan, without the player's name or the words "not in the squad" or "on the bench", which are already shown. Such as "Suspended after five yellow cards", "Hamstring injury, out until mid-January", "Ill this week", "Rested after three games in a week".
- sure: true when the club, the manager or the league said it; false when it comes from a reporter or is described as understood, believed or expected.
- source: the name of the site it came from, such as "BBC Sport".
- url: the page it came from, exactly as it was in the search results.

Rules:
- The reason has to be about this match and this player. An older injury or ban counts only when a report says it still keeps him out of this match.
- Never work a reason out yourself. "Rested", "dropped" and "tactical" count only when a report says so. A report that only says he is missing or benched gives no reason.
- A pre-match report that he is suspended, injured, ill or a doubt is a reason when he is then missing or benched. So is a "minor issue" or "small injury" that reporters mention without details: say it that way.
Answer with only <json>{"reasons": [{"id": "...", "saw": "...", "why": "...", "sure": true, "source": "...", "url": "https://..."}]}</json>`;
}

// keeps only real reasons: a player who was asked about, a finished short line, and a page Claude's searches actually returned
export function lineupCheck(ans, outs, urls) {
  const asked = new Set(outs.flatMap((t) => t.players.map((p) => p.id))), why = {};
  const page = (u) => { try { const x = new URL(String(u)); return x.protocol === "https:" || x.protocol === "http:" ? x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/$/, "") : ""; } catch (e) { return ""; } };
  const seen = new Set((urls || []).map(page).filter(Boolean));
  for (const r of (ans && Array.isArray(ans.reasons) && ans.reasons) || []) {
    const id = String((r && r.id) || ""), t = clean(r && r.why).replace(/\.$/, ""), src = clean(r && r.source).slice(0, 40);
    if (!asked.has(id) || why[id] || t.length < 3 || t.length > 110 || !src || !seen.has(page(r.url))) continue;
    if (/\b(unknown|unclear|not (known|given|reported|stated|specified|confirmed)|no reason|unspecified)\b/i.test(t) || /[{}<>*#_`]/.test(t)) continue;
    why[id] = { t: t[0].toUpperCase() + t.slice(1), src, sure: r.sure === true };
  }
  return why;
}
