import { haversineMeters } from './graph.js';
import { chart } from './instance.js';
import { potentialMetersPerPixel } from './ranking.js';
import { fetchVaylapilviCollection } from './service.js';

const layers = {};

const SEA_CHART_MIN_ZOOM = 10; // Turvalaitteita on n. 35 000 koko maassa - ei koskaan haeta ilman bbox-rajausta.

layers.officialLayerGroup=null;
layers.officialLayersWanted=true;
layers.officialLayersFetchToken=0;
// Aiemmin yksi "Väylät ja karikot" -kytkin näytti kaiken samalla kertaa - käyttäjä halusi
// päättää erikseen mitkä tasoista näkyvät. Haku tapahtuu silti yhtenä pyyntönä (yksinkertaisempi
// ja verkon kannalta sama kuorma kuin ennenkin), mutta piirto suodattuu näiden mukaan.
let officialSubLayers={ lines:true, areaOutline:true, speedZones:true, equipment:true };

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

async function updateOfficialLayers(){
  if (!chart.seaChartMap || !layers.officialLayerGroup) return;
  layers.officialLayerGroup.clearLayers();
  if (!layers.officialLayersWanted) return;

  const zoomHintEl = document.getElementById("seaChartZoomHint");
  if (chart.seaChartMap.getZoom() < SEA_CHART_MIN_ZOOM) {
    if (zoomHintEl) zoomHintEl.hidden = false;
    return;
  }
  if (zoomHintEl) zoomHintEl.hidden = true;

  const b = chart.seaChartMap.getBounds();
  const bbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
  const token = ++layers.officialLayersFetchToken;

  try {
    const [areas, fairwayLines, equipment, speedZones] = await Promise.all([
      fetchVaylapilviCollection('vesivaylatiedot:vaylaalueet_uusi', bbox, 300).catch(()=>null),
      fetchVaylapilviCollection('vesivaylatiedot:vaylat_uusi', bbox, 300).catch(()=>null),
      // 500 -> 1000: käyttäjäpalaute oli, että turvalaitteita puuttui kartalta tiheillä
      // saaristoalueilla - rajapinta itse rajoittaa vastauksen kokoa tarvittaessa, joten
      // suurempi pyyntö ei riskeeraa mitään, se vain sallii useamman merkin näkyä kerralla.
      fetchVaylapilviCollection('vesivaylatiedot:turvalaitteet_uusi', bbox, 1000).catch(()=>null),
      // 100 -> 300: käyttäjäpalaute oli, ettei kaikkia nopeusrajoituksia näkynyt tiheillä
      // alueilla - sama korjaus kuin turvalaitteille aiemmin.
      fetchVaylapilviCollection('vesivaylatiedot:vesivaylien_nopeusrajoitusalueet', bbox, 300).catch(()=>null)
    ]);
    if (token !== layers.officialLayersFetchToken || !layers.officialLayersWanted) return; // vanhentunut haku (kartta liikkui jo) tai kerros piilotettu haun aikana

    if (areas && officialSubLayers.areaOutline) {
      L.geoJSON(areas, { style: styleFairwayArea }).addTo(layers.officialLayerGroup);
    }
    if (fairwayLines && officialSubLayers.lines) {
      L.geoJSON(fairwayLines, { style: styleFairwayLine }).addTo(layers.officialLayerGroup);
    }
    if (speedZones && officialSubLayers.speedZones) {
      L.geoJSON(speedZones, {
        style: styleSpeedZone,
        onEachFeature: (feature, layer) => {
          const p = feature.properties || {};
          // Ei enää pysyvää kelluvaa tekstilappua jokaisen alueen päällä (teki kartasta
          // sekavan monen alueen kanssa) - tiedot näkyvät klikatessa popupista.
          const label = p.suuruus ? `${p.suuruus} km/h` : 'Nopeusrajoitus';
          layer.bindPopup(`<div class="nearby-popup"><h4>${label}</h4><p>${p.nimisijainti||''}${p.poikkeus ? ' · '+p.poikkeus : ''}</p></div>`);
        }
      }).addTo(layers.officialLayerGroup);
    }
    if (equipment && officialSubLayers.equipment) {
      const thinnedEquipment = { ...equipment, features: thinEquipmentFeatures(equipment.features || []) };
      L.geoJSON(thinnedEquipment, {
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
      }).addTo(layers.officialLayerGroup);
    }
  } catch (e) {
    // Verkkovirhe tms. - kartta toimii silti ilman virallista kerrosta, ei kaadu.
  }
}

function toggleOfficialLayers(show){
  layers.officialLayersWanted = show;
  updateOfficialLayers();
}

export { layers, officialSubLayers, isHazardMark, updateOfficialLayers, toggleOfficialLayers };
