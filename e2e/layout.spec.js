import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.route('https://**', (route) => route.abort());
});

test('keyboard opens and dismisses additional navigation, then restores focus', async ({ page }) => {
  const trigger = page.locator('.ff-mobile-more-trigger:visible, .ff-more-btn:visible');
  await page.goto('/');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('[data-page="oppaat"]:visible')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('theme persists across guides and narrow pages fit at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  await page.locator('#themeToggleBtn').click();
  for (const url of [
    '/ahvenen-kalastus.html',
    '/tietosuoja.html',
    '/tietoa-meista.html',
    '/#kalalajit',
    '/'
  ]) {
    await page.goto(url);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('main')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBe(320);
  }
  await page.locator('.lang-btn[data-lang=en]').click();
  await expect(page.locator('.outing h2')).toHaveText('Going fishing?');
});

test('unavailable weather can be entered manually and invalid wind is rejected', async ({ page }) => {
  // The machine may have a working network. Simulate a specific upstream outage.
  const forecast = /^https:\/\/(opendata\.fmi\.fi|api\.open-meteo\.com)\//;
  await page.route(forecast, (route) =>
    route.fulfill({
      status: 503,
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: 'Service unavailable'
    })
  );
  const failure = page.waitForResponse(forecast);
  await page.goto('/#keli');
  expect((await failure).status()).toBe(503);
  await expect(page.locator('#manualForm')).toBeVisible();
  await page.locator('#mWind').fill('-1');
  await page.locator('#mCalcBtn').click();
  await expect(page.locator('#mWind:invalid')).toBeVisible();
  await page.locator('#mWind').fill('3.5');
  await page.locator('#mCalcBtn').click();
  await expect(page.locator('#biteGauge strong')).toHaveText(/^\d+$/);
});

test('the empty search state clears both catch filters', async ({ page, baseURL }) => {
  await page.route('https://**/api/**', (route) =>
    route.fulfill({
      headers: {
        'Access-Control-Allow-Origin': new URL(baseURL).origin,
        'Access-Control-Allow-Credentials': 'true'
      },
      json: {
        user: null,
        posts: [{ id: 17, species: 'Hauki', username: 'Kaisla', createdAt: new Date().toISOString() }]
      }
    })
  );
  await page.goto('/#saaliit');
  await expect(page.locator('.feed-post-card')).toHaveCount(1);
  await page.locator('#feedFilters summary').click();
  await page.locator('#feedSpeciesFilter').selectOption({ label: 'Ahven' });
  await page.locator('#feedSearchInput').fill('lahna');
  await page.getByRole('button', { name: 'Tyhjennä haku' }).click();
  await expect(page.locator('#feedSpeciesFilter')).toHaveValue('');
  await expect(page.locator('#feedSearchInput')).toHaveValue('');
  await expect(page.locator('.feed-post-card')).toHaveCount(1);
});

test('lure model names fit below their preview', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/viehelabra.html');
  const first = page.locator('#cards .card').first();
  await expect(first).toBeVisible();
  expect(
    await first.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth &&
        el.querySelector('strong').getBoundingClientRect().top >=
          el.querySelector('canvas').getBoundingClientRect().bottom
    )
  ).toBe(true);
});

test('automatic navigation follows a resize without losing the current route', async ({ page }) => {
  await page.setViewportSize({ width: 1152, height: 800 });
  await page.goto('/#keli');
  await expect(page.locator('#navTabs [aria-current=page]')).toHaveAttribute('data-page', 'kelimittari');
  await page.setViewportSize({ width: 375, height: 720 });
  await expect(page.locator('#mobileBottomNav [aria-current=page]')).toHaveAttribute(
    'data-page',
    'kelimittari'
  );
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator('#navTabs')).toBeVisible();
  await expect(page.locator('#mobileBottomNav')).toHaveCount(0);
});

test('both menus translate on language changes and close when the layout changes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const phone = page.locator('.ff-mobile-more-trigger');
  const dialog = page.locator('#ffMobileMoreBackdrop');
  await phone.click();
  await expect(dialog.getByRole('link', { name: 'Pilkkitila' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[data-lang="en"]').click();
  await phone.click();
  await expect(dialog.getByRole('link', { name: 'Ice fishing' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1152, height: 800 });
  await expect(dialog).toBeHidden();
  await expect(page.locator('body')).not.toHaveClass(/ff-menu-open/);
  const desktop = page.locator('.ff-more-btn');
  await desktop.click();
  await expect(page.locator('.ff-more-menu a[href="/kisa/"]')).toHaveText('Fishing contest');
  await page.locator('.ff-more-menu button').last().focus();
  await page.keyboard.press('Tab');
  await expect(desktop).toHaveAttribute('aria-expanded', 'false');
  await page.locator('[data-lang="fi"]').click();
  await desktop.click();
  await expect(page.locator('.ff-more-menu a[href="/kisa/"]')).toHaveText('Kalakisa');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(phone).toHaveText('Lisää');
  await expect(desktop).toHaveAttribute('aria-expanded', 'false');
});

test('dismissing layout settings keeps the saved device choice', async ({ page }) => {
  await page.setViewportSize({ width: 1152, height: 800 });
  await page.goto('/');
  await page.locator('#switchDeviceViewBtn').click();
  await page.locator('#deviceChoosePhone').click();
  await expect(page.locator('#mobileBottomNav')).toBeVisible();
  await page.locator('#switchDeviceViewBtn').click();
  await page.keyboard.press('Escape');
  await page.locator('#switchDeviceViewBtn').click();
  await page.getByRole('button', { name: 'Peruuta', exact: true }).click();
  await page.reload();
  await expect(page.locator('#mobileBottomNav')).toBeVisible();
});
