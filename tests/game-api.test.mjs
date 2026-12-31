import test from 'node:test';
import { checkJarijahti } from '../scripts/check-jarijahti.mjs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import os from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import { createSessionToken, hashSessionToken } from '../backend/session-token.js';

test(
  'game and feed share sessions, never catches, input is ordered and only admins moderate',
  { timeout: 30000 },
  async (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-game-'));
    process.env.DATA_DIR = dir;
    process.env.UPLOADS_DIR = path.join(dir, 'uploads');
    const { db } = await import('../backend/db.js');
    const token = createSessionToken();
    db.exec("INSERT INTO users(username,password_hash) VALUES ('Koetarkastaja','-')");
    db.prepare(
      "INSERT INTO sessions(token,user_id,expires_at) VALUES (?,1,datetime('now','+1 day'))"
    ).run(hashSessionToken(token));
    const server = net.createServer().listen(0, '127.0.0.1');
    await once(server, 'listening');
    const port = server.address().port;
    await new Promise((resolve) => server.close(resolve));
    const root = 'http://127.0.0.1:' + port;
    const app = spawn(process.execPath, ['--import', './tests/fixtures/image-checks.mjs', 'server.js'], {
      env: {
        ...process.env,
        NODE_ENV: 'test',
        SERVE_FRONTEND: '1',
        ALLOWED_ORIGINS: root,
        PORT: String(port),
        ADMIN_USERNAMES: 'Koetarkastaja'
      },
      stdio: 'ignore'
    });
    t.after(async () => {
      if (app.exitCode === null && app.signalCode === null) {
        const done = once(app, 'exit');
        app.kill();
        await done;
      }
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    });
    let health;
    for (let i = 0; i < 120 && !health; i++) {
      await wait(75);
      health = await fetch(root + '/api/health')
        .then((r) => r.json())
        .catch(() => null);
    }
    assert.equal(health?.game, true);
    assert.equal(health?.gameInventory, true);
    assert.equal(await checkJarijahti(root), 12);
    const admin = 'ff_session=' + token;
    const call = async (cookie, endpoint, body, status = 200) => {
      const res = await fetch(root + '/api/' + endpoint, {
        method: body ? 'POST' : 'GET',
        headers: {
          Origin: root,
          Cookie: cookie,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      const json = await res.json();
      assert.equal(res.status, status, endpoint + ' ' + (json.error || ''));
      return { ...json, cookie: res.headers.get('set-cookie')?.split(';')[0] };
    };
    const u = { username: 'Koekala', password: 'test-password-17' };
    await call('', 'game/start', {}, 401);
    await call('', 'auth/signup', { ...u, username: 'Testip4ska' }, 400);
    const a = await call('', 'auth/signup', { ...u, recovery: true });
    const b = await call('', 'auth/signup', { ...u, username: 'Kalastaja' });
    assert.ok(a.recovery);
    assert.equal(
      db.prepare('SELECT digest FROM account_recovery').get().digest,
      hashSessionToken(a.recovery.replaceAll('-', ''))
    );
    await call(a.cookie, 'game/start', {}, 403);
    await call(a.cookie, 'game/join', { age13: false }, 400);
    for (const cookie of [a.cookie, b.cookie, admin]) await call(cookie, 'game/join', { age13: true });
    const request = { action: 'equip', id: 'woman', rev: 0 };
    await call('', 'game/trade', request, 401);
    await call(a.cookie, 'game/trade', { ...request, id: 'turbo' }, 409);
    await call(a.cookie, 'game/trade', { ...request, gold: 9000 }, 400);
    const chosen = await call(a.cookie, 'game/trade', request);
    assert.equal(chosen.stats.pack.gear.body, 'woman');
    await call(a.cookie, 'game/trade', request, 409);
    const { round: r } = await call(a.cookie, 'game/start', {});
    assert.deepEqual((await call(a.cookie, 'game/start', {})).round, r);
    assert.equal(r.gear.body, 'woman');
    await call(a.cookie, 'game/trade', { ...request, id: 'man', rev: 1 }, 409);
    const cast = { action: 'cast', round: r.id, seq: 0 };
    await call(a.cookie, 'game/action', { ...cast, score: 4000 }, 400);
    await call(b.cookie, 'game/action', cast, 409);
    const { round: waiting } = await call(a.cookie, 'game/action', cast);
    assert.ok(!('draw' in waiting));
    await call(a.cookie, 'game/action', cast, 409);
    const { round: lost } = await call(a.cookie, 'game/action', { ...cast, seq: 1, action: 'strike' });
    assert.equal(lost.card.why, 'early');
    // Prepare a private, already hooked fish a few milliseconds short of landing.
    // Only the test process writes this fixture. There is no clock override in the API.
    const now = Date.now();
    const draw = { id: 'jari', grams: 15861, power: 2.1 };
    const id = db.prepare('SELECT id FROM users WHERE username=?').get(u.username).id;
    const hooked = {
      ...lost,
      phase: 'fight',
      card: null,
      draw,
      fight: {
        ...draw,
        tension: 46,
        held: true,
        goal: 5700,
        progress: 5699,
        at: now - 50,
        started: now - 6000,
        risk: 0,
        phase: 0
      }
    };
    db.prepare('UPDATE game_round SET state=? WHERE user=?').run(JSON.stringify(hooked), id);
    const landed = await call(a.cookie, 'game/action', { ...cast, seq: 2, action: 'sync' });
    assert.ok(landed.round.score > 0);
    assert.equal(landed.stats.book.jari, 15861);
    assert.equal(landed.stats.today, 1);
    await call(a.cookie, 'game/action', { ...cast, seq: 2, action: 'sync' }, 409);
    assert.equal((await call('', 'posts')).posts.length, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM competition_catches').get().n, 0);
    for (const period of ['day', 'week', 'all'])
      for (const metric of ['score', 'grams']) {
        const board = await call(a.cookie, 'game/board?period=' + period + '&metric=' + metric);
        assert.equal(board.mine.position, 1);
        assert.deepEqual(board.rows, [
          { name: u.username, value: metric === 'grams' ? 15861 : landed.round.score, position: 1 }
        ]);
      }
    const sale = { action: 'sell', id: 'all', rev: landed.stats.pack.rev };
    assert.equal(landed.stats.pack.basket.jari.count, 1);
    await call(a.cookie, 'game/trade', sale, 409);
    const finished = await call(a.cookie, 'game/action', { ...cast, seq: 3, action: 'finish' });
    assert.equal(finished.round.phase, 'done');
    assert.equal((await call(a.cookie, 'game/me')).round, null);
    assert.equal(finished.stats.pack.basket.jari.count, 1);
    const sold = await call(a.cookie, 'game/trade', sale);
    assert.equal(sold.delta, landed.round.card.value);
    assert.equal(sold.stats.pack.gold, sold.delta);
    assert.deepEqual(sold.stats.pack.basket, {});
    await call(a.cookie, 'game/trade', sale, 409);
    const travel = await call(a.cookie, 'game/trade', {
      action: 'travel',
      id: 'bay',
      rev: sold.stats.pack.rev
    });
    assert.equal(travel.delta, -70);
    assert.equal(
      (await call(a.cookie, 'game/start', { spot: 'pike', gear: { reel: 'turbo' } })).round.spot,
      'bay'
    );
    assert.equal((await call(b.cookie, 'game/me')).stats.pack.gold, 0);
    // Players beyond the first page still see their own rank and value.
    const addUser = db.prepare("INSERT INTO users(username,password_hash) VALUES (?,'-')");
    const addPlayer = db.prepare('INSERT INTO game_player(user) VALUES (?)');
    const addBest = db.prepare(
      "INSERT INTO game_best(user,period,stamp,score,grams) VALUES(?,'all','all',?,?)"
    );
    for (let i = 0; i < 21; i++) {
      const uid = addUser.run('Taulutesti' + i).lastInsertRowid;
      addPlayer.run(uid);
      addBest.run(uid, landed.round.score + 100 + i, 1000);
    }
    const overall = await call(a.cookie, 'game/board?period=all&metric=score');
    assert.equal(overall.rows.length, 20);
    assert.equal(overall.mine.position, 22);
    assert.equal((await call(a.cookie, 'game/board?period=all&metric=grams')).mine.position, 1);
    await call(b.cookie, 'game/board?metric=otherwise', undefined, 400);
    await call(b.cookie, 'game/moderate', { name: u.username, action: 'remove' }, 403);
    for (let i = 0; i < 6; i++) await call(b.cookie, 'game/report', { name: u.username });
    await call(b.cookie, 'game/report', { name: u.username }, 429);
    assert.deepEqual((await call(admin, 'game/reports')).rows, [{ name: u.username, reports: 1 }]);
    await call(admin, 'game/moderate', { name: u.username, action: 'remove' });
    await call(a.cookie, 'game/me', undefined, 403);
    assert.deepEqual((await call(b.cookie, 'game/board')).rows, []);
    const reset = { username: u.username, code: a.recovery, password: 'new-test-password' };
    const rotated = await call('', 'auth/reset', reset);
    assert.notEqual(rotated.recovery, a.recovery);
    await call('', 'auth/reset', reset, 400);
    assert.equal((await call(a.cookie, 'auth/me')).user, null);
    const next = await call('', 'auth/login', reset);
    const name = '8'.repeat(32) + '.jpg';
    fs.writeFileSync(path.join(dir, 'uploads', name), 'fixture');
    db.prepare("INSERT INTO posts(user_id,status,image_path) VALUES (?,'published',?)").run(id, name);
    db.prepare("INSERT INTO competitions VALUES(1,?,'abc','Lake','Hauki','length',1,2)").run(id);
    const remove = { password: reset.password, confirm: true };
    await call(next.cookie, 'auth/delete', { ...remove, confirm: false }, 400);
    await call(next.cookie, 'auth/delete', remove, 409);
    assert.equal(db.prepare('SELECT count(*) AS n FROM posts WHERE user_id=?').get(id).n, 1);
    db.prepare('DELETE FROM competitions WHERE owner=?').run(id);
    await call(next.cookie, 'auth/delete', remove);
    for (const table of [
      'game_player',
      'game_best',
      'game_round',
      'game_inventory',
      'account_recovery'
    ]) {
      assert.equal(db.prepare('SELECT count(*) AS n FROM ' + table + ' WHERE user=?').get(id).n, 0);
    }
    assert.equal((await call(next.cookie, 'auth/me')).user, null);
    assert.equal(fs.existsSync(path.join(dir, 'uploads', name)), false);
    assert.equal(
      db.prepare('SELECT count(*) AS n FROM rate_limits WHERE key GLOB ?').get('jarijahti-*:u' + id).n,
      0
    );
    assert.deepEqual(db.pragma('foreign_key_check'), []);
  }
);
