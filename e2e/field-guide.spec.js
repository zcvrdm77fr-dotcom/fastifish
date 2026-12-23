import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, route => route.abort());
});

test('choose a fish and keep it when opening lure advice', async ({ page }) => {
  await page.goto('/#kalalajit');
  await expect(page.locator('#fishVisual img')).toHaveAttribute('src', '/web/lures/hauki.jpg');
  const perch = page.locator('#speciesButtons [data-fish="ahven"]');
  await perch.click();
  await expect(perch).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#fishSeasonsGrid article')).toHaveCount(4);
  await expect(page.locator('#fishVisual img')).toHaveAttribute('src', '/web/lures/ahven.jpg');
  await page.locator('.fish-lures').click();
  await expect(page.locator('#uistinDetail')).toBeVisible();
  await expect(page.locator('#detailFishInfo h3')).toHaveText('Ahven');
  await expect(page.locator('#detailFishVisual img')).toHaveAttribute('src', '/web/lures/ahven.jpg');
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

test('review static views', async ({ page, isMobile }) => {
  const size = isMobile ? {width: 375, height: 820} : {width: 1190, height: 750};
  await page.setViewportSize(size);
  await page.route('https://**/api/**', route => route.fulfill({
    headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4173', 'Access-Control-Allow-Credentials': 'true' },
    json: { user: null, posts: [] }
  }));
  const cases = isMobile
    ? [['/#uistimet','#lureSpeciesButtons'],['/pilkki.html','#ice-quick-catch'],['/#saaliit','.feed-cover'],['/kisa/','#hero']]
    : [['/#kalalajit','#fishVisual'],['/#oppaat','#ffGuideHubCallout'],['/pilkki.html','#ice-quick-catch']];
  for (const [i, [url, selector]] of cases.entries()) {
    await page.goto(url);
    await expect(page.locator(selector)).toBeVisible();
    await page.evaluate(() => Promise.all([...document.images].filter(img=>img.offsetWidth).map(img=>img.decode())));
    const frame = await page.screenshot({ scale: 'css', type: 'jpeg', quality: 42 });
    const data = frame.toString('base64');
    for(let n=0;n<data.length;n+=3600) console.log(`LAKE-${size.width+i}-${n}-${data.slice(n,n+3600)}`);
  }
});
