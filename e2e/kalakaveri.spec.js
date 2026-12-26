import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test.describe('cached chat', () => {
  test.use({ serviceWorkers: 'allow' });
  test('answers offline on the first question after the site is cached', async ({ page, context }) => {
    await page.goto('/');
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.goto('/index.html#kalakaveri');
    await page.locator('.kk-examples button').first().click();
    await expect(page.locator('.kk-reply')).toContainText('Kuha');
  });
});
test.beforeEach(async ({ page }) => {
  await page.route('https://**', (route) => route.abort());
});

test('ask a question, switch species, clear memory, follow a guide', async ({ page }) => {
  await page.goto('/');
  await page.locator('.ask-fish').click();
  await expect(page).toHaveURL(/#kalakaveri$/);
  const field = page.locator('#kkQuestion');
  const log = page.getByRole('log');
  await page.getByText('Mikä viehe kuhalle illalla?', { exact: true }).click();
  await expect(log).toContainText('Kuha');
  await field.fill('Entä hauelle?');
  await field.press('Enter');
  await expect(log).toContainText('iltahämärässä');
  await page.getByRole('button', { name: 'Kuinka syvältä?' }).click();
  await expect(log).toContainText('1–3');
  await page.locator('#kkClear').click();
  await expect(log).toBeHidden();
  await field.fill('Miten sidon Palomar-solmun?');
  await page.getByRole('button', { name: 'Lähetä kysymys' }).click();
  await expect(log).toContainText('Taita siima');
  await expect(log).not.toContainText('hauelle');
  await page.locator('#kkClear').click();
  await page.getByText('Milloin kala syö tänään?', { exact: true }).click();
  await log.getByRole('link', { name: /Valitse paikka/ }).click();
  await expect(page.locator('#kelimittari')).toBeVisible();
  await page.goBack();
  await expect(log).toContainText('Keli-sivulla');
});

test('messages never reach network, storage or markup', async ({ page }) => {
  const secrets = [];
  page.on('request', (req) => {
    if ((req.url() + req.postData()).includes('fish-private')) secrets.push(req.method());
  });
  await page.goto('/#kalakaveri');
  const field = page.locator('#kkQuestion');
  await field.fill('   ');
  await expect(page.locator('#kkForm button')).toBeDisabled();
  await field.fill('<img src="/fish-private"> Miten pilkin ahventa?');
  await field.press('Enter');
  await expect(page.locator('.kk-reply')).toContainText('pystypilkillä');
  await expect(page.locator('#kkLog img')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    'fish-private'
  );
  await page.reload();
  await expect(page.locator('#kkLog')).toBeEmpty();
  expect(secrets).toEqual([]);
});

test('fits a compact screen and works with the keyboard in light mode', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/#kalakaveri');
  await page.locator('#themeToggleBtn').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const field = page.locator('#kkQuestion');
  await field.fill('Mistä löydän ahventa');
  await field.press('Shift+Enter');
  await field.pressSequentially('rannalta?');
  await field.press('Enter');
  await expect(page.locator('.kk-reply')).toContainText('laiturin');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(field).toBeInViewport();
});

test('model download needs a separate confirmation and cancelling keeps the guide working', async ({
  page
}) => {
  const downloads = [];
  page.on('request', (req) => {
    if (/model-worker|huggingface|wllama/.test(req.url())) downloads.push(req.url());
  });
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'LanguageModel', { value: undefined });
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
    navigator.storage.estimate = async () => ({quota: 4e9, usage: 0});
  });
  await page.goto('/#kalakaveri');
  await page.locator('#kkModel').click();
  await expect(page.getByRole('dialog')).toContainText('2,55 Gt');
  await expect(page.locator('[value="qwen"]')).toBeChecked();
  await page.locator('[value="gemma"]').check();
  await expect(page.locator('[value="qwen"]')).not.toBeChecked();
  await page.getByRole('button', { name: 'Peruuta' }).click();
  await page.fill('#kkQuestion', 'Miten kalastan toutainta?');
  await page.press('#kkQuestion', 'Enter');
  await expect(page.locator('#kkLog')).toContainText('Toutain');
  await page.locator('#kkNext button').first().click();
  await expect(page.locator('.kk-reply').nth(1)).toContainText('Toutain');
  expect(downloads).toEqual([]);
});

test('a follow-up outside the guide can use the local model, but restrictions bypass it', async ({
  page
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'LanguageModel', { value: undefined });
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
    navigator.storage.estimate = async () => ({quota: 4e9, usage: 0});
  });
  await page.route('**/web/chat/model-worker.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `self.onmessage=({data})=>{
      if(data.init) self.postMessage(data.download && data.id==='qwen' ? {ready:true} : {error:'no permission'});
      else self.postMessage({answer:data.prompt.includes('kutee')?'Testimallin vastaus.':'Odottamaton kutsu.'});
    }`
    })
  );
  await page.goto('/#kalakaveri');
  await page.fill('#kkQuestion', 'Milloin kuha kutee?');
  await page.press('#kkQuestion', 'Enter');
  await page.getByRole('button', { name: 'Kysy tekoälyltä' }).click();
  await page.getByRole('button', { name: 'Lataa tekoäly' }).click();
  await expect(page.locator('#kkLog')).toContainText('Testimallin vastaus');
  await page.fill('#kkQuestion', 'Mikä on kuhan alamitta?');
  await page.press('#kkQuestion', 'Enter');
  await expect(page.locator('#kkLog')).toContainText('pyyntimitat');
  await expect(page.locator('#kkLog')).not.toContainText('Odottamaton kutsu');
  await page.locator('#kkClear').click();
  await expect(page.locator('#kkLog')).toBeEmpty();
});
