import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluate,speciesNames,type Context,type Species} from '../lib/fishingEngine';
const c:Context={at:new Date('2026-06-21T09:00:00Z'),lat:61.5,lon:23.7,clarity:'clear',shore:270,species:'hauki',
 weather:{at:'2026-06-21T09:00:00Z',pressure:1009,pressure3h:1010,waterTemp:15,waterSource:'measured',wind:4,direction:270,cloud:10}};
test('four species, bounded scores, exact 3 h trend and three unique ranked lures',()=>{
 for(const species of Object.keys(speciesNames) as Species[]){
  const r=evaluate({...c,species});assert(r.score!==null&&r.score>=0&&r.score<=100);assert.equal(r.delta,-1);
  assert.equal(r.coverage,100);assert.equal(new Set(r.lures.map(l=>l.name)).size,3);
  assert.equal(r.lures[0].color,'Muikku');
 }
});
test('data gaps stay explicit; adverse visibility selects a high-contrast palette',()=>{
 const r=evaluate({...c,weather:null});assert.equal(r.score,null);assert.equal(r.delta,null);
 assert.equal(evaluate({...c,clarity:'murky',weather:{...c.weather!,cloud:90}}).lures[0].color,'UV-chartreuse');
 const other=evaluate({...c,shore:90});assert(other.score!<evaluate(c).score!);
 assert(evaluate({...c,weather:{...c.weather!,waterTemp:null}}).coverage<100);
});
