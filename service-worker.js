/* GiftBox Owner service worker — full offline shell.
   Supabase and other origins are never intercepted or cached.
   After first successful online install, the whole experience works offline. */
const PREFIX = 'giftbox-owner-';
const CACHE_NAME = PREFIX + 'v24';
const APP_SHELL = [
  './',
  './index.html',
  './lyrics-v6.json',
  './manifest.json',
  './manifest.webmanifest',
  './service-worker.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './song.mp3',
  './photos/bf-night.jpg',
  './photos/bf-sky.jpg',
  './photos/bf-sunrise.jpg',
  './photos/heart-1-kiss.jpg',
  './photos/heart-2-dance.jpg',
  './photos/heart-3-marry.jpg',
  './photos/heart-4-flowers.jpg',
  './photos/library-clock.jpg',
  './photos/library-echo.jpg',
  './photos/library-stamp.jpg',
  './photos/painting-lit.jpg',
  './photos/story-1-stars.jpg',
  './photos/story-10-hands.jpg',
  './photos/story-2-garden.jpg',
  './photos/story-3-rain.jpg',
  './photos/story-4-sunset.jpg',
  './photos/story-5-field.jpg',
  './photos/story-6-worried.jpg',
  './photos/story-7-road.jpg',
  './photos/story-8-promises.jpg',
  './photos/story-9-sunrise.jpg',
  './photos/spare-bigben.jpg',
  './photos/spare-library.jpg',
  './photos/spare-sunleaves.jpg',
  './photos/spare-nightblue.jpg',
  './photos/worried-rain.jpg',
  './photos/worried-tea.jpg',
  './photos/worried-care.jpg',
  './photos/dreams-experience.jpg',
  './photos/world-season.jpg',
  './photos/world-colour.jpg',
  './photos/worried-letter.jpg',
  './photos/dreams-home.jpg',
  './photos/dreams-adventure.jpg',
  './photos/paths-home.jpg',
  './photos/library-room.jpg'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const p of APP_SHELL) {
      try {
        const res = await fetch(new Request(p, { cache: 'reload' }));
        if (res && res.ok) await cache.put(p, res.clone());
      } catch (e) {}
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(k => k.startsWith(PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  try {
    const res = await fetch(request);
    if (res && (res.ok || res.type === 'opaque')) {
      try { await cache.put(request, res.clone()); } catch (e) {}
    }
    return res;
  } catch (e) {
    return hit || Response.error();
  }
}

async function networkFirstNav(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 4000);
    try {
      const res = await fetch(request, { cache: 'no-cache', signal: ctl.signal });
      if (res && res.ok) {
        try { await cache.put('./index.html', res.clone()); } catch (e) {}
        return res;
      }
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {}
  const fallback =
    (await cache.match('./index.html')) ||
    (await cache.match(request, { ignoreSearch: true })) ||
    (await cache.match('./'));
  if (fallback) return fallback;
  return new Response(
    '<!doctype html><title>Offline</title><p>Offline — reopen after connecting once.</p>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

async function staleWhileRevalidate(request, key) {
  const cache = await caches.open(CACHE_NAME);
  const hit = await cache.match(key, { ignoreSearch: true });
  const refresh = fetch(key, { cache: 'no-cache' })
    .then(res => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    })
    .catch(() => null);
  if (hit) {
    refresh.catch(() => {});
    return hit;
  }
  const res = await refresh;
  if (res) return res;
  try {
    return await fetch(request);
  } catch (e) {
    return Response.error();
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;

  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (FONT_HOSTS.includes(url.hostname)) {
      event.respondWith(cacheFirst(req));
    }
    return;
  }

  const path = url.pathname;
  const isNav =
    req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html');

  if (isNav) {
    event.respondWith(networkFirstNav(req));
    return;
  }

  if (
    /\.(?:png|jpg|jpeg|gif|webp|svg|mp3|m4a|aac|wav|ogg|json|webmanifest|ico|woff2?|css|js)$/i.test(path) ||
    /manifest\.webmanifest$|manifest\.json$/.test(path)
  ) {
    event.respondWith(cacheFirst(req));
    return;
  }

  event.respondWith(staleWhileRevalidate(req, url.origin + url.pathname));
});

self.addEventListener('message', event => {
  const data = event.data || {};
  if (data.type === 'PRECACHE' && Array.isArray(data.urls)) {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_NAME);
      for (const u of data.urls) {
        try {
          const res = await fetch(u, { cache: 'reload' });
          if (res && res.ok) await cache.put(u, res.clone());
        } catch (e) {}
      }
    })());
  }
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
