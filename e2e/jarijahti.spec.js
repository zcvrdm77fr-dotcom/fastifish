import { test, expect } from '@playwright/test';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';

test.use({ serviceWorkers: 'block' });
test('Jarijahti uses the feed account, gates all play and supports a silent round and deletion', async ({
  page
}) => {
  test.setTimeout(52000);
  const listener = net.createServer().listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ff-jarijahti-'));
  const origin = 'http://127.0.0.1:' + port;
  const api = spawn(process.execPath, ['--import', './tests/fixtures/image-checks.mjs', 'server.js'], {
    env: {
      ...process.env,
      NODE_ENV: 'test',
      SERVE_FRONTEND: '1',
      PORT: String(port),
      DATA_DIR: dir,
      UPLOADS_DIR: path.join(dir, 'uploads')
    },
    stdio: 'ignore'
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const view = page.viewportSize();
  const button = page.locator('#action');
  try {
    await expect
      .poll(
        () =>
          fetch(origin + '/api/health')
            .then((r) => r.status)
            .catch(() => 0),
        { timeout: 10000 }
      )
      .toBe(200);
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
    );
    await page.addInitScript(() => {
      Object.defineProperty(window, 'AudioContext', { value: undefined });
      Object.defineProperty(window, 'webkitAudioContext', { value: undefined });
    });
    await page.goto(origin + '/peli/');
    await expect(button).toHaveText('Kirjaudu pelaamaan');
    await button.click();
    await page.click('form button[type=button]');
    await page.fill('#username', 'Kalakoe');
    await page.fill('#password', 'koe-salasana-15');
    await page.click('form button[type=submit]');
    await expect(page.locator('#newCode')).toHaveText(/^[0-9a-f]{5}(-[0-9a-f]{5}){7}$/);
    await page.click('#proceed');
    await button.click();
    await expect(page.locator('#error')).toContainText('13 vuotta');
    await page.check('#oldEnough');
    await button.click();
    await expect(page.locator('#collection')).toBeVisible();
    await page.click('#mute');
    await page.reload();
    await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#board');
    await expect(page.locator('#mine')).toContainText('Ei vielä tulosta');
    await page.click('#close');
    await page.click('#collection');
    await expect(page.locator('.stamps article')).toHaveCount(17);
    await page.click('#close');
    await button.click();
    await expect(button).toHaveText('Heitä');
    await page.keyboard.press('Space');
    await expect(button).toHaveText('Houkuttele');
    await page.keyboard.press('Space');
    await expect(page.locator('#prompt')).toHaveText('Nyt se kiinnostui…');
    await expect(page.locator('#lyric')).toHaveCount(0);
    await page.reload();
    await expect(button).toHaveText('Jatka kierrosta');
    await button.click();
    await expect(page.locator('#time')).toBeVisible();
    for (const [width, height] of [
      [360, 740],
      [390, 844],
      [844, 390],
      [820, 1180],
      [1180, 820],
      [1440, 900]
    ]) {
      await page.setViewportSize({ width, height });
      await expect(button).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    await page.setViewportSize(view);
    await page.goto(origin + '/saaliit');
    await expect(page.locator('.feed-user-bar')).toContainText('Kalakoe');
    await page.click('#feedComposerToggle');
    await expect(page.locator('#feedPostImage')).toBeVisible();
    await page.goto(origin + '/saaliit/tili.html#peli');
    await page.click('summary');
    await page.fill('#delete input[type=password]', 'koe-salasana-15');
    await page.check('#delete input[type=checkbox]');
    await page.click('#delete button');
    await expect(page.locator('#status')).toHaveText('Tilisi on poistettu.');
    await page.goto(origin + '/peli/');
    await expect(button).toHaveText('Kirjaudu pelaamaan');
    expect(errors).toEqual([]);
  } finally {
    if (api.exitCode === null && api.signalCode === null) {
      const done = once(api, 'exit');
      api.kill();
      await done;
    }
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('legacy API allows a signed-in, device-only catch, sale and equipment without sending any scores', async ({
  page
}) => {
  test.setTimeout(75000);
  const calls = [],
    errors = [];
  let user = null,
    inventory = false;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Math.random = () => 0.4;
  });
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url()).pathname;
    const respond = (json) => route.fulfill({ json });
    if (url === '/api/auth/me') return respond({ user });
    if (url === '/api/health')
      return respond({
        ok: true,
        database: true,
        schemaVersion: inventory ? 12 : 9,
        gameInventory: inventory
      });
    calls.push(url);
    if (inventory && url === '/api/game/me') return respond({ joined: false, username: user.username });
    return route.abort();
  });
  const action = page.locator('#action');
  await page.goto('/peli/');
  await expect(action).toHaveText('Kirjaudu pelaamaan');
  await expect(page.locator('#shop')).toBeHidden();
  user = { id: 345, username: 'Ahti' };
  await page.reload();
  await page.check('#oldEnough');
  await action.click();
  await expect(page.locator('#status')).toContainText('Harjoittelu');
  await expect(page.locator('#board')).toBeHidden();
  await page.click('#avatar');
  await page.click('[data-id=woman]');
  await page.click('#equip');
  await expect(page.locator('#notice')).toHaveText('Käytössä');
  await page.click('#close');
  await action.click();
  await expect(action).toHaveText('Heitä');
  await action.click();
  await expect(action).toHaveAttribute('data-phase', 'tease');
  await action.click();
  await expect(action).toHaveAttribute('data-phase', 'bite');
  await page.keyboard.press('Space');
  await expect(action).toHaveAttribute('data-phase', 'fight');
  let held = false;
  for (let n = 0; n < 150; n++) {
    if ((await action.getAttribute('data-phase')) !== 'fight') break;
    const tension = Number(await page.getAttribute('#meter', 'aria-valuenow'));
    if (!held && tension < 44) {
      await page.keyboard.down('Space');
      held = true;
    }
    if (held && tension > 60) {
      await page.keyboard.up('Space');
      held = false;
    }
    await page.waitForTimeout(55);
  }
  await page.keyboard.up('Space');
  await expect(page.locator('#species')).toHaveText('Ahven');
  await expect(page.locator('#caption')).toBeVisible();
  await expect(page.locator('#caption')).not.toBeEmpty();
  page.once('dialog', (d) => d.accept());
  await page.click('#finish');
  await expect(page.locator('#gold')).toHaveText('20');
  await page.click('#sell');
  await page.click('#sellAll');
  await expect(page.locator('#notice')).toContainText('Myyty!');
  await page.click('#close');
  const balance = Number(await page.innerText('#gold'));
  expect(balance).toBeGreaterThan(30);
  await page.reload();
  await expect(page.locator('#gold')).toHaveText(String(balance));
  await page.click('#collection');
  await expect(page.locator('#dtitle')).toContainText('1 / 17');
  await page.click('#close');
  expect(calls).toEqual([]);
  await page.goto('/saaliit/tili.html#peli');
  await expect(page.locator('#legacyHelp')).toBeVisible();
  await expect(page.locator('#leave')).toBeVisible();
  await expect(page.locator('#recovery')).toBeHidden();
  await expect(page.locator('summary')).toBeHidden();

  // The upgraded backend sees a new competitor, never the device save.
  inventory = true;
  await page.goto('/peli/');
  await expect(action).toHaveText('Liity peliin');
  await expect(page.locator('#status')).toContainText('Kilpailu');
  await page.evaluate(() => {
    const key = 'ff-jarijahti-practice-1.345';
    const progress = JSON.parse(localStorage.getItem(key));
    if (progress.stats.pack.gear.body !== 'woman') throw Error('Hahmo puuttuu');
    // Fixture for the expensive gear, in device-only mode.
    progress.stats.pack.gold = 2000;
    localStorage.setItem(key, JSON.stringify(progress));
  });
  await page.click('#switch');
  await expect(page.locator('#gold')).toHaveText('2000');
  expect(calls).toEqual(['/api/game/me', '/api/game/me']);
  await page.click('#shop');
  await page.click('[data-id=flex]');
  await page.click('#equip');
  await expect(page.locator('#notice')).toHaveText('Ostettu ja käytössä');
  await page.click('#close');
  for (const [id, title] of [
    ['bay', 'Huurtunut lahti'],
    ['rapid', 'Taimenkoski'],
    ['north', 'Revontuliavanto'],
    ['pike', 'Haukispotti'],
    ['dock', 'Mökkilaituri'],
    ['pike', 'Haukispotti']
  ]) {
    await page.click('#travel');
    await page.click('[data-id=' + id + ']');
    await expect(page.locator('#spot')).toHaveText(title);
    await expect(page.locator('#dialog')).toBeHidden();
  }
  await expect(page.locator('#gold')).toHaveText('445');
  await expect(page.locator('#lure')).toHaveText('Vene · Minnow Spoon');
  expect(calls).toEqual(['/api/game/me', '/api/game/me']);
  expect(errors).toEqual([]);
});

test('local meme pads play distinct audio, respect mute and remember the opt-out', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user: null } }));
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.sampleStarts = [];
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration > 6.7 && this.buffer?.duration < 6.9) {
        const [,offset, duration] = args;
        const rate = this.buffer.sampleRate;
        const data = this.buffer.getChannelData(0).subarray(offset * rate, (offset + duration) * rate);
        window.sampleStarts.push([offset, data.some((v) => Math.abs(v) > 0.08)]);
      }
      return play.apply(this, args);
    };
  });
  await page.goto('/peli/');
  await page.click('#mix');
  const pads = page.locator('.soundboard button');
  await expect(pads).toHaveCount(6);
  for (const pad of await pads.all()) await pad.click();
  await expect.poll(() => page.evaluate(() => window.sampleStarts)).toEqual(
    [0, 0.9, 2.46, 3.91, 5.34, 6.21].map(x => [x, true])
  );
  expect(await page.locator('#dialog').evaluate(n => n.scrollWidth <= n.clientWidth + 1)).toBe(true);
  await page.click('#close');
  await page.click('#mute');
  await page.click('#mix');
  await pads.first().click();
  await expect(page.locator('.soundboard + p')).toContainText('Kytke');
  expect(await page.evaluate(() => window.sampleStarts.length)).toBe(6);
  await page.click('#meme-toggle');
  await expect(pads.first()).toBeHidden();
  await page.reload();
  await page.click('#mix');
  await expect(page.locator('#meme-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(pads.first()).toBeHidden();
  expect(errors).toEqual([]);
});
