import { haversineMeters } from './graph.js';
import { chart } from './instance.js';
import { potentialMetersPerPixel } from './ranking.js';
import { fetchVaylapilviCollection } from './service.js';

const layers = {};

const SEA_CHART_MIN_ZOOM = 10; // Turvalaitteita on n. 35 000 koko maassa - ei koskaan haeta ilman bbox-rajausta.

layers.officialLayerGroup=null;
layers.officialLayersWanted=true;
// Only enabled overlays make requests, independently from route planning.
const officialSubLayers={ lines:true, areaOutline:true, speedZones:true, equipment:true };

// Käyttäjäpalaute: ei tummennuksia väyläalueelle, vain nopeusrajoitusalueille. Ei täyttöväriä -
// ohut raja kertoo silti väyläalueen leveyden ilman että se peittää muuta karttaa.
function styleFairwayArea(){
  return { fill:false, color:'#2f7fa8', weight:1, opacity:.4 };
}
// Väylän keskilinja (vaylat_uusi) on eri kokoelma kuin väyläalue (vaylaalueet_uusi) -
// tämä on itse merkitty kulkulinja, ei koko väylän leveä alue. Selkeä musta viiva, kuten
// käyttäjä pyysi - ei tummennuksia tälle tasolle.
function styleFairwayLine(){
  return { color:'#111', weight:2.5, opacity:.85, lineCap:'round' };
}
// Ainoa taso jota käyttäjän toiveesta tummennetaan/väritetään - nopeusrajoitusalue.
function styleSpeedZone(){
  return { color:'#a94635', weight:1, fillColor:'#a94635', fillOpacity:.18 };
}
function safetyEquipmentIcon(){
  return L.divIcon({ className:'', html:'<div class="sea-mark-dot"></div>', iconSize:[14,14], iconAnchor:[7,7] });
}
function hazardMarkIcon(){
  return L.divIcon({ className:'', html:'<div class="sea-hazard-mark"></div>', iconSize:[16,16], iconAnchor:[8,8] });
}
// Väylävirasto-datan navigointilajikoodi 3-6 = kardinaalimerkit (pohjois/etelä/länsi/itä),
// jotka osoittavat kummalta puolelta jokin vaarallinen kohde ohitetaan turvallisesti, ja koodi
// 7 = erillisvaara-/reunamerkki. HUOM (käyttäjäpalaute): rajapinnan attribuutit eivät kerro
// TARKKAA syytä - kohde voi olla kivi, kari, matalikko, hylky tai muu este. Ei siis väitetä
// tekstissä että kyseessä olisi aina nimenomaan kivi, vain että alueella on jokin este.
const HAZARD_NAV_CODES = new Set([3,4,5,6,7]);
function isHazardMark(props){
  return HAZARD_NAV_CODES.has(props && props.navigointilajikoodi);
}

// Turvalaitteita voi olla tiheässä saaristossa satoja yhden näkymän sisällä - rajapinta ei
// itse rajoita määrää muuta kuin bbox:lla. Vaaramerkit (kardinaali-/reunamerkit) näytetään
// aina kaikki, koska ne ovat turvallisuuden kannalta oleellisia ja huomattavasti harvinaisempia.
// Tavalliset suuntamerkit sulautetaan lähekkäin samaan tapaan kuin kalaspotit (ks.
// dedupePotentialSpots), jotta kartta pysyy luettavana eikä pelkkä merkkimäärä peitä muuta.
function thinEquipmentFeatures(features){
  const hazards=[], plain=[];
  for (const f of features) {
    if (!f || !f.geometry || !Array.isArray(f.geometry.coordinates)) continue;
    (isHazardMark(f.properties||{}) ? hazards : plain).push(f);
  }
  const minSeparation=Math.max(90, 40*potentialMetersPerPixel());
  const maxPlain=90;
  const kept=[];
  for (const f of plain) {
    const c=f.geometry.coordinates;
    let merged=false;
    for (const k of kept) {
      const kc=k.geometry.coordinates;
      if (haversineMeters({lat:kc[1],lng:kc[0]},{lat:c[1],lng:c[0]})<minSeparation) {
        k._mergedCount=(k._mergedCount||1)+1;
        merged=true;
        break;
      }
    }
    if (merged) continue;
    if (kept.length>=maxPlain) continue;
    f._mergedCount=1;
    kept.push(f);
  }
  return hazards.concat(kept);
}

const collections = {
  areaOutline: ['vaylaalueet_uusi', 300, { style: styleFairwayArea, interactive: false }],
  lines: ['vaylat_uusi', 300, { style: styleFairwayLine, interactive: false }],
  speedZones: ['vesivaylien_nopeusrajoitusalueet', 300, {
    style: styleSpeedZone,
    onEachFeature: (feature, layer) => {
      const p = feature.properties || {};
      // Ei enää pysyvää kelluvaa tekstilappua jokaisen alueen päällä (teki kartasta
      // sekavan monen alueen kanssa) - tiedot näkyvät klikatessa popupista.
      const label = p.suuruus ? `${p.suuruus} km/h` : 'Nopeusrajoitus';
      layer.bindPopup(`<div class="nearby-popup"><h4>${label}</h4><p>${p.nimisijainti||''}${p.poikkeus ? ' · '+p.poikkeus : ''}</p></div>`);
    }
  }],
  equipment: ['turvalaitteet_uusi', 1000, {
    pointToLayer: (feature, latlng) => {
      const p = feature.properties || {};
      return L.marker(latlng, { icon: isHazardMark(p) ? hazardMarkIcon() : safetyEquipmentIcon(), zIndexOffset: isHazardMark(p) ? 500 : 0 });
    },
    onEachFeature: (feature, layer) => {
      const p = feature.properties || {};
      const name = p.nimifi || p.turvalaitetyyppifi || 'Turvalaite';
      const hazard = isHazardMark(p);
      const hazardNote = hazard
        ? `<p style="color:#a92f1f;font-weight:700;">⚠️ Virallinen vaaramerkki - alueella on jokin vaarallinen kohde (esim. kivi, kari, matalikko tai hylky - tarkka syy vaihtelee eikä ole aina tiedossa). Pidä etäisyyttä. Ei koskaan navigointiohje, tarkista virallisesta merikartasta.</p>`
        : '';
      const mergedNote = feature._mergedCount > 1
        ? `<p class="potential-area">Tässä kohtaa on ${feature._mergedCount} lähekkäistä turvalaitetta. Zoomaa lähemmäs nähdäksesi ne erikseen.</p>`
        : '';
      layer.bindPopup(`<div class="nearby-popup"><h4>${hazard ? '⚠️ ' : ''}${name}</h4><p>${p.turvalaitetyyppifi||''}${p.sijaintifi ? ' · '+p.sijaintifi : ''}</p>${hazardNote}${mergedNote}</div>`);
    }
  }]
};

// Keep at most one viewport per overlay. Do not fetch a second copy for
// small drags, toggle changes or Leaflet's resize events.
const shown = new Map();
let timer, pending;

function removeOverlay(key) {
  const previous = shown.get(key);
  if (previous) layers.officialLayerGroup.removeLayer(previous.layer);
  shown.delete(key);
}

export function cancelOfficialLayers() {
  clearTimeout(timer);
  pending?.abort();
  pending = null;
}

function complete(data, limit) {
  return Array.isArray(data.features) && data.features.length < limit
    && !(Number(data.numberMatched) > data.features.length)
    && !data.links?.some(link => link.rel === 'next');
}

async function loadOverlay(key, bounds, zoom, signal) {
  const [name, limit, options] = collections[key];
  const read = area => fetchVaylapilviCollection('vesivaylatiedot:' + name,
    [area.getWest(), area.getSouth(), area.getEast(), area.getNorth()], limit, signal);
  let region = bounds.pad(0.15);
  let data = await read(region);
  signal.throwIfAborted();
  // On dense coasts a padded query can hit the provider's limit. Repeat
  // with the exact visible bounds so the margin never displaces a hazard.
  if (!complete(data, limit)) {
    region = bounds;
    data = await read(region);
    signal.throwIfAborted();
  }
  if (!Array.isArray(data.features)) throw new Error('Invalid collection');
  const equipment = key === 'equipment';
  const features = equipment ? thinEquipmentFeatures(data.features) : data.features;
  const layer = L.geoJSON(null, options);
  removeOverlay(key);
  const entry = { layer, zoom, region, ready: false, at: Date.now() };
  shown.set(key, entry);
  layer.addTo(layers.officialLayerGroup);
  let start = performance.now();
  for (const feature of features) {
    layer.addData(feature);
    if (performance.now() - start > 6) {
      // Let a new gesture interrupt a dense overlay between drawing batches.
      if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
      else await new Promise(resolve => setTimeout(resolve, 0));
      signal.throwIfAborted();
      start = performance.now();
    }
  }
  entry.ready = complete(data, limit);
}

function updateOfficialLayers() {
  cancelOfficialLayers();
  const map = chart.seaChartMap;
  if (!map || !layers.officialLayerGroup) return;
  const zoom = map.getZoom();
  const enabled = layers.officialLayersWanted && zoom >= SEA_CHART_MIN_ZOOM;
  const hint = document.getElementById('seaChartZoomHint');
  if (hint) hint.hidden = !layers.officialLayersWanted || enabled;
  const bounds = map.getBounds();
  const needed = [];
  for (const key of Object.keys(collections)) {
    if (!enabled || !officialSubLayers[key]) {
      removeOverlay(key);
      continue;
    }
    const previous = shown.get(key);
    if (previous?.ready && previous.zoom === zoom && previous.region.contains(bounds)
        && Date.now() - previous.at < 300000) continue;
    if (previous && (!previous.region.intersects(bounds) || !previous.ready)) removeOverlay(key);
    needed.push(key);
  }
  if (!needed.length) return;
  timer = setTimeout(() => {
    pending = new AbortController();
    const signal = AbortSignal.any([pending.signal, AbortSignal.timeout(12000)]);
    for (const key of needed) {
      loadOverlay(key, bounds, zoom, signal).catch(() => {
        // Never let an obsolete response clear the next viewport's layers.
        if (!signal.aborted || signal.reason?.name === 'TimeoutError') removeOverlay(key);
      });
    }
  }, 200);
}

function toggleOfficialLayers(show){
  layers.officialLayersWanted = show;
  updateOfficialLayers();
}

export { layers, officialSubLayers, isHazardMark, updateOfficialLayers, toggleOfficialLayers };
