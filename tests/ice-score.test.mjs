import test from 'node:test';
import assert from 'node:assert/strict';
import { iceForecast } from '../web/ice/ice-score.js';

const h = 3600000;
const now = Date.UTC(2026, 1, 21, 12);
const weather = {
  timestamp: now, temperature: -5, wind: 3, cloud: 50, pressure: 1015,
  rise: now - 4 * h, set: now + 4 * h
};
const at = offset => ({ ...weather, timestamp: now + offset * h });

test('Pilkki ei täytä puuttuvia tai vanhoja ennusteita oletusarvoilla', () => {
  for (const field of ['temperature', 'pressure', 'cloud', 'wind']) {
    for (const value of [null, undefined, -999, NaN]) {
      assert.equal(iceForecast([{ ...weather, [field]: value }], 'perch', now), null);
    }
  }
  assert.equal(iceForecast([at(-1), at(2)], 'perch', now), null);
  const rating = iceForecast([at(1), at(3)], 'perch', now);
  assert.equal(rating.dp, null);
  assert.equal(rating.dt, null);
  assert.equal(rating.best, null);
});

test('Valon vaikutus riippuu lajista, muutos mitataan kolmen tunnin ajalta', () => {
  const rows = [{ ...at(-3), temperature: -7, pressure: 1012 }, at(-2), weather, at(1), at(3)];
  const perch = iceForecast(rows, 'perch', now);
  assert.equal(perch.dp, 3);
  assert.equal(perch.dt, 2);
  assert.equal(perch.best.start, now);
  assert.equal(perch.best.end, now + 2 * h);
  assert.ok(perch.score > iceForecast(rows, 'burbot', now).score);
  assert.ok(iceForecast([at(4)], 'zander', now + 4 * h).score > iceForecast([at(4)], 'perch', now + 4 * h).score);
  for (const key of ['perch', 'pike', 'whitefish', 'zander', 'burbot']) {
    assert.ok(iceForecast(rows, key, now).hours.every(item => item.score >= 0 && item.score <= 100));
  }
});
