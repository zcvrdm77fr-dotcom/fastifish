import { actions } from '../actions.js';
import { LOCATIONS } from '../data/locations.js';
import { SPECIES_TRANS } from '../data/species.js';
import { selection } from '../state.js';
import { chooseSpecies } from './species.js';
import { choosePlace } from './search.js';
import { locSel, spSel } from './select.js';

const storageKey = 'ff_forecast_favorites_v1';
const toggle = document.getElementById('savePair');
const feedback = document.getElementById('saveFeedback');
const groups = document.querySelectorAll('.saved-pairs');
const fi = () => selection.currentLang === 'fi';
const id = pair => pair.place + '/' + pair.fish;

// Public names stay stable if the catalogue order changes. Never persist search
// strings, coordinates or dynamic locations, even in the cookie fallback.
function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!Array.isArray(saved)) return [];
    const unique = new Map();
    for (const pair of saved) {
      if (!LOCATIONS.some(place => place.name === pair?.place)) continue;
      if (!SPECIES_TRANS.fi.some(fish => fish.id === pair.fish)) continue;
      unique.set(id(pair), { place: pair.place, fish: pair.fish });
    }
    return [...unique.values()];
  } catch {
    return [];
  }
}

let favorites = readFavorites();

function currentPair() {
  const place = LOCATIONS[locSel.value];
  return place && spSel.value ? { place: place.name, fish: spSel.value } : null;
}

function openFavorite(pair) {
  const index = LOCATIONS.findIndex(entry => entry.name === pair.place);
  if (index < 0 || !chooseSpecies(pair.fish)) return;
  document.getElementById('nearbySection').dataset.expanded = 'false';
  choosePlace(index);
  actions.showPage('kelimittari');
  document.getElementById('locationSelect').focus({ preventScroll: true });
}

function syncFavorite() {
  const pair = currentPair();
  const saved = pair && favorites.some(entry => id(entry) === id(pair));
  toggle.hidden = !pair;
  toggle.setAttribute('aria-pressed', String(Boolean(saved)));
  toggle.querySelector('span').textContent = saved
    ? (fi() ? 'Poista suosikeista' : 'Remove favorite')
    : (fi() ? 'Lisää suosikiksi' : 'Add favorite');
  toggle.title = pair ? pair.place + ' · ' + spSel.selectedOptions[0].text : '';
  feedback.textContent = '';
  for (const button of document.querySelectorAll('.saved-pairs button')) {
    button.classList.toggle('is-current', !!pair && button.dataset.pair === id(pair));
  }
}

function renderFavorites() {
  for (const group of groups) {
    group.replaceChildren();
    const label = document.createElement('strong');
    label.textContent = fi() ? 'Suosikit' : 'Favorites';
    group.append(label);
    for (const pair of favorites) {
      const fish = SPECIES_TRANS[selection.currentLang].find(item => item.id === pair.fish);
      if (!fish) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.pair = id(pair);
      const species = document.createElement('span');
      species.textContent = fish.name;
      button.append(pair.place, species);
      button.addEventListener('click', () => openFavorite(pair));
      group.append(button);
    }
    group.hidden = !group.querySelector('button');
  }
  syncFavorite();
}

toggle.addEventListener('click', () => {
  const pair = currentPair();
  if (!pair) return;
  const kept = favorites.filter(item => id(item) !== id(pair));
  const adding = kept.length === favorites.length;
  favorites = adding ? [pair, ...kept] : kept;
  renderFavorites();
  try {
    if (favorites.length) localStorage.setItem(storageKey, JSON.stringify(favorites));
    else localStorage.removeItem(storageKey);
    if (adding) feedback.textContent = fi() ? 'Tallennettu tähän selaimeen.' : 'Saved in this browser.';
  } catch {
    feedback.textContent = fi() ? 'Muutos säilyy vain tällä sivulla.' : 'This change only lasts on this page.';
  }
});

window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) {
    favorites = readFavorites();
    renderFavorites();
  }
});
document.addEventListener('ff-language', renderFavorites);
document.addEventListener('ff-species', renderFavorites);
document.addEventListener('ff-selection', syncFavorite);
