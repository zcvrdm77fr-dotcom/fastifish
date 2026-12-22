import { fetchVaylapilviCollection } from './service.js';

function haversineMeters(a, b){
  const R=6371000, toRad=d=>d*Math.PI/180;
  const dLat=toRad(b.lat-a.lat), dLng=toRad(b.lng-a.lng);
  const s=Math.sin(dLat/2)**2 + Math.cos(toRad(a.lat))*Math.cos(toRad(b.lat))*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.sqrt(s));
}
function routeNodeKey(latlng){ return latlng.lat.toFixed(4)+','+latlng.lng.toFixed(4); }

async function buildRouteGraph(bbox){
  const data = await fetchVaylapilviCollection('vesivaylatiedot:navigointilinjat_uusi', bbox, 1000);
  const graph = new Map();
  const nodeLatLng = new Map();
  function addEdge(fromKey, toKey, weight, coords, id){
    if (!graph.has(fromKey)) graph.set(fromKey, []);
    graph.get(fromKey).push({ to: toKey, weight, coords, id });
  }
  (data.features||[]).forEach(f => {
    const coords = f.geometry && f.geometry.coordinates;
    if (!coords || coords.length < 2) return;
    const first = L.latLng(coords[0][1], coords[0][0]);
    const last = L.latLng(coords[coords.length-1][1], coords[coords.length-1][0]);
    const fKey = routeNodeKey(first), lKey = routeNodeKey(last);
    nodeLatLng.set(fKey, first);
    nodeLatLng.set(lKey, last);
    const latlngs = coords.map(c => L.latLng(c[1], c[0]));
    const weight = (f.properties && f.properties.pituus) || haversineMeters(first, last);
    const id = f.properties && f.properties.navigointilinjaid;
    addEdge(fKey, lKey, weight, latlngs, id);
    addEdge(lKey, fKey, weight, latlngs.slice().reverse(), id);
  });
  return { graph, nodeLatLng };
}

function findNearestRouteNode(nodeLatLng, latlng, maxMeters){
  let best=null, bestDist=Infinity;
  nodeLatLng.forEach((nll, key) => {
    const d = latlng.distanceTo(nll);
    if (d < bestDist) { bestDist = d; best = key; }
  });
  if (best && bestDist <= maxMeters) return { key: best, dist: bestDist };
  return null;
}

function dijkstraRoute(graph, startKey, endKey){
  const dist = new Map([[startKey, 0]]);
  const prevEdge = new Map();
  const visited = new Set();
  while (true) {
    let u=null, uDist=Infinity;
    dist.forEach((d,k) => { if (!visited.has(k) && d < uDist) { uDist=d; u=k; } });
    if (u===null) break;
    if (u===endKey) break;
    visited.add(u);
    (graph.get(u) || []).forEach(e => {
      const nd = uDist + e.weight;
      if (nd < (dist.has(e.to) ? dist.get(e.to) : Infinity)) {
        dist.set(e.to, nd);
        prevEdge.set(e.to, { from:u, edge:e });
      }
    });
  }
  if (!dist.has(endKey)) return null;
  const edges=[]; let cur=endKey;
  while (cur !== startKey) {
    const pe = prevEdge.get(cur);
    if (!pe) return null;
    edges.unshift(pe.edge);
    cur = pe.from;
  }
  return { edges, totalMeters: dist.get(endKey) };
}

// --- Avoveden reititys ilman merkittyä väylää ------------------------------------------------
// Käyttäjän nimenomaisesta pyynnöstä: reititetään myös kun pisteiden välillä ei ole yhtenäistä
// merkittyä väylää - erityisesti sisäjärvillä, joilla kauppamerenkulun väyliä ei useimmiten ole
// lainkaan, vaikka kalastusreitti olisi ihan tavallinen. Tämä perustuu OSM-vesialuedataan (mikä
// on vettä/maata) ja Väylävirasto/Traficom-karimerkkeihin, joita vältetään puskurilla. TÄRKEÄ
// RAJOITUS: tässä EI ole minkäänlaista syvyys- tai kivikkodataa yksittäisistä kartoittamattomista
// kivistä - varsinkaan pienillä sisäjärvillä ei ole virallista syvyyskartoitusta ollenkaan. Siksi
// tulos piirretään aina selvästi eri tyylillä kuin merkitty väylä ja sen mukana näytetään vahva
// varoitus (ks. drawOpenWaterRouteInfo) - tämä ei korvaa merkittyä väylää eikä ole koskaan
// navigointiohje, ks. sea-chart-disclaimer.

function metersPerDegLat(){ return 111320; }
function metersPerDegLng(atLat){ return 111320 * Math.cos(atLat * Math.PI/180); }

function pointInRing(lat, lng, ring){
  let inside = false;
  for (let i=0, j=ring.length-1; i<ring.length; j=i++) {
    const yi=ring[i][0], xi=ring[i][1], yj=ring[j][0], xj=ring[j][1];
    const intersect = ((yi>lat) !== (yj>lat)) && (lng < (xj-xi)*(lat-yi)/(yj-yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}
function pointInAnyPolygon(lat, lng, polygons){
  for (const ring of polygons) { if (pointInRing(lat,lng,ring)) return true; }
  return false;
}

// OpenStreetMap Overpass -rajapinta (avoin data, ODbL) vesialueiden (järvet, joet, lahdet)
// ääriviivoille - käytetään vain reitityksen maa/vesi-erotteluun, ei minkäänlaiseen
// syvyys- tai navigointitarkkuuteen. Julkinen Overpass-palvelu on ajoittain ruuhkautunut ja
// hylkää pyyntöjä ("The server is probably too busy") - siksi yritetään kahta eri julkista
// peilipalvelinta aikakatkaisulla, ennen kuin luovutetaan (jolloin computeAndDrawRoute putoaa
// suoraan viivayhteyteen, ks. yllä).
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

export { haversineMeters, buildRouteGraph, findNearestRouteNode, dijkstraRoute, metersPerDegLat, metersPerDegLng, pointInAnyPolygon, OVERPASS_ENDPOINTS };
