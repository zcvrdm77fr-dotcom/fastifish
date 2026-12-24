import test from 'node:test';
import assert from 'node:assert/strict';
import { worldWeather } from '../backend/world-weather.js';

test('international forecasts validate coordinates, use only a private key and cache by format', async t => {
  const prior = process.env.OPEN_METEO_API_KEY;
  t.after(() => {
    if (prior === undefined) delete process.env.OPEN_METEO_API_KEY;
    else process.env.OPEN_METEO_API_KEY=prior;
  });
  const reply = async query => {
    const res = {
      code:200, set(){}, status(code){this.code=code;return this;},
      json(data){return {status:this.code,data};}
    };
    return worldWeather({query},res);
  };
  const query={lat:'38.72',lon:'-9.14'};
  const urls=[];
  const data={daily:{time:[1]},hourly:{time:[1]}};
  t.mock.method(globalThis,'fetch',async url=>{
    urls.push(new URL(url));
    return {ok:true,json:async()=>data};
  });
  delete process.env.OPEN_METEO_API_KEY;
  assert.equal((await reply(query)).status,503);
  process.env.OPEN_METEO_API_KEY='test-value';
  for(const lat of ['',undefined,'NaN','91','-91','2&extra=1']) {
    assert.equal((await reply({...query,lat})).status,400);
  }
  assert.equal(urls.length,0);
  assert.deepEqual(await reply(query),{status:200,data});
  await reply(query);
  await reply({...query,unix:'1'});
  assert.equal(urls.length,2);
  assert.equal(urls[0].origin,'https://customer-api.open-meteo.com');
  assert.equal(urls[0].searchParams.get('apikey'),'test-value');
  assert.equal(urls[1].searchParams.get('timeformat'),'unixtime');
});
