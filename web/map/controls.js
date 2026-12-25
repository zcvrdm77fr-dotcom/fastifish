import { chart, byId, t, enabled, issue } from './instance.js';
import { exitSeaChartFullscreen } from './chart.js';
import { storage } from '../shared/storage.js';
import { updateContours, updateOfficialLayers } from './fairways.js';
import { choosePoint, clearMeasurement } from './measure.js';
import { renderPotentialSpotMarkers, updatePotentialSpots, togglePotentialSpots } from './spots.js';
import { spotsState } from './state.js';
import { togglePotentialResultsPanel } from './results.js';

const sheet=byId('chartSheet');
const root=byId('merikartta');
const map=()=>chart.seaChartMap;
const layerList=[
  ['lines','Väylät','Fairways','Väylävirasto · z10','',true],
  ['marks','Turvalaitteet','Aids to navigation','Väylävirasto · z10','',true],
  ['limits','Nopeusrajoitukset','Speed limits','Väylävirasto · z10','',true],
  ['rocks','Kivet ja karikot','Rocks and reefs','© OpenStreetMap · z12','',true],
  ['potentialSpotsToggle','Kalapaikat · arviot','Fishing spots · estimates','FastFishing · © OSM 2026-08-28, Syke, EMODnet, GTK, FMI','72',false],
  ['ramps','Vesillelaskupaikat','Launch sites','Jyväskylän yliopisto · LIPAS 2026-12-24 · z8',''],
  ['lakes','Järvien syvyyskäyrät','Lake contours','Syke · z12',''],
  ['sea','Meren syvyyskäyrät · arviot','Sea contours · estimates','EMODnet Bathymetry · EU · ≥ 50 m (z11) · 5–40 m (z12)','']
];
const depthIds=['lakes','sea'];
const saved=storage.getItem('ff_chart_depth') || '';
const settings=new Map(depthIds.map(id=>[id,saved.split(',').includes(id)]));
const depthButton=byId('chartDepth');
function syncDepth() {
  depthButton.setAttribute('aria-pressed',String(depthIds.some(enabled)));
}
function saveDepth() {
  storage.setItem('ff_chart_depth',depthIds.filter(enabled).join(',') || 'off');
  syncDepth();
  updateContours();
}
byId('depthZoom').onclick=()=>map().setZoom(12);
depthButton.onclick=()=>{
  const show=!depthIds.some(enabled);
  for (const id of depthIds) {
    byId(id).checked=show;
    settings.set(id,show);
  }
  saveDepth();
};
function makeLayers() {
  const boat=chart.mode==='boat';
  byId('chartLayers').innerHTML=layerList.filter(row=>row[5]===undefined || row[5]===boat).map(([id,fi,en,source,glyph])=>
    `<label><i class="map-key ${id}">${glyph}</i><span>${t(fi,en)}<small>${source}<span id="stamp-${id}">${chart.dates[id]?' · '+chart.dates[id]:''}</span></small></span>
    <input id="${id}" type="checkbox" ${(settings.get(id)??true)?'checked':''}></label>`).join('')+
    (boat?`<p><i class="map-key hazard">!</i> ${t('Kardinaali- tai erillisvaaramerkki','Cardinal or isolated danger mark')} · Väylävirasto</p>
    <p>${t('Tuuli ja lämpötila kartan keskellä','Center wind and temperature')} · FMI<span id="stamp-wind">${chart.dates.wind?' · '+chart.dates.wind:''}</span></p>
    <p>GPS · ${t('Nopeus paikannushetkellä','Speed at last location fix')}</p>`:'');
  byId('chartSources').innerHTML=t('z tarkoittaa zoomaustasoa. Ryhmän numero kertoo kohteiden määrän. Tiedot ovat osittaisia.','z indicates zoom level. A cluster number counts features. Coverage is partial.')+
    ' <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap · ODbL</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · <a href="/metodologia.html#kartta">'+t('Lähteet','Sources (FI)')+'</a>';
}
function apply() {
  const boat=chart.mode==='boat',fish=!boat&&enabled('potentialSpotsToggle');
  root.dataset.mode=chart.mode;
  byId('boatMode').setAttribute('aria-pressed',String(boat));
  byId('fishMode').setAttribute('aria-pressed',String(!boat));
  byId('boatMeters').hidden=!boat;
  byId('chartFishStatus').hidden=!fish;
  byId('chartMeasure').hidden=!boat;
  if(fish!==spotsState.potentialSpotsWanted) togglePotentialSpots(fish);
  byId('potentialSpotPanel').hidden=!fish;
  updateOfficialLayers();
}
export function updateLabels() {
  if (!map()) return;
  map().closePopup();
  root.setAttribute('aria-label',t('Kartta','Map'));
  root.querySelector('.chart-modes').setAttribute('aria-label',t('Karttatila','Map mode'));
  for(const [id,fi,en] of [['seaChartMap','Kartta','Map'],['chartMax','Koko näyttö','Full screen'],
    ['seaChartLocateBtn','Oma sijainti','My location'],['chartIn','Lähennä','Zoom in'],['chartOut','Loitonna','Zoom out']]) {
    byId(id).setAttribute('aria-label',t(fi,en));
    byId(id).title=t(fi,en);
  }
  makeLayers();
  syncDepth();
  apply();
}

function mode(next) {
  if (chart.mode===next) return;
  chart.mode=next;
  clearMeasurement();
  updateLabels();
}
byId('boatMode').onclick=()=>mode('boat');
byId('fishMode').onclick=()=>mode('fish');
byId('chartSettings').onclick=()=>sheet.showModal();
byId('chartDone').onclick=()=>sheet.close();
byId('chartLayers').onchange=e=>{
  settings.set(e.target.id,e.target.checked);
  if (depthIds.includes(e.target.id)) saveDepth();
  else apply();
};
byId('chartMax').onclick=()=>{
  const full=root.classList.toggle('chart-full');
  byId('chartMax').setAttribute('aria-pressed',String(full));
  map().invalidateSize();
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !sheet.open && root.classList.contains('chart-full')) exitSeaChartFullscreen();
});
byId('chartIn').onclick=()=>map().zoomIn();
byId('chartOut').onclick=()=>map().zoomOut();
byId('measureFrom').onclick=()=>choosePoint('start');
byId('measureTo').onclick=()=>choosePoint('end');
byId('measureClear').onclick=()=>{clearMeasurement();sheet.close();};
for(const id of ['potentialSpotSpecies','potentialSpotQuality']) byId(id).onchange=renderPotentialSpotMarkers;
byId('potentialSpotRetry').onclick=()=>updatePotentialSpots();
byId('potentialSpotNearest').onclick=()=>{
  const point=spotsState.nearest;
  if (point) {sheet.close();map().setView([point.lat,point.lon],14);}
};
byId('potentialResultsToggle').onclick=()=>togglePotentialResultsPanel(byId('potentialResultsPanel').hidden);

let position, speedExpiry;
byId('seaChartLocateBtn').onclick=()=>{
  const failed=()=>issue('gps',t('Sijaintia ei saatu','Location unavailable'));
  if (!navigator.geolocation) return failed();
  issue('gps',t('Paikannetaan…','Locating…'));
  navigator.geolocation.getCurrentPosition(({coords})=>{
    if (!root.classList.contains('active')) return;
    issue('gps');
    const p=[coords.latitude,coords.longitude];
    position?.remove();
    position=L.layerGroup([L.circle(p,{radius:coords.accuracy,interactive:false,weight:1}),
      L.circleMarker(p,{radius:7,fillOpacity:1,color:'#fff',fillColor:'#0965cb',interactive:false})]).addTo(map());
    byId('chartSpeed').textContent=Number.isFinite(coords.speed)&&coords.speed>=0?(coords.speed*3.6).toFixed(1)+' km/h':'— km/h';
    clearTimeout(speedExpiry);
    speedExpiry=setTimeout(()=>{ byId('chartSpeed').textContent='— km/h'; },15000);
    map().setView(p,14);
  },failed,{timeout:10000,enableHighAccuracy:true});
};
document.addEventListener('ff-view',()=>{
  if (!root.classList.contains('active')) {
    if (sheet.open) sheet.close();
    if (root.classList.contains('chart-full')) exitSeaChartFullscreen();
    byId('chartSpeed').textContent='— km/h';
  }
});
