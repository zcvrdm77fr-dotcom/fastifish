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
await new Promise(r=>server.listen(4789,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
async function mockWeather(context){
  await context.route('**/functions/v1/weather',r=>r.fulfill({json:{
    at:new Date(Math.floor(Date.now()/3600000)*3600000).toISOString(),pressure:1009,pressure3h:1011,
    wind:3,direction:200,cloud:70,waterTemp:null,waterSource:null
  }}));
}
try{
 for(const profile of [devices['Desktop Chrome'],devices['Pixel 7']]){
  const context=await browser.newContext({...profile,permissions:['geolocation'],geolocation:{latitude:61.5,longitude:23.75}});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await mockWeather(context);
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
 // The first acknowledgement is lost after the mock server commits. Replay
 // must address the same composite key and leave a single cloud record.
 const ctx=await browser.newContext({permissions:['geolocation'],geolocation:{latitude:61.5,longitude:23.75}});
 const owner='00000000-0000-4000-8000-000000000123';
 await ctx.addInitScript(id=>{
   const user={id,email:'angler@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},identities:[],created_at:'2026-01-01T00:00:00Z'};
   const exp=Math.floor(Date.now()/1000)+86400;
   const enc=o=>btoa(JSON.stringify(o)).replaceAll('=','').replaceAll('+','-').replaceAll('/','_');
   const token=enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:id,role:'authenticated',exp})+'.c2ln';
   localStorage.setItem('sb-127-auth-token',JSON.stringify({access_token:token,token_type:'bearer',expires_in:86400,expires_at:exp,refresh_token:'fixture',user}));
 },owner);
 await mockWeather(ctx);
 const remote=new Map();let attempts=0;const ids=[];
 await ctx.route('**/rest/v1/rpc/radar_nearby',r=>r.fulfill({json:[]}));
 await ctx.route('**/rest/v1/radar_catches*',async r=>{
   if(r.request().method()==='POST'){
     attempts++;const d=r.request().postDataJSON();ids.push(d.id);assert.equal(d.owner_id,owner);
     assert.equal(d.share_live,false);assert.equal(d.latitude,61.5);assert(d.caught_at&&d.lure&&d.weather.pressure===1009);
     remote.set(d.id,d);
     return attempts===1?r.fulfill({status:503,json:{message:'simulated lost acknowledgement'}}):r.fulfill({status:201,body:''});
   }
   return r.fulfill({json:[...remote.values()]});
 });
 const page=await ctx.newPage();await page.goto(origin+'/tutka/');
 await page.getByText(/Oma pilvipäiväkirja · 0 saalista/).waitFor();
 await page.waitForFunction(()=>document.querySelector('[role=meter]')?.hasAttribute('aria-valuenow'));
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);
 await page.getByRole('button',{name:'Kirjaa hauki GPS:llä'}).click();
 await page.getByText(/1 saalista · 1 vain laitteella/).waitFor();
 await ctx.setOffline(false);
 await page.getByText(/Synkronointi keskeytyi/).waitFor();
 await page.getByRole('button',{name:'Päivitä sää'}).click();
 await page.getByText(/1 saalista · 0 vain laitteella/).waitFor();
 assert.equal(remote.size,1);assert.equal(new Set(ids).size,1);assert(attempts>=2);
 await ctx.close();
}finally{await browser.close();await new Promise(r=>server.close(r));}
