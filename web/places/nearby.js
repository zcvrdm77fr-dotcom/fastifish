import { actions } from '../actions.js';
import { LOCATIONS } from '../data/locations.js';
import { scoreLabel, nearestHourIndex, computeScore } from '../forecast/score.js';
import { renderCitySpots, renderWaterInfo, renderStructureHints } from './details.js';
import { haversineKm, fmtKm } from './distance.js';
import { renderNearbyMap } from './markers.js';
import { spSel, addDynamicLocation } from './select.js';
import { choosePlace } from './search.js';
import { country, detectCountryCode, applyCountrySpeciesFilter } from './species.js';
import { NEARBY_SHOW_COUNT } from './waters.js';
import { fetchWeatherBatch } from './weather.js';
import { storage } from '../shared/storage.js';
import { selection } from '../state.js';

function renderNearbyError(msg){
  document.getElementById("nearbyStatus").textContent=msg;
  document.getElementById("nearbyGrid").innerHTML="";
  const wrap=document.getElementById("nearbyMapWrap");
  if (wrap) wrap.classList.add("is-empty");
}
function useNearbySpot(s){
  const index = LOCATIONS.findIndex(p => p.name === s.name && p.lat === s.lat && p.lon === s.lon);
  const section = document.getElementById('nearbySection');
  section.dataset.expanded = 'false';
  choosePlace(index < 0 ? addDynamicLocation(s) : index);
  actions.showPage('kelimittari');
  const main = document.getElementById('main');
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: 'start' });
}

document.addEventListener('ff-selection', () => {
  const { lastSpots, lastLat, lastLon, lastFish } = renderNearbySpots;
  if (lastSpots && lastFish !== spSel.value) renderNearbySpots(lastSpots, lastLat, lastLon);
});

function renderNearbySpots(points, userLat, userLon){
  // The weather is the same when only the target fish changes.
  const species = spSel.value;
  const spots = points.map(({ weather, ...place }) => {
    const idx = nearestHourIndex(weather.hourly.time);
    const info = computeScore(weather, idx, species, place);
    return { ...place, score: info.score, isPrimeTime: info.isPrimeTime };
  });
  renderNearbySpots.lastSpots = points;
  renderNearbySpots.lastFish = species;
  renderNearbySpots.lastLat = userLat;
  renderNearbySpots.lastLon = userLon;
  const grid=document.getElementById("nearbyGrid");
  const statusEl = document.getElementById("nearbyStatus");
  if (statusEl) {
    statusEl.textContent = selection.currentLang === 'fi'
      ? "Suoraan Open-Meteon säädatasta lasketut kelipisteet juuri nyt lähialueellasi."
      : "Bite scores calculated directly from Open-Meteo weather data near you right now.";
  }

  const biteLabel = selection.currentLang === 'fi' ? 'keli juuri nyt' : 'conditions right now';
  const primeLabel = selection.currentLang === 'fi' ? 'hämärän syönti-ikkuna päällä' : 'twilight feeding window active';
  const useBtn = selection.currentLang === 'fi' ? 'Käytä tätä paikkaa' : 'Use this spot';

  renderNearbyMap(spots, userLat, userLon);

  if (grid) {
    grid.innerHTML=spots.map((s,i)=>{
      const lbl=scoreLabel(s.score);
      return `<article class="tip-card spot-card" data-idx="${i}">
        <div class="spot-top">
          <div><span class="tag">${fmtKm(s.distance)}</span><h3 class="spot-title">${s.name}</h3></div>
          <div class="spot-score" style="background:${lbl.color}">${s.score}</div>
        </div>
        <p>${lbl.text} ${biteLabel}${s.isPrimeTime?" · "+primeLabel:""}.</p>
        ${renderWaterInfo(s.name)}
        ${renderStructureHints(s.name)}
        ${renderCitySpots(s.name)}
        <button class="btn primary" data-spot="${i}">${useBtn}</button>
      </article>`;
    }).join("");
    grid.querySelectorAll("button[data-spot]").forEach(b=>b.addEventListener("click",()=>{
      useNearbySpot(spots[b.dataset.spot]);
    }));
  }
}
function isCoordsInFinland(lat, lon) {
  // Finland geographical bounding box approximate boundaries:
  return (lat >= 59.3 && lat <= 70.2 && lon >= 19.0 && lon <= 31.6);
}
async function loadNearbySpots(userLat,userLon){
  try {
    // Check if we should automatically switch language based on coordinates
    const manualLang = storage.getItem('user_language');
    if (!manualLang) {
      const language = isCoordsInFinland(userLat, userLon) ? 'fi' : 'en';
      if (selection.currentLang !== language) actions.setLanguage(language, false);
    }

    // Tunnistetaan käyttäjän maa taustalla ja suodatetaan kalalajivalikko sen mukaan,
    // kun mahdollista (esim. Ranskassa näytetään lajit joita siellä yleisesti esiintyy).
    // Ei estetä muun sivun latautumista - päivitetään valikko heti kun vastaus saapuu.
    detectCountryCode(userLat, userLon).then(cc => {
      if (cc) {
        country.detectedCountryCode = cc;
        applyCountrySpeciesFilter();
      }
    });

    const meName = selection.currentLang === 'fi' ? "Oma sijaintisi" : "Your Location";
    const mePoint = {name: meName, lat:userLat, lon:userLon, distance:0};

    // Lasketaan etäisyys jokaiseen oikeaan järveen/lampeen/merialueeseen LOCATIONS-listasta
    const byDistance = LOCATIONS
      .map(l=>({name:l.name, lat:l.lat, lon:l.lon, distance:haversineKm(userLat,userLon,l.lat,l.lon)}))
      .sort((a,b)=>a.distance-b.distance);

    // Looking for nearby spots must not overwrite the user's forecast selection.
    addDynamicLocation(mePoint);

    const statusEl = document.getElementById("nearbyStatus");
    if (statusEl) {
      statusEl.textContent = selection.currentLang === 'fi'
        ? "Haetaan säätietoja lähimmiltä kalapaikoiltasi Open-Meteolta..."
        : "Fetching weather data for your nearest fishing spots from Open-Meteo...";
    }

    // Request just the public places needed for the distance-sorted cards.
    const candidates = byDistance.filter(place => place.distance > 0).slice(0, NEARBY_SHOW_COUNT);
    const forecasts = await fetchWeatherBatch(candidates);
    const realSpots = candidates.map((place, i) => {
      if (!forecasts[i]?.hourly) throw new Error('Missing weather hourly data');
      return { ...place, weather: forecasts[i] };
    });
    renderNearbySpots(realSpots, userLat, userLon);

  } catch(err) {
    console.error("loadNearbySpots failed:", err);
    renderNearbyError(selection.currentLang === 'fi'
      ? "Lähialueen kelien laskenta ei onnistunut juuri nyt. Voit silti valita paikan käsin yllä."
      : "Could not calculate bite index for your local area right now. You can still select a spot manually above.");
  }
}
let nearbyGeoLoading = false;
function renderGeoLocationOptIn(){
  const section = document.getElementById("nearbySection");
  const statusEl = document.getElementById("nearbyStatus");
  if (!section || !("geolocation" in navigator)) {
    if (section) section.hidden = true;
    return;
  }
  const isKelimittariActive = document.getElementById("kelimittari")?.classList.contains("active");
  section.hidden = !isKelimittariActive || section.dataset.expanded !== 'true';
  if (!statusEl || renderNearbySpots.lastSpots) return;
  const label = selection.currentLang === 'fi' ? 'Käytä sijaintiani' : 'Use my location';
  const copy = selection.currentLang === 'fi'
    ? 'Lähikalapaikat tarvitsevat erillisen selaimen sijaintiluvan. Mainos- tai evästesuostumus ei anna FastFishingille sijaintilupaa.'
    : 'Nearby fishing spots need a separate browser location permission. Ad or cookie consent does not grant FastFishing location access.';
  statusEl.innerHTML = `${copy} <button type="button" class="btn" id="nearbyLocationBtn" style="margin-left:8px;min-height:38px;padding:7px 13px;">${label}</button>`;
  document.getElementById("nearbyLocationBtn")?.addEventListener("click", () => initGeoLocation(true), { once:true });
}

async function initGeoLocation(requestPermission = false){
  try {
    const section = document.getElementById("nearbySection");
    if (!("geolocation" in navigator) || !navigator.geolocation) {
      if (section) section.hidden = true;
      return;
    }

    const isKelimittariActive = document.getElementById("kelimittari")?.classList.contains("active");
    if (section) section.hidden = !isKelimittariActive || section.dataset.expanded !== 'true';

    if (!requestPermission) {
      let permissionState = 'prompt';
      try {
        if (navigator.permissions?.query) {
          const permission = await navigator.permissions.query({ name: 'geolocation' });
          permissionState = permission.state;
        }
      } catch(e) {}
      if (permissionState !== 'granted') {
        renderGeoLocationOptIn();
        return;
      }
    }

    if (nearbyGeoLoading) return;
    nearbyGeoLoading = true;
    const statusEl = document.getElementById("nearbyStatus");
    if (statusEl) {
      statusEl.textContent = selection.currentLang === 'fi'
        ? "Haetaan sijaintiasi selaimelta..."
        : "Locating your position in browser...";
    }

    navigator.geolocation.getCurrentPosition(
      pos => {
        nearbyGeoLoading = false;
        try {
          loadNearbySpots(pos.coords.latitude, pos.coords.longitude);
        } catch (err) {
          console.error("getCurrentPosition success handler exception:", err);
        }
      },
      () => {
        nearbyGeoLoading = false;
        const statusEl2 = document.getElementById("nearbyStatus");
        if (statusEl2) {
          statusEl2.textContent = selection.currentLang === 'fi'
            ? "Sijaintia ei saatu käyttöön. Salli sijainti selaimen sivustoasetuksista tai valitse paikka käsin yllä olevasta listasta."
            : "Location could not be acquired. Allow location in your browser site settings or choose a place manually above.";
        }
        const gridEl = document.getElementById("nearbyGrid");
        if (gridEl) gridEl.innerHTML = "";
      },
      {enableHighAccuracy:false, timeout:8000, maximumAge:600000}
    );
  } catch (err) {
    nearbyGeoLoading = false;
    console.error("initGeoLocation exception:", err);
  }
}

export { useNearbySpot, renderNearbySpots, renderGeoLocationOptIn, initGeoLocation };
