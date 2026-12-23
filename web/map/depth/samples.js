import { distance, average, polygonAnchor } from './geometry.js';
import { TRAFICOM_SOURCE, MAX_SOUNDINGS, MAX_SAMPLES, META } from './settings.js';

function geometryParts(geometry) {
  if (!geometry) return [];
  const coordinates = geometry.coordinates;
  if (geometry.type === 'Point') return [[coordinates]];
  if (geometry.type === 'MultiPoint') return coordinates.map(point => [point]);
  if (geometry.type === 'LineString') return [coordinates];
  if (geometry.type === 'MultiLineString' || geometry.type === 'Polygon') return coordinates;
  if (geometry.type === 'MultiPolygon') return coordinates.flat();
  return [];
}

function pointFromCoordinates(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const lon = Number(coordinates[0]);
  const lat = Number(coordinates[1]);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

function featureCenter(feature) {
  const points = [];
  for (const part of geometryParts(feature.geometry)) {
    for (const coordinates of part) {
      const point = pointFromCoordinates(coordinates);
      if (point) points.push(point);
      if (points.length > 500) break;
    }
  }
  return average(points);
}

function numericProperty(properties, exact, patterns) {
  for (const expected of exact) {
    const key = Object.keys(properties || {}).find(value => value.toLowerCase() === expected.toLowerCase());
    if (key) {
      const number = Number(String(properties[key]).replace(',', '.'));
      if (Number.isFinite(number)) return number;
    }
  }
  for (const [key, value] of Object.entries(properties || {})) {
    if (!patterns.some(pattern => pattern.test(key))) continue;
    const number = Number(String(value).replace(',', '.'));
    if (Number.isFinite(number)) return number;
  }
  return null;
}

function contourDepth(properties) {
  const value = numericProperty(
    properties,
    ['VALDCO', 'DEPTH', 'SYVYYS', 'SYVYYS_M', 'ARVO', 'Z'],
    [/valdco/i, /depth/i, /syv/i, /contour.*val/i]
  );
  return value != null && value >= 0 && value <= 500 ? value : null;
}

function soundingDepth(properties) {
  const value = numericProperty(
    properties,
    ['VALSOU', 'DEPTH', 'SYVYYS', 'SYVYYS_M'],
    [/valsou/i, /sound.*depth/i, /depth/i, /syv/i]
  );
  return value != null && value >= 0 && value <= 500 ? value : null;
}

function depthRange(properties) {
  let min = numericProperty(properties, ['DRVAL1', 'MINDEPTH', 'SYVYYS_MIN'], [/drval1/i, /min.*depth/i, /syv.*min/i]);
  let max = numericProperty(properties, ['DRVAL2', 'MAXDEPTH', 'SYVYYS_MAX'], [/drval2/i, /max.*depth/i, /syv.*max/i]);
  if (min == null && max == null) {
    const depth = contourDepth(properties);
    if (depth != null) {
      min = 0;
      max = depth;
    }
  }
  if (min == null && max != null) min = 0;
  if (max == null && min != null) max = min;
  return min != null && max != null ? { min: Math.min(min, max), max: Math.max(min, max) } : null;
}

function sampleContour(part, depth, id) {
  const points = part.map(pointFromCoordinates).filter(Boolean);
  if (points.length < 2) return [];
  const out = [];
  const spacing = depth <= 6 ? 115 : depth <= 12 ? 165 : 230;
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = distance(a, b);
    if (!length) continue;
    let position = Math.max(spacing - carry, 0);
    while (position <= length && out.length < 90) {
      const t = position / length;
      out.push({
        lat: a.lat + (b.lat - a.lat) * t,
        lon: a.lon + (b.lon - a.lon) * t,
        depth,
        source: id
      });
      position += spacing;
    }
    carry = (carry + length) % spacing;
  }
  if (!out.length) out.push({ ...points[Math.floor(points.length / 2)], depth, source: id });
  return out;
}

function contourSamples(features) {
  const out = [];
  for (let i = 0; i < features.length && out.length < MAX_SAMPLES; i++) {
    const depth = contourDepth(features[i].properties || {});
    if (depth == null) continue;
    for (const part of geometryParts(features[i].geometry)) {
      out.push(...sampleContour(part, depth, features[i].id || i));
      if (out.length >= MAX_SAMPLES) break;
    }
  }
  return out.slice(0, MAX_SAMPLES);
}

function depthElement(kind, point, options = {}) {
  const firstDepth = Number.isFinite(options.depth) ? options.depth : null;
  const secondDepth = Number.isFinite(options.otherDepth) ? options.otherDepth : null;
  const label = firstDepth != null && secondDepth != null
    ? `${Math.min(firstDepth, secondDepth).toFixed(1)}–${Math.max(firstDepth, secondDepth).toFixed(1)} m`
    : firstDepth != null ? `${firstDepth.toFixed(1)} m` : '';
  const prefix = options.dataset === 'emodnet' ? 'EMODnet ~115 m · ' : '';
  return {
    type: 'depth',
    id: `depth-${options.dataset || "traficom"}-${kind}-${point.lat.toFixed(5)}-${point.lon.toFixed(5)}`,
    lat: point.lat,
    lon: point.lon,
    tags: { name: `${prefix}${META[kind].fi}${label ? ` ${label}` : ''}` },
    _fastDepthStructure: true,
    _depthType: kind,
    _isArea: options.id?.startsWith('area-'),
    _gradient: options.gradient || 0,
    _depth: firstDepth,
    _otherDepth: secondDepth,
    _baseScore: Number.isFinite(options.baseScore) ? options.baseScore : null,
    _depthDataset: options.dataset || 'traficom',
    _depthResolution: options.resolution || null,
    _sourceUrl: options.sourceUrl || TRAFICOM_SOURCE
  };
}

function contourBreaks(samples) {
  const cellSize = 0.0022;
  const grid = new Map();
  samples.forEach((sample, index) => {
    const key = `${Math.floor(sample.lat / cellSize)},${Math.floor(sample.lon / cellSize)}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(index);
  });

  const out = [];
  const seen = new Set();
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const cy = Math.floor(a.lat / cellSize);
    const cx = Math.floor(a.lon / cellSize);
    let best = null;
    for (let y = -2; y <= 2; y++) {
      for (let x = -2; x <= 2; x++) {
        for (const j of grid.get(`${cy + y},${cx + x}`) || []) {
          if (j <= i) continue;
          const b = samples[j];
          const depthDifference = Math.abs(a.depth - b.depth);
          if (depthDifference < 2.5 || a.source === b.source) continue;
          const metres = distance(a, b);
          if (metres < 18 || metres > 230) continue;
          const gradient = depthDifference / metres;
          if (!best || gradient > best.gradient) best = { b, depthDifference, metres, gradient };
        }
      }
    }
    if (!best) continue;
    const shallow = Math.min(a.depth, best.b.depth);
    const deep = Math.max(a.depth, best.b.depth);
    let kind = null;
    if (best.depthDifference >= 5 && best.metres <= 120) kind = 'steep_break';
    else if (best.depthDifference >= 3 && best.metres <= 180) kind = shallow <= 6 ? 'shallow_edge' : 'depth_break';
    else if (shallow <= 3.5 && deep >= 5) kind = 'shallow_edge';
    else if (shallow >= 6 && best.depthDifference >= 4) kind = 'deep_edge';
    if (!kind) continue;
    const middle = { lat: (a.lat + best.b.lat) / 2, lon: (a.lon + best.b.lon) / 2 };
    const dedupe = `${kind}:${Math.round(middle.lat * 2500)}:${Math.round(middle.lon * 2500)}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    out.push(depthElement(kind, middle, {
      id: `${i}-${Math.round(shallow * 10)}-${Math.round(deep * 10)}`,
      depth: shallow,
      otherDepth: deep,
      gradient: best.gradient
    }));
  }
  return out.sort((a, b) => b._gradient - a._gradient).slice(0, 180);
}

function areaSpots(features) {
  const out = [];
  const seen = new Set();
  for (let i = 0; i < features.length; i++) {
    const range = depthRange(features[i].properties || {});
    const center = polygonAnchor(features[i].geometry);
    if (!range || !center) continue;
    let kind = null;
    if (range.max <= 3.5) kind = 'pike_flat';
    else if (range.min <= 3.5 && range.max <= 6.5) kind = 'shallow_edge';
    else if (range.min >= 6 && range.max >= 10) kind = 'deep_edge';
    if (!kind) continue;
    const dedupe = `${kind}:${Math.round(center.lat * 1800)}:${Math.round(center.lon * 1800)}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    out.push(depthElement(kind, center, { id: `area-${i}`, depth: range.min, otherDepth: range.max }));
    if (out.length >= 100) break;
  }
  return out;
}

function soundingSpots(features) {
  const points = [];
  for (let i = 0; i < features.length && points.length < MAX_SOUNDINGS; i++) {
    const depth = soundingDepth(features[i].properties || {});
    const center = featureCenter(features[i]);
    if (depth != null && center) points.push({ ...center, depth });
  }
  const out = [];
  const seen = new Set();
  for (let i = 0; i < points.length; i++) {
    let best = null;
    for (let j = i + 1; j < Math.min(points.length, i + 90); j++) {
      const depthDifference = Math.abs(points[i].depth - points[j].depth);
      if (depthDifference < 3.5) continue;
      const metres = distance(points[i], points[j]);
      if (metres < 18 || metres > 160) continue;
      const gradient = depthDifference / metres;
      if (!best || gradient > best.gradient) best = { point: points[j], gradient };
    }
    if (!best) continue;
    const middle = {
      lat: (points[i].lat + best.point.lat) / 2,
      lon: (points[i].lon + best.point.lon) / 2
    };
    const dedupe = `${Math.round(middle.lat * 2200)}:${Math.round(middle.lon * 2200)}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    out.push(depthElement('sounding_break', middle, {
      id: `s-${i}`,
      depth: Math.min(points[i].depth, best.point.depth),
      otherDepth: Math.max(points[i].depth, best.point.depth),
      gradient: best.gradient
    }));
  }
  return out.sort((a, b) => b._gradient - a._gradient).slice(0, 60);
}

export { contourSamples, depthElement, contourBreaks, areaSpots, soundingSpots };
