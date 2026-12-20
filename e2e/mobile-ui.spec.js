import { test, expect } from '@playwright/test';

for (const width of [360, 390]) {
  test(`Mittarin kaikki lukemat näkyvät erillään viisarista (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.route('https://**', route => route.abort());
    await page.goto('/#keli');
    await expect(page.locator('#kelimittari')).toBeVisible();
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

for (const width of [360, 390]) {
  test(`Etusivu, saalislomake ja kortti mahtuvat näytölle (${width} px)`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(() => {
      localStorage.setItem('color_theme', 'light');
      localStorage.setItem('device_view', 'phone');
    });
    const post = {
      id: 1, username: 'Kalastaja', createdAt: new Date().toISOString(), species: 'Hauki',
      weightKg: 3.6, lengthCm: 78, catchLocation: 'Näsijärvi', caption: 'Rantakaislikosta',
      imageUrl: '/uploads/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg'
    };
    await page.route('https://**/*', route => {
      const url = new URL(route.request().url());
      if (!url.pathname.startsWith('/api/')) return route.abort();
      return route.fulfill({
        headers: { 'Access-Control-Allow-Origin': new URL(baseURL).origin, 'Access-Control-Allow-Credentials': 'true' },
        json: url.pathname === '/api/auth/me' ? { user: { username: 'Kalastaja' } } : { posts: [post] }
      });
    });
    await page.goto('/');
    await expect(page.locator('#mobileBottomNav > *')).toHaveCount(5);
    await expect(page.locator('.home-actions > *')).toHaveCount(4);
    await page.locator('#newCatch').click();
    await expect(page.locator('#feedPostImage')).toBeVisible();
    await expect(page.locator('#feedPostCaption')).toBeHidden();
    await page.getByText('Lisää tietoja', { exact: true }).click();
    await expect(page.locator('#feedPostSpecies')).toBeVisible();
    await page.locator('#feedComposerToggle').click();
    await expect(page.locator('.feed-post-card h3')).toHaveText('Hauki · 3,6 kg · 78 cm');
    await expect(page.locator('.feed-post-image')).toHaveAttribute('loading', 'lazy');
    await expect(page.getByText('Rantakaislikosta')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
