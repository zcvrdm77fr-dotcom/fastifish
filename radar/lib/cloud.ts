import {readForecast} from '../supabase/functions/_shared/forecast';
import {createClient} from '@supabase/supabase-js';
import type {Point,Weather,Water,Species} from './fishingEngine';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const cloud=url&&key?createClient(url,key):null;
export interface Catch extends Point {
  id:string; owner:string; at:string; species:Species; weight:number|null; lure:string;
  weather:Weather|null; share:boolean; water:Water; synced:boolean;
}
export interface Live {event_id:string;species:Species;weight_g:number|null;time_bucket:string}
export function supported(p:Point){return Number.isFinite(p.lat)&&p.lat>=59&&p.lat<=71&&Number.isFinite(p.lon)&&p.lon>=18&&p.lon<=33;}
export function gps():Promise<Point>{
  return new Promise((resolve,reject)=>{
    if(!navigator.geolocation){reject(Error('GPS ei ole käytettävissä.'));return;}
    navigator.geolocation.getCurrentPosition(({coords})=>{
      const p={lat:coords.latitude,lon:coords.longitude};
      if(supported(p))resolve(p);else reject(Error('Tutka kattaa Suomen lähivesineen.'));
    },()=>reject(Error('Salli sijainti selaimessa ja tarkista GPS-yhteys.')),{enableHighAccuracy:true,timeout:14000,maximumAge:15000});
  });
}
function weatherKey(p:Point,water:Water){return 'ff-radar-w/'+[p.lat.toFixed(2),p.lon.toFixed(2),water].join('/');}
export function cachedWeather(p:Point,water:Water,when:Date):Weather|null{
  try {
    const w=JSON.parse(localStorage.getItem(weatherKey(p,water))||'null') as Weather|null;
    const age=when.getTime()-Date.parse(w?.at||'');
    return w&&age>=0&&age<3600000?w:null;
  }catch{return null;}
}
export async function fetchWeather(p:Point,water:Water,when=new Date(),fresh=false):Promise<Weather|null>{
  const cached=cachedWeather(p,water,when);
  if(cached&&!fresh)return cached;
  if(!navigator.onLine)return cached;
  let data:Weather|null;
  if(cloud){
    const response=await cloud.functions.invoke<Weather>('weather',{body:{lat:+p.lat.toFixed(2),lon:+p.lon.toFixed(2),at:when.toISOString(),water}});
    data=response.error?null:response.data;
  }else{
    data=await readForecast(p.lat,p.lon,water,when.getTime()).catch(()=>null);
  }
  if(!data?.at)return cached;
  try{localStorage.setItem(weatherKey(p,water),JSON.stringify(data));}catch{/* Still usable in memory. */}
  return data;
}
export function measured(w:Weather|null,temp:number|null,at:Date):Weather|null{
  if(temp===null)return w;
  return {...(w??{at:at.toISOString(),pressure:null,pressure3h:null,wind:null,direction:null,cloud:null}),waterTemp:temp,waterSource:'measured'};
}
