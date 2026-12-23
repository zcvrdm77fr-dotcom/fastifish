// Adapt FMI's edited point forecast to the existing meter's hourly and daily series.
const fields = {
  Pressure: "pressure_msl",
  Temperature: "temperature_2m",
  WindSpeedMS: "wind_speed_10m",
  WindDirection: "wind_direction_10m",
  TotalCloudCover: "cloud_cover",
};
const localClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZoneName: "longOffset",
});
function inFinland(timestamp) {
  const part = Object.fromEntries(
    localClock.formatToParts(timestamp).map((x) => [x.type, x.value]),
  );
  return (
    part.year +
    "-" +
    part.month +
    "-" +
    part.day +
    "T" +
    part.hour +
    ":" +
    part.minute +
    part.timeZoneName.replace("GMT", "")
  );
}
function solar(text) {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(text);
  return m
    ? m[1] +
        "-" +
        m[2] +
        "-" +
        m[3] +
        "T" +
        m[4] +
        ":" +
        m[5] +
        ":" +
        m[6] +
        "Z"
    : "";
}
export function parseFmi(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const hours = new Map();
  for (const series of doc.getElementsByTagNameNS(
    "*",
    "MeasurementTimeseries",
  )) {
    const field = series
      .getAttributeNS("http://www.opengis.net/gml/3.2", "id")
      ?.split("-")
      .pop();
    if (
      !Object.hasOwn(fields, field) &&
      field !== "Sunrise" &&
      field !== "Sunset"
    )
      continue;
    for (const pair of series.getElementsByTagNameNS("*", "MeasurementTVP")) {
      const t = Date.parse(
        pair.getElementsByTagNameNS("*", "time")[0]?.textContent,
      );
      const raw = pair
        .getElementsByTagNameNS("*", "value")[0]
        ?.textContent?.trim();
      if (!Number.isFinite(t) || !raw) continue;
      if (!hours.has(t)) hours.set(t, {});
      const row = hours.get(t);
      if (Object.hasOwn(fields, field)) row[fields[field]] = Number(raw);
      else row[field] = solar(raw);
    }
  }
  const hourly = {
    time: [],
    ...Object.fromEntries(Object.values(fields).map((f) => [f, []])),
  };
  const daily = { time: [], sunrise: [], sunset: [] };
  for (const [t, row] of [...hours].sort((a, b) => a[0] - b[0])) {
    if (!Object.values(fields).every((f) => Number.isFinite(row[f]))) continue;
    const time = inFinland(t),
      day = time.slice(0, 10);
    hourly.time.push(time);
    for (const field of Object.values(fields)) hourly[field].push(row[field]);
    if (daily.time.at(-1) !== day) {
      daily.time.push(day);
      daily.sunrise.push(row.Sunrise || "");
      daily.sunset.push(row.Sunset || "");
    }
  }
  if (!hourly.time.length) throw Error("Ennustetta ei saatavilla");
  return { hourly, daily, timezone: "Europe/Helsinki", source: "FMI" };
}
const recent = new Map();
const forecastLifetime = 30 * 60000;
const sessionKey = "fastfish-named-forecast-v1";

function readLastForecast(key, now) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey));
    if (saved?.key === key && Number.isFinite(saved.at) && saved.at <= now &&
        now - saved.at < forecastLifetime && typeof saved.xml === "string") {
      return { at: saved.at, promise: Promise.resolve({ ...parseFmi(saved.xml), fetchedAt: saved.at }) };
    }
  } catch {
    // Tallennustila voi olla estetty tai vanha ennuste lukukelvoton.
  }
  return null;
}

export async function fetchNamedForecast(place, force = false) {
  const key = place.lat + "," + place.lon,
    now = Date.now(),
    previous = recent.get(key);
  if (!force && previous && now - previous.at < forecastLifetime) return previous.promise;
  if (!force && !previous) {
    const saved = readLastForecast(key, now);
    if (saved) {
      recent.set(key, saved);
      return saved.promise;
    }
  }
  const start = Math.floor(now / 3600000) * 3600000;
  const params = new URLSearchParams({
    service: "WFS",
    version: "2.0.0",
    request: "getFeature",
    storedquery_id:
      "fmi::forecast::edited::weather::scandinavia::point::timevaluepair",
    latlon: key,
    parameters: [...Object.keys(fields), "Sunrise", "Sunset"].join(","),
    timestep: "60",
    starttime: new Date(start - 6 * 3600000).toISOString(),
    endtime: new Date(start + 7 * 86400000).toISOString(),
  });
  const promise = (async () => {
    const r = await fetch("https://opendata.fmi.fi/wfs?" + params, {
      signal: AbortSignal.timeout(14000),
      cache: force ? "no-cache" : "default",
    });
    if (!r.ok) throw Error("FMI " + r.status);
    const xml = await r.text();
    const forecast = { ...parseFmi(xml), fetchedAt: now };
    if (recent.get(key)?.promise !== promise) return forecast;
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify({ key, at: now, xml }));
    } catch {
      // Ennuste toimii myös ilman tallennustilaa.
    }
    return forecast;
  })();
  if (recent.size >= 12) recent.delete(recent.keys().next().value);
  recent.set(key, { at: now, promise });
  try {
    return await promise;
  } catch (e) {
    if (recent.get(key)?.promise === promise) recent.delete(key);
    throw e;
  }
}
