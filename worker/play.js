// Discover's games (Web 3.202.0, DJ Dec 1, 2026: "I love the who wins game - would love to incorporate more games into
// this explore feed and have user leaderboards as well"). People pick a winner before a game starts, whether the
// favorite covers the line, or make a live call while it is on. Everything goes in one shared document per week,
// newsdeep/play-<Monday>, so every phone can draw the leaderboard from it without a passcode read of anyone's own data:
//   picks: { "<user>|<event>|<kind>": { u, n, ev, lg, k: win|cov|live, s, at, st, t, aa, ha, f?, pts?, as?, hs? } }
//   res:   { "<event>": { a, h, at } }   the final score, read from ESPN here, never taken from the phone
// The phone works the points out from the two lists (204-discover.js, dvScore), so a rule change needs no rewrite here.
// The test account's picks go to newsdeep/play-test-<Monday>, so checks never show up on the real leaderboard.
const PATHS = { nfl: "football/nfl", ncaaf: "football/college-football", nba: "basketball/nba", wnba: "basketball/wnba", ncaam: "basketball/mens-college-basketball",
  ncaaw: "basketball/womens-college-basketball", nhl: "hockey/nhl", mlb: "baseball/mlb" };

// the Monday (Central time) of the week a moment falls in, as YYYY-MM-DD
export function weekKey(ms) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
  const d = new Date(p + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10);
}

async function espnGame(lg, ev) {
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${PATHS[lg]}/summary?event=${ev}`, { cf: { cacheTtl: 20 } }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => null) : null, c = d && d.header && (d.header.competitions || [])[0];
  if (!c) return null;
  const cs = c.competitors || [], A = cs.find((x) => x.homeAway === "away"), H = cs.find((x) => x.homeAway === "home"), st = (c.status || {}).type || {};
  if (!A || !H || !A.team || !H.team) return null;
  return { start: c.date, state: st.state || "", done: st.completed === true, detail: st.shortDetail || st.detail || "", a: String(A.score ?? ""), h: String(H.score ?? ""),
    aa: String(A.team.abbreviation || "").slice(0, 6), ha: String(H.team.abbreviation || "").slice(0, 6) };
}

export async function playRoute(req, env, { json, whoIs, getDoc, putDoc, patchDoc }) {
  let p; try { p = await req.json(); } catch { return json({ error: "bad request" }, 400); }
  const me = await whoIs(env, p && p.pass); if (!me) return json({ error: "Wrong passcode" }, 403);
  if (!env.SUPABASE_SECRET) return json({ error: "not set up" }, 503);
  const ev = String(p.ev || ""), lg = String(p.lg || ""), now = Date.now();
  if (!/^\d{5,12}$/.test(ev) || !PATHS[lg]) return json({ error: "That game can't be played yet" }, 400);
  const test = me.id === "tester", pathOf = (wk) => "newsdeep/play-" + (test ? "test-" : "") + wk;
  const ready = async (path, wk) => { if (!(await getDoc(env, path))) await putDoc(env, path, { v: 1, wk, picks: {}, res: {} }); };

  if (p.action === "pick") {
    const kind = String(p.kind || ""), side = String(p.side || "");
    if (!/^(win|cov|live)$/.test(kind) || !(kind === "cov" ? /^(y|n)$/ : /^(a|h)$/).test(side)) return json({ error: "bad pick" }, 400);
    const g = await espnGame(lg, ev); if (!g) return json({ error: "Couldn't check that game. Try again." }, 502);
    const st = Date.parse(g.start) || 0;
    if (kind === "live") {
      if (g.state !== "in") return json({ error: "A live call needs the game to be on" }, 409);
      // only while it is close (the same margins the phone uses, dvClose), so a blowout is not free points
      const d = Math.abs(Number(g.a) - Number(g.h)), max = /^(nfl|ncaaf)$/.test(lg) ? 8 : /^(nba|wnba|ncaam|ncaaw)$/.test(lg) ? 10 : 1;
      if (!(d > 0 && d <= max)) return json({ error: "Live calls are open only while the game is close" }, 409);
    }
    else if (g.state !== "pre" || (st && now >= st)) return json({ error: "That game has started, so picks are closed" }, 409);
    const e = { u: me.id, n: String(me.name || me.id).split(" ")[0].slice(0, 20), ev, lg, k: kind, s: side, at: new Date(now).toISOString(), st: g.start, aa: g.aa, ha: g.ha };
    if (kind === "cov") {
      const f = String(p.f || ""), pts = Math.abs(Number(p.pts)); if (!/^(a|h)$/.test(f) || !(pts > 0 && pts < 80)) return json({ error: "No line for that game yet" }, 400);
      e.f = f; e.pts = Math.round(pts * 2) / 2;
    }
    if (kind === "live") { e.as = g.a; e.hs = g.h; e.d = String(g.detail).slice(0, 24); }
    const wk = weekKey(now), path = pathOf(wk); await ready(path, wk);
    const r = await patchDoc(env, path, "picks", { [me.id + "|" + ev + "|" + kind]: e });
    return r.ok ? json({ ok: true, wk, pick: e }) : json({ error: "Couldn't save " + r.status }, 502);
  }

  // a finished game's score, so everyone's picks on it can be marked. Any signed-in phone may ask; the score is ESPN's.
  if (p.action === "settle") {
    const wk = String(p.wk || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(wk) || (wk !== weekKey(now) && wk !== weekKey(now - 7 * 864e5))) return json({ error: "bad week" }, 400);
    const g = await espnGame(lg, ev); if (!g) return json({ error: "Couldn't check that game" }, 502);
    if (g.state !== "post" || !g.done || g.a === "" || g.h === "") return json({ ok: true, done: false });
    const path = pathOf(wk); await ready(path, wk);
    const r = await patchDoc(env, path, "res", { [ev]: { a: g.a, h: g.h, at: new Date(now).toISOString() } });
    return r.ok ? json({ ok: true, done: true }) : json({ error: "Couldn't save " + r.status }, 502);
  }
  return json({ error: "bad request" }, 400);
}
