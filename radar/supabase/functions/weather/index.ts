// Fixed upstream hosts; only coarse positions leave the project. UTC Unix
// timestamps make the three-hour comparison exact even across DST changes.
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
type Hourly = Record<string, (number|null)[]>;
async function hourly(url:string,params:URLSearchParams):Promise<Hourly>{
  const r=await fetch(url+'?'+params,{signal:AbortSignal.timeout(7000)});
  if(!r.ok)throw Error('upstream');
  const data=await r.json();if(!Array.isArray(data.hourly?.time))throw Error('invalid');
  return data.hourly;
}
const entries=new Map<string,{until:number;value:unknown}>();
Deno.serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST')return reply(405,{error:'Käytä POST-pyyntöä.'});
  let b;try{b=await req.json();}catch{return reply(400,{error:'Virheellinen JSON.'});}
  const {lat,lon,water,at}=b??{};
  const ms=at===undefined?Date.now():typeof at==='string'?Date.parse(at):NaN;
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<59||lat>71||lon<18||lon>33||
    !['lake','sea'].includes(water)||!Number.isFinite(ms)||ms>Date.now()+600000||ms<Date.now()-5*86400000)
    return reply(400,{error:'Tarkista sijainti, aika ja vesistö.'});
  const stamp=Math.floor(ms/3600000)*3600;
  const params=new URLSearchParams({latitude:lat.toFixed(2),longitude:lon.toFixed(2),timeformat:'unixtime',
    timezone:'GMT',start_date:new Date((stamp-10800)*1000).toISOString().slice(0,10),end_date:new Date(stamp*1000).toISOString().slice(0,10)});
  const key=[params.get('latitude'),params.get('longitude'),water,stamp].join('/');
  const hit=entries.get(key);if(hit&&hit.until>Date.now())return reply(200,hit.value);
  const marine=new URLSearchParams(params);marine.set('hourly','sea_surface_temperature');
  params.set('wind_speed_unit','ms');params.set('hourly','pressure_msl,wind_speed_10m,wind_direction_10m,cloud_cover');
  try{
    const [air,sea]=await Promise.all([hourly('https://api.open-meteo.com/v1/forecast',params),
      water==='sea'?hourly('https://marine-api.open-meteo.com/v1/marine',marine).catch(()=>null):null]);
    const i=air.time.indexOf(stamp);if(i<0)throw Error('missing-hour');
    const j=air.time.indexOf(stamp-10800), temp=sea?.sea_surface_temperature?.[sea.time.indexOf(stamp)]??null;
    const value={at:new Date(stamp*1000).toISOString(),pressure:air.pressure_msl?.[i]??null,pressure3h:air.pressure_msl?.[j]??null,
      wind:air.wind_speed_10m?.[i]??null,direction:air.wind_direction_10m?.[i]??null,cloud:air.cloud_cover?.[i]??null,
      waterTemp:temp,waterSource:temp===null?null:'marine'};
    entries.set(key,{until:Date.now()+900000,value});if(entries.size>256)entries.delete(entries.keys().next().value!);
    return reply(200,value);
  }catch{return reply(503,{error:'Sääaineisto ei ole tällä hetkellä saatavilla.'});}
});
