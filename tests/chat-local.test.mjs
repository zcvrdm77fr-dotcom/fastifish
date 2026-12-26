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
