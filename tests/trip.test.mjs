import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCATIONS } from '../web/data/locations.js';
import { SPECIES_TRANS } from '../web/data/species.js';
import { advice, methods, waterFor, waters } from '../web/trip/advice.js';
import { bestToday } from '../web/trip/today.js';

const place = LOCATIONS.find((loc) => loc.name.includes('Naantali'));
const now = new Date('2026-06-08T14:23Z');
function series() {
  const time = Array.from(
    { length: 24 },
    (_, i) => '2026-06-08T' + String(i).padStart(2, '0') + ':00+03:00'
  );
  return {
    source: 'FMI',
    timezone: 'Europe/Helsinki',
    hourly: {
      time,
      pressure_msl: time.map(() => 1012),
      cloud_cover: time.map(() => 45),
      temperature_2m: time.map(() => 14),
      wind_speed_10m: time.map((_, i) => ([14, 19].includes(i) ? 3 : 10))
    },
    daily: {
      time: ['2026-06-08'],
      sunrise: ['2026-06-08T03:00+03:00'],
      sunset: ['2026-06-08T23:00+03:00']
    }
  };
}
test('trip ranks remaining hours in the target timezone and needs valid weather including six hours of pressure', () => {
  const data = series();
  const best = () => bestToday(data, place, 'ahven', now);
  assert.equal(best().hours, '19–20');
  assert.equal(best().wind, 3);
  data.hourly.pressure_msl[13] = null;
  assert.notEqual(best().hours, '19–20');
  data.hourly.cloud_cover.fill(null);
  assert.equal(best(), null);
  assert.equal(bestToday(series(), place, 'ahven', new Date('2026-06-08T21:05Z')), null);
  assert.equal(bestToday(null, place, 'ahven', now), null);
});
test('lure, technique and starting spot respond to bite, light, water and method', () => {
  const opts = {
    fish: 'ahven',
    area: 'sea',
    place,
    lang: 'fi',
    method: 'jig',
    best: { wind: 3, score: 78, dim: true }
  };
  assert.equal(waterFor(place), 'sea');
  const normal = advice(opts);
  assert.match(normal.lure, /7 cm jigi · keltavihreä/);
  assert.match(normal.start, /Naantalinaukko/);
  const slow = advice({ ...opts, best: { wind: 6, score: 33, dim: false }, area: 'river' });
  assert.match(slow.lure, /5 cm jigi · hopea/);
  assert.notEqual(slow.action, normal.action);
  assert.notEqual(slow.start, normal.start);
  assert.match(advice({ ...opts, method: 'bottom' }).lure, /mato/);
  assert.match(advice({ ...opts, method: 'troll' }).lure, /vaappu/);
  assert.match(advice({ ...opts, method: 'spoon' }).lure, /lusikka/);
  assert.equal(advice({ ...opts, best: null }).why, '');
  assert.equal(advice({ ...opts, fish: 'sarki' }).method, 'float');
});
test('all fishing styles have two-language suggestions, including a no-weather variant', () => {
  for (const lang of ['fi', 'en'])
    for (const method of Object.keys(methods))
      for (const area of Object.keys(waters))
        for (const { id: fish } of SPECIES_TRANS[lang])
          for (const best of [null, { score: 58, dim: true, wind: 4 }]) {
            const result = advice({ lang, fish, area, method, best, place });
            for (const field of ['name', 'lure', 'action', 'alt', 'start']) {
              assert.ok(result[field]?.length);
              assert.doesNotMatch(result[field], /NaN|undefined|null/);
            }
          }
});
