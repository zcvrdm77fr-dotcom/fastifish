import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.route('https://**', route => route.abort());
  await page.goto('/');
});

test('trip artwork loads and both primary destinations fit in each language', async ({ page }) => {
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
      await expect(page.locator('.trip-links img')).toHaveCount(3);
    }
  }
});

test('hourly forecast keeps a full day on one axis with a single best hour', async ({ page }) => {
  await page.locator('.outing-links .button').click();
  await expect(page.locator('#manualForm')).toBeVisible();
  await page.evaluate(async () => {
    const { renderHourlyChart } = await import('/web/forecast/days.js');
    renderHourlyChart(Array.from({ length: 25 }, (_, hour) => ({
      time: new Date(2026, 5, 1, hour),
      score: hour === 18 ? 89 : 49
    })));
  });
  const chart = page.locator('.hbar-chart');
  await expect(chart.locator('.hbar-best')).toHaveCount(1);
  await expect(chart.getByRole('img')).toHaveCount(25);
  await expect(chart.getByRole('img').nth(18)).toHaveAccessibleName(/89/);
  const rows = await chart.locator('.hbar-time').evaluateAll(ticks =>
    new Set(ticks.map(tick => tick.getBoundingClientRect().top)).size
  );
  expect(rows).toEqual(1);
  expect(await chart.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test('inspect offline home artwork in Chromium', async ({ page, isMobile }) => {
  const size = isMobile ? { width: 390, height: 844 } : { width: 1280, height: 936 };
  await page.setViewportSize(size);
  await page.locator('#alku img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
  const frame = await page.screenshot({ scale: 'css', type: 'jpeg', quality: 48 });
  const image = frame.toString('base64');
  for (let i = 0; i < image.length; i += 3600) {
    console.log(`LAKE-${size.width}-${i}-${image.slice(i, i + 3600)}`);
  }
});
