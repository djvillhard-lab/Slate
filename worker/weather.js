// Weather for football, soccer and baseball games (Web 3.241.0, DJ, Dec 12, 2026). GET /api/wx?v=<item>;<item>...
// Each item is "<city>,<region>,<country>~<YYYYMMDDHH>": the stadium's town as ESPN gives it and the kickoff hour in UTC.
// Answers { wx: { item: { c, t, f, p, w, g, wd, d, hr } } } (see atHour; 3.242.0 added feels like, rain chance, wind direction
// and the next three hours for the matchup page's weather report). Nothing for an item that couldn't be found or is past the forecast.
// Source: Open-Meteo (open-meteo.com), free with no key. The town is looked up once (its geocoding search) and kept 30 days
// at the edge; the forecast is one request for every town at once. A whole answer is kept 30 minutes, so phones asking for
// the same games share it. Cloudflare's free plan allows 50 outside requests per run: at most 30 new towns per answer
// (the rest come on the phone's next ask) plus the one forecast.
const GEO_SECS = 30 * 86400, GEO_MISS_SECS = 86400, ANSWER_SECS = 1800, NEW_TOWNS = 30, MAX_ITEMS = 40;
const ABBR = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", ON: "Ontario", QC: "Quebec", BC: "British Columbia", AB: "Alberta" };
// ESPN's country names that aren't Open-Meteo's
const COUNTRY = { usa: "us", "united states": "us", england: "gb", scotland: "gb", wales: "gb", "northern ireland": "gb", "united kingdom": "gb", canada: "ca", mexico: "mx", spain: "es", germany: "de", italy: "it", france: "fr", netherlands: "nl", portugal: "pt", belgium: "be" };
const low = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// the best match for a town: same state or region first, then same country, the biggest place wins
export function pickPlace(results, region, country) {
  const want = low(country), wc = COUNTRY[want] || "", reg = low(ABBR[String(region || "").toUpperCase()] || region);
  const inCountry = (r) => !want || (wc ? low(r.country_code) === wc : low(r.country) === want);
  const list = (results || []).filter((r) => r && typeof r.latitude === "number");
  const byPop = (a, b) => (b.population || 0) - (a.population || 0);
  const pool = list.filter(inCountry);
  const regional = reg ? pool.filter((r) => low(r.admin1) === reg || low(r.admin2) === reg) : [];
  const best = (regional.length ? regional : pool).sort(byPop)[0] || (!want ? list.sort(byPop)[0] : null);
  return best ? { lat: Math.round(best.latitude * 100) / 100, lon: Math.round(best.longitude * 100) / 100 } : null;
}

async function geocode(place, cache, ctx, budget) {
  const ck = new Request("https://slate.cache/geo/v1/" + encodeURIComponent(place));
  const hit = await cache.match(ck);
  if (hit) { const j = await hit.json(); return j.lat != null ? j : null; }
  if (budget.n <= 0) return null;
  budget.n--;
  const [city, region, country] = place.split(",");
  let out = null;
  try {
    const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&format=json&name=" + encodeURIComponent(city));
    if (!r.ok) return null;  // not kept: ask again next time
    out = pickPlace(((await r.json()) || {}).results, region, country);
  } catch (e) { return null; }
  ctx.waitUntil(cache.put(ck, new Response(JSON.stringify(out || {}), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + (out ? GEO_SECS : GEO_MISS_SECS) } })));
  return out;
}

export function parseItems(v) {
  return Array.from(new Set(String(v || "").split(";").map((s) => s.trim())))
    .filter((s) => /^[^~<>\\\/;]{2,90}~\d{10}$/.test(s) && s.split("~")[0].split(",").length === 3)
    .sort().slice(0, MAX_ITEMS);
}

// one location's hourly forecast at a UTC hour (YYYYMMDDHH), plus the three hours after it (through the game)
// c weather code, t temperature, f feels like, p chance of rain or snow (%), w wind, g gusts, wd wind from (degrees), d daylight
export function atHour(fc, hour) {
  const h = (fc && fc.hourly) || {}, want = hour.slice(0, 4) + "-" + hour.slice(4, 6) + "-" + hour.slice(6, 8) + "T" + hour.slice(8, 10) + ":00";
  const i = (h.time || []).indexOf(want); if (i < 0) return null;
  const one = (j) => {
    const n = (k) => (h[k] && h[k][j] != null ? Math.round(h[k][j]) : null);
    const c = n("weather_code"), t = n("temperature_2m"); if (c == null || t == null) return null;
    return { c, t, f: n("apparent_temperature"), p: n("precipitation_probability"), w: n("wind_speed_10m"), g: n("wind_gusts_10m"), wd: n("wind_direction_10m"), d: n("is_day") };
  };
  const x = one(i); if (!x) return null;
  const hr = []; for (let j = i + 1; j <= i + 3; j++) { const y = one(j); if (!y) break; delete y.wd; hr.push(y); }
  if (hr.length) x.hr = hr;
  return x;
}

export async function weatherRoute(req, url, ctx, h) {
  const items = parseItems(url.searchParams.get("v"));
  if (!items.length) return h.json({ error: "v needed" }, 400);
  const cache = caches.default, key = new Request("https://slate.cache/wx/v2?" + encodeURIComponent(items.join(";")));
  const kept = await cache.match(key); if (kept) return kept;
  const budget = { n: NEW_TOWNS }, places = Array.from(new Set(items.map((s) => s.split("~")[0])));
  const spots = {}; for (const p of places) spots[p] = await geocode(p, cache, ctx, budget);
  const found = places.filter((p) => spots[p]), out = {};
  let partial = budget.n <= 0 && found.length < places.length;
  if (found.length) {
    const lat = found.map((p) => spots[p].lat).join(","), lon = found.map((p) => spots[p].lon).join(",");
    try {
      const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon + "&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,is_day&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=GMT&past_days=1&forecast_days=8");
      if (!r.ok) return h.json({ error: "forecast " + r.status }, 502);
      let fc = await r.json(); if (!Array.isArray(fc)) fc = [fc];
      const byPlace = {}; found.forEach((p, i) => { byPlace[p] = fc[i]; });
      for (const it of items) { const [p, hr] = it.split("~"), x = byPlace[p] && atHour(byPlace[p], hr); if (x) out[it] = x; }
    } catch (e) { return h.json({ error: "forecast failed" }, 502); }
  }
  const res = new Response(JSON.stringify({ wx: out, partial: partial || undefined }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + (partial ? 60 : ANSWER_SECS) } });
  if (!partial) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
