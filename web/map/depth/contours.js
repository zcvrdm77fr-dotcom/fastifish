// EMODnet DTM 2024, 1/16 arc minute, signed elevation relative to LAT.
// The standard WMS contours start at 50 m. These additional lines are estimates.
const endpoint='https://erddap.emodnet.eu/erddap/griddap/bathymetry_dtm_2024.json?elevation';
const levels=[5,10,15,20,30,40];
const spacing=1/960;

export function coastalLines(table) {
  const {columnNames,rows}=table;
  if (columnNames.join(',')!=='latitude,longitude,elevation' || !rows.length || rows.length>120000) throw Error('Grid format');
  const width=rows.findIndex(row=>row[0]!==rows[0][0]);
  if (width<2 || rows.length%width) throw Error('Incomplete grid');
  const lines=new Map(levels.map(level=>[level,[]]));
  // Marching squares. Never connect points across land, missing data or a gap.
  for(let i=width+1;i<rows.length;i++) {
    if (i%width===0) continue;
    const corners=[rows[i-width-1],rows[i-width],rows[i],rows[i-1]];
    if (!corners.every(([lat,lon,h])=>Number.isFinite(lat) && Number.isFinite(lon) &&
      Number.isFinite(h) && h<0 && h>=-500)) continue;
    const [a,b,c,d]=corners;
    if (a[0]!==b[0] || c[0]!==d[0] || a[1]!==d[1] || b[1]!==c[1] ||
        Math.abs(Math.abs(b[1]-a[1])-spacing)>1e-6 || Math.abs(Math.abs(d[0]-a[0])-spacing)>1e-6) continue;
    const depths=corners.map(p=>-p[2]);
    const low=Math.min(...depths), high=Math.max(...depths);
    for(const level of levels) {
      if(level<=low || level>high) continue;
      const hits=[];
      for(let j=0;j<4;j++) {
        const k=(j+1)%4;
        if ((depths[j]<level)===(depths[k]<level)) continue;
        const f=(level-depths[j])/(depths[k]-depths[j]);
        const p=corners[j], q=corners[k];
        hits.push([p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])]);
      }
      // Choose which two corners connect in a saddle by bilinear interpolation.
      if(hits.length===4 && (depths[0]-level)*(depths[2]-level)<(depths[1]-level)*(depths[3]-level))
        hits.push(hits.shift());
      for(let j=0;j<hits.length;j+=2) {
        const p=hits[j], q=hits[j+1];
        if(p[0]!==q[0] || p[1]!==q[1]) lines.get(level).push([p,q]);
      }
    }
  }
  return lines;
}

let timer, controller, group, cached;
function draw(map,lines) {
  group?.remove();
  group=L.layerGroup().addTo(map);
  const labels=[], size=map.getSize();
  for(const [level,segments] of lines) {
    if (!segments.length) continue;
    L.polyline(segments,{color:'#06688c',weight:level%10===0?1.7:1.1,opacity:.8,
      interactive:false}).addTo(group).bringToBack();
    for(const [a,b] of segments) {
      if(labels.length>=18) break;
      const point=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      const px=map.latLngToContainerPoint(point);
      if(px.x<30 || px.x>size.x-64 || px.y<55 || px.y>size.y-95 ||
        labels.some(other=>other.distanceTo(px)<115)) continue;
      labels.push(px);
      const icon=L.divIcon({className:'depth-label',iconSize:[46,18],html:'≈'+level+' m'});
      L.marker(point,{icon,interactive:false,keyboard:false,zIndexOffset:-1000}).addTo(group);
    }
  }
}

export function updateCoastalContours(map,active,report) {
  clearTimeout(timer);
  controller?.abort();
  report('');
  const bounds=map.getBounds();
  if(!active || map.getZoom()<12 || !bounds.intersects([[59,18],[66,31]])) {
    group?.remove();
    group=null;
    return;
  }
  if(cached?.bounds.contains(bounds)) {
    draw(map,cached.lines);
    return;
  }
  const area=bounds.pad(.12);
  const range=(min,max)=>'%5B('+(min-spacing).toFixed(5)+'):1:('+(max+spacing).toFixed(5)+')%5D';
  const lat=range(area.getSouth(),area.getNorth()), lon=range(area.getWest(),area.getEast());
  const cells=(4+(area.getNorth()-area.getSouth())/spacing)*(4+(area.getEast()-area.getWest())/spacing);
  if(cells>120000) {
    group?.remove();
    report('zoom');
    return;
  }
  controller=new AbortController();
  const {signal}=controller;
  timer=setTimeout(async ()=>{
    report('loading');
    try {
      const response=await fetch(endpoint+lat+lon,{signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])});
      if(!response.ok) throw Error('Grid unavailable');
      const data=await response.json();
      if(signal.aborted) return;
      const lines=coastalLines(data.table);
      cached={bounds:area,lines};
      draw(map,lines);
      report('');
    } catch {
      if(!signal.aborted) {
        group?.remove();
        report('error');
      }
    }
  },350);
}
