import { scoreForHour } from '../forecast/score.js';
import { fishingScoreBand } from '../forecast/score-calibration.js';

// Sama tuntipisteytys kuin Kelissä. Rajaa vuorokausi vesistön paikalliseen aikaan.
// FMI antaa aikavyöhykkeen tunnille. Kansainvälisessä aineistossa aika on paikallinen.
export function bestToday(data, place, fish, now = new Date()) {
  const h = data?.hourly;
  if (!h?.time?.length || !data.daily?.time || !data.timezone) return null;
  let wall;
  try {
    wall = new Intl.DateTimeFormat('sv-SE', {
      timeZone: data.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    })
      .format(now)
      .replace(' ', 'T');
  } catch {
    return null;
  }
  const today = wall.slice(0, 10),
    current = wall.slice(0, 13);
  const day = data.daily.time.indexOf(today);
  if (day < 0 || !data.daily.sunrise || !data.daily.sunset) return null;
  const dawn = Date.parse(data.daily.sunrise[day]),
    dusk = Date.parse(data.daily.sunset[day]);
  let best = null;
  for (let i = 6; i < h.time.length; i++) {
    const time = h.time[i];
    if (time.slice(0, 10) !== today || time.slice(0, 13) < current) continue;
    const t = Date.parse(time);
    if (!Number.isFinite(t) || t - Date.parse(h.time[i - 6]) !== 21600000) continue;
    if (/[+-]\d\d:\d\d$|Z$/.test(time) && t + 3600000 <= now.getTime()) continue;
    const vals = [
      h.pressure_msl?.[i - 6],
      h.pressure_msl?.[i],
      h.wind_speed_10m?.[i],
      h.temperature_2m?.[i],
      h.cloud_cover?.[i]
    ];
    if (
      !vals.every(Number.isFinite) ||
      vals[0] <= 0 ||
      vals[1] <= 0 ||
      vals[2] < 0 ||
      vals[4] < 0 ||
      vals[4] > 100
    )
      continue;
    const row = scoreForHour(data, i, fish, place);
    if (best && row.score <= best.score) continue;
    const hour = Number(time.slice(11, 13));
    const night = Number.isFinite(dawn) && Number.isFinite(dusk) && (t < dawn || t >= dusk);
    best = {
      ...row,
      now: time.slice(0, 13) === current,
      hours: time.slice(11, 13) + '–' + String(hour + 1).padStart(2, '0'),
      dim: night || row.isPrimeTime || row.cloud >= 70,
      source: data.source === 'FMI' ? 'FMI' : 'Open-Meteo'
    };
  }
  return best;
}
export function summary(best, lang) {
  const band = fishingScoreBand(best.score, lang).text;
  const info =
    lang === 'fi' ? ['selkeää', 'puolipilvistä', 'pilvistä'] : ['clear', 'partly cloudy', 'cloudy'];
  const sky = info[best.cloud < 25 ? 0 : best.cloud < 70 ? 1 : 2];
  return { band, weather: Math.round(best.temp) + ' °C · ' + Math.round(best.wind) + ' m/s · ' + sky };
}
