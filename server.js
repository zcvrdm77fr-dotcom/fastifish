import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { attachUser } from './auth.js';
import authRouter from './auth.js';
import postsRouter from './posts.js';
import profilesRouter from './profiles.js';
import insightsRouter from './insights.js';
import { depthRouter } from './depth-proxy.js';
import { browserRequests, createRateLimiter, securityHeaders, apiCsp, pageCsp, useRateLimitStore, activeRateLimitStoreName } from './security.js';
import { createSqliteRateLimitStore } from './rate-limit-store.js';
import { isPublicAsset } from './public-assets.js';
import { UPLOADS_DIR, safeImageName } from './paths.js';
import { db } from './db.js';
import { readRuntimeConfig } from './config.js';
import { requestLogger, logInfo } from './logger.js';
import { apiNotFound, errorHandler } from './error-handler.js';
import { getBackupStatus, startBackupScheduler } from './backup.js';
import { startUploadCleanupScheduler } from './upload-cleanup.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const config = readRuntimeConfig(process.env);

// Laskurit talletetaan tietokantaan, jotta ne säilyvät uudelleenkäynnistyksen yli
// ja jakautuvat saman datalevyn jakavien prosessien kesken.
useRateLimitStore(createSqliteRateLimitStore());

const app = express();

app.set('trust proxy', process.env.RAILWAY_ENVIRONMENT_ID ? 1 : false);
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(requestLogger);

app.use('/api', apiCsp, browserRequests(config));
app.use('/uploads', apiCsp);

app.get('/api/health', (req, res) => {
  let database = true;
  let schemaVersion = 0;
  let postMetadata = false;
  try {
    db.prepare('SELECT 1 AS ok').get();
    schemaVersion = Number(db.prepare('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations').get().version || 0);
    const columns = new Set(db.prepare('PRAGMA table_info(posts)').all().map(column => column.name));
    postMetadata = ['species', 'weight_g', 'length_cm', 'catch_location', 'lure'].every(name => columns.has(name));
  } catch {
    database = false;
  }
  const backup = getBackupStatus();
  const ok = database && postMetadata && schemaVersion >= 6;
  res.status(ok ? 200 : 503).json({
    ok,
    database,
    schemaVersion,
    postMetadata,
    cookieOnlySessions: true,
    rateLimitStore: activeRateLimitStoreName(),
    backup: { running: backup.running, lastSuccessAt: backup.lastSuccessAt, failed: !!backup.lastError },
    feed: true,
    profiles: true,
    insights: true,
    depthFallback: true,
    uptimeSeconds: Math.round(process.uptime())
  });
});

const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 600,
  keyPrefix: 'api',
  message: 'Liikaa API-pyyntöjä. Yritä hetken kuluttua uudelleen.'
});
app.use('/api', apiLimiter, cookieParser(), express.json({ limit: '64kb', inflate: false }), attachUser);

app.use('/api/auth', authRouter);
app.use('/api/posts', postsRouter);
app.use('/api/profiles', profilesRouter);
app.use('/api/insights', insightsRouter);
app.use('/api/depth', depthRouter);
app.use('/api', apiNotFound);

const publishedImage = db.prepare("SELECT 1 FROM posts WHERE image_path = ? AND status = 'published' LIMIT 1");
app.get('/uploads/:name', (req, res) => {
  const name = safeImageName(req.params.name);
  if (!name || !publishedImage.get(name)) return res.status(404).end();
  res.sendFile(name, { root: UPLOADS_DIR, dotfiles: 'deny', cacheControl: false });
});
app.use('/uploads', (req, res) => res.status(404).end());

if (config.serveFrontend) {
  app.use(pageCsp);
  app.get('/saaliit', (req, res) => {
    if (req.path.endsWith('/')) return res.redirect(308, '/saaliit');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    return res.sendFile(path.join(__dirname, 'index.html'));
  });
  app.get('/tietosuoja', (req, res) => res.sendFile(path.join(__dirname, 'tietosuoja.html')));
  app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
  app.use((req, res, next) => isPublicAsset(req.path) ? next() : res.status(404).end());
  app.use(express.static(__dirname, { dotfiles: 'deny', index: false, redirect: false }));
}

app.use((req, res) => {
  return res.status(404).json({ service: 'FastFishing API', error: 'Ei löytynyt.' });
});

app.use(errorHandler);

app.listen(config.port, '0.0.0.0', () => {
  startUploadCleanupScheduler();
  startBackupScheduler();
  logInfo('server_started', {
    port: config.port,
    rateLimitStore: activeRateLimitStoreName(),
    production: config.production,
    serveFrontend: config.serveFrontend,
    allowedOrigins: config.allowedOrigins
  });
});
