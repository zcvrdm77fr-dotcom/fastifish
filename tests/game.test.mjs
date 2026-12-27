import test from 'node:test';
import assert from 'node:assert/strict';
import { act, update, visible, pick, dates, start } from '../backend/game-engine.js';
import { spots, starter, contents, items, boosts } from '../peli/catalog.js';
import { trade, storeCatch } from '../peli/economy.js';
import { pose } from '../peli/scene.js';
import { advance, catchTypes, eventTime, junk, ROUND, WINDOW } from '../peli/physics.js';
import { tempo, sayings } from '../peli/audio.js';

test('draws cover the entire collection and stay private until a valid strike', () => {
  const found = new Set();
  for (const [spot, info] of Object.entries(spots)) {
    const tally = {};
    for (let i = 0; i < 100; i++) {
      const value = pick((n) => (n === 100 ? i : 0), spot);
      tally[value.id] = (tally[value.id] || 0) + 1;
      found.add(value.id);
      if (value.id === 'kaksi') assert.equal(value.grams, 2000);
      if (junk(value.id)) assert.equal(value.grams, 0);
    }
    assert.deepEqual(tally, info.fish);
    assert.ok(tally[info.target]);
  }
  assert.deepEqual(found, new Set(Object.keys(catchTypes)));
  const r = start(0);
  act(r, 'cast', 50);
  assert.equal(visible(r).draw, undefined);
  assert.ok(r.bite >= 2200);
  act(r, 'strike', r.bite - 1);
  assert.equal(r.card.why, 'early');
  act(r, 'cast', r.readyAt);
  update(r, r.bite + WINDOW + 1);
  assert.equal(r.card.why, 'late');
  assert.equal(r.score, 0);
  assert.equal(eventTime(ROUND, r), 0);
  update(r, ROUND);
  assert.equal(r.phase, 'done');
  act(r, 'cast', ROUND + 10);
  assert.equal(r.phase, 'done');
});

test('both extremes lose fish, holding within green lands Jari, junk never awards points', () => {
  const r = start(0);
  function bite(t, draw) {
    act(r, 'cast', t);
    r.draw = draw;
    act(r, 'strike', r.bite);
    return r.fight.started;
  }
  const boss = { id: 'jari', grams: 16700, power: 2.1 };
  let t = bite(0, boss);
  update(r, t + 3500);
  assert.equal(r.card.why, 'slack');
  t = bite(r.readyAt, boss);
  act(r, 'hold', t + 100);
  update(r, t + 2000);
  assert.equal(r.card.why, 'snap');
  const land = (draw) => {
    let moment = bite(r.readyAt, draw),
      card;
    while (r.phase === 'fight') {
      moment += 80;
      card = update(r, moment);
      const f = r.fight;
      if (f && f.tension <= 43 && !f.held) act(r, 'hold', moment);
      if (f && f.tension >= 63 && f.held) act(r, 'release', moment);
    }
    assert.equal(card.id, draw.id);
    assert.equal(update(r, moment + 20), null);
    return card;
  };
  const first = land(boss);
  assert.equal(sayings.jari, 'Jari, sinut pittää ny tappaa!');
  assert.ok(land(boss).points > first.points);
  const total = r.score;
  assert.equal(land({ id: 'tolkki', power: 0, grams: 0 }).points, 0);
  assert.equal(r.score, total);
  assert.equal(r.combo, 0);
  assert.equal(r.maxCombo, 2);
  assert.equal(r.count, 2);
});
test('calendar is Finnish, Monday based, also across the year boundary', () => {
  assert.deepEqual(dates(Date.parse('2027-01-03T21:59Z')), {
    day: '2027-01-03',
    week: '2026-12-28',
    all: 'all'
  });
  assert.equal(dates(Date.parse('2027-01-03T22:00Z')).week, '2027-01-04');
});
test('frame sweep at 60 Hz keeps feet fixed and covers line slack, downswing, slower heavy jumps and splash', () => {
  for (const water of [440, 670, 900]) {
    const r = { phase: 'wait', cast: 0, bite: 3100 };
    const fixed = (a) => {
      for (const v of Object.values(a)) assert.ok(Number.isFinite(v));
      assert.equal(a.x, 256);
      assert.equal(a.foot, water - 55);
    };
    let top = water,
      low = water;
    for (let i = 0; i < 240; i++) {
      const a = pose({ now: (i * 1000) / 60, t: i / 60, round: r }, water);
      fixed(a);
      if (i > 145) {
        top = Math.min(top, a.by);
        low = Math.max(low, a.by);
      }
    }
    assert.ok(top < water - 6 && low > water + 24);
    let small, bend;
    for (const grams of [150, 17000]) {
      let inAir = 0,
        last = null,
        maxRise = 0;
      for (let i = 0; i < 182; i++) {
        const f = { started: 0, at: (i * 1000) / 60, grams, tension: 60, goal: 6000, progress: i * 14 };
        const a = pose({ now: f.at, t: i / 60, round: { phase: 'fight' }, fight: f }, water);
        fixed(a);
        if (a.jumpTime >= 0 && a.jumpTime < 1) inAir++;
        if (last) {
          assert.ok(Math.abs(a.jy - last.jy) < 15);
          assert.ok(Math.abs(a.jx - last.jx) < 10);
        }
        maxRise = Math.max(maxRise, water - a.jy);
        last = a;
      }
      assert.equal(last.jy, water);
      assert.ok(maxRise > 130);
      if (!small) {
        small = inAir;
        bend = last.ty;
      } else {
        assert.ok(inAir > small);
        assert.ok(last.ty > bend);
      }
    }
  }
  assert.ok(tempo('wait', 90) < tempo('fight', 15));
  assert.ok(tempo('fight', 15) < tempo('fight', 85));
  const f = {
    held: false,
    tension: 69,
    started: 0,
    at: 0,
    progress: 0,
    risk: 0,
    goal: 3500,
    power: 0,
    phase: 0
  };
  assert.deepEqual(advance({ ...f }, 320), advance(advance({ ...f }, 100), 320));
});
test('a single twitch, centred cast and a quick strike provide optional rewards', () => {
  const r = start(0);
  act(r, 'cast', 600);
  assert.equal(r.bullseye, true);
  const old = r.bite;
  act(r, 'tease', 1300);
  act(r, 'tease', 1350);
  assert.equal(r.bite, old - 750);
  act(r, 'strike', r.bite + 240);
  assert.equal(r.fight.perfect, true);
  r.fight.progress = r.fight.goal - 1;
  const card = update(r, r.fight.at + 80);
  assert.ok(card.perfect && card.bullseye);
});
test('sale, one-time trophy, ownership, equipment and permanent travel', () => {
  const p = starter(),
    r = { combo: 2, spot: 'dock' };
  const order = (action, id) => trade(p, { action, id, rev: p.rev });
  const first = { id: 'ahven', grams: 619, perfect: true, challenge: true };
  storeCatch(p, r, first);
  assert.equal(p.gold, 45);
  const next = { id: 'ahven', grams: 1200 };
  storeCatch(p, r, next);
  assert.ok(!next.trophy);
  storeCatch(p, r, { id: 'saapas', grams: 0 });
  assert.equal(contents(p.basket).count, 2);
  assert.throws(() => order('travel', 'pike'));
  assert.throws(() => order('equip', '__proto__'));
  assert.throws(() => order('sell', 'constructor'));
  assert.throws(() => trade(p, { action: 'sell', id: 'all', rev: p.rev, gold: 10000 }));
  assert.equal(order('sell', 'ahven'), first.value + next.value);
  const gold = p.gold;
  assert.throws(() => order('sell', 'all'));
  assert.equal(order('travel', 'bay'), -70);
  order('travel', 'dock');
  assert.equal(order('travel', 'bay'), 0);
  assert.equal(p.gold, gold - 70);
  p.gold = 9999;
  const base = boosts(p.gear);
  order('equip', 'woman');
  order('equip', 'polar');
  order('equip', 'crown');
  assert.deepEqual(boosts(p.gear), base);
  for (const id of ['turbo', 'steel', 'carbon']) {
    assert.equal(order('equip', id), -items[id][2]);
    assert.equal(order('equip', id), 0);
  }
  assert.equal(order('travel', 'pike'), -Math.max(...Object.values(spots).map((x) => x.price)));
  const trip = start(0, p);
  act(trip, 'cast', 50);
  act(trip, 'strike', trip.bite);
  assert.deepEqual([trip.fight.speed, trip.fight.widen, trip.fight.grace], [1.3, 8, 500]);
  assert.equal(spots[trip.spot].lure, 'Minnow Spoon');
  assert.equal(spots[trip.spot].water, 'boat');
  assert.equal(Object.values(spots).filter((s) => s.water === 'ice').length, 2);
});

test('all five waters keep the angler on the surface and ice line over the hole at 60 Hz', () => {
  for (const [spot, water] of Object.entries(spots)) {
    for (let frame = 0; frame < 372; ++frame) {
      const t = frame / 60,
        now = t * 1000;
      const round = {
        spot,
        phase: t < 2 ? 'wait' : 'fight',
        cast: 0,
        bite: 1990,
        teased: true,
        twitch: 800
      };
      const fight =
        t < 2
          ? null
          : { started: 2000, at: now, grams: 12560, tension: 60, goal: 6000, progress: now - 2000 };
      const a = pose({ now, t, round, fight }, 520);
      assert.ok(Object.values(a).every(Number.isFinite));
      assert.equal(a.x, 256);
      assert.equal(a.foot, 465 + (spot === 'pike' ? 4 * Math.sin(t * 2) : 0));
      if (water.water === 'ice' && t >= 0.63) assert.equal(a.bx, 558);
    }
  }
});
