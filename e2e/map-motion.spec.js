import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  await page.route('https://**', route => route.abort());
  await page.goto('/#merikartta');
  await expect(page.locator('#seaChartMap')).toHaveAttribute('data-ff-polished', '1');
});

test('one burst of zooms and pans on a populated map', async ({ page }) => {
  // Exercise real Leaflet with deterministic data, without load on external providers.
  await page.evaluate(() => {
    const map = window.seaChartMap;
    document.getElementById('potentialSpotsToggle').click();
    const counts = window.mapCounts = { collections: 0, weather: 0, marine: 0 };
    const fetch = window.fetch;
    window.fetch = async (input, options) => {
      const url = new URL(input, location.href);
      if (url.hostname === 'avoinapi.vaylapilvi.fi') {
        counts.collections++;
        const equipment = url.pathname.includes('turvalaitteet');
        const lines = url.pathname.includes('vaylat_uusi');
        const features = Array.from({ length: equipment ? 1 : lines ? 200 : 0 }, (_, i) => ({
          type: 'Feature',
          properties: equipment ? { navigointilajikoodi: 4, nimifi: 'Testimerkki' } : {},
          geometry: equipment
            ? { type: 'Point', coordinates: [22.021, 60.46] }
            : { type: 'LineString', coordinates: [[22, 60.45 + i / 10000], [22.04, 60.45 + i / 10000]] }
        }));
        return Response.json({ type: 'FeatureCollection', features });
      }
      if (url.hostname.endsWith('open-meteo.com')) {
        const marine = url.hostname.startsWith('marine');
        counts[marine ? 'marine' : 'weather']++;
        return Response.json({ hourly: {
          time: [new Date().toISOString()], wind_speed_10m: [3], wind_direction_10m: [90],
          temperature_2m: [15], wave_height: [0.4]
        } });
      }
      return fetch(input, options);
    };
    for (const zoom of [10, 11, 12, 13]) map.setView([60.46, 22.021], zoom, { animate: false });
    for (let i = 0; i < 4; i++) map.panBy([10, 5], { animate: false });
  });
  await expect(page.locator('#seaChartMap .sea-hazard-mark')).toHaveCount(1);
  await expect(page.locator('#seaWaveValue')).toHaveText('0.4 m');
  const metrics = await page.evaluate(() => ({
    ...window.mapCounts,
    svgPaths: document.querySelectorAll('#seaChartMap .leaflet-overlay-pane path').length,
    canvases: document.querySelectorAll('#seaChartMap .leaflet-overlay-pane canvas').length,
    touch: getComputedStyle(document.getElementById('seaChartMap')).touchAction
  }));
  console.log('MAP-MOTION', JSON.stringify(metrics));
  expect(metrics.collections).toBe(4);
  expect(metrics.weather).toBe(1);
  expect(metrics.marine).toBe(1);
  expect(metrics.svgPaths).toBe(0);
  expect(metrics.canvases).toBeGreaterThan(0);
  expect(metrics.touch).toBe('none');
  // A small drag stays within the already fetched margin.
  await page.evaluate(() => window.seaChartMap.panBy([10, 5], { animate: false }));
  await expect.poll(() => page.evaluate(() => window.mapCounts.weather)).toBe(2);
  expect(await page.evaluate(() => window.mapCounts.collections)).toBe(4);
  await page.evaluate(() => document.getElementById('layerEquipment').click());
  await expect(page.locator('#seaChartMap .sea-hazard-mark')).toHaveCount(0);
});

test('quality filter keeps stable markers on a busy national view', async ({ page }) => {
  await expect(page.locator('#seaChartMap .potential-spot-marker').first()).toBeVisible();
  const metrics = await page.evaluate(() => {
    const select = document.getElementById('potentialSpotQuality');
    const original = window.L.Marker.prototype.setIcon;
    let icons = 0;
    window.L.Marker.prototype.setIcon = function(icon) {
      icons++;
      return original.call(this, icon);
    };
    const start = performance.now();
    for (let i = 0; i < 12; i++) select.dispatchEvent(new Event('change'));
    window.L.Marker.prototype.setIcon = original;
    return { icons, elapsed: Math.round(performance.now() - start), items: window.potentialSpotLastElements.length };
  });
  console.log('MAP-FILTER', JSON.stringify(metrics));
  expect(metrics.items).toBeGreaterThan(0);
  expect(metrics.icons).toBe(0);
});

test('a zoom-out aborts unfinished requests and ignores obsolete equipment', async ({ page }) => {
  await page.evaluate(() => {
    document.getElementById('potentialSpotsToggle').click();
    for (const id of ['layerFairwayAreaOutline', 'layerFairwayLines', 'layerSpeedZones']) {
      document.getElementById(id).click();
    }
    const original = window.fetch;
    window.collections = [];
    window.fetch = (input, options) => {
      if (!String(input).includes('avoinapi.vaylapilvi.fi')) return original(input, options);
      return new Promise(resolve => {
        window.collections.push({ url: String(input), signal: options.signal, resolve });
      });
    };
    window.seaChartMap.setView([60.46, 22.021], 12, { animate: false });
  });
  await expect.poll(() => page.evaluate(() => window.collections.length)).toBe(1);
  const stopped = await page.evaluate(async () => {
    const [request] = window.collections;
    window.seaChartMap.setZoom(8, { animate: false });
    request.resolve(Response.json({ type: 'FeatureCollection', features: [{
      type: 'Feature', properties: { navigointilajikoodi: 4 },
      geometry: { type: 'Point', coordinates: [22.021, 60.46] }
    }] }));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return request.url.includes('turvalaitteet') && request.signal.aborted;
  });
  expect(stopped).toBe(true);
  await expect(page.locator('#seaChartMap .sea-hazard-mark')).toHaveCount(0);
  await expect(page.locator('#seaChartZoomHint')).toBeVisible();
});
