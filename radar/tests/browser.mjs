import http from 'node:http';
import fs from 'node:fs/promises';
import {chromium,devices} from '@playwright/test';
import assert from 'node:assert/strict';
const types={js:'text/javascript',css:'text/css',html:'text/html',txt:'text/plain',png:'image/png',woff2:'font/woff2'};
const server=http.createServer(async(req,res)=>{
  let p=new URL(req.url,'http://localhost').pathname;
  if(!p.startsWith('/tutka/')||p.includes('..')){res.writeHead(404).end();return;}
  if(p.endsWith('/'))p+='index.html';
  try{const b=await fs.readFile('out/'+p.slice(7));res.writeHead(200,{'Content-Type':types[p.split('.').pop()]||'application/octet-stream'});res.end(b);}
  catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
try{
 for(const profile of [devices['Desktop Chrome'],devices['Pixel 7']]){
  const context=await browser.newContext({...profile,permissions:['geolocation'],geolocation:{latitude:61.5,longitude:23.75}});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('https://api.open-meteo.com/**',r=>{
    const s=Math.floor(Date.now()/3600000)*3600;
    return r.fulfill({json:{hourly:{time:[s-10800,s],pressure_msl:[1011,1009],wind_speed_10m:[4,3],wind_direction_10m:[190,200],cloud_cover:[65,70]}}});
  });
  await page.goto(origin+'/tutka/');
  await page.getByRole('button',{name:'Kuha',exact:true}).click();
  await page.getByRole('button',{name:'Kirjaa kuha GPS:llä'}).waitFor();
  await page.waitForFunction(()=>document.querySelector('[role=meter]')?.hasAttribute('aria-valuenow'));
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.getByRole('button',{name:'Kirjaa kuha GPS:llä'}).click();
  await page.getByText('Saalis tallennettu laitteelle.').waitFor();
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByText(/1 saalista · 1 vain laitteella/).waitFor();
  await page.getByRole('button',{name:'Avaa lämpökartta'}).click();
  await page.locator('.leaflet-heatmap-layer').waitFor({state:'attached'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
