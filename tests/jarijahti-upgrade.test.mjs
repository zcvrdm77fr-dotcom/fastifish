import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { checkJarijahti } from '../scripts/check-jarijahti.mjs';

function run(command, args, env = {}, failure) {
  const result = spawnSync(command, args, {
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 15000
  });
  assert.ifError(result.error);
  if (failure) {
    assert.equal(result.status, 1);
    assert.match(result.stderr, failure);
  } else assert.equal(result.status, 0, result.stderr);
}
const verify = (action, src, dest, failure) =>
  run('python3', ['docs/oci/verify-copy.py', action, src, dest], {}, failure);
const migrate = (dir, existing = true, failure) =>
  run(
    process.execPath,
    ['backend/db.js'],
    {
      DATA_DIR: dir,
      UPLOADS_DIR: path.join(dir, 'uploads'),
      REQUIRE_EXISTING_DB: existing ? '1' : '0'
    },
    failure
  );
const open = (dir) => new Database(path.join(dir, 'fastfishing.db'), { fileMustExist: true });
const photo = 'a'.repeat(32) + '.jpg';

test('offline WAL snapshot, v9 to v12, rollback, restore, restart and content verification', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-upgrade-'));
  t.after(() => fs.rmSync(root, { force: true, recursive: true }));
  const [live, backup, trial, manifest] = ['live', 'backup', 'trial', 'manifest'].map((s) =>
    path.join(root, s)
  );
  migrate(live, true, /unable to open database file/i);
  assert.ok(!fs.existsSync(path.join(live, 'fastfishing.db')));
  migrate(live, false);
  const old = open(live);
  // Versions 10–12 only add these six tables and their indexes.
  old.exec(`
    DROP TABLE game_inventory; DROP TABLE game_report; DROP TABLE game_best;
    DROP TABLE game_round; DROP TABLE game_player; DROP TABLE account_recovery;
    DELETE FROM schema_migrations WHERE version > 9;
    PRAGMA wal_autocheckpoint = 0;
    INSERT INTO users(username,password_hash) VALUES ('Testi','digest');
    INSERT INTO sessions(token,user_id,expires_at) VALUES ('session-digest',1,'2030-01-01');
    INSERT INTO posts(user_id,status,image_path,caption,species,weight_g)
      VALUES (1,'published','${photo}','Saalis','Ahven',555);
    INSERT INTO likes(post_id,user_id) VALUES(1,1);
    INSERT INTO comments(post_id,user_id,body) VALUES(1,1,'Kala');
    INSERT INTO competitions(owner,invite,name,species,metric,created,ends)
      VALUES(1,'invite','Kisa','Ahven','weight',1,2);
    INSERT INTO competition_members VALUES(1,1);
    INSERT INTO competition_catches(competition,user,species,grams,created) VALUES(1,1,'Ahven',555,1);
    INSERT INTO competition_photos(catch_id,jpeg,photo_pinned) VALUES(1,x'ffd8ffd9',1);
    INSERT INTO rate_limits VALUES('test',2,100);
    INSERT INTO upload_cleanup_queue(image_path) VALUES('old.jpg');
  `);
  fs.writeFileSync(path.join(live, 'uploads', photo), Buffer.from('ffd8ffd9', 'hex'));
  assert.ok(fs.statSync(path.join(live, 'fastfishing.db-wal')).size > 0);
  try {
    verify('snapshot', live, backup);
  } finally {
    old.close();
  }
  verify('record', backup, manifest);
  fs.cpSync(backup, trial, { recursive: true });
  verify('check', trial, manifest);
  const bad = open(trial);
  bad.exec('CREATE TABLE game_inventory (wrong INTEGER)');
  bad.close();
  migrate(trial, true, /game_inventory already exists/);
  const restored = open(trial);
  assert.equal(restored.prepare('SELECT max(version) FROM schema_migrations').pluck().get(), 9);
  assert.equal(
    restored
      .prepare("SELECT count(*) FROM sqlite_schema WHERE name IN ('account_recovery','game_player')")
      .pluck()
      .get(),
    0
  );
  restored.exec('DROP TABLE game_inventory');
  restored.close();

  migrate(trial);
  verify('upgrade', backup, trial);
  migrate(trial);
  verify('upgrade', backup, trial);
  const upgraded = open(trial);
  assert.equal(upgraded.prepare('SELECT grams FROM competition_catches').pluck().get(), 555);
  upgraded.exec('UPDATE competition_catches SET grams=556');
  upgraded.close();
  verify('upgrade', backup, trial, /Existing data changed: competition_catches/);
  fs.writeFileSync(path.join(trial, 'uploads', photo), 'changed');
  verify('upgrade', backup, trial, /Uploads changed/);
  verify('check', backup, manifest);
  const broken = open(trial);
  broken.exec('DELETE FROM schema_migrations WHERE version=2');
  broken.close();
  migrate(trial, true, /Tarkista FastFishingin siirtokopio/);
});

test('v11 keeps existing game data and v12 never resets inventory', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-player-'));
  t.after(() => fs.rmSync(root, { force: true, recursive: true }));
  migrate(root, false);
  const old = open(root);
  old.exec(`
    DROP TABLE game_inventory;
    DELETE FROM schema_migrations WHERE version=12;
    INSERT INTO users(username,password_hash) VALUES ('Pelaaja','hash');
    INSERT INTO account_recovery VALUES(1,'digest');
    INSERT INTO game_player(user,streak) VALUES(1,7);
    INSERT INTO game_best VALUES(1,'week','w',125,999);
  `);
  old.close();
  migrate(root);
  const current = open(root);
  assert.equal(current.prepare('SELECT count(*) FROM game_inventory').pluck().get(), 0);
  current.exec(`INSERT INTO game_inventory VALUES(1,'{"gold":25}')`);
  current.close();
  migrate(root);
  const again = open(root);
  assert.equal(again.prepare('SELECT digest FROM account_recovery').pluck().get(), 'digest');
  assert.equal(again.prepare('SELECT streak FROM game_player').pluck().get(), 7);
  assert.equal(again.prepare('SELECT score FROM game_best').pluck().get(), 125);
  assert.equal(again.prepare('SELECT state FROM game_inventory').pluck().get(), '{"gold":25}');
  again.exec('DROP TABLE game_inventory');
  again.close();
  migrate(root, true, /no such table: game_inventory/);
});

test('readiness rejects old API, missing flags, failed backup and an absent or open route', async (t) => {
  const ready = {
    ok: true,
    database: true,
    cookieOnlySessions: true,
    postMetadata: true,
    competitionPhotos: true,
    game: true,
    gameInventory: true,
    schemaVersion: 12,
    backup: { failed: false }
  };
  let health = ready;
  let status = 401;
  const origin = 'http://127.0.0.1';
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.pathname === '/api/health') return Response.json(health);
    assert.equal(url.pathname, '/api/game/me');
    return new Response(null, { status });
  });
  for (const change of [
    { schemaVersion: 9 },
    { schemaVersion: undefined },
    { game: false },
    { gameInventory: undefined },
    { database: false },
    { backup: { failed: true } }
  ]) {
    health = { ...ready, ...change };
    await assert.rejects(checkJarijahti(origin), /missing/);
  }
  health = ready;
  for (status of [404, 200]) await assert.rejects(checkJarijahti(origin), /expected 401/);
  assert.equal(await checkJarijahti(origin, true), 12);
});
