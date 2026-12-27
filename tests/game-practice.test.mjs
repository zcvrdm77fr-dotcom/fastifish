import { test } from 'node:test';
import assert from 'node:assert/strict';
import { practice } from '../peli/practice.js';

test('practice is tied to a verified user, persists on one device and has no ranked export', async (t) => {
  const cache = new Map();
  global.localStorage = { getItem: (k) => cache.get(k), setItem: (k, v) => cache.set(k, v) };
  t.after(() => delete global.localStorage);
  const one = { id: 1, username: 'A' },
    two = { id: 2, username: 'B' };
  let user = one;
  const session = async () => ({ user });
  const p = practice(one, session);
  await assert.rejects(p('start', {}), { status: 403 });
  await p('join', { age13: true });
  await p('trade', { action: 'equip', id: 'woman', rev: 0 });
  assert.equal((await practice(one, session)('me')).stats.pack.gear.body, 'woman');
  assert.equal((await practice(two, session)('me')).joined, false);
  const { round } = await p('start', {});
  assert.equal(round.gear.body, 'woman');
  await p('action', { round: round.id, seq: 0, action: 'cast' });
  await assert.rejects(p('action', { round: round.id, seq: 0, action: 'cast' }), { status: 409 });
  await assert.rejects(p('board'), /yhteistä/);
  user = two;
  await assert.rejects(p('start', {}), { status: 401 });
  user = null;
  await assert.rejects(p('start', {}), { status: 401 });
});
