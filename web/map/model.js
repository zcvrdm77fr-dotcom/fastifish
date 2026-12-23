import { classifyPotentialSpot, potentialElementLatLng } from './classifier.js';
import { distance, inside, clamp } from './depth/geometry.js';

// Relative habitat priors, not observed catch rates. One family can contribute
// only once, even when the same reef occurs in multiple maps or hundreds of cells.
const types = {
  known: ['mapped', 55], rapids: ['flow', 58], pool: ['flow', 59], strait: ['flow', 46],
  shoal: ['relief', 58], rock: ['relief', 47], reef: ['relief', 58], reef_env: ['relief', 48],
  sandbank: ['relief', 55], sandbank_env: ['relief', 46],
  rocky_bottom: ['bottom', 55], coarse_bottom: ['bottom', 51], mixed_bottom: ['bottom', 49],
  pike_flat: ['depth', 49], shallow_edge: ['depth', 55], deep_edge: ['depth', 54],
  depth_break: ['depth', 59], steep_break: ['depth', 60], sounding_break: ['depth', 56]
};

const affinity = {
  hauki: { pike_flat: 9, shallow_edge: 8, deep_edge: -4, strait: 3, reedbed: 7, rapids: -12 },
  kuha: { pike_flat: -10, depth_break: 9, deep_edge: 9, steep_break: 8, shallow_edge: 5, reedbed: 1 },
  ahven: { reef: 7, rock: 5, rocky_bottom: 7, shoal: 7, shallow_edge: 7, reedbed: 4 },
  siika: { sandbank: 9, coarse_bottom: 8, rocky_bottom: 6, pike_flat: -8, reedbed: 0 },
  taimen: { rapids: 9, pool: 8, reef: 7, rocky_bottom: 7, pike_flat: -10, reedbed: 0 }
};

function speciesFit(spot, species) {
  if (!affinity[species] || !spot.species.length) return 0;
  return affinity[species][spot.typeKey] ?? (spot.species.includes(species) ? 4 : -9);
}

function seasonalFit(spot, species, month) {
  if (!affinity[species]) return 0;
  const summer = month >= 6 && month <= 8;
  const shallow = ['pike_flat','shallow_edge','shoal','sandbank'].includes(spot.typeKey);
  const deep = ['deep_edge','depth_break','steep_break','sounding_break'].includes(spot.typeKey);
  if (summer && deep && ['kuha','ahven','hauki'].includes(species)) return 3;
  if (summer && shallow && ['hauki','taimen','siika'].includes(species)) return -3;
  if (month >= 4 && month <= 5 && shallow && ['hauki','ahven','siika'].includes(species)) return 4;
  if ((month >= 10 || month <= 3) && deep && ['ahven','kuha'].includes(species)) return 3;
  return 0;
}

function precision(el, spot) {
  let value = 0;
  if (el._depthDataset === 'emodnet' || el._gtkScale === '1:250 000') value -= 6;
  if (Number.isFinite(el._confidence)) value += el._confidence <= 3 ? -4 : el._confidence >= 8 ? 2 : 0;
  if (spot.area) {
    // Broad depth classes describe areas, not surveyed points. Penalize imprecise anchors.
    const radius = Math.sqrt((el._areaM2 || 0) / Math.PI);
    value -= 1 + Math.min(7, Math.floor(radius / 65));
  }
  if (el._habitatType) value -= 2;
  return value;
}

function depthFit(el, spot, species) {
  if (!spot.depths?.length) return 0;
  const [low, high = low] = spot.depths;
  const gradient = Number.isFinite(el._gradient) ? el._gradient : 0;
  let points = spot.area ? 0 : Math.min(5, Math.round(gradient * 70));
  if (high < 0.8) points -= 6;
  if (spot.area && low === 0 && high < 2) points -= 3;
  if (spot.area && low >= 10) points -= Math.min(8, Math.floor(low / 4));
  if (species === 'hauki') points += low <= 3 && high >= 1 ? 3 : low >= 7 ? -6 : 0;
  if (species === 'kuha') points += high >= 5 && low <= 10 ? 3 : high < 2 ? -5 : 0;
  if (species === 'ahven' && low <= 6 && high >= 2) points += 2;
  if (low > 18) points -= 7;
  return points;
}

// Distance to the actual edge, including the middle of long segments.
// Negative distance means the candidate is inside a reed or island polygon.
function shoreDistance(point, shore) {
  const scale = 111320 * Math.cos(point.lat * Math.PI / 180);
  const line = shore._shore;
  let prev = line[0], within = false, nearest = Infinity, bearing;
  for (const p of line) {
    if ((prev.lat > point.lat) !== (p.lat > point.lat)
      && point.lon < prev.lon + (p.lon - prev.lon) * (point.lat - prev.lat) / (p.lat - prev.lat)) within = !within;
    const dx = (p.lon - prev.lon) * scale, dy = (p.lat - prev.lat) * 111320;
    const x = (prev.lon - point.lon) * scale, y = (prev.lat - point.lat) * 111320;
    const t = clamp(-(x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const d = Math.hypot(x + t * dx, y + t * dy);
    if (d < nearest) {
      nearest = d;
      bearing = Math.atan2(x + t * dx, y + t * dy) * 180 / Math.PI;
    }
    prev = p;
  }
  return { metres: shore._closed && within ? -1 : nearest, bearing };
}

function prepareShore(el) {
  let south = Infinity, west = Infinity, north = -Infinity, east = -Infinity;
  for (const p of el._shore) {
    south = Math.min(south, p.lat); north = Math.max(north, p.lat);
    west = Math.min(west, p.lon); east = Math.max(east, p.lon);
  }
  return { el, bounds: { south: south-.0013, north: north+.0013, west: west-.004, east: east+.004 } };
}

function nearby(spot, grid, shores, species, fi) {
  const support = new Map();
  function add(family, label, metres, weight, bearing) {
    if (weight <= 0 || (support.get(family)?.weight || 0) >= weight) return;
    support.set(family, { family, label, metres: Math.round(metres), weight, bearing });
  }
  for (const { el, bounds } of shores) {
    if (!inside(spot, bounds)) continue;
    const { metres, bearing } = shoreDistance(spot, el);
    if (metres < 0) return null;
    if (metres > 130) continue;
    const reeds = el._structureType === 'reedbed';
    const weight = reeds ? (affinity[species]?.reedbed ?? 4) : 4;
    add('shore', reeds ? (fi ? 'Kaislikon reuna' : 'Reeds') : (fi ? 'Luodon reuna' : 'Islet'),
      metres, Math.round(weight * (1 - metres / 190)), bearing);
  }
  const row = Math.floor(spot.lat * 160), col = Math.floor(spot.lon * 160);
  for (let y = row - 1; y <= row + 1; y++) {
    for (let x = col - 1; x <= col + 1; x++) {
      for (const other of grid.get(`${y}:${x}`) || []) {
        if (spot.family === other.family) {
          // A second depth class on the SAME lake can suggest a transition.
          // Repeated samples within one band never count as additional support.
          if (!spot.lakeId || spot.lakeId !== other.lakeId || !spot.depths.length || !other.depths.length) continue;
          const change = Math.abs(spot.midDepth - other.midDepth);
          if (change < 2) continue;
          const metres = distance(spot, other);
          if (metres > 180) continue;
          const strength = Math.min(9, change * 1.6) * (1 - metres / 240);
          const label = (fi ? 'Viereinen syvyysalue ' : 'Adjacent depth range ') + other.depths.join('–') + ' m';
          add('transition', label, metres, Math.round(strength));
          continue;
        }
        if (other.fit < 0 || (spot.lakeId && other.source.startsWith('GTK'))
          || (other.lakeId && spot.source.startsWith('GTK'))) continue;
        const d = distance(spot, other);
        if (d > 180) continue;
        const strength = { depth: 9, bottom: 7, flow: 5, relief: 7, mapped: 2 }[other.family];
        const weight = Math.round(strength * (1 - d / 240) * (other.precision < 0 ? 0.65 : 1));
        add(other.family, other.kind, d, weight);
      }
    }
  }
  return [...support.values()].sort((a, b) => b.weight - a.weight || a.label.localeCompare(b.label)).slice(0, 2);
}

export function scoreCandidates(elements, bounds, species, fi = true, month = new Date().getMonth()+1) {
  const grid = new Map(), shores = [], candidates = [], seen = new Set();
  for (const el of elements) {
    if (!el) continue;
    if (el._shore?.length) { shores.push(prepareShore(el)); continue; }
    const point = potentialElementLatLng(el);
    if (!Number.isFinite(point?.lat) || !Number.isFinite(point.lon)) continue;
    const spot = classifyPotentialSpot(el, fi);
    if (!spot || !types[spot.typeKey] || seen.has(spot.id)) continue;
    seen.add(spot.id);
    if (el._depthDataset === 'syke') {
      spot.lakeId = /^syke-([0-9.]+)-\d+$/.exec(spot.id)?.[1];
      spot.midDepth = (spot.depths[0] + spot.depths.at(-1)) / 2;
    }
    [spot.family, spot.base] = types[spot.typeKey];
    spot.fit = speciesFit(spot, species);
    spot.season = seasonalFit(spot, species, month);
    spot.precision = precision(el, spot);
    spot.depthFit = depthFit(el, spot, species);
    const key = `${Math.floor(spot.lat * 160)}:${Math.floor(spot.lon * 160)}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(spot);
    if (inside(spot, bounds)) candidates.push(spot);
  }
  const output = [];
  for (const spot of candidates) {
    spot.support = nearby(spot, grid, shores, species, fi);
    if (!spot.support) continue;
    spot.extra = (spot.support[0]?.weight || 0) + Math.round((spot.support[1]?.weight || 0) * 0.5);
    const total = spot.base + spot.fit + spot.season + spot.precision + spot.depthFit + spot.extra;
    spot.score = spot.structureScore = clamp(total, 0, 100);
    output.push(spot);
  }
  return output;
}
