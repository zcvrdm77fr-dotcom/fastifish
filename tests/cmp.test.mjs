import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const appJs = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const modules = ['ui/privacy', 'ui/language', 'places/nearby'].map(name =>
  fs.readFileSync(new URL('../web/' + name + '.js', import.meta.url), 'utf8')
);
const browserSource = modules.join('\n') + `${index}\n${appJs}`;
const privacy = fs.readFileSync(new URL('../tietosuoja.html', import.meta.url), 'utf8');
const contentPagesJs = fs.readFileSync(new URL('../web/ui/content-pages.js', import.meta.url), 'utf8');
const htmlFiles = fs.readdirSync(root).filter((name) => name.endsWith('.html')).sort();
const indexableHtmlFiles = htmlFiles.filter((name) => name !== '404.html');
const publisherMeta = /<meta\s+name=["']google-adsense-account["']\s+content=["']ca-pub-7506133239289138["']\s*\/?\s*>/i;

test('Google-certified CMP owns ad and analytics consent on the main page', () => {
  assert.doesNotMatch(index, /id=["']consentBanner["']/);
  assert.doesNotMatch(index, /storage\.(?:getItem|setItem)\(['"]cookie_consent['"]\)/);
  assert.doesNotMatch(index, /gtag\(['"]consent['"],\s*['"]update['"]/);
  assert.match(index, /Google-certified CMP/);
  assert.match(browserSource, /googlefc\.showRevocationMessage/);
  assert.match(browserSource, /id=\"changeConsentBtn\"/);
});

test('browser geolocation is separate from advertising consent', () => {
  assert.match(browserSource, /id=\"nearbyLocationBtn\"/);
  assert.match(browserSource, /Käytä sijaintiani/);
  assert.match(browserSource, /navigator\.permissions\?\.query/);
  assert.doesNotMatch(browserSource, /cookie_consent[^\n]{0,120}geolocation|geolocation[^\n]{0,120}cookie_consent/);
});

test('privacy notice documents Google CMP and has no duplicate FastFishing banner', () => {
  assert.doesNotMatch(privacy, /id=["']cookieConsentBanner["']/);
  assert.doesNotMatch(privacy, /localStorage\.setItem\(['"]cookie_consent['"]/);
  assert.match(privacy, /Google-certified CMP, AdSense, Analytics/);
  assert.match(privacy, /IAB Europe Transparency &amp; Consent Framework \(TCF\)/);
  assert.match(privacy, /id=\"googlePrivacyChoicesBtn\"/);
  assert.match(privacy, /googlefc\.showRevocationMessage/);
});

test('every indexable HTML page carries the AdSense account declaration and no direct consent grant', () => {
  assert.ok(indexableHtmlFiles.length >= 15, `expected at least 15 HTML pages, found ${indexableHtmlFiles.length}`);
  for (const file of indexableHtmlFiles) {
    const html = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(html, publisherMeta, `${file}: missing google-adsense-account meta`);
    assert.doesNotMatch(html, /gtag\(['"]consent['"],\s*['"]update['"]/, `${file}: direct consent update must not bypass the CMP`);
    if (file !== 'index.html' && file !== 'tietosuoja.html') {
      assert.doesNotMatch(html, /cookie_consent/, `${file}: legacy FastFishing consent state remains`);
      assert.doesNotMatch(html, /cookieConsentBanner/, `${file}: legacy FastFishing consent banner remains`);
    }
  }
});

test('shared content page JavaScript does not implement a second consent system', () => {
  assert.doesNotMatch(contentPagesJs, /cookie_consent|cookieConsentBanner|cookieAcceptBtn|cookieDeclineBtn/);
  assert.doesNotMatch(contentPagesJs, /gtag\(['"]consent['"],\s*['"]update['"]/);
});

test('each public page sets consent defaults before loading AdSense exactly once', () => {
  for (const file of indexableHtmlFiles) {
    const html = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    const tags = [...html.matchAll(/<script\b[^>]*src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-7506133239289138"[^>]*>/g)];
    assert.equal(tags.length, 1, file);
    const before = html.slice(0, tags[0].index);
    const defaults = before.match(/gtag\('consent',\s*'default',\s*\{([^}]+)\}/)?.[1];
    assert.ok(defaults, file);
    for (const key of ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage']) {
      assert.ok(defaults.replace(/\s/g, '').includes("'" + key + "':'denied'"), file + ' ' + key);
    }
  }
});

test('forecast and guide views share one placement loader per page', () => {
  const guides = new Set(['ahvenen-kalastus', 'ahvenen-vetouistelu', 'hauen-kalastus',
    'hauen-vetouistelu', 'kuhan-kalastus', 'kuhan-vetouistelu', 'taimenen-vetouistelu',
    'jigikalastus', 'vieheen-valinta', 'kalareissun-suunnittelu', 'kalastusoppaat']);
  for (const file of htmlFiles) {
    const html = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    const guide = guides.has(file.replace(/\.html$/, ''));
    const expected = guide || ['index.html', 'pilkki.html'].includes(file) ? 1 : 0;
    const placements = file === 'pilkki.html' ? 2 : expected;
    assert.equal(html.match(/data-ff-placement=/g)?.length || 0, placements, file);
    assert.equal(html.match(/src="\/placements.js"/g)?.length || 0, expected, file);
    assert.equal(html.match(/href="\/placements.css"/g)?.length || 0, expected, file);
    if (guide) assert.match(html, /<\/article>\s*<aside data-ff-placement="guide" hidden><\/aside>\s*<article/, file);
  }
  assert.match(index, /class="forecast-overview">\s*<section class="gauge-card">[^]*?<\/section>\s*<aside data-ff-placement="forecast" hidden><\/aside>\s*<\/div>/);
});

test('public competition and private entry points keep separate ad policies', () => {
  const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const head = read('kisa/index.html').split('</head>')[0];
  assert.match(head, publisherMeta);
  assert.match(head, /aloitus\.js[^]*adsbygoogle\.js\?client=ca-pub-7506133239289138/);
  assert.match(read('kisa/aloitus.js'), /gtag\('consent','default'/);
  for (const path of ['kisa/omat.html','saaliit/index.html','404.html','tutka/index.html','fasti/index.html']) {
    assert.doesNotMatch(read(path), /adsbygoogle\.js|data-ff-placement/);
  }
});
