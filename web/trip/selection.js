import { LOCATIONS } from '../data/locations.js';
import { SPECIES_TRANS } from '../data/species.js';

// Vain nykyinen välilehti. Oma paikka pyöristetään kahteen desimaaliin.
// Sijainti ei siirry linkkiin, evästeeseen eikä pysyviin suosikkeihin.
const key = 'ff-trip-v1';
export function readTrip() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (!saved || !SPECIES_TRANS.fi.some((fish) => fish.id === saved.fish)) return {};
    let place = LOCATIONS.find((loc) => loc.name === saved.place);
    const { lat, lon } = saved;
    if (
      !place &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180
    ) {
      place = { lat, lon, name: 'GPS' };
    }
    if (!place) return {};
    return { place, fish: saved.fish, area: saved.area, method: saved.method };
  } catch {
    return {};
  }
}
export function rememberTrip(place, fish, extra = {}) {
  if (!place || !fish) return;
  const prev = readTrip();
  const loc = LOCATIONS.includes(place)
    ? { place: place.name }
    : { lat: Number(place.lat.toFixed(2)), lon: Number(place.lon.toFixed(2)) };
  const same =
    prev.place && (prev.place === place || (loc.lat === prev.place.lat && loc.lon === prev.place.lon));
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({ ...loc, fish, area: same ? prev.area : null, method: prev.method, ...extra })
    );
  } catch {
    // Sekä haku että suositus toimivat ilman selaintallennusta.
  }
}
