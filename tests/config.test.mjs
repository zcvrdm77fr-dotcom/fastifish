import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAllowedOrigins, readRuntimeConfig } from '../backend/config.js';

test('allowed origins are normalized and deduplicated', () => {
  assert.deepEqual(
    parseAllowedOrigins('https://fastfishin.com/, https://fastfishin.com,https://www.fastfishin.com'),
    ['https://fastfishin.com', 'https://www.fastfishin.com']
  );
});

test('production refuses to start without allowed origins', () => {
  assert.throws(
    () => readRuntimeConfig({ NODE_ENV: 'production', PORT: '3000' }),
    /ALLOWED_ORIGINS/
  );
});

test('local development can run without cross-origin config', () => {
  const config = readRuntimeConfig({ NODE_ENV: 'development', PORT: '3000' });
  assert.equal(config.serveFrontend, true);
  assert.deepEqual(config.allowedOrigins, []);
});

test('only an explicit single reverse proxy or Railway enables proxy trust', () => {
  assert.equal(readRuntimeConfig({}).trustProxy, false);
  assert.equal(readRuntimeConfig({ TRUST_PROXY_HOPS: 'true' }).trustProxy, false);
  assert.equal(readRuntimeConfig({ TRUST_PROXY_HOPS: '1' }).trustProxy, 1);
  assert.equal(readRuntimeConfig({ RAILWAY_ENVIRONMENT_ID: 'test' }).trustProxy, 1);
});
