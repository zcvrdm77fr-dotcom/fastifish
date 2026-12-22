import { promptAction } from '../ui/prompt.js';
import { actions } from './actions.js';
import { updateLanguage, showPanel, updateConnection } from './controls.js';
import { syncGear } from './gear.js';
import { renderMapPins, renderHoles, nextHoleName, openHole, selectGuide, renderCatches, openCatch, fieldNumber, upsert } from './journal.js';
import { requestPosition } from './location.js';
import { expandMap, setDepthLayer, checkLakeDepth, renderMapStatus, mapCenter, updateMapCoordinates } from './map.js';
import { stopNavigation, locate, findShores } from './navigation.js';
import { byId, stateKey, holeDialog, catchDialog, ice, storageBlocked, t, readState, updateState } from './session.js';
import { loadForecast, renderWeather } from './weather.js';

Object.assign(actions, { renderMapPins, openHole });

function announce(key) {
  const message = byId('ice-announcement');
  message.textContent = t(key);
  clearTimeout(ice.announcementTimer);
  ice.announcementTimer = setTimeout(() => { message.textContent = ''; }, 3800);
}

byId('ice-hole-form').addEventListener('submit', event => {
  event.preventDefault();
  const thickness = fieldNumber('ice-hole-thickness');
  const item = {
    id: ice.draftHole.id || crypto.randomUUID(),
    name: byId('ice-hole-name').value.trim() || nextHoleName(),
    shore: Boolean(ice.draftHole.shore),
    lat: ice.draftHole.lat,
    lng: ice.draftHole.lng,
    depth: fieldNumber('ice-hole-depth'),
    thickness,
    measuredAt: thickness == null ? null : thickness === ice.draftHole.thickness ? ice.draftHole.measuredAt : Date.now(),
    notes: byId('ice-hole-notes').value.trim()
  };
  updateState(latest => ({
    ...latest,
    holes: upsert(latest.holes, item),
    catches: latest.catches.map(entry => entry.holeId === item.id ? { ...entry, holeName: item.name } : entry)
  }));
  holeDialog.close();
  renderHoles();
  renderCatches();
  announce(item.shore ? 'savedShore' : 'savedHole');
  if (ice.draftHole.id) byId('ice-holes-title').focus();
});

byId('ice-catch-form').addEventListener('submit', event => {
  event.preventDefault();
  const holeId = byId('ice-catch-hole').value;
  const item = {
    id: ice.draftCatch.id || crypto.randomUUID(),
    species: byId('ice-catch-species').value,
    date: byId('ice-catch-date').value,
    count: fieldNumber('ice-catch-count'),
    length: fieldNumber('ice-catch-length'),
    holeId,
    holeName: ice.state.holes.find(hole => hole.id === holeId)?.name || (holeId ? ice.draftCatch.holeName : ''),
    lure: byId('ice-catch-lure').value.trim(),
    notes: byId('ice-catch-notes').value.trim(),
    createdAt: ice.draftCatch.createdAt ?? Date.now()
  };
  updateState(latest => ({ ...latest, catches: upsert(latest.catches, item) }));
  catchDialog.close();
  renderCatches();
  announce('savedCatch');
  if (ice.draftCatch.id) byId('ice-journal-title').focus();
});

byId('ice-delete-hole').addEventListener('click', async () => {
  if (!await promptAction(t(ice.draftHole.shore ? 'confirmShore' : 'confirmHole'))) return;
  updateState(latest => ({ ...latest, holes: latest.holes.filter(hole => hole.id !== ice.draftHole.id) }));
  holeDialog.close();
  renderHoles();
  renderCatches();
  announce(ice.draftHole.shore ? 'removedShore' : 'removedHole');
  byId('ice-holes-title').focus();
});

byId('ice-delete-catch').addEventListener('click', async () => {
  if (!await promptAction(t('confirmCatch'))) return;
  updateState(latest => ({ ...latest, catches: latest.catches.filter(item => item.id !== ice.draftCatch.id) }));
  catchDialog.close();
  renderCatches();
  announce('removedCatch');
  byId('ice-journal-title').focus();
});

document.querySelectorAll('[data-close]').forEach(node => node.addEventListener('click', () => node.closest('dialog').close()));
byId('ice-locate').addEventListener('click', () => locate());
byId('ice-navigate').addEventListener('click', () => { if (ice.map) locate(mapCenter()); });
byId('ice-stop').addEventListener('click', stopNavigation);
window.addEventListener('pagehide', stopNavigation);
byId('ice-save-shore').addEventListener('click', () => { if (ice.map) openHole({ ...mapCenter(), shore: true }); });
byId('ice-shores').addEventListener('click', findShores);
byId('ice-add-hole').addEventListener('click', () => {
  if (!ice.map) return;
  updateMapCoordinates();
  openHole(mapCenter());
});
byId('ice-quick-catch').addEventListener('click', () => openCatch());
byId('ice-add-catch').addEventListener('click', () => openCatch());
byId('ice-hole-gps').addEventListener('click', event => requestPosition(event.currentTarget, status => {
  ice.gpsMapStatus = status;
  renderMapStatus();
}, point => {
  if (ice.map) ice.map.setView(point, Math.max(ice.map.getZoom(), 15), { animate: false });
  if (document.body.dataset.iceView === 'kartta' && !holeDialog.open && !catchDialog.open) openHole(point);
}));

byId('ice-search').addEventListener('submit', event => {
  event.preventDefault();
  const name = byId('ice-query').value.trim();
  if (name.length >= 2) loadForecast({ kind: 'place', name }, true);
});
byId('ice-target').addEventListener('change', event => selectGuide(event.target.value));
// Avattu sivu ei saa jäädä näyttämään edellisen ennustetunnin pisteitä.
setInterval(() => { if (!document.hidden && ice.forecastData) renderWeather(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && ice.forecastData) renderWeather(); });
byId('ice-refresh').addEventListener('click', () => loadForecast(ice.forecastLocation, true));
byId('ice-weather-gps').addEventListener('click', event => {
  const intent = ++ice.weatherIntent;
  requestPosition(event.currentTarget, status => {
    if (ice.weatherIntent !== intent) return;
    ice.gpsWeatherStatus = status;
    renderWeather();
  }, point => {
    if (ice.weatherIntent === intent) loadForecast({ kind: 'gps', ...point }, true);
  });
});
byId('ice-map-weather').addEventListener('click', () => {
  if (!ice.map) return;
  location.hash = 'suunnittele';
  loadForecast({ kind: 'map', ...mapCenter() });
});
byId('ice-depth-layer').addEventListener('change', setDepthLayer);
byId('ice-depth-check').addEventListener('click', checkLakeDepth);
byId('ice-expand-map').addEventListener('click', () => expandMap(!document.body.classList.contains('ice-map-expanded')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('ice-map-expanded') && !holeDialog.open && !catchDialog.open) expandMap(false);
});
byId('ice-reset-gear').addEventListener('click', () => {
  updateState(latest => ({ ...latest, gear: [] }));
  syncGear();
  byId('ice-gear').querySelector('input').focus();
});
byId('ice-language').addEventListener('click', () => {
  ice.language = ice.language === 'fi' ? 'en' : 'fi';
  try { localStorage.setItem('user_language', ice.language); } catch {}
  updateLanguage();
});
window.addEventListener('storage', event => {
  if ((event.key === stateKey || event.key === null) && !storageBlocked) {
    ice.state = readState();
    syncGear();
    renderHoles();
    renderCatches();
  }
});
window.addEventListener('hashchange', () => showPanel(true));
window.addEventListener('online', updateConnection);
window.addEventListener('offline', updateConnection);

document.body.classList.add('ice-enhanced');
showPanel(Boolean(location.hash));
updateLanguage();
updateConnection();
delete document.documentElement.dataset.iceStart;
delete document.documentElement.dataset.entry;
