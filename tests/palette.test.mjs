import { test } from 'node:test';
import { ok } from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../web/ui/lake.css', import.meta.url), 'utf8');

function luminance(hex) {
  const [r, g, b] = hex
    .match(/../g)
    .map((c) => parseInt(c, 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const theme of ['light', 'dark']) {
  test(theme + ' palette meets WCAG AA thresholds', () => {
    const selector = theme === 'dark' ? ':root {' : ':root[data-theme="light"] {';
    const block = css.replaceAll("'", '"').split(selector)[1].split('}')[0];
    const colors = Object.fromEntries(
      [...block.matchAll(/--([\w-]+):\s*#([\da-f]+);/gi)].map(([, name, v]) => [
        name,
        luminance(v.length === 3 ? v.replace(/./g, '$&$&') : v)
      ])
    );
    function contrast(a, b, min = 4.5) {
      const ratio = (Math.max(colors[a], colors[b]) + 0.05) / (Math.min(colors[a], colors[b]) + 0.05);
      ok(ratio >= min, a + ' / ' + b + ' = ' + ratio);
    }
    for (const surface of ['canvas', 'surface', 'surface-elevated', 'surface-sunken']) {
      for (const text of ['text-primary', 'text-secondary', 'text-muted', 'accent', 'accent-hover'])
        contrast(text, surface);
      contrast('border-strong', surface, 3);
    }
    for (const state of ['success', 'info', 'danger', 'warning']) {
      contrast(state + '-text', state + '-bg');
      contrast(state + '-border', state + '-bg', 3);
    }
    for (const accent of ['accent', 'accent-hover', 'accent-active']) contrast('text-on-accent', accent);
    contrast('accent', 'accent-soft');
  });
}
