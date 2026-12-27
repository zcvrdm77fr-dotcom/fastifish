import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import { hashSessionToken } from '../backend/session-token.js';

test('legacy plaintext session is migrated to a digest', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fastfishing-db-'));
  const dbPath = path.join(dataDir, 'fastfishing.db');
  const legacy = new Database(dbPath);
  const rawToken = 'b'.repeat(64);

  legacy.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL
    );
  `);
  legacy.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run('migration-user', 'unused');
  legacy.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, 1, ?)')
    .run(rawToken, new Date(Date.now() + 86400000).toISOString());
  legacy.close();

  process.env.DATA_DIR = dataDir;
  const { db } = await import(`../backend/db.js?migration-test=${Date.now()}`);

  const stored = db.prepare('SELECT token FROM sessions WHERE user_id = 1').get();
  assert.equal(stored.token, hashSessionToken(rawToken));
  assert.notEqual(stored.token, rawToken);
  assert.deepEqual(
    db.prepare('SELECT version FROM schema_migrations ORDER BY version').all().map(row => row.version),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  );
  assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = 'idx_posts_public_image'").get());
  // Migraatio 5 luo pysyvän rate limit -taulun, jotta laskurit eivät nollaudu deployssa.
  assert.ok(
    db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'rate_limits'").get(),
    'rate_limits-taulua ei luotu'
  );
  assert.deepEqual(
    db.prepare('PRAGMA table_info(rate_limits)').all().map(column => column.name).sort(),
    ['count', 'key', 'reset_at']
  );
  // Migraatiot 7 ja 8 lisäävät tyhjät kisataulut myös vanhaan Saaliit-tietokantaan.
  for (const table of ['competitions', 'competition_members', 'competition_catches', 'competition_photos']) {
    assert.equal(db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n, 0);
  }
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  assert.equal(db.pragma('busy_timeout', { simple: true }), 5000);

  db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});
