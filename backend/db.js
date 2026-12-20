import Database from 'better-sqlite3';
import path from 'path';
import { DATA_DIR } from './paths.js';
import { hashSessionToken } from './session-token.js';

export const db = new Database(path.join(DATA_DIR, 'fastfishing.db'));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');
db.pragma('synchronous = NORMAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    image_path TEXT NOT NULL,
    caption TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    reject_reason TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS likes (
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (post_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user
    ON sessions(user_id);

  CREATE INDEX IF NOT EXISTS idx_posts_status_created
    ON posts(status, created_at DESC);

  CREATE INDEX IF NOT EXISTS idx_likes_post
    ON likes(post_id);

  CREATE INDEX IF NOT EXISTS idx_comments_post_created
    ON comments(post_id, created_at);
`);

function applyMigration(version, name, up) {
  const applied = db.prepare('SELECT 1 FROM schema_migrations WHERE version = ?').get(version);
  if (applied) return;

  const migrate = db.transaction(() => {
    up();
    db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)').run(version, name);
  });
  migrate();
}

applyMigration(1, 'optional post metadata', () => {
  const postColumns = new Set(
    db.prepare('PRAGMA table_info(posts)').all().map(column => column.name)
  );
  const optionalPostColumns = [
    ['species', 'TEXT'],
    ['weight_g', 'INTEGER'],
    ['length_cm', 'REAL'],
    ['catch_location', 'TEXT'],
    ['lure', 'TEXT']
  ];
  for (const [name, type] of optionalPostColumns) {
    if (!postColumns.has(name)) {
      db.exec(`ALTER TABLE posts ADD COLUMN ${name} ${type}`);
    }
  }
});

applyMigration(2, 'hash session tokens at rest', () => {
  const rows = db.prepare('SELECT token FROM sessions').all();
  const update = db.prepare('UPDATE sessions SET token = ? WHERE token = ?');
  for (const row of rows) {
    update.run(hashSessionToken(row.token), row.token);
  }
});

applyMigration(3, 'optimize published feed pagination', () => {
  db.exec('CREATE INDEX IF NOT EXISTS idx_posts_status_id ON posts(status, id DESC)');
});

applyMigration(4, 'retry failed upload cleanup', () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS upload_cleanup_queue (
      image_path TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
});

applyMigration(5, 'persist rate limit counters', () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_rate_limits_reset
      ON rate_limits(reset_at);
  `);
});

applyMigration(6, 'lookup published catch images', () => {
  db.exec(`CREATE INDEX IF NOT EXISTS idx_posts_public_image
    ON posts(image_path) WHERE status = 'published'`);
});

applyMigration(7, 'invite-only fishing competitions', () => {
  db.exec(`
    CREATE TABLE competitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      invite TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      species TEXT NOT NULL,
      metric TEXT NOT NULL CHECK(metric IN ('length','weight')),
      created INTEGER NOT NULL,
      ends INTEGER NOT NULL CHECK(ends > created)
    );
    CREATE INDEX competitions_owner ON competitions(owner, ends);
    CREATE TABLE competition_members (
      competition INTEGER NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
      user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (competition, user)
    );
    CREATE INDEX competitions_by_user ON competition_members(user, competition);
    CREATE TABLE competition_catches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      competition INTEGER NOT NULL,
      user INTEGER NOT NULL,
      species TEXT NOT NULL,
      mm INTEGER CHECK(mm BETWEEN 1 AND 5000),
      grams INTEGER CHECK(grams BETWEEN 1 AND 500000),
      post INTEGER REFERENCES posts(id) ON DELETE CASCADE,
      created INTEGER NOT NULL,
      FOREIGN KEY (competition,user) REFERENCES competition_members(competition,user) ON DELETE CASCADE,
      CHECK(mm IS NOT NULL OR grams IS NOT NULL),
      UNIQUE (competition, post)
    );
    CREATE INDEX catches_by_user ON competition_catches(competition,user);
    CREATE INDEX catches_by_post ON competition_catches(post);
  `);
});

applyMigration(8, 'private catch photos', () => {
  // One bounded, metadata-free JPEG per manual entry. Removal follows the catch.
  db.exec(`
    CREATE TABLE competition_photos (
      catch_id INTEGER PRIMARY KEY REFERENCES competition_catches(id) ON DELETE CASCADE,
      jpeg BLOB NOT NULL CHECK(length(jpeg) BETWEEN 1 AND 204800)
    )
  `);
});
