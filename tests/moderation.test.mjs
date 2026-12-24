import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { checkFishViews, isFishPhoto } from '../backend/fish-check.js';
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
  const detect = t.mock.method(imageChecks, 'classifyFish', views => checkFishViews(views, () => fish));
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

test('a held fish can be confirmed in a single detail when the portrait or rod competes', async () => {
  const full = { ...fish, person: 0.45 };
  const detail = { ...fish, pike: 0.46 };
  const seen = [];
  const predict = view => { seen.push(view); return view; };
  assert.equal(await checkFishViews([full, fish, detail], predict), true);
  assert.deepEqual(seen, [full, fish, detail]);
  seen.length = 0;
  assert.equal(await checkFishViews([{ ...fish, fishing: 0.445 }, detail, null], predict), true);
  assert.equal(seen.length, 2);
  assert.equal(await checkFishViews([fish, null, null], predict), true);
  assert.equal(seen.length, 3);
});

test('a selfie, rod, or competing content cannot pass just by cropping', async () => {
  const detail = { ...fish, pike: 0.46 };
  for (const patch of [
    { person: 0.5 }, { fishing: 0.47 }, { catch: 0.32, person: 0.41 },
    { lure: 0.445 }, { drawing: 0.44 }, { meal: 0.45 }, { screen: 0.45 }
  ]) {
    const full = { ...fish, ...patch };
    assert.equal(await checkFishViews([full, detail, detail], view => {
      assert.equal(view, full);
      return view;
    }), false);
  }
  const borderline = { ...fish, fishing: 0.44 };
  // A strong pose and a species match in separate inconclusive views are insufficient.
  const ambiguous = { ...detail, lure: 0.455 };
  assert.equal(await checkFishViews([borderline, fish, ambiguous], view => view), false);
  await assert.rejects(checkFishViews([borderline, { ...detail, fish: NaN }], view => view));
});

test('portrait retries use distinct square views and the original safety crop', async t => {
  const img = await sharp({ create: { width: 240, height: 480, channels: 3, background: 'blue' } })
    .composite([{ input: { create: { width: 240, height: 180, channels: 3, background: 'green' } },
      top: 300, left: 0 }]).png().toBuffer();
  const detect = t.mock.method(imageChecks, 'classifyFish', async views => {
    assert.equal(views.length, 3);
    for (const view of views) assert.equal(view.length, 224 * 224 * 3);
    assert.ok(!views[0].equals(views[1]) && !views[1].equals(views[2]));
    return checkFishViews(views, view => view === views[2] ? { ...fish, pike: 0.46 } : { ...fish, person: 0.44 });
  });
  const expected = await sharp(img).resize(224, 224).removeAlpha().raw().toBuffer();
  const safety = t.mock.method(imageChecks, 'classifySafety', async crop => {
    assert.ok(crop.equals(expected));
    return { Porn: 0, Hentai: 0, Sexy: 0.95 };
  });
  assert.equal((await moderatePost(img, '')).allowed, false);
  assert.equal(safety.mock.callCount(), 1);
  detect.mock.mockImplementation(async () => false);
  assert.match((await moderatePost(img, '')).reason, /Kalastaja saa näkyä/);
  detect.mock.mockImplementation(async () => 'true');
  await assert.rejects(moderatePost(img, ''), ModerationUnavailableError);
  assert.equal(safety.mock.callCount(), 1);
});
