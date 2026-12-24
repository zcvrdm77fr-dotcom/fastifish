import { distance } from './geometry.js';
import { depthElement } from './samples.js';
import { API_BASE, EMODNET_SOURCE } from './settings.js';

async function fetchEmodnet(bounds, signal) {
  const url = new URL(`${API_BASE}/api/depth/emodnet`);
  url.searchParams.set('west', bounds.west.toFixed(6));
  url.searchParams.set('south', bounds.south.toFixed(6));
  url.searchParams.set('east', bounds.east.toFixed(6));
  url.searchParams.set('north', bounds.north.toFixed(6));
  url.searchParams.set('rows', '5');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { signal: AbortSignal.any([signal, controller.signal]), credentials: 'include' });
    if (!response.ok) throw new Error(`FastFishing depth API HTTP ${response.status}`);
    const data = await response.json();
    // Older deployments returned positive terrain elevations as depth. Never mix versions.
    if (data.depthConvention !== 'negative-dtm-to-depth-v1') throw Error('Unsupported depth convention');
    if (!Array.isArray(data.samples)) throw new Error('FastFishing depth API: samples puuttuu');
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

function emodnetSpots(samples) {
  const groups = new Map();
  for (const raw of samples || []) {
    if (raw?.depth == null || raw.depth === '') continue;
    const depth = Number(raw.depth);
    const lat = Number(raw?.lat);
    const lon = Number(raw?.lon);
    if (!Number.isFinite(depth) || !Number.isFinite(lat) || !Number.isFinite(lon) || depth < 0 || depth > 200) continue;
    const profile = String(raw.profile || 'profile');
    if (!groups.has(profile)) groups.set(profile, []);
    groups.get(profile).push({ profile, index: Number(raw.index) || 0, depth, lat, lon });
  }

  const candidates = [];
  const seen = new Set();
  for (const points of groups.values()) {
    points.sort((a, b) => a.index - b.index);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      if (b.index - a.index > 2) continue;
      const metres = distance(a, b);
      if (metres < 35 || metres > 420) continue;
      const depthDifference = Math.abs(a.depth - b.depth);
      const shallow = Math.min(a.depth, b.depth);
      const deep = Math.max(a.depth, b.depth);
      let kind = null;
      let baseScore = 0;

      if (depthDifference >= 5 && metres <= 240) {
        kind = 'steep_break';
        baseScore = 84;
      } else if (shallow <= 3.5 && deep >= 5 && metres <= 360) {
        kind = 'shallow_edge';
        baseScore = 82;
      } else if (depthDifference >= 3 && metres <= 320) {
        kind = shallow <= 6 ? 'shallow_edge' : 'depth_break';
        baseScore = shallow <= 6 ? 80 : 79;
      } else if (shallow >= 6 && depthDifference >= 4 && metres <= 380) {
        kind = 'deep_edge';
        baseScore = 77;
      }

      if (kind) {
        const middle = { lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 };
        const dedupe = `${kind}:${Math.round(middle.lat * 1700)}:${Math.round(middle.lon * 1700)}`;
        if (!seen.has(dedupe)) {
          seen.add(dedupe);
          candidates.push(depthElement(kind, middle, {
            id: `em-${a.profile}-${a.index}`,
            depth: shallow,
            otherDepth: deep,
            gradient: depthDifference / metres,
            baseScore,
            dataset: 'emodnet',
            resolution: 115,
            sourceUrl: EMODNET_SOURCE
          }));
        }
      }

      if (i % 4 === 0 && a.depth >= 0.8 && a.depth <= 3.5 && b.depth <= 4.5) {
        const flatKey = `flat:${Math.round(a.lat * 1500)}:${Math.round(a.lon * 1500)}`;
        if (!seen.has(flatKey)) {
          seen.add(flatKey);
          candidates.push(depthElement('pike_flat', a, {
            id: `em-flat-${a.profile}-${a.index}`,
            depth: a.depth,
            baseScore: 75,
            dataset: 'emodnet',
            resolution: 115,
            sourceUrl: EMODNET_SOURCE
          }));
        }
      }
    }
  }

  return candidates
    .sort((a, b) => (b._baseScore + b._gradient * 25) - (a._baseScore + a._gradient * 25))
    .slice(0, 110);
}

export { fetchEmodnet, emodnetSpots };
