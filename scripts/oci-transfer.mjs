// Temporary Railway-only entry point for the FastFishing migration.
// The receiving end accepts writes only. No database or image is served over HTTP here.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import https from 'node:https';
import { isIPv4 } from 'node:net';
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import Database from 'better-sqlite3';

process.umask(0o077);
const env = process.env;
const mode = env.FF_TRANSFER_MODE;
const target = 'api.fastfishin.com';
const tables = ['users', 'sessions', 'posts', 'likes', 'comments', 'competitions',
  'competition_members', 'competition_catches', 'competition_photos', 'schema_migrations',
  'upload_cleanup_queue', 'rate_limits'];
let phase = 'maintenance';

function check(value, code) {
  if (!value) throw Object.assign(new Error('Migration check failed'), { code });
}

async function send(name, data) {
  const file = typeof data === 'string';
  const size = file ? fs.lstatSync(data).size : data.length;
  const sha = createHash('sha256');
  if (file) {
    check(fs.lstatSync(data).isFile() && size > 0, 'INVALID_FILE');
    for await (const part of fs.createReadStream(data)) sha.update(part);
  } else sha.update(data);
  const digest = sha.digest('hex');
  for (let attempt = 0; ; attempt++) {
    try {
      await new Promise((resolve, reject) => {
        const req = https.request({
          method: 'PUT', hostname: env.FF_TRANSFER_IPV4, servername: target, rejectUnauthorized: true,
          path: '/_ff-transfer/' + mode + '/' + name, timeout: 150000,
          headers: { Host: target, Authorization: 'Bearer ' + env.FF_TRANSFER_KEY,
            'Content-Length': size, 'Content-Type': 'application/octet-stream', 'X-File-Digest': digest }
        }, res => {
          res.resume();
          if (res.statusCode === 204) resolve();
          else reject(Object.assign(new Error('Upload rejected'), { code: 'HTTP_' + res.statusCode }));
        });
        req.on('timeout', () => req.destroy(new Error('timeout')));
        req.on('error', reject);
        if (file) fs.createReadStream(data).on('error', err => req.destroy(err)).pipe(req);
        else req.end(data);
      });
      return digest;
    } catch (error) {
      if (attempt === 2) throw error;
      await wait(2000 * (attempt + 1));
    }
  }
}

async function snapshot() {
  check(['trial', 'final'].includes(mode), 'BAD_MODE');
  check(env.DATA_DIR === '/data' && env.RAILWAY_VOLUME_MOUNT_PATH === '/data' && !env.UPLOADS_DIR, 'MOUNT');
  check(isIPv4(env.FF_TRANSFER_IPV4) && /^[a-f0-9]{64}$/.test(env.FF_TRANSFER_KEY), 'TARGET');
  const root = env.DATA_DIR;
  const src = path.join(root, 'fastfishing.db');
  const uploads = path.join(root, 'uploads');
  check(fs.lstatSync(src).isFile() && fs.lstatSync(uploads).isDirectory(), 'SOURCE');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-copy-'));
  const dest = path.join(dir, 'snapshot.db');
  try {
    phase = 'snapshot';
    const db = new Database(src, { readonly: true, fileMustExist: true });
    try { await db.backup(dest); } finally { db.close(); }
    const copy = new Database(dest, { readonly: true, fileMustExist: true });
    const rows = {};
    let needed;
    try {
      check(copy.pragma('integrity_check', { simple: true }) === 'ok', 'INTEGRITY');
      check(copy.pragma('foreign_key_check').length === 0, 'FOREIGN_KEYS');
      check(copy.prepare('SELECT version FROM schema_migrations ORDER BY version').pluck().all().join(',') === '1,2,3,4,5,6,7,8,9', 'SCHEMA');
      for (const t of tables) rows[t] = copy.prepare('SELECT COUNT(*) FROM ' + t).pluck().get();
      needed = new Set(copy.prepare("SELECT image_path FROM posts WHERE status='published'").pluck().all());
      check(!copy.prepare('SELECT 1 FROM competition_photos WHERE length(jpeg)<1 LIMIT 1').get(), 'EMPTY_JPEG');
    } finally { copy.close(); }
    const files = fs.readdirSync(uploads).sort();
    for (const name of files) {
      check(/^[0-9a-f]{32}\.jpg$/.test(name) && fs.lstatSync(path.join(uploads, name)).isFile(), 'UNEXPECTED_UPLOAD');
      needed.delete(name);
    }
    check(needed.size === 0, 'MISSING_IMAGE');
    phase = 'sending';
    const dbHash = await send('fastfishing.db', dest);
    const images = createHash('sha256');
    for (const name of files) {
      const digest = await send('uploads/' + name, path.join(uploads, name));
      images.update(name + ':' + digest + '\n');
    }
    const settings = { admin: env.ADMIN_USERNAMES || '', origins: env.ALLOWED_ORIGINS || '',
      frontend: env.SERVE_FRONTEND || '', node: env.NODE_ENV || '' };
    await send('config.json', Buffer.from(JSON.stringify(settings)));
    const manifest = { version: 1, db_sha256: dbHash, rows, uploads: files.length,
      uploads_sha256: images.digest('hex') };
    await send('manifest.json', Buffer.from(JSON.stringify(manifest)));
    phase = 'complete';
    console.info('FastFishing transfer completed', mode);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

if (mode === 'trial') {
  await import('../server.js');
  await wait(5000);
} else {
  // Do not open the normal application or its scheduled writers during or after cutover.
  http.createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.url === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ maintenance: true, phase }));
    }
    if (mode === 'retired' && ['GET', 'HEAD'].includes(req.method) && ['/', '/saaliit', '/saaliit/'].includes(req.url)) {
      res.writeHead(302, { Location: 'https://fastfishin.com/#saaliit' });
      return res.end();
    }
    if (['https://fastfishin.com', 'https://www.fastfishin.com'].includes(req.headers.origin)) {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    res.writeHead(mode === 'retired' ? 410 : 503, { 'Retry-After': '60', 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'FastFishingin palvelin on vaihtumassa. Päivitä sivu hetken kuluttua.' }));
  }).listen(Number(env.PORT || 3000), '0.0.0.0');
  await wait(2500);
}
if (['trial', 'final'].includes(mode)) {
  try { await snapshot(); } catch (e) {
    phase = 'failed';
    console.error('FastFishing transfer failed', /^[A-Z0-9_]{2,48}$/.test(e.code) ? e.code : 'ERROR');
  }
}
