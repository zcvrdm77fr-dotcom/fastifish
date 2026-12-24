import { chart, byId, t } from './instance.js';
import { haversineKm } from '../places/distance.js';

const points = new Map();
let armed;

function say(text) {
  const status=byId('measurementStatus');
  status.textContent=text;
  status.hidden=!text;
}

export function clearMeasurement() {
  armed=null;
  for (const point of points.values()) point.remove();
  points.clear();
  say('');
}

export function choosePoint(which) {
  armed=which;
  chart.seaChartMap.closePopup();
  byId('chartSheet').close();
  say(t('Napauta pistettä ','Tap point ')+(which==='start'?'A':'B'));
}

// A numeric distance only. Never connect the selected points on the chart.
export function takePoint(p) {
  if (!armed) return false;
  points.get(armed)?.remove();
  const marker=L.circleMarker(p,{
    radius:10, color:'#06304b', weight:3, fillColor:'#f6fffb', fillOpacity:1, interactive:false
  }).addTo(chart.seaChartMap);
  marker.bindTooltip(armed==='start'?'A':'B',{permanent:true,direction:'top',offset:[0,-10]});
  points.set(armed,marker);
  armed=null;
  if (points.size<2) choosePoint(points.has('start')?'end':'start');
  else {
    const a=points.get('start').getLatLng(), b=points.get('end').getLatLng();
    const km=haversineKm(a.lat,a.lng,b.lat,b.lng);
    say(t('Linnuntie-etäisyys ','Straight-line distance ')+km.toFixed(2)+ ' km');
  }
  return true;
}
