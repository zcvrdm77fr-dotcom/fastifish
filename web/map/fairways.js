import { chart, byId, t, enabled, issue, dateOf } from './instance.js';
import { openCard, limitText, lakeWms, seaWms, meters } from './details.js';
import { fetchVaylapilviCollection } from './service.js';
import { updateCoastalContours } from './depth/contours.js';
import { loadStructures } from './fishing-structures.js';

let pending, timer, ramps;
const tiles=new Map();
const groups=new Map();
const source='Väylävirasto';
const keys={
  lines:['vaylat_uusi','Väylät','Fairways'],
  marks:['turvalaitteet_uusi','Turvalaitteet','Aids to navigation'],
  limits:['vesivaylien_nopeusrajoitusalueet','Nopeusrajoitukset','Speed limits']
};

function overlay(id, url, layers, minZoom, opacity, active) {
  const map=chart.seaChartMap;
  if (!tiles.has(id)) {
    const tile=L.tileLayer.wms(url,{layers,format:'image/png',transparent:true,opacity,
      version:'1.1.1',minZoom,maxNativeZoom:15,maxZoom:18,updateWhenIdle:true,bounds:[[59,18],[71,33]]});
    tile.on('loading',()=>issue(id));
    tile.on('tileerror',()=>{ if (map.hasLayer(tile)) issue(id,id+t(' · taso ei latautunut',' · layer failed')); });
    tiles.set(id,tile);
  }
  const tile=tiles.get(id);
  if (tile.wmsParams.layers!==layers) tile.setParams({layers},true);
  if (active && map.getZoom()>=minZoom) {
    if (!map.hasLayer(tile)) tile.addTo(map);
    else if (tile._ffLayers!==layers) tile.redraw();
    tile._ffLayers=layers;
  }
  else { tile.remove(); issue(id); }
}

// Group nearby points in screen space. A group never represents a measured location.
function points(group,items) {
  const map=chart.seaChartMap;
  const zoom=map.getZoom(), cell=zoom<11?76:zoom<14?54:0;
  const bins=new Map();
  for (const item of items) {
    if (!map.getBounds().contains(item.p)) continue;
    const px=map.project(item.p);
    const key=cell?Math.floor(px.x/cell)+':'+Math.floor(px.y/cell):bins.size;
    if (!bins.has(key)) bins.set(key,[]);
    bins.get(key).push(item);
  }
  for (const entries of bins.values()) {
    const item=entries[0], count=entries.length;
    const title=count>1 ? count+' · '+t('Lähennä','Zoom in') : item.name;
    const icon=L.divIcon({className:'chart-point',iconSize:[44,44],iconAnchor:[22,22],
      html:`<i class="map-key ${item.kind} ${count>1?'cluster':''}">${count>1?count:item.glyph}</i>`});
    const marker=L.marker(item.p,{icon,title,bubblingMouseEvents:false}).addTo(group);
    marker.getElement()?.setAttribute('aria-label',title);
    marker.on('click',()=> count>1 ? map.setView(item.p, Math.min(18,zoom+2)) :
      openCard(item.p,item.name,item.source,item.note));
  }
}

async function boatLayer(id,group,bbox,signal) {
  const [collection,fi,en]=keys[id];
  const data=await fetchVaylapilviCollection('vesivaylatiedot:'+collection,bbox,1000,signal);
  if (signal.aborted) return;
  if (!Array.isArray(data.features)) throw Error();
  if (data.numberMatched>data.features.length || data.links?.some(link=>link.rel==='next'))
    issue(id,t(fi,en)+t(' · osittainen',' · partial'));
  const stamp=data.features[0]?.properties?.irrotus_pvm?.slice(0,10);
  dateOf(id,stamp);
  const credit=[source,stamp].filter(Boolean).join(' · ');
  if(id==='marks') {
    const items=[];
    const seen=new Set();
    for(const f of data.features) {
      const props=f.properties, geo=f.geometry;
      const coords=geo?.type==='Point'?[geo.coordinates]:geo?.type==='MultiPoint'?geo.coordinates:[];
      // One aid can be referenced by several fairways at the same coordinate.
      const hazard=[3,4,5,6,7].includes(Number(props.navigointilajikoodi));
      for(const xy of coords) {
        const key=[props.turvalaitenumero||f.id, ...xy].join(',');
        if(seen.has(key)) continue;
        seen.add(key);
        items.push({p:L.GeoJSON.coordsToLatLng(xy),kind:hazard?'hazard':'marks',
        glyph:hazard?'!':'',name:props.nimifi || t('Turvalaite','Aid to navigation'),
        source:credit,note:props.turvalaitetyyppifi});
      }
    }
    points(group,items);
    return;
  }
  if (id==='limits') chart.limits=data.features;
  L.geoJSON(data,{bubblingMouseEvents:false,
    style:id==='lines'?{color:'#075784',weight:3,opacity:.89}:{color:'#9b2248',weight:2,fillOpacity:.16,dashArray:'6 4'},
    onEachFeature:(f,layer)=>{
      layer.on('click',({latlng})=>{
        const props=f.properties;
        openCard(latlng,props.nimifi || props.nimisijainti || t(fi,en),credit,
          id==='limits'?limitText(props):props.vaylaluokkafi);
      });
    }
  }).addTo(group);
}

async function boatRamps(group,signal) {
  ramps ??= fetch('/web/map/ramps.json').then(r=>{if(!r.ok)throw Error();return r.json();})
    .catch(e=>{ramps=null;throw e;});
  const data=await ramps;
  if (signal.aborted) return;
  points(group,data.map(([,lat,lon,name,date])=>({name,p:L.latLng(lat,lon),kind:'ramps',glyph:'',
    source:'Jyväskylän yliopisto · LIPAS · '+date,
    note:t('Vesillelaskupaikka. Tarkista luiskan sijainti, soveltuvuus ja käyttöoikeus.',
      'Launching facility. Verify ramp position, suitability and access.')})));
}

async function hazards(group,bounds,signal) {
  const result=await loadStructures(bounds,signal,true);
  if(signal.aborted) return;
  if (result.partial) issue('rocks',t('Karikot · osittainen','Rocks · partial'));
  points(group,result.items.map(el=>({p:L.latLng(el.lat,el.lon),kind:'rocks',glyph:'',
    name:el.tags.name || (el._structureType==='shoal'?t('Matalikko','Shoal'):t('Kivi tai karikko','Rock or reef')),
    source:'© OpenStreetMap',note:t('Sijainti voi olla alueen sisäpiste.','May indicate a point inside a larger feature.')})));
}

function render() {
  const map=chart.seaChartMap, z=map.getZoom(),boat=chart.mode==='boat';
  const b=map.getBounds(), bounds={west:b.getWest(),south:b.getSouth(),east:b.getEast(),north:b.getNorth()};
  const bbox=Object.values(bounds);
  const signal=pending.signal;
  const add=(id,fn,fi,en)=>{
    if (!enabled(id)) return;
    const group=L.layerGroup().addTo(map);
    groups.set(id,group);
    fn(group).catch(()=>{ if(!signal.aborted) issue(id,t(fi,en)+t(' ei latautunut',' unavailable')); });
  };
  if (z>=8) add('ramps',group=>boatRamps(group,signal),'LIPAS','LIPAS');
  if(boat && z>=10) {
    for(const [id,[,fi,en]] of Object.entries(keys)) add(id,group=>boatLayer(id,group,bbox,signal),fi,en);
    if(z>=12) add('rocks',group=>hazards(group,bounds,signal),'Karikkotaso','Rock layer');
  }
  meters();
}

export function updateOfficialLayers() {
  const map=chart.seaChartMap;
  if (!map) return;
  clearTimeout(timer);
  pending?.abort();
  pending=new AbortController();
  chart.limits=null;
  for(const [id,group] of groups) { group.remove(); issue(id); }
  groups.clear();
  updateContours();
  timer=setTimeout(render,300);
}

export function updateContours() {
  const map=chart.seaChartMap;
  const boat=chart.mode==='boat';
  overlay('Syke',lakeWms,boat?'EL.ContourLine,EL.SpotElevation':'EL.ContourLine',12,.82,enabled('lakes'));
  overlay('EMODnet',seaWms,'emodnet:contours',11,.8,enabled('sea'));
  updateCoastalContours(map,enabled('sea'),status=>issue('coast',{
    loading:t('Ladataan merikäyriä…','Loading sea contours…'),
    error:t('Meren 5–40 m käyrät eivät latautuneet','5–40 m sea contours unavailable'),
    zoom:t('Lähennä nähdäksesi 5–40 m käyrät','Zoom in for 5–40 m contours')
  }[status]));
  byId('depthZoom').hidden=map.getZoom()>=12 || !(enabled('lakes') || enabled('sea'));
  byId('chartHint').textContent=map.getZoom()<12
    ?t('Lähennä tasolle 12 nähdäksesi yksityiskohdat.','Zoom to level 12 for details.')
    :t('Napauta kohdetta. Aineistossa on aukkoja.','Tap a feature. Coverage is incomplete.');
}
