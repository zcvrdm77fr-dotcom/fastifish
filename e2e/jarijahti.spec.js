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
    await expect(page.locator('.stamps article')).toHaveCount(13);
    await page.click('#close');
    await button.click();
    await expect(button).toHaveText('Heitä');
    await page.keyboard.press('Space');
    await expect(button).toHaveText('Odota…');
    await page.keyboard.press('Space');
    await expect(page.locator('#prompt')).toHaveText('Karkasi!');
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
