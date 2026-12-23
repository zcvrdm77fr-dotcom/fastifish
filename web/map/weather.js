import { computeCoreScore, isSeaLocation } from '../forecast/score.js';
import { fetchWeatherBatch } from '../places/weather.js';
import { potentialWeatherCache } from './state.js';

const ttl = 10 * 60000;
const gridKey = spot => `${Math.round(spot.lat * 20)}:${Math.round(spot.lon * 10)}`;

// Open-Meteo's local timestamps have no zone suffix. Compare against the
// forecast's own clock instead of the device zone, including for visitors abroad.
export function readConditions(data, now = Date.now()) {
  const h = data?.hourly, daily = data?.daily;
  if (!Array.isArray(h?.time) || !Array.isArray(daily?.time)) return null;
  const offset = Number.isFinite(data.utc_offset_seconds) ? data.utc_offset_seconds * 1000 : 0;
  const epoch = value => typeof value === 'string' ? Date.parse(value + 'Z') - offset : NaN;
  let idx = -1, diff = 3600001;
  for (const [i, t] of h.time.entries()) {
    const d = Math.abs(epoch(t) - now);
    if (d < diff) { diff = d; idx = i; }
  }
  if (idx < 6) return null;
  const pressure = h.pressure_msl?.[idx], before = h.pressure_msl?.[idx-6];
  const wind = h.wind_speed_10m?.[idx], cloud = h.cloud_cover?.[idx], temp = h.temperature_2m?.[idx];
  if (![pressure, before, wind, cloud, temp].every(Number.isFinite) || wind < 0 || cloud < 0 || cloud > 100) return null;
  const day = daily.time.indexOf(h.time[idx].slice(0,10));
  const isPrimeTime = [daily.sunrise?.[day], daily.sunset?.[day]].some(t => Math.abs(now-epoch(t)) <= 5400000);
  return { wind, direction: h.wind_direction_10m?.[idx], cloud, temp, delta: pressure-before,
    isPrimeTime, month: Number(h.time[idx].slice(5,7)) };
}

export function weatherAdjustment(spot, species, w) {
  const isSeaSummer = w.month >= 6 && w.month <= 8 && isSeaLocation(spot);
  const targets = species === 'all' ? ['ahven','hauki','kuha'] : [species];
  const scores = targets.map(id => computeCoreScore({ ...w, species: id, isSeaSummer }).score);
  const weatherScore = Math.round(scores.reduce((sum,n) => sum+n, 0) / scores.length);
  const shore = spot.support.find(s => s.family === 'shore');
  let exposure = 0;
  if (shore && Number.isFinite(w.direction) && w.wind >= 2) {
    // Wind direction indicates the origin. A headwind from open water blows into the edge.
    const intoBank = Math.cos((w.direction - shore.bearing) * Math.PI / 180) < -0.5;
    if (intoBank) exposure = w.wind <= 6 ? 2 : w.wind > 9 ? -3 : 0;
  }
  const weatherDelta = Math.round((weatherScore-50)*0.20) + exposure;
  return { liveWeather: w, weatherScore, weatherDelta, exposure,
    combinedScore: Math.max(0, Math.min(100, spot.structureScore + weatherDelta)) };
}

export function applyPotentialWeatherFromCache(spots, species) {
  const now = Date.now();
  for (const spot of spots) {
    const cached = potentialWeatherCache.get(gridKey(spot));
    if (cached?.expires > now) {
      if (spot.liveWeather !== cached.value) Object.assign(spot, weatherAdjustment(spot, species, cached.value));
    } else if (spot.liveWeather) {
      delete spot.liveWeather;
      delete spot.combinedScore;
      delete spot.weatherScore;
      delete spot.weatherDelta;
      delete spot.exposure;
    }
  }
}

// One bounded batch per settled view. Nearby competitors receive the same
// regional forecast before the final ranking, including on species changes.
export async function fetchSpotWeather(spots, signal) {
  const cells = new Map();
  for (const spot of spots) {
    const key = gridKey(spot);
    if (potentialWeatherCache.get(key)?.expires > Date.now()) continue;
    const [y, x] = key.split(':').map(Number);
    cells.set(key, { lat: y/20, lon: x/10 });
    if (cells.size >= 20) break;
  }
  if (!cells.size) return;
  const data = await fetchWeatherBatch([...cells.values()], signal);
  signal.throwIfAborted();
  let failed = false;
  [...cells.keys()].forEach((key, index) => {
    const value = readConditions(data[index]);
    if (!value) { failed = true; return; }
    if (potentialWeatherCache.size >= 128) potentialWeatherCache.delete(potentialWeatherCache.keys().next().value);
    potentialWeatherCache.set(key, { value, expires: Date.now() + ttl });
  });
  if (failed) throw new Error('Incomplete forecast');
}
