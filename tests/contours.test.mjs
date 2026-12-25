import { test } from 'node:test';
import { deepEqual, equal, throws } from 'node:assert/strict';
import { coastalLines } from '../web/map/depth/contours.js';

function grid(...heights) {
  return {
    columnNames:['latitude','longitude','elevation'],
    rows:heights.map((height,i)=>[60+Math.floor(i/2)/960,22+(i%2)/960,height])
  };
}

test('interpolates signed elevations at actual coordinates and respects the level range',()=>{
  const lines=coastalLines(grid(-2,-8,-2,-8));
  deepEqual(lines.get(5),[[[60,22+1/1920],[60+1/960,22+1/1920]]]);
  equal(lines.get(10).length,0);
  equal(coastalLines(grid(-60,-80,-70,-90)).get(40).length,0);
  equal(coastalLines(grid(-2,-8,-8,-2)).get(5).length,2);
});

test('never interpolates over missing samples, land or grid gaps',()=>{
  for(const height of [-9999,NaN,null,0,1,'-5']) {
    equal(coastalLines(grid(-1,-9,-9,height)).get(5).length,0);
  }
  const sparse=grid(-1,-9,-1,-9);
  sparse.rows[1][1]=22.1; sparse.rows[3][1]=22.1;
  equal(coastalLines(sparse).get(5).length,0);
  throws(()=>coastalLines(grid(-2,-8,-9)));
});
