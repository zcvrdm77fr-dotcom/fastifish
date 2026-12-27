import express from 'express';
import { db } from './db.js';
import { requireAuth } from './auth.js';
import { unsuitableName } from './wordlist.js';
import { createRateLimiter } from './security.js';
import { dates, challenge, start, visible, act, update, fail } from './game-engine.js';
import { starter } from '../peli/catalog.js';
import { storeCatch, trade } from '../peli/economy.js';
import { junk, ROUND } from '../peli/physics.js';

const router = express.Router();
const run = (q, ...args) => db.prepare(q).run(...args);
const one = (q, ...args) => db.prepare(q).get(...args);
const all = (q, ...args) => db.prepare(q).all(...args);
const throttle = (name, max, windowMs = 60000) =>
  createRateLimiter({ keyPrefix: 'jarijahti-' + name, max, windowMs, byUser: true });
router.use(requireAuth, throttle('actions', 125));
function prune() {
  const now = Date.now();
  run('DELETE FROM game_round WHERE expires<?', now - 300000);
  run(
    "DELETE FROM game_best WHERE (period='day' AND stamp<?) OR (period='week' AND stamp<?)",
    dates(now).day,
    dates(now).week
  );
  run('DELETE FROM game_report WHERE created<?', now - 30 * 86400000);
}
prune();
setInterval(() => {
  try {
    prune();
  } catch (e) {
    console.error('Pelin siivous viivästyi', e.code);
  }
}, 3600000).unref();
function route(fn) {
  const operation = db.transaction(fn);
  return (req, res, next) => {
    try {
      const body = req.body || {};
      if (typeof body !== 'object' || Array.isArray(body)) fail('Tarkista pyyntö.', 400);
      res.json(operation.immediate(req.user, body, req.query, Date.now()));
    } catch (e) {
      if (!e.gameError) return next(e);
      res.status(e.status).json({ error: e.message });
    }
  };
}
function player(uid) {
  const row = one('SELECT * FROM game_player WHERE user=?', uid);
  if (row?.blocked) fail('Nimimerkkisi on poistettu pelistä. Ota yhteys ylläpitoon.', 403);
  if (row) {
    const saved = one('SELECT state FROM game_inventory WHERE user=?', uid);
    row.pack = saved ? JSON.parse(saved.state) : starter();
  }
  return row;
}
function requirePlayer(user) {
  if (unsuitableName(user.username)) fail('Nimimerkki ei sovellu peliin. Ota yhteys ylläpitoon.', 403);
  const p = player(user.id);
  if (!p) fail('Vahvista ensin pelin ikäraja.', 403);
  return p;
}
function roundFor(user) {
  const row = one('SELECT state FROM game_round WHERE user=?', user);
  return row ? JSON.parse(row.state) : null;
}
function save(uid, r) {
  run(
    'INSERT OR REPLACE INTO game_round(user,expires,state) VALUES(?,?,?)',
    uid,
    r.ends,
    JSON.stringify(r)
  );
}
function storePack(p) {
  run(
    'INSERT INTO game_inventory(user,state) VALUES(?,?) ON CONFLICT(user) DO UPDATE SET state=excluded.state',
    p.user,
    JSON.stringify(p.pack)
  );
}
function progress(p, now) {
  const day = dates(now).day;
  const best = one("SELECT score,grams FROM game_best WHERE user=? AND period='all'", p.user);
  return {
    pack: p.pack,
    book: JSON.parse(p.book),
    streak: p.streak,
    challengeDay: day,
    goal: challenge(day),
    today: day === p.challenge_day ? p.challenge_count : 0,
    record: best?.score || 0,
    biggest: best?.grams || 0
  };
}
function land(p, r, card) {
  const book = JSON.parse(p.book);
  const best = one("SELECT score,grams FROM game_best WHERE user=? AND period='all'", p.user);
  const fish = !junk(card.id);
  card.record = fish && !!best && card.grams > best.grams;
  card.first = !book[card.id];
  book[card.id] = Math.max(book[card.id] || 0, card.grams || 1);
  const keys = dates(card.at);
  p.book = JSON.stringify(book);
  p.streak = Math.max(p.streak, r.combo);
  if (p.challenge_day !== keys.day) {
    p.challenge_day = keys.day;
    p.challenge_count = 0;
  }
  if (fish) {
    p.challenge_count++;
    card.challenge = p.challenge_count === challenge(keys.day);
  }
  run(
    'UPDATE game_player SET book=?,streak=?,challenge_day=?,challenge_count=? WHERE user=?',
    p.book,
    p.streak,
    p.challenge_day,
    p.challenge_count,
    p.user
  );
  if (!fish) return;
  storeCatch(p.pack, r, card);
  storePack(p);
  // One row per person and period. Count a round against its starting day,
  // even when a player casts just before midnight in Helsinki.
  for (const [period, stamp] of Object.entries(dates(r.ends - ROUND))) {
    run(
      `INSERT INTO game_best(user,period,stamp,score,grams) VALUES(?,?,?,?,?)
      ON CONFLICT(user,period) DO UPDATE SET stamp=excluded.stamp,
      score=CASE WHEN stamp=excluded.stamp THEN max(score,excluded.score) ELSE excluded.score END,
      grams=CASE WHEN stamp=excluded.stamp THEN max(grams,excluded.grams) ELSE excluded.grams END`,
      p.user,
      period,
      stamp,
      r.score,
      r.grams
    );
  }
}
function refresh(p, r, now) {
  const card = update(r, now);
  if (card) land(p, r, card);
  return !!card;
}
router.get(
  '/me',
  route((user, b, q, now) => {
    const p = player(user.id);
    const r = roundFor(user.id);
    return {
      joined: !!p,
      username: user.username,
      admin: user.isAdmin,
      now,
      round: r && r.phase !== 'done' && r.ends > now ? visible(r) : null,
      stats: p ? progress(p, now) : null
    };
  })
);
router.post(
  '/join',
  throttle('join', 5),
  route((user, body, q, now) => {
    if (body.age13 !== true) fail('Peli on tarkoitettu vähintään 13-vuotiaille.', 400);
    if (unsuitableName(user.username)) fail('Nimimerkki ei sovellu peliin.', 403);
    run('INSERT OR IGNORE INTO game_player(user) VALUES(?)', user.id);
    return { stats: progress(requirePlayer(user), now) };
  })
);
router.post(
  '/start',
  throttle('start', 8),
  route((user, b, q, now) => {
    const p = requirePlayer(user);
    let r = roundFor(user.id);
    if (r) refresh(p, r, now);
    if (!r || r.phase === 'done') r = start(now, p.pack);
    save(user.id, r);
    return { now, round: visible(r), stats: progress(p, now) };
  })
);
router.post(
  '/action',
  route((user, body, q, now) => {
    if (!['cast', 'finish', 'tease', 'strike', 'hold', 'release', 'sync'].includes(body.action))
      fail('Tuntematon pelitoiminto.', 400);
    if (Object.keys(body).some((k) => !['round', 'seq', 'action'].includes(k)))
      fail('Peli hyväksyy vain ohjauskomentoja.', 400);
    const p = requirePlayer(user),
      r = roundFor(user.id);
    if (!r || r.id !== body.round) fail('Tämä kierros ei ole enää käynnissä.');
    if (body.seq !== r.seq) fail('Pelitilanne on päivittynyt.');
    const before = r.phase;
    const landed = refresh(p, r, now);
    // A release can arrive after a landing. Never roll back a server-confirmed catch.
    if (before === r.phase || body.action === 'finish') act(r, body.action, now);
    r.seq++;
    save(user.id, r);
    return {
      now,
      round: visible(r),
      ...(landed || r.phase === 'done' ? { stats: progress(p, now) } : {})
    };
  })
);
router.post(
  '/trade',
  throttle('trade', 40),
  route((user, body, q, now) => {
    const p = requirePlayer(user);
    const r = roundFor(user.id);
    if (r && r.ends > now && r.phase !== 'done') fail('Pelaa ensin kierros loppuun.');
    const delta = trade(p.pack, body);
    storePack(p);
    return { stats: progress(p, now), delta };
  })
);
router.get(
  '/board',
  route((user, b, q, now) => {
    requirePlayer(user);
    const period = q.period || 'day',
      metric = q.metric || 'score';
    if (!['day', 'week', 'all'].includes(period) || !['score', 'grams'].includes(metric))
      fail('Tarkista lista.', 400);
    const rows = all(
      `WITH ranked AS (
    SELECT u.username AS name,b.${metric} AS value,
      rank() OVER(ORDER BY b.${metric} DESC) AS position
    FROM game_best b JOIN users u ON u.id=b.user JOIN game_player p ON p.user=b.user
    WHERE b.period=? AND b.stamp=? AND p.blocked=0
  ) SELECT name,value,position FROM ranked ORDER BY position,name COLLATE NOCASE LIMIT 20`,
      period,
      dates(now)[period]
    );
    const mine = one(
      `SELECT ${metric} AS value FROM game_best WHERE user=? AND period=? AND stamp=?`,
      user.id,
      period,
      dates(now)[period]
    );
    if (mine)
      mine.position = one(
        `SELECT 1+count(*) AS n FROM game_best WHERE period=? AND stamp=? AND ${metric}>?`,
        period,
        dates(now)[period],
        mine.value
      ).n;
    return { rows, mine: mine || null };
  })
);
router.post(
  '/report',
  throttle('report', 6, 3600000),
  route((user, body, q, now) => {
    requirePlayer(user);
    if (typeof body.name !== 'string') fail('Valitse nimimerkki.', 400);
    const target = one(
      'SELECT u.id FROM users u JOIN game_best b ON u.id=b.user WHERE u.username=?',
      body.name
    );
    if (!target || target.id === user.id) fail('Tarkista ilmoitettava nimimerkki.', 400);
    run(
      'INSERT OR IGNORE INTO game_report(target,reporter,created) VALUES(?,?,?)',
      target.id,
      user.id,
      now
    );
    return { ok: true };
  })
);
router.get(
  '/reports',
  route((user) => {
    if (!user.isAdmin) fail('Vain ylläpidolle.', 403);
    return {
      rows: all(`SELECT u.username AS name,count(*) AS reports FROM game_report r
     JOIN users u ON r.target=u.id GROUP BY r.target ORDER BY reports DESC LIMIT 50`)
    };
  })
);
router.post(
  '/moderate',
  throttle('moderate', 20),
  route((user, body) => {
    if (!user.isAdmin) fail('Vain ylläpidolle.', 403);
    if (typeof body.name !== 'string' || !['dismiss', 'remove'].includes(body.action))
      fail('Valitse toimenpide.', 400);
    const target = one(
      'SELECT u.id FROM users u JOIN game_report r ON r.target=u.id WHERE u.username=?',
      body.name
    );
    if (!target || target.id === user.id) fail('Ilmoitus ei ole käsiteltävissä.');
    if (body.action === 'remove') {
      run('DELETE FROM game_best WHERE user=?', target.id);
      run('DELETE FROM game_round WHERE user=?', target.id);
      run('UPDATE game_player SET blocked=1 WHERE user=?', target.id);
    }
    run('DELETE FROM game_report WHERE target=?', target.id);
    return { ok: true };
  })
);
export default router;
