import { test, expect } from '@playwright/test';

test('winter mode saves a hole and its catch locally and reopens the journal offline', async ({ page, context }, testInfo) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 61.4947, longitude: 23.7384 });
  await page.addInitScript(device => {
    localStorage.setItem('device_view', device);
    if (!localStorage.getItem('user_language')) localStorage.setItem('user_language', 'fi');
  }, testInfo.project.name.startsWith('mobile') ? 'phone' : 'desktop');
  await page.route('https://tile.openstreetmap.org/**', route => route.abort());

  await page.goto('/');
  await page.getByRole('link', { name: 'Pilkkitila' }).click();
  await expect(page.getByRole('heading', { name: 'Pilkkitila', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Reikäkartta', exact: true }).click();
  await page.getByRole('button', { name: 'Merkitse GPS:llä' }).click();
  const hole = page.getByRole('dialog', { name: 'Uusi reikä' });
  await expect(hole.getByText('61.49470°, 23.73840°')).toBeVisible();
  await hole.getByLabel('Reiän nimi').fill('Kaislikon reuna');
  await hole.getByLabel('Veden syvyys (m)').fill('4.6');
  await hole.getByLabel('Oma jäämittaus (cm)').fill('0');
  await hole.getByRole('button', { name: 'Tallenna reikä' }).click();
  const entry = page.getByRole('article').filter({ hasText: 'Kaislikon reuna' });
  await expect(entry.getByText(/4,6 m/)).toBeVisible();
  await expect(entry.getByText(/Mitattu 0 cm/)).toBeVisible();

  await entry.getByRole('button', { name: 'Kirjaa saalis' }).click();
  const journal = page.getByRole('dialog', { name: 'Uusi saalis' });
  await expect(journal.getByLabel('Reikä').locator('option:checked')).toHaveText('Kaislikon reuna');
  await journal.getByLabel('Määrä').fill('2');
  await journal.getByLabel('Pisin kala (cm)').fill('28');
  await journal.getByLabel('Pilkkiviehe').fill('Morripilkki');
  await journal.getByRole('button', { name: 'Tallenna saalis' }).click();

  await page.getByRole('link', { name: 'Päiväkirja' }).click();
  await expect(page.getByRole('heading', { name: 'Ahven × 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.getByRole('heading', { name: 'Perch × 2' })).toBeVisible();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const reachedNetwork = await page.evaluate(async () => {
    try {
      await fetch('/llms.txt?ice-offline-check=1', { cache: 'no-store' });
      return true;
    } catch {
      return false;
    }
  });
  expect(reachedNetwork).toBe(false);
  await expect(page.getByRole('heading', { name: 'Perch × 2' })).toBeVisible();
  await expect(page.getByText(/Kaislikon reuna · Morripilkki/)).toBeVisible();
  await page.getByRole('link', { name: 'Hole map', exact: true }).click();
  await expect(page.getByRole('heading', { name: '1 · Kaislikon reuna' })).toBeVisible();

  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).last().click();
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText(/No holes yet/)).toBeVisible();
  await page.getByRole('link', { name: 'Journal', exact: true }).click();
  await expect(page.getByText(/Kaislikon reuna · Morripilkki/)).toBeVisible();
});

test('winter forecast handles missing fields and unresolved towns while keeping ice reports separate', async ({ page }) => {
  const validTime = new Date().toISOString();
  const reading = (field, value) => `
    <f:BsWfsElement><g:pos>61.49911 23.78712</g:pos><f:Time>${validTime}</f:Time>
    <f:ParameterName>${field}</f:ParameterName><f:ParameterValue>${value}</f:ParameterValue></f:BsWfsElement>`;
  await page.route('https://opendata.fmi.fi/wfs?**', async route => {
    const place = new URL(route.request().url()).searchParams.get('place');
    if (place !== 'Tampere') {
      await route.fulfill({ status: 400, body: '<ExceptionText>No locations found for the place</ExceptionText>' });
      return;
    }
    await route.fulfill({
      contentType: 'application/xml',
      body: `<root xmlns:f="http://xml.fmi.fi/schema/wfs/2.0" xmlns:g="http://www.opengis.net/gml/3.2">${reading('Temperature', -6)}${reading('FeelsLike', -9)}${reading('WindSpeedMS', 3)}${reading('WindGust', 'NaN')}</root>`
    });
  });
  await page.goto('/pilkki.html');
  await page.getByLabel('Paikkakunta').fill('Tampere');
  await page.getByRole('button', { name: 'Hae', exact: true }).click();
  await expect(page.getByText('Tampere', { exact: true })).toBeVisible();
  await expect(page.getByText('−6 °C', { exact: true })).toBeVisible();
  await expect(page.locator('#ice-reason')).toContainText('eivät riitä');
  await expect(page.locator('#ice-gauge')).toBeHidden();
  await expect(page.locator('#ice-forecast').getByText('—', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Järvien jäätilanne/ })).toHaveAttribute('href', 'https://www.vesi.fi/jaatilanne/');
  await page.getByLabel('Paikkakunta').fill('tuntematon');
  await page.getByRole('button', { name: 'Hae', exact: true }).click();
  await expect(page.getByText(/Paikkakuntaa ei löytynyt/)).toBeVisible();
  await expect(page.getByText('−6 °C', { exact: true })).toBeHidden();
});

for (const width of [360, 390]) {
  test(`Pilkkikeli päivittyy lajin mukaan (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const date = new Date();
    const stamp = hours => new Date(+date + hours * 3600000).toISOString().slice(0, 19).replace(/[-:]/g, '');
    const readings = { Temperature: -6, WindSpeedMS: 3, Pressure: 1003, TotalCloudCover: 45, Sunrise: stamp(-4), Sunset: stamp(4) };
    await page.route('https://opendata.fmi.fi/wfs?**', route => route.fulfill({
      contentType: 'application/xml',
      body: `<root xmlns:f="http://xml.fmi.fi/schema/wfs/2.0" xmlns:g="http://www.opengis.net/gml/3.2">${
        Object.entries(readings).map(([field, value]) => `<f:BsWfsElement><g:pos>61.5 23.8</g:pos>
        <f:Time>${date.toISOString()}</f:Time><f:ParameterName>${field}</f:ParameterName>
        <f:ParameterValue>${value}</f:ParameterValue></f:BsWfsElement>`).join('')
      }</root>`
    }));
    await page.goto('/pilkki.html');
    await page.fill('#ice-query', 'Tampere');
    await page.click('#ice-search button');
    const score = page.locator('#ice-gauge strong');
    await expect(score).toHaveText(/^\d+$/);
    const perch = await score.textContent();
    await page.selectOption('#ice-target', 'burbot');
    await expect(score).not.toHaveText(perch);
    await expect(page.locator('#ice-factors')).toBeHidden();
    await page.click('#ice-score-info summary');
    await expect(page.locator('#ice-factors')).toContainText('hPa');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
