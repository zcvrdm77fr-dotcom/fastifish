import { test, expect } from '@playwright/test';
import sharp from 'sharp';

test('contest lobby opens private photo entry, preview and results', async ({page}) => {
  const img = await sharp({create:{width:240,height:180,channels:3,background:'#16767b'}}).png().toBuffer();
  const me={id:1,username:'Testi',isAdmin:true};
  const now=Date.now();
  const board={id:1,name:'Viluluodon kisa',metric:'length',species:'Hauki',owner:1,me:1,
    created:now-5000,now,ends:now+3600000,players:[{...me,rank:null,count:0,best:null}],catches:[]};
  let sent='';
  await page.route('https://pagead2.googlesyndication.com/**',r=>r.abort());
  await page.route('**/api/**',r=>{
    const req=r.request(),path=new URL(req.url()).pathname;
    if(path==='/api/auth/me')return r.fulfill({json:{user:me}});
    if(path==='/api/competitions')return r.fulfill({json:{items:[{...board,members:1}],species:['Hauki'],maxKg:{Hauki:22}}});
    if(path==='/api/competitions/1/catches/5/photo/pin'){
      board.catches[0].photoPinned=Number(req.postDataJSON().pinned);
      return r.fulfill({json:{ok:true}});
    }
    if(path==='/api/competitions/1/catches/5/photo' && req.method()==='DELETE'){
      board.catches[0].hasPhoto=0;
      board.catches[0].photoPinned=0;
      return r.fulfill({json:{removed:true}});
    }
    if(path==='/api/competitions/1/catches/5/photo')return r.fulfill({body:img,contentType:'image/png'});
    if(path==='/api/competitions/1/catches' && req.method()==='POST'){
      sent=req.postDataBuffer().toString('latin1');
      const best={id:5,user:1,species:'Hauki',mm:1034,grams:null,hasPhoto:1,created:now,photoExpires:now+604800000,photoPinned:0};
      board.players=[{...me,rank:1,count:1,best}];
      board.catches=[best];
      return r.fulfill({status:201,json:{id:5}});
    }
    return r.fulfill({json:board});
  });
  await page.goto('/kisa/index.html');
  await expect(page.getByRole('link',{name:'Luo kisa'})).toBeVisible();
  await page.getByRole('link',{name:'Omat kisat'}).click();
  await expect(page.locator('script[src*="adsbygoogle"]')).toHaveCount(0);
  await page.getByRole('button',{name:/Viluluodon/}).click();
  await page.getByRole('button',{name:'Lisää saalis'}).click();
  await page.locator('#cm').fill('103,4');
  await expect(page.locator('#kg-limit')).toContainText('22 kg');
  await page.locator('#kg').fill('22,001');
  await page.getByRole('button',{name:'Kirjaa saalis'}).click();
  await expect(page.locator('#contents .err')).toContainText('22 kg');
  await page.locator('#kg').fill('');
  const file={name:'saalis.png',mimeType:'image/png',buffer:img};
  await page.locator('#image').setInputFiles(file);
  await expect(page.locator('#preview-image')).toHaveJSProperty('naturalWidth',240);
  await page.getByRole('button',{name:'Poista kuva'}).click();
  await expect(page.locator('#preview')).toBeHidden();
  await page.locator('#image').setInputFiles(file);
  await page.getByRole('button',{name:'Kirjaa saalis'}).click();
  await expect(page.locator('.record .photo')).toHaveJSProperty('naturalWidth',240);
  expect(sent).toContain('name="image"');
  expect(sent).toContain('103.4');
  await page.getByRole('button',{name:/Avaa saaliskuva/}).click();
  await expect(page.locator('.zoom')).toHaveJSProperty('naturalWidth',240);
  await expect(page.locator('.viewer .photo-expiry')).toContainText('Poistuu');
  await page.getByRole('button',{name:'Kiinnitä'}).click();
  await expect(page.locator('.record .photo-pin')).toContainText('Kiinnitetty');
  await page.getByRole('button',{name:'Saaliit (1)'}).click();
  await expect(page.locator('.catch .thumb')).toHaveJSProperty('naturalWidth',240);
  await expect(page.getByText('Kisakuva',{exact:false})).toBeVisible();
  await expect(page.locator('.catch .photo-pin')).toBeVisible();
  await page.getByRole('button',{name:/Avaa saaliskuva/}).click();
  await page.getByRole('button',{name:'Poista kuva'}).click();
  await page.getByRole('button',{name:'Poista kuva'}).click();
  await expect(page.locator('.catch .thumb')).toHaveCount(0);
  await expect(page.locator('.catch .value')).toContainText('103,4 cm');
});
