import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test.describe('cached chat', () => {
  test.use({ serviceWorkers: 'allow' });
  test('answers offline on the first question after the site is cached', async ({ page, context, browserName }) => {
    await page.goto('/#kalakaveri');
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    if (browserName === 'webkit') {
      // Playwright's WebKit offline flag blocks even service worker navigations.
      expect(await page.evaluate(async () => Boolean(await caches.match('/web/chat/brain.js')))).toBe(true);
      await page.goto('/index.html#kalakaveri');
      await page.evaluate(() => import('/web/chat/brain.js').then(() => true));
    }
    await context.setOffline(true);
    if (browserName !== 'webkit') await page.goto('/index.html#kalakaveri');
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
    if (navigator.storage) navigator.storage.estimate = async () => ({quota: 4e9, usage: 0});
  });
  await page.goto('/#kalakaveri');
  await page.locator('#kkModel').click();
  await expect(page.getByRole('dialog')).toContainText('2,55 Gt');
  const phone = await page.evaluate(() => matchMedia('(pointer: coarse) and (max-width: 900px)').matches);
  await expect(page.locator(phone ? '[value="qwen"]' : '[value="gemma"]')).toBeChecked();
  await page.locator('[value="gemma"]').check();
  await page.locator('[value="qwen"]').check();
  await expect(page.locator('[value="gemma"]')).not.toBeChecked();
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
    if (navigator.storage) navigator.storage.estimate = async () => ({quota: 4e9, usage: 0});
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
  await page.locator('[value="qwen"]').check();
  await page.getByRole('button', { name: 'Lataa tekoäly' }).click();
  await expect(page.locator('#kkLog')).toContainText('Testimallin vastaus');
  await page.fill('#kkQuestion', 'Mikä on kuhan alamitta?');
  await page.press('#kkQuestion', 'Enter');
  await expect(page.locator('#kkLog')).toContainText('pyyntimitat');
  await expect(page.locator('#kkLog')).not.toContainText('Odottamaton kutsu');
  await page.locator('#kkClear').click();
  await expect(page.locator('#kkLog')).toBeEmpty();
});

test('Qwen uses the guide and recent questions, and protected answers stay with the guide', async ({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(globalThis,'LanguageModel',{value:undefined});
    Object.defineProperty(navigator,'deviceMemory',{value:4});
    if (navigator.storage) navigator.storage.estimate = async () => ({quota: 4e9, usage: 0});
  });
  await page.route('**/web/chat/model-worker.js', route => route.fulfill({
    contentType:'text/javascript',
    body:`self.onmessage=({data})=>{
      if (data.init) return self.postMessage(data.id==='qwen' ? {ready:true} : {error:'failed'});
      if(data.prompt.includes('lupaa') || data.prompt.includes('38 cm')) return self.postMessage({answer:'Virheellinen kutsu.'});
      if (data.prompt.includes('Entä ahvenelle?') && data.prompt.includes('Vaihda kulmaa.'))
        return self.postMessage({answer:'Kokeile pienempää jigiä.'});
      self.postMessage({answer:data.prompt.includes('Kalastusoppaan vinkki:') ? 'Vaihda kulmaa.' : 'Ei vinkkiä.'});
    }`
  }));
  await page.goto('/#kalakaveri');
  await page.locator('#kkModel').click();
  await expect(page.locator('[value="qwen"]')).toBeChecked();
  await page.getByRole('button',{name:'Lataa tekoäly'}).click();
  await expect(page.locator('#kkActive')).toContainText('Qwen3');
  const ask=async question=>{
    await page.fill('#kkQuestion',question);
    await page.press('#kkQuestion','Enter');
  };
  await ask('Mikä viehe kuhalle illalla?');
  await page.getByRole('button', {name:'Kysy myös tekoälyltä'}).click();
  await expect(page.locator('.kk-reply').last()).toContainText('Vaihda kulmaa.');
  await expect(page.locator('.kk-turn .kk-reply').first()).toContainText('Kuha');
  await expect(page.locator('.kk-turn .kk-reply').first()).toBeVisible();
  await ask('Entä ahvenelle?');
  await page.getByRole('button', {name:'Kysy myös tekoälyltä'}).click();
  await expect(page.locator('.kk-reply').last()).toContainText('Kokeile pienempää jigiä.');
  await ask('Mikä on kuhan alamitta?');
  await expect(page.locator('.kk-reply').last()).toContainText('pyyntimitat');
  await ask('Entä 38 cm?');
  await expect(page.locator('.kk-turn').nth(3)).toContainText('pyyntimitat');
  await expect(page.locator('#kkLog')).not.toContainText('Virheellinen kutsu');
  await page.locator('#kkClear').click();
  await expect(page.locator('#kkActive')).toHaveText('Kalastusopas');
});

test('a missing window writer does not hide the button and low quota leaves the guide usable', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'LanguageModel', {value:undefined});
    Object.defineProperty(navigator, 'deviceMemory', {value:undefined});
    // Older mobile WebKit has only a dedicated worker writer.
    if (globalThis.FileSystemFileHandle) {
      delete FileSystemFileHandle.prototype.createSyncAccessHandle;
      delete FileSystemFileHandle.prototype.createWritable;
    }
    if (!globalThis.FileSystemFileHandle) Object.defineProperty(globalThis, 'FileSystemFileHandle', {value:class {}});
    Object.defineProperty(navigator, 'storage', {value:{
      estimate: async () => ({quota: 1024, usage: 0}),
      getDirectory: async () => ({getDirectoryHandle: async () => {throw Error('missing');}})
    }});
  });
  await page.goto('/#kalakaveri');
  const model = page.locator('#kkModel');
  await model.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('input[value="qwen"]')).toBeChecked();
  await expect(dialog.getByText('Lataa tekoäly')).toBeInViewport();
  await dialog.getByText('Lataa tekoäly').click();
  await expect(page.locator('#kkStatus')).toContainText('Tallennustila ei riitä');
  await page.fill('#kkQuestion', 'Miten uitan jigiä?');
  await page.getByRole('button', {name:'Lähetä kysymys'}).click();
  await expect(page.getByRole('log')).toContainText('Anna jigin vajota');
});

test('session-only Qwen is disclosed before download and is not presented as saved', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'LanguageModel', {value:undefined});
    Object.defineProperty(navigator, 'deviceMemory', {value:undefined});
    Object.defineProperty(navigator, 'storage', {value:undefined});
  });
  await page.route('**/web/chat/model-worker.js', route => route.fulfill({
    contentType:'text/javascript',
    body:`self.onmessage = ({ data }) => self.postMessage(
      data.temporary && data.download && data.id === 'qwen' ? {ready:true} : {error:'failed'}
    );`
  }));
  await page.goto('/#kalakaveri');
  const model = page.locator('#kkModel');
  await model.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Vain tähän istuntoon');
  await dialog.getByText('Lataa tekoäly').click();
  await expect(model).toHaveText('Sulje tekoäly');
  await model.click();
  await expect(model).toHaveText('Kokeile tekoälyä');
  await expect(page.locator('#kkDelete')).toBeHidden();
});
