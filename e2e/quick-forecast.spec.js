import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, route => route.abort());
});

test('place suggestions keep the selected spot until a keyboard or pointer choice', async ({ page }) => {
  await page.goto('/#keli');
  const input = page.locator('#locationSearch');
  const place = page.locator('#locationSelect option:checked');
  await expect(place).toContainText('Naantali');
  await input.fill('nasijarvi');
  await expect(page.locator('#placeMatches')).toContainText('Näsijärvi');
  await input.press('Escape');
  await expect(place).toContainText('Naantali');
  await input.fill('Saimaa');
  await input.press('ArrowDown');
  await expect(place).toContainText('Naantali');
  const selected = await page.locator('#placeMatches [aria-selected=true]').textContent();
  await input.press('Enter');
  await expect(place).toHaveText(selected);
  await input.fill('Tampere');
  await page.getByRole('option', { name: /Tampere/ }).and(page.locator('#placeMatches > div')).click();
  await expect(place).toContainText('Tampere');
  await input.fill('xyzxyz');
  await expect(page.locator('#locationCount')).toContainText('Ei osumia');
  await input.clear();
  await expect(place).toContainText('Tampere');
  await expect(input).toHaveAttribute('aria-expanded', 'false');
});

test('a favorite reopens a named water and fish from home and can be removed', async ({ page }) => {
  await page.goto('/#keli');
  await page.locator('#locationSearch').fill('Puumala Saimaa');
  await page.locator('#locationSearch').press('Enter');
  await page.locator('#speciesSelect').selectOption('ahven');
  const favorite = page.locator('#savePair');
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ff_forecast_favorites_v1')));
  expect(stored).toEqual([{ place: 'Puumala - Saimaa', fish: 'ahven' }]);
  await page.goto('/');
  await page.reload();
  await page.locator('[data-lang="en"]').click();
  const shortcut = page.locator('#homePairs button');
  await expect(shortcut).toContainText('Perch');
  await shortcut.click();
  await expect(page).toHaveURL(/#keli$/);
  await expect(page.locator('#locationSelect option:checked')).toHaveText('Puumala - Saimaa');
  await expect(page.locator('#speciesSelect')).toHaveValue('ahven');
  await favorite.click();
  await expect(page.locator('#forecastPairs')).toBeHidden();
  await page.reload();
  await expect(page.locator('#forecastPairs button')).toHaveCount(0);
});

test('world search is explicit and dynamic results cannot be saved', async ({ page }) => {
  let requests = 0;
  await page.route('https://nominatim.openstreetmap.org/search*', route => {
    requests++;
    return route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: [{ display_name: 'Sydney, Australia', lat: '-33.87', lon: '151.21' }]
    });
  });
  await page.goto('/#keli');
  await page.locator('#locationSearch').fill('Sydney');
  await expect(page.locator('#searchWorld')).toBeVisible();
  expect(requests).toEqual(0);
  await page.locator('#searchWorld').click();
  await page.locator('#placeMatches [role=option]').first().click();
  expect(requests).toEqual(1);
  await expect(page.locator('#locationSelect option:checked')).toHaveText('Sydney, Australia');
  await expect(page.locator('#savePair')).toBeHidden();
  await page.locator('#locationSearch').fill('Saimaa');
  await page.locator('#locationSearch').clear();
  await expect(page.locator('#locationSelect option:checked')).toHaveText('Sydney, Australia');
  expect(await page.evaluate(() => localStorage.getItem('ff_forecast_favorites_v1'))).toBeNull();
});

test('lure details support Back, Forward, reload and a keyboard skip link even offline', async ({ page }) => {
  await page.goto('/#uistimet');
  await page.locator('#lureSpeciesButtons [data-fish=ahven]').click();
  await expect(page).toHaveURL(/#uistimet\/ahven$/);
  await expect(page.locator('.lure-status')).toContainText('Kelitietoa ei saatu');
  await expect(page.locator('#realLureGrid article').first()).toBeVisible();
  await expect(page.locator('.now-badge')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('#uistimet')).toBeVisible();
  await page.goForward();
  await expect(page.locator('#detailFishInfo h3')).toHaveText('Ahven');
  await page.reload();
  await expect(page.locator('#detailFishInfo h3')).toHaveText('Ahven');
  await page.locator('.skip').focus();
  await page.locator('.skip').press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await expect(page).toHaveURL(/#uistimet\/ahven$/);
  await page.goto('/#uistimet/unknown');
  await expect(page.locator('#uistimet')).toBeVisible();
});

test('manual conditions survive a trip to lure recommendations until an explicit refresh', async ({ page }) => {
  await page.goto('/#keli');
  await page.locator('#mTemp').fill('6');
  await page.locator('#mCalcBtn').click();
  await expect(page.locator('#updatedText')).toContainText('käsin syötetty', { ignoreCase: true });
  await page.evaluate(() => { location.hash = 'uistimet/kuha'; });
  await expect(page.locator('#detailFishInfo h3')).toHaveText('Kuha');
  await expect(page.locator('.now-badge')).toHaveText('Syötetyillä tiedoilla');
  await page.goBack();
  await expect(page.locator('#stripHost')).toContainText('6.0°C');
  await page.locator('#refreshBtn').click();
  await expect(page.locator('#manualForm')).toBeVisible();
  await expect(page.locator('#updatedText')).toContainText('Sään haku ei onnistunut');
});

test('looking nearby preserves the chosen water and reuses the catalogue on selection', async ({ context, page }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 61.5, longitude: 23.8 });
  let calls = 0;
  await page.route('https://opendata.fmi.fi/wfs*', route => {
    calls++;
    const time = new Date().toISOString();
    const series = Object.entries({Temperature:12,Pressure:1012,WindSpeedMS:3,WindDirection:180,TotalCloudCover:55})
      .map(([key,v]) => `<MeasurementTimeseries gml:id="forecast-${key}"><MeasurementTVP><time>${time}</time><value>${v}</value></MeasurementTVP></MeasurementTimeseries>`);
    return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' },
      contentType:'application/xml',body:`<root xmlns:gml="http://www.opengis.net/gml/3.2">${series.join('')}</root>` });
  });
  await page.goto('/#keli');
  await page.locator('#toggleNearbyBtn').click();
  const first = page.locator('#nearbyGrid .spot-card').first();
  await expect(first).toBeVisible();
  const selected = page.locator('#locationSelect option:checked');
  await expect(selected).toContainText('Naantali');
  await page.locator('#speciesSelect').selectOption('kuha');
  const label = await first.locator('.spot-title').textContent();
  await first.locator('[data-spot]').click();
  await expect(selected).toHaveText(label);
  await expect(page.locator('#locationSelect')).toHaveValue(/^\d+$/);
  await expect(page.locator('#toggleNearbyBtn')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#savePair')).toBeVisible();
  expect(calls).toBeGreaterThan(0);
});
