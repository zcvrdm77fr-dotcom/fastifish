import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

const site = 'https://fastfishin.com';

// Serve the real site files locally. No impressions or clicks go to Google.
async function simulate({ page, baseURL }, result = 'filled') {
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'pagead2.googlesyndication.com') {
      if (result === 'blocked') return route.abort();
      return route.fulfill({
        contentType: 'text/javascript',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: `
          window.requests = 0;
          window.adsbygoogle = { push() {
            window.requests++;
            const unit = document.querySelector('ins.adsbygoogle:not([data-ad-status])');
            unit.dataset.adStatus = '${result}';
            unit.style.height = '250px';
          }};
        `
      });
    }
    if (url.origin !== site) return route.abort();
    const response = await route.fetch({ url: new URL(url.pathname + url.search, baseURL).href });
    if (url.pathname !== '/placements.js') return route.fulfill({ response });
    const body = (await response.text()).replace(/(forecast|guide): '\d*'/g, "$1: '1234567890'");
    return route.fulfill({ response, body });
  });
}

test('guide banner accepts a responsive creative and loads once between chapters', async ({ page, baseURL }) => {
  await simulate({ page, baseURL });
  await page.goto(site + '/hauen-kalastus.html');
  const area = page.locator('[data-ff-placement="guide"]');
  await expect(area).toBeVisible();
  expect(await page.evaluate(() => window.requests)).toBe(0);
  const height = (await area.boundingBox()).height;
  if (page.viewportSize().width < 1024) {
    await expect(page.locator('#themeToggleFab')).toHaveCSS('position', 'absolute');
  }
  await area.scrollIntoViewIfNeeded();
  const unit = area.locator('ins.adsbygoogle');
  await expect(unit).toHaveAttribute('data-ad-status', 'filled');
  await expect(unit).toHaveAttribute('data-ad-slot', '1234567890');
  await expect(unit).toHaveAttribute('data-ad-client', 'ca-pub-7506133239289138');
  await expect(unit).toHaveAttribute('data-ad-format', 'auto');
  await expect(unit).toHaveAttribute('data-full-width-responsive', 'true');
  expect(height).toBeGreaterThanOrEqual(90);
  expect((await area.boundingBox()).height).toBeGreaterThanOrEqual(250);
  const box = await unit.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
  expect(box.height).toBe(250);
  await page.locator('h1').scrollIntoViewIfNeeded();
  await area.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.requests)).toBe(1);
});

test('forecast banner stays out of the map and survives language and tab changes', async ({ page, baseURL }, testInfo) => {
  await simulate({ page, baseURL });
  await page.goto(site + '/#keli');
  const nav = testInfo.project.name.includes('mobile') ? '.mobile-nav-item' : '#navTabs .tab-btn';
  const area = page.locator('#kelimittari [data-ff-placement="forecast"]');
  await area.scrollIntoViewIfNeeded();
  await expect(area.locator('ins')).toHaveAttribute('data-ad-status', 'filled');
  await expect(area.locator('ins')).toHaveAttribute('data-ad-format', 'horizontal');
  await page.locator('.lang-btn[data-lang="en"]').click();
  await expect(area.getByText('Advertisement')).toBeVisible();
  await page.locator(nav + '[data-page="merikartta"]').click();
  await expect(area).toBeHidden();
  await expect(page.locator('#merikartta ins, #feedi ins')).toHaveCount(0);
  await page.locator(nav + '[data-page="kelimittari"]').click();
  await area.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.requests)).toBe(1);
});

for (const result of ['blocked', 'unfilled']) {
  test(result + ' ads leave no label or empty space in a guide', async ({ page, baseURL }) => {
    await simulate({ page, baseURL }, result);
    await page.goto(site + '/kalastusoppaat.html');
    const area = page.locator('[data-ff-placement]');
    await expect(area).toHaveCount(1);
    if (result === 'unfilled') {
      await page.locator('#lajit').scrollIntoViewIfNeeded();
      await expect(area.locator('ins')).toHaveAttribute('data-ad-status', 'unfilled');
    }
    await expect(area).toBeHidden();
    await expect(page.locator('#lajit')).toBeVisible();
  });
}

test('ice fishing shows one banner below the weather and loads tips separately', async ({ page, baseURL }) => {
  await simulate({ page, baseURL });
  await page.goto(site + '/pilkki.html');
  const weather = page.locator('#suunnittele .ice-weather');
  const forecast = page.locator('#suunnittele .ice-weather + [data-ff-placement="forecast"]');
  await forecast.scrollIntoViewIfNeeded();
  await expect(forecast.locator('ins')).toHaveAttribute('data-ad-status', 'filled');
  await expect(forecast.locator('ins')).toHaveAttribute('data-ad-format', 'horizontal');
  const card = await weather.boundingBox();
  const banner = await forecast.boundingBox();
  expect(banner.y).toBeGreaterThanOrEqual(card.y + card.height);
  expect(banner.x + banner.width).toBeLessThanOrEqual(page.viewportSize().width);
  if (page.viewportSize().width <= 750) {
    expect((await page.locator('.ice-safety').boundingBox()).y).toBeGreaterThanOrEqual(banner.y + banner.height);
  }
  const area = page.locator('#vinkit [data-ff-placement="guide"]');
  await expect(area).toBeHidden();
  await expect(area.locator('ins')).toHaveCount(0);
  await page.locator('a[data-ice-section="vinkit"]').click();
  await area.scrollIntoViewIfNeeded();
  await expect(area.locator('ins')).toHaveAttribute('data-ad-status', 'filled');
  await page.locator('a[data-ice-section="saaliit"]').click();
  await expect(area).toBeHidden();
  await expect(page.locator('#saaliit ins, #kartta ins')).toHaveCount(0);
  await page.locator('a[data-ice-section="suunnittele"]').click();
  await expect(forecast).toBeVisible();
  expect(await page.evaluate(() => window.requests)).toBe(2);
});

test('direct access to the ice journal skips both hidden placements', async ({ page, baseURL }) => {
  await simulate({ page, baseURL });
  await page.goto(site + '/pilkki.html#saaliit');
  await expect(page.locator('#saaliit')).toBeVisible();
  await expect(page.locator('ins.adsbygoogle')).toHaveCount(0);
  expect(await page.evaluate(() => window.requests)).toBe(0);
});

test('an unfilled ice forecast ad collapses below the weather', async ({ page, baseURL }) => {
  await simulate({ page, baseURL }, 'unfilled');
  await page.goto(site + '/pilkki.html');
  const area = page.locator('#suunnittele [data-ff-placement]');
  await expect(area.locator('ins')).toHaveAttribute('data-ad-status', 'unfilled');
  await expect(area).toBeHidden();
  await expect(page.locator('.ice-safety')).toBeVisible();
});

test('forecast requests its ad on arrival and keeps nearby spots collapsed', async ({ page, baseURL }) => {
  await simulate({ page, baseURL });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(site + '/#keli');
  await expect(page.locator('#nearbySection')).toBeHidden();
  await expect(page.locator('#kelimittari ins')).toHaveAttribute('data-ad-status', 'filled');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.locator('#toggleNearbyBtn').click();
  await expect(page.locator('#nearbySection')).toBeVisible();
  await page.locator('#toggleNearbyBtn').click();
  await expect(page.locator('#nearbySection')).toBeHidden();
});

test('direct catch feed opens without requesting a hidden forecast ad', async ({ page, baseURL }) => {
  await simulate({ page, baseURL });
  await page.goto(site + '/#saaliit');
  await expect(page.locator('#feedi')).toBeVisible();
  await expect(page.locator('#kelimittari ins')).toHaveCount(0);
  expect(await page.evaluate(() => window.requests)).toBe(0);
});

test('a late layout requests the slot once and respects display filtering', async ({page, baseURL}) => {
  await simulate({page, baseURL});
  await page.goto(site + '/#saaliit');
  const area = page.locator('[data-ff-placement]');
  await area.evaluate(el => { el.style.width = '200px'; });
  await page.locator('#kelimittari').evaluate(() => window.showPage('kelimittari'));
  await area.scrollIntoViewIfNeeded();
  await expect(area.locator('ins')).toHaveCount(0);
  await area.evaluate(el => { el.style.width = '100%'; });
  const unit = area.locator('ins');
  await expect(unit).toHaveAttribute('data-ad-status', 'filled');
  await unit.evaluate(el => { el.style.display = 'none'; });
  await expect(area).toBeHidden();
  expect(await page.evaluate(() => window.requests)).toBe(1);
});
