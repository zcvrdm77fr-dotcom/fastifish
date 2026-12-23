import { actions } from '../actions.js';
import { SPECIES_TRANS, SPECIES_COUNTRY_MAP } from '../data/species.js';
import { renderFishInfo } from '../lures/recommend.js';
import { spSel } from './select.js';
import { selection } from '../state.js';

const country = {};

// Käyttäjän GPS-sijainnista päätelty maakoodi (esim. "FR"). Null = ei tiedossa,
// jolloin näytetään aina koko lajivalikoima.
country.detectedCountryCode = null;

// Lajit, jotka näytetään aina oletuksena (myös silloin kun sijaintia/maata ei tunnisteta).
// Maakohtaiset lisälajit (esim. karppi Ranskassa) näkyvät vain kun maa on tunnistettu.
const BASE_SPECIES_IDS = ["hauki","kuha","ahven","taimen","sarki"];

// Palauttaa kielikohtaisen lajilistan suodatettuna maan mukaan. Jos maa on tuntematon,
// näytetään perussarja (5 alkuperäistä lajia). Jos maa on tunnistettu mutta suodatus
// tyhjentäisi listan kokonaan, palataan turvallisesti perussarjaan.
function getSpeciesForCountry(lang, countryCode) {
  const all = SPECIES_TRANS[lang];
  const baseOnly = all.filter(s => BASE_SPECIES_IDS.includes(s.id));
  // A deliberate selection (a favorite, a shared link or a lure detail)
  // stays available when language changes or a GPS response arrives later.
  const includeCurrent = list => all.filter(s => list.includes(s) || s.id === spSel.value);
  if (!countryCode) return includeCurrent(baseOnly);
  const filtered = all.filter(s => {
    const countries = SPECIES_COUNTRY_MAP[s.id];
    return !countries || countries.includes(countryCode);
  });
  return includeCurrent(filtered.length ? filtered : baseOnly);
}

// Hakee karkean maakoodin Nominatimin reverse-geokoodauksesta (kevyt zoom=3, eli
// vain maatason tarkkuus - ei tarvitse kylä-/kaupunkitasoa tähän tarkoitukseen).
async function detectCountryCode(lat, lon) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=3&accept-language=en`;
    const res = await fetch(url, {signal: controller.signal, headers:{"Accept":"application/json"}});
    clearTimeout(timeoutId);
    if (!res.ok) return null;
    const data = await res.json();
    const cc = data && data.address && data.address.country_code;
    return cc ? cc.toUpperCase() : null;
  } catch (err) {
    clearTimeout(timeoutId);
    return null;
  }
}

// Päivittää lajivalikon (ja kaikki sitä käyttävät näkymät) tunnistetun maan mukaan.
function applyCountrySpeciesFilter() {
  if (typeof spSel === "undefined" || !spSel) return;
  const currentFishId = spSel.value;
  selection.SPECIES = getSpeciesForCountry(selection.currentLang, country.detectedCountryCode);
  spSel.innerHTML = "";
  selection.SPECIES.forEach(s => spSel.add(new Option(s.name, s.id)));
  if (currentFishId && selection.SPECIES.some(s => s.id === currentFishId)) {
    spSel.value = currentFishId;
  }
  document.dispatchEvent(new Event('ff-species'));
  renderFishInfo(spSel.value);
  if (typeof actions.refresh === "function") actions.refresh();
}

export function chooseSpecies(id) {
  const fish = SPECIES_TRANS[selection.currentLang].find(item => item.id === id);
  if (!fish) return false;
  if (!selection.SPECIES.some(item => item.id === id)) {
    selection.SPECIES = [...selection.SPECIES, fish];
    spSel.add(new Option(fish.name, fish.id));
  }
  spSel.value = id;
  return true;
}

export { country, getSpeciesForCountry, detectCountryCode, applyCountrySpeciesFilter };
