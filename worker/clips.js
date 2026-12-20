// Play clips from official sources other than ESPN (DJ, Dec 19, 2026: "Scoring plays should have clips at least", then picked
// "Both: YouTube and NHL" on a card). Public sports data only, no key, no cost. Each answer is kept a minute at the edge so phones
// with the same game open share one look.
//   GET /api/clips?src=nhl&d=YYYY-MM-DD&a=TB&h=TOR   NHL.com's own video of every goal in that game (api-web.nhle.com)
//   GET /api/clips?src=yt&lg=nfl                      the newest uploads (Shorts and long) of that league's official YouTube channels
// The phone matches a clip to its play (153-feed-extras.js): an NHL goal by scorer, period and time, exactly; a YouTube title by
// the player's full name, the kind of play and the time, the same strict rule as ESPN's clips.

const YT = {  // the same official channels scripts/videos.py trusts for full-game highlights
  nba: "UCWJ2lWNubArHWmf3FIHbfcQ", nhl: "UCqFMzb-4AUf6WAIbl132QKA", nfl: "UCDVYQ4Zhbm3S2dlz7P1GBDg", mlb: "UCoLrcjPV5PbUrUyXq5mjc_A",
  espn: "UCiWLfSweyRNmLpgEHekhoAg", acc: "UC0hy7TcR1gGD8nQBqrF2FaA", btn: "UC4LeRw7pIZ_kseS4Krn_DQA", big12: "UCLnfOCTbfqMy_3ah8OmTHEQ", bigeast: "UCAcXdiimhsuivSn2PxtsRFw",
};
const YT_LG = { nba: ["nba"], nhl: ["nhl"], nfl: ["nfl"], mlb: ["mlb"], ncaaf: ["espn", "acc", "btn", "big12"], ncaam: ["espn", "acc", "btn", "big12", "bigeast"], ncaaw: ["espn", "acc", "btn", "big12", "bigeast"] };
const NHL_AB = { TB: "TBL", LA: "LAK", NJ: "NJD", SJ: "SJS", WAS: "WSH", MON: "MTL", UTAH: "UTA" };  // ESPN's short names where the NHL's differ

const unesc = (s) => String(s || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

async function edge(ctx, key, ttl, make) {
  const k = new Request("https://slate.cache/clips/" + key);
  try { const hit = await caches.default.match(k); if (hit) return hit.json(); } catch (e) {}
  const v = await make();
  try { ctx.waitUntil(caches.default.put(k, new Response(JSON.stringify(v), { headers: { "cache-control": "public, max-age=" + ttl } }))); } catch (e) {}
  return v;
}

async function ytFeed(ch, kind) {  // kind: "UUSH" Shorts, "UULF" long uploads
  const r = await fetch("https://www.youtube.com/feeds/videos.xml?playlist_id=" + kind + ch.slice(2), { headers: { "user-agent": "Mozilla/5.0 Slate" } });
  if (!r.ok) return [];
  const x = await r.text(), out = [];
  for (const m of x.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1], v = /<yt:videoId>([\w-]{11})</.exec(e), t = /<title>([^<]*)</.exec(e), p = /<published>([^<]+)</.exec(e), a = /<name>([^<]*)</.exec(e);
    if (v && t && p) out.push({ v: v[1], h: unesc(t[1]).slice(0, 200), at: p[1], ch: unesc(a ? a[1] : "").slice(0, 60) });
  }
  return out;
}

async function nhlGoals(d, a, h) {
  const r = await fetch("https://api-web.nhle.com/v1/score/" + d, { headers: { "user-agent": "Slate" } });
  if (!r.ok) return { goals: [], err: r.status };
  const j = await r.json(), A = NHL_AB[a] || a, H = NHL_AB[h] || h;
  const g = (j.games || []).find((x) => (x.awayTeam || {}).abbrev === A && (x.homeTeam || {}).abbrev === H);
  if (!g) return { goals: [], game: null };
  const goals = (g.goals || []).map((x) => ({
    first: String((x.firstName || {}).default || "").slice(0, 40), last: String((x.lastName || {}).default || "").slice(0, 40),
    team: String(x.teamAbbrev && (x.teamAbbrev.default || x.teamAbbrev) || "").slice(0, 5),
    per: Number((x.periodDescriptor || {}).number || x.period) || 0, t: String(x.timeInPeriod || "").slice(0, 6),
    clip: /^\d{6,20}$/.test(String(x.highlightClip || "")) ? String(x.highlightClip) : "",
    url: /^https:\/\/(www\.)?nhl\.com\//.test(String(x.highlightClipSharingUrl || "")) ? String(x.highlightClipSharingUrl) : "",
  })).filter((x) => x.clip || x.url);
  return { goals, game: g.id };
}

export async function clipsRoute(env, url, ctx, { json }) {
  const src = url.searchParams.get("src");
  if (src === "nhl") {
    const d = url.searchParams.get("d") || "", a = (url.searchParams.get("a") || "").toUpperCase(), h = (url.searchParams.get("h") || "").toUpperCase();
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || !/^[A-Z]{2,5}$/.test(a) || !/^[A-Z]{2,5}$/.test(h)) return json({ error: "bad game" }, 400);
    try { return json(await edge(ctx, `nhl/${d}/${a}/${h}`, 60, () => nhlGoals(d, a, h))); } catch (e) { return json({ goals: [], err: "nhl" }); }
  }
  if (src === "nhlprobe") {  // TEMP: which player the NHL's video pages use
    const r = await fetch("https://www.nhl.com/video/connor-mcmichael-with-a-goal-vs-washington-capitals-6409944089112", { headers: { "user-agent": "Mozilla/5.0" } });
    const t = await r.text(); return json({ s: r.status, m: [...new Set((t.match(/players\.brightcove\.net\/[^"'\s<>]{0,80}|data-account="\d+"|data-player="[^"]+"|accountId["']?:\s*["']?\d+|playerId["']?:\s*["'][^"']+|\.mp4[^"'\s]{0,40}|og:video[^>]{0,200}/g) || []))].slice(0, 30) });
  }
  if (src === "yt") {
    const lg = url.searchParams.get("lg") || "", chs = YT_LG[lg];
    if (!chs) return json({ error: "bad league" }, 400);
    try {
      const v = await edge(ctx, `yt/${lg}`, 60, async () => {
        const all = await Promise.all(chs.flatMap((c) => [ytFeed(YT[c], "UUSH").catch(() => []), ytFeed(YT[c], "UULF").catch(() => [])]));
        return { clips: all.flat().sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 80) };
      });
      return json(v);
    } catch (e) { return json({ clips: [], err: "yt" }); }
  }
  return json({ error: "bad source" }, 400);
}
