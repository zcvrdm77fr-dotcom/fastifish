const rad = degrees => degrees * Math.PI / 180;
const clamp = (number, min, max) => Math.max(min, Math.min(max, number));

function distance(a, b) {
  const radius = 6371000;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(h));
}

function average(points) {
  if (!points.length) return null;
  let lat = 0;
  let lon = 0;
  for (const point of points) {
    lat += point.lat;
    lon += point.lon;
  }
  return { lat: lat / points.length, lon: lon / points.length };
}

function expanded(bounds, padding = 0.2) {
  const latPad = (bounds.getNorth() - bounds.getSouth()) * padding;
  const lonPad = (bounds.getEast() - bounds.getWest()) * padding;
  let south = Math.max(58.2, bounds.getSouth() - latPad);
  let north = Math.min(71.8, bounds.getNorth() + latPad);
  let west = Math.max(17.2, bounds.getWest() - lonPad);
  let east = Math.min(32.8, bounds.getEast() + lonPad);

  // Oracle-proxy hyväksyy tarkoituksella vain kompaktin bboxin. Rajaa hyvin matalilla zoomeilla
  // näkymän keskipisteen ympärille sen sijaan, että endpointista tulisi yleinen karttaproxy.
  if (east - west > 1.5) {
    const middle = (east + west) / 2;
    west = middle - 0.75;
    east = middle + 0.75;
  }
  if (north - south > 1.5) {
    const middle = (north + south) / 2;
    south = middle - 0.75;
    north = middle + 0.75;
  }
  return { south, west, north, east };
}

function contains(outer, inner) {
  return outer
    && inner.getSouth() >= outer.south
    && inner.getWest() >= outer.west
    && inner.getNorth() <= outer.north
    && inner.getEast() <= outer.east;
}

export { clamp, distance, average, expanded, contains };

export function inside(point, bounds) {
  return Number.isFinite(point?.lat) && Number.isFinite(point.lon)
    && point.lat >= bounds.south && point.lat <= bounds.north
    && point.lon >= bounds.west && point.lon <= bounds.east;
}

// Intersect a horizontal scan line with all rings. Even/odd pairs exclude holes.
// Use the widest interior span, not an arbitrary vertex or a centroid on dry land.
export function polygonAnchor(geometry) {
  const polygons = geometry?.type === 'MultiPolygon' ? geometry.coordinates
    : geometry?.type === 'Polygon' ? [geometry.coordinates] : [];
  let best = null, width = 0;
  for (const rings of polygons || []) {
    if (!rings?.[0]?.length) continue;
    let min = Infinity, max = -Infinity;
    for (const [, y] of rings[0]) {
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
    for (const fraction of [0.5, 0.25, 0.75]) {
      const lat = min + (max - min) * fraction;
      const xs = [];
      for (const ring of rings) {
        let prev = ring.at(-1);
        for (const p of ring) {
          if ((prev[1] > lat) !== (p[1] > lat)) {
            xs.push(prev[0] + (p[0] - prev[0]) * (lat - prev[1]) / (p[1] - prev[1]));
          }
          prev = p;
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i += 2) {
        if (xs[i] - xs[i - 1] > width) {
          width = xs[i] - xs[i - 1];
          best = { lat, lon: (xs[i] + xs[i - 1]) / 2 };
        }
      }
    }
  }
  return best;
}
