import express from 'express';
import bcrypt from 'bcryptjs';
import { db } from './db.js';
import { moderateUsername, ModerationUnavailableError } from './moderation.js';
import { createRateLimiter } from './security.js';
import { createSessionToken, hashSessionToken } from './session-token.js';
import { asyncHandler } from './async-handler.js';

const SESSION_COOKIE = 'ff_session';
const SESSION_DAYS = 30;
const USERNAME_RE = /^[a-zA-Z0-9äöåÄÖÅ_-]{3,20}$/;
const SESSION_TOKEN_RE = /^[a-f0-9]{64}$/i;

const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'ylläpito', 'yllapito', 'moderaattori', 'moderator',
  'fastfishing', 'fastfishin', 'fastfish', 'fasti', 'root', 'system', 'tuki', 'support'
]);

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'login',
  message: 'Liikaa kirjautumisyrityksiä. Yritä 15 minuutin kuluttua uudelleen.'
});

const signupLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 8,
  keyPrefix: 'signup',
  message: 'Liikaa rekisteröitymisyrityksiä. Yritä myöhemmin uudelleen.'
});

function cleanupSessions(userId = null){
  db.prepare("DELETE FROM sessions WHERE julianday(expires_at) <= julianday('now')").run();
  if (userId) {
    const extra = db.prepare(`
      SELECT token FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT -1 OFFSET 4
    `).all(userId);
    const del = db.prepare('DELETE FROM sessions WHERE token = ?');
    const tx = db.transaction(rows => rows.forEach(row => del.run(row.token)));
    tx(extra);
  }
}

function createSession(userId){
  cleanupSessions(userId);
  const token = createSessionToken();
  const tokenDigest = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(tokenDigest, userId, expiresAt);
  return { token, expiresAt };
}

function sessionCookie(req) {
  if (req.partitionedSession) {
    return {
      name: '__Host-ff_feed',
      options: { path: '/', httpOnly: true, secure: true, sameSite: 'none', partitioned: true }
    };
  }
  return {
    name: SESSION_COOKIE,
    options: { path: '/', httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' }
  };
}

function setSessionCookie(res, token, expiresAt){
  const { name, options } = sessionCookie(res.req);
  res.cookie(name, token, { ...options, expires: new Date(expiresAt) });
}

function clearSessionCookie(res){
  const { name, options } = sessionCookie(res.req);
  res.clearCookie(name, options);
}

function readSessionToken(req){
  const cookieToken = req.cookies?.[sessionCookie(req).name];
  return typeof cookieToken === 'string' && SESSION_TOKEN_RE.test(cookieToken) ? cookieToken : null;
}

// Vain käynnistyshetkellä olemassa olevat tilit voivat saada ylläpito-oikeudet.
// Nimivaraus koskee myös tulevia tunnuksia ja kaikkia kirjainkokoja.
const adminNames = (process.env.ADMIN_USERNAMES || '').split(',').map(s => s.trim()).filter(Boolean);
const adminIds = new Set();
const lookup = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE');
for (const name of adminNames) {
  RESERVED_USERNAMES.add(name.toLowerCase());
  const account = lookup.get(name);
  if (account) adminIds.add(account.id);
}
const dummyHash = bcrypt.hash(createSessionToken(), 10);

export function attachUser(req, res, next){
  const token = readSessionToken(req);
  if (!token) return next();
  const tokenDigest = hashSessionToken(token);
  const row = db.prepare(`
    SELECT users.id as id, users.username as username, sessions.expires_at as expires_at
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token = ?
  `).get(tokenDigest);
  if (row && new Date(row.expires_at) > new Date()) {
    req.user = { id: row.id, username: row.username, isAdmin: adminIds.has(row.id) };
  } else if (row) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(tokenDigest);
  }
  next();
}

export function requireAuth(req, res, next){
  if (!req.user) return res.status(401).json({ error: 'Kirjaudu sisään jatkaaksesi.' });
  next();
}

const router = express.Router();

router.post('/signup', signupLimiter, asyncHandler(async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || !USERNAME_RE.test(username)) {
    return res.status(400).json({ error: 'Käyttäjänimen tulee olla 3-20 merkkiä (kirjaimet, numerot, - ja _).' });
  }
  if (RESERVED_USERNAMES.has(username.toLowerCase())) {
    return res.status(400).json({ error: 'Tämä käyttäjänimi on varattu.' });
  }
  if (typeof password !== 'string' || password.length < 8 || bcrypt.truncates(password)) {
    return res.status(400).json({ error: 'Salasanassa pitää olla vähintään 8 merkkiä ja enintään 72 tavua.' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(username);
  if (existing) return res.status(409).json({ error: 'Käyttäjänimi on jo varattu.' });

  try {
    const modResult = await moderateUsername(username);
    if (!modResult.allowed) return res.status(400).json({ error: modResult.reason || 'Käyttäjänimeä ei voi käyttää.' });
  } catch (e) {
    if (e instanceof ModerationUnavailableError) {
      return res.status(503).json({ error: 'Sisällöntarkistus ei ole juuri nyt käytettävissä. Yritä hetken kuluttua uudelleen.' });
    }
    throw e;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const info = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?) ON CONFLICT(username) DO NOTHING').run(username, passwordHash);
  if (!info.changes) return res.status(409).json({ error: 'Käyttäjänimi on jo varattu.' });
  const { token, expiresAt } = createSession(info.lastInsertRowid);
  setSessionCookie(res, token, expiresAt);
  res.json({ username, expiresAt });
}));

router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || username.length > 100 || password.length > 100) {
    return res.status(400).json({ error: 'Anna käyttäjänimi ja salasana.' });
  }
  const user = db.prepare('SELECT id, username, password_hash FROM users WHERE username = ? COLLATE NOCASE').get(username);
  const ok = await bcrypt.compare(password, user?.password_hash ?? await dummyHash);
  if (!user || !ok) return res.status(401).json({ error: 'Väärä käyttäjänimi tai salasana.' });
  const { token, expiresAt } = createSession(user.id);
  setSessionCookie(res, token, expiresAt);
  res.json({ username: user.username, expiresAt });
}));

router.post('/logout', (req, res) => {
  const token = readSessionToken(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(hashSessionToken(token));
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.post('/logout-all', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user.id);
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  res.json({ user: req.user || null });
});

export default router;
