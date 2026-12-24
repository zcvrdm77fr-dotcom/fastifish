import { actions } from '../actions.js';
import { UI_TRANS } from '../data/labels.js';
import { LURES_TRANS } from '../data/lures.js';
import { FISH_INFO_TRANS, FISH_SEASONS_TRANS } from '../data/seasons.js';
import { renderDailyForecast } from '../forecast/days.js';
import { renderTips, renderLinks, renderGearPromo } from '../guides.js';
import { renderRules, renderDetailFishInfo, renderFishInfo } from '../lures/recommend.js';
import { renderNearbySpots, renderGeoLocationOptIn } from '../places/nearby.js';
import { locSel, spSel, DYNAMIC_LOCATIONS } from '../places/select.js';
import { country, getSpeciesForCountry } from '../places/species.js';
import { storage } from '../shared/storage.js';
import { selection } from '../state.js';
import { renderDeviceSelector } from './devices.js';
import { renderConsentBanner, openGooglePrivacyChoices } from './privacy.js';

function updateOutingDate() {
  const date = document.getElementById('outingDate');
  if (!date) return;
  const now = new Date();
  const locale = document.documentElement.lang === 'fi' ? 'fi-FI' : 'en-GB';
  date.dateTime = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
  date.textContent = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) updateOutingDate();
});

function translateNavigation(lang) {
  updateOutingDate();
  document.querySelectorAll('[data-en]').forEach(node => {
    node.dataset.fi ??= node.textContent;
    node.textContent = node.dataset[lang];
  });
  const isFi = lang === 'fi';
  const theme = document.getElementById('themeToggleBtn');
  theme.title = isFi ? 'Vaihda tumma/vaalea tila' : 'Switch dark/light mode';
  theme.setAttribute('aria-label', theme.title);
  document.getElementById('navTabs').setAttribute('aria-label', isFi ? 'Sivut' : 'Pages');
  document.getElementById('alku').setAttribute('aria-label', isFi ? 'Etusivu' : 'Home');
  document.querySelectorAll('img[data-alt-en]').forEach(image => {
    image.dataset.altFi ??= image.alt;
    image.alt = isFi ? image.dataset.altFi : image.dataset.altEn;
  });
}

function translateControls(trans) {
  // Panel translation
  const panelTitle = document.querySelector(".hero-panel .panel-title strong");
  if (panelTitle) panelTitle.textContent = trans.panel_title;
  const panelPill = document.querySelector(".hero-panel .panel-title .pill");
  if (panelPill) panelPill.textContent = trans.panel_pill;

  const labelSearch = document.querySelector("label[for='locationSearch']");
  if (labelSearch) labelSearch.textContent = trans.label_search;
  const searchHint = document.getElementById('locationSearchHint');
  if (searchHint) searchHint.textContent = trans.placeholder_search;

  const labelSelected = document.querySelector("label[for='locationSelect']");
  if (labelSelected) labelSelected.textContent = trans.label_selected;
  const labelSpecies = document.querySelector("label[for='speciesSelect']");
  if (labelSpecies) labelSpecies.textContent = trans.label_species;

  const btnRefresh = document.getElementById("refreshBtn");
  if (btnRefresh) btnRefresh.textContent = trans.btn_refresh;
}

function translateTitles(trans) {
  // Page headers
  const pageHeaderMap = {
    "kelimittari": { h2: trans.page_kelimittari_title, p: trans.page_kelimittari_desc },
    "uistimet": { h2: trans.page_uistimet_title, p: trans.page_uistimet_desc },
    "kalalajit": { h2: trans.page_kalalajit_title, p: trans.page_kalalajit_desc },
    "varusteet": { h2: trans.page_varusteet_title, p: trans.page_varusteet_desc },
    "merikartta": { h2: trans.page_merikartta_title, p: trans.page_merikartta_desc },
    "oppaat": { h2: trans.page_oppaat_title, p: trans.page_oppaat_desc },
    "linkit": { h2: trans.page_linkit_title, p: trans.page_linkit_desc }
  };
  Object.keys(pageHeaderMap).forEach(pageId => {
    const pageSection = document.getElementById(pageId);
    if (pageSection) {
      const h2 = pageSection.querySelector(".section-head h1, .section-head h2");
      if (h2) h2.textContent = pageHeaderMap[pageId].h2;
      const p = pageSection.querySelector(".section-head p");
      if (p) p.textContent = pageHeaderMap[pageId].p;
    }
  });
}

function translateLures(trans) {
  // Lure rules header
  const lureRulesSection = document.getElementById("lureRulesHead");
  if (lureRulesSection) {
    const h2 = lureRulesSection.querySelector("h2");
    if (h2) h2.textContent = trans.lure_rules_title;
    const p = lureRulesSection.querySelector("p");
    if (p) p.textContent = trans.lure_rules_desc;
  }

  const realLureTitle = document.getElementById("realLureTitle");
  if (realLureTitle) realLureTitle.textContent = trans.real_lure_title;
  const realLureDesc = document.getElementById("realLureDesc");
  if (realLureDesc) realLureDesc.textContent = trans.real_lure_desc;
  const waterVariantsTitle = document.getElementById("waterVariantsTitle");
  if (waterVariantsTitle) waterVariantsTitle.textContent = trans.water_variants_title;
  const fishSeasonsTitle = document.getElementById("fishSeasonsTitle");
  if (fishSeasonsTitle) fishSeasonsTitle.textContent = trans.fish_seasons_title;
  const fishSeasonsDesc = document.getElementById("fishSeasonsDesc");
  if (fishSeasonsDesc) fishSeasonsDesc.textContent = trans.fish_seasons_desc;
  const waterVariantsDesc = document.getElementById("waterVariantsDesc");
  if (waterVariantsDesc) waterVariantsDesc.textContent = trans.water_variants_desc;
  const lureBackBtn = document.getElementById("lureBackBtn");
  if (lureBackBtn) lureBackBtn.textContent = trans.lure_back;
}

function translateManual(trans) {
  // Manual form
  const labelPD = document.querySelector("label[for='mPressureDelta']");
  if (labelPD) labelPD.textContent = trans.label_pressure_delta;
  const labelWind = document.querySelector("label[for='mWind']");
  if (labelWind) labelWind.textContent = trans.label_wind;
  const labelTemp = document.querySelector("label[for='mTemp']");
  if (labelTemp) labelTemp.textContent = trans.label_temp;
  const labelCloud = document.querySelector("label[for='mCloud']");
  if (labelCloud) {
    const cloudVal = document.getElementById("mCloudVal")?.textContent || "50";
    labelCloud.innerHTML = `${trans.label_cloud} <span id="mCloudVal">${cloudVal}</span>%`;
  }
  const labelPrime = document.querySelector(".checkline-label");
  if (labelPrime) labelPrime.textContent = trans.label_prime;
  const mCalcBtn = document.getElementById("mCalcBtn");
  if (mCalcBtn) mCalcBtn.textContent = trans.btn_manual_calc;

  const dailyForecastTitle = document.getElementById("dailyForecastTitle");
  if (dailyForecastTitle) dailyForecastTitle.textContent = trans.daily_forecast_title;
  const dailyForecastSub = document.getElementById("dailyForecastSub");
  if (dailyForecastSub) dailyForecastSub.textContent = trans.daily_forecast_sub;
  if (selection.lastDailySummaries) renderDailyForecast(selection.lastDailySummaries, selection.selectedDayKey);
}

function translatePage(lang, trans) {
  translateNavigation(lang);
  translateControls(trans);
  translateTitles(trans);
  translateLures(trans);
  translateManual(trans);
  // Nearby section header
  const nearbyTitle = document.querySelector("#nearbySection h2");
  if (nearbyTitle) nearbyTitle.textContent = trans.nearby_title;
  const nearbyWaterNote = document.getElementById("nearbyWaterNote");
  if (nearbyWaterNote) {
    nearbyWaterNote.textContent = lang === 'fi'
      ? "Kalalajit ja vesityyppi ovat yleistä arviota paikan nimen perusteella. Nimetyt kalapaikat suurimmilla kaupunkiseuduilla ovat oikeasti tunnettuja, julkisilta kalastussivustoilta koottuja paikkoja - ei taattu tulos, mutta oikea lähtökohta."
      : "Fish species and water type are a general estimate based on the place name. Named fishing spots for major cities are real, known locations gathered from public fishing sites - not a guaranteed catch, but a genuine starting point.";
  }
  // Päivitetään jo renderöityjen korttien vesistötiedot uudelle kielelle
  renderNearbySpots.lastSpots && renderNearbySpots(renderNearbySpots.lastSpots, renderNearbySpots.lastLat, renderNearbySpots.lastLon);
  if (!renderNearbySpots.lastSpots && document.getElementById('nearbyLocationBtn')) renderGeoLocationOptIn();
  document.dispatchEvent(new Event('ff-language'));
}

function translateFooter(lang, trans) {
  // Footer
  const footerShell = document.querySelector("footer .shell");
  if (footerShell) {
    const changeViewLabel = lang === 'fi' ? 'Vaihda laitenäkymää' : 'Switch device view';
    const changeConsentLabel = lang === 'fi' ? 'Tietosuoja- ja evästeasetukset' : 'Privacy & cookie settings';
    const fi = lang === 'fi';
    footerShell.innerHTML = `
      <div>
        <strong>FastFishing</strong>
        <p>${fi ? 'Riippumaton palvelu, jota ylläpitää yksi harrastuskalastaja. Kalakelipiste on suuntaa antava arvio.' : 'An independent service run by a recreational angler. Fishing scores are estimates.'}</p>
      </div>
      <div>
        <strong>${fi ? 'Oppaat' : 'Guides'}</strong>
        <a href="kalareissun-suunnittelu.html">${fi ? 'Reissusuunnittelu' : 'Trip planning'}</a>
        <a href="kalastusoppaat.html">${fi ? 'Kalastusoppaat' : 'Fishing guides'}</a>
        <a href="metodologia.html">${fi ? 'Metodologia' : 'Methodology'}</a>
      </div>
      <div>
        <strong>${fi ? 'Palvelu' : 'Service'}</strong>
        <a href="tietoa-meista.html" rel="author">${trans.footer_about}</a>
        <a href="toimitusperiaatteet.html">${fi ? 'Toimitusperiaatteet' : 'Editorial policy'}</a>
        <a href="tietosuoja.html">${trans.footer_privacy}</a>
      </div>
      <div>
        <strong>${fi ? 'Asetukset' : 'Settings'}</strong>
        <button id="switchDeviceViewBtn">${changeViewLabel}</button>
        <button id="changeConsentBtn">${changeConsentLabel}</button>
      </div>
      <p class="sources">${trans.footer_text}</p>`;

    const btnSwitch = document.getElementById("switchDeviceViewBtn");
    if (btnSwitch) {
      btnSwitch.addEventListener("click", (e) => {
        e.preventDefault();
        renderDeviceSelector();
      });
    }

    const btnConsent = document.getElementById("changeConsentBtn");
    if (btnConsent) {
      btnConsent.addEventListener("click", (e) => {
        e.preventDefault();
        openGooglePrivacyChoices();
      });
    }
  }
}

function setLanguage(lang, saveToLocalStorage = true) {
  selection.currentLang = lang;
  document.documentElement.lang = lang;
  if (saveToLocalStorage) {
    storage.setItem('user_language', lang);
  }

  selection.SPECIES = getSpeciesForCountry(lang, country.detectedCountryCode);
  selection.LURES = LURES_TRANS[lang];
  selection.FISH_INFO = FISH_INFO_TRANS[lang];
  selection.FISH_SEASONS = FISH_SEASONS_TRANS[lang];

  // Re-initialize select elements
  const currentFishId = spSel.value;
  spSel.innerHTML = "";
  selection.SPECIES.forEach(s => spSel.add(new Option(s.name, s.id)));
  if (selection.SPECIES.some(item => item.id === currentFishId)) spSel.value = currentFishId;

  const trans = UI_TRANS[lang];
  document.title = trans.title;

  translatePage(lang, trans);
  translateFooter(lang, trans);

  // Update dynamic location labels if they are "Oma sijaintisi" or "Your Location"
  Object.keys(DYNAMIC_LOCATIONS).forEach(key => {
    const l = DYNAMIC_LOCATIONS[key];
    if (l.name === "Oma sijaintisi" || l.name === "Your Location") {
      l.name = lang === 'fi' ? "Oma sijaintisi" : "Your Location";
      const opt = locSel.querySelector(`option[value="${key}"]`);
      if (opt) opt.text = l.name;
    }
  });

  // Update language selector buttons active state
  document.querySelectorAll(".lang-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.lang === lang);
    btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
  });

  // Redraw lists
  renderRules();
  renderTips();
  renderLinks();
  renderGearPromo();
  renderFishInfo(spSel.value);
  renderDetailFishInfo(spSel.value);

  // Update consent banner language
  renderConsentBanner(lang);

  if (document.querySelector('#kelimittari.active, #uistinDetail.active') || selection.lastWeatherData) actions.refresh();
}

// Bind language switching buttons
document.querySelectorAll(".lang-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    setLanguage(btn.dataset.lang);
  });
});

export { setLanguage };
