import { chart, byId, t, issue } from './instance.js';
import { updateOfficialLayers } from './fairways.js';
import { schedulePotentialSpotUpdate } from './spots.js';
import { spotsState } from './state.js';
import { takePoint } from './measure.js';
import { fillDetails, openCard } from './details.js';
import { locSel, resolveLocation } from '../places/select.js';

export function exitSeaChartFullscreen() {
  byId('merikartta').classList.remove('chart-full');
  byId('chartMax').setAttribute('aria-pressed','false');
  chart.seaChartMap?.invalidateSize();
}

export function renderSeaChart() {
  const box=byId('seaChartMap');
  if (chart.seaChartMap) {
    chart.seaChartMap.invalidateSize();
    schedulePotentialSpotUpdate();
    updateOfficialLayers();
    return;
  }
  const loc=resolveLocation(locSel.value);
  const center=loc && loc.lat>=59 && loc.lat<=71 && loc.lon>18 && loc.lon<33?[loc.lat,loc.lon]:[61.55,23.75];
  const map=chart.seaChartMap=L.map(box,{zoomControl:false,scrollWheelZoom:false,preferCanvas:true}).setView(center,11);
  map.attributionControl.setPrefix(false);
  chart.fillDetails=fillDetails;
  spotsState.potentialSpotLayerGroup=L.layerGroup().addTo(map);
  const osm=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:18, minZoom:5, updateWhenIdle:true,
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });
  const failedTiles=new Set();
  osm.on('tileerror',({tile})=>{
    failedTiles.add(tile);
    issue('osm',t('Pohjakartta puuttuu osittain','Base map incomplete'));
  });
  osm.on('tileunload',({tile})=>{
    failedTiles.delete(tile);
    if(!failedTiles.size) issue('osm');
  });
  osm.addTo(map);
  box.tabIndex=0;
  box.dataset.ffPolished='1';
  box.setAttribute('role','application');
  box.addEventListener('focus',()=>map.scrollWheelZoom.enable());
  box.addEventListener('mouseleave',()=>map.scrollWheelZoom.disable());
  box.addEventListener('blur',()=>map.scrollWheelZoom.disable());
  box.addEventListener('click',e=>{
    if (e.target.closest('.leaflet-control,.leaflet-popup')) return;
    if (takePoint(map.mouseEventToLatLng(e))) {
      e.stopPropagation();
      e.preventDefault();
    }
  },true);
  map.on('popupopen',({popup})=>{
    const close=popup.getElement()?.querySelector('.leaflet-popup-close-button');
    if(close) close.setAttribute('aria-label',t('Sulje kohde','Close feature'));
  });
  map.on('click',({latlng:p})=>openCard(p,t('Valittu piste','Selected point'),p.lat.toFixed(5)+', '+p.lng.toFixed(5)));
  map.on('moveend',()=>{updateOfficialLayers();schedulePotentialSpotUpdate();});
  if ('ResizeObserver' in window) new ResizeObserver(()=>map.invalidateSize({pan:false})).observe(box);
}
