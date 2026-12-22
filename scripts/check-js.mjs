import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
function scriptsIn(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (['.git', 'vendor', 'node_modules', 'uploads', 'backups', 'coverage', 'dist', 'build',
      'playwright-report', 'test-results', 'inland-depth'].includes(entry.name)) return [];
    const file = path.join(directory, entry.name);
    if (directory === root && entry.name === 'data') return [];
    if (entry.isDirectory()) return scriptsIn(file);
    return /\.m?js$/.test(entry.name) ? [file] : [];
  });
}
const files = scriptsIn(root);

const failures = [];
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) failures.push(`${path.relative(root, file)}: ${(result.stderr || result.stdout).trim()}`);
}

if (failures.length) {
  console.error(`JavaScript-syntaksitarkistus epäonnistui (${failures.length}):\n${failures.join('\n\n')}`);
  process.exit(1);
}

console.log(`OK: ${files.length} JavaScript/ESM-tiedostoa läpäisi node --check -tarkistuksen.`);
