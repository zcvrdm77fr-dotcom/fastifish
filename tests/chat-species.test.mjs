import test from 'node:test';
import assert from 'node:assert/strict';
import { speciesAdvice } from '../web/chat/species.js';

const fold = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

test('Finnish inflections and targeted follow-ups for each extra species', () => {
  for (const [id, partitive] of Object.entries({
    kirjolohi: 'kirjolohta',
    lohi: 'lohta',
    made: 'madetta',
    lahna: 'lahnaa',
    siika: 'siikaa',
    harjus: 'harjusta',
    silakka: 'silakkaa',
    toutain: 'toutainta',
    sayne: 'säynettä',
    suutari: 'suutaria',
    ruutana: 'ruutanaa',
    sorva: 'sorvaa',
    salakka: 'salakkaa',
    kuore: 'kuoretta',
    nieria: 'nieriää',
    kiiski: 'kiiskeä',
    muikku: 'muikkua',
    pasuri: 'pasuria'
  })) {
    let response = speciesAdvice(fold('Miten saan ' + partitive + '?'));
    const answers = new Set();
    for (let i = 0; i < 5; i++) {
      assert.equal(response?.extraSpecies, id, partitive);
      assert.ok(response.answer.length > 30);
      answers.add(response.answer);
      response = speciesAdvice(fold(response.follow), id);
    }
    assert.equal(answers.size, 5, id);
  }
});

test('bait, locations, diet and timing use distinct details, and explicit species switch context', () => {
  assert.match(speciesAdvice('mista loydan siikaa').answer, /hiekan/i);
  assert.match(speciesAdvice('enta viehe', 'kirjolohi').answer, /lusikkaa/i);
  assert.match(speciesAdvice('milla syotilla', 'lahna').answer, /maissin/i);
  assert.match(speciesAdvice('mita toutain syo').answer, /salakoita/);
  assert.match(speciesAdvice('milloin made syo').answer, /hämär/i);
  assert.equal(speciesAdvice('paras syotti harjukselle', 'lahna').extraSpecies, 'harjus');
  assert.equal(speciesAdvice('norssi').extraSpecies, 'kuore');
  assert.equal(speciesAdvice('milla pyydan rautua').extraSpecies, 'nieria');
  assert.equal(speciesAdvice('enta kirre').extraSpecies, 'kirjolohi');
});

test('out-of-scope requests never inherit a species by accident', () => {
  for (const q of [
    'mista ostan lohta',
    'kuka on harri',
    'miten teen pizzaa',
    'mika viehe hauelle',
    'lahnan alamitta',
    'mista loydan kirjaston',
    'mita norsu syo',
    'lohen savustus',
    'mika on kalan hinta',
    'lohikeitto',
    'miten siika lisaantyy',
    'mita eroa on sorvalla ja lahnalla'
  ])
    assert.equal(speciesAdvice(q, 'siika'), undefined, q);
  assert.equal(speciesAdvice('milla syotilla'), undefined);
  assert.equal(speciesAdvice('milla syotilla', 'constructor'), undefined);
});
