import { actions } from '../actions.js';
import { showMapFishingAdvice } from './advice.js';
import { exitSeaChartFullscreen } from './chart.js';
import { chart } from './instance.js';
import { potentialSpotColor, potentialRankScore, potentialQualityThreshold, isPotentialFavorite, togglePotentialFavorite } from './ranking.js';
import { renderPotentialResults, potentialAreaNote, potentialWeatherSummary } from './results.js';
import { spotsState, potentialSpotMarkersById, potentialSpotStatus, potentialSpeciesName } from './state.js';
import { haversineKm, fmtKm } from '../places/distance.js';
import { locSel, spSel, addDynamicLocation } from '../places/select.js';
import { escapeHtml } from '../shared/html.js';
import { selection } from '../state.js';

function usePotentialSpot(spot){
  const key=addDynamicLocation({name:spot.name,lat:spot.lat,lon:spot.lon});
  locSel.value=key;
  const species=document.getElementById('potentialSpotSpecies');
  if (species && species.value!=='all' && spSel.querySelector(`option[value="${species.value}"]`)) spSel.value=species.value;
  actions.refresh();
  const wrap=document.getElementById('seaChartWrap');
  if (wrap && wrap.classList.contains('sea-chart-maximized')) exitSeaChartFullscreen();
  actions.showPage('kelimittari');
}

function drawPotentialSpotMarkers(spots){
  if (!spotsState.potentialSpotLayerGroup || !spotsState.potentialSpotsWanted) return;
  spotsState.potentialSpotLayerGroup.clearLayers();
  potentialSpotMarkersById.clear();
  const fi=selection.currentLang==='fi';
  const threshold=potentialQualityThreshold();
  const visible=spots
    .filter(spot=>potentialRankScore(spot)>=threshold || isPotentialFavorite(spot.id))
    .sort((a,b)=>potentialRankScore(b)-potentialRankScore(a));

  visible.forEach((spot,index)=>{
    const rankScore=potentialRankScore(spot);
    const icon=L.divIcon({
      className:'',
      html:`<div class="potential-spot-marker${spot.liveWeather?' has-weather':''}" style="background:${potentialSpotColor(rankScore)}"><span>${rankScore}</span></div>`,
      iconSize:[38,38],iconAnchor:[19,34],popupAnchor:[0,-31]
    });
    const marker=L.marker([spot.lat,spot.lon],{icon,zIndexOffset:650});
    const speciesText=spot.species.length
      ? spot.species.map(potentialSpeciesName).join(', ')
      : (fi?'useita lajeja':'multiple species');
    const useId=`potentialUse-${spot.id}-${index}`;
    const favId=`potentialFav-${spot.id}-${index}`;
    const center=chart.seaChartMap.getCenter();
    const distance=haversineKm(center.lat,center.lng,spot.lat,spot.lon);
    const weatherSummaryLine=spot.liveWeather ? `<p class="potential-live">${escapeHtml(potentialWeatherSummary(spot))}</p>` : '';
    const weatherBreakdown=spot.liveWeather ? `<div class="potential-breakdown"><span>${fi?'Rakenne':'Structure'} ${spot.structureScore}</span><span>${fi?'Keli nyt':'Conditions'} ${spot.weatherScore}</span></div>` : '';
    // Popup näytti aiemmin kaiken kerralla (7-8 kappaletta tekstiä ennen toimintonappeja) - liikaa
    // luettavaa yhdellä silmäyksellä, varsinkin puhelimella. Oleellisin (mikä, missä, kuinka hyvä,
    // lyhyt varoitus) näkyy heti; syvempi perustelu ja koko lakiteksti jäävät "Lisätietoja"-taakse.
    marker.bindPopup(`<div class="nearby-popup potential-popup">
      <span class="potential-kind">${escapeHtml(spot.kind)}</span>
      <h4>${escapeHtml(spot.name)}</h4>
      <p class="potential-score">${spot.liveWeather?(fi?'Kokonaispotentiaali':'Overall potential'):(fi?'Rakenteen potentiaali':'Structure potential')}: ${rankScore}/100 · ${fmtKm(distance)} ${fi?'kartan keskeltä':'from map center'}</p>
      ${potentialAreaNote(spot, fi)}
      ${weatherSummaryLine}
      <p class="potential-warning-short">⚠️ ${fi?'Ei navigointiohje - tarkista virallinen kartta.':'Not for navigation - check an official chart.'}</p>
      <details class="potential-more">
        <summary class="sea-layer-summary">${fi?'Lisätietoja':'More info'}</summary>
        ${weatherBreakdown}
        <p class="potential-reason"><strong>${fi?'Miksi tämä näkyy':'Why it is shown'}:</strong> ${escapeHtml(spot.reason)}</p>
        <p><strong>${fi?'Mahdolliset lajit':'Potential species'}:</strong> ${escapeHtml(speciesText)}</p>
        <p class="potential-warning">⚠️ ${escapeHtml(spot.warning)} ${fi?'Tarkista aina ajantasaiset luvat ja rajoitukset.':'Always check current permits and restrictions.'}</p>
      </details>
      <p data-map-advice-status role="status"></p>
      <div class="potential-actions">
        <button class="btn" type="button" data-map-advice>${fi?'Aika ja viehe':'Time and lure'}</button>
        <button class="btn primary" type="button" id="${useId}">${fi?'Laske paikan keli':'Check conditions'}</button>
        <button class="btn" type="button" id="${favId}">${isPotentialFavorite(spot.id)?'★ '+(fi?'Suosikki':'Favorite'):'☆ '+(fi?'Tallenna':'Save')}</button>
        <a class="btn" href="https://kalastusrajoitus.fi/" target="_blank" rel="noopener">${fi?'Tarkista rajoitukset ↗':'Check restrictions ↗'}</a>
        <a class="btn" href="${escapeHtml(spot.sourceUrl)}" target="_blank" rel="noopener">${fi?'Avaa lähdetieto ↗':'Open source data ↗'}</a>
      </div>
    </div>`,{maxWidth:360});
    marker.on('popupopen',event=>{
      const popup = event.popup.getElement();
      const adviceButton = popup.querySelector('[data-map-advice]');
      const adviceStatus = popup.querySelector('[data-map-advice-status]');
      adviceButton.onclick = async () => {
        adviceButton.disabled = true;
        try {
          await showMapFishingAdvice(spot, adviceStatus, fi);
        } finally {
          adviceButton.disabled = false;
          if (adviceStatus.isConnected) event.popup.update();
        }
      };
      const btn=document.getElementById(useId);
      if (btn) btn.addEventListener('click',()=>usePotentialSpot(spot),{once:true});
      const fav=document.getElementById(favId);
      if (fav) fav.addEventListener('click',()=>togglePotentialFavorite(spot),{once:true});
    });
    marker.addTo(spotsState.potentialSpotLayerGroup);
    potentialSpotMarkersById.set(spot.id,marker);
  });

  renderPotentialResults(visible);

  if (visible.length) {
    const weatherCount=visible.filter(s=>s.liveWeather).length;
    const weatherHint=weatherCount
      ? (fi?` Reaaliaikainen keli huomioitu ${weatherCount} kärkipisteessä.`:` Live conditions added to ${weatherCount} top spots.`) : '';
    potentialSpotStatus(
      `${visible.length}/${spots.length} vahvaa paikkaa näkyy. Paikat avattiin valmiista aineistosta ilman verkkohakua.${weatherHint}`,
      `${visible.length}/${spots.length} strong spots visible. Locations opened from bundled data without a live search.${weatherHint}`
    );
  } else {
    potentialSpotStatus(spots.length
      ? 'Yksikään paikka ei ylitä nykyistä pisterajaa. Valitse Näytä-valikosta “Myös salmet”.'
      : 'Tältä alueelta ei löytynyt vahvasti kartoitettua kalastuspaikkaa tai vesistörakennetta. Siirrä karttaa tai lähennä.',
      spots.length
      ? 'No spots meet the current threshold. Choose “Include straits” from the Show menu.'
      : 'No strongly mapped fishing place or water structure was found here. Move or zoom the map.'
    );
  }
}

export { drawPotentialSpotMarkers };
