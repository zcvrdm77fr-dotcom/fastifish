import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { isFishPhoto } from '../backend/fish-check.js';
import { imageChecks, moderatePost, ModerationUnavailableError } from '../backend/moderation.js';

const fish = {
  catch: 0.44, fish: 0.4, pike: 0.39, salmon: 0.37,
  lure: 0.4, fishing: 0.38, scenery: 0.32, person: 0.35, meal: 0.3,
  drawing: 0.36, screen: 0.31, animal: 0.32, object: 0.28, generic: 0.33
};

test('a prominent fish must clearly beat every alternative', () => {
  assert.equal(isFishPhoto(fish), true);
  assert.equal(isFishPhoto({ ...fish, catch: 0.25, fish: 0.32, pike: 0.46 }), true);
  for (const label of ['lure', 'person', 'meal', 'drawing', 'screen', 'animal', 'object', 'fishing']) {
    assert.equal(isFishPhoto({ ...fish, [label]: 0.43 }), false, label);
  }
  assert.equal(isFishPhoto({ ...fish, catch: 0.38, fish: 0.34, pike: 0.36, lure: 0.3, fishing: 0.32, drawing: 0.3 }), false);
  for (const value of [undefined, NaN, Infinity, 1.2]) {
    assert.throws(() => isFishPhoto({ ...fish, lure: value }));
  }
});

test('fish evidence never overrides the text or safety check', async t => {
  const img = await sharp({ create: { width: 250, height: 150, channels: 3, background: 'blue' } }).jpeg().toBuffer();
  const detect = t.mock.method(imageChecks, 'classifyFish', async () => fish);
  const safety = t.mock.method(imageChecks, 'classifySafety', async () => ({ Porn: 0.4, Hentai: 0.2, Sexy: 0 }));
  assert.equal((await moderatePost(img, 'pornhub')).allowed, false);
  assert.equal(detect.mock.callCount(), 0);
  assert.equal((await moderatePost(img, 'Ahven')).allowed, false);
  assert.equal(safety.mock.callCount(), 1);
  safety.mock.mockImplementation(async () => ({}));
  await assert.rejects(moderatePost(img, ''), ModerationUnavailableError);
  safety.mock.mockImplementation(async () => ({ Porn: 0, Hentai: 0, Sexy: 0 }));
  assert.equal((await moderatePost(img, '')).allowed, true);
});
