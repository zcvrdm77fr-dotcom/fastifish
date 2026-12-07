import { computeCoreScore } from "./generated/meter.mjs";
import { waterFor, fishFor, hour, dayKey, type Snapshot } from "./catalog";
type Hours = {
  time: number[];
  temperature_2m: (number | null)[];
  pressure_msl: (number | null)[];
  wind_speed_10m: (number | null)[];
  cloud_cover: (number | null)[];
};
type Weather = {
  hourly: Hours;
  daily: {
    time: number[];
    sunrise: (number | null)[];
    sunset: (number | null)[];
  };
};
export type Window = Snapshot & { cloud: number; wind: number };
export function bestWindows(
  data: Weather,
  water: string,
  fish: string,
  now = Date.now(),
) {
  const place = waterFor(water);
  if (!place || !fishFor(fish)) throw Error("Tuntematon vesistö tai laji.");
  const result = new Map<string, Window>(),
    sun = new Map(
      data.daily.time.map((t, i) => [
        dayKey(t * 1000),
        [data.daily.sunrise[i], data.daily.sunset[i]],
      ]),
    );
  const h = data.hourly;
  let previous: {
    start: number;
    score: number;
    wind: number;
    cloud: number;
  } | null = null;
  for (let i = 6; i < h.time.length; i++) {
    const start = h.time[i] * 1000,
      date = dayKey(start);
    if (start < now || h.time[i] - h.time[i - 6] !== 21600) continue;
    const temp = h.temperature_2m[i],
      pressure = h.pressure_msl[i],
      before = h.pressure_msl[i - 6],
      wind = h.wind_speed_10m[i],
      cloud = h.cloud_cover[i];
    if (
      temp == null ||
      pressure == null ||
      before == null ||
      cloud == null ||
      wind == null ||
      ![temp, pressure, before, wind, cloud].every(Number.isFinite)
    )
      continue;
    const isPrimeTime = (sun.get(date) || []).some(
      (t) => t != null && Math.abs(start - t * 1000) <= 90 * 60000,
    );
    const score = computeCoreScore({
      delta: pressure - before,
      wind,
      cloud,
      temp,
      species: fish,
      isPrimeTime,
      isSeaSummer: place.sea && ["06", "07", "08"].includes(date.slice(5, 7)),
    }).score;
    if (
      previous &&
      start === previous.start + hour &&
      dayKey(previous.start) === date
    ) {
      const mean = (previous.score + score) / 2;
      if (!result.has(date) || mean > result.get(date)!.score)
        result.set(date, {
          water,
          fish,
          start: previous.start,
          score: mean,
          cloud: (cloud + previous.cloud) / 2,
          wind: (wind + previous.wind) / 2,
        });
    }
    previous = { start, score, wind, cloud };
  }
  return result;
}
export async function forecast(water: string, fish: string) {
  const place = waterFor(water);
  if (!place || !fishFor(fish)) throw Error("Tuntematon ennuste.");
  const u = new URL(
    process.env.OPEN_METEO_API_KEY
      ? "https://customer-api.open-meteo.com/v1/forecast"
      : "https://api.open-meteo.com/v1/forecast",
  );
  u.search = new URLSearchParams({
    latitude: String(place.lat),
    longitude: String(place.lon),
    hourly: "temperature_2m,pressure_msl,wind_speed_10m,cloud_cover",
    daily: "sunrise,sunset",
    past_days: "1",
    forecast_days: "8",
    timeformat: "unixtime",
    wind_speed_unit: "ms",
    timezone: "Europe/Helsinki",
  }).toString();
  if (process.env.OPEN_METEO_API_KEY)
    u.searchParams.set("apikey", process.env.OPEN_METEO_API_KEY);
  const r = await fetch(u, {
    next: { revalidate: 1800 },
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw Error("Säähaku epäonnistui.");
  const data: Weather = await r.json(),
    now = Date.now();
  const index = data.hourly.time.findIndex(
    (t) => t * 1000 <= now && (t + 3600) * 1000 > now,
  );
  return {
    windows: bestWindows(data, water, fish, now),
    conditions: {
      wind: data.hourly.wind_speed_10m[index] ?? null,
      cloud: data.hourly.cloud_cover[index] ?? null,
    },
  };
}
