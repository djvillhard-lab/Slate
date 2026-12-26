// Is it snowing where this person is? (DJ, Dec 25, 2026: "I want the snow to only show in slate if the weather of the user
// is actually snowing irl"). GET /api/snowing answers { ok, snow } and nothing else.
// Where: the rough location Cloudflare works out from the network address of every request (request.cf, about a city), so
// there is no permission to ask for. It is rounded to a tenth of a degree (about 7 miles), used for one Open-Meteo lookup,
// and never logged, saved with a person, or sent back to the phone. The edge keeps only the yes or no for that map square,
// 10 minutes, with nothing about who asked. ok: false = no location or no weather; the app then shows no snow.
const KEEP_SECS = 600;
const SNOW_CODES = [71, 73, 75, 77, 85, 86];  // WMO codes: snow, snow grains, snow showers

export function isSnowing(cur) { return !!cur && (SNOW_CODES.includes(Number(cur.weather_code)) || Number(cur.snowfall) > 0); }
export function area(cf) {
  const n = (v, max) => { const x = v == null || v === "" ? NaN : Number(v); return Math.abs(x) <= max ? x.toFixed(1) : null; };
  const lat = n(cf && cf.latitude, 90), lon = n(cf && cf.longitude, 180);
  return lat && lon ? { lat, lon } : null;
}
export async function snowingRoute(req, ctx, { json }) {
  const at = area(req.cf); if (!at) return json({ ok: false, snow: false });
  const key = new Request("https://slate.cache/snowing/v1/" + at.lat + "/" + at.lon);
  try {
    const kept = await caches.default.match(key); if (kept) return json({ ok: true, snow: (await kept.text()) === "1" });
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + at.lat + "&longitude=" + at.lon + "&current=weather_code,snowfall");
    const cur = r.ok ? ((await r.json()) || {}).current : null; if (!cur || cur.weather_code == null) return json({ ok: false, snow: false });
    const snow = isSnowing(cur);
    ctx.waitUntil(caches.default.put(key, new Response(snow ? "1" : "0", { headers: { "cache-control": "max-age=" + KEEP_SECS } })).catch(() => {}));
    return json({ ok: true, snow });
  } catch (e) { return json({ ok: false, snow: false }); }
}
