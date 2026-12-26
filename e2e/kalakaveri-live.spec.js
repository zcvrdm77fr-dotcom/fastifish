import { test, expect } from '@playwright/test';

// Explicit integration check with public assets in a fresh, disposable browser.
test.describe.configure({ retries: 0 });
test('Local AI answers in a real browser and reopens without a network', async ({ playwright, baseURL }, info) => {
  const webkit = info.project.name === 'kalakaveri-webkit';
  const id = process.env.KALAKAVERI_LIVE ||
    (webkit && process.env.GITHUB_EVENT_NAME === 'push' && process.env.GITHUB_REF_NAME === 'fix/kalakaveri-mobile-852de99' ? 'qwen' : '');
  test.skip((!webkit && info.project.name !== 'desktop-chromium') || !['qwen', 'gemma'].includes(id));
  const title = id === 'gemma' ? 'Gemma 4' : 'Qwen3';
  test.setTimeout(600000);
  const browser = webkit ? playwright.webkit : playwright.chromium;
  const context = await browser.launchPersistentContext('', {
    ...(webkit ? playwright.devices['iPhone 13'] : {executablePath: process.env.CHROMIUM_PATH}),
    baseURL, serviceWorkers: 'allow'
  });
  context.setDefaultTimeout(12000);
  context.setDefaultNavigationTimeout(20000);
  try {
    const page = context.pages()[0] || await context.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(globalThis, 'LanguageModel', { value: undefined });
      Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
    });
    page.on('response', r => {
      if (/huggingface.co|cdn.jsdelivr.net|hf.co/.test(r.url()))
        console.log(new URL(r.url()).hostname, r.status());
    });
    page.on('console', msg => {
      if (/^(Phase |Model setup )/.test(msg.text())) console.log(msg.text());
      if (msg.type() === 'error') console.log('Engine issue', msg.text().split('?')[0].slice(0,160));
    });
    await page.goto('/#kalakaveri');
    console.log('Engine issue check', await page.evaluate(() => [isSecureContext, typeof caches, typeof navigator.storage, typeof crypto.subtle, typeof FileSystemFileHandle, typeof WebAssembly.Suspending]));
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, {timeout:30000});
    const status = page.locator('#kkStatus');
    const model = page.locator('#kkModel');
    await page.locator('#kkStatus').evaluate(el => {
      new MutationObserver(() => {
        if (!el.textContent.includes('%') || /· [05]?0 %/.test(el.textContent)) console.log('Phase', el.textContent);
      }).observe(el, {childList:true});
    });
    await expect(model).toBeVisible({timeout:8000});
    await model.click({timeout:8000});
    await page.locator(`input[value="${id}"]`).check();
    await page.getByText('Lataa tekoäly', {exact:true}).click();
    await expect(status).not.toHaveText('', {timeout:10000});
    await expect(model).not.toHaveText('Keskeytä lataus', {timeout:280000});
    console.log('Init:', await status.innerText());
    await expect(model).toHaveText('Sulje tekoäly');
    if (webkit) {
      // Allow the local test server while blocking all remote model URLs.
      await context.route('https://**', route => route.abort());
    } else await context.setOffline(true);
    for (const [question, hasGuide] of [
      ['Miten uittaisin pientä jigiä ahvenelle rannalta?', true],
      ['Miksi ahven viihtyy laiturin alla?', false]
    ]) {
      await page.fill('#kkQuestion', question);
      await page.press('#kkQuestion', 'Enter');
      if (hasGuide) await page.getByRole('button', {name:'Kysy myös tekoälyltä'}).click();
      await expect(model).toHaveText('Keskeytä vastaus');
      await expect(model).not.toHaveText('Keskeytä vastaus', {timeout:155000});
      console.log('Status:', await status.innerText());
      const turn = page.locator('#kkLog .kk-turn').last();
      await expect(turn.locator('strong').last()).toContainText(title);
      console.log(title, await turn.locator('.kk-reply p').last().innerText());
    }
    await model.click();
    await expect(model).toHaveText('Avaa tekoäly');
    await model.click();
    await page.getByRole('dialog').getByText('Avaa tekoäly', {exact:true}).click();
    await expect(model).toHaveText('Sulje tekoäly', {timeout:90000});
    await model.click();
  } finally {
    await context.close();
  }
});
