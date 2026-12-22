import { isHazardMark } from './fairways.js';
import { haversineMeters, metersPerDegLat, metersPerDegLng, pointInAnyPolygon, OVERPASS_ENDPOINTS } from './graph.js';
import { fetchVaylapilviCollection } from './service.js';

async function fetchWaterPolygons(bbox){
  const [minLon,minLat,maxLon,maxLat] = bbox;
  const box = `${minLat},${minLon},${maxLat},${maxLon}`;
  const q = `[out:json][timeout:20];(way["natural"="water"](${box});way["waterway"="riverbank"](${box});way["natural"="bay"](${box});relation["natural"="water"](${box}););out geom;`;
  let lastErr = null;
  let data = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(endpoint, { method:'POST', body: q, signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) { lastErr = new Error('overpass fetch failed: ' + res.status); continue; }
      data = await res.json();
      break;
    } catch(e) {
      clearTimeout(timeoutId);
      lastErr = e;
    }
  }
  if (!data) throw lastErr || new Error('overpass fetch failed');
  const polygons = [];
  (data.elements||[]).forEach(el => {
    if (el.type === 'way' && el.geometry && el.geometry.length > 2) {
      polygons.push(el.geometry.map(g => [g.lat, g.lon]));
    } else if (el.type === 'relation' && el.members) {
      el.members.forEach(m => {
        if (m.geometry && m.geometry.length > 2) polygons.push(m.geometry.map(g => [g.lat, g.lon]));
      });
    }
  });
  return polygons;
}

async function fetchHazardPoints(bbox){
  try {
    const data = await fetchVaylapilviCollection('vesivaylatiedot:turvalaitteet_uusi', bbox, 500);
    return (data.features||[])
      .filter(f => isHazardMark(f.properties||{}))
      .map(f => f.geometry && f.geometry.coordinates && f.geometry.coordinates[0])
      .filter(Boolean)
      .map(c => ({ lat:c[1], lng:c[0] }));
  } catch(e) { return []; }
}

const OPEN_WATER_MAX_STRAIGHT_M = 60000; // liian iso alue tekisi ruudukkolaskennasta liian raskaan/hitaan selaimessa
const OPEN_WATER_TARGET_CELLS = 3000;
const OPEN_WATER_MIN_CELL_M = 40;
const OPEN_WATER_MAX_CELL_M = 600;
const HAZARD_BUFFER_M = 120;      // karimerkin lähietäisyys - reitti välttää voimakkaasti
const HAZARD_SOFT_BUFFER_M = 300; // laajempi vyöhyke - reitti kalliimpi mutta ei estetty

function buildOpenWaterGrid(bbox, polygons, hazards){
  const [minLon,minLat,maxLon,maxLat] = bbox;
  const midLat = (minLat+maxLat)/2;
  const mLat = metersPerDegLat(), mLng = metersPerDegLng(midLat);
  const widthM = (maxLon-minLon) * mLng;
  const heightM = (maxLat-minLat) * mLat;
  let cellM = Math.sqrt((widthM*heightM) / OPEN_WATER_TARGET_CELLS) || OPEN_WATER_MIN_CELL_M;
  cellM = Math.min(OPEN_WATER_MAX_CELL_M, Math.max(OPEN_WATER_MIN_CELL_M, cellM));
  const cols = Math.max(2, Math.min(70, Math.ceil(widthM / cellM)));
  const rows = Math.max(2, Math.min(70, Math.ceil(heightM / cellM)));
  const dLng = (maxLon-minLon)/cols, dLat = (maxLat-minLat)/rows;

  const water = new Uint8Array(cols*rows);
  const cost = new Float32Array(cols*rows).fill(1);
  let waterCount = 0;
  for (let r=0; r<rows; r++){
    for (let c=0; c<cols; c++){
      const lat = minLat + (r+0.5)*dLat;
      const lng = minLon + (c+0.5)*dLng;
      const idx = r*cols+c;
      if (pointInAnyPolygon(lat, lng, polygons)) { water[idx]=1; waterCount++; }
    }
  }
  if (waterCount === 0) return null;

  hazards.forEach(h => {
    const rc = Math.round((h.lat-minLat)/dLat), cc = Math.round((h.lng-minLon)/dLng);
    const rSoft = Math.max(1, Math.ceil(HAZARD_SOFT_BUFFER_M / Math.min(dLat*mLat, dLng*mLng)));
    for (let r=rc-rSoft; r<=rc+rSoft; r++){
      for (let c=cc-rSoft; c<=cc+rSoft; c++){
        if (r<0||r>=rows||c<0||c>=cols) continue;
        const idx=r*cols+c;
        if (!water[idx]) continue;
        const lat = minLat + (r+0.5)*dLat, lng = minLon + (c+0.5)*dLng;
        const distM = haversineMeters(L.latLng(h.lat,h.lng), L.latLng(lat,lng));
        if (distM <= HAZARD_BUFFER_M) cost[idx] = Math.max(cost[idx], 40);
        else if (distM <= HAZARD_SOFT_BUFFER_M) cost[idx] = Math.max(cost[idx], 6);
      }
    }
  });

  return { cols, rows, minLon, minLat, dLng, dLat, mLat, mLng, water, cost };
}

function gridCellIndex(grid, lat, lng){
  const c = Math.floor((lng-grid.minLon)/grid.dLng);
  const r = Math.floor((lat-grid.minLat)/grid.dLat);
  if (c<0||c>=grid.cols||r<0||r>=grid.rows) return null;
  return { r, c, idx: r*grid.cols+c };
}
function nearestWaterCell(grid, lat, lng, maxRing){
  const center = gridCellIndex(grid, lat, lng);
  if (!center) return null;
  if (grid.water[center.idx]) return center;
  for (let rad=1; rad<=maxRing; rad++){
    for (let dr=-rad; dr<=rad; dr++){
      for (let dc=-rad; dc<=rad; dc++){
        if (Math.max(Math.abs(dr),Math.abs(dc)) !== rad) continue;
        const r=center.r+dr, c=center.c+dc;
        if (r<0||r>=grid.rows||c<0||c>=grid.cols) continue;
        const idx=r*grid.cols+c;
        if (grid.water[idx]) return { r, c, idx };
      }
    }
  }
  return null;
}

// Sama yksinkertainen O(n^2) Dijkstra-tyyli kuin dijkstraRoute():ssa yllä - ruudukko on
// tarkoituksella rajattu pieneksi (enintään 70x70), jotta tämä pysyy nopeana selaimessa.
function gridAStarRoute(grid, start, end){
  const cols=grid.cols, total=grid.cols*grid.rows;
  const cellW = grid.dLng*grid.mLng, cellH = grid.dLat*grid.mLat;
  const dist = new Float64Array(total).fill(Infinity);
  const visited = new Uint8Array(total);
  const prev = new Int32Array(total).fill(-1);
  dist[start.idx] = 0;
  const neighbors = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  for (let iter=0; iter<total; iter++){
    let u=-1, best=Infinity;
    for (let i=0;i<total;i++){ if (!visited[i] && dist[i]<best){ best=dist[i]; u=i; } }
    if (u===-1) break;
    if (u===end.idx) break;
    visited[u]=1;
    const ur=Math.floor(u/cols), uc=u%cols;
    for (const [dr,dc] of neighbors){
      const r=ur+dr, c=uc+dc;
      if (r<0||r>=grid.rows||c<0||c>=grid.cols) continue;
      const idx=r*cols+c;
      if (!grid.water[idx] || visited[idx]) continue;
      const stepM = Math.sqrt((dr*cellH)*(dr*cellH) + (dc*cellW)*(dc*cellW));
      const w = stepM * ((grid.cost[u]+grid.cost[idx])/2);
      const nd = dist[u] + w;
      if (nd < dist[idx]) { dist[idx]=nd; prev[idx]=u; }
    }
  }
  if (dist[end.idx] === Infinity) return null;
  const path=[]; let cur=end.idx;
  while (true){ path.unshift(cur); if (cur===start.idx) break; cur=prev[cur]; if (cur===-1) return null; }
  const latlngs = path.map(idx => {
    const r=Math.floor(idx/cols), c=idx%cols;
    return L.latLng(grid.minLat+(r+0.5)*grid.dLat, grid.minLon+(c+0.5)*grid.dLng);
  });
  return { latlngs, totalMeters: dist[end.idx] };
}

export { fetchWaterPolygons, fetchHazardPoints, OPEN_WATER_MAX_STRAIGHT_M, buildOpenWaterGrid, nearestWaterCell, gridAStarRoute };
