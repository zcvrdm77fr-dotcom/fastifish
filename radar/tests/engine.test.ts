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

import {readForecast} from '../supabase/functions/_shared/forecast';
test('the three-hour baseline crosses midnight and inland water is never air temperature',async()=>{
 const ms=Date.parse('2026-07-14T01:20:00Z'),s=Math.floor(ms/3600000)*3600;
 const mock:typeof fetch=async input=>{
   const u=new URL(String(input));assert.equal(u.searchParams.get('latitude'),'61.50');
   assert.equal(u.searchParams.get('start_date'),'2026-07-13');
   return Response.json({hourly:{time:[s-10800,s],pressure_msl:[1004,1001],wind_speed_10m:[2,4],wind_direction_10m:[80,30],cloud_cover:[55,60]}});
 };
 const w=await readForecast(61.50024,23.75123,'lake',ms,mock);
 assert.equal(w.pressure3h,1004);assert.equal(w.pressure,1001);assert.equal(w.waterTemp,null);
});
