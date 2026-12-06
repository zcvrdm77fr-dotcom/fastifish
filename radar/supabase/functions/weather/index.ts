import {readForecast} from '../_shared/forecast.ts';
// Fixed upstream hosts; only coarse positions leave the project. UTC Unix
// timestamps make the three-hour comparison exact even across DST changes.
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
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
  const key=[lat.toFixed(2),lon.toFixed(2),water,stamp].join('/');
  const hit=entries.get(key);if(hit&&hit.until>Date.now())return reply(200,hit.value);
  try{
    const value=await readForecast(lat,lon,water,ms);
    entries.set(key,{until:Date.now()+900000,value});if(entries.size>256)entries.delete(entries.keys().next().value!);
    return reply(200,value);
  }catch{return reply(503,{error:'Sääaineisto ei ole tällä hetkellä saatavilla.'});}
});
