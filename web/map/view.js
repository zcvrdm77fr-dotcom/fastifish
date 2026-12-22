import { actions } from '../actions.js';
import { selection } from '../state.js';
import { renderSeaChart, setSeaChartInteractive, exitSeaChartFullscreen } from './chart.js';
import { classifyPotentialSpot } from './classifier.js';
import './controls.js';
import { chart } from './instance.js';
import { drawPotentialSpotMarkers } from './markers.js';
import { fetchVaylapilviCollection } from './service.js';
import { updatePotentialSpotLanguage, renderPotentialSpotMarkers } from './spots.js';
import { spotsState, potentialSpotStatus } from './state.js';

// The optional classic map layers extend the classifier and read the active map.
Object.assign(window, { classifyPotentialSpot, renderPotentialSpotMarkers, potentialSpotStatus,
  setSeaChartInteractive, exitSeaChartFullscreen, fetchVaylapilviCollection });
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
  try {
    await window.ensureMapAnalysisModules();
  } catch {
    potentialSpotStatus(
      'Kartta toimii, mutta osa rakenneaineistoista puuttuu. Avaa kartta uudelleen.',
      'Some structure layers are unavailable. Reopen the map to retry.'
    );
  }
}
