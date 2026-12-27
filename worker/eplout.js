// The Premier League's own list of who is out (3.309.0). ESPN has no soccer injuries, so a preview was written, and the page
// drawn, as if nobody was hurt: on Dec 27, 2026 five Manchester United players were out and neither said so. scripts/eplnews.py
// saves the list to live/epl-out every 10 minutes; this puts the two teams' players in the preview's facts, in the same
// "Name (Out; why)" form as every other sport, so the instructions and the fact check (factcheck.js outOf) treat them the same.
export function withOut(factsJson, gameJson, doc, now) {
  let f, g; try { f = JSON.parse(factsJson); g = JSON.parse(gameJson); } catch (e) { return factsJson; }
  if (!f || !g || g.league !== "epl" || !doc || !doc.teams || !((now || Date.now()) - Date.parse(doc.at) < 864e5)) return factsJson;
  const line = (x) => `${x.f} (${[x.s === "doubt" ? "Doubtful" + (x.pct ? ", " + x.pct + "% chance to play" : "") : x.s === "susp" ? "Out, suspended" : "Out", x.why, x.back ? "expected back " + x.back : "", x.min ? x.min + " league minutes this season" : "no league minutes this season"].filter(Boolean).join("; ")})`;
  // once the team sheet is out (facts.lineups) it decides: in the squad means fit, a doubt who isn't in it is out
  const plain = (n) => String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const list = (ab) => { const lu = (f.lineups || []).find((t) => t.team === ab), rows = doc.teams[ab]; if (!lu) return rows;
    const squad = [].concat(lu.starts || [], lu.bench || []).map((n) => plain(String(n).replace(/ \([^)]*\)$/, "")));
    return rows.filter((x) => !squad.some((n) => n === plain(x.f) || n.split(" ").pop() === plain(x.f).split(" ").pop() && n[0] === plain(x.f)[0])).map((x) => (x.s === "doubt" ? Object.assign({}, x, { s: "out" }) : x)); };
  f.injuries = ["away", "home"].map((s) => String(g[s + "Abbr"] || "")).filter((ab) => Array.isArray(doc.teams[ab])).map((ab) => ({ team: ab, out: list(ab).slice(0, 12).map(line) }));
  return JSON.stringify(f);
}
