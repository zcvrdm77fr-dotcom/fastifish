import test from 'node:test';
import assert from 'node:assert/strict';
import { act, update, visible, pick, dates, start } from '../backend/game-engine.js';
import { pose } from '../peli/scene.js';
import { advance, catchTypes, eventTime, junk, ROUND, WINDOW } from '../peli/physics.js';
import { tempo, sayings } from '../peli/audio.js';

test('draws cover the entire collection and stay private until a valid strike', () => {
  const found = new Set();
  for (let i = 0; i < 100; i++) {
    const value = pick((n) => (n === 100 ? i : 0));
    found.add(value.id);
    if (value.id === 'kaksi') assert.equal(value.grams, 2000);
    if (junk(value.id)) assert.equal(value.grams, 0);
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
