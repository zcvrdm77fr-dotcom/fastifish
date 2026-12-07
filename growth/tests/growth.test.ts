import { test } from "node:test";
import assert from "node:assert/strict";
import { bestWindows } from "../lib/forecast";
import { decodeCard, encodeCard } from "../lib/card";
import { waterFor, dayKey, hour, windowLabel } from "../lib/catalog";
import { chooseOffer } from "../lib/offers";
import { validSubscription } from "../lib/push";
const water = "nasijarvi-ruovesi";
const start = Date.UTC(2026, 11, 12, 10);
function weather() {
  const time = Array.from(
    { length: 10 },
    (_, i) => (start + (i - 6) * hour) / 1000,
  );
  return {
    hourly: {
      time,
      pressure_msl: time.map((_, i) => 1020 - i),
      wind_speed_10m: time.map(() => 3),
      temperature_2m: time.map(() => 10),
      cloud_cover: time.map(() => 90) as (number | null)[],
    },
    daily: { time: [time[0]], sunrise: [time[6]], sunset: [time[9]] },
  };
}
test("two actual consecutive forecast hours; stable earliest tie and no expired starts", () => {
  const data = weather(),
    key = dayKey(start);
  const a = bestWindows(data, water, "kuha", start).get(key)!;
  assert.equal(a.start, start);
  assert.ok(a.score > 75);
  assert.ok(
    bestWindows(data, water, "kuha", start + 1).get(key)!.start > start,
  );
  data.hourly.cloud_cover[7] = null;
  data.hourly.cloud_cover[8] = null;
  assert.equal(bestWindows(data, water, "kuha", start).size, 0);
});
test("card is an immutable allowlisted snapshot without coordinates", () => {
  process.env.CARD_SIGNING_KEY = "x".repeat(48);
  const card = { water, fish: "kuha", start, score: 75.5 };
  const token = encodeCard({ ...card, ...{ lat: 62, lon: 24 } });
  assert.deepEqual(decodeCard(token), card);
  assert.deepEqual(
    JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString()),
    [water, "kuha", start, 75.5],
  );
  assert.equal(decodeCard(token.replace(/^./, "X")), null);
  assert.equal(decodeCard(encodeCard({ ...card, water: "geo:60,25" })), null);
  assert.ok(waterFor("pyhajarvi-kitee") && waterFor("pyhajarvi-sakyla"));
});
test("display uses Finnish time in winter and summer", () => {
  assert.match(windowLabel(start), /12[.:]00–14[.:]00/);
  assert.match(windowLabel(Date.UTC(2026, 6, 12, 10)), /13[.:]00–15[.:]00/);
});
test("one relevant offer; a missing campaign renders none", () => {
  const offer = {
    id: "a",
    title: "Viehe",
    merchant: "Kauppa",
    priority: 0,
    condition: "any",
  };
  assert.equal(chooseOffer([], 70, 2, ""), null);
  assert.equal(
    chooseOffer([{ ...offer, condition: "bright" }], 80, 2, ""),
    null,
  );
  assert.equal(
    chooseOffer(
      [offer, { ...offer, id: "b", condition: "murky" }],
      80,
      2,
      "murky",
    )?.id,
    "b",
  );
});
test("subscriptions require a known push service and both browser-generated keys", () => {
  const keys = { auth: "a".repeat(22), p256dh: "B".repeat(87) };
  assert.ok(
    validSubscription({
      endpoint: "https://fcm.googleapis.com/fcm/send/sub",
      keys,
    }),
  );
  assert.equal(
    validSubscription({ endpoint: "https://unrelated.example/path", keys }),
    false,
  );
  assert.equal(
    validSubscription({ endpoint: "https://fcm.googleapis.com/sub", keys: {} }),
    false,
  );
});
