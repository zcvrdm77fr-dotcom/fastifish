import { test, expect } from '@playwright/test';

// Explicit integration check with public assets in a fresh, disposable browser.
// Use one desktop runner only. Ordinary test runs never fetch the model.
test('Qwen answers in a real browser and reopens without a network', async ({playwright,baseURL}, info) => {
  test.skip(info.project.name !== 'desktop-chromium' || !(process.env.KALAKAVERI_LIVE === '1' ||
    (process.env.GITHUB_EVENT_NAME === 'push' && process.env.GITHUB_REF_NAME === 'feat/kalakaveri-ai')));
  test.setTimeout(600000);
  const context = await playwright.chromium.launchPersistentContext('', {
    baseURL, executablePath:process.env.CHROMIUM_PATH, serviceWorkers:'block'
  });
  try {
  const page=context.pages()[0];
  await page.addInitScript(()=>{
    Object.defineProperty(globalThis, 'LanguageModel', {value:undefined});
    Object.defineProperty(navigator,'deviceMemory',{value:8});
  });
  page.on('response', r=>{
    if (/huggingface.co|cdn.jsdelivr.net|hf.co/.test(r.url()))
      console.log(new URL(r.url()).hostname, r.status());
  });
  page.on('console',msg=>{if(msg.type()==='error') console.log(msg.text().split('?')[0].slice(0,170));});
  await page.goto('/#kalakaveri');
  await page.locator('#kkModel').click();
  await page.locator('input[value="qwen"]').check();
  await page.getByText('Lataa tekoäly',{exact:true}).click();
  const status=page.locator('#kkStatus');
  const model=page.locator('#kkModel');
  await expect(status).not.toHaveText('',{timeout:10000});
  await expect(model).not.toHaveText('Keskeytä lataus',{timeout:440000});
  console.log('Init:',await status.innerText());
  await expect(model).toHaveText('Sulje tekoäly');
  await page.fill('#kkQuestion','Miten uittaisin pientä jigiä ahvenelle rannalta?');
  await page.press('#kkQuestion','Enter');
  await expect(model).toHaveText('Keskeytä vastaus');
  await context.setOffline(true);
  await expect(page.locator('#kkLog strong').last()).toContainText('Qwen3',{timeout:150000});
  console.log('Qwen:',await page.locator('#kkLog .kk-reply p').last().innerText());
  await model.click();
  await expect(model).toHaveText('Avaa tekoäly');
  await model.click();
  await page.getByRole('dialog').getByText('Avaa tekoäly',{exact:true}).click();
  await expect(model).toHaveText('Sulje tekoäly',{timeout:90000});
  await model.click();
  } finally { await context.close(); }
});
