import { fetchEmodnet, emodnetSpots } from './emodnet.js';
import { contourSamples, contourBreaks, areaSpots, soundingSpots } from './samples.js';
import { INLAND_MANIFEST, MAX_CONTOURS, MAX_AREAS, MAX_SOUNDINGS, depth, inlandTileCache, META } from './settings.js';
import { discoverTraficom, fetchWfsLayer } from './wfs.js';

async function inlandManifest() {
  if (!depth.inlandManifestPromise) {
    depth.inlandManifestPromise = fetch(INLAND_MANIFEST, { cache: 'force-cache' })
      .then(response => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
      })
      .catch(() => null);
  }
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

async function inlandTile(key) {
  if (inlandTileCache.has(key)) return inlandTileCache.get(key);
  const promise = fetch(`/inland-depth/tiles/${encodeURIComponent(key)}.json`, { cache: 'force-cache' })
    .then(response => response.ok ? response.json() : { spots: [] })
    .then(data => Array.isArray(data.spots) ? data.spots : [])
    .catch(() => []);
  inlandTileCache.set(key, promise);
  return promise;
}

async function loadInland(bounds) {
  const manifest = await inlandManifest();
  if (!manifest || !Array.isArray(manifest.tiles)) return [];
  const allowed = new Set(manifest.tiles);
  const keys = inlandKeys(bounds, manifest).filter(key => allowed.has(key));
  const spots = (await Promise.all(keys.map(inlandTile))).flat();
  return spots
    .filter(spot => spot && spot.lat >= bounds.south && spot.lat <= bounds.north && spot.lon >= bounds.west && spot.lon <= bounds.east)
    .map(spot => {
      const kind = META[spot.kind] ? spot.kind : 'shallow_edge';
      const low = Number(spot.minDepth);
      const high = Number(spot.maxDepth);
      const name = spot.name ? `${spot.name} · ${META[kind].fi}` : META[kind].fi;
      return {
        type: 'syke-depth',
        id: spot.id || `syke-${spot.lat}-${spot.lon}`,
        lat: Number(spot.lat),
        lon: Number(spot.lon),
        tags: { name },
        _fastDepthStructure: true,
        _depthType: kind,
        _baseScore: Number(spot.score) || Math.min(92, META[kind].score),
        _depth: Number.isFinite(low) ? low : null,
        _otherDepth: Number.isFinite(high) ? high : null,
        _depthDataset: 'syke',
        _sourceUrl: manifest.sourceUrl || 'https://www.avoindata.fi/data/fi/dataset/jarvien-ja-jokien-syvyysaineisto'
      };
    });
}

async function loadTraficom(bounds, discovered) {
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
    specs.map(([, layer, count]) => fetchWfsLayer(layer, bounds, count, discovered.formats))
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

async function loadDepth(bounds) {
  const [discovered, inland] = await Promise.all([
    discoverTraficom(),
    loadInland(bounds).catch(() => [])
  ]);
  const traficom = await loadTraficom(bounds, discovered);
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
      emodnet = await fetchEmodnet(bounds);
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
    inlandSpots: inland.length,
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
    items: [...traficomItems, ...emodnetItems, ...inland],
    failed: marineFailed,
    diag
  };
}

export { loadDepth };
