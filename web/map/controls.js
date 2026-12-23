import { actions } from '../actions.js';
import { enterSeaChartFullscreen, exitSeaChartFullscreen, setSeaPanelHidden, toggleSeaChartSeamarks, locateSeaChart } from './chart.js';
import { officialSubLayers, updateOfficialLayers, toggleOfficialLayers } from './fairways.js';
import { togglePotentialResultsPanel } from './results.js';
import { armSeaRoutePlacement, clearSeaRoute } from './routes.js';
import { renderPotentialSpotMarkers, updatePotentialSpots, togglePotentialSpots } from './spots.js';
import { chart } from './instance.js';
import { spotsState } from './state.js';
import { storage } from '../shared/storage.js';

(function(){
  const toggle=document.getElementById("seamarkToggle");
  if (toggle) toggle.addEventListener("change",()=>toggleSeaChartSeamarks(toggle.checked));
  const officialToggle=document.getElementById("officialLayerToggle");
  if (officialToggle) officialToggle.addEventListener("change",()=>toggleOfficialLayers(officialToggle.checked));
  [["layerFairwayLines","lines"],["layerFairwayAreaOutline","areaOutline"],["layerSpeedZones","speedZones"],["layerEquipment","equipment"]].forEach(([id,key])=>{
    const el=document.getElementById(id);
    if (el) el.addEventListener("change",()=>{ officialSubLayers[key]=el.checked; updateOfficialLayers(); });
  });
  [["hudShowSpeed","speed"],["hudShowWind","wind"],["hudShowTemp","temp"],["hudShowWave","wave"]].forEach(([id,key])=>{
    const el=document.getElementById(id);
    const chip=document.querySelector(`.condition-chip[data-hud="${key}"]`);
    if (el && chip) el.addEventListener("change",()=>{ chip.classList.toggle("sea-panel-hidden", !el.checked); });
  });
  const potentialToggle=document.getElementById("potentialSpotsToggle");
  if (potentialToggle) potentialToggle.addEventListener("change",()=>togglePotentialSpots(potentialToggle.checked));
  const potentialSpecies=document.getElementById("potentialSpotSpecies");
  if (potentialSpecies) potentialSpecies.addEventListener("change",()=>{
    if (spotsState.potentialSpotsWanted) renderPotentialSpotMarkers();
  });
  document.getElementById('potentialSpotRetry')?.addEventListener('click', () => updatePotentialSpots());
  document.getElementById('potentialSpotNearest')?.addEventListener('click', () => {
    const point = spotsState.nearest;
    if (point) chart.seaChartMap.setView([point.lat, point.lon], 14);
  });
  const potentialQuality=document.getElementById("potentialSpotQuality");
  if (potentialQuality) potentialQuality.addEventListener("change",()=>{
    if (spotsState.potentialSpotsWanted) actions.drawPotentialSpotMarkers(spotsState.potentialSpotLastSpots);
  });
  const potentialResultsToggle=document.getElementById("potentialResultsToggle");
  if (potentialResultsToggle) potentialResultsToggle.addEventListener("click",()=>{
    const panel=document.getElementById("potentialResultsPanel");
    togglePotentialResultsPanel(panel ? panel.hidden : true);
  });
  const potentialResultsClose=document.getElementById("potentialResultsClose");
  if (potentialResultsClose) potentialResultsClose.addEventListener("click",()=>togglePotentialResultsPanel(false));
  const locateBtn=document.getElementById("seaChartLocateBtn");
  if (locateBtn) locateBtn.addEventListener("click",locateSeaChart);
  const clearRouteBtn=document.getElementById("seaRouteClearBtn");
  if (clearRouteBtn) clearRouteBtn.addEventListener("click",clearSeaRoute);
  const setStartBtn=document.getElementById("seaSetStartBtn");
  if (setStartBtn) setStartBtn.addEventListener("click",()=>armSeaRoutePlacement('start'));
  const setEndBtn=document.getElementById("seaSetEndBtn");
  if (setEndBtn) setEndBtn.addEventListener("click",()=>armSeaRoutePlacement('end'));

  const disclaimerToggle=document.getElementById("seaDisclaimerToggle");
  if (disclaimerToggle) disclaimerToggle.addEventListener("click",()=>{
    const wrap=document.getElementById("seaChartDisclaimer");
    const detail=document.getElementById("seaDisclaimerDetail");
    const expanded = wrap.classList.toggle("expanded");
    detail.hidden = !expanded;
    const toolbar=document.getElementById("seaChartToolbar");
    if (toolbar) toolbar.style.top = (wrap.offsetHeight + 4) + "px";
  });

  // Varoituksen voi kutistaa pieneksi merkiksi ("älä näytä enää") mutta ei poistaa kokonaan -
  // aineiston julkaisija (Väylävirasto/Traficom) toteaa itse ettei data sovellu
  // navigointikäyttöön, joten jonkin pysyvän merkinnän pitää aina olla näkyvissä.
  const dismissBtn=document.getElementById("seaDisclaimerDismissBtn");
  const badge=document.getElementById("seaDisclaimerBadge");
  const disclaimerWrap=document.getElementById("seaChartDisclaimer");
  function setDisclaimerDismissed(dismissed){
    storage.setItem('sea_chart_disclaimer_dismissed', dismissed ? '1' : '0');
    if (disclaimerWrap) disclaimerWrap.hidden = dismissed;
    if (badge) badge.hidden = !dismissed;
    const toolbar=document.getElementById("seaChartToolbar");
    if (toolbar) toolbar.style.top = dismissed ? "12px" : (disclaimerWrap.offsetHeight + 4) + "px";
  }
  if (dismissBtn) dismissBtn.addEventListener("click", () => setDisclaimerDismissed(true));
  if (badge) badge.addEventListener("click", () => setDisclaimerDismissed(false));
  if (storage.getItem('sea_chart_disclaimer_dismissed') === '1') setDisclaimerDismissed(true);

  const activateBtn=document.getElementById("seaChartActivateBtn");
  if (activateBtn) activateBtn.addEventListener("click", enterSeaChartFullscreen);
  const closeBtn=document.getElementById("seaChartCloseBtn");
  if (closeBtn) closeBtn.addEventListener("click", exitSeaChartFullscreen);
  const toolbarCloseBtn=document.getElementById("seaToolbarCloseBtn");
  if (toolbarCloseBtn) toolbarCloseBtn.addEventListener("click", () => setSeaPanelHidden("seaChartToolbar", "seaToolbarReopenBtn", true));
  const toolbarReopenBtn=document.getElementById("seaToolbarReopenBtn");
  if (toolbarReopenBtn) toolbarReopenBtn.addEventListener("click", () => setSeaPanelHidden("seaChartToolbar", "seaToolbarReopenBtn", false));
  const hudCloseBtn=document.getElementById("seaHudCloseBtn");
  if (hudCloseBtn) hudCloseBtn.addEventListener("click", () => setSeaPanelHidden("seaChartBottomLeft", "seaHudReopenBtn", true));
  const hudReopenBtn=document.getElementById("seaHudReopenBtn");
  if (hudReopenBtn) hudReopenBtn.addEventListener("click", () => setSeaPanelHidden("seaChartBottomLeft", "seaHudReopenBtn", false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const wrap=document.getElementById("seaChartWrap");
      if (wrap && wrap.classList.contains("sea-chart-maximized")) exitSeaChartFullscreen();
    }
  });
})();
