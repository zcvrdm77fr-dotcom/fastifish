import { test, expect } from '@playwright/test';

test('browse the lure box, change the retrieve, pause and inspect a model', async ({page}) => {
  await page.route('https://pagead2.googlesyndication.com/**', route => route.abort());
  await page.goto('/viehelabra.html');
  await expect(page.locator('.card')).toHaveCount(32);
  await page.getByLabel('Viehetyyppi').selectOption('spinner');
  await expect(page.locator('.card')).toHaveCount(4);
  await page.getByRole('button', {name:/Pyörre/}).click();
  await expect(page.locator('#modelName')).toHaveText('Pyörre');
  await page.getByLabel('Vesistö', {exact:true}).selectOption('river');
  await page.getByLabel('Tekniikka').selectOption('stops');
  await expect(page.locator('#waterInfo')).toContainText('Virtajoki');
  await page.getByRole('button',{name:'Pysäytä uitto'}).click();
  const picture=()=>page.locator('#view').evaluate(canvas=>canvas.toDataURL());
  // Frame callbacks settle the last scheduled redraw before comparing orientations.
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const paused=await picture();
  await page.locator('#view').press('ArrowRight');
  await expect.poll(picture).not.toBe(paused);
  await page.getByRole('button',{name:'Tutki mallia'}).click();
  await expect(page.getByRole('button',{name:'Takaisin uintiin'})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('html')).toHaveJSProperty('scrollWidth',await page.evaluate(()=>innerWidth));
});
