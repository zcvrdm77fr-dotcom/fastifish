import test from 'node:test';
import assert from 'node:assert/strict';
import { respond } from '../web/chat/brain.js';
import { knowledge } from '../web/chat/knowledge.js';
import { isPublicAsset } from '../backend/public-assets.js';

test('examples and follow-ups resolve to guide content with public links', () => {
  for (const topic of knowledge) {
    for (const example of topic.examples) assert.equal(respond(example).skill, topic.id, example);
    if (topic.href) assert.ok(isPublicAsset(topic.href.split('#')[0]), topic.href);
    const next = respond(topic.follow);
    assert.ok(!next.unknown && next.answer !== topic.answer, topic.follow);
  }
});

test('inflection and descriptive questions outside the training set', () => {
  for (const [q, id] of Object.entries({
    'Mites toi Palomarin sitominen?': 'palomar',
    'Miksei nyt syö ollenkaan?': 'tyhja',
    'Mä en tunne pohjaa jigillä ollenkaan': 'jigipaa',
    'Miten vaihdan siiman avokelaan helposti?': 'puolaus',
    'Miten voisin säätää jarrua?': 'jarru',
    'Lusikan uitto tai miten sitä uitetaan?': 'uitto',
    'Jigi jää pohjaan aina': 'pohjatartunta'
  }))
    assert.equal(respond(q).skill, id, q);
  for (const q of [
    'Miten teen pizzaa?',
    'Mikä on Ranskan pääkaupunki?',
    'Paljonko on 2 + 2?',
    'xyzzy'
  ]) {
    assert.ok(respond(q).unknown, q);
  }
});

test('switches fish without losing the previous fishing conditions', () => {
  const one = respond('Mikä viehe kuhalle illalla?');
  assert.match(one.answer, /illalla/i);
  const two = respond('Entä hauelle?', one);
  assert.match(two.answer, /iltahämärässä/);
  const three = respond('Kuinka syvältä?', two);
  assert.match(three.answer, /1–3/);
  assert.equal(respond('Mitä se syö?', three).species, 'hauki');
  assert.equal(respond('Mitä jos ei syö?', three).skill, 'tyhja');
  assert.match(respond('Kuinka saan kirjolohta?').answer, /Kirjolohi/);
  assert.match(respond('Missä lohi viihtyy?').answer, /Lohi/);
  assert.match(respond('Miten kuhaa vetouistellaan?').answer, /vetouistelu/);
  assert.match(respond('Miten erotan hauen ja kuhan?').answer, /Kuhalla/);
});

test('no guesses about permits, emergencies or forecasts', () => {
  for (const q of [
    'Mikä on kuhan alamitta?',
    'Paljonko kalastonhoitomaksu maksaa?',
    'Kestääkö jää tänään?',
    'Miten irrotan koukun kädestä?',
    'Miten pääsee ylös jos putoaa jäihin?',
    'Milloin kala syö tänään?'
  ]) {
    assert.equal(respond(q).locked, true, q);
  }
  assert.equal(respond('Milloin kala syö tänään?').href, '/#keli');
  assert.equal(respond('Kuhan alamitta?').href, 'https://kalastusrajoitus.fi/');
  assert.match(respond('Kaveri putosi jäihin!').answer, /112/);
});
