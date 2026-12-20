// Play clips from official sources other than ESPN (DJ, Dec 19, 2026: "Scoring plays should have clips at least", then picked
// "Both: YouTube and NHL" on a card). Public sports data only, no key, no cost. Each answer is kept a minute at the edge so phones
// with the same game open share one look.
//   GET /api/clips?src=nhl&d=YYYY-MM-DD&a=TB&h=TOR   NHL.com's own video of every goal in that game (api-web.nhle.com)
//   GET /api/clips?src=yt&lg=nfl                      the newest uploads (Shorts and long) of that league's official YouTube channels
// The phone matches a clip to its play (153-feed-extras.js): an NHL goal by scorer, period and time, exactly; a YouTube title by
// the player's full name, the kind of play and the time, the same strict rule as ESPN's clips.

const YT = {  // the same official channels scripts/videos.py trusts for full-game highlights
  nba: "UCWJ2lWNubArHWmf3FIHbfcQ", nhl: "UCqFMzb-4AUf6WAIbl132QKA", nfl: "UCDVYQ4Zhbm3S2dlz7P1GBDg", mlb: "UCoLrcjPV5PbUrUyXq5mjc_A",
  espn: "UCiWLfSweyRNmLpgEHekhoAg", nbc: "UCqZQlzSHbVJrwrn5XvzrzcA", acc: "UC0hy7TcR1gGD8nQBqrF2FaA", btn: "UC4LeRw7pIZ_kseS4Krn_DQA", big12: "UCLnfOCTbfqMy_3ah8OmTHEQ", bigeast: "UCAcXdiimhsuivSn2PxtsRFw",
};
const YT_LG = { nba: ["nba"], nhl: ["nhl"], nfl: ["nfl"], mlb: ["mlb"], ncaaf: ["espn", "acc", "btn", "big12"], ncaam: ["espn", "acc", "btn", "big12", "bigeast"], ncaaw: ["espn", "acc", "btn", "big12", "bigeast"],
  epl: ["nbc"] };  // 3.289.0 (DJ: "What about clips for premier league goals?"): NBC Sports, the US rights holder, posts every goal on its own
// ("Christos Tzolis rockets Arsenal 1-0 ahead of Manchester United | Premier League"), 25 to 85 minutes after it goes in. The
// Premier League's own channel posts no goals in the US. A Saturday's goals push each other out of NBC's 15-video feed, so the
// worker keeps the league's clips from the last 36 hours (KEEP), merged on every look.
const KEEP = { epl: 1 };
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
    // plays in the NHL's own Brightcove player (account and player from nhl.com's video pages)
    clip: /^\d{6,20}$/.test(String(x.highlightClip || "")) ? String(x.highlightClip) : "",
    url: /^https:\/\/(www\.)?nhl\.com\//.test(String(x.highlightClipSharingUrl || "")) ? String(x.highlightClipSharingUrl) : "",
  })).filter((x) => x.clip || x.url);
  return { goals, game: g.id };
}

// a team's own YouTube channel (DJ, Dec 19: "every touchdown and field goal at least"): the handle is the team's full name with no
// spaces (@ChicagoBears); it counts only when the channel's own name is exactly the team's name. Looked up once a day.
async function teamChannel(ctx, name) {
  return edge(ctx, "ytteam/" + name.replace(/\W/g, ""), 86400, async () => {
    const r = await fetch("https://www.youtube.com/@" + name.replace(/[^A-Za-z0-9]/g, ""), { headers: { "user-agent": "Mozilla/5.0", "accept-language": "en-US,en;q=0.9" } });
    if (!r.ok) return { id: "" };
    const t = await r.text(), id = (/"externalId":"(UC[\w-]{22})"/.exec(t) || /<meta itemprop="identifier" content="(UC[\w-]{22})"/.exec(t) || [])[1] || "";
    const title = unesc((/<meta property="og:title" content="([^"]*)"/.exec(t) || [])[1] || "");
    return { id: id && title.trim().toLowerCase() === name.trim().toLowerCase() ? id : "", title: title.slice(0, 80) };
  });
}

export async function clipsRoute(env, url, ctx, { json }) {
  const src = url.searchParams.get("src");
  if (src === "nhl") {
    const d = url.searchParams.get("d") || "", a = (url.searchParams.get("a") || "").toUpperCase(), h = (url.searchParams.get("h") || "").toUpperCase();
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || !/^[A-Z]{2,5}$/.test(a) || !/^[A-Z]{2,5}$/.test(h)) return json({ error: "bad game" }, 400);
    try { return json(await edge(ctx, `nhl/${d}/${a}/${h}`, 60, () => nhlGoals(d, a, h))); } catch (e) { return json({ goals: [], err: "nhl" }); }
  }
  if (src === "yt") {
    const lg = url.searchParams.get("lg") || "", chs = YT_LG[lg];
    if (!chs) return json({ error: "bad league" }, 400);
    const teams = (url.searchParams.get("t") || "").split("|").map((x) => x.trim()).filter((x) => /^[A-Za-z0-9 .'&-]{3,40}$/.test(x)).slice(0, 2);
    try {
      const v = await edge(ctx, `yt/${lg}`, 60, async () => {
        const all = await Promise.all(chs.flatMap((c) => [ytFeed(YT[c], "UUSH").catch(() => []), ytFeed(YT[c], "UULF").catch(() => [])]));
        let clips = all.flat();
        if (KEEP[lg]) {  // what earlier looks saw, so a goal from two hours ago is still there after newer uploads push it out of the feed
          const kk = new Request("https://slate.cache/clips/keep/" + lg), old = await caches.default.match(kk).then((r) => (r ? r.json() : []), () => []);
          const seen = new Set(clips.map((c) => c.v)), since = new Date(Date.now() - 36 * 3600e3).toISOString();
          clips = clips.concat((Array.isArray(old) ? old : []).filter((c) => c && c.v && !seen.has(c.v))).filter((c) => c.at >= since);
          clips = clips.sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 200);
          try { ctx.waitUntil(caches.default.put(kk, new Response(JSON.stringify(clips), { headers: { "cache-control": "public, max-age=172800" } }))); } catch (e) {}
          return { clips };
        }
        return { clips: clips.sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 80) };
      });
      for (const t of teams) {  // the two teams' own channels, when they have one under their exact name
        const tc = await teamChannel(ctx, t).catch(() => ({ id: "" }));
        if (!tc.id) continue;
        const tv = await edge(ctx, "ytch/" + tc.id, 60, async () => ({ clips: (await Promise.all([ytFeed(tc.id, "UUSH").catch(() => []), ytFeed(tc.id, "UULF").catch(() => [])])).flat() }));
        v.clips = v.clips.concat(tv.clips.map((c) => ({ ...c, team: t })));
      }
      v.clips.sort((x, y) => (x.at < y.at ? 1 : -1));
      return json(v);
    } catch (e) { return json({ clips: [], err: "yt" }); }
  }
  if (src === "nbcprobe") {  // TEMPORARY (Dec 20, DJ OK'd on a card): what NBC's goal-video pages are made of, to see if their player can play in Slate. Remove after.
    const path = url.searchParams.get("p") || "";
    if (!/^\/[a-z0-9\/.-]{1,200}$/.test(path)) return json({ error: "bad path" }, 400);
    const r = await fetch("https://www.nbcsports.com" + path, { headers: { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", "accept-language": "en-US,en;q=0.9" } });
    const t = await r.text(), hits = new Set();
    for (const m of t.matchAll(/.{0,160}(theplatform|mpx|vplayer|\.m3u8|\.mp4|videoId|mediaId|"pid"|iframe|embed|<link[^>]+(rss|sitemap)|datePublished|uploadDate|contentUrl|embedUrl|\/watch\/[a-z-]+\/[a-z-]+\/[a-z0-9-]{12,}).{0,160}/gi)) { hits.add(m[0]); if (hits.size > 150) break; }
    return json({ status: r.status, len: t.length, hits: [...hits], head: path.endsWith(".rss") ? t.slice(0, 9000) : "" });
  }
  return json({ error: "bad source" }, 400);
}
