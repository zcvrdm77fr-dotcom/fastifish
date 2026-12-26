const CACHE_VERSION = 'v47';
const CACHE_NAME = `fastfishing-${CACHE_VERSION}`;
// Vain kartalla avatut laatat, ei ennakkolatausta. HTTP-välimuisti hoitaa
// palvelimen voimassaoloajat. Käytämme varakopiota vain verkkovirheessä.
const TILE_CACHE = 'fastfishing-osm-v1';
const TILE_LIMIT = 160;
let tileQueue = Promise.resolve();
async function saveTile(request, response) {
  const cache = await caches.open(TILE_CACHE);
  await cache.put(request, response);
  const keys = await cache.keys();
  if (keys.length > TILE_LIMIT) {
    await Promise.all(keys.slice(0, keys.length - TILE_LIMIT).map(key => cache.delete(key)));
  }
}

const STATIC_ASSETS = [
  '/index.html',
  '/404.html',
  '/app.js',
  '/web/actions.js',
  '/web/chat/chat.css',
  '/web/chat/lake.svg',
  '/web/chat/view.js',
  '/web/chat/knowledge.js',
  '/web/chat/native.js',
  '/web/chat/brain.js',
  '/web/chat/trip.js',
  '/web/data/city-spots.js',
  '/web/data/guides.js',
  '/web/data/labels.js',
  '/web/data/locations.js',
  '/web/data/lures.js',
  '/web/data/seasons.js',
  '/web/data/species.js',
  '/web/forecast/days.js',
  '/web/forecast/meter.js',
  '/web/forecast/score-calibration.js',
  '/web/forecast/score.js',
  '/web/forecast/share.js',
  '/web/guides.js',
  '/web/ice/actions.js',
  '/web/ice/controls.js',
  '/web/ice/gear.js',
  '/web/ice/journal.js',
  '/web/ice/location.js',
  '/web/ice/map.js',
  '/web/ice/navigation.js',
  '/web/ice/session.js',
  '/web/ice/weather.js',
  '/web/lures/recommend.js',
  '/web/main.js',
  '/web/places/details.js',
  '/web/places/distance.js',
  '/web/places/favorites.js',
  '/web/places/markers.js',
  '/web/places/nearby.js',
  '/web/places/search.js',
  '/web/places/select.js',
  '/web/places/species.js',
  '/web/places/waters.js',
  '/web/places/weather.js',
  '/web/shared/html.js',
  '/web/shared/storage.js',
  '/web/state.js',
  '/web/ui/devices.js',
  '/web/ui/language.js',
  '/web/ui/navigation.js',
  '/web/ui/privacy.js',
  '/web/ui/routes.js',

  '/web/shared/client.js',
  '/web/forecast/weather-share.js',
  '/web/forecast/weather-share.css',
  '/web/forecast/fmi-meter.js',
  '/web/map/map.css',
  '/web/feed/feed.css',
  '/web/forecast/dashboard.css',
  '/web/ui/navigation.css',
  '/web/feed/profiles.css',
  '/web/editorial/adsense-quality.css',
  '/web/editorial/adsense-quality.js',
  '/web/ui/app-ui.css',
  '/pilkki.html',
  '/web/ice/ice.css',
  '/web/ui/lake.css',
  '/web/ui/content-pages.css',
  '/web/ui/prompt.js',
  '/web/ui/fishing-gauge.js',
  '/placements.css',
  '/placements.js',
  '/web/ice/ice.js',
  '/web/ice/ice-score.js',
  '/web/ice/ice-data.js',
  '/web/ui/static-theme.js',
  '/web/trip/selection.js',
  '/web/trip/today.js',
  '/web/trip/advice.js',
  '/web/trip/view.js',
  '/web/trip/trip.css',
  '/web/ui/entry.js',
  '/vendor/leaflet/leaflet.css',
  '/vendor/leaflet/leaflet.js',
  '/web/feed/feed-config.js',
  '/manifest.json',
  '/favicon.ico',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png'
];

function isObviouslyNonFishingFeature(tags = {}) {
  const leisure = String(tags.leisure || '').toLowerCase();
  const amenity = String(tags.amenity || '').toLowerCase();
  const water = String(tags.water || '').toLowerCase();
  const manMade = String(tags.man_made || '').toLowerCase();

  if (['swimming_pool', 'wading_pool', 'water_park', 'splash_pad'].includes(leisure)) return true;
  if (amenity === 'fountain' || water === 'fountain') return true;
  if (['swimming_pool', 'wading_pool', 'splash_pool', 'wastewater', 'sewage'].includes(water)) return true;
  if (['wastewater_plant', 'sewage_treatment'].includes(manMade)) return true;
  return false;
}

async function filterFishingPlacesResponse(response) {
  if (!response || !response.ok) return response;

  try {
    const data = await response.clone().json();
    if (!data || !Array.isArray(data.spots)) return response;

    const before = data.spots.length;
    data.spots = data.spots.filter((spot) => !isObviouslyNonFishingFeature(spot?.tags || {}));
    const removed = before - data.spots.length;

    if (removed > 0 && data.counts && Number.isFinite(data.counts.known)) {
      data.counts.known = Math.max(0, data.counts.known - removed);
    }

    const headers = new Headers(response.headers);
    headers.set('content-type', 'application/json; charset=utf-8');
    headers.delete('content-length');
    headers.delete('content-encoding');

    return new Response(`${JSON.stringify(data)}\n`, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  } catch (error) {
    return response;
  }
}

// Limit concurrent requests while the browser is also loading the first page.
// Activate only after every dependency has been cached successfully.
async function installShell() {
  const cache = await caches.open(CACHE_NAME);
  const batchSize = 8;
  for (let index = 0; index < STATIC_ASSETS.length; index += batchSize) {
    await cache.addAll(STATIC_ASSETS.slice(index, index + batchSize));
  }
  // A first visit may start on pilkki.html. Keep the responsive home and guide
  // images available before claiming that page, even if the device goes offline.
  const photos = [
    'ui/aamu', 'ui/reitti', 'ui/vaappu', 'ui/mokki', 'ui/saaristo',
    'lures/hauki', 'lures/ahven', 'lures/kuha'
  ];
  for (const suffix of ['-sm.webp', '.webp']) {
    await cache.addAll(photos.map(name => '/web/' + name + suffix));
  }
  await self.skipWaiting();
}

self.addEventListener('install', event => event.waitUntil(installShell()));

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('fastfishing-') && key !== CACHE_NAME && key !== TILE_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin === 'https://tile.openstreetmap.org' && request.mode === 'cors'
      && request.destination === 'image' && /^\/\d+\/\d+\/\d+\.png$/.test(url.pathname)) {
    const network = fetch(request);
    event.waitUntil(network.then(response => {
      if (!cacheable(response) || !response.headers.get('content-type')?.startsWith('image/')) return;
      const copy = response.clone();
      tileQueue = tileQueue.then(() => saveTile(request, copy)).catch(() => {});
      return tileQueue;
    }).catch(() => {}));
    event.respondWith(network.catch(async () =>
      (await caches.match(request, { cacheName: TILE_CACHE })) || Response.error()));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (/^\/(api|uploads|saaliit)(\/|$)/i.test(url.pathname)) return;
  if (url.search && !/^\?v=\d+$/.test(url.search)) return;

  function cacheable(response) {
    return response.ok && !response.redirected && !/private|no-store/i.test(response.headers.get('cache-control') || '');
  }

  if (url.pathname === '/kalapaikat.json') {
    event.respondWith(
      caches.match(request, {cacheName: CACHE_NAME})
        .then((cached) => (request.cache !== 'reload' && cached) || fetch(request).then((response) => {
          if (!cacheable(response)) return response;
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        }))
        .then(filterFishingPlacesResponse)
    );
    return;
  }

  if (STATIC_ASSETS.includes(url.pathname) || /^\/web\/[a-z/-]+\.(js|css)$/.test(url.pathname)) {
    // A previous release may still be fresh in the HTTP cache even after a
    // service-worker upgrade. Use one release URL for the lazy map graph.
    const mapModule = request.mode !== 'navigate' && url.pathname.startsWith('/web/map/') && url.pathname.endsWith('.js');
    if (mapModule) url.searchParams.set('v', CACHE_VERSION.slice(1));
    const network = mapModule ? fetch(new Request(url, request)) : fetch(request);
    event.respondWith(
      network
        .then(response => {
          if (cacheable(response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const exactMatch = await caches.match(request, { cacheName: CACHE_NAME });
          return exactMatch || caches.match(url.pathname);
        })
    );
    return;
  }

  if (url.pathname === '/web/map/ramps.json' || url.pathname.startsWith('/inland-depth/tiles/') || /^\/web\/(ui|lures)\/[a-z-]+\.webp$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request, {cacheName: CACHE_NAME}).then((cached) => (request.cache !== 'reload' && cached) || fetch(request).then((response) => {
        if (cacheable(response)) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(error => {
        // A forced reload still needs the last valid local copy when offline.
        if (cached) return cached;
        throw error;
      }))
    );
    return;
  }

  const isPage = request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');
  if (isPage) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (cacheable(response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then(async (cached) => {
          if (cached) return cached;
          const isHome = url.pathname === '/' || url.pathname === '/index.html';
          return caches.match(isHome ? '/index.html' : '/404.html');
        }))
    );
  }
});
