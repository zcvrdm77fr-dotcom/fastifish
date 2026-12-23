import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('map imports use one deployment version and retain their original offline keys', async () => {
  const handlers = {}, origin = 'https://fastfishin.com';
  const entries = new Map(), requests = [];
  let offline = false;
  const worker = readFileSync(new URL('../sw.js',import.meta.url), 'utf8');
  vm.runInNewContext(worker, {
    Request, Response, URL,
    self: {location:{origin}, addEventListener:(type,fn)=>{handlers[type]=fn;}},
    caches: {
      open: async () => ({ put: async (req,response) => entries.set(req.url,response) }),
      match: async req => entries.get(req.url)
    },
    fetch: async req => {
      if (offline) throw new Error('offline');
      requests.push(new URL(req.url));
      return new Response('ok');
    }
  });
  const request = async path => {
    let output;
    handlers.fetch({request:new Request(origin+path),respondWith:value=>{output=value;}});
    assert.equal(await (await output).text(), 'ok');
  };
  const paths=['/web/map/view.js','/web/map/depth/samples.js','/web/map/gtk-habitats.js?v=15'];
  for (const path of paths) await request(path);
  const versions=requests.map(url=>url.searchParams.get('v'));
  assert.ok(versions[0] && versions[0] !== '15');
  assert.equal(new Set(versions).size,1);
  assert.deepEqual([...entries.keys()],paths.map(p=>origin+p));
  offline = true;
  for (const path of paths) await request(path);
});
