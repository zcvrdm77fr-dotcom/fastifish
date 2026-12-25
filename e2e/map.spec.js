import { test, expect } from '@playwright/test';

test.use({serviceWorkers:'block'});

test.beforeEach(async ({ page }, testInfo) => {
  const phone = testInfo.project.name.includes('mobile');
  await page.addInitScript(mode => {
    localStorage.setItem('device_view', mode);
    localStorage.setItem('cookie_consent', 'necessary');
  }, phone ? 'phone' : 'desktop');
});

test('fishing map is usable inline before fullscreen', async ({ page }, testInfo) => {
  await page.goto('/');
  const mobile = testInfo.project.name.includes('mobile');
  const navSelector = mobile ? '.mobile-nav-item' : '#navTabs .tab-btn';
  await page.locator(`${navSelector}[data-page="merikartta"]`).click();

  const wrap = page.locator('#seaChartWrap');
  await expect(wrap).toBeVisible();
  await expect(page.locator('#seaChartMap')).toBeVisible();

  await expect.poll(async () => page.locator('#seaChartMap').getAttribute('data-ff-polished')).toBe('1');
  await expect(page.locator('#seaChartMap')).toHaveAttribute('role', 'application');
  await expect(page.locator('#seaChartMap')).toHaveAttribute('tabindex', '0');

  const mapBox = await wrap.boundingBox();
  const overlayBox = await page.locator('#seaChartActivateOverlay').boundingBox();
  expect(mapBox).not.toBeNull();
  expect(overlayBox).not.toBeNull();
  expect(mapBox.height).toBeGreaterThan(mobile ? 450 : 540);
  expect(overlayBox.width).toBeLessThan(mapBox.width * 0.65);
  expect(overlayBox.height).toBeLessThan(mapBox.height * 0.4);

  const draggingEnabled = await page.evaluate(() =>
    typeof seaChartMap !== 'undefined' && Boolean(seaChartMap?.dragging?.enabled?.())
  );
  const touchEnabled = await page.evaluate(() =>
    typeof seaChartMap !== 'undefined' && Boolean(seaChartMap?.touchZoom?.enabled?.())
  );
  expect(draggingEnabled).toBe(true);
  expect(touchEnabled).toBe(true);
});

test('map toolbar stays inside the viewport on mobile', async ({ page }, testInfo) => {
  if (!testInfo.project.name.includes('mobile')) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem('device_view', 'phone'));
  }
  await page.goto('/');
  await page.locator('.mobile-nav-item[data-page="merikartta"]').click();
  const toolbar = page.locator('#seaChartToolbar');
  await expect(toolbar).toBeVisible();
  const box = await toolbar.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.height).toBeLessThan(viewport.height * 0.4);
});

test('Naantali keeps a mapped spot through a retry, an outage and species changes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://**/*', route => route.abort());
  let requests = 0;
  await page.route('**/kalapaikat.json', route => {
    if (++requests === 1) return route.fulfill({ status: 503, body: '' });
    return route.continue();
  });
  await page.goto('/#merikartta');
  await expect(page.locator('#seaChartMap')).toHaveAttribute('data-ff-polished', '1');
  await page.evaluate(() => { window.seaChartMap.setView([60.4615066, 22.0207796], 15, { animate: false }); });
  await expect(page.locator('.chart-caution')).toContainText('Ei virallinen navigointikartta');
  await expect(page.locator('#boatMeters')).toBeVisible();
  await expect(page.locator('#seaChartMap [aria-label^="Naantalinsalmi,"]')).toHaveCount(0);
  await page.locator('#fishMode').click();
  await expect(page.locator('#boatMeters')).toBeHidden();
  await expect(page.locator('.chart-caution')).toBeVisible();
  const point = page.locator('#seaChartMap [aria-label^="Naantalinsalmi,"]');
  await expect(point).toHaveCount(1);
  await page.locator('#chartSettings').click();
  await expect(page.locator('#potentialSpotRetry')).toBeVisible();
  expect(requests).toBe(2);
  await page.locator('#potentialSpotSpecies').selectOption('kuha');
  await page.locator('#potentialSpotQuality').selectOption('75');
  await expect(point).toHaveCount(0);
  await page.locator('#potentialSpotQuality').selectOption('0');
  await expect(point).toHaveCount(1);
  await page.locator('#potentialResultsToggle').click();
  await page.locator('[data-potential-jump]').filter({ hasText: 'Naantalinsalmi' }).first().click();
  await page.locator('.potential-popup summary').click();
  await expect(page.locator('.potential-popup')).toContainText('Rakenne 46');
  await page.locator('[data-save-spot]').click();
  await expect(page.locator('[data-save-spot]')).toContainText('Suosikki');
  await page.locator('.ff-spot-card .leaflet-popup-close-button').click();
  await page.locator('#chartSettings').click();
  await page.locator('#potentialSpotsToggle').uncheck();
  await expect(point).toHaveCount(0);
  await page.locator('#potentialSpotsToggle').check();
  await expect(point).toHaveCount(1);
  await page.locator('#chartDone').click();
  await page.locator('#boatMode').click();
  await expect(point).toHaveCount(0);
  await expect(page.locator('#boatMeters')).toBeVisible();
  expect(errors).toEqual([]);
});

test('two points give only a distance and never create a line', async ({page}) => {
  await page.route('https://**/*', route => route.abort());
  await page.goto('/#merikartta');
  const map = page.locator('#seaChartMap');
  await expect(map).toHaveAttribute('data-ff-polished','1');
  await page.locator('#chartSettings').click();
  await page.locator('#measureFrom').click();
  await map.click({position:{x:120,y:170}});
  await expect(page.locator('#measurementStatus')).toContainText('B');
  await map.click({position:{x:185,y:270}});
  await expect(page.locator('#measurementStatus')).toHaveText(/^Linnuntie-etäisyys \d+\.\d{2} km$/);
  const shapes = await page.evaluate(()=>{
    let lines=0, dots=0;
    window.seaChartMap.eachLayer(layer=>{
      if (layer instanceof window.L.Polyline) lines++;
      if (layer instanceof window.L.CircleMarker) dots++;
    });
    return {lines,dots};
  });
  expect(shapes).toEqual({lines:0,dots:2});
  await page.locator('#fishMode').click();
  await expect(page.locator('#measurementStatus')).toBeHidden();
});

test('depth switch controls both overlays, respects individual selections and persists',async ({page})=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://**/*',route=>route.abort());
  let grids=0;
  await page.route('https://erddap.emodnet.eu/**',route=>{
    grids++;
    const rows=[-2,-8,-2,-8].map((h,i)=>[60.46+Math.floor(i/2)/960,22.02+i%2/960,h]);
    return route.fulfill({headers:{'access-control-allow-origin':'*'},
      json:{table:{columnNames:['latitude','longitude','elevation'],rows}}});
  });
  const switcher=page.locator('#chartDepth');
  const wms=()=>page.evaluate(()=>{
    const names=[];
    window.seaChartMap.eachLayer(layer=>{if(layer.wmsParams) names.push(layer.wmsParams.layers);});
    return names.sort();
  });
  await page.goto('/#merikartta');
  await expect(page.locator('#seaChartMap')).toHaveAttribute('data-ff-polished','1');
  await page.evaluate(()=>{window.seaChartMap.setView([60.46,22.02],14,{animate:false});});
  await expect(switcher).toHaveAttribute('aria-pressed','false');
  expect(await wms()).toEqual([]);
  await switcher.click();
  await expect(switcher).toHaveAttribute('aria-pressed','true');
  expect(await wms()).toEqual(['EL.ContourLine,EL.SpotElevation','emodnet:contours']);
  await expect(page.locator('.depth-label')).toContainText('5 m');
  await page.locator('#fishMode').click();
  expect(await wms()).toEqual(['EL.ContourLine','emodnet:contours']);
  await page.locator('#chartSettings').click();
  await page.locator('#sea').uncheck();
  await page.locator('#chartDone').click();
  await expect(page.locator('.depth-label')).toHaveCount(0);
  expect(await wms()).toEqual(['EL.ContourLine']);
  await page.reload();
  await expect(switcher).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#lakes')).toBeChecked();
  await expect(page.locator('#sea')).not.toBeChecked();
  await page.locator('#chartMax').click();
  await switcher.click();
  await expect(switcher).toHaveAttribute('aria-pressed','false');
  await page.evaluate(()=>{window.seaChartMap.setZoom(14,{animate:false});});
  expect(await wms()).toEqual([]);
  expect(grids).toBe(1);
  expect(errors).toEqual([]);
});

test('depth zoom and recovery from missing coastal data',async ({page})=>{
  await page.route('https://**/*',route=>route.abort());
  await page.goto('/#merikartta');
  await expect(page.locator('#seaChartMap')).toHaveAttribute('data-ff-polished','1');
  await page.evaluate(()=>{window.seaChartMap.setView([60.46,22.02],11,{animate:false});});
  await page.locator('#chartDepth').click();
  await page.locator('#depthZoom').click();
  await expect(page.locator('#depthZoom')).toBeHidden();
  await expect(page.locator('#chartIssues')).toContainText('5–40 m');
  await page.locator('#chartDepth').click();
  await expect(page.locator('#chartIssues')).not.toContainText('5–40 m');
  await expect(page.locator('#lakes')).not.toBeChecked();
  await expect(page.locator('#sea')).not.toBeChecked();
});
