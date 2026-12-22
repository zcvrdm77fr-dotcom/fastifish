import { iceForecast, byId, ice, localized, t, element, formatNumber, formatTime } from './session.js';

function weatherUrl(place) {
  const url = new URL('https://opendata.fmi.fi/wfs');
  url.search = new URLSearchParams({
    service: 'WFS',
    version: '2.0.0',
    request: 'getFeature',
    storedquery_id: 'fmi::forecast::harmonie::surface::point::simple',
    parameters: 'Temperature,FeelsLike,WindSpeedMS,WindGust,Sunrise,Sunset,Pressure,TotalCloudCover',
    starttime: new Date((Math.floor(Date.now() / 3600000) - 3) * 3600000).toISOString(),
    timestep: '60',
    endtime: new Date(Date.now() + 26 * 3600000).toISOString(),
    maxlocations: '1',
    ...(place.kind === 'place' ? { place: place.name } : { latlon: `${place.lat.toFixed(2)},${place.lng.toFixed(2)}` })
  });
  return url;
}

function parseForecast(xml) {
  const response = new DOMParser().parseFromString(xml, 'application/xml');
  const fmi = 'http://xml.fmi.fi/schema/wfs/2.0';
  const gml = 'http://www.opengis.net/gml/3.2';
  const fields = { Temperature: 'temperature', FeelsLike: 'feels', WindSpeedMS: 'wind', WindGust: 'gusts', Pressure: 'pressure', TotalCloudCover: 'cloud', Sunrise: 'rise', Sunset: 'set' };
  const position = response.getElementsByTagNameNS(gml, 'pos')[0]?.textContent.trim();
  const hourly = new Map();
  for (const entry of response.getElementsByTagNameNS(fmi, 'BsWfsElement')) {
    if (entry.getElementsByTagNameNS(gml, 'pos')[0]?.textContent.trim() !== position) continue;
    const value = name => entry.getElementsByTagNameNS(fmi, name)[0]?.textContent.trim();
    const timestamp = Date.parse(value('Time'));
    const field = fields[value('ParameterName')];
    const raw = value('ParameterValue');
    const daylight = field === 'rise' || field === 'set';
    const sun = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(raw);
    const reading = daylight
      ? sun ? Date.UTC(+sun[1], +sun[2] - 1, +sun[3], +sun[4], +sun[5], +sun[6]) : NaN
      : raw ? Number(raw) : NaN;
    if (!Number.isFinite(timestamp) || !field || !Number.isFinite(reading)) continue;
    if (!hourly.has(timestamp)) hourly.set(timestamp, { timestamp });
    hourly.get(timestamp)[field] = reading;
  }
  const [lat, lng] = position?.split(/\s+/).map(Number) || [];
  return {
    point: Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null,
    rows: [...hourly.values()].sort((a, b) => a.timestamp - b.timestamp)
  };
}

async function loadForecast(place, centerMap = false) {
  ice.weatherIntent += 1;
  ice.forecastController?.abort();
  const controller = new AbortController();
  ice.forecastController = controller;
  ice.forecastLocation = place;
  ice.forecastData = null;
  ice.gpsWeatherStatus = '';
  ice.weatherStatus = 'weatherLoading';
  renderWeather();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(weatherUrl(place), { signal: controller.signal });
    const xml = await response.text();
    if (ice.forecastController !== controller) return;
    if (!response.ok) {
      ice.weatherStatus = place.kind === 'place' && response.status === 400 && /No locations found/i.test(xml)
        ? 'weatherNoPlace' : 'weatherError';
      return;
    }
    const parsed = parseForecast(xml);
    parsed.rows = parsed.rows.filter(row => [row.temperature, row.wind, row.feels, row.gusts].some(Number.isFinite));
    if (!parsed.rows.some(row => Math.abs(row.timestamp - Date.now()) <= 3600000)) {
      ice.weatherStatus = 'weatherOutside';
      return;
    }
    ice.forecastData = parsed.rows;
    ice.weatherStatus = '';
    if (centerMap) {
      ice.mapFocus = place.kind === 'gps' ? place : parsed.point;
      if (ice.map && ice.mapFocus) ice.map.setView(ice.mapFocus, 12);
    }
  } catch {
    if (ice.forecastController === controller) ice.weatherStatus = 'weatherError';
  } finally {
    clearTimeout(timeout);
    if (ice.forecastController === controller) renderWeather();
  }
}

function renderIceScore() {
  byId('ice-target').value = ice.target;
  const result = ice.forecastData && iceForecast(ice.forecastData, ice.target);
  byId('ice-rating').hidden = !ice.forecastData;
  byId('ice-score-info').hidden = !result;
  const gauge = byId('ice-gauge');
  gauge.hidden = !result;
  if (!result) {
    gauge.update(null, '');
    byId('ice-reason').textContent = t('incomplete');
    return;
  }
  const { row, dp, dt, factors, score, best, hours } = result;
  const time = stamp => formatTime(stamp, { hour: '2-digit', minute: '2-digit' });
  gauge.update(score, localized(['Kalakeli / 100', 'Rating / 100']));
  const reasons = factors.slice(-2).map(key => t(key));
  byId('ice-reason').textContent = reasons.join(' · ');
  const change = value => value == null ? '' : ` (3 h: ${value > 0 ? '+' : ''}${formatNumber(value)})`;
  byId('ice-factors').textContent = [
    ...factors.map(key => t(key)), `${formatNumber(row.pressure)} hPa${change(dp)}`,
    `${formatNumber(row.temperature)} °C${change(dt)}`, `${formatNumber(row.wind)} m/s`,
    `${t('clouds')} ${formatNumber(row.cloud, 0)} %`
  ].join(' · ');
  byId('ice-best').textContent = best ? `${t('bestTime')} ${time(best.start)}–${time(best.end)}` : '';
  byId('ice-hours').replaceChildren(...hours.map(hour =>
    element('li', '', `${time(hour.row.timestamp)} · ${hour.score}/100`)));
  return row;
}

function renderWeather() {
  const rated = renderIceScore();
  byId('ice-search-status').textContent = t(ice.gpsWeatherStatus);
  byId('ice-weather-status').textContent = t(ice.weatherStatus);
  byId('ice-forecast-head').hidden = !ice.forecastLocation;
  byId('ice-forecast-place').textContent = ice.forecastLocation?.name
    || (ice.forecastLocation ? t(ice.forecastLocation.kind === 'gps' ? 'localGps' : 'mapPoint') : '');
  byId('ice-refresh').disabled = ice.weatherStatus === 'weatherLoading';
  const view = byId('ice-forecast');
  view.hidden = !ice.forecastData;
  if (!ice.forecastData) return;
  const future = ice.forecastData.filter(row => row.timestamp >= Date.now() - 3600000);
  const first = rated || future[0];
  if (!first || first.timestamp > Date.now() + 3600000) {
    view.hidden = true;
    byId('ice-weather-status').textContent = t('weatherOutside');
    return;
  }
  const temp = value => Number.isFinite(value) ? `${formatNumber(value, 0)} °C` : '—';
  const speed = value => Number.isFinite(value) ? `${formatNumber(value)} m/s` : '—';
  const time = timestamp => formatTime(timestamp, { hour: '2-digit', minute: '2-digit' });
  const info = element('p', 'ice-muted ice-weather-time', `${t('weatherValid')} ${time(first.timestamp)}`);
  const values = element('dl', 'ice-weather-now');
  for (const [key, reading] of [
    ['temperature', temp(first.temperature)], ['feels', temp(first.feels)],
    ['wind', speed(first.wind)], ['gusts', speed(first.gusts)]
  ]) {
    const stat = element('div');
    stat.append(element('dt', '', t(key)), element('dd', '', reading));
    values.append(stat);
  }
  const next = element('ul', 'ice-weather-days');
  for (const row of future.filter((_, index) => index > 0 && index % 3 === 0).slice(0, 4)) {
    const item = element('li');
    item.append(
      element('strong', '', time(row.timestamp)),
      element('span', '', temp(row.temperature)),
      element('span', '', `${t('gusts')} ${speed(row.gusts)}`)
    );
    next.append(item);
  }
  view.replaceChildren(info, values);
  if (first.rise && first.set) {
    view.append(element('p', 'ice-muted ice-weather-sun', `${t('daylight')} ${time(first.rise)}–${time(first.set)}`));
  }
  view.append(next);
}

export { loadForecast, renderWeather };
