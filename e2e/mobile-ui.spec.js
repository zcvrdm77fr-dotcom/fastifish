import { test, expect } from '@playwright/test';

for (const width of [360, 390]) {
  test(`Mittarin kaikki lukemat näkyvät erillään viisarista (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.route('https://**', route => route.abort());
    await page.goto('/');
    const gauge = page.locator('#biteGauge');
    const errors = await gauge.evaluate(el => {
      const bad = [];
      for (let score = 0; score <= 100; score++) {
        el.update(score, 'Kohtalainen');
        const text = el.querySelector('strong');
        const dial = el.querySelector('svg').getBoundingClientRect();
        const value = text.getBoundingClientRect();
        if (value.top < dial.bottom || value.width < 1 || text.textContent !== String(score)) bad.push(score);
      }
      return bad;
    });
    expect(errors).toEqual([]);
  });
}
