// Shared deterministic rules. Ranked games run ONLY on the server. Practice
// uses its own clock and draw and has no import path into the ranked API.
import { advance, junk, special, ROUND, WINDOW, onTarget } from './physics.js?v=2';
import { spots, boosts, starter } from './catalog.js';
import { fail } from './economy.js';

const species = {
  sarki: [70, 480, 0],
  ahven: [150, 1550, 0.24],
  hauki: [1200, 8200, 1.2],
  kuha: [690, 5400, 0.78],
  siika: [340, 1750, 0.54],
  made: [640, 4200, 0.94],
  lohi: [2250, 11300, 1.5],
  kaksi: [2000, 2000, 1.15],
  jari: [13000, 23400, 2.1],
  kiiski: [35, 205, 0.08],
  taimen: [580, 6400, 0.93],
  rautu: [650, 4800, 0.86],
  suurhauki: [9000, 16500, 1.95],
  saapas: [0, 0, 0.1],
  tukki: [0, 0, 1],
  katiska: [0, 0, 0.44],
  tolkki: [0, 0, 0]
};
export function pick(draw, spot = 'dock') {
  let x = draw(100);
  const [id] = Object.entries(spots[spot].fish).find(([, weight]) => (x -= weight) < 0);
  const [min, max, power] = species[id];
  return { id, grams: min + draw(max - min + 1), power };
}
const local = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Helsinki',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});
export function dates(ms) {
  const day = local.format(ms),
    mon = new Date(day + 'T00:00:00Z');
  mon.setUTCDate(mon.getUTCDate() - ((mon.getUTCDay() + 6) % 7));
  return { day, week: mon.toISOString().slice(0, 10), all: 'all' };
}
export function challenge(day) {
  return 3 + (new Date(day + 'T00:00:00Z').getUTCDay() % 3);
}
export function start(now, id, pack = starter()) {
  return {
    id,
    spot: pack.spot,
    gear: { ...pack.gear },
    seq: 0,
    ends: now + ROUND,
    phase: 'ready',
    score: 0,
    grams: 0,
    count: 0,
    combo: 0,
    maxCombo: 0,
    card: null,
    readyAt: now
  };
}
export function visible(r) {
  if (!r) return null;
  const result = { ...r };
  // Keep the draw secret until a timely strike.
  delete result.draw;
  return result;
}
function lose(r, now, why) {
  r.combo = 0;
  r.phase = 'ready';
  r.readyAt = now + 520;
  r.card = { why, at: now };
  delete r.draw;
  delete r.fight;
  delete r.bite;
}
function settle(r) {
  const { id, grams } = r.draw;
  const fish = !junk(id);
  r.combo = fish ? r.combo + 1 : 0;
  r.maxCombo = Math.max(r.combo, r.maxCombo);
  const points = fish
    ? Math.round(
        (80 + Math.sqrt(grams) * 2 + (special(id) ? 220 : 0)) * (1 + 0.15 * Math.min(6, r.combo - 1))
      )
    : 0;
  r.card = { id, grams, points, at: r.fight.at, bullseye: !!r.bullseye, perfect: !!r.fight.perfect };
  r.count += fish ? 1 : 0;
  r.score += points;
  r.grams = Math.max(r.grams, grams);
  r.readyAt = r.fight.at + (grams >= 5000 || special(id) ? 1540 : 870);
  r.phase = 'ready';
  delete r.fight;
  delete r.draw;
  return r.card;
}
// Only real elapsed server time and press/release edges affect fishing.
export function update(r, now) {
  let catchCard = null;
  if (r.phase === 'wait' && now > r.bite + WINDOW) lose(r, now, 'late');
  if (r.phase === 'fight') {
    const f = advance(r.fight, Math.min(now, r.ends));
    if (f.out === 'landed') catchCard = settle(r);
    else if (f.out) lose(r, now, f.out);
  }
  if (now >= r.ends) {
    r.phase = 'done';
    delete r.draw;
    delete r.fight;
    delete r.bite;
  }
  return catchCard;
}
export function act(r, action, now, draw) {
  if (r.phase === 'done') return;
  if (action === 'finish') {
    r.phase = 'done';
    delete r.draw;
    delete r.fight;
    delete r.bite;
    return;
  }
  if (action === 'cast') {
    if (r.phase !== 'ready' || now < r.readyAt) fail('Odota, että vapa vapautuu.');
    r.draw = pick(draw, r.spot);
    r.bullseye = onTarget(now - r.readyAt);
    r.teased = false;
    r.phase = 'wait';
    r.card = null;
    r.cast = now;
    r.bite = now + 2150 + draw(1050);
  } else if (action === 'tease') {
    // One optional twitch, always leave enough warning for the strike.
    if (r.phase === 'wait' && !r.teased && now < r.bite - 650) {
      r.teased = true;
      r.twitch = now;
      r.bite = Math.max(now + 650, r.bite - 750);
    }
  } else if (action === 'strike') {
    if (r.phase !== 'wait') fail('Heitä ensin.');
    if (now < r.bite) {
      lose(r, now, 'early');
      return;
    }
    const perfect = now - r.bite <= 480;
    delete r.bite;
    const { id, power, grams } = r.draw;
    r.phase = 'fight';
    r.fight = {
      started: now,
      at: now,
      held: false,
      tension: 60,
      progress: 0,
      risk: 0,
      phase: draw(628) / 100,
      goal: 2350 + Math.round(power * 1260),
      ...boosts(r.gear || {}),
      perfect,
      power,
      id,
      grams
    };
  } else if (action === 'hold' || action === 'release') {
    if (r.phase !== 'fight' || r.fight.held === (action === 'hold')) fail('Tarkista siiman kireys.');
    r.fight.held = action === 'hold';
  } else if (action !== 'sync') fail('Tuntematon pelitoiminto.', 400);
}
