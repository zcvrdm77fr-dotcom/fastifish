import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }, testInfo) => {
  const phone = testInfo.project.name.includes('mobile');
  await page.addInitScript(mode => {
    localStorage.setItem('device_view', mode);
    localStorage.setItem('cookie_consent', 'necessary');
  }, phone ? 'phone' : 'desktop');
});

test('primary navigation and fishing score copy stay consistent', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.locator('.home-actions > *')).toHaveCount(4);
  await page.locator('[data-page="kelimittari"]:visible').click();
  await expect(page.getByRole('heading', { name: 'Kalakeli nyt', exact: true })).toBeVisible();
  await expect(page.getByText('7 vuorokauden kalakeliennuste', { exact: true })).toBeVisible();
  await expect(page.getByText('7 vuorokauden syöntiennuste', { exact: true })).toHaveCount(0);

  const mobile = testInfo.project.name.includes('mobile');
  const navSelector = mobile ? '.mobile-nav-item' : '#navTabs .tab-btn';
  const catches = page.locator(`${navSelector}[data-page="feedi"]`);
  await expect(catches).toBeVisible();
  await catches.click();
  await expect(page.locator('#feedi')).toHaveClass(/active/);

  await page.locator(mobile ? '.ff-mobile-more-trigger' : '.ff-more-btn').click();
  const guides = page.locator('[data-page="oppaat"]:visible');
  await expect(guides).toBeVisible();
  await guides.click();
  await expect(page.locator('#oppaat')).toHaveClass(/active/);
});

test('clearing a place search restores the original options once', async ({ page }) => {
  await page.goto('/#keli');
  const search = page.locator('#locationSearch');
  const options = page.locator('#locationSelect option');
  const original = await options.count();
  expect(original).toBeGreaterThan(1);
  await search.fill('Naantali');
  expect(await options.count()).toBeLessThan(original);
  await search.clear();
  await expect(options).toHaveCount(original);
  expect(await options.evaluateAll(items => new Set(items.map(item => item.value)).size)).toBe(original);
});

test('feed HTML escapes quotes and markup', async ({ page }) => {
  await page.goto('/');
  const escaped = await page.evaluate(() => window.escapeHtml(`<&"'>`));
  expect(escaped).toBe('&lt;&amp;&quot;&#39;&gt;');
});

test('first-party assets and interactions have no console-level runtime failures', async ({ page }, testInfo) => {
  const failures = [];
  const baseOrigin = 'http://127.0.0.1:4173';
  page.on('pageerror', error => failures.push(`pageerror: ${error.message}`));
  page.on('requestfailed', request => {
    if (request.url().startsWith(baseOrigin)) failures.push(`requestfailed: ${request.url()} ${request.failure()?.errorText || ''}`);
  });

  await page.goto('/');
  const mobile = testInfo.project.name.includes('mobile');
  const navSelector = mobile ? '.mobile-nav-item' : '#navTabs .tab-btn';
  await page.locator(`${navSelector}[data-page="merikartta"]`).click();
  await expect.poll(() => failures).toEqual([]);
});

test('unknown routes render the custom 404 with a real 404 status', async ({ page }) => {
  const response = await page.goto('/sivua-ei-ole');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Sivua ei löytynyt' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Avaa kalakelimittari' })).toHaveAttribute('href', '/#keli');
});

test('public catches and the sign-in link stay on FastFishing', async ({ page, baseURL }, testInfo) => {
  const site = 'https://fastfishin.com';
  const backend = 'https://saaliit-production.up.railway.app';
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === backend) {
      const headers = { 'Access-Control-Allow-Origin': site, 'Access-Control-Allow-Credentials': 'true' };
      if (url.pathname === '/api/auth/me') return route.fulfill({ json: { user: null }, headers });
      if (url.pathname === '/api/posts') return route.fulfill({ json: { posts: [] }, headers });
    }
    if (url.origin !== site) return route.abort();
    const response = await route.fetch({ url: new URL(url.pathname + url.search, baseURL).href });
    return route.fulfill({ response });
  });

  await page.goto(site);
  const mobile = testInfo.project.name.includes('mobile');
  const selector = mobile ? '.mobile-nav-item' : '#navTabs .tab-btn';
  const posts = page.waitForResponse(r => r.url().startsWith(backend + '/api/posts?'));
  await page.locator(selector + '[data-page="feedi"]').click();
  expect((await posts).ok()).toBe(true);
  await expect(page).toHaveURL(site + '/#saaliit');
  await expect(page.locator('#feedi')).toBeVisible();
  await expect(page.locator('#feedAuthCard a')).toHaveAttribute('href', '/saaliit/');
  await expect(page.locator('#feedPassword')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#feedi')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#alku')).toBeVisible();
});

test('the first offline visit home from ice fishing includes the full menu', async ({
  page, context, baseURL
}) => {
  await page.route('https://**', route => route.abort());
  await page.goto('/pilkki.html');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('requestfailed', request => {
    const url = new URL(request.url());
    if (url.origin === new URL(baseURL).origin) failures.push(url.pathname);
  });
  await context.setOffline(true);
  const home = await page.goto('/');
  expect(home.fromServiceWorker()).toBe(true);
  expect(failures).toEqual([]);
  await page.locator('.ff-mobile-more-trigger:visible, .ff-more-btn:visible').click();
  await page.locator('[data-page="oppaat"]:visible').click();
  await expect(page.locator('#oppaat')).toBeVisible();
  expect(failures).toEqual([]);
});
