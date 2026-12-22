import { LOCATIONS } from '../data/locations.js';
import { locSel, searchInput, locCountEl, addDynamicLocation } from './select.js';
import { selection } from '../state.js';

// Hakukentän logiikka
let worldSearchTimeout = null;
let worldSearchController = null;

searchInput.addEventListener("input", (e) => {
  const rawTerm = e.target.value;
  const term = rawTerm.toLowerCase();
  locSel.innerHTML = "";
  let matchFound = false;
  let count = 0;

  LOCATIONS.forEach((l, i) => {
    if (l.name.toLowerCase().includes(term)) {
      locSel.add(new Option(l.name, i)); // Käytetään alkuperäistä indeksiä (i), jotta refresh() löytää datan
      count++;
      if (!matchFound) {
        locSel.value = i;
        matchFound = true;
      }
    }
  });

  clearTimeout(worldSearchTimeout);
  if (worldSearchController) worldSearchController.abort();

  if (term === "") {
    locCountEl.textContent = "";
    return;
  }

  const foundLabel = selection.currentLang === 'fi' ? `Löytyi ${count} paikkaa` : `Found ${count} places`;
  const searchingLabel = selection.currentLang === 'fi' ? "Haetaan myös maailmalta..." : "Also searching worldwide...";
  locCountEl.textContent = count > 0 ? foundLabel : searchingLabel;

  // Kun paikallinen valmislista ei riitä (tai osumia on vähän), täydennetään haku
  // maailmanlaajuisella geokoodauksella samaa Nominatim-palvelua käyttäen kuin GPS-haku.
  if (rawTerm.trim().length >= 3) {
    worldSearchTimeout = setTimeout(() => searchWorldwide(rawTerm.trim(), term, count), 500);
  }
});

async function searchWorldwide(rawTerm, term, localCount) {
  worldSearchController = new AbortController();
  const timeoutId = setTimeout(() => worldSearchController.abort(), 7000);
  try {
    const lang = selection.currentLang === 'fi' ? 'fi' : 'en';
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(rawTerm)}&limit=8&accept-language=${lang}`;
    const res = await fetch(url, {signal: worldSearchController.signal, headers:{"Accept":"application/json"}});
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error("world search failed");
    const data = await res.json();

    // Jos käyttäjä ehti kirjoittaa lisää, hylätään vanhentunut vastaus
    if (searchInput.value.trim() !== rawTerm) return;

    let added = 0;
    let firstKey = null;
    (Array.isArray(data) ? data : []).forEach(place => {
      const lat = parseFloat(place.lat), lon = parseFloat(place.lon);
      if (isNaN(lat) || isNaN(lon)) return;
      const label = (place.display_name || "").split(",").slice(0, 3).join(",").trim();
      if (!label) return;
      const key = addDynamicLocation({name: label, lat, lon});
      if (firstKey === null) firstKey = key;
      added++;
    });

    if (localCount === 0 && firstKey !== null) locSel.value = firstKey;

    const foundLabel = selection.currentLang === 'fi' ? `Löytyi ${localCount} paikkaa` : `Found ${localCount} places`;
    const worldLabel = added > 0
      ? (selection.currentLang === 'fi' ? `+ ${added} tulosta maailmalta` : `+ ${added} worldwide results`)
      : (selection.currentLang === 'fi' ? "Ei tuloksia maailmaltakaan" : "No worldwide results either");
    locCountEl.textContent = localCount > 0 ? `${foundLabel} · ${worldLabel}` : worldLabel;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') return;
    if (localCount === 0) {
      locCountEl.textContent = selection.currentLang === 'fi' ? "Ei tuloksia" : "No results";
    }
  }
}
