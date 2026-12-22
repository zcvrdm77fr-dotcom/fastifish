import { haversineMeters, buildRouteGraph, findNearestRouteNode, dijkstraRoute } from './graph.js';
import { fetchWaterPolygons, fetchHazardPoints, OPEN_WATER_MAX_STRAIGHT_M, buildOpenWaterGrid, nearestWaterCell, gridAStarRoute } from './grid.js';
import { chart } from './instance.js';

// --- Reittiehdotus: reititetään AINA virallisia navigointilinjoja (merkittyjä väyliä) pitkin,
// ei koskaan vapaasti avoveden/syvyyspolygonien yli - saariston kivikoissa juuri merkityltä
// väylältä poikkeaminen on tapa jolla pohjaan ajetaan. Ei koskaan navigointiohje, ks.
// sea-route-disclaimer. Ohitussivu-tietoa (miltä puolelta ohittaa merkki) ei näytetä, koska
// turvalaitteiden lateraalisivu-attribuuttia ei ole vielä varmistettu luotettavaksi.
let seaRoute = { startLatLng:null, endLatLng:null, startMarker:null, endMarker:null, routeLayer:null };

function drawOpenWaterRouteInfo(km){
  const infoEl=document.getElementById("seaRouteInfo");
  if (!infoEl) return;
  infoEl.hidden = false;
  infoEl.innerHTML = `<h4>⚠️ Avoveden reitti (arvio): ${km} km</h4><ul>
    <li><strong>Ei kulje merkittyä väylää pitkin.</strong> Reitti on laskettu avoimen vesialuedatan ja tunnettujen karimerkkien perusteella - se EI sisällä syvyystietoa eikä kaikkia kartoittamattomia kiviä ja matalikkoja, varsinkaan pienillä sisäjärvillä joilta ei ole virallista syvyyskartoitusta.</li>
    <li>Käytä vain karkeana suunnitteluapuna. Aja hitaasti ja tarkkaile vettä erityisesti rantojen ja saarten lähellä. Tarkista aina paikalliset olosuhteet ennen lähtöä.</li>
  </ul>`;
}

let seaRoutePlacing = null; // 'start' | 'end' | null - mikä piste asetetaan seuraavalla klikkauksella

function updateSeaRouteButtons(){
  const startBtn=document.getElementById("seaSetStartBtn");
  const endBtn=document.getElementById("seaSetEndBtn");
  if (startBtn) startBtn.classList.toggle("armed", seaRoutePlacing==='start');
  if (endBtn) endBtn.classList.toggle("armed", seaRoutePlacing==='end');
}

function armSeaRoutePlacement(which){
  seaRoutePlacing = which;
  updateSeaRouteButtons();
  const statusEl=document.getElementById("seaRouteStatus");
  if (statusEl) statusEl.textContent = which==='start'
    ? "Klikkaa kartalta lähtöpaikka."
    : "Klikkaa kartalta määränpää.";
}

function clearSeaRoute(){
  if (seaRoute.startMarker) chart.seaChartMap.removeLayer(seaRoute.startMarker);
  if (seaRoute.endMarker) chart.seaChartMap.removeLayer(seaRoute.endMarker);
  if (seaRoute.routeLayer) chart.seaChartMap.removeLayer(seaRoute.routeLayer);
  seaRoute = { startLatLng:null, endLatLng:null, startMarker:null, endMarker:null, routeLayer:null };
  seaRoutePlacing = null;
  updateSeaRouteButtons();
  const statusEl=document.getElementById("seaRouteStatus");
  if (statusEl) statusEl.textContent = 'Valitse "Lähtöpaikka", sitten klikkaa kartalta.';
  const infoEl=document.getElementById("seaRouteInfo");
  if (infoEl) { infoEl.hidden = true; infoEl.innerHTML=''; }
}

// Tumma "halo"-ääriviiva värillisen reittiviivan alla tekee reitistä selvästi erottuvan
// kirjavan pohjakartan, väyläalueiden ja turvalaitemerkkien seasta - ilman haloa ohut
// värillinen viiva hukkui helposti muun tason alle ja karttaa oli vaikea lukea.
function drawHaloRoute(latlngs, lineOptions){
  const group = L.layerGroup();
  L.polyline(latlngs, {
    color:'#12201d', weight: lineOptions.weight + 4, opacity:.55,
    dashArray: lineOptions.dashArray, lineCap:'round', lineJoin:'round'
  }).addTo(group);
  L.polyline(latlngs, Object.assign({ lineCap:'round', lineJoin:'round' }, lineOptions)).addTo(group);
  group.addTo(chart.seaChartMap);
  return group;
}

async function computeAndDrawRoute(){
  const statusEl=document.getElementById("seaRouteStatus");
  if (!seaRoute.startLatLng || !seaRoute.endLatLng) return;
  if (statusEl) statusEl.textContent = "Haetaan väylätietoja ja lasketaan reittiä...";

  const straightDistanceM = haversineMeters(seaRoute.startLatLng, seaRoute.endLatLng);
  const pad = Math.min(0.6, Math.max(0.15, straightDistanceM / 90000));
  const lats=[seaRoute.startLatLng.lat, seaRoute.endLatLng.lat];
  const lngs=[seaRoute.startLatLng.lng, seaRoute.endLatLng.lng];
  const bbox=[Math.min.apply(null,lngs)-pad, Math.min.apply(null,lats)-pad, Math.max.apply(null,lngs)+pad, Math.max.apply(null,lats)+pad];

  let graphResult, fetchFailed=false;
  try {
    graphResult = await buildRouteGraph(bbox);
  } catch(e) {
    fetchFailed = true;
  }

  const MAX_SNAP_M = 1500;
  let result=null, startNode=null, endNode=null;
  if (graphResult) {
    startNode = findNearestRouteNode(graphResult.nodeLatLng, seaRoute.startLatLng, MAX_SNAP_M);
    endNode = findNearestRouteNode(graphResult.nodeLatLng, seaRoute.endLatLng, MAX_SNAP_M);
    if (startNode && endNode) {
      result = dijkstraRoute(graphResult.graph, startNode.key, endNode.key);
    }
  }

  if (seaRoute.routeLayer) chart.seaChartMap.removeLayer(seaRoute.routeLayer);

  if (result) {
    const allLatLngs = [];
    result.edges.forEach(e => { e.coords.forEach(c => allLatLngs.push(c)); });
    seaRoute.routeLayer = drawHaloRoute(allLatLngs, { color:'#f5c518', weight:5, opacity:1 });
    const km = (result.totalMeters/1000).toFixed(1);
    if (statusEl) statusEl.textContent = `Reitti löytyi: ${km} km merkittyjä väyliä pitkin.`;
    drawRouteInfo(km, result.edges.length, false);
    return;
  }

  // Ei yhtenäistä merkittyä väylää pisteiden välillä - yritetään avoveden ruudukkoreititystä
  // (ks. yllä oleva laaja kommentti buildOpenWaterGrid-lohkon yhteydessä). Tämä on tarkoituksella
  // toissijainen: merkittyä väylää käytetään aina kun sellainen löytyy.
  if (statusEl) statusEl.textContent = "Ei merkittyä väylää - lasketaan avoveden reittiä...";
  let gridRouteResult = null;
  if (straightDistanceM <= OPEN_WATER_MAX_STRAIGHT_M) {
    try {
      // Oma, matkan pituuteen suhteutettu bbox-marginaali - väylägraafin haku yllä käyttää
      // tarkoituksella suurta minimimarginaalia (0.15°) jotta kaukanakin oleva väylä löytyy,
      // mutta ruudukkoreitityksessä sama marginaali tekisi lyhyestä sisäjärvireitistä turhan
      // karkean (pieni järvi voi kadota ruudukon otantavälien väliin). Siksi pienemmillä
      // etäisyyksillä käytetään paljon tiukempaa rajausta.
      const gridPad = Math.min(0.3, Math.max(0.008, straightDistanceM / 55000));
      const gridBbox = [
        Math.min.apply(null, lngs) - gridPad, Math.min.apply(null, lats) - gridPad,
        Math.max.apply(null, lngs) + gridPad, Math.max.apply(null, lats) + gridPad
      ];
      const [polygons, hazards] = await Promise.all([
        fetchWaterPolygons(gridBbox),
        fetchHazardPoints(gridBbox)
      ]);
      const grid = buildOpenWaterGrid(gridBbox, polygons, hazards);
      if (grid) {
        const startCell = nearestWaterCell(grid, seaRoute.startLatLng.lat, seaRoute.startLatLng.lng, 6);
        const endCell = nearestWaterCell(grid, seaRoute.endLatLng.lat, seaRoute.endLatLng.lng, 6);
        if (startCell && endCell) {
          gridRouteResult = gridAStarRoute(grid, startCell, endCell);
        }
      }
    } catch(e) {
      // Overpass-haku epäonnistui tms. - jatketaan alla suoraan viivaan, ei kaadeta karttaa.
    }
  }

  if (gridRouteResult) {
    const latlngs = [seaRoute.startLatLng, ...gridRouteResult.latlngs, seaRoute.endLatLng];
    seaRoute.routeLayer = drawHaloRoute(latlngs, { color:'#e08f1f', weight:5, opacity:1, dashArray:'2 10' });
    const openKm = (gridRouteResult.totalMeters/1000).toFixed(1);
    if (statusEl) statusEl.textContent = `Avoveden reitti (arvio): ${openKm} km - ei merkittyä väylää.`;
    drawOpenWaterRouteInfo(openKm);
    return;
  }

  // Ei yhtenäistä merkittyä väylää eikä avoveden ruudukkoreittiä pisteiden välillä - piirretään
  // suora "linnuntietä"-yhteys selvästi eri tyylillä (katkoviiva) eikä koskaan väylä-reittinä.
  // Tämä ei ole reittiehdotus, vain karkea etäisyys/suuntaviiva - ei huomioi syvyyttä, kareja
  // tai matalikkoja lainkaan.
  seaRoute.routeLayer = drawHaloRoute([seaRoute.startLatLng, seaRoute.endLatLng], {
    color:'#8a8f96', weight:3, opacity:1, dashArray:'8 8'
  });
  const straightKm = (straightDistanceM/1000).toFixed(1);
  if (statusEl) statusEl.textContent = fetchFailed
    ? "Väylätietojen haku epäonnistui - näytetään vain suora yhteys."
    : `Ei merkittyä väylää pisteiden välillä - näytetään suora yhteys (${straightKm} km).`;
  drawRouteInfo(straightKm, 0, true);
}

function drawRouteInfo(km, segmentCount, isStraightFallback){
  const infoEl=document.getElementById("seaRouteInfo");
  if (!infoEl) return;
  infoEl.hidden = false;
  if (isStraightFallback) {
    infoEl.innerHTML = `<h4>Suora yhteys: ${km} km</h4><ul><li><strong>Ei kulje merkittyä väylää pitkin.</strong> Tämä on vain suora linnuntie-etäisyys pisteiden välillä - ei huomioi syvyyttä, kareja, matalikkoja eikä väyliä.</li><li>Käytä vain karkeana etäisyysarviona. Suunnittele oikea reitti virallisista merikartoista.</li></ul>`;
  } else {
    infoEl.innerHTML = `<h4>Nopein reitti merkittyjä väyliä pitkin: ${km} km</h4><ul><li>Kulkee ${segmentCount} navigointilinjan kautta - pysyy koko matkan virallisesti merkityillä väylillä, ei vapaan veden läpi.</li><li>Suuntatieto (miltä puolelta ohittaa kukin merkki) ei ole vielä saatavilla - tarkista merkkien ohitussuunta virallisista merikartoista ennen lähtöä.</li></ul>`;
  }
}

function onSeaChartMapClick(latlng){
  const statusEl=document.getElementById("seaRouteStatus");
  if (seaRoutePlacing === 'start') {
    if (seaRoute.startMarker) chart.seaChartMap.removeLayer(seaRoute.startMarker);
    seaRoute.startLatLng = latlng;
    seaRoute.startMarker = L.marker(latlng, { icon: L.divIcon({className:'', html:'<div class="sea-start-marker"></div>', iconSize:[26,26], iconAnchor:[13,26]}) }).addTo(chart.seaChartMap);
    seaRoutePlacing = null;
    updateSeaRouteButtons();
    if (statusEl) statusEl.textContent = seaRoute.endLatLng ? "Lasketaan reittiä..." : 'Lähtöpaikka asetettu. Valitse "Määränpää".';
    if (seaRoute.endLatLng) computeAndDrawRoute();
  } else if (seaRoutePlacing === 'end') {
    if (seaRoute.endMarker) chart.seaChartMap.removeLayer(seaRoute.endMarker);
    seaRoute.endLatLng = latlng;
    seaRoute.endMarker = L.marker(latlng, { icon: L.divIcon({className:'', html:'<div class="sea-end-marker"></div>', iconSize:[26,26], iconAnchor:[13,26]}) }).addTo(chart.seaChartMap);
    seaRoutePlacing = null;
    updateSeaRouteButtons();
    if (statusEl) statusEl.textContent = seaRoute.startLatLng ? "Lasketaan reittiä..." : 'Määränpää asetettu. Valitse "Lähtöpaikka".';
    if (seaRoute.startLatLng) computeAndDrawRoute();
  }
}

export { seaRoutePlacing, armSeaRoutePlacement, clearSeaRoute, onSeaChartMapClick };
