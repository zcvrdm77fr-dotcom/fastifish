import { randomInt, randomUUID } from 'node:crypto';
import { advance, junk, special, ROUND, WINDOW } from '../peli/physics.js';

// id, weight in the draw, minimum grams, maximum grams, resistance
const species = [
  ['sarki', 17, 70, 480, 0],
  ['ahven', 23, 150, 1550, 0.24],
  ['hauki', 12, 1200, 8200, 1.2],
  ['kuha', 11, 690, 5400, 0.78],
  ['siika', 8, 340, 1750, 0.54],
  ['made', 6, 640, 4200, 0.94],
  ['lohi', 6, 2250, 11300, 1.5],
  ['kaksi', 3, 2000, 2000, 1.15],
  ['jari', 2, 13000, 23400, 2.1],
  ['saapas', 3, 0, 0, 0.1],
  ['tukki', 3, 0, 0, 1],
  ['katiska', 3, 0, 0, 0.44],
  ['tolkki', 3, 0, 0, 0]
];
export function pick(draw = randomInt) {
  let x = draw(100);
  const [id, , min, max, power] = species.find((row) => (x -= row[1]) < 0);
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
export function start(now) {
  return {
    id: randomUUID(),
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
export function fail(message, status = 409) {
  throw Object.assign(new Error(message), { gameError: true, status });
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
  r.readyAt = now + 650;
  r.card = { why };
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
  r.card = { id, grams, points, at: r.fight.at };
  r.count += fish ? 1 : 0;
  r.score += points;
  r.grams = Math.max(r.grams, grams);
  r.readyAt = r.fight.at + (grams >= 5000 || special(id) ? 1900 : 1130);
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
export function act(r, action, now) {
  if (r.phase === 'done') return;
  if (action === 'cast') {
    if (r.phase !== 'ready' || now < r.readyAt) fail('Odota, että vapa vapautuu.');
    r.draw = pick();
    r.phase = 'wait';
    r.card = null;
    r.cast = now;
    r.bite = now + randomInt(2150, 4490);
  } else if (action === 'strike') {
    if (r.phase !== 'wait') fail('Heitä ensin.');
    if (now < r.bite) {
      lose(r, now, 'early');
      return;
    }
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
      phase: randomInt(628) / 100,
      goal: 2780 + Math.round(power * 1410),
      power,
      id,
      grams
    };
  } else if (action === 'hold' || action === 'release') {
    if (r.phase !== 'fight' || r.fight.held === (action === 'hold')) fail('Tarkista siiman kireys.');
    r.fight.held = action === 'hold';
  } else if (action !== 'sync') fail('Tuntematon pelitoiminto.', 400);
}
