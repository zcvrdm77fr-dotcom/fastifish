import { fetchEmodnet, emodnetSpots } from './emodnet.js';
import { contourSamples, contourBreaks, areaSpots, soundingSpots } from './samples.js';
import { INLAND_MANIFEST, MAX_CONTOURS, MAX_AREAS, MAX_SOUNDINGS, depth, inlandTileCache, META } from './settings.js';
import { discoverTraficom, fetchWfsLayer } from './wfs.js';

// Shared requests have their own deadline. A single pan must not poison the cache.
async function localData(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

function inlandManifest() {
  depth.inlandManifestPromise ??= localData(INLAND_MANIFEST)
    .then(data => {
      if (!Array.isArray(data?.tiles) || !(data.tileSizeDegrees > 0)) throw new Error('Invalid tile index');
      return data;
    }).catch(error => {
      depth.inlandManifestPromise = null;
      throw error;
    });
  return depth.inlandManifestPromise;
}

function inlandKeys(bounds, manifest) {
  const size = Number(manifest?.tileSizeDegrees) || 2;
  const keys = [];
  for (let lat = Math.floor(bounds.south / size) * size; lat <= Math.floor(bounds.north / size) * size; lat += size) {
    for (let lon = Math.floor(bounds.west / size) * size; lon <= Math.floor(bounds.east / size) * size; lon += size) {
      keys.push(`${lat}_${lon}`);
    }
  }
  return keys;
}

function inlandTile(key) {
  if (inlandTileCache.has(key)) return inlandTileCache.get(key);
  const promise = localData(`/inland-depth/tiles/${encodeURIComponent(key)}.json`)
    .then(data => {
      if (!Array.isArray(data?.spots)) throw new Error('Missing lake data');
      return data.spots;
    }).catch(error => {
      inlandTileCache.delete(key);
      throw error;
    });
  if (inlandTileCache.size >= 8) inlandTileCache.delete(inlandTileCache.keys().next().value);
  inlandTileCache.set(key, promise);
  return promise;
}

export async function loadInland(bounds, signal) {
  const manifest = await inlandManifest();
  signal.throwIfAborted();
  const allowed = new Set(manifest.tiles);
  const keys = inlandKeys(bounds, manifest).filter(key => allowed.has(key));
  const results = await Promise.allSettled(keys.map(inlandTile));
  signal.throwIfAborted();
  const spots = results.filter(r => r.status === 'fulfilled').flatMap(r => r.value);
  const items = spots
    .filter(spot => spot && spot.lat >= bounds.south && spot.lat <= bounds.north && spot.lon >= bounds.west && spot.lon <= bounds.east)
    .map(spot => {
      const kind = META[spot.kind] ? spot.kind : 'shallow_edge';
      const low = spot.minDepth;
      const high = spot.maxDepth;
      const name = spot.name || '';
      return {
        type: 'syke-depth',
        id: spot.id || `syke-${spot.lat}-${spot.lon}`,
        lat: Number(spot.lat),
        lon: Number(spot.lon),
        tags: { name },
        _fastDepthStructure: true,
        _depthType: kind,
        _areaM2: spot.areaM2,
        _depth: Number.isFinite(low) ? low : null,
        _otherDepth: Number.isFinite(high) ? high : null,
        _depthDataset: 'syke',
        _sourceUrl: manifest.sourceUrl || 'https://www.avoindata.fi/data/fi/dataset/jarvien-ja-jokien-syvyysaineisto'
      };
    });
  return { items, partial: results.some(r => r.status === 'rejected') };
}

async function loadTraficom(bounds, discovered, signal) {
  if (!discovered.available) {
    return {
      contourFeatures: [], areaFeatures: [], soundingFeatures: [], errors: [], attempts: [], available: false
    };
  }

  const specs = [
    ['contour', discovered.contour, MAX_CONTOURS],
    ['area', discovered.area, MAX_AREAS],
    ['sounding', discovered.sounding, MAX_SOUNDINGS]
  ].filter(([, layer]) => layer);
  const settled = await Promise.allSettled(
    specs.map(([, layer, count]) => fetchWfsLayer(layer, bounds, count, discovered.formats, signal))
  );
  const output = { contourFeatures: [], areaFeatures: [], soundingFeatures: [], errors: [], attempts: [], available: true };
  settled.forEach((result, index) => {
    const [key, layer] = specs[index];
    if (result.status === 'fulfilled') {
      output[`${key}Features`] = result.value.features || [];
      if (result.value.attempt) output.attempts.push(result.value.attempt);
    } else {
      output.errors.push({ layer, attempts: result.reason?.attempts || [result.reason?.message || 'WFS-virhe'] });
    }
  });
  return output;
}

async function loadDepth(bounds, signal) {
  const discovered = await discoverTraficom();
  signal.throwIfAborted();
  const traficom = await loadTraficom(bounds, discovered, signal);
  signal.throwIfAborted();
  const samples = contourSamples(traficom.contourFeatures);
  const breaks = contourBreaks(samples);
  const areas = areaSpots(traficom.areaFeatures);
  const sounding = breaks.length < 20 ? soundingSpots(traficom.soundingFeatures) : [];
  const traficomItems = [...breaks, ...areas, ...sounding];
  const traficomFeatureCount = traficom.contourFeatures.length + traficom.areaFeatures.length + traficom.soundingFeatures.length;

  let fallbackReason = null;
  if (!discovered.available) fallbackReason = 'layers_missing';
  else if (traficom.errors.length && traficomFeatureCount === 0) fallbackReason = 'wfs_failed';
  else if (traficomFeatureCount === 0) fallbackReason = 'no_data';

  let emodnet = null;
  let emodnetError = null;
  let emodnetItems = [];
  if (fallbackReason) {
    try {
      emodnet = await fetchEmodnet(bounds, signal);
      emodnetItems = emodnetSpots(emodnet.samples);
    } catch (error) {
      emodnetError = error?.name === 'AbortError' ? 'timeout' : (error?.message || 'EMODnet fallback failed');
    }
  }

  const marineFailed = Boolean(fallbackReason && emodnetError);
  const diag = {
    source: emodnet ? 'emodnet' : (traficomFeatureCount ? 'traficom' : 'none'),
    fallbackReason,
    contours: traficom.contourFeatures.length,
    samples: samples.length,
    depthAreas: traficom.areaFeatures.length,
    soundings: traficom.soundingFeatures.length,
    breaks: breaks.length,
    areaSpots: areas.length,
    soundingSpots: sounding.length,
    emodnetSamples: Array.isArray(emodnet?.samples) ? emodnet.samples.length : 0,
    emodnetSpots: emodnetItems.length,
    emodnetProfilesFailed: Number(emodnet?.profilesFailed) || 0,
    emodnetError,
    layers: {
      contour: discovered.contour,
      area: discovered.area,
      sounding: discovered.sounding
    },
    capabilitiesVersion: discovered.capabilitiesVersion,
    capabilitiesErrors: discovered.capabilitiesErrors || [],
    wfsErrors: traficom.errors,
    wfsAttempts: traficom.attempts,
    marineFailed,
    marineEmpty: !marineFailed && traficomFeatureCount === 0 && !emodnetItems.length
  };

  return {
    items: [...traficomItems, ...emodnetItems],
    failed: marineFailed,
    diag
  };
}

export { loadDepth };
