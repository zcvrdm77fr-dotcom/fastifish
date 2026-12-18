import fs from 'node:fs';
import { publicPages } from '../backend/public-assets.js';
import { policyMeta } from '../backend/csp.js';

for (const file of publicPages) {
  const url = new URL('..' + file, import.meta.url);
  const html = fs.readFileSync(url, 'utf8');
  const clean = html.replace(/\n<meta http-equiv="Content-Security-Policy" content="[^"]*">/gi, '');
  const next = clean.replace(/<meta charset=[^>]+>/i, tag => tag + '\n' + policyMeta(clean));
  if (next !== html) fs.writeFileSync(url, next);
}
