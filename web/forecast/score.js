import { LOCATIONS } from '../data/locations.js';
import { haversineKm } from '../places/distance.js';
import { selection } from '../state.js';

import { calibrateFishingScore, fishingScoreBand } from './score-calibration.js';

function degToCompass(deg){
  const dirs = selection.currentLang === 'fi'
    ? ["P","KO","I","KA","E","LO","L","LU"]
    : ["N","NE","E","SE","S","SW","W","NW"];
  return dirs[Math.round(deg/45)%8];
}
function moonPhase(date){
  const synodic=29.53058867, known=Date.UTC(2000,0,6,18,14,0);
  let phase=((date.getTime()-known)/86400000%synodic)/synodic;
  if(phase<0) phase+=1;
  return phase;
}
function moonPhaseInfo(date){
  const phase=moonPhase(date);
  const daysToNew=Math.min(phase,1-phase)*29.53;
  const daysToFull=Math.abs(phase-.5)*29.53;
  const minDays=Math.min(daysToNew,daysToFull);
  let name = selection.currentLang === 'fi' ? "Vähenevä sirppi" : "Waning crescent", icon="☾";
  if(phase<.03||phase>.97){name=selection.currentLang === 'fi' ? "Uusikuu" : "New moon";icon="●"}
  else if(phase<.22){name=selection.currentLang === 'fi' ? "Kasvava sirppi" : "Waxing crescent";icon="☽"}
  else if(phase<.28){name=selection.currentLang === 'fi' ? "Puolikuu kasvava" : "First quarter";icon="◐"}
  else if(phase<.47){name=selection.currentLang === 'fi' ? "Kasvava kupera" : "Waxing gibbous";icon="◐"}
  else if(phase<.53){name=selection.currentLang === 'fi' ? "Täysikuu" : "Full moon";icon="○"}
  else if(phase<.72){name=selection.currentLang === 'fi' ? "Vähenevä kupera" : "Waning gibbous";icon="◑"}
  else if(phase<.78){name=selection.currentLang === 'fi' ? "Puolikuu vähenevä" : "Third quarter";icon="◑"}
  return {phase,minDays,name,icon};
}
function scoreLabel(score) {
  return fishingScoreBand(score, selection.currentLang);
}
function setGauge(score, label = scoreLabel(score).text) {
  document.getElementById('biteGauge').update?.(score, label);
}
function pressureTrendText(delta){
  if (selection.currentLang === 'fi') {
    if(delta<=-1) return {text:`Laskee ${Math.abs(delta).toFixed(1)} hPa / 6 h`, cls:"trend-down"};
    if(delta>=1) return {text:`Nousee ${delta.toFixed(1)} hPa / 6 h`, cls:"trend-up"};
    return {text:"Vakaa", cls:"trend-flat"};
  } else {
    if(delta<=-1) return {text:`Falling ${Math.abs(delta).toFixed(1)} hPa / 6 h`, cls:"trend-down"};
    if(delta>=1) return {text:`Rising ${delta.toFixed(1)} hPa / 6 h`, cls:"trend-up"};
    return {text:"Stable", cls:"trend-flat"};
  }
}
async function fetchWeather(loc, force = false){
  if (LOCATIONS.includes(loc)) {
    const {fetchNamedForecast}=await import('/web/forecast/fmi-meter.js');
    return fetchNamedForecast(loc, force);
  }
  const url=`https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&hourly=temperature_2m,pressure_msl,wind_speed_10m,wind_direction_10m,cloud_cover&daily=sunrise,sunset&past_days=1&forecast_days=8&timezone=auto&wind_speed_unit=ms`;
  const controller=new AbortController();
  const timeoutId=setTimeout(()=>controller.abort(),6500);
  try{
    const res=await fetch(url,{signal:controller.signal, cache:force ? 'no-cache' : 'default'});
    clearTimeout(timeoutId);
    if(!res.ok) throw new Error("Sään haku epäonnistui");
    return await res.json();
  }catch(err){clearTimeout(timeoutId);throw err}
}
function nearestHourIndex(times){
  const now=new Date();
  let best=0,bestDiff=Infinity;
  times.forEach((t,i)=>{const d=Math.abs(new Date(t)-now);if(d<bestDiff){bestDiff=d;best=i}});
  return best;
}
const SPECIES_MODIFIERS = {
  hauki:c=>((c.cloud>=40?8:0)+(c.cloud<20&&!c.isPrimeTime?-6:0)+(c.temp>22?-10:0)+(c.temp<=16?4:0)+(c.wind>9?-5:0)),
  kuha:c=>((c.cloud>=50?14:0)+(c.cloud<30&&!c.isPrimeTime?-10:0)+(c.isPrimeTime?8:0)+(c.temp<4?-5:0)),
  ahven:c=>((c.wind>=1&&c.wind<=5?6:0)+(c.cloud>=30?5:0)+(c.temp>=8&&c.temp<=20?4:0)),
  taimen:c=>((c.temp>=4&&c.temp<=14?10:0)+(c.temp>18?-12:0)+(c.wind>=2&&c.wind<=8?6:0)+(c.isSeaSummer?-45:0)),
  sarki:c=>((c.temp>=14?8:0)+(c.cloud<30?3:0)+(c.temp<5?-8:0)),
  // Karppi syö parhaiten lämpimässä vedessä ja ilmanpaineen laskiessa (esim. ukkosen alla); kylmässä vedessä lähes passiivinen
  karppi:c=>((c.temp>=16?10:0)+(c.temp<8?-14:0)+(c.cloud>=50?4:0)),
  // Monni on yöeläin - hämärä/pilvisyys ja lämmin kesäkeli suosivat, kylmä vesi latistaa aktiivisuuden lähes nollaan
  monni:c=>((c.isPrimeTime?12:0)+(c.temp>=16?8:0)+(c.temp<10?-16:0)+(c.cloud>=40?4:0)),
  // Mustebassi on kylmäverisenä hyvin lämpötilaherkkä - viileä vesi laskee aktiivisuutta merkittävästi
  mustebassi:c=>((c.temp>=18&&c.temp<=27?10:0)+(c.temp<12?-15:0)+(c.wind>=1&&c.wind<=6?4:0)+(c.cloud>=30?3:0)),
  // Luciobarbus/barbo syö aktiivisesti lämpimässä virtaavassa vedessä, erityisesti sateen nostaman virtaaman jälkeen
  barbo:c=>((c.temp>=14?8:0)+(c.temp<8?-10:0)+(c.cloud>=40?3:0))
};
function isBalticCoast(name){
  return /meri|saaristo|ahvenanmaa|hanko|kaskinen|kristiinankaupunki|inkoo|kirkkonummi|loviisa|parainen|kemiönsaari|kaarina|tammisaari|pernajanlahti|kuusistonlahti|halikonlahti|porkkala|merenkurkku|suomenlahti|sipoonlahti/i.test(name||"");
}
// Nimipohjainen tunnistus toimii vain valmislistan paikoille. GPS:llä haetulle
// "Oma sijaintisi" -pisteelle (ja muille dynaamisille pisteille) nimi ei kerro
// mitään rannikosta, joten taimenen/lohen kesäalennus ("isSeaSummer") ei koskaan
// lauennut GPS-sijainnille, vaikka käyttäjä olisi seissyt aivan Itämeren rannalla -
// tästä syystä pisteet saattoivat näyttää epäluotettavan korkeilta (esim. 66) kesällä
// merellä. Korjataan lisäämällä koordinaattipohjainen varmistus tunnettuja
// rannikkopisteitä vasten.
const COASTAL_REFERENCE_POINTS = LOCATIONS.filter(l=>isBalticCoast(l.name));
function isNearBalticCoast(lat,lon){
  if(lat==null||lon==null||!isFinite(lat)||!isFinite(lon)) return false;
  return COASTAL_REFERENCE_POINTS.some(l=>haversineKm(lat,lon,l.lat,l.lon)<=12);
}
function isSeaLocation(loc){
  if(!loc) return false;
  if(isBalticCoast(loc.name)) return true;
  return isNearBalticCoast(loc.lat,loc.lon);
}
function isSummerMonth(date){ const m=date.getMonth(); return m>=5&&m<=7; }
function computeCoreScore({delta,wind,cloud,temp,isPrimeTime,species,isSeaSummer}){
  const moon=moonPhaseInfo(new Date());
  let pressureScore=delta<=-3?95:delta<=-1?78:delta<1?58:delta<3?35:12;
  let windScore=wind<1?38:wind<=4?92:wind<=7?68:wind<=10?35:10;
  let cloudScore=cloud<20?(isPrimeTime?65:32):cloud<70?62:82;
  let tempScore=(temp>=5&&temp<=20)?68:(temp<-5||temp>27)?25:48;
  let moonScore=moon.minDays<=1?78:moon.minDays<=3?60:45;
  let timeScore=isPrimeTime?88:45;
  let score=pressureScore*.26+windScore*.20+cloudScore*.20+moonScore*.12+timeScore*.17+tempScore*.05;
  const speciesBonus=Math.round((SPECIES_MODIFIERS[species]||(()=>0))({temp,cloud,wind,isPrimeTime,isSeaSummer})*.6);
  score=score+speciesBonus;
  if(species==="taimen"&&isSeaSummer) score=Math.min(score,32);
  return {score:calibrateFishingScore(score),speciesBonus,moon,isSeaSummer:!!isSeaSummer};
}
function computeScore(data,idx,species,loc){
  const h=data.hourly;
  const pressureNow=h.pressure_msl[idx], pressureBefore=h.pressure_msl[Math.max(0,idx-6)];
  const delta=pressureNow-pressureBefore, wind=h.wind_speed_10m[idx], cloud=h.cloud_cover[idx], temp=h.temperature_2m[idx];
  const now=new Date(), dayIdx=Math.max(0,data.daily.time.indexOf(h.time[idx].slice(0,10)));
  const sunrise=new Date(data.daily.sunrise[dayIdx]), sunset=new Date(data.daily.sunset[dayIdx]);
  const isPrimeTime=Math.abs(now-sunrise)/60000<=90||Math.abs(now-sunset)/60000<=90;
  const isSeaSummer=isSeaLocation(loc)&&isSummerMonth(now);
  const core=computeCoreScore({delta,wind,cloud,temp,isPrimeTime,species,isSeaSummer});
  return {score:core.score,delta,wind,cloud,temp,moon:core.moon,sunrise,sunset,isPrimeTime,pressureNow,speciesBonus:core.speciesBonus,isSeaSummer:core.isSeaSummer};
}
function scoreForHour(data,idx,species,loc){
  const h=data.hourly;
  const delta=h.pressure_msl[idx]-h.pressure_msl[Math.max(0,idx-6)];
  const wind=h.wind_speed_10m[idx], cloud=h.cloud_cover[idx], temp=h.temperature_2m[idx];
  const dateStr=h.time[idx].slice(0,10);
  let dayIdx=data.daily.time.indexOf(dateStr); if(dayIdx===-1) dayIdx=1;
  const sunrise=new Date(data.daily.sunrise[dayIdx]), sunset=new Date(data.daily.sunset[dayIdx]), hourDate=new Date(h.time[idx]);
  const isPrimeTime=Math.abs(hourDate-sunrise)/60000<=90||Math.abs(hourDate-sunset)/60000<=90;
  const isSeaSummer=isSeaLocation(loc)&&isSummerMonth(hourDate);
  const core=computeCoreScore({delta,wind,cloud,temp,isPrimeTime,species,isSeaSummer});
  return {time:hourDate, localTime:h.time[idx].slice(0,16), score:core.score, isPrimeTime, wind, temp, cloud};
}
function buildHourlyTimeline(data,startIdx,species,loc){
  const endIdx=Math.min(data.hourly.time.length-1,startIdx+24), timeline=[];
  for(let i=startIdx;i<=endIdx;i++) timeline.push(scoreForHour(data,i,species,loc));
  return timeline;
}

export { degToCompass, scoreLabel, setGauge, pressureTrendText, fetchWeather, nearestHourIndex, isSeaLocation, isSummerMonth, computeCoreScore, computeScore, scoreForHour, buildHourlyTimeline };
