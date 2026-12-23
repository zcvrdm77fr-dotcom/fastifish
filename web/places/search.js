import { actions } from '../actions.js';
import { LOCATIONS } from '../data/locations.js';
import { selection } from '../state.js';
import { locSel, searchInput, locCountEl, addDynamicLocation, DYNAMIC_LOCATIONS } from './select.js';

const field = searchInput.closest('.place-search');
const popup = field.querySelector('.place-popover');
const list = document.getElementById('placeMatches');
const world = document.getElementById('searchWorld');
const fi = () => selection.currentLang === 'fi';
const fold = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const catalogue = LOCATIONS.map((place, index) => ({
  key: String(index), name: place.name, text: fold(place.name)
}));

let results = [];
let active = -1;
let request;

// Typing narrows the list, but only choosing a result can change the forecast.
function optionsFor(matches, key) {
  const options = matches.map(item => new Option(item.name, item.key));
  if (!matches.some(item => item.key === key) && LOCATIONS[key]) {
    options.unshift(new Option(LOCATIONS[key].name, key));
  }
  for (const [id, place] of Object.entries(DYNAMIC_LOCATIONS)) {
    if (id === key || place.distance === 0) options.unshift(new Option(place.name, id));
  }
  locSel.replaceChildren(...options);
  locSel.value = key;
}

function stopLookup() {
  request?.abort();
  request = undefined;
  world.disabled = false;
}

function resetSearch(key = locSel.value) {
  stopLookup();
  if (searchInput.value || !popup.hidden || key !== locSel.value) optionsFor(catalogue, key);
  searchInput.value = '';
  popup.hidden = true;
  searchInput.setAttribute('aria-expanded', 'false');
  searchInput.removeAttribute('aria-activedescendant');
  locCountEl.textContent = '';
  list.replaceChildren();
  results = [];
  active = -1;
}

export function choosePlace(key) {
  resetSearch(String(key));
  actions.refresh();
}

function highlight(index) {
  list.children[active]?.setAttribute('aria-selected', 'false');
  active = index;
  const item = list.children[index];
  if (!item) {
    searchInput.removeAttribute('aria-activedescendant');
    return;
  }
  item.setAttribute('aria-selected', 'true');
  searchInput.setAttribute('aria-activedescendant', item.id);
  if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
  else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }
}

function showResults(items, message) {
  results = items;
  active = -1;
  locCountEl.textContent = message;
  list.replaceChildren(...items.map((entry, i) => {
    const option = document.createElement('div');
    option.id = 'place-match-' + i;
    option.role = 'option';
    option.setAttribute('aria-selected', 'false');
    option.textContent = entry.name;
    return option;
  }));
  list.scrollTop = 0;
  highlight(items.length ? 0 : -1);
}

function search() {
  stopLookup();
  const term = fold(searchInput.value.trim());
  if (!term) {
    resetSearch();
    return;
  }
  const words = term.split(/\s+/);
  const hits = catalogue.filter(entry => words.every(word => entry.text.includes(word)));
  hits.sort((a, b) => Number(b.text.startsWith(term)) - Number(a.text.startsWith(term)));
  optionsFor(hits, locSel.value);
  const opening = popup.hidden;
  popup.hidden = false;
  if (opening && window.matchMedia('(max-width: 639px)').matches) {
    field.scrollIntoView({ block: 'start' });
  }
  searchInput.setAttribute('aria-expanded', 'true');
  world.hidden = term.length < 3;
  world.textContent = fi() ? 'Hae myös maailmalta' : 'Search worldwide';
  const count = fi() ? 'Paikkoja' : 'Places';
  const empty = fi() ? 'Ei osumia luettelossa' : 'No matches in the list';
  showResults(hits, hits.length ? count + ' · ' + hits.length : empty);
}

// Only send a complete query to the external provider on explicit request.
async function searchWorldwide() {
  const query = searchInput.value.trim();
  if (request || query.length < 3) return;
  searchInput.focus({ preventScroll: true });
  const controller = new AbortController();
  request = controller;
  const timer = setTimeout(() => controller.abort(), 7000);
  world.disabled = true;
  locCountEl.textContent = fi() ? 'Haetaan maailmalta…' : 'Searching worldwide…';
  try {
    const params = new URLSearchParams({
      format: 'jsonv2', q: query, limit: 8, 'accept-language': selection.currentLang
    });
    const res = await fetch('https://nominatim.openstreetmap.org/search?' + params, {
      signal: controller.signal, headers: { Accept: 'application/json' }
    });
    if (!res.ok) throw new Error('world search failed');
    const data = await res.json();
    if (request !== controller) return;
    const matches = [];
    for (const place of data) {
      const lat = parseFloat(place.lat);
      const lon = parseFloat(place.lon);
      const name = place.display_name?.split(',').slice(0, 3).join(',').trim();
      if (name && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) matches.push({ name, lat, lon });
    }
    const empty = fi() ? 'Ei osumia maailmalta' : 'No worldwide results';
    const label = fi() ? 'Maailmalta' : 'Worldwide';
    showResults([...matches, ...results], matches.length ? label + ' · ' + matches.length : empty);
    world.hidden = true;
  } catch {
    if (request !== controller) return;
    locCountEl.textContent = fi() ? 'Haku epäonnistui. Yritä uudelleen.' : 'Search failed. Try again.';
  } finally {
    clearTimeout(timer);
    if (request === controller) stopLookup();
  }
}

function pick(index) {
  const place = results[index];
  if (!place) return;
  choosePlace(place.key ?? addDynamicLocation(place));
  searchInput.blur();
}

searchInput.addEventListener('input', search);
searchInput.addEventListener('keydown', event => {
  if (popup.hidden || event.isComposing) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    resetSearch();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    if (active >= 0) pick(active);
  } else if (results.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    highlight((active + step + results.length) % results.length);
  }
});
list.addEventListener('mousedown', event => event.preventDefault());
list.addEventListener('click', event => {
  const item = event.target.closest('[role="option"]');
  if (item) pick(Array.from(list.children).indexOf(item));
});
world.addEventListener('click', searchWorldwide);
document.addEventListener('pointerdown', event => {
  if (!popup.hidden && !field.contains(event.target)) resetSearch();
});
document.addEventListener('focusin', event => {
  if (!popup.hidden && !field.contains(event.target)) resetSearch();
});
document.addEventListener('ff-language', () => resetSearch());
document.addEventListener('ff-view', () => resetSearch());
locSel.addEventListener('change', () => resetSearch());
