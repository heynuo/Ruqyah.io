/* =========================================================
   Ruqyah Service Worker - Resilient Offline PWA Engine
   Caches app shell, scripture pages, CSS, JS, and Quranic text.
   ========================================================= */

// Cache version. The registration code in js/script.min.js appends a build stamp
// (e.g. `sw.js?v=2026-10-14`) as a query string; we derive the cache name from
// it so a fresh deploy retires the old cache without anyone hand-editing this
// file. Falls back to the literal version when no stamp is present.
const BUILD_STAMP = new URL(self.location.href).searchParams.get('v') || 'v6';
const CACHE_NAME = `heynuo-cache-${BUILD_STAMP}`;

const PRECACHE_URLS = [
  './',
  'index.html',
  'borrowed-crown.html',
  'thank-you.html',
  'HadithQudsi.html',
  'Allah.html',
  'asma-ul-husna.html',
  'Tawakkul.html',
  'quran.html',
  'quran-verses.html',
  'quran-light.html',
  'videos.html',
  'about.html',
  'contact.html',
  'end.html',
  'privacy.html',
  '404.html',
  'manifest.json',
  'rss.xml',
  /* Canonical design tokens + chrome isolation. Every page links this file,
     and the header/footer are injected by js/shared-layout.min.js - both must be
     available offline or the whole shell disappears. */
  `css/shared-layout.min.css?v=${BUILD_STAMP}`,
  `css/tailwind.generated.css?v=${BUILD_STAMP}`,
  `css/tailwind.home.generated.css?v=${BUILD_STAMP}`,
  'css/crown-reflection.css',
  `css/tailwind.quran.generated.css?v=${BUILD_STAMP}`,
  `css/tailwind.verses.generated.css?v=${BUILD_STAMP}`,
  'assets/fonts/material-symbols-outlined-subset.woff2',
  /* The body face is worth pinning for the offline shell. Other weights and
     Arabic subsets stay out of the install payload and load on demand, so a
     first visit does not download every face just to populate the cache. */
  'assets/fonts/inter-normal-400-800-latin.woff2',
  'assets/fonts/amiri-normal-400-arabic.woff2',
  /* Posters are tiny bundled SVGs under a tracked folder (the heavy video
     sources stay on R2), so the offline gallery keeps its artwork. */
  'assets/posters/featured.jpg.svg',
  'assets/posters/reflection-01.jpg.svg',
  'assets/posters/reflection-02.jpg.svg',
  'assets/posters/reflection-03.jpg.svg',
  'assets/posters/reflection-04.jpg.svg',
  'assets/posters/reflection-05.jpg.svg',
  'css/quran-light.css',
  'css/quran-light-highlight.css',
  'css/quran-light-page.css',
  'css/animated-heart.css',
  'css/thank-you.css',
  'css/allah-tribute.css',
  'css/asma-ul-husna.css',
  'css/rgb-header-strip.css',
  'css/home-editorial.css',
  'css/home-audio-player.css',
  'css/home-asma-marquee.css',
  'js/buttons.min.js',
  'js/shared-layout.min.js',
  'js/r2-config.js',
  'js/r2-media.js',
  'js/audio-reciter-data.js',
  'js/data/asma-ul-husna-data.js',
  'js/home-asma-marquee.js',
  'js/home-page.min.js',
  'js/script.min.js',
  'js/quran-page.min.js',
  'js/quran-verses-page.min.js',
  'js/allah-tribute.js',
  'js/asma-ul-husna.js',
  'js/tawakkul-upgrade.js',
  'js/data/master-verses-data.min.js',
  'assets/banners/og-banner.jpg',
  'assets/banners/hero-banner.jpg',
  'assets/banners/hero-banner-800.jpg',
  'assets/banners/about-sanad.jpg',
  'assets/banners/quran-cover.jpg',
  'assets/icons/quran.png',
  'assets/icons/rocket.png',
  'assets/icons/sparkles.png',
  'assets/icons/search.png',
  'assets/icons/email.png',
  'assets/icons/astronaut.png',
  'assets/icons/calendar.png',
  'assets/icons/clock.png',
  'assets/icons/html5.png',
  'assets/icons/java.png',
  'assets/icons/open-book.png',
  'assets/icons/share.png',
  'assets/icons/bookmark.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png'
];

// Install Event - Pre-cache the app shell before taking control.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // A missing optional asset should not prevent the site shell from installing.
      await Promise.allSettled(PRECACHE_URLS.map(url => cache.add(url)));
      await self.skipWaiting();
    })()
  );
});

// Activate Event - Clean up stale caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name.startsWith('heynuo-cache-') && name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Allow the page to promote a waiting worker immediately after a deploy.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

const AUDIO_HOSTS = ['everyayah.com', 'alislam.cloud', 'mp3quran.net'];

function isAudioRequest(request, url) {
  return request.destination === 'audio' ||
    url.pathname.toLowerCase().endsWith('.mp3') ||
    AUDIO_HOSTS.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`));
}

function isCacheableResponse(response) {
  return response && response.ok && response.type === 'basic';
}

async function fetchAndCache(request, cache) {
  const response = await fetch(request);
  if (isCacheableResponse(response)) {
    await cache.put(request, response.clone()).catch(() => {
      // A cache quota error should not prevent a successful network response.
    });
  }
  return response;
}

// Fetch Event - network-first pages and stale-while-revalidate local assets.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Stream media directly; do not store large audio or video files in the app cache.
  if (isAudioRequest(request, url) || request.destination === 'video' || url.pathname.toLowerCase().endsWith('.mp4')) {
    event.respondWith(fetch(request));
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    if (request.mode === 'navigate') {
      try {
        return await fetchAndCache(request, cache);
      } catch (error) {
        return await cache.match(request, { ignoreSearch: true }) ||
          await cache.match(new URL('index.html', self.registration.scope)) ||
          await cache.match(new URL('404.html', self.registration.scope));
      }
    }

    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      // Keep the update alive after returning the cached response to the page.
      event.waitUntil(fetchAndCache(request, cache).catch(() => undefined));
      return cachedResponse;
    }

    try {
      return await fetchAndCache(request, cache);
    } catch (error) {
      // A build-stamped request (?v=...) may not equal the unversioned URL in
      // the precache. Fall back to the shell copy only when the network fails.
      const fallback = await cache.match(request, { ignoreSearch: true });
      if (fallback) return fallback;
      throw error;
    }
  })());
});
