// The Premier League's own list of who is out (3.309.0). ESPN has no soccer injuries, so a preview was written, and the page
// drawn, as if nobody was hurt: on Dec 27, 2026 five Manchester United players were out and neither said so. scripts/eplnews.py
// saves the list to live/epl-out every 10 minutes; this puts the two teams' players in the preview's facts, in the same
// "Name (Out; why)" form as every other sport, so the instructions and the fact check (factcheck.js outOf) treat them the same.
export function withOut(factsJson, gameJson, doc, now) {
  let f, g; try { f = JSON.parse(factsJson); g = JSON.parse(gameJson); } catch (e) { return factsJson; }
  if (!f || !g || g.league !== "epl" || !doc || !doc.teams || !((now || Date.now()) - Date.parse(doc.at) < 864e5)) return factsJson;
  const line = (x) => `${x.f} (${[x.s === "doubt" ? "Doubtful" + (x.pct ? ", " + x.pct + "% chance to play" : "") : x.s === "susp" ? "Out, suspended" : "Out", x.why, x.back ? "expected back " + x.back : "", x.min ? x.min + " league minutes this season" : "no league minutes this season"].filter(Boolean).join("; ")})`;
  f.injuries = ["away", "home"].map((s) => String(g[s + "Abbr"] || "")).filter((ab) => Array.isArray(doc.teams[ab])).map((ab) => ({ team: ab, out: doc.teams[ab].slice(0, 12).map(line) }));
  return JSON.stringify(f);
}
