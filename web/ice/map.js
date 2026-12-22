import { actions } from './actions.js';
import { byId, finland, ice, lakeWms, depthZoom, t, formatNumber, coordinateText } from './session.js';

function mountMap() {
  if (ice.map) return;
  const L = window.L;
  if (!L) {
    byId('ice-add-hole').disabled = true;
    byId('ice-map-weather').disabled = true;
    for (const id of ['ice-locate', 'ice-navigate', 'ice-shores', 'ice-save-shore']) byId(id).disabled = true;
    byId('ice-depth-layer').disabled = true;
    byId('ice-expand-map').disabled = true;
    renderMapStatus();
    return;
  }
  const lastHole = ice.state.holes[0];
  const focus = ice.mapFocus || lastHole;
  ice.map = L.map('ice-map', { scrollWheelZoom: false, zoomControl: false }).setView(focus ? [focus.lat, focus.lng] : finland, focus ? 13 : 6);
  L.control.zoom({ zoomInTitle: 'Lähennä', zoomOutTitle: 'Loitonna' }).addTo(ice.map);
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, crossOrigin: true,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });
  let loads = 0;
  let errors = 0;
  tiles.on('loading', () => { loads = 0; errors = 0; });
  tiles.on('tileload', () => { loads += 1; });
  tiles.on('tileerror', () => { errors += 1; });
  tiles.on('load', () => {
    ice.tileFailed = errors > 0 && loads === 0;
    renderMapStatus();
  });
  tiles.addTo(ice.map);
  ice.pinLayer = L.layerGroup().addTo(ice.map);
  ice.shoreLayer = L.layerGroup().addTo(ice.map);
  ice.locationLayer = L.layerGroup().addTo(ice.map);
  const wms = { format: 'image/png', transparent: true, minZoom: depthZoom, opacity: .8, zIndex: 2, noWrap: true };
  ice.depthLayers = {
    lakes: L.tileLayer.wms(lakeWms, {
      ...wms, maxNativeZoom: 14, maxZoom: 19, layers: 'EL.Syvyysalue,EL.ContourLine,EL.SpotElevation',
      attribution: '<a href="https://ckan.ymparisto.fi/dataset/jarvien-ja-jokien-syvyysaineisto">Syke · CC BY 4.0</a>'
    }),
    sea: L.tileLayer.wms('https://ows.emodnet-bathymetry.eu/wms', {
      ...wms, opacity: .64, maxNativeZoom: 15, maxZoom: 19, layers: 'mean_multicolour,contours',
      attribution: '<a href="https://emodnet.ec.europa.eu/en/bathymetry">EMODnet Bathymetry</a>'
    })
  };
  for (const layer of Object.values(ice.depthLayers)) {
    layer.on('loading tileerror', event => {
      if (!ice.map.hasLayer(layer)) return;
      ice.depthTilesFailed = event.type === 'tileerror';
      renderDepthStatus();
    });
  }
  ice.map.on('moveend resize', () => {
    updateMapCoordinates();
    resetDepthReadout();
    renderDepthStatus();
  });
  setDepthLayer();
  ice.map.on('click', ({ latlng }) => ice.map.panTo(latlng, { animate: false }));
  updateMapCoordinates();
  actions.renderMapPins();
}

function expandMap(expanded) {
  document.body.classList.toggle('ice-map-expanded', expanded);
  byId('ice-expand-map').setAttribute('aria-pressed', String(expanded));
  ice.map?.invalidateSize({ pan: false });
  byId('ice-expand-map').textContent = t(expanded ? 'mapCollapse' : 'mapExpand');
}

function resetDepthReadout() {
  ice.depthRequest?.abort();
  ice.depthRequest = null;
  byId('ice-depth-reading').textContent = '';
}

function setDepthLayer() {
  if (!ice.map) return;
  resetDepthReadout();
  ice.depthTilesFailed = false;
  const selected = byId('ice-depth-layer').value;
  for (const [key, layer] of Object.entries(ice.depthLayers)) {
    if (key === selected) layer.addTo(ice.map);
    else layer.remove();
  }
  renderDepthStatus();
}

function renderDepthStatus() {
  const selected = byId('ice-depth-layer').value;
  const ready = Boolean(ice.map && ice.map.getZoom() >= depthZoom);
  byId('ice-depth-check').hidden = selected !== 'lakes' || !ready;
  const key = !ice.map || selected === 'base' ? '' : !ready ? 'depthZoom'
    : ice.depthTilesFailed ? 'depthError' : selected === 'lakes' ? 'lakeDepthNote' : 'seaDepthNote';
  byId('ice-depth-status').textContent = t(key);
}

async function checkLakeDepth() {
  resetDepthReadout();
  const request = new AbortController();
  ice.depthRequest = request;
  const display = byId('ice-depth-reading');
  const { lat, lng } = mapCenter();
  // Keep the feature-info request within the published layer’s visible scale.
  const gap = .004;
  const params = new URLSearchParams({
    service: 'WMS', version: '1.1.1', request: 'GetFeatureInfo',
    layers: 'EL.Syvyysalue', query_layers: 'EL.Syvyysalue', styles: '', srs: 'EPSG:4326',
    format: 'image/png', info_format: 'application/json', feature_count: '1',
    bbox: [lng - gap, lat - gap, lng + gap, lat + gap].join(','),
    width: '101', height: '101', x: '50', y: '50'
  });
  display.textContent = t('depthLoading');
  const timeout = setTimeout(() => request.abort(), 9000);
  try {
    const response = await fetch(`${lakeWms}?${params}`, { signal: request.signal });
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    if (ice.depthRequest !== request) return;
    const value = String(data.features?.[0]?.properties?.syvyysvali_m || '');
    const match = /^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/.exec(value);
    display.textContent = match
      ? `${t('depthAtPoint')} ${formatNumber(Number(match[1].replace(',', '.')))}–${formatNumber(Number(match[2].replace(',', '.')))} m`
      : t('depthEmpty');
  } catch {
    if (ice.depthRequest === request) display.textContent = t('depthError');
  } finally {
    clearTimeout(timeout);
  }
}

function renderMapStatus() {
  const status = ice.gpsMapStatus || (!window.L ? 'mapUnavailable' : ice.tileFailed ? 'mapTilesMissing' : '');
  byId('ice-map-status').textContent = t(status);
}

function mapCenter() {
  return ice.map.wrapLatLng(ice.map.containerPointToLatLng(ice.map.getSize().divideBy(2)));
}

function updateMapCoordinates() {
  byId('ice-coordinates').textContent = coordinateText(mapCenter());
}

export { mountMap, expandMap, setDepthLayer, renderDepthStatus, checkLakeDepth, renderMapStatus, mapCenter, updateMapCoordinates };
