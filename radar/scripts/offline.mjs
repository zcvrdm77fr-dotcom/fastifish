// Cache this release's exported shell/chunks atomically. Credentials, API
// responses, map tiles and precise positions never enter the service-worker cache.
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
async function walk(dir){
 const found=[];
 for(const item of await readdir(dir,{withFileTypes:true})){
   const path=dir+'/'+item.name;
   if(item.isDirectory())found.push(...await walk(path));else if(/\.(?:html|css|js|woff2|png|svg|txt)$/.test(path)&&!path.endsWith('/sw.js'))found.push(path);
 }
 return found;
}
const files=(await walk('out')).sort(),hash=createHash('sha256');
for(const f of files)hash.update(await readFile(f));
const urls=files.map(f=>'/tutka/'+f.slice(4));
await writeFile('out/sw.js',`
const CACHE='ff-radar-${hash.digest('hex').slice(0,16)}', FILES=${JSON.stringify(urls)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ff-radar-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith('/tutka/'))return;
 if(e.request.mode==='navigate'&&u.pathname==='/tutka/')e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match('/tutka/index.html'))));
 else if(FILES.includes(u.pathname))e.respondWith(caches.open(CACHE).then(async c=>(await c.match(u.pathname))||fetch(e.request)));
});`);
