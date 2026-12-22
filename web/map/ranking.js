import { actions } from '../actions.js';
import { haversineMeters } from './graph.js';
import { chart } from './instance.js';
import { spotsState } from './state.js';
import { storage } from '../shared/storage.js';

// Kartan mittakaava: montako metriä yksi ruudun pikseli vastaa nykyisellä zoomilla.
function potentialMetersPerPixel(){
  if (!chart.seaChartMap) return 1;
  const lat=chart.seaChartMap.getCenter().lat;
  return 156543.03392*Math.cos(lat*Math.PI/180)/Math.pow(2,chart.seaChartMap.getZoom());
}

// Mitä kauempaa katsotaan, sitä harvempi valikoima: yksi merkki edustaa laajempaa aluetta.
//
// Aiemmin nämä katot (120/70/40/25) sallivat kymmeniä merkkejä ruudulla yhtä aikaa, mikä
// näytti käyttökelvottomalta ruuhkalta - itse merkkien limittymisen esto (ks. minSeparation
// alla) ei riittänyt, koska pelkkä "eivät mene päällekkäin" ei tarkoita "on helppo silmäillä".
// Käytännölliseen karttaan mahtuu kerralla vain kourallinen kohteita; loput löytyvät zoomaamalla.
function potentialMaxResults(){
  const zoom=chart.seaChartMap?chart.seaChartMap.getZoom():12;
  if (zoom>=14) return 30;
  if (zoom>=12) return 18;
  if (zoom>=10) return 10;
  return 6;
}

// Yhdistää lähekkäiset kohteet yhdeksi merkiksi, joka edustaa koko aluetta.
//
// Vähimmäisväli oli aiemmin kiinteä 260 metriä. Lähelle zoomattuna se riitti, mutta
// uloszoomattuna 260 metriä on ruudulla alle pikselin - silloin kymmenet saman matalikon tai
// kivikon pisteet piirtyivät päällekkäin ja kartta näytti sadalta merkiltä vierekkäin. Väli
// lasketaan siksi ruudun pikseleinä: vierekkäisten merkkien välissä on aina vähintään merkin
// oma leveys, oli zoom mikä tahansa. Sulautetut kohteet lasketaan mukaan mergedCountiin, jotta
// käyttäjälle voi kertoa merkin edustavan aluetta eikä yhtä pistettä.
function dedupePotentialSpots(spots){
  const kept=[];
  const maxResults=potentialMaxResults();
  const minSeparation=Math.max(300, 64*potentialMetersPerPixel());
  spots.sort((a,b)=>b.score-a.score);
  for (const spot of spots) {
    let host=null, hostDistance=Infinity;
    for (const k of kept) {
      const d=haversineMeters({lat:k.lat,lng:k.lon},{lat:spot.lat,lng:spot.lon});
      if (d<minSeparation && d<hostDistance) { host=k; hostDistance=d; }
    }
    if (host) {
      // Paras piste jää edustamaan aluetta, heikommat sulautuvat siihen.
      host.mergedCount=(host.mergedCount||1)+1;
      host.areaRadiusM=Math.max(host.areaRadiusM||0, hostDistance);
      continue;
    }
    // Rajan täytyttyä ei enää lisätä uusia, mutta sulautuminen jatkuu jotta alueiden
    // kohdemäärät pysyvät oikeina.
    if (kept.length>=maxResults) continue;
    spot.mergedCount=1;
    spot.areaRadiusM=0;
    kept.push(spot);
  }
  return kept;
}

function potentialSpotColor(score){
  if (score>=86) return '#2f6f73';
  if (score>=72) return '#22634e';
  if (score>=60) return '#386375';
  return '#4b6269';
}

function potentialRankScore(spot){
  return typeof spot.combinedScore==='number' ? spot.combinedScore : spot.structureScore;
}

function potentialQualityThreshold(){
  const el=document.getElementById('potentialSpotQuality');
  return el ? Number(el.value)||0 : 80;
}

function potentialFavoriteIds(){
  if (spotsState.potentialFavoriteSetCache) return spotsState.potentialFavoriteSetCache;
  try {
    const parsed=JSON.parse(storage.getItem('potential_spot_favorites')||'[]');
    spotsState.potentialFavoriteSetCache=new Set(Array.isArray(parsed)?parsed:[]);
  } catch(e) { spotsState.potentialFavoriteSetCache=new Set(); }
  return spotsState.potentialFavoriteSetCache;
}

function isPotentialFavorite(id){ return potentialFavoriteIds().has(id); }

function togglePotentialFavorite(spot){
  const ids=potentialFavoriteIds();
  if (ids.has(spot.id)) ids.delete(spot.id); else ids.add(spot.id);
  storage.setItem('potential_spot_favorites',JSON.stringify([...ids]));
  if (spotsState.potentialSpotLastSpots.length) actions.drawPotentialSpotMarkers(spotsState.potentialSpotLastSpots);
}

export { potentialMetersPerPixel, dedupePotentialSpots, potentialSpotColor, potentialRankScore, potentialQualityThreshold, isPotentialFavorite, togglePotentialFavorite };
