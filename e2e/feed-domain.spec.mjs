import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.use({ serviceWorkers: 'block' });

for (const mode of ['login', 'signup', 'blocked']) {
  test('FastFishing keeps the feed on its own domain: ' + mode, async ({ page }) => {
    const site = 'https://fastfishin.com';
    const api = 'https://saaliit-production.up.railway.app';
    const account = { username: 'TestFeed' };
    const files = new Map([
      ['/', 'index.html'], ['/saaliit/', 'saaliit/index.html'], ['/saaliit/login.js', 'saaliit/login.js'],
      ['/fishing-gauge.js', 'fishing-gauge.js'], ['/lake.css', 'lake.css'],
      ['/app.js', 'app.js'], ['/feed-config.js', 'feed-config.js'], ['/app-ui.css', 'app-ui.css']
    ]);
    const navigations = [];
    page.on('framenavigated', frame => {
      if (frame === page.mainFrame()) navigations.push(new URL(frame.url()).origin);
    });
    await page.route('**/*', async route => {
      const req = route.request();
      const { origin, pathname } = new URL(req.url());
      if (origin === site && files.has(pathname)) {
        const path = files.get(pathname);
        const contentType = path.endsWith('.html') ? 'text/html' : path.endsWith('.js') ? 'text/javascript' : 'text/css';
        return route.fulfill({ contentType: contentType + '; charset=utf-8', body: await readFile(path) });
      }
      if (origin !== api) return route.abort();
      const headers = {
        'Access-Control-Allow-Origin': site,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
      };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      const auth = (await req.headerValue('cookie') || '').includes('__Host-ff_feed=test');
      let json = { posts: [] };
      const attrs = 'Path=/; Secure; HttpOnly; SameSite=None; Partitioned';
      if (pathname === '/api/auth/me') json = { user: auth ? account : null };
      if (pathname === '/api/auth/' + (mode === 'signup' ? 'signup' : 'login')) {
        json = account;
        if (mode !== 'blocked') headers['Set-Cookie'] = '__Host-ff_feed=test; ' + attrs;
      }
      if (pathname === '/api/auth/logout') headers['Set-Cookie'] = '__Host-ff_feed=; Max-Age=0; ' + attrs;
      return route.fulfill({ headers, json });
    });
    await page.goto(site + '/#saaliit');
    const login = page.locator('#feedAuthCard a');
    await login.click();
    await expect(page).toHaveURL(site + '/saaliit/');
    if (mode === 'signup') await page.locator('form button[type=button]').click();
    await page.fill('#username', account.username);
    await page.fill('#password', 'example-demo');
    await page.click('[type=submit]');
    if (mode === 'blocked') {
      await expect(page.locator('#error')).toContainText('Istunto ei tallentunut');
      await expect(page).toHaveURL(site + '/saaliit/');
    } else {
      await expect(page).toHaveURL(site + '/#saaliit');
      await page.click('#feedComposerToggle');
      await page.reload();
      await page.click('#feedLogoutBtn');
      await expect(login).toBeVisible();
      await page.reload();
      await expect(login).toBeVisible();
    }
    expect(new Set(navigations)).toEqual(new Set([site]));
  });
}
