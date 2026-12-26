// Content-Security-Policy yhdessä paikassa, jotta API-palvelimen otsake ja staattisten
// sivujen <meta http-equiv> pysyvät synkassa. Staattinen frontend on GitHub Pagesissa,
// joka ei salli omia HTTP-otsakkeita, joten sivut kantavat politiikan meta-tagissa.
//
import { createHash } from 'node:crypto';

const GOOGLE_ADS_SCRIPTS = [
  'https://pagead2.googlesyndication.com',
  'https://partner.googleadservices.com',
  'https://tpc.googlesyndication.com',
  'https://www.googletagservices.com',
  'https://adservice.google.com',
  'https://securepubads.g.doubleclick.net',
  'https://googleads.g.doubleclick.net',
  'https://www.googletagmanager.com',
  'https://fundingchoicesmessages.google.com',
  'https://ep1.adtrafficquality.google',
  'https://ep2.adtrafficquality.google'
];

const GOOGLE_ADS_CONNECT = [
  'https://pagead2.googlesyndication.com',
  'https://googleads.g.doubleclick.net',
  'https://securepubads.g.doubleclick.net',
  'https://www.googletagmanager.com',
  'https://www.google-analytics.com',
  'https://region1.google-analytics.com',
  'https://fundingchoicesmessages.google.com',
  'https://ep1.adtrafficquality.google',
  'https://ep2.adtrafficquality.google',
  'https://csi.gstatic.com'
];

// AdSense ja CMP piirtävät mainokset ja suostumusikkunan omiin iframeihinsa.
const GOOGLE_ADS_FRAMES = [
  'https://pagead2.googlesyndication.com',
  'https://googleads.g.doubleclick.net',
  'https://securepubads.g.doubleclick.net',
  'https://tpc.googlesyndication.com',
  'https://www.google.com',
  'https://fundingchoicesmessages.google.com',
  'https://ep1.adtrafficquality.google',
  'https://ep2.adtrafficquality.google'
];

// Avoimen datan rajapinnat, joita kartta ja kalakeli kutsuvat selaimesta.
const OPEN_DATA_CONNECT = [
  'https://saaliit-production.up.railway.app',
  'https://opendata.fmi.fi',
  'https://nominatim.openstreetmap.org',
  'https://overpass-api.de',
  'https://overpass.kumi.systems',
  'https://avoinapi.vaylapilvi.fi',
  'https://julkinen.traficom.fi',
  'https://gtkdata.gtk.fi',
  'https://hakku.gtk.fi',
  'https://kartta.luke.fi',
  'https://emodnet.ec.europa.eu',
  'https://rest.emodnet-bathymetry.eu'
];

function directives(map) {
  return Object.entries(map)
    .map(([name, values]) => (values.length ? `${name} ${values.join(' ')}` : name))
    .join('; ');
}

// Selainsivujen politiikka. frame-ancestors jätetään pois, koska se ohitetaan
// meta-tagissa; kehyksiin upottamisen estää X-Frame-Options / pageCsp-otsake.
export function pagePolicy(html, hosted = false) {
  const hashes = new Set();
  for (const [, attrs, source] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=|application\/ld\+json/i.test(attrs) || !source.trim()) continue;
    const digest = createHash('sha256').update(source.replace(/\r\n?/g, '\n')).digest('base64');
    hashes.add(`'sha256-${digest}'`);
  }
  return directives({
    'default-src': ["'self'"],
    'base-uri': ["'self'"],
    'object-src': ["'none'"],
    'form-action': ["'self'"],
    'script-src': ["'self'", ...hashes, ...(hosted ? [] : GOOGLE_ADS_SCRIPTS)],
    'script-src-attr': ["'none'"],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    // Karttalaatat ja mainosten kuvat tulevat lukuisista isännistä, joten kuvat
    // sallitaan laajasti. Kuvalähde ei voi suorittaa koodia.
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'connect-src': ["'self'", ...OPEN_DATA_CONNECT,
      ...((html.includes('id="ice-map"') || html.includes('id="seaChartMap"')) ? ['https://paikkatiedot.ymparisto.fi'] : []), ...(html.includes('id="seaChartMap"') ? ['https://ows.emodnet-bathymetry.eu', 'https://erddap.emodnet.eu'] : []), ...(hosted ? [] : GOOGLE_ADS_CONNECT)],
    'frame-src': hosted ? ["'none'"] : ["'self'", ...GOOGLE_ADS_FRAMES],
    'worker-src': ["'self'"],
    'manifest-src': ["'self'"],
    'upgrade-insecure-requests': []
  });
}

export const PAGE_CSP = pagePolicy('');
export const PAGE_CSP_HEADER = pageHeader('');

// Only the dedicated model worker can load the pinned files. It checks the
// bytes before using blob URLs for the engine and its nested worker.
export const MODEL_WORKER_CSP = directives({
  'default-src': ["'none'"],
  'script-src': ["'self'", 'blob:', "'wasm-unsafe-eval'"],
  'worker-src': ['blob:'],
  'connect-src': ['blob:', 'https://cdn.jsdelivr.net', 'https://huggingface.co', 'https://*.hf.co'],
  'frame-ancestors': ["'none'"]
});

export function pageHeader(html) {
  return `${pagePolicy(html, true)}; frame-ancestors 'none'`;
}

export function policyMeta(html) {
  return `<meta http-equiv="Content-Security-Policy" content="${pagePolicy(html)}">`;
}

// API vastaa JSONia ja tarjoaa uploads-kuvia. Mikään niistä ei tarvitse skriptejä.
export const API_CSP = directives({
  'default-src': ["'none'"],
  'img-src': ["'self'", 'data:'],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
  'frame-ancestors': ["'none'"]
});
