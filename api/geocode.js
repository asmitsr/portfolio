// Live geocode backend: city search + reverse geocode. No API keys.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  try {
    if (req.query.q) {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=bn&name=' +
        encodeURIComponent(req.query.q));
      const d = await r.json();
      if (!d.results || !d.results[0]) return res.status(404).json({ error: 'not found' });
      const g = d.results[0];
      return res.json({ name: g.name, lat: g.latitude, lon: g.longitude, country: g.country || '' });
    }
    const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
    if (!isFinite(lat) || !isFinite(lon)) return res.status(400).json({ error: 'q or lat/lon required' });
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=bn`,
      { headers: { 'User-Agent': 'life-planner-2027 geocode backend' } });
    const d = await r.json(), a = d.address || {};
    return res.json({ name: a.city || a.town || a.village || a.county || 'আমার জায়গা', lat, lon, country: a.country || '' });
  } catch (e) {
    return res.status(502).json({ error: 'geocode unavailable' });
  }
}
