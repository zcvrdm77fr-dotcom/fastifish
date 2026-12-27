import { items, spots, contents } from './catalog.js';
import { junk } from './physics.js?v=2';

export function fail(message, status = 409) {
  throw Object.assign(new Error(message), { gameError: true, status });
}
const price = {
  kiiski: 6,
  sarki: 7,
  ahven: 10,
  siika: 15,
  hauki: 18,
  kuha: 20,
  made: 22,
  taimen: 28,
  lohi: 32,
  rautu: 36,
  kaksi: 58,
  suurhauki: 62,
  jari: 110
};
export const DAILY = 25,
  TROPHY = 20;
// A landing is applied once, inside the same transaction as the round sequence.
// Store aggregates only. Selling a species never removes its book entry.
export function storeCatch(pack, r, card) {
  const { id, grams } = card;
  if (junk(id)) return;
  const bonus = (card.bullseye ? 5 : 0) + (card.perfect ? 5 : 0) + Math.min(10, (r.combo - 1) * 2);
  card.value = price[id] + Math.round(grams / 300) + bonus;
  const pile = (pack.basket[id] ??= { count: 0, grams: 0, value: 0 });
  pile.count++;
  pile.grams += grams;
  pile.value += card.value;
  const spot = r.spot || 'dock';
  card.trophy = spots[spot].target === id && !pack.trophies.includes(spot);
  if (card.trophy) pack.trophies.push(spot);
  card.reward = (card.challenge ? DAILY : 0) + (card.trophy ? TROPHY : 0);
  pack.gold += card.reward;
  pack.rev++;
}
export function trade(pack, body) {
  const { action, id, rev } = body;
  if (
    typeof id !== 'string' ||
    !Number.isSafeInteger(rev) ||
    Object.keys(body).some((k) => !['action', 'id', 'rev'].includes(k))
  )
    fail('Tarkista valinta.', 400);
  if (rev !== pack.rev) fail('Tavarat ovat muuttuneet. Päivitä peli.');
  let delta = 0;
  switch (action) {
    case 'sell': {
      const pile =
        id === 'all' ? contents(pack.basket) : Object.hasOwn(pack.basket, id) && pack.basket[id];
      if (!pile?.count) fail('Sumppu on jo tyhjä.');
      delta = pile.value;
      if (id === 'all') pack.basket = {};
      else delete pack.basket[id];
      break;
    }
    case 'travel':
      if (!Object.hasOwn(spots, id)) fail('Valitse paikka.', 400);
      if (!pack.open.includes(id)) {
        delta = -spots[id].price;
        if (pack.gold + delta < 0) fail('Kulta ei vielä riitä.');
        pack.open.push(id);
      }
      pack.spot = id;
      break;
    case 'equip': {
      if (!Object.hasOwn(items, id)) fail('Valitse varuste.', 400);
      const [slot, , cost] = items[id];
      if (!pack.owned.includes(id)) {
        if (pack.gold < cost) fail('Kulta ei vielä riitä.');
        delta = -cost;
        pack.owned.push(id);
      }
      pack.gear[slot] = id;
      break;
    }
    default:
      fail('Tuntematon valinta.', 400);
  }
  pack.gold += delta;
  pack.rev++;
  return delta;
}
