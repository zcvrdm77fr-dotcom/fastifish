import { test, expect } from '@playwright/test';

// Explicit integration check with public assets in a fresh, disposable browser.
test.describe.configure({ retries: 0 });
test('Local AI answers in a real browser and reopens without a network', async ({ playwright, baseURL }, info) => {
  const id = process.env.KALAKAVERI_LIVE ||
    (process.env.GITHUB_EVENT_NAME === 'push' && process.env.GITHUB_REF_NAME === 'feat/kalakaveri-ai' ? 'gemma' : '');
  test.skip(info.project.name !== 'desktop-chromium' || !['qwen', 'gemma'].includes(id));
  const title = id === 'gemma' ? 'Gemma 4' : 'Qwen3';
  test.setTimeout(600000);
  const context = await playwright.chromium.launchPersistentContext('', {
    baseURL, executablePath: process.env.CHROMIUM_PATH, serviceWorkers: 'allow'
  });
  try {
    const page = context.pages()[0];
    await page.addInitScript(() => {
      Object.defineProperty(globalThis, 'LanguageModel', { value: undefined });
      Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
    });
    page.on('response', r => {
      if (/huggingface.co|cdn.jsdelivr.net|hf.co/.test(r.url()))
        console.log(new URL(r.url()).hostname, r.status());
    });
    await page.goto('/#kalakaveri');
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, {timeout:30000});
    const status = page.locator('#kkStatus');
    const model = page.locator('#kkModel');
    await model.click();
    await page.locator(`input[value="${id}"]`).check();
    await page.getByText('Lataa tekoäly', {exact:true}).click();
    await expect(status).not.toHaveText('', {timeout:10000});
    await expect(model).not.toHaveText('Keskeytä lataus', {timeout:280000});
    console.log('Init:', await status.innerText());
    await expect(model).toHaveText('Sulje tekoäly');
    await context.setOffline(true);
    for (const question of [
      'Miten uittaisin pientä jigiä ahvenelle rannalta?',
      'Miksi ahven viihtyy laiturin alla?'
    ]) {
      await page.fill('#kkQuestion', question);
      await page.press('#kkQuestion', 'Enter');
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
