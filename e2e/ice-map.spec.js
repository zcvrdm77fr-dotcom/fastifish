import { test, expect } from '@playwright/test';

for (const width of [360, 390]) {
  test(`Pilkkikartta, omat rannat ja GPS-seuranta (${width} px)`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 61.5, longitude: 23.8, accuracy: 5 });
    await page.addInitScript(() => {
      const stop = navigator.geolocation.clearWatch.bind(navigator.geolocation);
      window.stops = 0;
      navigator.geolocation.clearWatch = id => { window.stops++; stop(id); };
    });
    await context.route('https://**/*', route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'paikkatiedot.ymparisto.fi' && url.searchParams.get('request') === 'GetFeatureInfo') {
        return route.fulfill({ json: { features: [{ properties: { syvyysvali_m: '3-6' } }] } });
      }
      if (url.hostname === 'overpass-api.de') return route.fulfill({ json: { elements: [
        { lat: 61.502, lon: 23.801, tags: { natural: 'beach', name: 'Kiviranta' } },
        { lat: 61.502, lon: 23.803, tags: { natural: 'beach', access: 'private' } },
        { lat: 61.501, lon: 23.803, tags: { leisure: 'slipway' } }
      ] } });
      return route.abort();
    });
    await page.goto('/pilkki.html#kartta');
    const warning = page.locator('.ice-map-warning');
    await expect(warning).toContainText('ei kerro jään paksuutta tai kantavuutta');
    await page.click('#ice-locate');
    await expect(page.locator('#ice-coordinates')).toHaveText(/^61\.(4999|5000)/);
    await page.selectOption('#ice-depth-layer', 'lakes');
    await page.click('#ice-depth-check');
    await expect(page.locator('#ice-depth-reading')).toContainText('3–6 m');
    await page.click('#ice-expand-map');
    await expect(warning).toBeVisible();
    await expect(page.locator('#ice-expand-map')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#ice-expand-map');
    await page.click('.ice-shore-tools summary');
    await page.click('#ice-shores');
    await expect(page.locator('.ice-shore-pin')).toHaveCount(1);
    await page.click('#ice-save-shore');
    await page.fill('#ice-hole-name', 'Lähtöranta');
    await page.click('#ice-save-point');
    const shore = page.locator('#ice-holes article').first();
    await expect(shore).toContainText('Lähtöranta');
    await expect(shore).not.toContainText('Kirjaa saalis');
    await context.setGeolocation({ latitude: 61.49, longitude: 23.8, accuracy: 5 });
    await shore.getByRole('button', { name: 'Suunta pisteeseen' }).click();
    const distance = page.locator('#ice-distance');
    await expect(distance).toContainText('km');
    await context.setGeolocation({ latitude: 61.499, longitude: 23.8, accuracy: 5 });
    await expect(distance).toContainText(/Etäisyys \d+ m .*±5 m/);
    await expect(page.locator('#ice-trip')).toContainText('ei ole tarkistettu kulkureitti');
    await page.click('#ice-stop');
    await expect(distance).toBeHidden();
    await page.click('#ice-navigate');
    await expect(distance).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.click('[data-ice-section="suunnittele"]');
    await expect.poll(() => page.evaluate(() => window.stops)).toBe(2);
    await page.click('[data-ice-section="kartta"]');
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(shore).toContainText('Lähtöranta');
    await expect(distance).toBeHidden();
  });
}

test('Kartta käyttää verkkokatkossa aiemmin avattua laattaa', async ({ context, page }) => {
  await context.route('https://**/*', route => {
    if (!route.request().url().startsWith('https://tile.openstreetmap.org/')) return route.abort();
    return route.fulfill({ path: 'icon-192.png', contentType: 'image/png', headers: {
      'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=60'
    } });
  });
  await page.goto('/pilkki.html');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.click('[data-ice-section="kartta"]');
  const tileUrl = await page.locator('#ice-map .leaflet-tile-loaded').first().getAttribute('src');
  await page.waitForFunction(async url => !!(await caches.match(url)), tileUrl);
  await context.unrouteAll({ behavior: 'wait' });
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator(`#ice-map img[src="${tileUrl}"].leaflet-tile-loaded`)).toBeAttached();
});
