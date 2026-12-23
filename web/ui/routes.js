import { actions } from '../actions.js';
import { sharing } from '../forecast/share.js';
import { nearbyMap } from '../places/markers.js';
import { renderNearbySpots, initGeoLocation } from '../places/nearby.js';
import { spSel } from '../places/select.js';
import { selection } from '../state.js';

const routes = { alku: '', kelimittari: 'keli', feedi: 'saaliit' };

let viewRequest = 0;
async function openFeature(id, compose) {
  const page = document.getElementById(id);
  const request = ++viewRequest;
  page.setAttribute('aria-busy', 'true');
  page.querySelector('.feature-error')?.remove();
  try {
    // Start the library and module graph together, only when opening the map.
    const feature = id === 'merikartta'
      ? (await Promise.all([import('../map/view.js'), window.ensureLeaflet()]))[0]
      : await import('../feed/view.js');
    if (!page.classList.contains('active') || request !== viewRequest) return;
    if (id === 'merikartta') await feature.openMap();
    else await feature.initFeedPage(compose);
  } catch (error) {
    if (request !== viewRequest) return;
    const message = document.createElement('p');
    message.className = 'feature-error';
    message.role = 'alert';
    message.textContent = selection.currentLang === 'fi'
      ? 'Näkymää ei voitu ladata. Tarkista yhteys ja avaa sivu uudelleen.'
      : 'Could not load this view. Check your connection and reopen the page.';
    page.prepend(message);
    console.error(error);
  } finally {
    page.removeAttribute('aria-busy');
  }
}

function showPage(id, fromHistory = false, compose = false) {
  if (!document.getElementById(id)?.classList.contains('page')) return;
  if (!fromHistory && location.pathname !== '/saaliit') {
    const hash = routes[id] ?? (id === 'uistinDetail' ? 'uistimet/' + spSel.value : id);
    if (location.hash.slice(1) !== hash || (!hash && location.search)) {
      history.pushState({tab: id}, '', location.pathname + (hash ? '#' + hash : ''));
    }
  }
  const tabId = id === "uistinDetail" ? "uistimet" : id;
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===id));
  document.querySelectorAll('.tab-btn,.mobile-nav-item').forEach(button => {
    const active = button.dataset.page === tabId;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  const hero = document.querySelector(".hero");
  hero.classList.toggle("hero-solo", id!=="kelimittari");
  hero.classList.toggle("hero-feed-hidden", id==="feedi");

  const section = document.getElementById("nearbySection");
  if (section) {
    const shouldShowNearby = id === 'kelimittari'
      && section.dataset.expanded === 'true'
      && ("geolocation" in navigator);
    section.hidden = !shouldShowNearby;
    syncNearbyToggle();
    if (shouldShowNearby) {
      if (!renderNearbySpots.lastSpots) initGeoLocation(false);
      if (nearbyMap) setTimeout(()=>nearbyMap.invalidateSize(), 50);
    }
  }

  if (id === 'merikartta' || id === 'feedi') openFeature(id, compose);
  if (id === 'kelimittari' && !sharing.shareLoading && !selection.lastWeatherData) actions.refresh();

  document.dispatchEvent(new Event('ff-view'));
  window.scrollTo({ top: 0, behavior: 'instant' });
}
document.querySelectorAll("[data-page]").forEach(btn=>btn.addEventListener("click",()=>showPage(btn.dataset.page)));
document.querySelectorAll('[data-go]').forEach(link => link.addEventListener('click', event => {
  if (link.matches('a') && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button)) return;
  event.preventDefault();
  showPage(link.dataset.go);
}));
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  const main = document.getElementById('main');
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: 'start' });
});

const nearbyToggleBtn = document.getElementById("toggleNearbyBtn");
function syncNearbyToggle() {
  const fi = selection.currentLang === 'fi';
  const open = !document.getElementById('nearbySection').hidden;
  nearbyToggleBtn.hidden = !navigator.geolocation;
  nearbyToggleBtn.setAttribute('aria-expanded', String(open));
  nearbyToggleBtn.textContent = open
    ? (fi ? 'Piilota lähimmät kalapaikat' : 'Hide nearby fishing spots')
    : (fi ? 'Näytä lähimmät kalapaikat' : 'Show nearby fishing spots');
}
document.addEventListener('ff-language', syncNearbyToggle);
if (nearbyToggleBtn) {
  nearbyToggleBtn.addEventListener("click", () => {
    const section = document.getElementById("nearbySection");
    if (!section || !("geolocation" in navigator)) return;
    const willOpen = section.hidden;
    section.dataset.expanded = String(willOpen);
    section.hidden = !willOpen;
    syncNearbyToggle();
    if (willOpen) {
      if (!renderNearbySpots.lastSpots) initGeoLocation(false);
      if (nearbyMap) setTimeout(() => nearbyMap.invalidateSize(), 50);
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

export { routes, showPage };
