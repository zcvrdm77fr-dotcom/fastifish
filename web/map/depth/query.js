import { fetchEmodnet, emodnetSpots } from './emodnet.js';
import { INLAND_MANIFEST, depth, inlandTileCache, META } from './settings.js';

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

// Only use the reviewed marine grid. WFS discovery must not opt users into new chart licences.
export async function loadDepth(bounds, signal) {
  signal.throwIfAborted();
  try {
    const {samples, profilesFailed} = await fetchEmodnet(bounds, signal);
    signal.throwIfAborted();
    const items = emodnetSpots(samples);
    return {
      items, failed:false,
      diag:{
        source:'emodnet', emodnetSamples:samples.length, emodnetSpots:items.length,
        emodnetProfilesFailed:Number(profilesFailed)||0, marineFailed:false, marineEmpty:!items.length
      }
    };
  } catch (error) {
    signal.throwIfAborted();
    return {
      items:[], failed:true,
      diag:{source:'none', marineFailed:true, marineEmpty:false, emodnetError:error.message}
    };
  }
}
