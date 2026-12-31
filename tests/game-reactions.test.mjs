import test from 'node:test';
import assert from 'node:assert/strict';
import { catchReaction, lines, reactions } from '../peli/meemit.js';
import { catchTypes, junk } from '../peli/physics.js';
import { effects } from '../peli/audio.js';

test('every catch and failure has rotating Finnish captions, independent of score', () => {
  const next = reactions(() => 0.41);
  const all = Object.values(lines).flat();
  assert.equal(new Set(all).size, all.length);
  for (const [key, pool] of Object.entries(lines)) {
    const cycle = pool.map(() => next(key));
    assert.deepEqual(new Set(cycle), new Set(pool));
    assert.notEqual(next(key), cycle.at(-1));
  }
  for (const id of Object.keys(catchTypes)) {
    const card = Object.freeze({ id, grams: 390, points: 200 });
    const [key, effect] = catchReaction(card, 1);
    assert.ok(next(key));
    if (junk(id)) assert.ok(effects[effect]);
  }
  for (const why of ['late', 'early', 'slack', 'snap']) {
    const [key, effect] = catchReaction({ why }, 1);
    assert.ok(next(key));
    assert.ok(effects[effect]);
  }
  assert.deepEqual(catchReaction({ id: 'kaksi', record: true }, 3), ['kaksi', 'horn']);
  assert.deepEqual(catchReaction({ id: 'jari', record: true }, 3), ['jari', 'boom']);
  assert.deepEqual(catchReaction({ id: 'hauki' }, 3), ['combo', 'horn']);
  assert.deepEqual(catchReaction({ id: 'sarki', record: true }, 1), ['record', 'boom']);
});
