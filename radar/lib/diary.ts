import {cloud,fetchWeather,type Catch} from './cloud';
let connection:Promise<IDBDatabase>|undefined;
function open(){
  return connection??=new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('ff-radar-v2',1);
    req.onupgradeneeded=()=>{const store=req.result.createObjectStore('catches',{keyPath:['owner','id']});store.createIndex('owner','owner');};
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>{connection=undefined;reject(req.error);};
  });
}
export async function localRows(owner:string):Promise<Catch[]>{
  const db=await open();
  return new Promise((resolve,reject)=>{
    const req=db.transaction('catches').objectStore('catches').index('owner').getAll(owner);
    req.onsuccess=()=>resolve((req.result as Catch[]).sort((a,b)=>b.at.localeCompare(a.at)));
    req.onerror=()=>reject(req.error);
  });
}
async function write(change:(store:IDBObjectStore)=>void){
  const db=await open();
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('catches','readwrite');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
    change(tx.objectStore('catches'));
  });
}
export const saveLocal=(row:Catch)=>write(s=>{s.put(row);});
// Update only a still-present guest record; another tab may already have claimed it.
export async function enrichGuest(row:Catch){
  await write(s=>{
    const key=['device',row.id],req=s.get(key);
    req.onsuccess=()=>{if(req.result)s.put({...req.result,weather:row.weather});};
  });
}
export async function claimGuest(owner:string){
  await write(s=>{
    const scan=s.index('owner').openCursor(IDBKeyRange.only('device'));
    scan.onsuccess=()=>{
      const cursor=scan.result;if(!cursor)return;
      const row=cursor.value as Catch;s.put({...row,owner,share:false});cursor.delete();cursor.continue();
    };
  });
}
const active=new Map<string,Promise<void>>();
export async function synchronize(owner:string):Promise<void>{
  if(!cloud||owner==='device'||!navigator.onLine)return;
  const existing=active.get(owner);if(existing)return existing;
  const api=cloud;
  async function run(){
    if((await api.auth.getSession()).data.session?.user.id!==owner)throw Error('Kirjaudu uudelleen synkronointia varten.');
    for(const row of await localRows(owner)){
      if(row.synced)continue;
      let weather=row.weather;
      if((!weather||weather.pressure===null)&&Date.now()-Date.parse(row.at)<5*86400000){
        const retrieved=await fetchWeather(row,row.water,new Date(row.at));
        if(retrieved)weather=weather?.waterSource==='measured'?{...retrieved,waterTemp:weather.waterTemp,waterSource:'measured'}:retrieved;
      }
      const {error}=await api.from('radar_catches').upsert({id:row.id,owner_id:owner,caught_at:row.at,
        latitude:row.lat,longitude:row.lon,species:row.species,weight_g:row.weight,lure:row.lure,
        weather,share_live:row.share,water_kind:row.water},{onConflict:'owner_id,id',ignoreDuplicates:true});
      if(error)throw Error('Synkronointi keskeytyi. Saalis säilyy laitteen jonossa.');
      await saveLocal({...row,weather,synced:true});
    }
    // Keyset paging survives new inserts while a second device opens its diary.
    let cursor:string|undefined;
    for(;;){
      let query=api.from('radar_catches').select('id,caught_at,latitude,longitude,species,weight_g,lure,weather,share_live,water_kind')
        .eq('owner_id',owner).order('id').limit(200);
      if(cursor)query=query.gt('id',cursor);
      const {data,error}=await query;
      if(error)throw Error('Pilvipäiväkirjan luku epäonnistui.');
      if(!data?.length)break;
      await write(s=>{for(const d of data)s.put({id:d.id,owner,at:d.caught_at,lat:d.latitude,lon:d.longitude,
        species:d.species,weight:d.weight_g,lure:d.lure,weather:d.weather,water:d.water_kind,share:d.share_live,synced:true} satisfies Catch);});
      if(data.length<200)break;
      cursor=String(data[data.length-1].id);
    }
  }
  const task=run().finally(()=>active.delete(owner));active.set(owner,task);return task;
}
