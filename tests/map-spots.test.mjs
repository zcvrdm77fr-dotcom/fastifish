import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scoreCandidates } from '../web/map/model.js';
import { selectSpots } from '../web/map/ranking.js';
import { polygonAnchor, distance } from '../web/map/depth/geometry.js';
import { readConditions, weatherAdjustment } from '../web/map/weather.js';
import { loadInland } from '../web/map/depth/query.js';
import { loadSubstrate } from '../web/map/gtk-substrate.js';
import { loadStructures } from '../web/map/fishing-structures.js';
import { depthElement } from '../web/map/depth/samples.js';

const bounds = { south: 60.4, north: 60.5, west: 22.01, east: 22.1 };
const place = { lat: 60.4615, lon: 22.021 };
const reef = { ...place, _habitatType: 'reef', id: 'reef' };
const bank = { ...place, _depthType: 'steep_break', _depth: 3, _otherDepth: 10, _gradient: .06, id: 'edge' };
const seabed = { ...place, id: 'bottom', _substrateType: 'rocky_bottom' };
const rock = { ...place, _structureType: 'rock', type: 'node', id: 8 };
const reeds = { ...place, _structureType: 'reedbed', _shore: [
  { lat: place.lat-.0003, lon: 22.010 }, { lat: place.lat-.0003, lon: 22.050 }
] };
const score = (items, species = 'ahven', month = 6) => scoreCandidates(items, bounds, species, true, month);

function viewport(zoom, width = 1150, height = 750) {
  const scale = 256 * 2 ** zoom / 360;
  const project = ([lat,lon]) => ({
    x: width / 2 + scale * (lon - place.lon), y: height / 2 - scale * 2 * (lat - place.lat)
  });
  return { getZoom: () => zoom, getSize: () => ({ x: width, y: height }), latLngToContainerPoint: project };
}

test('national data shows Naantalinsalmi without any live layer or high score', () => {
  const data = JSON.parse(readFileSync(new URL('../kalapaikat.json', import.meta.url))).spots;
  const spots = selectSpots(score(data, 'hauki'), viewport(14));
  assert.ok(spots.some(s => s.name === 'Naantalinsalmi' && s.structureScore < 60));
  assert.equal(score([{ ...rock, tags: { access: 'private' } }, { ...rock, lat: NaN }, { ...rock, lon: 24 }]).length, 0);
});

test('a reef, name, or duplicated feature cannot manufacture a perfect score', () => {
  const single = score([reef])[0].score;
  assert.ok(single < 70);
  const copies = Array.from({length: 100}, (_, id) => ({...reef, id, tags:{ name: 'Test' }}));
  assert.ok(score(copies).every(s => s.score === single));
  const combo = score([reef, bank, seabed, reeds])[0];
  assert.ok(combo.score > single);
  assert.equal(combo.support.length, 2);
  assert.equal(combo.score, score([reef, bank, seabed, reeds, ...copies])[0].score);
  assert.ok(score([reef, bank, seabed, reeds]).every(s => s.score < 95));
});

test('only actual water features near a reed line get a bonus, never the reeds themselves', () => {
  assert.deepEqual(score([reeds]), []);
  const near = score([bank, reeds], 'hauki')[0];
  assert.ok(near.extra > 0);
  assert.equal(near.support[0].metres, 33);
  assert.equal(score([bank, reeds], 'siika')[0].extra, 0);
  const ring = [ ...reeds._shore, {lon:22.050, lat:60.47}, {lon:22.010, lat:60.47}, reeds._shore[0] ];
  assert.deepEqual(score([bank, { ...reeds, _closed: true, _shore: ring }]), []);
  assert.equal(score([{ ...bank, lat: 60.49 }, reeds])[0].extra, 0);
});

test('species, season, gradient, and data resolution actually affect ranking', () => {
  const flat = { ...bank, _depthType:'pike_flat', _depth:1, _otherDepth:2, _gradient:0 };
  assert.ok(score([flat],'hauki',4)[0].score > score([flat],'kuha',4)[0].score);
  assert.ok(score([flat],'hauki',4)[0].score > score([flat],'hauki',7)[0].score);
  assert.ok(score([bank],'kuha')[0].score > score([{...bank,_gradient:.01}],'kuha')[0].score);
  assert.ok(score([bank])[0].score > score([{ ...bank, _depthDataset:'emodnet' }])[0].score);
  assert.ok(score([seabed])[0].score > score([{ ...seabed, _gtkScale:'1:250 000' }])[0].score);
  assert.notEqual(depthElement('depth_break',place,{id:'area-1'}).id,
    depthElement('depth_break',{...place,lat:60.9},{id:'area-1'}).id);
});

test('1000 markers a centimetre apart yield a single winner even at maximum zoom', () => {
  const spots = Array.from({ length:1000 }, (_,i) => ({
    ...rock, id:String(i), lon: place.lon + i * .01 / 55000, structureScore:i===800?76:60, typeKey:'rock'
  }));
  for (const zoom of [6,10,12,14,16,18]) {
    const visible = selectSpots(spots, viewport(zoom), 0);
    assert.equal(visible.length, 1);
    assert.equal(visible[0].id, '800');
  }
  spots[0].combinedScore = 78;
  assert.equal(selectSpots(spots,viewport(15),75)[0].id, '0');
  assert.equal(selectSpots(spots,viewport(15),80).length,0);
  assert.equal(selectSpots(spots,viewport(15),80,id=>id==='70')[0].id,'70');
});

test('wide and phone maps enforce ground and screen distance, independent of input order', () => {
  const spots = Array.from({length:1000}, (_,i) => ({
    lat:place.lat+((i%25)-12)*.004, lon:place.lon+(Math.floor(i/25)-20)*.009,
    id:String(i), typeKey: i%2?'reef':'rock', structureScore: 40 + i%44
  }));
  for (const zoom of [9,11,12,13,14,16,18]) for (const width of [390,1300]) {
    const map = viewport(zoom, width);
    const chosen = selectSpots(spots,map);
    assert.deepEqual(chosen,selectSpots(spots.slice().reverse(),map));
    assert.ok(chosen.length && chosen.length <= 20);
    for (const [i,a] of chosen.entries()) for (const b of chosen.slice(i+1)) {
      const px = spot => map.latLngToContainerPoint([spot.lat,spot.lon]);
      assert.ok(distance(a,b) >= (a.typeKey===b.typeKey ? 650 : 420));
      assert.ok(Math.hypot(px(a).x-px(b).x,px(a).y-px(b).y) >= (width<640 ? 94 : 106));
    }
  }
});

test('polygon sample stays inside the feature and outside its holes', () => {
  const point = polygonAnchor({type:'Polygon',coordinates:[
    [[0,0],[10,0],[10,10],[0,10],[0,0]], [[2,1],[9,1],[9,9],[2,9],[2,1]]
  ]});
  assert.ok(point.lon>0 && point.lon<2 && point.lat>0 && point.lat<10);
});

test('regional forecast uses its timezone and ignores missing, stale and incomplete records', () => {
  const now=Date.parse('2026-07-14T09:00:00Z');
  const times = Array.from({length:7},(_,i)=>'2026-07-14T'+String(i+6).padStart(2,'0')+':00');
  const hourly = { time:times,pressure_msl:[1013,1013,1013,1012,1012,1011,1010],
    wind_speed_10m:Array(7).fill(4), wind_direction_10m:Array(7).fill(0),
    temperature_2m:Array(7).fill(15),cloud_cover:Array(7).fill(75) };
  const data = { hourly, daily:{time:['2026-07-14'],sunrise:[times[6]]},utc_offset_seconds:10800 };
  const w = readConditions(data,now);
  assert.ok(w.isPrimeTime);
  assert.equal(w.delta,-3);
  assert.equal(readConditions(data, now + 86400000),null);
  const spot=score([bank,reeds],'hauki')[0];
  const good=weatherAdjustment(spot,'hauki',w);
  assert.equal(good.exposure,2);
  assert.ok(good.combinedScore > weatherAdjustment(spot,'hauki',{ ...w, wind:13, delta:6 }).combinedScore);
  hourly.cloud_cover[6]=null;
  assert.equal(readConditions(data,now),null);
  assert.equal(readConditions({},now),null);
});

test('a failed lake index or tile is never permanently cached as empty', async t => {
  const signal = new AbortController().signal;
  let idx=0, tile=0;
  t.mock.method(globalThis,'fetch',async url=>{
    if (url.includes('manifest')) {
      if (++idx===1) throw new Error('timeout');
      return Response.json({tileSizeDegrees:2, tiles:['60_22']});
    }
    if (++tile===1) return new Response('',{status:503});
    return Response.json({spots:[{...place,kind:'pike_flat',score:99,id:'syke-1',minDepth:1,maxDepth:2}]});
  });
  await assert.rejects(loadInland(bounds,signal));
  assert.ok((await loadInland(bounds,signal)).partial);
  const {items}=await loadInland(bounds,signal);
  assert.equal(items.length,1);
  assert.ok(score(items,'hauki')[0].score < 75);
  await loadInland(bounds,signal);
  assert.equal(tile,2);
});

test('coarse GTK fallback requests supported fields and emits one marker per polygon', async t => {
  const calls = [];
  t.mock.method(globalThis,'fetch',async url=>{
    calls.push(url);
    if (calls.length===1) return Response.json({features:[]});
    const geometry = {type:'Polygon', coordinates:[[[22,60],[23,60],[23,61],[22,61],[22,60]]]};
    return Response.json({features:[{geometry,properties:{OBJECTID:42,FOLK_5_SUBSTRATE_CLASS:'5. Rock & Boulders'}}]});
  });
  const result = await loadSubstrate(bounds,new AbortController().signal);
  assert.equal(result.items.length,1);
  assert.equal(result.items[0]._gtkScale,'1:250 000');
  assert.ok(!calls[1].includes('CONFIDENCE_TOTAL'));
});

test('OSM outage on one host falls back to the other without creating reed pins', async t => {
  let calls=0;
  t.mock.method(globalThis,'fetch',async ()=>{
    if (++calls===1) throw new Error('timeout');
    return Response.json({elements:[
      {type:'way',id:1,tags:{wetland:'reedbed'},geometry:reeds._shore},
      {type:'node',id:2,tags:{natural:'reef'},...place}
    ]});
  });
  const result=await loadStructures(bounds,new AbortController().signal);
  assert.equal(calls,2);
  assert.equal(score(result.items).length,1);
});

test('lake depth contrasts require a different depth band within the same lake', () => {
  const shallow = {...bank, _depthDataset:'syke', id:'syke-12.123-5',_depthType:'shallow_edge',_depth:3,_otherDepth:6};
  const deep = {...shallow, id:'syke-12.123-6', _depthType:'deep_edge', _depth:6, _otherDepth:10, lon:22.022};
  assert.ok(score([shallow,deep])[0].extra>0);
  assert.equal(score([shallow,{...deep,id:'syke-15.001-1'}])[0].extra,0);
  assert.equal(score([shallow,{...shallow,id:'syke-12.123-8'}])[0].extra,0);
  assert.ok(score([shallow])[0].score>score([{...shallow,_areaM2:1e6}])[0].score);
});
