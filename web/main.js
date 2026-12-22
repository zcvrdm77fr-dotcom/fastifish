import { actions } from './actions.js';
import { selectForecastDay } from './forecast/days.js';
import { refresh } from './forecast/meter.js';
import { setGauge } from './forecast/score.js';
import { hasSharedTrip } from './forecast/share.js';
import { useNearbySpot } from './places/nearby.js';
import './places/search.js';
import { escapeHtml } from './shared/html.js';
import { storage } from './shared/storage.js';
import { selection } from './state.js';
import { applyDeviceView } from './ui/devices.js';
import { setLanguage } from './ui/language.js';
import { routes, showPage } from './ui/routes.js';

Object.assign(window, { showPage, escapeHtml });
storage.removeItem('ff_session_token');
document.getElementById('newCatch').addEventListener('click', () => showPage('feedi', false, true));
Object.assign(actions, { setLanguage, useNearbySpot, showPage, selectForecastDay, refresh });

setGauge(null, 'Ladataan');
setLanguage(selection.currentLang, false);

// Apply device views. Aiemmin tämä avasi koko sisällön peittävän valintaikkunan jokaisella
// ensikäynnillä (myös hakukoneiden/AdSensen tarkistusroboteilla) - sisältö ei ollut lainkaan
// näkyvissä ennen klikkausta. Nyt näkymä päätellään automaattisesti näytön leveyden perusteella,
// ja käyttäjä voi vaihtaa sen manuaalisesti alapalkin "Vaihda näkymä" -painikkeesta.
if (!storage.getItem('device_view')) {
  storage.setItem('device_view', window.innerWidth < 820 ? 'phone' : 'desktop');
}
applyDeviceView();
delete document.documentElement.dataset.compact;

function openRoute() {
  const hash = location.hash.slice(1);
  const known = Object.keys(routes).find(key => routes[key] === hash);
  const deepLink = document.getElementById(hash)?.closest('.page');
  const id = hasSharedTrip && !hash ? 'kelimittari' : known || deepLink?.id || 'alku';
  if (location.pathname === '/saaliit' || hash === 'uusi-saalis') {
    if (hash === 'uusi-saalis') history.replaceState(null, '', '#saaliit');
    showPage('feedi', true, hash === 'uusi-saalis');
  } else {
    showPage(id, true);
    if (deepLink && deepLink.id !== hash) document.getElementById(hash).scrollIntoView();
  }
}
openRoute();
delete document.documentElement.dataset.entry;
window.addEventListener('hashchange', openRoute);
