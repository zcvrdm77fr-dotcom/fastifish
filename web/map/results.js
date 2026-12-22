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
}

function focusPotentialSpot(id){
  const marker=potentialSpotMarkersById.get(id);
  if (!marker || !chart.seaChartMap) return;
  chart.seaChartMap.panTo(marker.getLatLng(),{animate:true});
  marker.openPopup();
}

function renderPotentialResults(spots){
  const list=document.getElementById('potentialResultsList');
  const sub=document.getElementById('potentialResultsSub');
  const panel=document.getElementById('potentialResultsPanel');
  if (!list || !panel) return;
  const fi=selection.currentLang==='fi';
  const ranked=spots.slice().sort((a,b)=>potentialRankScore(b)-potentialRankScore(a)).slice(0,10);
  if (sub) sub.textContent=fi
    ? `${spots.length} näkyvissä · rakenne${ranked.some(s=>s.liveWeather)?' + tämänhetkinen keli':''}`
    : `${spots.length} visible · structure${ranked.some(s=>s.liveWeather)?' + current conditions':''}`;
  if (!ranked.length) {
    list.innerHTML=`<p class="potential-results-empty">${fi?'Nykyisellä suodattimella ei ole paikkoja.':'No spots match the current filter.'}</p>`;
    panel.hidden=true;
    return;
  }
  const center=chart.seaChartMap.getCenter();
  list.innerHTML=ranked.map((spot,index)=>{
    const score=potentialRankScore(spot);
    const distance=haversineKm(center.lat,center.lng,spot.lat,spot.lon);
    return `<div class="potential-result-row">
      <button class="potential-result-main" type="button" data-potential-jump="${escapeHtml(spot.id)}">
        <span class="potential-result-rank">#${index+1}</span>
        <span class="potential-result-copy"><span class="potential-result-name">${escapeHtml(spot.name)}</span><span class="potential-result-kind">${escapeHtml(spot.kind)}${spot.mergedCount>1?(fi?` · alue, ${spot.mergedCount} kohdetta`:` · area, ${spot.mergedCount} features`):''} · ${fmtKm(distance)}</span></span>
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

// Kun merkki edustaa useaa lähekkäistä kohdetta, se sanotaan ääneen - muuten lukija luulee
// näkevänsä yhden tarkan pisteen, vaikka kyse on laajemmasta matalikosta tai kivikosta.
function potentialAreaNote(spot, fi){
  if (!spot.mergedCount || spot.mergedCount<2) return '';
  const radius=Math.max(50, Math.round((spot.areaRadiusM||0)/50)*50);
  return `<p class="potential-area">${fi
    ? `Tämä merkki edustaa koko aluetta: lähistöllä on ${spot.mergedCount} samankaltaista kohdetta noin ${radius} metrin säteellä. Zoomaa lähemmäs nähdäksesi ne erikseen.`
    : `This marker represents a whole area: ${spot.mergedCount} similar features within about ${radius} m. Zoom in to see them separately.`}</p>`;
}

function potentialWeatherSummary(spot){
  if (!spot.liveWeather) return '';
  const w=spot.liveWeather, fi=selection.currentLang==='fi';
  const trend=w.delta<=-1?'↘':w.delta>=1?'↗':'→';
  return fi
    ? `${w.temp.toFixed(0)} °C · tuuli ${w.wind.toFixed(1)} m/s · pilvisyys ${Math.round(w.cloud)} % · paine ${trend}${w.isPrimeTime?' · hämärän syönti-ikkuna':''}`
    : `${w.temp.toFixed(0)} °C · wind ${w.wind.toFixed(1)} m/s · cloud ${Math.round(w.cloud)}% · pressure ${trend}${w.isPrimeTime?' · twilight feeding window':''}`;
}

export { togglePotentialResultsPanel, renderPotentialResults, potentialAreaNote, potentialWeatherSummary };
