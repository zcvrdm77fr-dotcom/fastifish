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
            unit.style.height = getComputedStyle(unit).height;
          }};
        `
      });
    }
    if (url.origin !== site) return route.abort();
    const response = await route.fetch({ url: new URL(url.pathname + url.search, baseURL).href });
    return route.fulfill({ response });
  });
}

for (const width of [360, 390, 1440]) {
  test('only a manual in-flow unit loads at ' + width, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 844 });
    await simulate({ page, baseURL });
    for (const path of ['/', '/#merikartta', '/#saaliit', '/#keli', '/pilkki.html', '/kisa/', '/peli/', '/kalastusoppaat.html']) {
      await page.goto(site + path, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('script[src*="adsbygoogle"], ins.adsbygoogle, [data-ff-placement]')).toHaveCount(0);
    }
    await page.goto(site + '/hauen-kalastus.html');
    const area = page.locator('[data-ff-placement]');
    const unit = area.locator('ins');
    await expect(area).toHaveCount(1);
    await expect(area).toHaveCSS('position', 'static');
    await expect(area).toContainText('Mainos');
    await expect(unit).toHaveAttribute('data-ad-slot', '2995074124');
    const height = (await area.boundingBox()).height;
    await area.scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => window.requests)).toBe(1);
    await expect(unit).toBeInViewport();
    expect((await area.boundingBox()).height).toBe(height);
    const box = await unit.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(await area.evaluate(el => [el.previousElementSibling,el.nextElementSibling].every(node => node.matches('article')))).toBe(true);
  });
}
