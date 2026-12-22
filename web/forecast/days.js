import { scoreLabel, pressureTrendText, scoreForHour } from './score.js';
import { sharing } from './share.js';
import { selection } from '../state.js';

function fmtTime(d){
  if(!Number.isFinite(+d))return "–";
  return d.toLocaleTimeString(selection.currentLang === 'fi' ? "fi-FI" : "en-US", {hour:"2-digit",minute:"2-digit"});
}
function dayShortLabel(date){
  const days = selection.currentLang === 'fi' ? ["Su","Ma","Ti","Ke","To","Pe","La"] : ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  return days[date.getDay()];
}
function dayEssiveLabel(date){
  const days = selection.currentLang === 'fi'
    ? ["sunnuntaina","maanantaina","tiistaina","keskiviikkona","torstaina","perjantaina","lauantaina"]
    : ["on Sunday","on Monday","on Tuesday","on Wednesday","on Thursday","on Friday","on Saturday"];
  return days[date.getDay()];
}
function fmtDayDate(date){
  return date.toLocaleDateString(selection.currentLang === 'fi' ? "fi-FI" : "en-US", {day:"numeric", month:"numeric"});
}
function buildDailySummaries(data,startIdx,species,loc,numDays=7){
  const h=data.hourly, groups={}, order=[];
  for(let i=startIdx;i<h.time.length;i++){
    const key=h.time[i].slice(0,10);
    if(!groups[key]){groups[key]=[];order.push(key)}
    groups[key].push(i);
  }
  return order.slice(0,numDays).map((key,pos)=>{
    const idxs=groups[key];
    let best=null;
    idxs.forEach(i=>{
      const r=scoreForHour(data,i,species,loc);
      if(!best||r.score>best.score) best=r;
    });
    return {dateKey:key,date:new Date(key+"T12:00:00"),isToday:pos===0,best,hours:idxs};
  });
}
function renderDailyForecast(summaries,selectedKey){
  const host=document.getElementById("dailyForecastHost");
  if(!host||!summaries||!summaries.length) return;
  const todayLabel = selection.currentLang === 'fi' ? 'Tänään' : 'Today';
  const atLabel = selection.currentLang === 'fi' ? 'klo' : 'at';
  host.innerHTML = summaries.map(day=>{
    const lbl=scoreLabel(day.best.score);
    const nameText = day.isToday ? todayLabel : dayShortLabel(day.date);
    const active = day.dateKey===selectedKey ? " active" : "";
    return `<button type="button" class="day-card${active}" data-day="${day.dateKey}" aria-pressed="${day.dateKey===selectedKey}">
      <div class="day-name">${nameText}</div>
      <div class="day-date">${fmtDayDate(day.date)}</div>
      <div class="day-score" style="background:${lbl.color}">${day.best.score}</div>
      <div class="day-label" style="color:${lbl.color}">${lbl.text}</div>
      <div class="day-best">${atLabel} ${fmtTime(day.best.time)}</div>
    </button>`;
  }).join("");
  host.querySelectorAll(".day-card").forEach(btn=>{
    btn.addEventListener("click",()=>selectForecastDay(btn.dataset.day));
  });
}
function selectForecastDay(dateKey){
  if(!selection.lastWeatherData||!selection.lastDailySummaries) return;
  const day=selection.lastDailySummaries.find(d=>d.dateKey===dateKey);
  if(!day) return;
  selection.selectedDayKey=dateKey;
  sharing.sharePanel?.update();
  const timeline=day.hours.map(i=>scoreForHour(selection.lastWeatherData,i,selection.lastSpeciesForDaily,selection.lastLocForDaily));
  const labelWord = day.isToday ? (selection.currentLang==='fi'?'tänään':'today') : dayEssiveLabel(day.date);
  const contextLabel = selection.currentLang==='fi' ? `Paras hetki ${labelWord}:` : `Best moment ${labelWord}:`;
  renderHourlyChart(timeline, contextLabel);
  renderDailyForecast(selection.lastDailySummaries, dateKey);
}
function renderHourlyChart(timeline, contextLabel){
  const host=document.getElementById("hourlyHost");
  const maxScore=Math.max(...timeline.map(t=>t.score));
  const bestIdx=timeline.findIndex(t=>t.score===maxScore);
  const defaultLabel = selection.currentLang === 'fi' ? 'Paras hetki seuraavan vuorokauden aikana:' : 'Best moment in the next 24 hours:';
  const bestLabel = contextLabel || defaultLabel;
  const pointsLabel = selection.currentLang === 'fi' ? 'p.' : 'pts';

  document.getElementById("bestWindow").innerHTML=`${bestLabel} <strong>${fmtTime(timeline[bestIdx].time)}</strong> (${timeline[bestIdx].score} ${pointsLabel})`;
  host.innerHTML=`<div class="hbar-chart">${timeline.map((t,i)=>{
    const lbl=scoreLabel(t.score), show=t.time.getMinutes()===0&&t.time.getHours()%3===0;
    return `<div class="hbar-col" title="${fmtTime(t.time)} - ${t.score} ${pointsLabel}"><div class="hbar ${i===bestIdx?"hbar-best":""}" style="height:${Math.max(6,t.score)}%;background:${lbl.color}"></div><div class="hbar-time">${show?fmtTime(t.time):""}</div></div>`;
  }).join("")}</div>`;
}
function renderStrip(info){
  const trend=pressureTrendText(info.delta);
  const pressureLabel = selection.currentLang === 'fi' ? 'Ilmanpaine' : 'Pressure';
  const windLabel = selection.currentLang === 'fi' ? 'Tuuli' : 'Wind';
  const dirLabel = selection.currentLang === 'fi' ? 'Suunta:' : 'Direction:';
  const cloudLabel = selection.currentLang === 'fi' ? 'Pilvisyys' : 'Cloud Cover';
  const tempLabel = selection.currentLang === 'fi' ? 'Lämpötila' : 'Temperature';
  const airTempLabel = selection.currentLang === 'fi' ? 'Ilman lämpötila' : 'Air temperature';
  const moonLabel = selection.currentLang === 'fi' ? 'Kuu' : 'Moon';
  const dayTimeLabel = selection.currentLang === 'fi' ? 'Vuorokaudenaika' : 'Time of Day';
  const primeLabel = selection.currentLang === 'fi' ? 'Prime time' : 'Prime time';
  const normalLabel = selection.currentLang === 'fi' ? 'Peruskeli' : 'Normal time';
  const riseLabel = selection.currentLang === 'fi' ? 'Nousu' : 'Rise';
  const setLabel = selection.currentLang === 'fi' ? 'lasku' : 'set';

  let cloudText = "";
  if (info.cloud < 20) cloudText = selection.currentLang === 'fi' ? "Kirkas" : "Clear";
  else if (info.cloud < 70) cloudText = selection.currentLang === 'fi' ? "Puolipilvinen" : "Partly cloudy";
  else cloudText = selection.currentLang === 'fi' ? "Pilvinen" : "Overcast";

  document.getElementById("stripHost").innerHTML=`<div class="strip">
    <div class="stat"><div class="label">${pressureLabel}</div><div class="value">${info.pressureNow?info.pressureNow.toFixed(0):"--"} hPa</div><div class="sub ${trend.cls}">${trend.text}</div></div>
    <div class="stat"><div class="label">${windLabel}</div><div class="value">${info.wind.toFixed(1)} m/s</div><div class="sub">${dirLabel} ${info.windCompass||"-"}</div></div>
    <div class="stat"><div class="label">${cloudLabel}</div><div class="value">${info.cloud.toFixed(0)}%</div><div class="sub">${cloudText}</div></div>
    <div class="stat"><div class="label">${tempLabel}</div><div class="value">${info.temp.toFixed(1)}°C</div><div class="sub">${airTempLabel}</div></div>
    <div class="stat"><div class="label">${moonLabel}</div><div class="value">${info.moon.icon}</div><div class="sub">${info.moon.name}</div></div>
    <div class="stat"><div class="label">${dayTimeLabel}</div><div class="value" style="font-size:20px">${info.isPrimeTime?primeLabel:normalLabel}</div><div class="sub">${riseLabel} ${fmtTime(info.sunrise)} · ${setLabel} ${fmtTime(info.sunset)}</div></div>
  </div>`;
}
function verdictSentence(info){
  const parts=[];
  if (selection.currentLang === 'fi') {
    if(info.delta<=-1) parts.push("laskeva ilmanpaine voi piristää syöntiä");
    else if(info.delta>=1) parts.push("nouseva paine voi hiljentää aktiivisuutta");
    if(info.wind>=1&&info.wind<=7) parts.push("tuuli on kalastukseen sopiva");
    if(info.cloud>=20) parts.push("pilvisyys pehmentää valoa");
    if(info.moon.minDays<=3) parts.push(`kuu on lähellä ${info.moon.phase<.5?"uutta":"täyttä"} vaihetta`);
    if(info.isPrimeTime) parts.push("ajoitus osuu hämärän syönti-ikkunaan");
    let sentence=parts.length?`Tänään ${parts.join(", ")}.`:"Keli on tavallinen: ei selkeää piikkiä, mutta ei täyttä jarruakaan.";
    if(info.speciesBonus>=8) sentence+=" Olosuhteet suosivat valittua kalaa.";
    else if(info.isSeaSummer&&info.speciesBonus<-15) sentence+=" Itämeren vaeltava taimen ja lohi ovat kesällä harvassa rannikolla - parhaat saumat löytyvät joista ja koskilta, tai odota syksyn nousua.";
    else if(info.speciesBonus<=-6) sentence+=" Valitulle kalalle tämä ei ole päivän helpoin hetki.";
    return sentence;
  } else {
    if(info.delta<=-1) parts.push("falling air pressure can stimulate feeding");
    else if(info.delta>=1) parts.push("rising pressure can slow down activity");
    if(info.wind>=1&&info.wind<=7) parts.push("wind conditions are suitable for fishing");
    if(info.cloud>=20) parts.push("cloud cover softens the light");
    if(info.moon.minDays<=3) parts.push(`moon is near ${info.moon.phase<.5?"new":"full"} phase`);
    if(info.isPrimeTime) parts.push("timing hits the twilight feeding window");
    let sentence=parts.length?`Today ${parts.join(", ")}.`:"The weather is average: no clear peak, but no absolute brakes either.";
    if(info.speciesBonus>=8) sentence+=" Conditions favor the selected fish species.";
    else if(info.isSeaSummer&&info.speciesBonus<-15) sentence+=" Migrating Baltic trout and salmon are scarce along the coast in summer - your best chances are in rivers, or wait for the autumn run.";
    else if(info.speciesBonus<=-6) sentence+=" This is not the easiest moment of the day for the selected fish.";
    return sentence;
  }
}

export { buildDailySummaries, renderDailyForecast, selectForecastDay, renderHourlyChart, renderStrip, verdictSentence };
