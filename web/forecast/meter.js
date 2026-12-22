import { actions } from '../actions.js';
import { buildDailySummaries, renderDailyForecast, renderHourlyChart, renderStrip, verdictSentence } from './days.js';
import { degToCompass, setGauge, fetchWeather, nearestHourIndex, isSeaLocation, isSummerMonth, computeCoreScore, computeScore, buildHourlyTimeline } from './score.js';
import { sharedPlace, sharedFish, sharing } from './share.js';
import { renderLures, renderFishInfo } from '../lures/recommend.js';
import { locSel, spSel, resolveLocation } from '../places/select.js';
import { selection } from '../state.js';

function computeScoreFromValues(vals,species,loc){
  const isSeaSummer=isSeaLocation(loc)&&isSummerMonth(new Date());
  const core=computeCoreScore({...vals,species,isSeaSummer});
  const now=new Date();
  return {score:core.score,delta:vals.delta,wind:vals.wind,cloud:vals.cloud,temp:vals.temp,moon:core.moon,speciesBonus:core.speciesBonus,isPrimeTime:vals.isPrimeTime,pressureNow:null,windCompass:"-",sunrise:now,sunset:now,isSeaSummer:core.isSeaSummer};
}
function showManualFallback(){
  document.getElementById("manualForm").classList.add("show");
  const netLabel = selection.currentLang === 'fi' ? 'Verkko' : 'Network';
  const handLabel = selection.currentLang === 'fi' ? 'Käsinsyöttö' : 'Manual Entry';
  const subLabel = selection.currentLang === 'fi'
    ? 'Automaattinen sää ei auennut. Voit silti laskea kelin käsin.'
    : 'Automatic weather could not be loaded. You can still calculate the score manually.';

  document.getElementById("stripHost").innerHTML=`<div class="stat"><div class="label">${netLabel}</div><div class="value">${handLabel}</div><div class="sub">${subLabel}</div></div>`;
  document.getElementById("hourlyHost").innerHTML="";
  document.getElementById("bestWindow").textContent="";
  const dailyHost=document.getElementById("dailyForecastHost");
  if(dailyHost) dailyHost.innerHTML="";
  selection.lastWeatherData=null;
  selection.lastDailySummaries=null;
}
async function refresh(){
  // Varmistetaan että käytetään oikeaa lokaatiota
  const locIndex = locSel.value;
  const loc=resolveLocation(locIndex);
  const species=spSel.value;

  if(!loc) return;
  const requestId=++sharing.latestMeterRequest;
  sharing.shareLoading=true;
  sharing.sharePanel?.update();

  const loadLabel = selection.currentLang === 'fi' ? 'Ladataan' : 'Loading';
  const momentLabel = selection.currentLang === 'fi' ? 'Hetki...' : 'One moment...';
  const subLabel = selection.currentLang === 'fi' ? 'Haetaan sää- ja kelitietoja.' : 'Fetching weather and bite data.';
  const updatedLabel = selection.currentLang === 'fi' ? 'päivitetty' : 'updated';
  const errorLabel = selection.currentLang === 'fi'
    ? 'Sään haku ei onnistunut. Syötä keli käsin alla olevaan lomakkeeseen.'
    : 'Weather search failed. Please enter conditions manually in the form below.';
  const manualLabel = selection.currentLang === 'fi' ? 'Käsin' : 'Manual';

  document.getElementById("stripHost").innerHTML=`<div class="stat"><div class="label">${loadLabel}</div><div class="value">${momentLabel}</div><div class="sub">${subLabel}</div></div>`;
  document.getElementById('updatedText').textContent = subLabel;
  document.getElementById('stripHost').classList.add('skeleton');
  document.getElementById('verdictText').textContent = '';
  document.getElementById('refreshBtn').setAttribute('aria-busy', 'true');
  document.getElementById("manualForm").classList.remove("show");
  setGauge(null, loadLabel);
  try{
    const data=await fetchWeather(loc);
    if(requestId!==sharing.latestMeterRequest)return;
    const idx=nearestHourIndex(data.hourly.time);
    const info=computeScore(data,idx,species,loc);
    info.windCompass=degToCompass(data.hourly.wind_direction_10m[idx]);
    setGauge(info.score);
    document.getElementById("verdictText").textContent=verdictSentence(info);
    renderStrip(info);
    selection.lastInfo=info;
    renderLures(species,info);
    renderHourlyChart(buildHourlyTimeline(data,idx,species,loc));
    selection.lastWeatherData=data;
    selection.lastSpeciesForDaily=species;
    selection.lastLocForDaily=loc;
    selection.lastDailySummaries=buildDailySummaries(data,idx,species,loc,7);
    selection.selectedDayKey=selection.lastDailySummaries.length?selection.lastDailySummaries[0].dateKey:null;
    if(sharing.sharedDayToOpen && loc===sharedPlace && species===sharedFish.id)actions.selectForecastDay(sharing.sharedDayToOpen);
    sharing.sharedDayToOpen=null;
    renderDailyForecast(selection.lastDailySummaries,selection.selectedDayKey);
    renderFishInfo(species);
    document.getElementById("updatedText").textContent=`${loc.name} · ${updatedLabel} ${new Date().toLocaleTimeString(selection.currentLang === 'fi' ? "fi-FI" : "en-US",{hour:"2-digit",minute:"2-digit"})}`;
  }catch(e){
    if(requestId!==sharing.latestMeterRequest)return;
    setGauge(null, manualLabel);
    document.getElementById("verdictText").textContent=errorLabel;
    document.getElementById('updatedText').textContent = errorLabel;
    showManualFallback();
    selection.lastInfo=computeScoreFromValues({delta:-1,wind:4,cloud:50,temp:14,isPrimeTime:false},species,loc);
    renderLures(species,selection.lastInfo);
    renderFishInfo(species);
  } finally {
    if (requestId === sharing.latestMeterRequest) {
      document.getElementById('refreshBtn').removeAttribute('aria-busy');
      document.getElementById('stripHost').classList.remove('skeleton');
      sharing.shareLoading = false;
      sharing.sharePanel?.update();
    }
  }
}
document.getElementById("refreshBtn").addEventListener("click",refresh);
locSel.addEventListener("change",refresh);
spSel.addEventListener("change",()=>{renderFishInfo(spSel.value);refresh()});
document.getElementById("mCloud").addEventListener("input",e=>document.getElementById("mCloudVal").textContent=e.target.value);
document.getElementById('manualForm').addEventListener('submit', event => {
  event.preventDefault();
  const species=spSel.value;
  const loc=resolveLocation(locSel.value);
  const vals={delta:parseFloat(document.getElementById("mPressureDelta").value)||0,wind:parseFloat(document.getElementById("mWind").value)||0,cloud:parseFloat(document.getElementById("mCloud").value)||0,temp:parseFloat(document.getElementById("mTemp").value)||0,isPrimeTime:document.getElementById("mPrime").checked};
  const info=computeScoreFromValues(vals,species,loc);
  setGauge(info.score);
  const manualLabel = selection.currentLang === 'fi' ? 'käsin syötetty keli' : 'manually entered weather';
  document.getElementById("verdictText").textContent=verdictSentence(info)+` (${manualLabel})`;
  renderStrip(info);
  selection.lastInfo=info;
  renderLures(species,info);
  const manualTitle = selection.currentLang === 'fi' ? 'Käsin syötetty keli' : 'Manually entered weather';
  document.getElementById("updatedText").textContent=`${manualTitle} · ${new Date().toLocaleTimeString(selection.currentLang === 'fi' ? "fi-FI" : "en-US",{hour:"2-digit",minute:"2-digit"})}`;
});

export { refresh };
