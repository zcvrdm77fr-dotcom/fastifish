import Database from 'better-sqlite3';
import path from 'path';
import { DATA_DIR } from './paths.js';
import { hashSessionToken } from './session-token.js';

const requireExisting = process.env.REQUIRE_EXISTING_DB === '1';
export const db = new Database(path.join(DATA_DIR, 'fastfishing.db'), { fileMustExist: requireExisting });
if (requireExisting) {
  // Älä alusta uutta tietokantaa väärälle tai tyhjälle tuotantolevylle.
  const versions = db.prepare('SELECT version FROM schema_migrations ORDER BY version').pluck().all();
  if (versions.length < 9 || versions.length > 12 || versions.some((v, i) => v !== i + 1)) {
    throw new Error('Tarkista FastFishingin siirtokopio ja levyn liitos.');
  }
  // Existing data must be present before any CREATE IF NOT EXISTS statements run.
  const tables = new Set(db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").pluck().all());
  for (const name of ['users', 'sessions', 'posts', 'likes', 'comments', 'competitions',
    'competition_members', 'competition_catches', 'competition_photos', 'upload_cleanup_queue', 'rate_limits']) {
    if (!tables.has(name)) throw new Error('Puuttuva tuotantotaulu: ' + name);
  }
}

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

applyMigration(9, 'photo retention and administrator pins', () => {
  db.exec(`
    ALTER TABLE posts ADD COLUMN photo_pinned INTEGER NOT NULL DEFAULT 0 CHECK(photo_pinned IN (0,1));
    ALTER TABLE posts ADD COLUMN photo_expires INTEGER;
    ALTER TABLE competition_photos ADD COLUMN photo_pinned INTEGER NOT NULL DEFAULT 0 CHECK(photo_pinned IN (0,1));
    ALTER TABLE competition_photos ADD COLUMN photo_expires INTEGER;

    -- Expire existing pictures on their original schedule, including already overdue ones.
    UPDATE posts SET photo_expires=CAST(unixepoch(created_at,'subsec')*1000 AS INTEGER)+604800000;
    UPDATE competition_photos SET photo_expires=604800000+
      (SELECT created FROM competition_catches WHERE id=competition_photos.catch_id);

    CREATE TRIGGER post_photo_deadline AFTER INSERT ON posts
    WHEN NEW.photo_expires IS NULL
    BEGIN
      UPDATE posts SET photo_expires=CAST(COALESCE(unixepoch(NEW.created_at,'subsec'),unixepoch('subsec'))*1000 AS INTEGER)+604800000
        WHERE id=NEW.id;
    END;
    CREATE TRIGGER contest_photo_deadline AFTER INSERT ON competition_photos
    WHEN NEW.photo_expires IS NULL
    BEGIN
      UPDATE competition_photos SET photo_expires=604800000+
        (SELECT created FROM competition_catches WHERE id=NEW.catch_id)
        WHERE catch_id=NEW.catch_id;
    END;

    CREATE INDEX idx_feed_pinned ON posts(status,photo_pinned DESC,id DESC);
    CREATE INDEX idx_feed_photo_expires ON posts(photo_expires) WHERE status='published' AND photo_pinned=0;
    CREATE INDEX idx_contest_photo_expires ON competition_photos(photo_expires) WHERE photo_pinned=0;
    CREATE VIEW visible_posts AS
      SELECT * FROM posts WHERE status='published'
        AND (photo_pinned=1 OR photo_expires IS NULL OR photo_expires>unixepoch('subsec')*1000);
  `);
});

function addRecovery() {
  db.exec(`CREATE TABLE account_recovery (
    user INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    digest TEXT NOT NULL
  )`);
}

// Only new tables. Nothing in the game references posts or competition entries.
function addGame() {
  db.exec(`
    CREATE TABLE game_player (
      user INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      blocked INTEGER NOT NULL DEFAULT 0,
      book TEXT NOT NULL DEFAULT '{}',
      streak INTEGER NOT NULL DEFAULT 0,
      challenge_day TEXT,
      challenge_count INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE game_round (
      user INTEGER PRIMARY KEY REFERENCES game_player(user) ON DELETE CASCADE,
      expires INTEGER NOT NULL, state TEXT NOT NULL
    );
    CREATE INDEX game_expires ON game_round(expires);
    CREATE TABLE game_best (
      user INTEGER NOT NULL REFERENCES game_player(user) ON DELETE CASCADE,
      period TEXT NOT NULL, stamp TEXT NOT NULL, score INTEGER NOT NULL, grams INTEGER NOT NULL,
      PRIMARY KEY(user,period)
    );
    CREATE INDEX game_scores ON game_best(period,stamp,score DESC);
    CREATE INDEX game_fish ON game_best(period,stamp,grams DESC);
    CREATE TABLE game_report (
      target INTEGER NOT NULL REFERENCES game_player(user) ON DELETE CASCADE,
      reporter INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created INTEGER NOT NULL, PRIMARY KEY(target,reporter)
    );
  `);
}

// Additive and empty on upgrade. No balance is derived from historic player data.
function addInventory() {
  db.exec(`CREATE TABLE game_inventory (
    user INTEGER PRIMARY KEY REFERENCES game_player(user) ON DELETE CASCADE,
    state TEXT NOT NULL
  )`);
}

// Upgrade and validate as one transaction, including recovery after an older partial rollout.
db.transaction(() => {
  applyMigration(10, 'one-use account recovery', addRecovery);
  applyMigration(11, 'Jarijahti', addGame);
  applyMigration(12, 'Jarijahti inventory', addInventory);
  db.prepare('SELECT user,digest FROM account_recovery LIMIT 0');
  db.prepare('SELECT user,blocked,book,streak,challenge_day,challenge_count FROM game_player LIMIT 0');
  db.prepare('SELECT user,expires,state FROM game_round LIMIT 0');
  db.prepare('SELECT user,period,stamp,score,grams FROM game_best LIMIT 0');
  db.prepare('SELECT target,reporter,created FROM game_report LIMIT 0');
  db.prepare('SELECT user,state FROM game_inventory LIMIT 0');
})();
