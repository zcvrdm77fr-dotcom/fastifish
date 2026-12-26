import { LOCATIONS } from '../data/locations.js';
import { selection } from '../state.js';
import { readTrip, rememberTrip } from '../trip/selection.js';

const locSel = document.getElementById("locationSelect");
const spSel = document.getElementById("speciesSelect");
const searchInput = document.getElementById("locationSearch");
const locCountEl = document.getElementById("locationCount");

// Sijainnit, jotka eivät ole valmislistalla (esim. suoraan GPS-koordinaateista)
const DYNAMIC_LOCATIONS = {};
function resolveLocation(key){
  if (Object.prototype.hasOwnProperty.call(DYNAMIC_LOCATIONS, key)) return DYNAMIC_LOCATIONS[key];
  return LOCATIONS[key];
}
function addDynamicLocation(loc){
  const key = `geo:${loc.lat.toFixed(4)},${loc.lon.toFixed(4)}`;
  DYNAMIC_LOCATIONS[key] = loc;
  if (!locSel.querySelector(`option[value="${key}"]`)) {
    locSel.add(new Option(loc.name, key), 0);
  }
  return key;
}

// Initialize Selects
function initSelects() {
  locSel.innerHTML = "";
  LOCATIONS.forEach((l,i) => locSel.add(new Option(l.name, i)));
  spSel.innerHTML = "";
  selection.SPECIES.forEach(s => spSel.add(new Option(s.name, s.id)));

  // Etsitään Naantali oletukseksi, jos löytyy
  const defaultIdx = LOCATIONS.findIndex(l => l.name.includes("Naantali"));
  const saved = readTrip();
  if (saved.place) {
    const index = LOCATIONS.indexOf(saved.place);
    locSel.value = index < 0 ? addDynamicLocation(saved.place) : index;
    spSel.value = saved.fish;
  } else if (defaultIdx !== -1) locSel.value = defaultIdx;
}
initSelects();
document.addEventListener('ff-selection', () => rememberTrip(resolveLocation(locSel.value), spSel.value));

export { locSel, spSel, searchInput, locCountEl, DYNAMIC_LOCATIONS, resolveLocation, addDynamicLocation };
