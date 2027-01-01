// What a game means in the standings (3.299.1, DJ, on "Houston still has something to play for": "it doesn't say what that is").
// The write-ups only got each team's place ("9th in AFC"), so Claude guessed at the rest: Houston, 5-9, was already out.
// raceOf reads ESPN's standings (one free request, on a tap) and says for both teams: clinched, eliminated or still in it, how
// far from the last playoff spot and the division lead; for soccer leagues, points from the places that matter.
// Playoff and cup knockout games, college (no single race) and a table that doesn't match the teams' records give null.
import { slateKit } from "./slate-kit.js";
const PATHS = { nfl: "football/nfl", nba: "basketball/nba", wnba: "basketball/wnba", nhl: "hockey/nhl", mlb: "baseball/mlb", mls: "soccer/usa.1", epl: "soccer/eng.1",
  ucl: "soccer/uefa.champions", uel: "soccer/uefa.europa", laliga: "soccer/esp.1", seriea: "soccer/ita.1", bundesliga: "soccer/ger.1", ligue1: "soccer/fra.1" };
// playoff places per conference, only where "games out of the last spot" is that simple (the NHL and WNBA aren't)
const SPOTS = { nba: [10, "play-in spot"], mlb: [6, "playoff spot"] };
const num = (x) => { const n = Number(x); return isNaN(n) ? 0 : n; };
const played = (rec) => { const r = String(rec || "").split("-").map(Number); return r.length > 1 && !r.some(isNaN) ? r.reduce((a, b) => a + b, 0) : null; };
const games = (n) => (n === 1 ? "1 game" : n + " games"), pts = (n) => (n === 1 ? "1 point" : n + " points");

// ESPN's standings tree, flattened: [{ team, conf, div, seed, w, l, t, points, played, cl, zone }]
function rows(d) {
  const out = [];
  const walk = (n, path) => {
    ((n.standings || {}).entries || []).forEach((e) => {
      const s = {}; (e.stats || []).forEach((x) => { s[x.name] = x; }); const v = (k) => num((s[k] || {}).value);
      out.push({ name: (e.team || {}).displayName || "", abbr: (e.team || {}).abbreviation || "", conf: path[0] || "", div: path[1] || "", seed: v("playoffSeed") || v("rank"), rank: v("rank"),
        w: v("wins"), l: v("losses"), t: v("ties"), points: v("points"), played: played(String((s.overall || {}).displayValue || "").split(",")[0]) ?? v("wins") + v("losses") + v("ties"), cl: String((s.clincher || {}).description || ""), zone: String((e.note || {}).description || "") });
    });
    (n.children || []).forEach((c) => walk(c, path.concat(c.abbreviation || c.name || "")));
  };
  walk(d || {}, []); return out;
}
const back = (a, b) => ((b.w - a.w) + (a.l - b.l)) / 2;   // games a is behind b

// 4.39.0 (DJ, Dec 31, 2026: "ensure accuracy in showing nfl playoffs stakes and standings"): the NFL's race is worked out by the
// app's own nflRace (100-highlights.js, copied into slate-kit.js), so a write-up and the card's line never disagree. Before, a team
// whose only way in was its division read "2.5 games out of the last playoff spot", and a division already lost read as a race.
let KIT = null;
function nflFrom(d, game, wins) {
  const pic = (KIT = KIT || slateKit({})).nflRace(d, wins), all = Object.values(pic || {}), out = [];
  for (const side of ["away", "home"]) {
    const x = all.find((r) => r.name === game[side]) || all.find((r) => r.abbr && r.abbr === game[side + "Abbr"]); if (!x) return null;
    const n = played(game[side + "Record"]); if (n == null || Math.abs(n - (x.w + x.l + x.t)) > 2) return null;
    const r = { side, team: x.name, place: "No. " + x.seed + " in the " + x.conf + (x.seed < 8 ? " (in a playoff spot now)" : " (outside the 7 playoff spots now)"), gamesLeft: x.left };
    if (x.out) { r.status = "ELIMINATED from the playoffs: nothing left to play for in the standings"; r.out = true; out.push(r); continue; }
    const rv = x.rival && x.rival.name;
    r.status = /\*/.test(x.cl) ? "has clinched the No. 1 seed and the first-round bye: its place is settled" : /z/.test(x.cl) ? "has clinched its division (" + x.div + ") and a playoff spot" : x.cl ? "has clinched a playoff spot" + (x.divOpen ? ", but not its division" : "") : "still in the race: not clinched, not eliminated";
    if (!x.divOpen) { if (!/[z*]/.test(x.cl)) r.division = "its division (" + x.div + ") is already won by another team"; }
    else if (x.leads) r.division = "first in the " + x.div + (rv ? ", " + (x.divLead ? games(x.divLead) + " ahead of " : "level on record with ") + rv : "") + ", not clinched";
    else if (x.divGap != null) r.division = (x.divGap ? games(x.divGap) + " behind " : "level on record with ") + rv + " for first in the " + x.div;
    else if (rv && x.onlyDiv) r.division = games(x.divBack) + " behind " + rv + " in the " + x.div;
    else if (rv) r.division = games(x.divBack) + " behind " + rv + " in the " + x.div + ", and could only win it on a tiebreaker, if at all: don't say it can win the division";
    if (x.onlyDiv && !x.leads) r.wayIn = "can no longer get a wild card: winning the " + x.div + " is its only way into the playoffs";
    else if (x.cut && !x.leads) r.gap = x.seed > 7 ? (x.cutGap > 0 ? games(x.cutGap) + " behind " + x.cut.name + ", who hold the last playoff spot" : "level on record with " + x.cut.name + ", who hold the last playoff spot on a tiebreaker")
      : "holds a wild card, " + (x.cutGap > 0 ? games(x.cutGap) + " ahead of the first team out (" + x.cut.name + ")" : "level on record with the first team out (" + x.cut.name + ")");
    if (x.seed === 1 && !/\*/.test(x.cl)) r.bye = "holds the No. 1 seed and the first-round bye, not clinched";
    else if (x.byeGap != null) r.bye = (x.byeGap ? games(x.byeGap) + " behind " : "level on record with ") + x.byeTo.name + " for the No. 1 seed and the first-round bye";
    const op = all.find((r) => r.name === game[side === "away" ? "home" : "away"]);
    if (x.win && op && x.winVs === op.abbr) r.aWinInThisGameClinches = { bye: "the No. 1 seed and the first-round bye", division: "the " + x.div, playoffs: "a playoff spot" }[x.win] + ", whatever happens in the other games";
    out.push(r);
  }
  return out;
}
export function raceFrom(lg, d, game, wins) {
  if (!PATHS[lg] || !game || game.post || /round of|quarter|semi|final|knockout|playoff|\bleg\b/i.test(String(game.stage || "") + " " + String(game.note || ""))) return null;
  if (lg === "nfl") return nflFrom(d, game, wins);
  const all = rows(d), soc = PATHS[lg].startsWith("soccer/"), out = [];
  for (const side of ["away", "home"]) {
    const x = all.find((r) => r.name === game[side]) || all.find((r) => r.abbr && r.abbr === game[side + "Abbr"]); if (!x) return null;
    // last season's table (preseason, an opening week), or a team whose record is from another competition: no claim at all
    const n = played(game[side + "Record"]); if (n == null || x.played == null || Math.abs(n - x.played) > 2) return null;
    const mates = all.filter((r) => r.conf === x.conf), r = { side, team: x.name };
    if (soc) {
      r.place = x.rank + " of " + mates.length + ", " + pts(x.points); r.zone = x.zone || "none (mid-table)";
      const top = mates.find((m) => m.rank === 1); if (top && top !== x) r.behindFirst = pts(top.points - x.points);
      // 3.309.0: a team in the drop zone is measured from safety, not from Europe ("17 points behind the last Europa League place"
      // for the team in 20th), and nobody more than 9 points short of a place is written up as chasing it
      const down = /relegat/i.test(x.zone), safe = down && mates.filter((m) => !/relegat/i.test(m.zone)).sort((a, b) => b.rank - a.rank)[0];
      if (safe) r.safety = (safe.points > x.points ? pts(safe.points - x.points) + " from safety" : "level on points with safety") + " (" + safe.name + ", " + safe.rank + "th, " + pts(safe.points) + " from " + games(safe.played) + "; " + x.name + " has played " + games(x.played) + ")";
      if (down) delete r.behindFirst;
      // 3.309.1: the sums done here (the first live preview had a win leaving United "level with Fulham or ahead" and a draw "2 points behind")
      const vs = (n) => { const k = n - safe.points; return pts(n) + ", " + (k > 0 ? pts(k) + " more than " : k < 0 ? pts(-k) + " fewer than " : "level with ") + safe.name + " in " + safe.rank + "th"; };
      if (safe) { r.ifWin = vs(x.points + 3); r.ifDraw = vs(x.points + 1); }
      const gaps = []; [...new Set(mates.map((m) => m.zone).filter(Boolean))].filter((z) => z !== x.zone).forEach((z) => {
        const low = /relegat|eliminat/i.test(z), zs = mates.filter((m) => m.zone === z).sort((a, b) => a.rank - b.rank), edge = low ? zs[0] : zs[zs.length - 1];
        if (low ? x.rank < edge.rank : x.rank > edge.rank && !down && edge.points - x.points <= 9) gaps.push(pts(Math.abs(edge.points - x.points)) + (low ? " above the " : " behind the last ") + z + " place" + (low ? "s" : "")); });
      if (gaps.length) r.gaps = gaps;
    } else {
      r.place = x.conf + " place " + x.seed;
      const out1 = /eliminated/i.test(x.cl); r.status = out1 ? "ELIMINATED from the playoffs: nothing left to play for in the standings" : x.cl ? x.cl : "still in the race: not clinched, not eliminated";
      if (out1) r.out = true;
      const cut = SPOTS[lg] && mates.find((m) => m.seed === SPOTS[lg][0]), next = SPOTS[lg] && mates.find((m) => m.seed === SPOTS[lg][0] + 1);
      if (!out1 && !x.cl && cut && next) { const g = x.seed > cut.seed ? back(x, cut) : back(next, x), what = "last " + SPOTS[lg][1];
        r.gap = x.seed > cut.seed ? (g > 0 ? games(g) + " out of the " + what : "level on record with the " + what) : (g > 0 ? "holds a " + SPOTS[lg][1] + ", " + games(g) + " ahead of the first team out" : "holds a " + SPOTS[lg][1] + ", level on record with the first team out"); }
      if (lg === "nhl") r.points = x.points;
      const dm = x.div && lg !== "nhl" ? all.filter((m) => m.conf === x.conf && m.div === x.div) : [];
      if (!out1 && dm.length > 1) { const lead = dm.filter((m) => m !== x).sort((a, b) => back(b, a) > 0 ? -1 : 1)[0], g = back(x, lead); r.division = g > 0 ? games(g) + " behind first in its division (" + x.div + ")" : g < 0 ? "first in its division (" + x.div + "), " + games(-g) + " ahead" : "level on record at the top of its division (" + x.div + ")"; }
    }
    out.push(r);
  }
  return out;
}
export async function raceOf(gameJson, wins) {
  let g = {}; try { g = JSON.parse(gameJson || "{}") || {}; } catch (e) { return null; }
  if (!PATHS[g.league] || g.post) return null;
  try {
    const r = await fetch(`https://site.api.espn.com/apis/v2/sports/${PATHS[g.league]}/standings?level=3`, { cf: { cacheTtl: 600 } });
    return r.ok ? raceFrom(g.league, await r.json(), g, wins) : null;
  } catch (e) { return null; }
}
// the lines about it in the preview and recap instructions
export const raceText = (race) => (race ? `The race (JSON, from ESPN's standings right now): ${JSON.stringify(race)}
It is the only source for what the standings mean to each team. A team marked ELIMINATED has no playoff hope, no race and nothing at stake in the standings: say plainly that it is out, never that it is alive, in the hunt or needs wins. For a team still in it, name the exact thing and how far away it is. Never say what a win or a loss would clinch or eliminate unless aWinInThisGameClinches or a search result states it, and never work out a tiebreaker yourself.` : `No standings race was found for this game: say nothing about a team's playoff, title or relegation chances unless your searches state it.`);
