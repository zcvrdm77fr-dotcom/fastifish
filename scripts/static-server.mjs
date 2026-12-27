import { isPublicAsset } from '../backend/public-assets.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const port = Number.parseInt(process.env.PORT || '4173', 10);
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.woff2', 'font/woff2'],
  ['.mp3', 'audio/mpeg'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.ico', 'image/x-icon']
]);

const server = http.createServer((req, res) => {
  const pathname = (req.url || '/').split('?', 1)[0];
  const requested = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
  const allowed = isPublicAsset(requested);
  const filePath = path.join(root, allowed ? requested : '/404.html');
  if (!allowed) res.statusCode = 404;
  res.setHeader('X-Content-Type-Options', 'nosniff');

  fs.stat(filePath, (statError, stat) => {
    if (statError || !stat.isFile()) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      fs.createReadStream(path.join(root, '404.html')).pipe(res);
      return;
    }
    res.setHeader('Content-Type', types.get(path.extname(filePath).toLowerCase()) || 'application/octet-stream');
    // WebKit upgrades even loopback subresources to HTTPS. This test server
    // uses HTTP on 127.0.0.1 only. Keep the published page and its CSP intact.
    if (requested === '/index.html') {
      res.end(fs.readFileSync(filePath, 'utf8').replace('; upgrade-insecure-requests', ''));
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Static test server listening on http://127.0.0.1:${port}`);
});
