import { actions } from '../actions.js';
import { selection } from '../state.js';
import { renderSeaChart } from './chart.js';
import './controls.js';
import { chart } from './instance.js';
import { drawPotentialSpotMarkers } from './markers.js';
import { updatePotentialSpotLanguage } from './spots.js';
import { spotsState } from './state.js';

// Keep the read-only map handles used by existing integrations.
Object.defineProperties(window, {
  seaChartMap: { get: () => chart.seaChartMap },
  potentialSpotLastElements: { get: () => spotsState.potentialSpotLastElements },
  potentialSpotsWanted: { get: () => spotsState.potentialSpotsWanted },
  currentLang: { get: () => selection.currentLang }
});

actions.drawPotentialSpotMarkers = drawPotentialSpotMarkers;
document.addEventListener('ff-language', updatePotentialSpotLanguage);

export async function openMap() {
  updatePotentialSpotLanguage();
  await window.ensureLeaflet();
  if (!document.querySelector('#merikartta.active')) return;
  renderSeaChart();
  window.ensureMapAnalysisModules('velmu-fish').then(layer => layer.attach()).catch(() => {});
}
