import { actions } from '../actions.js';
import { classifyPotentialSpot, potentialElementLatLng } from './classifier.js';
import { chart } from './instance.js';
import { distance, expanded, inside } from './depth/geometry.js';
import { scoreCandidates } from './model.js';
import { potentialQualityThreshold, selectSpots } from './ranking.js';
import { renderPotentialResults, togglePotentialResultsPanel } from './results.js';
import { POTENTIAL_SPOT_DATA_URL, POTENTIAL_SPOT_MIN_ZOOM, FINLAND_DATA_BOUNDS, spotsState as state,
  potentialSpotMarkersById, potentialSpotStatus } from './state.js';
import { applyPotentialWeatherFromCache, fetchSpotWeather } from './weather.js';
import { spSel } from '../places/select.js';
import { selection } from '../state.js';

const layers = new Map();
let active, weatherTimer, retryTimer, refreshTimer, paintTimer;
const species = () => document.getElementById('potentialSpotSpecies')?.value || 'all';
const current = view => active === view && !view.controller.signal.aborted && state.potentialSpotsWanted;
const covers = (outer, inner) => outer.south <= inner.south && outer.north >= inner.north
  && outer.west <= inner.west && outer.east >= inner.east;

async function loadNational() {
  if (!state.potentialSpotDataPromise) {
    state.potentialSpotDataPromise = (async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await fetch(POTENTIAL_SPOT_DATA_URL, {
            cache: attempt ? 'reload' : 'default', signal: AbortSignal.timeout(6000)
          });
          if (!response.ok) throw new Error(String(response.status));
          const data = await response.json();
          if (!Array.isArray(data?.spots) || !data.spots.length) throw new Error('Empty spot list');
          return data.spots;
        } catch (error) {
          if (attempt) throw error;
        }
      }
    })().catch(error => {
      state.potentialSpotDataPromise = null;
      throw error;
    });
  }
  return { items: await state.potentialSpotDataPromise };
}

function sources(zoom) {
  const list = [['base', loadNational]];
  if (zoom < 10) return list;
  const provider = (module, fn, layer) => async (bounds, signal) => {
    const api = await window.ensureMapAnalysisModules(module);
    signal.throwIfAborted();
    return api[fn](bounds, signal, layer);
  };
  list.push(['inland', provider('depth-structures', 'loadInland')]);
  list.push(['marine', provider('depth-structures', 'loadMarine')]);
  list.push(['bottom', provider('gtk-substrate', 'loadSubstrate')]);
  for (const id of [75,76,77,78]) list.push(['habitat'+id, provider('gtk-habitats', 'loadHabitat', id)]);
  if (zoom >= 11) list.push(['osm', provider('fishing-structures', 'loadStructures')]);
  return list;
}

// A close zoom can legitimately contain no mapped point. Offer a deliberate
// jump to a nearby mapped place instead of filling the gap with a made-up pin.
function nearestMapped(view) {
  const centre = chart.seaChartMap.getCenter();
  let nearest = null, metres = 30000;
  for (const el of layers.get('base')?.items || []) {
    if (!el) continue;
    const point = potentialElementLatLng(el);
    if (!point || inside(point, view.bounds)) continue;
    const d = distance(point, { lat: centre.lat, lon: centre.lng });
    if (d < metres && classifyPotentialSpot(el)) {
      nearest = point;
      metres = d;
    }
  }
  return nearest && { ...nearest, metres };
}

function readLayers(view) {
  // Ranking thresholds, weather and failed layers do not alter the underlying
  // structures. Rebuild only for new data, another fish, language or viewport.
  const key = species() + '/' + selection.currentLang;
  if (view.modelKey === key) return view.structures;
  const elements = [];
  for (const [key] of view.sources) {
    const layer = layers.get(key);
    if (!layer) continue;
    for (const el of layer.items) {
      if (el && (el._shore || inside(potentialElementLatLng(el), view.context))) elements.push(el);
    }
  }
  state.potentialSpotLastElements = elements;
  const scored = scoreCandidates(elements, view.bounds, species(), selection.currentLang === 'fi');
  state.nearest = !scored.length && layers.has('base') ? nearestMapped(view) : null;
  view.modelKey = key;
  view.structures = scored;
  view.runners = scored.slice().sort((a,b) => b.structureScore - a.structureScore).slice(0,20);
  return scored;
}

function renderPotentialSpotMarkers() {
  const view = active;
  if (!view || !current(view)) return;
  const spots = readLayers(view);
  applyPotentialWeatherFromCache(spots, species());
  state.potentialSpotLastSpots = spots;
  const visible = actions.drawPotentialSpotMarkers(spots);
  clearTimeout(weatherTimer);
  if (!spots.length || view.weatherBusy || view.weatherFailed || view.batches >= 3) return;
  const targets = visible && !potentialQualityThreshold() ? visible : selectSpots(spots, chart.seaChartMap);
  const missing = [...targets, ...view.runners].filter(spot => !spot.liveWeather);
  if (!missing.length) return;
  weatherTimer = setTimeout(async () => {
    if (!current(view)) return;
    state.weatherLoading = view.weatherBusy = true;
    view.batches++;
    actions.drawPotentialSpotMarkers(state.potentialSpotLastSpots, true);
    try {
      await fetchSpotWeather(missing, view.controller.signal);
    } catch {
      if (!current(view)) return;
      view.weatherFailed = true;
      state.failures.add('weather');
    }
    if (!current(view)) return;
    state.weatherLoading = view.weatherBusy = false;
    renderPotentialSpotMarkers();
  }, 350);
}

function repaint() {
  clearTimeout(paintTimer);
  paintTimer = setTimeout(() => {
    if (!active || !current(active)) return;
    if (active.modelKey) actions.drawPotentialSpotMarkers(state.potentialSpotLastSpots, true);
    else renderPotentialSpotMarkers();
  }, 40);
}

// Each provider owns only its own slice. A failed request never overwrites
// useful cached records or a successful response from another provider.
async function requestLayer(view, key, load) {
  const signal = AbortSignal.any([view.controller.signal, AbortSignal.timeout(31000)]);
  try {
    const result = await Promise.race([
      load(view.query, signal),
      new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }))
    ]);
    if (!current(view)) return;
    if (result.partial) state.failures.add(key);
    if (!result.partial || result.items.length) {
      const previous = layers.get(key);
      if (key === 'base' || result.items.length || previous?.items.length) view.modelKey = null;
      layers.set(key, { ...result, bounds: view.query, zoom: view.zoom });
    }
  } catch {
    if (current(view)) state.failures.add(key);
  } finally {
    if (current(view)) {
      state.pending--;
      repaint();
      if (!state.pending && state.failures.size && !view.retried) {
        retryTimer = setTimeout(() => {
          if (current(view)) updatePotentialSpots(true);
        }, 4000);
      }
    }
  }
}

function cancelView() {
  active?.controller.abort();
  active = null;
  clearTimeout(state.potentialSpotUpdateTimer);
  clearTimeout(weatherTimer);
  clearTimeout(paintTimer);
  clearTimeout(retryTimer);
  clearTimeout(refreshTimer);
  state.weatherLoading = false;
}

function clearResults() {
  state.potentialSpotLayerGroup?.clearLayers();
  potentialSpotMarkersById.clear();
  state.visibleSpots = [];
  state.potentialSpotLastSpots = [];
  state.potentialSpotLastElements = [];
  state.pending = 0;
  state.nearest = null;
  const jump = document.getElementById('potentialSpotNearest');
  if (jump) jump.hidden = true;
  state.failures.clear();
  renderPotentialResults([]);
  togglePotentialResultsPanel(false);
  const retry = document.getElementById('potentialSpotRetry');
  if (retry) retry.hidden = true;
}

function updatePotentialSpots(retried = false) {
  const map = chart.seaChartMap;
  if (!map || !state.potentialSpotLayerGroup || !state.potentialSpotsWanted) return;
  cancelView();
  const zoom = map.getZoom();
  if (zoom < POTENTIAL_SPOT_MIN_ZOOM) {
    clearResults();
    potentialSpotStatus('Lähennä karttaa nähdäksesi kalapaikat.', 'Zoom in to see fishing spots.');
    return;
  }
  const b = map.getBounds();
  const bounds = {
    west: Math.max(b.getWest(), FINLAND_DATA_BOUNDS.west), south: Math.max(b.getSouth(), FINLAND_DATA_BOUNDS.south),
    east: Math.min(b.getEast(), FINLAND_DATA_BOUNDS.east), north: Math.min(b.getNorth(), FINLAND_DATA_BOUNDS.north)
  };
  if (bounds.west >= bounds.east || bounds.south >= bounds.north) {
    clearResults();
    potentialSpotStatus('Siirrä kartta Suomen alueelle.', 'Move the map to Finland.');
    return;
  }
  const query = expanded(b, 0.28);
  const context = { south: bounds.south-.002, north: bounds.north+.002, east: bounds.east+.006, west: bounds.west-.006 };
  // Retain a neighbourhood even when the entire viewport is less than 200 m across.
  if (zoom >= 12) {
    query.south = Math.min(query.south, context.south-.001);
    query.north = Math.max(query.north, context.north+.001);
    query.east = Math.max(query.east, context.east+.002);
    query.west = Math.min(query.west, context.west-.002);
  }
  const view = active = { controller: new AbortController(), bounds, context, query, zoom,
    sources: sources(zoom), retried, batches: 0 };
  const missing = view.sources.filter(([key]) => {
    const layer = layers.get(key);
    if (!layer || layer.partial || state.failures.has(key)) return true;
    if (key === 'base') return false;
    return !covers(layer.bounds, context) || (key !== 'inland' && Math.abs(zoom-layer.zoom) >= 2);
  });
  state.failures.clear();
  state.pending = missing.length;
  renderPotentialSpotMarkers();
  for (const [key, load] of missing) requestLayer(view, key, load);
  refreshTimer = setTimeout(() => {
    if (current(view) && !document.hidden) updatePotentialSpots();
  }, 610000);
}

function schedulePotentialSpotUpdate() {
  if (!state.potentialSpotsWanted) return;
  cancelView();
  state.potentialSpotUpdateTimer = setTimeout(updatePotentialSpots, 160);
}

function togglePotentialSpots(show) {
  state.potentialSpotsWanted = show;
  const panel = document.getElementById('potentialSpotPanel');
  if (panel) panel.hidden = !show;
  if (!show) {
    cancelView();
    clearResults();
    return;
  }
  const select = document.getElementById('potentialSpotSpecies');
  if (select && !select.dataset.initialized) {
    if (select.querySelector(`option[value="${spSel.value}"]`)) select.value = spSel.value;
    select.dataset.initialized = '1';
  }
  updatePotentialSpots();
}

window.addEventListener('online', () => {
  if (document.querySelector('#merikartta.active')) updatePotentialSpots();
});

function updatePotentialSpotLanguage(){
  const fi=selection.currentLang==='fi';
  const toggleLabel=document.getElementById('potentialSpotsToggleLabel');
  const speciesLabel=document.getElementById('potentialSpotSpeciesLabel');
  if (toggleLabel) toggleLabel.textContent=fi?'🎣 Parhaat kalapaikat':'🎣 Best fishing spots';
  if (speciesLabel) speciesLabel.textContent=fi?'Kalalaji':'Species';
  const select=document.getElementById('potentialSpotSpecies');
  if (select) {
    const value=select.value||'all';
    const options=fi
      ? [['all','Kaikki'],['ahven','Ahven'],['hauki','Hauki'],['kuha','Kuha'],['taimen','Taimen / lohi'],['siika','Siika']]
      : [['all','All'],['ahven','Perch'],['hauki','Pike'],['kuha','Zander'],['taimen','Trout / salmon'],['siika','Whitefish']];
    select.innerHTML=options.map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
    select.value=options.some(([id])=>id===value)?value:'all';
  }
  const qualityLabel=document.getElementById('potentialSpotQualityLabel');
  const quality=document.getElementById('potentialSpotQuality');
  if (qualityLabel) qualityLabel.textContent=fi?'Näytä':'Show';
  if (quality) {
    const value=quality.value||'0';
    quality.innerHTML=(fi
      ? [['0','Alueen parhaat'],['60','Hyvät 60+'],['75','Vahvat 75+']]
      : [['0','Best in view'],['60','Good 60+'],['75','Strong 75+']])
      .map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
    quality.value=value;
  }
  const retry = document.getElementById('potentialSpotRetry');
  if (retry) retry.textContent = fi ? 'Yritä uudelleen' : 'Retry';
  const legend=document.getElementById('potentialMiniLegend');
  if (legend) legend.innerHTML=fi
    ? '<span><i class="potential-legend-dot" style="background:#2f6f73"></i> 75+ vahva</span><span><i class="potential-legend-dot" style="background:#22634e"></i> 60–74 hyvä</span><span><i class="potential-legend-dot" style="background:#4b6269"></i> tutkittava</span><span><i class="potential-legend-dot" style="background:#fff;border:2px solid #2f6f73"></i> valkoinen kehä = sääennuste mukana</span>'
    : '<span><i class="potential-legend-dot" style="background:#2f6f73"></i> 75+ strong</span><span><i class="potential-legend-dot" style="background:#22634e"></i> 60–74 good</span><span><i class="potential-legend-dot" style="background:#4b6269"></i> investigate</span><span><i class="potential-legend-dot" style="background:#fff;border:2px solid #2f6f73"></i> white ring = forecast included</span>';
  const resultsTitle=document.getElementById('potentialResultsTitle');
  const resultsClose=document.getElementById('potentialResultsClose');
  if (resultsTitle) resultsTitle.textContent=fi?'Parhaat paikat':'Top spots';
  if (resultsClose) resultsClose.setAttribute('aria-label',fi?'Sulje lista':'Close list');
  const resultsPanel=document.getElementById('potentialResultsPanel');
  togglePotentialResultsPanel(resultsPanel ? !resultsPanel.hidden : false);
  if (state.potentialSpotsWanted) schedulePotentialSpotUpdate();
  else potentialSpotStatus('Kalapaikat näkyvät kartan alueelta.','Fishing spots within the map area.');
}

export { cancelView, renderPotentialSpotMarkers, updatePotentialSpots, schedulePotentialSpotUpdate, togglePotentialSpots, updatePotentialSpotLanguage };
