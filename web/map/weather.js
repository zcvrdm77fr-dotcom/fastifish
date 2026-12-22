import { actions } from '../actions.js';
import { nearestHourIndex, computeScore } from '../forecast/score.js';
import { spotsState, potentialWeatherCache } from './state.js';
import { fetchWeatherBatch } from '../places/weather.js';

function potentialWeatherSpecies(selectedSpecies){
  return selectedSpecies==='all' ? ['ahven','hauki','kuha'] : [selectedSpecies];
}

function potentialWeatherCacheKey(spot, selectedSpecies){
  return `${spot.id}:${selectedSpecies}:${Math.floor(Date.now()/600000)}`;
}

function applyPotentialWeatherFromCache(spots, selectedSpecies){
  spots.forEach(spot=>{
    const cached=potentialWeatherCache.get(potentialWeatherCacheKey(spot,selectedSpecies));
    if (cached) Object.assign(spot,cached);
  });
}

async function enrichPotentialSpotsWithWeather(spots, selectedSpecies, token){
  const candidates=spots.slice(0,18);
  const missing=candidates.filter(spot=>!potentialWeatherCache.has(potentialWeatherCacheKey(spot,selectedSpecies)));
  if (!missing.length) {
    applyPotentialWeatherFromCache(spots,selectedSpecies);
    if (token===spotsState.potentialSpotFetchToken) actions.drawPotentialSpotMarkers(spots);
    return;
  }
  const signature=`${token}:${selectedSpecies}:`+missing.map(s=>s.id).join(',');
  if (spotsState.potentialWeatherFetchSignature===signature) return;
  spotsState.potentialWeatherFetchSignature=signature;
  try {
    const dataArr=await fetchWeatherBatch(missing);
    if (token!==spotsState.potentialSpotFetchToken || !spotsState.potentialSpotsWanted) return;
    const scoreSpecies=potentialWeatherSpecies(selectedSpecies);
    missing.forEach((spot,i)=>{
      const data=dataArr[i];
      if (!data || !data.hourly) return;
      const idx=nearestHourIndex(data.hourly.time);
      const infos=scoreSpecies.map(species=>computeScore(data,idx,species,spot));
      const weatherScore=Math.round(infos.reduce((sum,info)=>sum+info.score,0)/infos.length);
      const info=infos[0];
      const live={
        weatherScore,
        combinedScore:Math.round(spot.structureScore*.68+weatherScore*.32),
        liveWeather:{wind:info.wind,temp:info.temp,cloud:info.cloud,delta:info.delta,isPrimeTime:info.isPrimeTime}
      };
      potentialWeatherCache.set(potentialWeatherCacheKey(spot,selectedSpecies),live);
      Object.assign(spot,live);
    });
    applyPotentialWeatherFromCache(spots,selectedSpecies);
    actions.drawPotentialSpotMarkers(spots);
  } catch(e) {
    // Sääkerros on lisäarvo: rakennetiedot jäävät näkyviin, vaikka Open-Meteo olisi hetkellisesti poissa.
  } finally {
    if (spotsState.potentialWeatherFetchSignature===signature) spotsState.potentialWeatherFetchSignature='';
  }
}

export { applyPotentialWeatherFromCache, enrichPotentialSpotsWithWeather };
