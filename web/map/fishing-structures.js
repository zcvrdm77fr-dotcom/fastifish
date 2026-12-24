import { distance, polygonAnchor } from './depth/geometry.js';

const endpoints = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

function overpassQuery(b, hazardsOnly) {
  if (hazardsOnly) return `[out:json][timeout:9][bbox:${b.south},${b.west},${b.north},${b.east}];
    (nw["natural"~"^(shoal|reef)$"];nw["seamark:type"~"^(rock|reef)$"];nw["seamark:rock:water_level"];);out body geom 600;`;
  // "out center" loses the shoreline, "out geom" returns node coordinates and way geometry.
  return `[out:json][timeout:9][bbox:${b.south},${b.west},${b.north},${b.east}];
    (nw["natural"~"^(shoal|reef)$"];nw["seamark:type"~"^(rock|reef)$"];nw["seamark:rock:water_level"];
     way["place"="islet"];nw["wetland"="reedbed"];);out body geom 600;`;
}

function osmKind(tags) {
  if (tags.wetland === 'reedbed') return 'reedbed';
  if (tags.natural === 'shoal') return 'shoal';
  if (tags.natural === 'reef' || tags['seamark:type'] === 'reef') return 'reef';
  if (tags['seamark:type'] === 'rock' || tags['seamark:rock:water_level']) return 'rock';
  if (tags.place === 'islet') return 'islet_edge';
  return null;
}

function normalize(el, hazardsOnly) {
  const tags = el.tags || {};
  const kind = osmKind(tags);
  if (!kind || el.id == null || (!hazardsOnly && (tags.fishing === 'no' || ['private','no'].includes(tags.access)))) return null;
  const line = (el.geometry || []).filter(p => Number.isFinite(p?.lat) && Number.isFinite(p.lon));
  const closed = line.length > 3 && distance(line[0], line.at(-1)) < 1;
  let point;
  if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) point = { lat: el.lat, lon: el.lon };
  else if (closed && !['reedbed','islet_edge'].includes(kind)) {
    point = polygonAnchor({ type: 'Polygon', coordinates: [line.map(p => [p.lon, p.lat])] });
  } else point = line[Math.floor(line.length / 2)];
  if (!point) return null;
  const element = {
    ...point, type: el.type, id: el.id, tags, _structureType: kind,
    _sourceUrl: `https://www.openstreetmap.org/${encodeURIComponent(el.type)}/${encodeURIComponent(el.id)}`
  };
  // No guessed offshore offset. Reeds and islets can only support an existing water feature.
  if (kind === 'reedbed' || kind === 'islet_edge') {
    element._shore = line.length ? line : [point];
    element._closed = closed;
  }
  return element;
}

export async function loadStructures(bounds, signal, hazardsOnly = false) {
  for (const endpoint of endpoints) {
    signal.throwIfAborted();
    try {
      const url = endpoint + '?data=' + encodeURIComponent(overpassQuery(bounds, hazardsOnly));
      const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
      if (!response.ok) throw new Error(`Overpass ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data?.elements) || (data.remark && !data.elements.length)) throw new Error('OSM incomplete');
      return { items: data.elements.map(el=>normalize(el,hazardsOnly)).filter(Boolean), partial: Boolean(data.remark) || data.elements.length>=600 };
    } catch (error) {
      if (signal.aborted || endpoint === endpoints.at(-1)) throw error;
    }
  }
}
