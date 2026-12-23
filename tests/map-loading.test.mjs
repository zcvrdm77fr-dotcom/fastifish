import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { actions } from '../web/actions.js';
import { chart } from '../web/map/instance.js';
import { spotsState as state } from '../web/map/state.js';

test('map keeps independent results while panning, retrying, filtering and disabling', async t => {
  const ui = { value:'hauki', querySelector:()=>null, add() {}, dataset:{}, classList:{toggle(){}} };
  globalThis.Option = class {};
  globalThis.document = {
    addEventListener(){}, querySelector:()=>true,
    getElementById: id => ['speciesSelect','locationSelect','potentialSpotSpecies','potentialSpotStatus'].includes(id) ? ui : null
  };
  let lat = 60.46, zoom = 13, requests = 0, releaseOld, releaseNew, releaseBase;
  const place = (id, y) => ({ type:'node',id,lat:y,lon:22.021,tags:{leisure:'fishing'} });
  const point = (id, y) => ({ ...place(id,y), _depthType:'depth_break' });
  const map = chart.seaChartMap = {
    getCenter: () => ({lat, lng:22.021}), getBounds: () => ({ getWest:()=>22, getEast:()=>22.04, getSouth:()=>lat-.01, getNorth:()=>lat+.01 }),
    getZoom:()=>zoom, getSize:()=>({x:900,y:700}), latLngToContainerPoint:()=>({x:340,y:312})
  };
  state.potentialSpotLayerGroup = {clearLayers(){}};
  state.potentialSpotsWanted = true;
  let rendered = [];
  actions.drawPotentialSpotMarkers = spots => { rendered = spots; };
  t.mock.method(globalThis, 'fetch', async url => {
    if(url !== '/kalapaikat.json') throw new Error('No external network');
    if (!requests++) return new Response('',{status:503});
    return new Promise(resolve => {
      releaseBase=()=>resolve(Response.json({spots:[place(73,60.46),place(74,61.55)]}));
    });
  });
  const empty = async () => ({items:[]});
  globalThis.window = {
    addEventListener(){},
    ensureMapAnalysisModules: async () => ({
      loadSubstrate: empty, loadHabitat: empty, loadStructures: async () => { throw new Error('One source down'); },
      loadInland: async () => ({items:[point('local',lat)]}),
      loadMarine: () => new Promise(resolve=>{
        if (lat===60.46) releaseOld=()=>resolve({items:[point('outdated',61.55)]});
        else releaseNew=()=>resolve({items:[point('fresh',61.55)]});
      })
    })
  };
  const { updatePotentialSpots, togglePotentialSpots, renderPotentialSpotMarkers } = await import('../web/map/spots.js');
  t.after(() => togglePotentialSpots(false));
  updatePotentialSpots();
  await wait(100);
  assert.deepEqual(rendered.map(s=>s.id),['local']);
  releaseBase();
  await wait(100);
  assert.equal(requests,2);
  assert.deepEqual(rendered.map(s=>s.id),['node-73','local']);
  assert.ok(state.failures.has('osm'));
  lat = 61.55;
  updatePotentialSpots();
  await wait(100);
  releaseNew();
  await wait(90);
  releaseOld();
  await wait(90);
  assert.deepEqual(rendered.map(s=>s.id),['node-74','local','fresh']);
  assert.equal(state.pending,0);
  ui.value='kuha';
  renderPotentialSpotMarkers();
  assert.ok(rendered.find(s=>s.id==='fresh').fit>0);
  assert.equal(requests,2);
  zoom=8;
  updatePotentialSpots();
  assert.deepEqual(rendered.map(s=>s.id),['node-74']);
  zoom=13;
  lat=60.46;
  updatePotentialSpots();
  await wait(20);
  togglePotentialSpots(false);
  releaseOld();
  await wait(80);
  assert.deepEqual(state.potentialSpotLastSpots,[]);
  assert.deepEqual(state.potentialSpotLastElements,[]);
  assert.equal(state.pending,0);
  assert.equal(map.getZoom(),13);
});
