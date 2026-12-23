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
function showNext24() {
  const { lastWeatherData: data, lastDailySummaries: days, lastSpeciesForDaily: fish, lastLocForDaily: place } = selection;
  if (!data || !days?.length) return;
  if (selection.dayView) selection.inspectedTime = null;
  selection.dayView = false;
  selection.selectedDayKey = days[0].dateKey;
  renderHourlyChart(buildHourlyTimeline(data, days[0].hours[0], fish, place));
  renderDailyForecast(days, selection.selectedDayKey);
  sharing.sharePanel?.update();
}

document.getElementById('next24').addEventListener('click', showNext24);

let manual = null;
let fetchedAt = 0;
async function refresh(force = false){
  // Varmistetaan että käytetään oikeaa lokaatiota
  const locIndex = locSel.value;
  const loc=resolveLocation(locIndex);
  const species=spSel.value;

  if(!loc || !species) return;
  document.dispatchEvent(new Event('ff-selection'));
  renderFishInfo(species);
  if (!force && manual?.loc === loc) {
    renderManual(manual, species);
    return;
  }
  manual = null;
  const reuse = !force && selection.lastWeatherData && loc === selection.lastLocForDaily
    && Date.now() - fetchedAt < 10 * 60 * 1000;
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
  if (!reuse) {
    document.getElementById('dailyForecastHost').replaceChildren();
    document.getElementById('next24').hidden = true;
    document.getElementById('hourlyHost').replaceChildren();
    document.getElementById('bestWindow').replaceChildren();
    renderLures(species, null, 'loading');
  }
  try{
    const data = reuse ? selection.lastWeatherData : await fetchWeather(loc, force);
    if(requestId!==sharing.latestMeterRequest)return;
    const idx=nearestHourIndex(data.hourly.time);
    const info=computeScore(data,idx,species,loc);
    info.windCompass=degToCompass(data.hourly.wind_direction_10m[idx]);
    setGauge(info.score);
    document.getElementById("verdictText").textContent=verdictSentence(info);
    renderStrip(info);
    selection.lastInfo=info;
    renderLures(species,info);
    if (!reuse) fetchedAt = data.fetchedAt ?? Date.now();
    selection.lastWeatherData=data;
    selection.lastSpeciesForDaily=species;
    selection.lastLocForDaily=loc;
    selection.lastDailySummaries=buildDailySummaries(data,idx,species,loc,7);
    const requestedDay = sharing.sharedDayToOpen && loc === sharedPlace && species === sharedFish?.id
      ? sharing.sharedDayToOpen : selection.dayView && selection.selectedDayKey;
    sharing.sharedDayToOpen = null;
    if (selection.lastDailySummaries.some(day => day.dateKey === requestedDay)) {
      actions.selectForecastDay(requestedDay);
    } else {
      showNext24();
    }
    document.getElementById("updatedText").textContent=`${loc.name} · ${updatedLabel} ${new Date(fetchedAt).toLocaleTimeString(selection.currentLang === 'fi' ? "fi-FI" : "en-US",{hour:"2-digit",minute:"2-digit"})}`;
  }catch(e){
    if(requestId!==sharing.latestMeterRequest)return;
    setGauge(null, manualLabel);
    document.getElementById("verdictText").textContent=errorLabel;
    document.getElementById('updatedText').textContent = errorLabel;
    showManualFallback();
    selection.lastInfo = null;
    document.getElementById('next24').hidden = true;
    renderLures(species, null, 'unavailable');
  } finally {
    if (requestId === sharing.latestMeterRequest) {
      document.getElementById('refreshBtn').removeAttribute('aria-busy');
      document.getElementById('stripHost').classList.remove('skeleton');
      sharing.shareLoading = false;
      sharing.sharePanel?.update();
    }
  }
}
document.getElementById('refreshBtn').addEventListener('click', () => refresh(true));
locSel.addEventListener('change', () => refresh());
spSel.addEventListener('change', () => refresh());
document.getElementById("mCloud").addEventListener("input",e=>document.getElementById("mCloudVal").textContent=e.target.value);
document.getElementById('manualForm').addEventListener('submit', event => {
  event.preventDefault();
  const species=spSel.value;
  const loc=resolveLocation(locSel.value);
  const vals={delta:parseFloat(document.getElementById("mPressureDelta").value)||0,wind:parseFloat(document.getElementById("mWind").value)||0,cloud:parseFloat(document.getElementById("mCloud").value)||0,temp:parseFloat(document.getElementById("mTemp").value)||0,isPrimeTime:document.getElementById("mPrime").checked};
  manual = { loc, vals, at: new Date() };
  renderManual(manual, species);
});

function renderManual({ loc, vals, at }, species) {
  const info=computeScoreFromValues(vals,species,loc);
  setGauge(info.score);
  const manualLabel = selection.currentLang === 'fi' ? 'käsin syötetty keli' : 'manually entered weather';
  document.getElementById("verdictText").textContent=verdictSentence(info)+` (${manualLabel})`;
  renderStrip(info);
  selection.lastInfo=info;
  renderLures(species, info, 'manual');
  const manualTitle = selection.currentLang === 'fi' ? 'Käsin syötetty keli' : 'Manually entered weather';
  document.getElementById("updatedText").textContent=`${loc.name} · ${manualTitle} · ${at.toLocaleTimeString(selection.currentLang === 'fi' ? "fi-FI" : "en-US",{hour:"2-digit",minute:"2-digit"})}`;
}

export { refresh };
