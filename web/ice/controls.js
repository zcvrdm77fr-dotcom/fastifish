import { renderGear } from './gear.js';
import { renderHoles, renderGuide, renderCatches } from './journal.js';
import { mountMap, expandMap, renderDepthStatus, renderMapStatus } from './map.js';
import { stopNavigation } from './navigation.js';
import { species, byId, panels, speciesKeys, ice, localized, t } from './session.js';
import { renderWeather } from './weather.js';

function updateLanguage() {
  document.documentElement.lang = ice.language;
  document.title = ice.language === 'fi'
    ? 'Pilkkitila – sää, reikäkartta ja saalispäiväkirja | FastFishing'
    : 'Ice Fishing – weather, hole map and catch journal | FastFishing';
  document.querySelectorAll('[data-ice]').forEach(node => { node.textContent = t(node.dataset.ice); });
  document.querySelectorAll('[data-ice-label]').forEach(node => node.setAttribute('aria-label', t(node.dataset.iceLabel)));
  const switcher = byId('ice-language');
  switcher.textContent = ice.language === 'fi' ? 'EN' : 'FI';
  switcher.lang = ice.language === 'fi' ? 'en' : 'fi';
  switcher.setAttribute('aria-label', ice.language === 'fi' ? 'Switch to English' : 'Vaihda suomeksi');
  byId('ice-lake-source').href = ice.language === 'fi' ? 'https://www.vesi.fi/jaatilanne/' : 'https://www.vesi.fi/en/ice-situation/';
  byId('ice-sea-source').href = ice.language === 'fi' ? 'https://www.ilmatieteenlaitos.fi/jaatilanne' : 'https://en.ilmatieteenlaitos.fi/ice-conditions';
  byId('ice-target').replaceChildren(...speciesKeys.map(key => new Option(localized(species[key].name), key)));
  renderWeather();
  renderMapStatus();
  renderDepthStatus();
  renderGear();
  renderHoles();
  renderGuide();
  renderCatches();
}

function showPanel(moveFocus = false) {
  const fragment = location.hash.slice(1);
  const selected = panels.includes(fragment) ? fragment : panels[0];
  if (selected !== 'kartta') {
    stopNavigation();
    if (document.body.classList.contains('ice-map-expanded')) expandMap(false);
    ice.shoreRequest?.abort();
  }
  document.body.dataset.iceView = selected;
  for (const id of panels) {
    byId(id).hidden = id !== selected;
    const link = document.querySelector(`[data-ice-section="${id}"]`);
    if (id === selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (selected === 'kartta') {
    mountMap();
    ice.map?.invalidateSize({ pan: false });
  }
  if (moveFocus) {
    byId(selected).querySelector('h2').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function updateConnection() {
  byId('ice-offline').hidden = navigator.onLine;
  renderMapStatus();
}

export { updateLanguage, showPanel, updateConnection };
