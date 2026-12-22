import { actions } from '../actions.js';
import { potentialElementLatLng } from './classifier.js';
import { chart } from './instance.js';
import { dedupePotentialSpots } from './ranking.js';
import { togglePotentialResultsPanel } from './results.js';
import { POTENTIAL_SPOT_DATA_URL, POTENTIAL_SPOT_MIN_ZOOM, FINLAND_DATA_BOUNDS, spotsState, potentialSpotMarkersById, potentialSpotStatus } from './state.js';
import { applyPotentialWeatherFromCache, enrichPotentialSpotsWithWeather } from './weather.js';
import { spSel } from '../places/select.js';
import { selection } from '../state.js';

function renderPotentialSpotMarkers(elements){
  if (!spotsState.potentialSpotLayerGroup || !spotsState.potentialSpotsWanted) return;
  spotsState.potentialSpotLastElements=elements||[];
  const select=document.getElementById('potentialSpotSpecies');
  const selectedSpecies=select ? select.value : 'all';
  const spots=dedupePotentialSpots(spotsState.potentialSpotLastElements.map(el=>window.classifyPotentialSpot(el,selectedSpecies)).filter(Boolean));
  applyPotentialWeatherFromCache(spots,selectedSpecies);
  spotsState.potentialSpotLastSpots=spots;
  actions.drawPotentialSpotMarkers(spots);
  enrichPotentialSpotsWithWeather(spots,selectedSpecies,spotsState.potentialSpotFetchToken);
}

async function loadPotentialSpotDataset(){
  if (!spotsState.potentialSpotDataPromise) {
    spotsState.potentialSpotDataPromise=fetch(POTENTIAL_SPOT_DATA_URL,{cache:'force-cache',credentials:'same-origin'})
      .then(res=>{
        if (!res.ok) throw new Error(`spot dataset failed: ${res.status}`);
        return res.json();
      })
      .then(data=>{
        if (!data || !Array.isArray(data.spots)) throw new Error('invalid spot dataset');
        spotsState.potentialSpotDatasetMeta=data;
        return data.spots;
      })
      .catch(err=>{
        spotsState.potentialSpotDataPromise=null;
        throw err;
      });
  }
  return spotsState.potentialSpotDataPromise;
}

async function updatePotentialSpots(){
  if (!chart.seaChartMap || !spotsState.potentialSpotLayerGroup || !spotsState.potentialSpotsWanted) return;
  const token=++spotsState.potentialSpotFetchToken;

  if (chart.seaChartMap.getZoom()<POTENTIAL_SPOT_MIN_ZOOM) {
    spotsState.potentialSpotLayerGroup.clearLayers();
    potentialSpotMarkersById.clear();
    spotsState.potentialSpotLastSpots=[];
    togglePotentialResultsPanel(false);
    potentialSpotStatus(
      `Lähennä karttaa tasolle ${POTENTIAL_SPOT_MIN_ZOOM} nähdäksesi paikat koko Suomesta.`,
      `Zoom to level ${POTENTIAL_SPOT_MIN_ZOOM} to see spots across Finland.`
    );
    return;
  }

  const b=chart.seaChartMap.getBounds();
  const west=Math.max(b.getWest(),FINLAND_DATA_BOUNDS.west);
  const south=Math.max(b.getSouth(),FINLAND_DATA_BOUNDS.south);
  const east=Math.min(b.getEast(),FINLAND_DATA_BOUNDS.east);
  const north=Math.min(b.getNorth(),FINLAND_DATA_BOUNDS.north);
  if (west>=east || south>=north) {
    spotsState.potentialSpotLayerGroup.clearLayers();
    potentialSpotMarkersById.clear();
    spotsState.potentialSpotLastSpots=[];
    togglePotentialResultsPanel(false);
    potentialSpotStatus('Tämä tietotaso kattaa Suomen. Siirrä kartta Suomen alueelle.','This data layer covers Finland. Move the map to Finland.');
    return;
  }

  if (!spotsState.potentialSpotDatasetMeta) {
    potentialSpotStatus('Avataan Suomen valmista kalapaikka-aineistoa…','Opening the bundled Finland fishing-spot data…',true);
  }
  try {
    const allElements=await loadPotentialSpotDataset();
    if (token!==spotsState.potentialSpotFetchToken || !spotsState.potentialSpotsWanted) return;
    const elements=allElements.filter(el=>{
      const ll=potentialElementLatLng(el);
      return ll && ll.lon>=west && ll.lon<=east && ll.lat>=south && ll.lat<=north;
    });
    renderPotentialSpotMarkers(elements);
  } catch(e) {
    if (token!==spotsState.potentialSpotFetchToken || !spotsState.potentialSpotsWanted) return;
    potentialSpotStatus(
      'Paikkatiedoston avaaminen epäonnistui. Päivitä sivu ja yritä uudelleen.',
      'The spot data file could not be opened. Refresh the page and try again.'
    );
  }
}

function schedulePotentialSpotUpdate(){
  if (!spotsState.potentialSpotsWanted) return;
  clearTimeout(spotsState.potentialSpotUpdateTimer);
  spotsState.potentialSpotUpdateTimer=setTimeout(updatePotentialSpots,120);
}

function togglePotentialSpots(show){
  spotsState.potentialSpotsWanted=show;
  const panel=document.getElementById('potentialSpotPanel');
  if (panel) panel.hidden=!show;
  ++spotsState.potentialSpotFetchToken;
  clearTimeout(spotsState.potentialSpotUpdateTimer);
  if (!show) {
    if (spotsState.potentialSpotLayerGroup) spotsState.potentialSpotLayerGroup.clearLayers();
    potentialSpotMarkersById.clear();
    spotsState.potentialSpotLastSpots=[];
    togglePotentialResultsPanel(false);
    return;
  }
  // Näytä koko Suomen valmiit paikat heti. Käyttäjä voi tarkentaa omaan sijaintiinsa
  // erillisellä Paikanna-painikkeella, joten kartta ei käynnistä GPS:ää yllättäen.
  if (chart.seaChartMap && chart.seaChartMap.getZoom() < POTENTIAL_SPOT_MIN_ZOOM) {
    chart.seaChartMap.setView([64.2,26.0],POTENTIAL_SPOT_MIN_ZOOM);
  }
  const select=document.getElementById('potentialSpotSpecies');
  if (select && select.querySelector(`option[value="${spSel.value}"]`)) select.value=spSel.value;
  updatePotentialSpots();
}

function updatePotentialSpotLanguage(){
  const fi=selection.currentLang==='fi';
  const toggleLabel=document.getElementById('potentialSpotsToggleLabel');
  const speciesLabel=document.getElementById('potentialSpotSpeciesLabel');
  if (toggleLabel) toggleLabel.textContent=fi?'🎣 Parhaat kalapaikat':'🎣 Best fishing spots';
  if (speciesLabel) speciesLabel.textContent=fi?'Kalalaji':'Species';
  const select=document.getElementById('potentialSpotSpecies');
  if (select) {
    const value=select.value||'all';
    const options=fi
      ? [['all','Kaikki'],['ahven','Ahven'],['hauki','Hauki'],['kuha','Kuha'],['taimen','Taimen / lohi'],['siika','Siika']]
      : [['all','All'],['ahven','Perch'],['hauki','Pike'],['kuha','Zander'],['taimen','Trout / salmon'],['siika','Whitefish']];
    select.innerHTML=options.map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
    select.value=options.some(([id])=>id===value)?value:'all';
  }
  const qualityLabel=document.getElementById('potentialSpotQualityLabel');
  const quality=document.getElementById('potentialSpotQuality');
  if (qualityLabel) qualityLabel.textContent=fi?'Näytä':'Show';
  if (quality) {
    const value=quality.value||'80';
    quality.innerHTML=(fi
      ? [['80','Vahvat 80+'],['75','Myös salmet 75+'],['0','Kaikki varmennetut']]
      : [['80','Strong 80+'],['75','Include straits 75+'],['0','All verified']])
      .map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
    quality.value=value;
  }
  const legend=document.getElementById('potentialMiniLegend');
  if (legend) legend.innerHTML=fi
    ? '<span><i class="potential-legend-dot" style="background:#2f6f73"></i> 85+ erittäin lupaava</span><span><i class="potential-legend-dot" style="background:#22634e"></i> 70–84 hyvä</span><span><i class="potential-legend-dot" style="background:#4b6269"></i> tutkittava</span><span><i class="potential-legend-dot" style="background:#fff;border:2px solid #2f6f73"></i> valkoinen kehä = keli mukana</span>'
    : '<span><i class="potential-legend-dot" style="background:#2f6f73"></i> 85+ very promising</span><span><i class="potential-legend-dot" style="background:#22634e"></i> 70–84 good</span><span><i class="potential-legend-dot" style="background:#4b6269"></i> investigate</span><span><i class="potential-legend-dot" style="background:#fff;border:2px solid #2f6f73"></i> white ring = live conditions</span>';
  const resultsTitle=document.getElementById('potentialResultsTitle');
  const resultsClose=document.getElementById('potentialResultsClose');
  if (resultsTitle) resultsTitle.textContent=fi?'Parhaat paikat':'Top spots';
  if (resultsClose) resultsClose.setAttribute('aria-label',fi?'Sulje lista':'Close list');
  const resultsPanel=document.getElementById('potentialResultsPanel');
  togglePotentialResultsPanel(resultsPanel ? !resultsPanel.hidden : false);
  if (spotsState.potentialSpotsWanted) schedulePotentialSpotUpdate();
  else potentialSpotStatus('Valmis aineisto avautuu ilman verkkohakua.','Bundled data opens without a live search.');
}

export { renderPotentialSpotMarkers, updatePotentialSpots, schedulePotentialSpotUpdate, togglePotentialSpots, updatePotentialSpotLanguage };
