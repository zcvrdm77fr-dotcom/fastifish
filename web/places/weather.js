async function fetchWeatherBatch(locs){
  const lats=locs.map(l=>l.lat).join(","), lons=locs.map(l=>l.lon).join(",");
  const url=`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&hourly=temperature_2m,pressure_msl,wind_speed_10m,wind_direction_10m,cloud_cover&daily=sunrise,sunset&past_days=1&forecast_days=2&timezone=auto&wind_speed_unit=ms`;
  const controller=new AbortController();
  const timeoutId=setTimeout(()=>controller.abort(),9000);
  try{
    const res=await fetch(url,{signal:controller.signal});
    clearTimeout(timeoutId);
    if(!res.ok) throw new Error("Sään haku epäonnistui");
    const json=await res.json();
    return Array.isArray(json)?json:[json];
  }catch(err){clearTimeout(timeoutId);throw err}
}

export { fetchWeatherBatch };
