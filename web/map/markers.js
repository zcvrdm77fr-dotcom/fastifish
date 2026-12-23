import { actions } from '../actions.js';
import { showMapFishingAdvice } from './advice.js';
import { exitSeaChartFullscreen } from './chart.js';
import { chart } from './instance.js';
import { selectSpots, potentialSpotColor, potentialRankScore, potentialQualityThreshold, isPotentialFavorite, togglePotentialFavorite } from './ranking.js';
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

function breakdown(spot, fi) {
  const values = [
    [fi?'Rakenne':'Structure', spot.base], [fi?'Laji':'Species', spot.fit],
    [fi?'Kausi':'Season', spot.season], [fi?'Syvyys':'Depth', spot.depthFit],
    [fi?'Aineiston tarkkuus':'Data quality', spot.precision],
    [fi?'Lähirakenteet':'Nearby features', spot.extra],
    [fi?'Keli':'Weather', spot.weatherDelta]
  ];
  return values.filter(([,v]) => v).map(([label, v], i) =>
    `<span>${label} ${i && v > 0 ? '+' : ''}${v}</span>`).join('');
}

function status(visible, total, fi) {
  const { pending, failures, weatherLoading } = spotsState;
  const retry = document.getElementById('potentialSpotRetry');
  if (retry) retry.hidden = !failures.size || Boolean(pending || weatherLoading);
  const jump = document.getElementById('potentialSpotNearest');
  const nearest = spotsState.nearest;
  if (jump) {
    jump.hidden = !nearest;
    if (nearest) {
      const km = (nearest.metres/1000).toLocaleString(fi?'fi-FI':'en-GB', {maximumFractionDigits:1});
      jump.textContent = (fi ? 'Lähin merkitty' : 'Nearest mapped') + ` · ${km} km`;
    }
  }
  const fragments = [];
  if (visible.length) {
    fragments.push(visible.length === 1 ? (fi ? '1 paikka' : '1 spot')
      : (fi ? `${visible.length} paikkaa` : `${visible.length} spots`));
    const weather = visible.filter(s => s.liveWeather).length;
    if (weather) fragments.push(fi ? `Keli ${weather}/${visible.length}` : `Weather ${weather}/${visible.length}`);
  } else if (total) {
    fragments.push(fi ? 'Ei osumia. Laske pisterajaa.' : 'No matches. Lower the score filter.');
  } else if (!pending && nearest) {
    fragments.push(fi ? 'Ei kohteita näkymässä.' : 'No spots in view.');
  } else if (!pending) {
    fragments.push(fi ? 'Ei kohteita. Loitonna tai siirrä karttaa.' : 'No spots. Zoom out or pan.');
  }
  if (pending) fragments.push(fi ? 'Haetaan paikkoja…' : 'Loading spots…');
  else if (weatherLoading) fragments.push(fi ? 'Haetaan keliä…' : 'Loading weather…');
  if (failures.size) {
    const onlyWeather = failures.size === 1 && failures.has('weather');
    fragments.push(onlyWeather ? (fi ? 'Kelitietoja puuttuu' : 'Weather incomplete')
      : (fi ? 'Osa tiedoista puuttuu' : 'Some data missing'));
  }
  const text = fragments.join(' · ');
  potentialSpotStatus(text, text, Boolean(pending || weatherLoading));
}

function drawPotentialSpotMarkers(spots, statusOnly = false){
  if (!spotsState.potentialSpotLayerGroup || !spotsState.potentialSpotsWanted) return;
  const fi=selection.currentLang==='fi';
  if (statusOnly) {
    status(spotsState.visibleSpots, spots.length, fi);
    return;
  }
  const map = chart.seaChartMap;
  const openId = [...potentialSpotMarkersById].find(([,marker]) => marker.isPopupOpen())?.[0];
  const visible = selectSpots(spots, map, potentialQualityThreshold(), isPotentialFavorite, openId);
  const visibleIds = new Set(visible.map(s => s.id));
  for (const [id, marker] of potentialSpotMarkersById) {
    if (visibleIds.has(id)) continue;
    spotsState.potentialSpotLayerGroup.removeLayer(marker);
    potentialSpotMarkersById.delete(id);
  }

  const center=map.getCenter();
  visible.forEach(spot=>{
    const rankScore=potentialRankScore(spot);
    const old = potentialSpotMarkersById.get(spot.id);
    const markup = `<div class="potential-spot-marker${spot.liveWeather?' has-weather':''}" style="background:${potentialSpotColor(rankScore)}"><span>${rankScore}</span></div>`;
    const changed = old?.options.icon.options.html !== markup;
    const icon = changed && L.divIcon({
      className:'', html:markup, iconSize:[38,38], iconAnchor:[19,34], popupAnchor:[0,-31]
    });
    const marker = old || L.marker([spot.lat,spot.lon],{icon,zIndexOffset:650, title:spot.name});
    const moved = old && (old.getLatLng().lat !== spot.lat || old.getLatLng().lng !== spot.lon);
    if (moved) marker.setLatLng([spot.lat, spot.lon]);
    if (old && changed) marker.setIcon(icon);
    if (old && (changed || marker.options.title !== spot.name)) {
      marker.options.title = spot.name;
      marker.getElement().title = spot.name;
      marker.getElement().setAttribute('aria-label', `${spot.name}, ${rankScore}/100`);
    }
    const speciesText=spot.species.length
      ? spot.species.map(potentialSpeciesName).join(', ')
      : (fi?'useita lajeja':'multiple species');
    const distance=haversineKm(center.lat,center.lng,spot.lat,spot.lon);
    const weatherSummaryLine=spot.liveWeather ? `<p class="potential-live">${escapeHtml(potentialWeatherSummary(spot))}</p>` : '';
    const nearby = spot.support.map(s => `${escapeHtml(s.label)} · ${s.metres} m`).join(' / ');
    const sourceUrl = /^https:\/\//.test(spot.sourceUrl) ? spot.sourceUrl : '/metodologia.html#kartta';
    const html = `<div class="nearby-popup potential-popup">
      <span class="potential-kind">${escapeHtml(spot.kind)}</span>
      <h4>${escapeHtml(spot.name)}</h4>
      <p class="potential-score">${rankScore}/100 · ${fmtKm(distance)} ${fi?'kartan keskeltä':'from map center'}</p>
      <div class="potential-breakdown">${breakdown(spot, fi)}</div>
      ${nearby ? `<p class="potential-nearby">${nearby}</p>` : ''}
      ${weatherSummaryLine || `<p class="potential-muted">${fi?'Arvio ilman kelitietoa':'Estimate without weather'}</p>`}
      <p class="potential-muted">${escapeHtml(spot.source)} · ${fi?'Suuntaa antava arvio':'Indicative estimate'}</p>
      <details class="potential-more">
        <summary class="sea-layer-summary">${fi?'Miksi tämä paikka?':'Why this spot?'}</summary>
        <p class="potential-reason">${escapeHtml(spot.reason)}</p>
        <p>${fi?'Mahdolliset lajit':'Potential species'} · ${escapeHtml(speciesText)}</p>
        ${potentialAreaNote(spot, fi)}
        <p class="potential-warning">${escapeHtml(spot.warning)}</p>
        <a href="/metodologia.html#kartta" target="_blank" rel="noopener">${fi?'Miten pisteet lasketaan?':'Scoring method (FI)'}</a>
      </details>
      <p class="potential-warning-short">${fi?'Tarkista luvat ja rajoitukset. Ei navigointiin.':'Check permits and restrictions. Not for navigation.'}</p>
      <p data-map-advice-status role="status"></p>
      <div class="potential-actions">
        <button class="btn" type="button" data-map-advice>${fi?'Aika ja viehe':'Time and lure'}</button>
        <button class="btn primary" type="button" data-use-spot>${fi?'Laske paikan keli':'Check conditions'}</button>
        <button class="btn" type="button" data-save-spot>${isPotentialFavorite(spot.id)?'★ '+(fi?'Suosikki':'Favorite'):'☆ '+(fi?'Tallenna':'Save')}</button>
        <a class="btn" href="https://kalastusrajoitus.fi/" target="_blank" rel="noopener">${fi?'Tarkista rajoitukset ↗':'Check restrictions ↗'}</a>
        <a class="btn" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener">${fi?'Avaa lähdetieto ↗':'Open source data ↗'}</a>
      </div>
    </div>`;
    if (old && !moved && marker.getPopup().getContent() === html) return;
    const wasOpen = old?.isPopupOpen();
    const previous = wasOpen && marker.getPopup().getElement();
    const details = previous && previous.querySelector('details')?.open;
    const advice = previous && previous.querySelector('[data-map-advice-status]');
    const scroll = previous && previous.querySelector('.leaflet-popup-content')?.scrollTop;
    const options = { maxWidth: Math.min(322, map.getSize().x - 76), maxHeight: Math.max(175, map.getSize().y - 145),
      autoPanPaddingTopLeft: [16,55], autoPanPaddingBottomRight: [16,65], className: 'ff-spot-card' };
    if (old) marker.setPopupContent(html);
    else marker.bindPopup(html, options);
    const wire = popup => {
      const adviceButton = popup.querySelector('[data-map-advice]');
      const adviceStatus = popup.querySelector('[data-map-advice-status]');
      adviceButton.onclick = async () => {
        adviceButton.disabled = true;
        try {
          await showMapFishingAdvice(spot, adviceStatus, fi);
        } finally {
          adviceButton.disabled = false;
          if (adviceStatus.isConnected) marker.getPopup().update();
        }
      };
      popup.querySelector('[data-use-spot]').onclick = () => usePotentialSpot(spot);
      popup.querySelector('[data-save-spot]').onclick = () => togglePotentialFavorite(spot);
    };
    if (old) marker.off('popupopen', marker._ffWire);
    marker._ffWire = event => wire(event.popup.getElement());
    marker.on('popupopen', marker._ffWire);
    if (!old) {
      marker.addTo(spotsState.potentialSpotLayerGroup);
      potentialSpotMarkersById.set(spot.id,marker);
      marker.getElement()?.setAttribute('aria-label', `${spot.name}, ${rankScore}/100`);
    } else if (wasOpen) {
      const popup = marker.getPopup().getElement();
      if (advice) popup.querySelector('[data-map-advice-status]').replaceWith(advice);
      if (details) popup.querySelector('details').open = true;
      wire(popup);
      popup.querySelector('.leaflet-popup-content').scrollTop = scroll || 0;
    }
  });
  spotsState.visibleSpots = visible;
  renderPotentialResults(visible);
  status(visible, spots.length, fi);
  return visible;
}

export { drawPotentialSpotMarkers };
