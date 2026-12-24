// Live weather backend: Open-Meteo primary, MET Norway fallback. No API keys.
export default async function handler(req, res) {
  const lat = parseFloat(req.query.lat), lon = parseFloat(req.query.lon);
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    return res.status(400).json({ error: 'lat/lon required' });
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1800');
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code` +
      `&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=7`;
    const r = await fetch(u);
    if (!r.ok) throw new Error('open-meteo ' + r.status);
    const d = await r.json(), c = d.current;
    return res.json({
      source: 'open-meteo', timezone: d.timezone,
      temp: c.temperature_2m, feel: c.apparent_temperature,
      humidity: c.relative_humidity_2m, wind: c.wind_speed_10m, code: c.weather_code,
      sunrise: d.daily.sunrise[0].slice(11, 16), sunset: d.daily.sunset[0].slice(11, 16),
      days: d.daily.time.map((t, i) => ({ date: t, min: d.daily.temperature_2m_min[i], max: d.daily.temperature_2m_max[i] }))
    });
  } catch (e) {
    try {
      const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`,
        { headers: { 'User-Agent': 'life-planner-2027 weather backend' } });
      if (!r.ok) throw new Error('met ' + r.status);
      const d = await r.json(), now = d.properties.timeseries[0].data.instant.details;
      const byDay = {};
      for (const t of d.properties.timeseries) {
        const day = t.time.slice(0, 10), temp = t.data.instant.details.air_temperature;
        if (!byDay[day]) byDay[day] = { date: day, min: temp, max: temp };
        byDay[day].min = Math.min(byDay[day].min, temp);
        byDay[day].max = Math.max(byDay[day].max, temp);
      }
      let sunrise = '06:30', sunset = '17:30';
      try {
        const s = await (await fetch(`https://api.sunrise-sunset.org/json?lat=${lat}&lng=${lon}&formatted=0`)).json();
        const fmt = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' });
        sunrise = fmt(s.results.sunrise); sunset = fmt(s.results.sunset);
      } catch (_) {}
      return res.json({
        source: 'met-norway', timezone: 'Asia/Dhaka',
        temp: now.air_temperature, feel: now.air_temperature,
        humidity: Math.round(now.relative_humidity || 0), wind: Math.round((now.wind_speed || 0) * 3.6),
        code: 2, sunrise, sunset, days: Object.values(byDay).slice(0, 7)
      });
    } catch (e2) {
      return res.status(502).json({ error: 'weather unavailable' });
    }
  }
}
