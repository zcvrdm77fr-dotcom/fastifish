import { test, expect } from '@playwright/test';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';

test('standalone feed reads from its own server', async ({ page }) => {
  const socket = net.createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));

  const dir = await mkdtemp(path.join(tmpdir(), 'fastfish-feed-'));
  const api = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, SERVE_FRONTEND: '1',
      NODE_ENV: 'production', ALLOWED_ORIGINS: 'https://fastfishin.com' },
    stdio: 'ignore'
  });
  const done = once(api, 'exit');
  const origin = 'http://127.0.0.1:' + port;
  try {
    await expect.poll(async () => {
      const response = await fetch(origin + '/api/health').catch(() => null);
      return response?.status;
    }).toBe(200);
    await page.route('**/*', route => {
      return new URL(route.request().url()).origin === origin ? route.continue() : route.abort();
    });
    const feed = page.waitForResponse(response =>
      response.url().startsWith(origin + '/api/posts?') && response.status() === 200);
    await page.goto(origin + '/saaliit/');
    await expect(page).toHaveURL(origin + '/saaliit');
    await expect(page.locator('#feedi')).toHaveClass(/active/);
    expect((await (await feed).json()).posts).toEqual([]);
  } finally {
    api.kill();
    await done;
    await rm(dir, { recursive: true, force: true });
  }
});
