import { chart, t, byId, dateOf, issue } from './instance.js';
import { degToCompass, nearestHourIndex } from '../forecast/score.js';
import { fetchNamedForecast } from '../forecast/fmi-meter.js';
import { escapeHtml } from '../shared/html.js';

export const lakeWms = 'https://paikkatiedot.ymparisto.fi/geoserver/inspire_el/wms';
export const seaWms = 'https://ows.emodnet-bathymetry.eu/wms';
const none = () => t('ei syvyystietoa', 'no depth data');
const pointCache = new Map();

async function sample({lat,lng}, sea) {
  const layer=sea?'emodnet:mean':'EL.Syvyysalue';
  const d = .004;
  const query = new URLSearchParams({
    service:'WMS', version:'1.1.1', request:'GetFeatureInfo', srs:'EPSG:4326',
    layers:layer,query_layers:layer, styles:'',
    format:'image/png',info_format:'application/json',feature_count:1,
    bbox:[lng-d,lat-d,lng+d,lat+d].join(','),width:101,height:101,x:50,y:50
  });
  const result = await fetch((sea?seaWms:lakeWms)+'?'+query,{signal:AbortSignal.timeout(9000)});
  if (!result.ok) throw Error();
  const data = await result.json();
  if (!Array.isArray(data.features)) throw Error();
  if (sea) {
    // EMODnet:mean is a signed DTM elevation, not a sounding.
    const elevation=data.features[0]?.properties?.Depth;
    return Number.isFinite(elevation) && elevation<0 && elevation>=-500
      ? '≈ '+(-elevation).toFixed(1)+' m' : null;
  }
  const band = data.features[0]?.properties?.syvyysvali_m;
  // Never borrow a value from a nearby sounding or a fairway design draught.
  const match = String(band).match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*m?$/);
  return match ? match[1]+'–'+match[2]+' m' : null;
}

async function lookup(p) {
  const [lake,sea]=await Promise.allSettled([sample(p,false),sample(p,true)]);
  const failed=[lake.status==='rejected'?'Syke':'',sea.status==='rejected'?'EMODnet':''].filter(Boolean);
  return {value:lake.value||sea.value, source:lake.value?'Syke':sea.value?'EMODnet DTM (~125 m)':'Syke / EMODnet',failed};
}
function readDepth(p) {
  const id = p.lat + ',' + p.lng;
  if (!pointCache.has(id)) {
    if (pointCache.size > 40) pointCache.clear();
    pointCache.set(id,lookup(p).then(result=>{
      if(result.failed.length) pointCache.delete(id);
      return result;
    }));
  }
  return pointCache.get(id);
}

export async function windAt(p) {
  const data = await fetchNamedForecast({lat:+p.lat.toFixed(3),lon:+p.lng.toFixed(3)});
  const h=data.hourly, i=nearestHourIndex(h.time);
  if (!Number.isFinite(h.wind_speed_10m[i]) || h.wind_speed_10m[i]<0 ||
      !Number.isFinite(h.wind_direction_10m[i]) || Math.abs(Date.parse(h.time[i])-Date.now())>3600000) throw Error();
  return {wind:degToCompass(h.wind_direction_10m[i])+' '+h.wind_speed_10m[i].toFixed(1)+' m/s',
    temp: h.temperature_2m[i].toFixed(0)+' °C', time:h.time[i].slice(0,16).replace('T',' ')};
}

let windRequest=0;
export async function meters() {
  const version=++windRequest;
  issue('wind');
  if (chart.mode!=='boat') return;
  const wind=byId('chartWind'), temp=byId('chartTemp');
  wind.textContent=t('Tuuli','Wind')+' —';
  temp.textContent='— °C';
  try {
    const w=await windAt(chart.seaChartMap.getCenter());
    if (version!==windRequest) return;
    wind.textContent=t('Tuuli ','Wind ')+w.wind;
    temp.textContent=w.temp;
    dateOf('wind',w.time);
  } catch {
    if (version===windRequest) issue('wind',t('FMI · säätä ei saatu','FMI · weather unavailable'));
  }
}

// Test the actual polygon including holes, never the enclosing rectangle.
function ringContains([x,y], ring) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[i], [c,d]=ring[j];
    if ((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) inside=!inside;
  }
  return inside;
}
export function atPoint(p,geometry) {
  const polygons=geometry?.type==='Polygon'?[geometry.coordinates]:geometry?.type==='MultiPolygon'?geometry.coordinates:[];
  return polygons.some(poly=>poly.length && poly.every((ring,i)=>ringContains([p.lng,p.lat],ring)===(i===0)));
}
export function limitText(props) {
  return [props.rajoitustyyppi, props.suuruus ? props.suuruus+' km/h':'',props.lisatieto,props.poikkeus].filter(Boolean).join(' · ');
}
export function fillDetails(node,p) {
  const container=node.querySelector('[data-chart-info]');
  if (!container) return;
  const speed=chart.limits?.filter(f=>atPoint(p,f.geometry)).map(f=>limitText(f.properties)).filter(Boolean);
  container.innerHTML=`<p data-depth>${t('Syvyys','Depth')} · …</p><p data-wind>${t('Tuuli','Wind')} · …</p>
    <p>${t('Rajoitukset','Restrictions')} · ${speed?.length ? escapeHtml(speed.join(' / ')) :
    t('tarkista ennen lähtöä','check before departure')}</p>
    <a href="https://kalastusrajoitus.fi/" target="_blank" rel="noopener">${t('Kalastusrajoitukset ↗','Fishing restrictions ↗')}</a>`;
  const depth=container.querySelector('[data-depth]'),wind=container.querySelector('[data-wind]');
  readDepth(p).then(({value,source,failed})=>{
    depth.textContent=t('Syvyys','Depth')+' · '+(value||none())+' · '+source+
      (failed.length ? ' · '+failed.join(', ')+t(' ei latautunut',' unavailable'):'');
  });
  windAt(p).then(w=>{
    wind.textContent=t('Tuuli ','Wind ')+w.wind+' · FMI '+w.time;
  }).catch(()=>{wind.textContent=t('Tuuli · FMI ei saatavilla','Wind · FMI unavailable');});
}

export function openCard(p,name,source,note='') {
  const map=chart.seaChartMap;
  const body=document.createElement('div');
  body.className='chart-details';
  body.innerHTML=`<h3>${escapeHtml(name)}</h3><small>${escapeHtml(source)}</small><div data-chart-info></div>`;
  if (note) {
    const more=document.createElement('p');
    more.textContent=note;
    body.append(more);
  }
  fillDetails(body,p);
  L.popup({className:'ff-spot-card',maxWidth:Math.min(312,map.getSize().x-84),
    maxHeight:Math.max(150,Math.min(330,map.getSize().y-210)),
    autoPanPaddingTopLeft:[14,62],autoPanPaddingBottomRight:[12,104]})
    .setLatLng(p).setContent(body).openOn(map);
}
