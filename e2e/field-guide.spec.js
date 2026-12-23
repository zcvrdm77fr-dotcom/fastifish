import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, route => route.abort());
});

test('choose a fish and keep it when opening lure advice', async ({ page }) => {
  await page.goto('/#kalalajit');
  await expect(page.locator('#fishVisual img')).toHaveAttribute('src', '/web/lures/hauki.webp');
  const perch = page.locator('#speciesButtons [data-fish="ahven"]');
  await perch.click();
  await expect(perch).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#fishSeasonsGrid article')).toHaveCount(4);
  await expect(page.locator('#fishVisual img')).toHaveAttribute('src', '/web/lures/ahven.webp');
  await page.locator('.fish-lures').click();
  await expect(page.locator('#uistinDetail')).toBeVisible();
  await expect(page.locator('#detailFishInfo h3')).toHaveText('Ahven');
  await expect(page.locator('#detailFishVisual img')).toHaveAttribute('src', '/web/lures/ahven.webp');
  await page.locator('#lureBackBtn').click();
  const images = page.locator('#lureSpeciesButtons img');
  await expect(images).toHaveCount(5);
  await images.evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())));
  await page.locator('[data-lang="en"]').click();
  await expect(page.locator('#lureSpeciesButtons [data-fish="ahven"]')).toContainText('Perch');
  await page.locator('#lureSpeciesButtons [data-fish="kuha"]').click();
  await expect(page.locator('#detailFishInfo h3')).toHaveText('Zander');
});

test('secondary pages fit narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  for (const [url, target] of [
    ['/#kalalajit', '#fishInfo h3'],
    ['/#uistimet', '.lab-link'],
    ['/#oppaat', '#ffGuideHubCallout'],
    ['/#varusteet', '#tipsGrid'],
    ['/#linkit', '#linksGrid'],
    ['/#saaliit', '.feed-cover'],
    ['/pilkki.html', '#ice-quick-catch'],
    ['/kisa/', '#hero h1']
  ]) {
    await page.goto(url);
    await expect(page.locator(target)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBe(320);
  }
});
