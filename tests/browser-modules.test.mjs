import { test } from 'node:test';
import { ok, equal } from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { isPublicAsset } from '../backend/public-assets.js';

const root = new URL('../', import.meta.url);
const source = (path) => readFileSync(new URL(path, root), 'utf8');

function assertPublished(path) {
  ok(existsSync(new URL(path, root)), 'Missing browser dependency ' + path);
  ok(isPublicAsset('/' + path), 'Not served by Express ' + path);
}

test('public browser modules resolve, including lazy imports, and do not form cycles', () => {
  const resolved = new Set();
  function visit(path, stack) {
    if (resolved.has(path)) return;
    ok(!stack.includes(path), [...stack, path].join(' -> '));
    assertPublished(path);
    const imports = /\b(?:from\s+|import\s*\(?\s*)['"](\.[^'"]+\.js)['"]/g;
    for (const [, target] of source(path).matchAll(imports)) {
      visit(posix.join(posix.dirname(path), target), [...stack, path]);
    }
    resolved.add(path);
  }

  for (const directory of ['web', 'kisa', 'saaliit']) {
    for (const file of readdirSync(new URL(directory, root), { recursive: true })) {
      if (/\.js$/.test(file)) visit(posix.join(directory, file.replaceAll('\\', '/')), []);
    }
  }
  for (const [, path] of source('app.js').matchAll(/['"]\/(web\/map\/[\w-]+\.js)\?v=/g)) {
    assertPublished(path);
  }
});

function precachePaths() {
  const manifest = source('sw.js').match(/const STATIC_ASSETS\s*=\s*\[([^\]]+)\]/)[1];
  return Array.from(manifest.matchAll(/['"]\/([^'"]+)['"]/g), (hit) => hit[1]);
}

test('service worker installation can fetch every distinct precache path', () => {
  const paths = precachePaths();
  ok(paths.includes('web/main.js'));
  equal(paths.length, new Set(paths).size);
  paths.forEach(assertPublished);
});

test('offline pages include their local styles and static module dependencies', () => {
  const paths = new Set(precachePaths());
  const visited = new Set();
  function check(path, parent) {
    if (visited.has(path)) return;
    ok(paths.has(path), parent + ' needs ' + path + ' in the offline cache');
    visited.add(path);
    if (!path.endsWith('.js')) return;
    // Dynamic imports intentionally load only when a visitor opens a feature.
    const imports = /\b(?:from\s+|import\s*)['"](\.[^'"]+\.js)['"]/g;
    for (const [, target] of source(path).matchAll(imports)) {
      check(posix.join(posix.dirname(path), target), path);
    }
  }
  for (const page of ['index.html', 'pilkki.html']) {
    const assets =
      /<(?:script|link)\b[^>]*\b(?:src|href)=['"]\/([^'"?]+\.(?:js|css))(?:\?[^'"]*)?['"]/gi;
    for (const [, path] of source(page).matchAll(assets)) check(path, page);
  }
});
