import { test, expect } from '@playwright/test';

const plan = '/kalareissun-suunnittelu.html',
  chooser = '/vieheen-valinta.html';
const forecast = /^https:\/\/opendata\.fmi\.fi\//;
async function setup(page) {
  await page.clock.setFixedTime(new Date('2026-06-08T14:23:00Z'));
  await page.route(/^https:\/\//, (r) => r.fulfill({ body: '', status: 200 }));
  const xml = Object.entries({
    WindSpeedMS: 10,
    WindDirection: 220,
    Temperature: 15,
    Pressure: 1012,
    TotalCloudCover: 56,
    Sunrise: '20260608T030000',
    Sunset: '20260608T200000'
  }).map(([field, val]) => {
    const points = Array.from({ length: 28 }, (_, h) => {
      const time = new Date(Date.UTC(2026, 5, 8, 0 + h)).toISOString();
      return `<MeasurementTVP><time>${time}</time><value>${field === 'WindSpeedMS' && h === 16 ? 3 : val}</value></MeasurementTVP>`;
    });
    return `<MeasurementTimeseries gml:id="${field}">${points.join('')}</MeasurementTimeseries>`;
  });
  await page.route(forecast, (r) =>
    r.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      contentType: 'application/xml',
      body: `<forecast xmlns:gml="http://www.opengis.net/gml/3.2">${xml.join('')}</forecast>`
    })
  );
}

test('place, fish and method survive switching pages, fingers fit, FI and EN work', async ({
  page
}, testInfo) => {
  const width = testInfo.project.name.startsWith('mobile') ? 360 : 390;
  await page.setViewportSize({ width, height: 800 });
  await setup(page);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(
      await page
        .locator('#trip :is(a,select,button):visible')
        .evaluateAll((elements) =>
          elements.filter((el) => el.offsetHeight < 44).map((el) => el.outerHTML)
        )
    ).toEqual([]);
  };
  await page.goto(chooser);
  await expect(page.locator('#tripHeading')).toHaveText('Miten kalastat?');
  await expect(page.locator('#tripFish option')).toHaveCount(5);
  await page.selectOption('#tripFish', 'ahven');
  await expect(page.locator('#tripWeather')).toContainText('19–20');
  await expect(page.locator('#tripGrid button')).toHaveCount(14);
  await check();
  await page.click('[data-method="jig"]');
  await expect(page.locator('#tripResult')).toContainText('7 cm jigi');
  await expect(page.locator('#tripResult')).toContainText('Naantalinaukko');
  await check();
  await page.click('#changeMethod');
  await page.click('[data-method="bottom"]');
  await expect(page.locator('#tripResult')).toContainText('Kastemato');
  await page.click('#tripPlace');
  await page.fill('#waterQuery', 'nasijarvi');
  await page.locator('#waterResults button').first().click();
  await expect(page.locator('#tripArea')).toHaveValue('lake');
  await page.click('#tripActions .primary');
  await expect(page.locator('#tripPlace')).toContainText('Näsijärvi');
  await expect(page.locator('#tripFish')).toHaveValue('ahven');
  await expect(page.locator('#tripResult')).toContainText('Pohjaonki');
  await page.click('#tripLang');
  await expect(page.locator('#tripResult')).toContainText('Bottom fishing');
  await page.click('#themeToggle');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await check();
  await page.click('#changeMethod');
  await page.click('[data-method="troll"]');
  await expect(page.locator('#tripResult')).toContainText('plug');
  await expect(page.locator('#longGuide')).not.toHaveAttribute('open', '');
  await page.goto(plan + '#kymmenen');
  await expect(page.locator('#kymmenen')).toBeVisible();
  await page.goto('/#keli');
  await expect(page.locator('#speciesSelect')).toHaveValue('ahven');
  await expect(page.locator('#locationSelect option:checked')).toContainText('Näsijärvi');
  expect(errors).toEqual([]);
});

test('missing weather does not show a fictitious bite rating and retry recovers', async ({ page }) => {
  await setup(page);
  await page.route(forecast, (r) => r.abort(), { times: 1 });
  await page.goto(plan);
  await expect(page.locator('#tripWeather')).toContainText('säätietoa ei saatu');
  await expect(page.locator('#tripWeather')).not.toContainText('/100');
  await expect(page.locator('#tripResult')).toContainText('Yleisvinkki');
  await page.click('#retryWeather');
  await expect(page.locator('#tripWeather')).toContainText('/100');
  await expect(page.locator('#tripResult')).not.toContainText('Yleisvinkki');
});
