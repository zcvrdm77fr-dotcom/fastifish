type Hourly=Record<string,(number|null)[]>;
export async function readForecast(lat:number,lon:number,water:'lake'|'sea',ms:number,request:typeof fetch=fetch){
  const stamp=Math.floor(ms/3600000)*3600;
  const params=new URLSearchParams({latitude:lat.toFixed(2),longitude:lon.toFixed(2),timeformat:'unixtime',
    timezone:'GMT',start_date:new Date((stamp-10800)*1000).toISOString().slice(0,10),end_date:new Date(stamp*1000).toISOString().slice(0,10)});
  async function hourly(url:string,q:URLSearchParams):Promise<Hourly>{
    const r=await request(url+'?'+q,{signal:AbortSignal.timeout(7000)});
    if(!r.ok)throw Error('upstream');
    const data=await r.json();if(!Array.isArray(data.hourly?.time))throw Error('invalid-hourly');
    return data.hourly;
  }
  const marine=new URLSearchParams(params);marine.set('hourly','sea_surface_temperature');
  params.set('wind_speed_unit','ms');params.set('hourly','pressure_msl,wind_speed_10m,wind_direction_10m,cloud_cover');
  const [air,sea]=await Promise.all([hourly('https://api.open-meteo.com/v1/forecast',params),
    water==='sea'?hourly('https://marine-api.open-meteo.com/v1/marine',marine).catch(()=>null):null]);
  const i=air.time.indexOf(stamp);if(i<0)throw Error('missing-hour');
  const j=air.time.indexOf(stamp-10800),temp=sea?.sea_surface_temperature?.[sea.time.indexOf(stamp)]??null;
  return {at:new Date(stamp*1000).toISOString(),pressure:air.pressure_msl?.[i]??null,pressure3h:air.pressure_msl?.[j]??null,
    wind:air.wind_speed_10m?.[i]??null,direction:air.wind_direction_10m?.[i]??null,cloud:air.cloud_cover?.[i]??null,
    waterTemp:temp,waterSource:temp===null?null:'marine' as const};
}
