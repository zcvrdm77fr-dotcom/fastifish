import { degToCompass, nearestHourIndex } from '../forecast/score.js';
import { layers, updateOfficialLayers, cancelOfficialLayers } from './fairways.js';
import { chart } from './instance.js';
import { seaRoutePlacing, onSeaChartMapClick } from './routes.js';
import { cancelView, schedulePotentialSpotUpdate, togglePotentialSpots } from './spots.js';
import { spotsState } from './state.js';

function polishMapInstance() {
  const seaChartMap = chart.seaChartMap;
  const wrap = document.getElementById('seaChartWrap');
  const container = seaChartMap.getContainer?.();
  if (!wrap || !container) return false;

  if (!container.dataset.ffPolished) {
    container.dataset.ffPolished = '1';
    container.tabIndex = 0;
    container.setAttribute('role', 'application');
    container.setAttribute('aria-label', 'FastFishing kalastuskartta. Vedä karttaa hiirellä tai sormella ja zoomaa nipistämällä.');
    if (typeof setSeaChartInteractive === 'function') setSeaChartInteractive(true);
    seaChartMap.keyboard?.enable();
    seaChartMap.scrollWheelZoom?.disable();

    const enableWheel = () => seaChartMap.scrollWheelZoom?.enable();
    const disableWheel = () => {
      if (!wrap.classList.contains('sea-chart-maximized')) seaChartMap.scrollWheelZoom?.disable();
    };
    container.addEventListener('click', () => {
      container.focus({ preventScroll: true });
      if (matchMedia('(pointer:fine)').matches) enableWheel();
    });
    container.addEventListener('focus', () => {
      if (matchMedia('(pointer:fine)').matches) enableWheel();
    });
    container.addEventListener('blur', disableWheel);
    container.addEventListener('mouseleave', disableWheel);

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(([entry]) => {
        if (entry.contentRect.width && entry.contentRect.height && mapVisible()) {
          seaChartMap.invalidateSize({ pan: false, debounceMoveend: true });
        }
      });
      observer.observe(wrap);
    }
  }
}

function renderSeaChart(){
  const mapEl=document.getElementById("seaChartMap");
  if(!mapEl) return;
  if (typeof L==="undefined"){
    window.ensureLeaflet().then(renderSeaChart).catch(()=>{});
    return;
  }
  if (chart.seaChartMap) {
    chart.seaChartMap.invalidateSize({ pan: false });
    scheduleMapUpdates();
    return;
  }

  chart.seaChartMap=L.map(mapEl,{
    preferCanvas:true, fadeAnimation:false,
    scrollWheelZoom:false, zoomControl:false, dragging:false,
    touchZoom:false, doubleClickZoom:false, boxZoom:false, keyboard:false
  }).setView([64.2,26.0],6);
  // Avaimeton OpenStreetMap-karttapohja. CARTO-rasterilaatat vaativat nykyisin API-avaimen
  // ja näyttävät ilman sitä kartan päällä "API key required" -vesileiman.
  const tiles = { maxZoom:18, updateWhenIdle:true, updateWhenZooming:false, keepBuffer:1 };
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    ...tiles,
    attribution:'&copy; OpenStreetMap-tekijät',
    className:'sea-chart-basemap'
  }).addTo(chart.seaChartMap);

  // OpenSeaMap on vapaaehtoisvoimin ylläpidetty avoin merimerkkidata - ei virallinen
  // navigointikartta eikä taattu SLA, siksi kerros on aina valinnainen eikä sitä ladata
  // pohjakartan estäväksi riippuvuudeksi. EI lisätä kartalle oletuksena: se piirtää samat
  // turvalaitteet toisilla ikoneilla kuin oma "Väylät ja karikot" -taso (turvalaitteet_uusi),
  // mikä teki kartasta sekavan kahden päällekkäisen merkkijoukon kanssa - käyttäjä saa
  // päälle halutessaan.
  chart.seaChartSeamarkLayer=L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png',{
    ...tiles,
    attribution:'&copy; OpenSeaMap-tekijät'
  });

  layers.officialLayerGroup=L.layerGroup().addTo(chart.seaChartMap);
  spotsState.potentialSpotLayerGroup=L.layerGroup().addTo(chart.seaChartMap);
  // Leaflet emits moveend after zoomend too. Stop expensive work at the
  // start of the gesture, and schedule one refresh for the settled viewport.
  chart.seaChartMap.on('movestart', pauseMap);
  chart.seaChartMap.on('moveend', scheduleMapUpdates);
  document.addEventListener('ff-view', () => {
    if (mapVisible()) return;
    if (document.getElementById('seaChartWrap').classList.contains('sea-chart-maximized')) exitSeaChartFullscreen();
    pauseMap();
  });
  document.addEventListener('visibilitychange', () => mapVisible() ? scheduleMapUpdates() : pauseMap());
  polishMapInstance();
  updateOfficialLayers();
  scheduleWeather();
  const potentialToggle=document.getElementById('potentialSpotsToggle');
  if (potentialToggle && potentialToggle.checked) togglePotentialSpots(true);

  // Kaappausvaiheen kuuntelija (capture:true) tarvitaan, koska Leaflet pysäyttää klikkauksen
  // etenemisen karttatasolle jos käyttäjä klikkaa suoraan väylän/merkin/alueen päälle - ilman
  // tätä reitin lähtö-/määränpää-asetus ei toiminut kun kartalla oli paljon kerroksia päällekkäin.
  // stopPropagation on välttämätön: muuten sama klikkaus etenisi kuplavaiheessa myös alla
  // olevan merkin omaan popup-avaukseen, joka voi panoroida karttaa ja laukaista
  // virallisten kerrosten päivityksen kesken oman avautumisanimaationsa (kaatava race condition).
  chart.seaChartMap.getContainer().addEventListener('click', function(domEvent){
    if (!seaRoutePlacing) return;
    domEvent.stopPropagation();
    domEvent.preventDefault();
    const latlng = chart.seaChartMap.mouseEventToLatLng(domEvent);
    onSeaChartMapClick(latlng);
  }, true);

  setTimeout(()=>{ if (chart.seaChartMap) chart.seaChartMap.invalidateSize(); },200);
}

function setSeaChartInteractive(enabled){
  if (!chart.seaChartMap) return;
  ['dragging','scrollWheelZoom','touchZoom','doubleClickZoom','boxZoom'].forEach(name => {
    const handler = chart.seaChartMap[name];
    if (!handler) return;
    if (enabled) handler.enable(); else handler.disable();
  });
}
let seaChartWrapOriginalParent=null, seaChartWrapOriginalNextSibling=null;
function enterSeaChartFullscreen(){
  const wrap=document.getElementById("seaChartWrap");
  const overlay=document.getElementById("seaChartActivateOverlay");
  const closeBtn=document.getElementById("seaChartCloseBtn");
  if (!wrap) return;
  // .page-elementeillä on sisääntuloanimaatio (transform), joka jää computed-tyyliin animaation
  // päätyttyäkin (matrix(1,0,0,1,0,0)) - CSS-spesifikaation mukaan mikä tahansa transform-arvo,
  // vaikka identiteettimatriisi, luo position:fixed-lapsille oman containing blockin, jolloin
  // "kiinteä" kartta jäisikin kiinni sivun vieritykseen eikä peittäisi koko näyttöä. Siirretään
  // siksi kartta suoraan bodyn lapseksi täysinäytön ajaksi ja palautetaan paikalleen suljettaessa.
  seaChartWrapOriginalParent = wrap.parentElement;
  seaChartWrapOriginalNextSibling = wrap.nextSibling;
  document.body.appendChild(wrap);
  wrap.classList.add("sea-chart-maximized");
  if (overlay) overlay.hidden = true;
  if (closeBtn) closeBtn.hidden = false;
  setSeaChartInteractive(true);
  setTimeout(()=>{ if (chart.seaChartMap) chart.seaChartMap.invalidateSize(); },50);
}
function exitSeaChartFullscreen(){
  const wrap=document.getElementById("seaChartWrap");
  const overlay=document.getElementById("seaChartActivateOverlay");
  const closeBtn=document.getElementById("seaChartCloseBtn");
  if (!wrap) return;
  wrap.classList.remove("sea-chart-maximized");
  if (overlay) overlay.hidden = false;
  if (closeBtn) closeBtn.hidden = true;
  chart.seaChartMap.scrollWheelZoom.disable();
  // Jokainen erikseen piilotettu paneeli palautetaan näkyviin seuraavaa avauskertaa varten -
  // piilotus on kertakäyttöinen siistimistila tälle istunnolle, ei pysyvä asetus.
  setSeaPanelHidden("seaChartToolbar", "seaToolbarReopenBtn", false);
  setSeaPanelHidden("seaChartBottomLeft", "seaHudReopenBtn", false);
  if (seaChartWrapOriginalParent) {
    seaChartWrapOriginalParent.insertBefore(wrap, seaChartWrapOriginalNextSibling);
  }
  setTimeout(()=>{ if (chart.seaChartMap) chart.seaChartMap.invalidateSize(); },50);
}
// Yksi paneeli kerrallaan piiloon/takaisin - sama malli kuin varoitusbannerin ⚠️-badge:
// pieni "chip" jää samalle paikalle muistuttamaan että paneeli on vain piilossa, ei poistettu.
function setSeaPanelHidden(panelId, badgeId, hidden){
  const panel=document.getElementById(panelId);
  const badge=document.getElementById(badgeId);
  // Luokka eikä hidden-attribuutti, koska esim. .sea-chart-bottom-left asettaa oman
  // display:flex-arvonsa, joka muuten ohittaisi selaimen oletus-[hidden]-säännön.
  if (panel) panel.classList.toggle("sea-panel-hidden", hidden);
  if (badge) badge.hidden = !hidden;
}
function toggleSeaChartSeamarks(show){
  if (!chart.seaChartMap || !chart.seaChartSeamarkLayer) return;
  if (show) { if (!chart.seaChartMap.hasLayer(chart.seaChartSeamarkLayer)) chart.seaChartMap.addLayer(chart.seaChartSeamarkLayer); }
  else { if (chart.seaChartMap.hasLayer(chart.seaChartSeamarkLayer)) chart.seaChartMap.removeLayer(chart.seaChartSeamarkLayer); }
}
function locateSeaChart(){
  if (!("geolocation" in navigator)) return;
  navigator.geolocation.getCurrentPosition(
    pos => { if (chart.seaChartMap) chart.seaChartMap.setView([pos.coords.latitude, pos.coords.longitude], 12); },
    () => {},
    { timeout: 8000 }
  );
  startSeaSpeedWatch();
}

let seaSpeedWatchId=null, seaMeMarker=null;
function startSeaSpeedWatch(){
  if (seaSpeedWatchId !== null) return;
  if (!("geolocation" in navigator)) return;
  seaSpeedWatchId = navigator.geolocation.watchPosition(
    pos => {
      const el = document.getElementById("seaSpeedValue");
      if (el && typeof pos.coords.speed === 'number' && pos.coords.speed !== null) {
        const knots = (pos.coords.speed * 1.94384).toFixed(1);
        el.textContent = `${knots} kn`;
      }
      if (chart.seaChartMap) {
        const latlng = L.latLng(pos.coords.latitude, pos.coords.longitude);
        if (!seaMeMarker) {
          seaMeMarker = L.marker(latlng, { icon: L.divIcon({className:'', html:'<div class="sea-me-dot"></div>', iconSize:[18,18], iconAnchor:[9,9]}), zIndexOffset: 1000 }).addTo(chart.seaChartMap);
          seaMeMarker.bindPopup('<div class="nearby-popup"><h4>Oma sijaintisi</h4></div>');
        } else {
          seaMeMarker.setLatLng(latlng);
        }
      }
    },
    () => {},
    { enableHighAccuracy:true, maximumAge:2000 }
  );
}

let weatherTimer, weatherController, lastWeather;

function mapVisible() {
  return !document.hidden && document.getElementById('merikartta').classList.contains('active');
}

function pauseMap() {
  cancelView();
  cancelOfficialLayers();
  clearTimeout(weatherTimer);
  weatherController?.abort();
}

function scheduleMapUpdates() {
  if (!mapVisible()) return;
  updateOfficialLayers();
  schedulePotentialSpotUpdate();
  scheduleWeather();
}

function scheduleWeather() {
  clearTimeout(weatherTimer);
  weatherController?.abort();
  const centre = chart.seaChartMap.getCenter();
  const key = centre.lat.toFixed(3) + ',' + centre.lng.toFixed(3);
  if (lastWeather?.key === key && Date.now() - lastWeather.at < 300000) return;
  lastWeather = null;
  weatherTimer = setTimeout(() => {
    if (!mapVisible()) return;
    weatherController = new AbortController();
    updateSeaChartWeather(centre, key, weatherController.signal);
  }, 280);
}

// The map only needs the current wind, air temperature and waves. Keep
// its requests separate from the full multi-day forecast on the Keli tab.
async function updateSeaChartWeather(centre, key, signal) {
  const wind = document.getElementById('seaWindValue');
  const temp = document.getElementById('seaTempValue');
  const wave = document.getElementById('seaWaveValue');
  const query = 'latitude=' + centre.lat + '&longitude=' + centre.lng + '&forecast_days=1&timezone=auto';
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(6500)]);
  async function sample(endpoint, fields, write) {
    const response = await fetch(endpoint + '?' + query + '&hourly=' + fields, { signal: deadline });
    if (!response.ok) throw new Error('Weather unavailable');
    const { hourly } = await response.json();
    deadline.throwIfAborted();
    write(hourly, nearestHourIndex(hourly.time));
  }
  wind.textContent = temp.textContent = wave.textContent = '–';
  const results = await Promise.allSettled([
    sample('https://api.open-meteo.com/v1/forecast', 'wind_speed_10m,wind_direction_10m,temperature_2m&wind_speed_unit=ms', (h, i) => {
      if (Number.isFinite(h.wind_speed_10m[i])) {
        wind.textContent = h.wind_speed_10m[i].toFixed(1) + ' m/s ' + degToCompass(h.wind_direction_10m[i]);
      }
      if (Number.isFinite(h.temperature_2m[i])) temp.textContent = h.temperature_2m[i].toFixed(0) + '°C';
    }),
    sample('https://marine-api.open-meteo.com/v1/marine', 'wave_height', (h, i) => {
      wave.textContent = Number.isFinite(h.wave_height[i]) ? h.wave_height[i].toFixed(1) + ' m' : 'Ei tietoa';
    })
  ]);
  if (signal.aborted) return;
  if (results[1].status === 'rejected') wave.textContent = 'Ei tietoa';
  if (results.every(r => r.status === 'fulfilled')) lastWeather = { key, at: Date.now() };
}

export { renderSeaChart, setSeaChartInteractive, enterSeaChartFullscreen, exitSeaChartFullscreen, setSeaPanelHidden, toggleSeaChartSeamarks, locateSeaChart };
