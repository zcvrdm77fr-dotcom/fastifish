// International forecasts only. The commercial API key never reaches the browser or logs.
const cache = new Map();
export async function worldWeather(req, res) {
  const valid = (value,bound) => typeof value==='string' && /^-?\d{1,3}(?:\.\d{1,16})?$/.test(value) && Math.abs(Number(value))<=bound;
  if (!valid(req.query.lat,90) || !valid(req.query.lon,180)) return res.status(400).json({error:'Virheelliset koordinaatit'});
  const apiKey=process.env.OPEN_METEO_API_KEY;
  if (!apiKey) return res.status(503).json({error:'Maailman sääennuste ei ole käytössä'});
  const params=new URLSearchParams({
    latitude:Number(req.query.lat).toFixed(3),longitude:Number(req.query.lon).toFixed(3),
    hourly:'temperature_2m,pressure_msl,wind_speed_10m,wind_direction_10m,cloud_cover',
    daily:'sunrise,sunset',past_days:'1',forecast_days:'8',timezone:'auto',wind_speed_unit:'ms'
  });
  if(req.query.unix==='1') params.set('timeformat','unixtime');
  const key=params.toString(), saved=cache.get(key);
  res.set('Cache-Control','private, max-age=600');
  if (saved?.until>Date.now()) return res.json(saved.data);
  params.set('apikey',apiKey);
  try {
    const response=await fetch('https://customer-api.open-meteo.com/v1/forecast?'+params,
      {signal:AbortSignal.timeout(6000),redirect:'error'});
    if (!response.ok) throw Error();
    const data=await response.json();
    if (!data.hourly?.time?.length || !data.daily?.time?.length) throw Error();
    if (cache.size>=150) cache.delete(cache.keys().next().value);
    cache.set(key,{data,until:Date.now()+600000});
    return res.json(data);
  } catch {
    return res.status(502).json({error:'Ennustetta ei saatu'});
  }
}
