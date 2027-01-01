// Checks the soccer Live feed's sentences, fouls and player lines (147 and 151) against ESPN match summaries saved as JSON:
//   node scripts/soccer_check.js <summary.json>... [--show]      prints what didn't parse; --show prints a sample of sentences
//   node scripts/soccer_check.js --goals <full feed>.json...      See the goal (152): each goal's move, from ESPN's full feed saved as a list of events
const fs = require("fs"), path = require("path"), app = path.join(__dirname, "../src/app/");
const src = ["147-live-feed-soccer.js", "151-soccer-detail.js"].map((f) => fs.readFileSync(app + f, "utf8")).join("\n");
const api = new Function("state", "ordN", "fdLeadWord", "fdPoss", "abbr", "fastNorm", src + "\nreturn { scFill, scRead, scMore, scOneFoul, scThen, scIndex, scSay, scSpot, scNorm, scKeeper };")({ feedId: "x" }, String, () => "", String, String, (x) => x);
if (process.argv.includes("--goals")) {
  const grab = (f, a, b) => { const t = fs.readFileSync(app + f, "utf8"), i = t.indexOf(a); return t.slice(i, t.indexOf(b, i)); };
  const G = new Function(src + "\n" + grab("041-espn-fast.js", "  function fastNorm", "\n  }") + "\n  }\n" + grab("152-soccer-goal.js", "  var SCG_BALL", "  // the whole picture") + "\nreturn { fastNorm, scgMove, scgFacts };")(), c = { goals: 0, drawn: 0, pens: 0 };
  for (const f of process.argv.slice(2).filter((x) => x !== "--goals")) {
    const j = JSON.parse(fs.readFileSync(f, "utf8")), l = (j.items || j).map(G.fastNorm), by = {}, ids = l.map((p) => (by[p.id] = p, String(p.id))), nm = {};
    l.forEach((p) => (p.participants || []).forEach((a) => { nm[a.athlete.id] = "- P" + a.athlete.id; }));
    for (const p of l) { if (!p.scoringPlay || p.period.number > 4) continue; c.goals++; if (/penalty|free-kick/i.test(p.type.text)) { c.pens++; continue; }
      const m = G.scgMove(ids, by, p.id); if (m) c.drawn++; console.log(path.basename(f, ".json"), p.clock.displayValue, p.type.text, "=>", m ? m.ev.map((e) => e.ty + (e.set ? "*" : "")).join(", ") + " | " + G.scgFacts(m, nm).map((x) => [].concat(x.n).join(" ") + " " + x.t).join("; ") : "NO BUTTON"); }
  }
  console.log(c); process.exit();
}
const files = process.argv.slice(2).filter((x) => x !== "--show"), show = process.argv.includes("--show"), n = { matches: 0, events: 0, cards: 0, shots: 0, own: 0, nospot: 0, saves: 0, savesOk: 0, lines: 0, wrong: 0, lonely: 0 }, bad = {}, seen = {};
for (const f of files) {
  const s = JSON.parse(fs.readFileSync(f, "utf8")), raw = (s.commentary || []).filter((c) => c && (c.text || c.play)).map(api.scFill), evs = api.scOneFoul(raw), ix = api.scIndex(s); n.matches++; n.events += raw.length; n.cards += evs.length;
  const then = api.scThen(evs, ix, false), keep = {};
  evs.forEach((c, i) => {
    const rd = api.scMore(c, api.scRead(c), s, ix); if (c.foul && !(c.foul.by && c.foul.on)) n.lonely++;
    if (/^(goal|shot|penalty)/i.test(rd.ty)) {
      n.shots++; if (!api.scSpot(c.play)) n.nospot++; if (!rd.say) { n.own++; bad[c.text] = 1; } else {
        // every name and number ESPN gave is still there
        for (const w of (c.text.replace(/^Goal!.+?\d+, .+? \d+\./, "").match(/\bby ([^(.]+?)(?= \(| with| following|\.)/g) || [])) if (!rd.say.includes(w.replace(/^(Assisted )?by /, "").trim())) bad["LOST " + w + " | " + c.text + " => " + rd.say] = 1;
        const k = rd.say.replace(/\d+/g, "N").replace(/by .+?(?=[,.]| with| after)/g, "by P"); if (!seen[k]) seen[k] = rd.say; }
      if (rd.by && /^(shot on target|penalty - saved)/i.test(rd.ty)) { const k = api.scNorm(rd.by.nm); keep[k] = (keep[k] || 0) + 1; if (!ix[k]) bad["NO PLAYER " + rd.by.nm] = 1; n.lines++; if (!/save/.test(then(i, { name: rd.by.nm }))) n.wrong++; }
    }
  });
  Object.keys(ix).forEach((k) => { const b = ix[k].st.saves || 0; if (b || keep[k]) { n.saves++; if (b === (keep[k] || 0)) n.savesOk++; } });
}
console.log(n); Object.keys(bad).slice(0, 25).forEach((x) => console.log("?", x));
if (show) Object.values(seen).filter((x, i, a) => i % Math.ceil(a.length / 40) === 0).forEach((x) => console.log(x));
