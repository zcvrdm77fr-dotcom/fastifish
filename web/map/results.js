import { chart } from './instance.js';
import { potentialSpotColor, potentialRankScore, isPotentialFavorite, togglePotentialFavorite } from './ranking.js';
import { potentialSpotMarkersById, spotsState } from './state.js';
import { haversineKm, fmtKm } from '../places/distance.js';
import { escapeHtml } from '../shared/html.js';
import { selection } from '../state.js';

function togglePotentialResultsPanel(show){
  const panel=document.getElementById('potentialResultsPanel');
  const toggle=document.getElementById('potentialResultsToggle');
  if (panel) panel.hidden=!show;
  if (toggle) toggle.textContent=selection.currentLang==='fi'?(show?'Piilota lista':'Top-lista'):(show?'Hide list':'Top list');
  if (show) renderPotentialResults(spotsState.visibleSpots);
}

function focusPotentialSpot(id){
  const marker=potentialSpotMarkersById.get(id);
  if (!marker || !chart.seaChartMap) return;
  togglePotentialResultsPanel(false);
  chart.seaChartMap.panTo(marker.getLatLng(),{animate:false});
  marker.openPopup();
}

function renderPotentialResults(spots){
  const list=document.getElementById('potentialResultsList');
  const sub=document.getElementById('potentialResultsSub');
  const panel=document.getElementById('potentialResultsPanel');
  if (!list || !panel || panel.hidden) return;
  const fi=selection.currentLang==='fi';
  const ranked=spots.slice().sort((a,b)=>potentialRankScore(b)-potentialRankScore(a)).slice(0,10);
  if (sub) sub.textContent=fi
    ? `${spots.length} näkyvissä · rakenne${ranked.some(s=>s.liveWeather)?' + sääennuste':''}`
    : `${spots.length} visible · structure${ranked.some(s=>s.liveWeather)?' + forecast':''}`;
  if (!ranked.length) {
    list.innerHTML=`<p class="potential-results-empty">${fi?'Nykyisellä suodattimella ei ole paikkoja.':'No spots match the current filter.'}</p>`;
    togglePotentialResultsPanel(false);
    return;
  }
  const center=chart.seaChartMap.getCenter();
  list.innerHTML=ranked.map((spot,index)=>{
    const score=potentialRankScore(spot);
    const distance=haversineKm(center.lat,center.lng,spot.lat,spot.lon);
    return `<div class="potential-result-row">
      <button class="potential-result-main" type="button" data-potential-jump="${escapeHtml(spot.id)}">
        <span class="potential-result-rank">#${index+1}</span>
        <span class="potential-result-copy"><span class="potential-result-name">${escapeHtml(spot.name)}</span><span class="potential-result-kind">${escapeHtml(spot.kind)}${spot.mergedCount>1?(fi?` · lähialue`:` · area`):''} · ${fmtKm(distance)}</span></span>
        <span class="potential-result-score" style="background:${potentialSpotColor(score)}">${score}</span>
      </button>
      <button class="potential-result-fav" type="button" data-potential-fav="${escapeHtml(spot.id)}" aria-label="${fi?'Tallenna suosikiksi':'Save favorite'}">${isPotentialFavorite(spot.id)?'★':'☆'}</button>
    </div>`;
  }).join('');
  list.querySelectorAll('[data-potential-jump]').forEach(btn=>btn.addEventListener('click',()=>focusPotentialSpot(btn.dataset.potentialJump)));
  list.querySelectorAll('[data-potential-fav]').forEach(btn=>btn.addEventListener('click',()=>{
    const spot=spotsState.potentialSpotLastSpots.find(s=>s.id===btn.dataset.potentialFav);
    if (spot) togglePotentialFavorite(spot);
  }));
}

function potentialAreaNote(spot, fi){
  if (spot.mergedCount < 2) return '';
  return `<p class="potential-area">${fi
    ? 'Lähekkäiset karttahavainnot on yhdistetty. Merkki näyttää valitun kohteen sijainnin.'
    : 'Nearby observations are grouped at the selected feature.'}</p>`;
}

function potentialWeatherSummary(spot){
  if (!spot.liveWeather) return '';
  const w=spot.liveWeather, fi=selection.currentLang==='fi';
  const trend=w.delta<=-1?'↘':w.delta>=1?'↗':'→';
  return fi
    ? `Ilma ${w.temp.toFixed(0)} °C · tuuli ${w.wind.toFixed(1)} m/s · pilvisyys ${Math.round(w.cloud)} % · paine ${trend}${w.isPrimeTime?' · hämärä':''}${spot.exposure?' · tuuli kohti rantaa':''}`
    : `${w.temp.toFixed(0)} °C · wind ${w.wind.toFixed(1)} m/s · cloud ${Math.round(w.cloud)}% · pressure ${trend}${w.isPrimeTime?' · twilight':''}${spot.exposure?' · onshore wind':''}`;
}

export { togglePotentialResultsPanel, renderPotentialResults, potentialAreaNote, potentialWeatherSummary };
