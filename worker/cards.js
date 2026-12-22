// Checks on what Claude writes for Discover, run before a write-up is saved (3.203.3, DJ Dec 1, 2026: "Review the process for
// creating these cards and ensure they will be accurate and read correctly"). A card that fails is fixed where that is safe
// (a team tag dropped, a sentence removed) and left out otherwise, so a bad card is never shown. The phone runs the same
// checks again when it draws (204-discover.js, dvOkNum / dvClean), which also covers write-ups saved before this version.
const END = /[.!?]["'”’)]?$/, START = /^["'“‘(]?[A-Z0-9$]/;
// a clock time with a time zone, or a tip-off time: each card shows the start in the reader's own time zone, so "9 ET" would be wrong for most
const CLOCK = /\b\d{1,2}(:\d{2})?\s*(a\.?m\.?|p\.?m\.?)?\s*(ET|EST|EDT|CT|CST|CDT|PT|PST|PDT|Eastern|Central|Pacific)\b|\b\d{1,2}(:\d{2})?\s*(a\.m\.|p\.m\.|AM|PM|am|pm)(?![a-z])|\b\d{1,2} o'clock\b|\b(tip|tips|tipoff|kickoff|kicks off|first pitch|puck drop|on [A-Z][A-Za-z0-9+ ]{1,14})\b[^.]{0,20}\bat \d{1,2}(:\d{2})?(?![\d-])/;
// the rest of a sentence someone else started ("Come with seven rebounds..."), which is how number cards used to be written
const HALF = /^(is|are|was|were|come|comes|came|go|goes|went|make|makes|made|mark|marks|tie|ties|lead|leads|rank|ranks|stand|stands|sit|sits|has|have|had|separate|separates|belong|belongs)\b/i;
// split into sentences without breaking "No. 5 Texas", "St. John's", "7.5" or an initial
const ABBR = /(^|[\s(.])(No|St|vs|Jr|Sr|Dr|Mr|Mrs|Ms|Mt|Ft|Co|Inc|Jan|Feb|Mar|Apr|Aug|Sept|Sep|Oct|Nov|Dec|[A-Z])\.$/;
export function sentences(t) {
  const out = [], re = /[.!?]["'”’)]?\s+(?=["'“‘(]?[A-Z0-9$])/g; let from = 0, m; t = String(t || "").trim();
  while ((m = re.exec(t))) { const end = m.index + m[0].length, piece = t.slice(from, end).trim(); if (ABBR.test(piece)) continue; out.push(piece); from = end; }
  if (from < t.length) out.push(t.slice(from).trim()); return out;
}
// a game's live status ("Iowa and Tennessee are in the second quarter"): the write-up is read hours later, after the game
// ends, so a sentence saying a game is going on, where it stands or who leads it is left out (DJ, Dec 19, 2026)
const LIVE = /\b(is|are)\s+(still\s+)?(live|under ?way|in progress|going on)\b|\b(is|are)\s+(tied\s+)?(in|into|at)\s+(the\s+)?(halftime|half|(first|second|third|fourth|1st|2nd|3rd|4th|final|opening)\s+(quarter|half|period|inning))\b|\b(lead|leads|trail|trails)\b[^.]{0,60}\b(in|into|at)\s+(the\s+)?(halftime|(first|second|third|fourth|1st|2nd|3rd|4th|final)\s+(quarter|half|period|inning))\b/i;
// Claude writing about Slate itself ("The app shows live status, so tap through to see how each one stands"): left out (Dec 21
// review). Real news about an app stays: when the words or the headline name one ("NBA app", "a new streaming app"), nothing here
// applies. The same rules as DV_APP / DV_APPN in 204-discover.js: keep the two in step.
const APP = /\btap (through|here|any|each|(on )?(a|the) (game|card))\b|(^|[,;] |\b(so|and|then|just) )(keep|check|open|leave) (the|this|your) app\b|\b(the|this) app (shows|lists|tracks|has|marks|updates)\b[^.]{0,30}\b(live|status|scores?|start times?|box scores?)\b|\bthe Slate app\b/i;
const APPN = /\b(an?|new|its|their|streaming|mobile|betting|team|league)( [\w-]+)? apps?\b|\b(?!(The|This|Your|Slate|Keep|Check|Open|Leave)\b)[A-Z][\w+&]*(['\u2019]s)? [Aa]pps?\b/;
export function selfTalk(s, about) { return APP.test(s) && !APPN.test(about || s); }
// whole sentences only; "" when nothing usable is left. With clock (the words that sit on a game card or the day's theme),
// a sentence that states a clock time is left out too; a deadline in a news story ("expires at 11:59 ET") stays.
export function cleanText(t, clock, title) {
  const about = (title || "") + " " + (t || "");
  const out = sentences(t).map((s) => s.trim()).filter((s) => s && END.test(s) && !(clock && CLOCK.test(s)) && !LIVE.test(s) && !selfTalk(s, about)).join(" ");
  return START.test(out) ? out : "";
}
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ");
// the team a card is filed under has to be named on the card itself
export function teamNamed(team, words) {
  const t = norm(team).split(" ").filter((w) => w.length >= 4 && !/^(state|city|saint|north|south|east|west|university|college|united|real|club)$/.test(w)), txt = " " + norm(words) + " ";
  return !t.length || t.some((w) => txt.indexOf(" " + w + " ") !== -1 || txt.indexOf(" " + w + "s ") !== -1);
}
// one item of the write-up: returns it fixed, or null to leave it out
export function checkItem(x, seen) {
  if (!x || !x.title || String(x.title).trim().length < 8) return null;
  const num = x.kind === "number" || x.kind === "fun" || !!x.value, key = norm(x.title).trim();
  if (seen && (seen[key] || (x.value && seen["v|" + x.value + "|" + x.lg]))) return null;
  const ok = () => { if (seen) { seen[key] = 1; if (x.value) seen["v|" + x.value + "|" + x.lg] = 1; } return x; };
  if (x.team && !teamNamed(x.team, x.title + " " + x.text)) x.team = "";
  x.title = String(x.title).replace(/\bNo\. ?\d{1,2} (?=[A-Z])/g, "");            // the rank is on the game cards; a label does not repeat it
  if (num) {
    const v = String(x.value || "").trim();
    if (!/\d/.test(v) || /^\d+(st|nd|rd|th)$/i.test(v) || v.length > 12) return null;   // a figure, and never a bare place such as "3rd"
    if (HALF.test(String(x.text || "").trim())) return null;                              // the text must stand by itself
    x.text = cleanText(x.text, false, x.title || x.head); if (!x.text) return null;
    x.value = v; return ok();
  }
  x.text = cleanText(x.text, false, x.title || x.head); return ok();   // a news item with no usable text is still a headline
}

// the whole write-up, just before it is saved; returns how many pieces were left out, for the log
export function checkPage(d) {
  let cut = 0; const seen = {}, keep = (a, f) => { const out = (a || []).map(f).filter(Boolean); cut += (a || []).length - out.length; return out; };
  const story = (x) => { if (!x || !x.title) return null; if (x.team && !teamNamed(x.team, x.title + " " + x.text)) x.team = ""; x.text = cleanText(x.text, false, x.title || x.head); x.why = cleanText(x.why, false, x.title); x.next = cleanText(x.next, false, x.title); const k = norm(x.title).trim(); if (seen[k] || !x.text) return null; seen[k] = 1; return x; };
  if (d.lead) { const t = d.lead.title; d.lead = story(d.lead) || null; if (!d.lead && t) cut++; }
  d.stories = keep(d.stories, story);
  d.items = keep(d.items, (x) => checkItem(x, seen));
  const game = (g) => { g.text = cleanText(g.text, true); if (g.watch) g.watch = cleanText(g.watch, true); return g; };
  (d.previews || []).forEach(game); (d.recaps || []).forEach(game);
  if (d.feature) { d.feature.text = cleanText(d.feature.text, true); (d.feature.games || []).forEach(game); d.feature.stories = keep(d.feature.stories, (x) => { x.text = cleanText(x.text, false, x.title || x.head); return x.title ? x : null; }); }
  if (d.rundown) {
    const li = (a) => keep(a, (x) => { x.text = cleanText(x.text, false, x.title || x.head); if (x.team && !teamNamed(x.team, x.head + " " + x.text)) x.team = ""; return x.text && x.head ? x : null; });
    d.rundown.line = cleanText(d.rundown.line); d.rundown.now = li(d.rundown.now); d.rundown.today = li(d.rundown.today);
    if (!d.rundown.line) d.rundown = null;
  }
  return cut;
}
