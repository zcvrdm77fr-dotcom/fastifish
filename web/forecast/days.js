import { scoreLabel, pressureTrendText, scoreForHour } from './score.js';
import { sharing } from './share.js';
import { selection } from '../state.js';

function fmtTime(d){
  if(!Number.isFinite(+d))return "–";
  return d.toLocaleTimeString(selection.currentLang === 'fi' ? "fi-FI" : "en-US", {hour:"2-digit",minute:"2-digit"});
}
// Both weather providers supply wall-clock time at the fishing spot.
function hourLabel(point) {
  const clock = point.localTime.slice(11, 16);
  if (selection.currentLang === 'fi') return clock;
  const hour = Number(clock.slice(0, 2));
  return (hour % 12 || 12) + clock.slice(2) + (hour < 12 ? ' AM' : ' PM');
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
  const range = document.getElementById('next24');
  range.hidden = false;
  range.setAttribute('aria-pressed', String(!selection.dayView));
  if (!selection.dayView) selectedKey = null;
  const focused = host.contains(document.activeElement);
  host.innerHTML = summaries.map(day=>{
    const lbl=scoreLabel(day.best.score);
    const nameText = day.isToday ? todayLabel : dayShortLabel(day.date);
    const active = day.dateKey===selectedKey ? " active" : "";
    return `<button type="button" class="day-card${active}" data-day="${day.dateKey}" aria-pressed="${day.dateKey===selectedKey}">
      <div class="day-name">${nameText}</div>
      <div class="day-date">${fmtDayDate(day.date)}</div>
      <div class="day-score" style="background:${lbl.color}">${day.best.score}</div>
      <div class="day-label">${lbl.text}</div>
      <div class="day-best">${atLabel} ${hourLabel(day.best)}</div>
    </button>`;
  }).join("");
  const current = host.querySelector('.active');
  if (focused) current?.focus({ preventScroll: true });
  if (current && host.scrollWidth > host.clientWidth) {
    host.scrollLeft = current.offsetLeft - (host.clientWidth - current.offsetWidth) / 2;
  }
  host.querySelectorAll(".day-card").forEach(btn=>{
    btn.addEventListener("click",()=>selectForecastDay(btn.dataset.day));
  });
}
function selectForecastDay(dateKey){
  if(!selection.lastWeatherData||!selection.lastDailySummaries) return;
  const day=selection.lastDailySummaries.find(d=>d.dateKey===dateKey);
  if(!day) return;
  if (selection.selectedDayKey !== dateKey || !selection.dayView) selection.inspectedTime = null;
  selection.dayView = true;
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

  const best = document.getElementById('bestWindow');
  best.innerHTML = `<span>${bestLabel} <strong>${hourLabel(timeline[bestIdx])}</strong> (${maxScore} ${pointsLabel})</span>`;
  // Use 24-hour ticks so a whole day fits, including 23/25-hour clock changes.
  host.innerHTML = `<div class="hbar-chart">${timeline.map((t, i) => {
    const hour = Number(t.localTime.slice(11, 13));
    const tick = hour % 3 === 0 ? String(hour).padStart(2, '0') : '';
    const description = `${hourLabel(t)} · ${t.score} ${pointsLabel}`;
    return `<div class="hbar-col" role="img" aria-label="${description}" title="${description}">
      <div class="hbar-track">
        <div class="hbar${i === bestIdx ? ' hbar-best' : ''}" style="height:${Math.max(3, t.score)}%;--band:${scoreLabel(t.score).color}"></div>
      </div>
      <div class="hbar-time">${tick}</div>
    </div>`;
  }).join('')}</div>`;
  bindHourPicker(host, timeline, bestIdx);
}

function bindHourPicker(host, timeline, bestIndex) {
  const fi = selection.currentLang === 'fi';
  const chart = host.querySelector('.hbar-chart');
  const panel = document.createElement('div');
  panel.className = 'hour-picker';
  panel.innerHTML = `
    <button type="button" aria-label="${fi ? 'Edellinen tunti' : 'Previous hour'}">‹</button>
    <div class="hour-detail" role="slider" tabindex="0" aria-label="${fi ? 'Valitse tunti' : 'Choose hour'}"
      aria-valuemin="1" aria-valuemax="${timeline.length}">
      <strong></strong><span></span>
    </div>
    <button type="button" aria-label="${fi ? 'Seuraava tunti' : 'Next hour'}">›</button>`;
  const detail = panel.querySelector('.hour-detail');
  const [prev, next] = panel.querySelectorAll('button');
  const best = document.createElement('button');
  best.type = 'button';
  best.className = 'best-hour';
  document.getElementById('bestWindow').append(best);
  host.append(panel);
  const number = new Intl.NumberFormat(fi ? 'fi-FI' : 'en-GB', { maximumFractionDigits: 1 });
  const retained = timeline.findIndex(point => +point.time === selection.inspectedTime);
  let index;

  function inspect(i, remember = true) {
    if (i < 0 || i >= timeline.length) return;
    if (index !== undefined) chart.children[index].classList.remove('inspected');
    index = i;
    const point = timeline[i];
    selection.inspectedTime = remember ? +point.time : null;
    chart.children[i].classList.add('inspected');
    const date = new Date(point.localTime.slice(0, 10) + 'T12:00:00');
    const title = dayShortLabel(date) + ' ' + fmtDayDate(date) + ' · ' + hourLabel(point) + ' · ' + point.score + '/100';
    const stats = [
      number.format(point.temp) + '\u00a0°C',
      (fi ? 'Tuuli ' : 'Wind ') + number.format(point.wind) + '\u00a0m/s',
      (fi ? 'Pilvet ' : 'Cloud ') + Math.round(point.cloud) + '\u00a0%'
    ].join(' · ');
    detail.firstElementChild.textContent = title;
    detail.lastElementChild.textContent = stats;
    detail.setAttribute('aria-valuenow', i + 1);
    detail.setAttribute('aria-valuetext', title + ', ' + stats);
    prev.disabled = i === 0;
    next.disabled = i === timeline.length - 1;
    best.disabled = i === bestIndex;
    best.textContent = i === bestIndex
      ? (fi ? 'Valitse tunti kaaviosta' : 'Pick an hour on the chart')
      : (fi ? 'Näytä paras' : 'Show best');
  }

  inspect(retained >= 0 ? retained : bestIndex, retained >= 0);
  chart.addEventListener('click', event => {
    const column = event.target.closest('.hbar-col');
    if (column) inspect(Array.from(chart.children).indexOf(column));
  });
  prev.addEventListener('click', () => inspect(index - 1));
  next.addEventListener('click', () => inspect(index + 1));
  best.addEventListener('click', () => inspect(bestIndex, false));
  detail.addEventListener('keydown', event => {
    const move = {
      ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1,
      Home: 0, End: timeline.length - 1, PageUp: index + 3, PageDown: index - 3
    };
    if (!Object.hasOwn(move, event.key)) return;
    event.preventDefault();
    inspect(Math.min(timeline.length - 1, Math.max(0, move[event.key])));
  });
}
// The text beside each symbol also carries its meaning.
const weatherSymbols = {
  pressure: 'M3 19a10 10 0 1 1 18 0H3Zm9-5 5-6M5 13h2m5-7v2m5 5h2',
  wind: 'M3 8h10a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M4 16h10a3 3 0 1 1-3 3',
  cloud: 'M7 19a5 5 0 1 1 0-10 6 6 0 0 1 11.7 2A4 4 0 0 1 18 19Z',
  temperature: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0Zm3-5v9M18 5h3m-3 4h2',
  moon: 'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z',
  daylight: 'M2 16h20m-16 4h12M6 16a6 6 0 0 1 12 0M12 3v3M4 7l2 2m12 0 2-2'
};

function statLabel(symbol, label) {
  return `<div class="label">
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${weatherSymbols[symbol]}"/></svg>
    ${label}
  </div>`;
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
    <div class="stat">${statLabel('pressure', pressureLabel)}<div class="value">${info.pressureNow?info.pressureNow.toFixed(0):"--"} hPa</div><div class="sub ${trend.cls}">${trend.text}</div></div>
    <div class="stat">${statLabel('wind', windLabel)}<div class="value">${info.wind.toFixed(1)} m/s</div><div class="sub">${dirLabel} ${info.windCompass||"-"}</div></div>
    <div class="stat">${statLabel('cloud', cloudLabel)}<div class="value">${info.cloud.toFixed(0)}%</div><div class="sub">${cloudText}</div></div>
    <div class="stat">${statLabel('temperature', tempLabel)}<div class="value">${info.temp.toFixed(1)}°C</div><div class="sub">${airTempLabel}</div></div>
    <div class="stat">${statLabel('moon', moonLabel)}<div class="value">${info.moon.icon}</div><div class="sub">${info.moon.name}</div></div>
    <div class="stat">${statLabel('daylight', dayTimeLabel)}<div class="value time-of-day">${info.isPrimeTime?primeLabel:normalLabel}</div><div class="sub">${riseLabel} ${fmtTime(info.sunrise)} · ${setLabel} ${fmtTime(info.sunset)}</div></div>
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
