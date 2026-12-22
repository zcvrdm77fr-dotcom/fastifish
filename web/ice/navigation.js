import { actions } from './actions.js';
import { renderMapStatus, mapCenter } from './map.js';
import { byId, ice, t, element, button, formatNumber } from './session.js';

// Suunta pohjoisesta myötäpäivään. Viiva ei ota kantaa maastoon tai jäähän.
function bearing(from, to) {
  const rad = Math.PI / 180;
  const delta = (to.lng - from.lng) * rad;
  const a = from.lat * rad;
  const b = to.lat * rad;
  const y = Math.sin(delta) * Math.cos(b);
  const x = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(delta);
  return Math.round(Math.atan2(y, x) / rad + 360) % 360;
}

function stopNavigation() {
  ice.navigationId++;
  if (ice.watchId != null) navigator.geolocation.clearWatch(ice.watchId);
  ice.watchId = null;
  ice.locationLayer?.clearLayers();
  ice.bearingLine = ice.track = null;
  byId('ice-navigate').hidden = false;
  byId('ice-locate').disabled = !window.L;
  byId('ice-stop').hidden = byId('ice-trip').hidden = true;
  byId('ice-distance').textContent = '';
  ice.gpsMapStatus = '';
  renderMapStatus();
}

function locate(destination = null) {
  if (!ice.map) return;
  stopNavigation();
  const id = ice.navigationId;
  const L = window.L;
  let fix, accuracy, last;
  const fail = error => {
    if (ice.navigationId !== id) return;
    // Katkos ei saa näyttää vanhaa sijaintia tai piirtää suoraa jälkeä aukon yli.
    if (destination && (error?.code === 2 || error?.code === 3)) {
      ice.locationLayer.clearLayers();
      fix = accuracy = last = ice.track = ice.bearingLine = null;
      byId('ice-distance').textContent = '';
      byId('ice-trip').hidden = true;
      ice.gpsMapStatus = 'gpsWaiting';
    } else {
      stopNavigation();
      ice.gpsMapStatus = 'gpsError';
    }
    renderMapStatus();
  };
  if (!navigator.geolocation) return fail();
  ice.gpsMapStatus = 'gpsLoading';
  renderMapStatus();
  byId('ice-navigate').hidden = Boolean(destination);
  byId('ice-locate').disabled = Boolean(destination);
  byId('ice-stop').hidden = !destination;
  const goal = destination && L.latLng(destination.lat, destination.lng);
  const update = ({ coords }) => {
    if (ice.navigationId !== id) return;
    ice.gpsMapStatus = '';
    renderMapStatus();
    const here = L.latLng(coords.latitude, coords.longitude);
    if (!fix) {
      accuracy = L.circle(here, { radius: coords.accuracy, color: '#155489', weight: 1, interactive: false }).addTo(ice.locationLayer);
      fix = L.circleMarker(here, { radius: 9, color: '#f0faff', fillColor: '#0751b5', fillOpacity: 1, interactive: false }).addTo(ice.locationLayer);
      if (goal) {
        ice.track = L.polyline([here], { color: '#0751b5', weight: 5, interactive: false }).addTo(ice.locationLayer);
        ice.bearingLine = L.polyline([here, goal], { color: '#582479', weight: 4, dashArray: '9 9', interactive: false }).addTo(ice.locationLayer);
        L.circleMarker(goal, { radius: 11, color: '#582479', weight: 4, interactive: false }).addTo(ice.locationLayer);
        ice.map.fitBounds([here, goal], { padding: [40, 40], maxZoom: 17, animate: false });
      } else {
        ice.map.setView(here, Math.max(15, ice.map.getZoom()), { animate: false });
      }
    }
    fix.setLatLng(here);
    accuracy.setLatLng(here).setRadius(coords.accuracy);
    if (!goal) {
      byId('ice-map-status').textContent = `${t('locate')} · ${t('precision')} ±${Math.ceil(coords.accuracy)} m`;
      return;
    }
    if (!last || here.distanceTo(last) >= 3) {
      if (last) ice.track.addLatLng(here);
      last = here;
    }
    ice.bearingLine.setLatLngs([here, goal]);
    const metres = here.distanceTo(goal);
    const distance = metres < 1000 ? `${formatNumber(metres, 0)} m` : `${formatNumber(metres / 1000, 2)} km`;
    const direction = metres > coords.accuracy ? ` · ${bearing(here, goal)}°` : '';
    byId('ice-trip').hidden = false;
    byId('ice-distance').textContent = `${t('distance')} ${distance}${direction} · ${t('precision')} ±${Math.ceil(coords.accuracy)} m`;
  };
  const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 };
  if (goal) ice.watchId = navigator.geolocation.watchPosition(update, fail, options);
  else navigator.geolocation.getCurrentPosition(update, fail, options);
  byId('ice-map').focus();
}

// Hae vain erikseen pyydetyn alueen rannat. Mukaan ei oteta veneluiskia,
// yksityisalueita tai avovesikartan paikkapisteitä.
async function findShores() {
  if (!ice.map) return;
  const center = mapCenter();
  const around = `(around:3000,${center.lat.toFixed(3)},${center.lng.toFixed(3)})`;
  const query = `[out:json][timeout:10];(nwr["natural"="beach"]${around};nwr["leisure"="beach_resort"]${around};);out center 60;`;
  ice.shoreRequest?.abort();
  const request = new AbortController();
  ice.shoreRequest = request;
  const timer = setTimeout(() => request.abort(), 13000);
  const status = byId('ice-shore-status');
  const control = byId('ice-shores');
  status.textContent = t('shoreLoading');
  control.disabled = true;
  ice.shoreLayer.clearLayers();
  try {
    const response = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query), { signal: request.signal });
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    if (request !== ice.shoreRequest) return;
    const L = window.L;
    const points = [];
    for (const item of data.elements) {
      const tags = item.tags || {};
      if (tags.natural !== 'beach' && tags.leisure !== 'beach_resort') continue;
      if (tags.access && !['public', 'yes', 'permissive'].includes(tags.access)) continue;
      if (tags.foot === 'no' || tags.boat || tags['seamark:type'] || tags.leisure === 'slipway') continue;
      const { lat, lon } = item.center || item;
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || center.distanceTo([lat, lon]) > 3000) continue;
      const name = String(tags.name || t('shore')).slice(0, 48);
      const point = { lat, lng: lon, name, shore: true };
      const popup = element('div', 'ice-shore-popup');
      popup.append(element('strong', '', name), button(t('navigate'), () => { ice.map.closePopup(); locate(point); }),
        button(t('saveShore'), () => actions.openHole(point)));
      const icon = L.divIcon({ className: 'ice-map-pin ice-shore-pin', html: 'R', iconSize: [44, 44] });
      L.marker([lat, lon], { icon, title: name }).addTo(ice.shoreLayer).bindPopup(popup);
      points.push([lat, lon]);
    }
    status.textContent = t(points.length ? 'shoreFound' : 'noShore');
    if (points.length) {
      ice.map.fitBounds([center, ...points], { maxZoom: 16, padding: [35, 35] });
      byId('ice-map').focus();
    }
  } catch {
    if (request === ice.shoreRequest) status.textContent = t('shoreError');
  } finally {
    clearTimeout(timer);
    if (request === ice.shoreRequest) control.disabled = false;
  }
}

export { stopNavigation, locate, findShores };
