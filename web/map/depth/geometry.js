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
