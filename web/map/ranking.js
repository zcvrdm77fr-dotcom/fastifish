import { actions } from '../actions.js';
import { distance } from './depth/geometry.js';
import { chart } from './instance.js';
import { spotsState } from './state.js';
import { storage } from '../shared/storage.js';

// Kartan mittakaava: montako metriä yksi ruudun pikseli vastaa nykyisellä zoomilla.
function potentialMetersPerPixel(){
  if (!chart.seaChartMap) return 1;
  const lat=chart.seaChartMap.getCenter().lat;
  return 156543.03392*Math.cos(lat*Math.PI/180)/Math.pow(2,chart.seaChartMap.getZoom());
}

// Rank only visible candidates, then enforce BOTH geographic and visual separation.
// Don't move a marker to an average coordinate (which could be on an island).
export function selectSpots(spots, map, threshold = 0, favorite = isPotentialFavorite, openId = null) {
  const size = map.getSize();
  const zoom = map.getZoom();
  const phone = size.x < 640;
  const pixels = phone ? 94 : 106;
  const limit = Math.min(zoom < 9 ? 7 : zoom < 12 ? 12 : 20,
    Math.max(3, Math.floor(size.x * size.y / (phone ? 34000 : 53000))));
  const ranked = [];
  for (const spot of spots) {
    const saved = favorite(spot.id);
    if (!saved && potentialRankScore(spot) < threshold) continue;
    const { x, y } = map.latLngToContainerPoint([spot.lat, spot.lon]);
    if (x < 0 || y < 0 || x > size.x || y > size.y) continue;
    ranked.push({ spot, x, y, saved, active: spot.id === openId,
      offset: Math.hypot(x - size.x / 2, y - size.y / 2) });
  }
  ranked.sort((a, b) => b.active - a.active || b.saved - a.saved
    || potentialRankScore(b.spot) - potentialRankScore(a.spot)
    || a.offset - b.offset || a.spot.id.localeCompare(b.spot.id));
  const kept = [];
  for (const item of ranked) {
    let host = null, nearest = Infinity, density = 0;
    for (const other of kept) {
      const px = Math.hypot(item.x - other.x, item.y - other.y);
      const metres = distance(item.spot, other.spot);
      const same = item.spot.typeKey === other.spot.typeKey;
      if (metres < (same ? 650 : 420) || px < (same ? pixels * 1.4 : pixels)) {
        if (metres < nearest) { host = other; nearest = metres; }
      }
      if (metres < 1150 || px < 2 * pixels) density++;
    }
    if (host) {
      if (nearest <= 650) host.count++;
      continue;
    }
    if (kept.length < limit && density < 2) kept.push({ ...item, count: 1 });
  }
  return kept.map(item => ({ ...item.spot, mergedCount: item.count }))
    .sort((a,b) => potentialRankScore(b) - potentialRankScore(a));
}

function potentialSpotColor(score){
  if (score>=75) return '#2f6f73';
  if (score>=60) return '#22634e';
  return '#4b6269';
}

function potentialRankScore(spot){
  return typeof spot.combinedScore==='number' ? spot.combinedScore : spot.structureScore;
}

function potentialQualityThreshold(){
  const el=document.getElementById('potentialSpotQuality');
  return el ? Number(el.value)||0 : 0;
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

export { potentialMetersPerPixel, potentialSpotColor, potentialRankScore, potentialQualityThreshold, isPotentialFavorite, togglePotentialFavorite };
