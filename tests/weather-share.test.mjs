import { test } from "node:test";
import assert from "node:assert/strict";
import { bestPair } from "../web/forecast/weather-share.js";
const hour = 3600000;
const point = (h, score) => ({ time: new Date(h * hour), score });
test("share the strongest complete future pair and keep the first equal window", () => {
  assert.deepEqual(
    bestPair(
      [point(1, 100), point(2, 80), point(3, 81), point(4, 80)],
      hour + 1,
    ),
    { start: 2 * hour, score: 80.5 },
  );
});
test("missing scores or a gap cannot form a two-hour window", () => {
  assert.equal(bestPair([point(1, 85), point(3, 90), point(4, NaN)], 0), null);
  assert.equal(bestPair([point(1, 85)], 0), null);
});
