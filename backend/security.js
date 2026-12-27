import { isIPv6 } from 'node:net';
import { readFileSync } from 'node:fs';
import { publicPages } from './public-assets.js';
import { API_CSP, MODEL_WORKER_CSP, PAGE_CSP_HEADER, pageHeader } from './csp.js';
import { logError } from './logger.js';

// Rate limit -laskurit haetaan varastosta pyyntökohtaisesti, jotta palvelin voi
// vaihtaa muistivaraston pysyvään SQLite-varastoon käynnistyksessä.
export function createMemoryRateLimitStore() {
  const buckets = new Map();

  return {
    name: 'memory',
    hit(key, windowMs, now) {
      let bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + windowMs };
        buckets.set(key, bucket);
      }
      bucket.count += 1;

      // Kevyt siivous estää mapin kasvamisen rajatta pitkäikäisessä prosessissa.
      if (buckets.size > 5000 && Math.random() < 0.05) {
        for (const [bucketKey, value] of buckets) {
          if (value.resetAt <= now) buckets.delete(bucketKey);
        }
      }

      return { count: bucket.count, resetAt: bucket.resetAt };
    },
    reset() {
      buckets.clear();
    }
  };
}

let activeStore = createMemoryRateLimitStore();

export function useRateLimitStore(store) {
  activeStore = store;
}

export function activeRateLimitStoreName() {
  return activeStore.name;
}

export function securityHeaders(req, res, next) {
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
}

// JSON-vastaukset ja uploads-kuvat eivät tarvitse skriptejä, tyylejä eivätkä kehyksiä.
export function apiCsp(req, res, next) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', API_CSP);
  next();
}

// CORS rajaa vastausten lukemista. Muutospyynnön lähde tarkistetaan ennen käsittelyä.
export function browserRequests({ allowedOrigins, serveFrontend, production }) {
  const trusted = new Set(allowedOrigins);
  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.headers.origin;
    let source = origin;
    if (source === undefined && req.headers.referer) {
      try { source = new URL(req.headers.referer).origin; } catch { source = null; }
    }
    const host = req.headers.host;
    const local = serveFrontend && host && (source === `https://${host}` ||
      (!production && source === `http://${host}`));
    const permitted = local || trusted.has(source);
    if (!permitted && !['GET', 'HEAD'].includes(req.method)) {
      return res.status(403).json({ error: 'Pyynnön alkuperää ei hyväksytty.' });
    }
    // Vain luotettu HTTPS-sivusto saa käyttää erillistä, sivustokohtaista evästettä.
    req.partitionedSession = Boolean(origin && !local && trusted.has(origin) && origin.startsWith('https://'));
    if (origin && permitted) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  };
}

// Kirjautumisen kanssa samalla palvelimella ei suoriteta ulkopuolisia skriptejä.
const policies = new Map(publicPages.map(file => [
  file, pageHeader(readFileSync(new URL('..' + file, import.meta.url), 'utf8'))
]));
policies.set('/web/chat/model-worker.js', MODEL_WORKER_CSP);
export function pageCsp(req, res, next) {
  const file = ['/', '/saaliit', '/saaliit/'].includes(req.path) ? '/index.html' :
    req.path === '/tietosuoja' ? '/tietosuoja.html' : req.path;
  res.setHeader('Content-Security-Policy', policies.get(file) || PAGE_CSP_HEADER);
  next();
}

// IPv6-osoitteen vaihtuva laiteosa ei luo omaa rajaa jokaiselle laitteelle.
function networkKey(ip) {
  if (!isIPv6(ip) || ip.includes('%')) return ip;
  const normalized = new URL('http://[' + ip + ']').hostname.slice(1, -1);
  if (normalized.startsWith('::ffff:')) return normalized;
  const [left, right] = normalized.split('::');
  const start = left ? left.split(':') : [];
  const end = right ? right.split(':') : [];
  return [...start, ...Array(8 - start.length - end.length).fill('0'), ...end].slice(0, 4).join(':') + '::/64';
}

export function createRateLimiter({ windowMs, max, message = 'Liikaa pyyntöjä. Yritä myöhemmin uudelleen.', keyPrefix = 'default', byUser = false }) {
  const fallback = createMemoryRateLimitStore();
  return function rateLimiter(req, res, next) {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${byUser && req.user ? 'u'+req.user.id : networkKey(ip)}`;

    let bucket;
    try {
      bucket = activeStore.hit(key, windowMs, now);
    } catch (error) {
      logError('rate_limit_store_failed', { keyPrefix, error: error.message });
      bucket = fallback.hit(key, windowMs, now);
    }

    const remaining = Math.max(0, max - bucket.count);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return res.status(429).json({ error: message });
    }

    next();
  };
}

export function _resetRateLimitersForTests() {
  activeStore = createMemoryRateLimitStore();
}
