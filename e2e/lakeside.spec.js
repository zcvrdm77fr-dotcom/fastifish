import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, route => route.abort());
  await page.goto('/');
});

test('trip artwork loads and both primary destinations fit in each language', async ({ page }) => {
  await expect(page.locator('.trip-links img')).toHaveCount(3);
  const covers = page.locator('#alku img');
  await expect(covers).toHaveCount(4);
  await covers.evaluateAll(images => Promise.all(images.map(image => image.decode())));
  await expect(page.locator('#outingDate')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const lang of ['fi', 'en']) {
      await page.locator(`[data-lang="${lang}"]`).click();
      const links = page.locator('.outing-links a');
      await expect(links).toHaveCount(2);
      const [forecast, map] = await links.evaluateAll(items => items.map(item => item.offsetTop));
      expect(map, `${lang} at ${width}px`).toEqual(forecast);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(width);
    }
  }
});

async function openForecast(page) {
  // A full week from a fixed morning, independent of upstream weather and the CI clock.
  await page.clock.setFixedTime(new Date('2026-06-08T06:00:00Z'));
  const series = {
    Pressure: 1012, Temperature: 14, WindSpeedMS: 4, WindDirection: 240, TotalCloudCover: 51,
    Sunrise: '20260608T030000', Sunset: '20260608T200000'
  };
  const xml = Object.entries(series).map(([field, value]) => {
    const points = Array.from({ length: 168 }, (_, hour) => {
      const time = new Date(Date.UTC(2026, 5, 8, 6 + hour)).toISOString();
      const reading = field === 'WindSpeedMS' ? (hour % 12) + 1 : value;
      return `<MeasurementTVP><time>${time}</time><value>${reading}</value></MeasurementTVP>`;
    });
    return `<MeasurementTimeseries gml:id="${field}">${points.join('')}</MeasurementTimeseries>`;
  });
  await page.route(/^https:\/\/opendata\.fmi\.fi\//, route => route.fulfill({
    contentType: 'application/xml',
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: `<forecast xmlns:gml="http://www.opengis.net/gml/3.2">${xml.join('')}</forecast>`
  }));
  await page.locator('.outing-links .button').click();
  await expect(page.locator('#kelimittari')).toBeVisible();
  await expect(page.locator('#stripHost')).toContainText('1012 hPa');
}

test('hourly forecast keeps a full day on one axis with a single best hour', async ({ page }) => {
  await openForecast(page);
  const stats = page.locator('#stripHost .stat');
  await expect(stats).toHaveCount(6);
  const columns = await stats.evaluateAll(items =>
    new Set(items.map(item => item.getBoundingClientRect().left)).size
  );
  expect(columns).toEqual(page.viewportSize().width < 640 ? 2 : 3);

  await expect(page.locator('.day-card')).toHaveCount(7);
  const chart = page.locator('.hbar-chart');
  await expect(chart.locator('.hbar-best')).toHaveCount(1);
  await expect(chart.getByRole('img')).toHaveCount(25);
  await expect(chart.getByRole('img').first()).toHaveAccessibleName(/\d+ (p|pts)\./);
  const rows = await chart.locator('.hbar-time').evaluateAll(ticks =>
    new Set(ticks.map(tick => tick.getBoundingClientRect().top)).size
  );
  expect(rows).toEqual(1);
  expect(await chart.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test('explore a day and hour, change fish and language, then return to the rolling forecast', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openForecast(page);
  const day = page.locator('.day-card').nth(3);
  const slider = page.getByRole('slider', { name: 'Valitse tunti' });
  await day.click();
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.hbar-col').nth(12).click();
  await expect(slider).toHaveAttribute('aria-valuenow', '13');
  await expect(slider).toContainText('12:00');
  await expect(slider).toContainText('14 °C');
  await slider.press('ArrowRight');
  await expect(slider).toContainText('13:00');
  await page.getByRole('button', { name: 'Seuraava tunti' }).click();
  await page.locator('#speciesSelect').selectOption('kuha');
  await expect(slider).toContainText('14:00');
  await page.locator('[data-lang="en"]').click();
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  const hour = page.getByRole('slider', { name: 'Choose hour' });
  await expect(hour).toContainText('2:00 PM');
  const refreshed = page.waitForRequest(/^https:\/\/opendata\.fmi\.fi\//);
  await page.locator('#refreshBtn').click();
  await refreshed;
  await expect(hour).toHaveAttribute('aria-valuenow', '15');
  await hour.press('Home');
  await expect(page.getByRole('button', { name: 'Previous hour' })).toBeDisabled();
  await hour.press('End');
  await expect(page.getByRole('button', { name: 'Next hour' })).toBeDisabled();
  await page.locator('#next24').click();
  await expect(page.locator('.hbar-col')).toHaveCount(25);
  await expect(page.locator('.hbar-col.inspected .hbar-best')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test('review the forecast layout with fixture data', async ({ page, isMobile }) => {
  const width = isMobile ? 360 : 1280;
  await page.setViewportSize({ width, height: 800 });
  await openForecast(page);
  await page.locator('#savePair').click();
  await page.locator('#locationSearch').fill('Saimaa');
  for (let n = 0; n < 2; n++) {
    if (n) {
      await page.locator('#locationSearch').press('Escape');
      await page.locator('#bestWindow').evaluate(el => el.scrollIntoView({block: 'start'}));
    }
    const data = (await page.screenshot({ scale: 'css', type: 'jpeg', quality: 42 })).toString('base64');
    for(let i=0;i<data.length;i+=3600) console.log(`LAKE-${width+n}-${i}-${data.slice(i,i+3600)}`);
  }
});
