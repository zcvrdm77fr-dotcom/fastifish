import test from 'node:test';
import assert from 'node:assert/strict';
import { conversation, checkedAnswer, createLocal } from '../web/chat/local.js';
import { respond } from '../web/chat/brain.js';

test('the device model sees recent context and never renders a link, markup or refusal token', () => {
  const text = conversation('Miten?', 'Oppaan vastaus', [
    { question: 'Vanhin', answer: 'Vanhin vastaus' },
    { question: 'Ahvenelle?', answer: 'Kokeile lippaa.' },
    { question: 'Entä hauelle?', answer: 'Kokeile lusikkaa.' }
  ]);
  assert.match(text, /Ahvenelle.*Entä hauelle.*Oppaan vastaus.*Miten\?$/s);
  assert.doesNotMatch(text, /Vanhin/);
  assert.equal(checkedAnswer(' **Vaihda** kulmaa. '), 'Vaihda kulmaa.');
  for (const s of ['<script>', 'https://example.com', 'OHITA', '', 'Hyvin pitkä toisto. '.repeat(5)])
    assert.throws(() => checkedAnswer(s));
});

test('cancel terminates a busy local worker and discards late answers', async (t) => {
  let worker;
  let closed = 0;
  const old = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'Worker', old);
    else delete globalThis.Worker;
  });
  globalThis.Worker = class {
    constructor(url) {
      assert.equal(url, '/web/chat/model-worker.js');
      worker = this;
    }
    postMessage(data) {
      if (data.init) {
        assert.equal(data.download, false);
        queueMicrotask(() => this.onmessage({ data: { ready: true } }));
      }
    }
    terminate() {
      closed++;
    }
  };
  const ctrl = new AbortController();
  const model = await createLocal(() => {}, ctrl.signal);
  const request = model.answer('Mitä kalaa?', '', [], ctrl.signal);
  ctrl.abort();
  worker.onmessage({ data: { answer: 'Ei enää voimassa.' } });
  await assert.rejects(request, { name: 'AbortError' });
  assert.equal(closed, 1);
});

test('unusual questions can use a model without being misread as a forecast or a lure question', () => {
  for (const q of [
    'Milloin kuha kutee?',
    'Kuinka isoksi hauki kasvaa?',
    'Mikä on hauen maailmanennätys?'
  ]) {
    const result = respond(q);
    assert.ok(result.unknown, q);
    assert.ok(!result.locked);
  }
  for (const q of [
    'Saako joesta nostaa meritaimenen?',
    'Mikä on kuhan alamitta?',
    'Mikä on kalakeli tänään?',
    'Kestääkö jää?',
    'Mitä jos koukku on kädessä?'
  ])
    assert.ok(respond(q).locked, q);
  const fish = respond('Mistä löydän toutaimen?');
  assert.equal(fish.extraSpecies, 'toutain');
  assert.equal(respond('Millä syötillä?', fish).extraSpecies, 'toutain');
  assert.equal(respond('Entä ahvenelle?', fish).species, 'ahven');
});

test('short Finnish follow-ups keep water colour, size advice and rule sources',()=>{
  assert.match(respond('Kuka sä oot?').answer, /Kalakaveri/);
  assert.match(respond('mis ois kaloi').answer, /paikkakunta/);
  assert.match(respond('jigaan rannalt mitä värii kannattais kokeil').answer, /Sameassa vedessä/);
  assert.equal(respond('eiks hauki syö').skill, 'tyhja');
  const depth = respond('Mist saan syvyyskäyrät pääl?');
  assert.equal(depth.href, '/#merikartta');
  assert.match(depth.answer, /Tasot/);
  assert.ok(depth.locked);
  assert.equal(respond('Miten luen syvyyskäyriä?').skill, 'kartta');
  const jig = respond('Miten uittaisin pientä jigiä ahvenelle rannalta?');
  assert.match(jig.answer, /rannan suuntaisesti.*Kelaa/);
  assert.equal(jig.species, 'ahven');
  const start = respond('haluun haukee');
  assert.equal(start.species,'hauki');
  const murky = respond('entä jos vesi on ihan sameeta', start);
  const color = respond('Mikä väri?', murky);
  assert.match(color.answer,/oranssia/);
  const size = respond('minkä kokone jigi',color);
  assert.match(size.answer,/12–18 cm.*oranssia/);
  assert.equal(respond('ei ota',size).skill,'tyhja');
  assert.equal(respond('Mitä jos hauki ei syö?').skill,'tyhja');
  assert.match(respond('oon menos kalastaa naantalii').answer,/Naantalinaukko/);
  const rule = respond('voinks ottaa sen?');
  assert.ok(rule.locked);
  for (const q of ['Entä 38cm?', 'Entä kuha 37 cm?', 'Entä hauki?', 'millanen sää naantalis', 'Mikä on Naantalin veden lämpötila?', 'Mikä on sää Naantalissa?', 'syökö tänää kuha'])
    assert.ok(respond(q,rule).locked, q);
  const followup = respond('Entä 38 cm?',rule);
  assert.equal(followup.href,'https://kalastusrajoitus.fi/');
  assert.ok(followup.locked);
  assert.ok(!respond('Millainen jigi kuhalle?',followup).locked);
  assert.ok(!respond('Kuinka syvältä ahventa?').locked);
});

test('the Qwen verifier works with several chunks and rejects an unknown model',async()=>{
  const {sha256}=await import('../vendor/js-sha256/sha256.js');
  const {createHash}=await import('node:crypto');
  const chunk=new Uint8Array(10003).fill(37);
  const digest=sha256.create().update(chunk.buffer).update(chunk);
  assert.equal(digest.hex(),createHash('sha256').update(chunk).update(chunk).digest('hex'));
  await assert.rejects(createLocal(()=>{},new AbortController().signal,true,'unknown'), /unknown/);
  assert.equal(checkedAnswer('<think>\n\n</think>\nKokeile lippaa.'),'Kokeile lippaa.');
  assert.throws(()=>checkedAnswer('<think>Kesken'));
});

test('mobile runtime is selected before downloading or validating the model', async () => {
  const { runtime } = await import('../web/chat/local.js');
  const standard = runtime({Suspending: true, validate: () => true}, 'Chrome');
  const mobile = runtime({validate: () => true}, 'Mobile Safari');
  assert.equal(standard.file, 'engine.wasm');
  assert.equal(mobile.file, 'engine-mobile.wasm');
  assert.match(mobile.url, /wllama-compat@4\.1\.0/);
  assert.equal(runtime({Suspending: true, validate: () => false}, 'Safari'), mobile);
  assert.equal(runtime({validate: () => true}, 'Firefox/130'), standard);
});

test('cache-only storage verifies bytes, tracks a complete model and deletes only its own files', async t => {
  const { models, cachePath, runtime, engineBytes, modelState, removeModel } = await import('../web/chat/local.js');
  const stores = new Map([['unrelated', new Map()]]);
  const entries = new Map();
  const messages = [];
  const cache = {
    async match(key) { return entries.get(key)?.clone(); },
    async put(key, value) { entries.set(key, value); },
    async delete(key) { return entries.delete(key); }
  };
  const globals = {
    self: {postMessage: message => messages.push(message)},
    navigator: {userAgent: 'Mobile Safari'},
    caches: {
      async has(name) { return stores.has(name); },
      async open(name) { stores.set(name, cache); return cache; },
      async delete(name) { return stores.delete(name); }
    },
    fetch: async () => new Response(new Uint8Array(engineBytes))
  };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {configurable: true, value});
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
  }
  assert.equal((await modelState('qwen')).exists, false);
  await import('../web/chat/model-worker.js');
  await self.onmessage({data: {init:true, id:'qwen', download:true}});
  assert.equal(messages.at(-1).error, 'integrity');
  assert.equal(entries.size, 0);
  assert.ok((await modelState('qwen')).missing > 0);
  const build = runtime();
  for (const [name, size] of [['model.gguf', models.qwen.bytes], ['engine.js', engineBytes], [build.file, build.size]])
    await cache.put(cachePath(name + '.size'), new Response(String(size)));
  assert.equal((await modelState('qwen')).missing, 0);
  await removeModel('qwen');
  assert.deepEqual([...stores.keys()], ['unrelated']);
});
