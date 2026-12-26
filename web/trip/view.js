import { LOCATIONS } from '../data/locations.js';
import { SPECIES_TRANS, SPECIES_COUNTRY_MAP } from '../data/species.js';
import { fetchWeather } from '../forecast/score.js';
import { storage } from '../shared/storage.js';
import { advice, methods, waterFor, waters } from './advice.js';
import { readTrip, rememberTrip } from './selection.js';
import { bestToday, summary } from './today.js';

const $ = (id) => document.getElementById(id);
const planner = $('trip').dataset.view === 'plan';
const saved = readTrip();
let lang = storage.getItem('user_language') === 'en' ? 'en' : 'fi';
let place = saved.place || LOCATIONS.find((loc) => loc.name.includes('Naantali')) || LOCATIONS[0];
let fish = saved.fish || 'hauki';
let area = Object.hasOwn(waters, saved.area) ? saved.area : waterFor(place);
let method = Object.hasOwn(methods, saved.method) ? saved.method : null;
let picking = !planner,
  data,
  loading = false,
  request = 0,
  gps = 0,
  updated = 0;
const t = (fi, en) => (lang === 'en' ? en : fi);
const keep = () => rememberTrip(place, fish, { area, method });
const plan = '/kalareissun-suunnittelu.html',
  chooser = '/vieheen-valinta.html';
const icon =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="2.6"/></svg>';

function build() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-trip-en]').forEach((node) => {
    node.dataset.tripFi ||= node.textContent;
    node.textContent = t(node.dataset.tripFi, node.dataset.tripEn);
  });
  const button = $('tripLang');
  button.textContent = t('EN', 'FI');
  button.lang = t('en', 'fi');
  button.setAttribute('aria-label', t('English', 'Suomeksi'));
  $('themeToggle').setAttribute('aria-label', t('Vaihda teemaa', 'Switch theme'));
  $('tripHeading').setAttribute('tabindex', '-1');
  $('tripBody').innerHTML = `
    <div class="trip-picks">
      <button id="tripPlace" type="button" aria-haspopup="dialog">${icon}<span></span><i aria-hidden="true">⌄</i></button>
      <label>${t('Kohdekala', 'Target fish')}<select id="tripFish"></select></label>
      <label>${t('Vesistö', 'Water type')}<select id="tripArea"></select></label>
    </div>
    <div id="tripWeather" role="status"></div>
    <div id="tripResult" aria-live="polite"></div>
    <div id="tripGrid" role="group" aria-labelledby="tripHeading"></div>
    <nav id="tripActions" aria-label="${t('Jatka', 'Next')}"></nav>
    <dialog id="waterSearch" aria-labelledby="waterTitle">
      <div><h2 id="waterTitle">${t('Valitse paikka', 'Choose a location')}</h2>
      <button id="waterClose" aria-label="${t('Sulje', 'Close')}">×</button></div>
      <label for="waterQuery">${t('Paikkakunta tai vesistö', 'Town or body of water')}</label>
      <input type="search" autofocus id="waterQuery">
      <button id="waterGps">${icon} ${t('Oma sijainti', 'Use my location')}</button>
      <small id="gpsStatus" role="status"></small><div id="waterResults"></div>
    </dialog>`;
  $('tripPlace').querySelector('span').textContent = place.name;
  for (const entry of SPECIES_TRANS[lang]) {
    if (SPECIES_COUNTRY_MAP[entry.id]?.includes('FI') || fish === entry.id)
      $('tripFish').add(new Option(entry.name, entry.id));
  }
  $('tripFish').value = fish;
  for (const [id, names] of Object.entries(waters)) $('tripArea').add(new Option(t(...names), id));
  $('tripArea').value = area;
  $('tripArea').onchange = (e) => {
    area = e.target.value;
    keep();
    refresh();
  };
  $('tripFish').onchange = (e) => {
    fish = e.target.value;
    keep();
    refresh();
  };
  $('tripPlace').onclick = () => {
    $('waterQuery').value = '';
    $('gpsStatus').textContent = '';
    matches();
    $('waterSearch').showModal();
  };
  $('waterQuery').oninput = matches;
  $('waterClose').onclick = () => $('waterSearch').close();
  $('waterSearch').onclose = () => {
    gps++;
    $('waterGps').disabled = false;
  };
  $('waterGps').onclick = locate;
  $('tripGrid').innerHTML =
    Object.entries(methods)
      .map(
        ([id, names]) =>
          `<button type="button" data-method="${id}" aria-pressed="${method === id}">${t(...names)}</button>`
      )
      .join('') + `<a class="btn secondary" href="/pilkki.html">${t('Pilkki ↗', 'Ice fishing ↗')}</a>`;
  $('tripGrid').onclick = (e) => {
    const pick = e.target.closest('button[data-method]');
    if (!pick) return;
    method = pick.dataset.method;
    picking = false;
    keep();
    refresh();
    $('tripHeading').focus({ preventScroll: true });
    $('trip').scrollIntoView({ block: 'start' });
  };
  refresh();
}
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
function matches() {
  const q = fold($('waterQuery').value.trim());
  const matches = LOCATIONS.filter((loc) => fold(loc.name).includes(q));
  const results = $('waterResults');
  results.replaceChildren();
  if (!matches.length)
    results.textContent = t('Paikkaa ei löydy. Kokeile kunnan nimeä.', 'No results. Try a town name.');
  for (const loc of matches) {
    const btn = document.createElement('button');
    btn.textContent = loc.name;
    btn.onclick = () => choose(loc);
    results.append(btn);
  }
  results.scrollTop = 0;
}
function choose(next) {
  $('waterSearch').close();
  gps++;
  place = next;
  area = waterFor(next);
  $('tripPlace').querySelector('span').textContent = place.name;
  $('tripArea').value = area;
  keep();
  load();
}
function locate() {
  const id = ++gps;
  $('waterGps').disabled = true;
  $('gpsStatus').textContent = t('Haetaan sijaintia…', 'Locating…');
  const fail = () => {
    if (id !== gps) return;
    $('waterGps').disabled = false;
    $('gpsStatus').textContent = t(
      'Sijaintia ei saatu. Valitse paikka listalta.',
      'Location unavailable. Choose from the list.'
    );
  };
  if (!navigator.geolocation) return fail();
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (id !== gps || !$('waterSearch').open) return;
      choose({ name: 'GPS', lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2) });
    },
    fail,
    { timeout: 8500, maximumAge: 60000 }
  );
}
let lastHour;
function refresh() {
  lastHour = Math.floor(Date.now() / 3600000);
  const best = bestToday(data, place, fish);
  $('tripHeading').textContent = picking
    ? t('Miten kalastat?', 'How do you fish?')
    : planner
      ? t('Reissusuunnitelma', 'Trip plan')
      : t('Päivän viehe', 'Today’s lure');
  const weather = $('tripWeather');
  if (best) {
    const info = summary(best, lang);
    weather.innerHTML = `<div><small>${t('Syönti tänään', 'Bite today')}</small>
      <strong>${best.score}<span>/100</span></strong></div>
      <div><b>${best.now ? t('Nyt', 'Now') : t('Paras aika', 'Best time')} · ${best.hours}</b>
      <span>${info.band}</span><small>${info.weather} · ${best.source}</small></div>`;
  } else if (loading) {
    weather.textContent = t('Haetaan päivän syöntiarviota…', 'Getting today’s bite forecast…');
  } else {
    weather.innerHTML = `<span>${t('Päivän säätietoa ei saatu.', 'Today’s weather unavailable.')}</span>
      <button id="retryWeather">${t('Yritä uudelleen', 'Try again')}</button>`;
    $('retryWeather').onclick = () => load(true);
  }
  const grid = $('tripGrid');
  grid.hidden = !picking;
  for (const button of grid.querySelectorAll('button'))
    button.setAttribute('aria-pressed', String(button.dataset.method === method));
  const result = $('tripResult');
  result.hidden = picking;
  if (!picking) {
    const tip = advice({ fish, method, area, best, place, lang });
    const label = best ? t('Kokeile ensin', 'Start with') : t('Yleisvinkki', 'General tip');
    const small = tip.note ? `<p>${tip.note}</p>` : '';
    const row = (term, value) => `<div><dt>${term}</dt><dd>${value}</dd></div>`;
    result.innerHTML = `
      <div class="tip-head"><small>${label} · ${tip.name}</small>
      <button id="changeMethod">${t('Vaihda tapaa', 'Change style')}</button></div>
      ${small}<h2>${tip.lure}</h2>
      <dl>${row(t('Paikka', 'Where'), tip.start)}${row(t('Tekniikka', 'How'), tip.action)}
      ${row(t('Jos ei syö', 'No bites?'), tip.alt)}</dl>
      ${tip.why ? `<div class="why">${tip.why}</div>` : ''}`;
    $('changeMethod').onclick = () => {
      picking = true;
      refresh();
      grid.querySelector('button[aria-pressed="true"]')?.focus({ preventScroll: true });
      if (!method) grid.querySelector('button').focus({ preventScroll: true });
      grid.scrollIntoView({ block: 'nearest' });
    };
  }
  const next = planner ? t('Valitse viehe', 'Choose a lure') : t('Reissusuunnitelma', 'Trip plan');
  $('tripActions').innerHTML = `
    <a class="btn primary" href="${planner ? chooser : plan}">${next} →</a>
    <a class="btn secondary" href="/#merikartta">${t('Kartta', 'Map')}</a>`;
}
async function load(force = false) {
  const id = ++request;
  data = null;
  loading = true;
  refresh();
  try {
    const response = await fetchWeather(place, force);
    if (id === request) data = response;
  } catch {
    // The fallback is a general hint. Never reuse another place's forecast.
  } finally {
    if (id === request) {
      updated = Date.now();
      loading = false;
      refresh();
    }
  }
}
// The back/forward cache may restore a page from before the latest choice.
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  const last = readTrip();
  if (last.place) {
    place = last.place;
    fish = last.fish;
    area = Object.hasOwn(waters, last.area) ? last.area : waterFor(place);
    method = Object.hasOwn(methods, last.method) ? last.method : null;
    lang = storage.getItem('user_language') === 'en' ? 'en' : 'fi';
    data = null;
    build();
    load();
  }
});
$('tripLang').onclick = () => {
  lang = t('en', 'fi');
  storage.setItem('user_language', lang);
  build();
};
function showAnchor() {
  const section = document.getElementById(location.hash.slice(1));
  if (section && $('longGuide').contains(section)) {
    $('longGuide').open = true;
    section.scrollIntoView();
  }
}
window.addEventListener('hashchange', showAnchor);
build();
load();
showAnchor();
function tick() {
  if (document.hidden || loading) return;
  if (Date.now() - updated >= 1800000) load(true);
  else if (data && lastHour !== Math.floor(Date.now() / 3600000)) refresh();
}
document.addEventListener('visibilitychange', tick);
window.setInterval(tick, 60000);
