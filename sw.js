const CORE_CACHE = 'ermak-' + '9a4e6089e512';
const MEDIA_CACHE = 'ermak-media';
const CORE = ["index.html", "legacy.html", "manifest.webmanifest", "media.json", "offline.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "img2/hero.webp"];
const scope = self.registration.scope;
const mediaPath = /\/(img2?|photo|docs|vendor)\//;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CORE_CACHE).then(cache => cache.addAll(CORE))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('ermak-') && key !== CORE_CACHE && key !== MEDIA_CACHE)
    .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  if (/\/online\//.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, {cache:'no-store'}).catch(async () => {
      const legacy = new URL('legacy.html',scope);
      const entry = url.pathname === legacy.pathname ? legacy : new URL('index.html',scope);
      const cache = await caches.open(CORE_CACHE);
      return cache.match(entry);
    }));
    return;
  }

  event.respondWith((async () => {
    const core = await caches.open(CORE_CACHE);
    if (CORE.includes(url.pathname.slice(new URL(scope).pathname.length))) {
      const cached = await core.match(request,{ignoreSearch:true});
      if (cached) return cached;
    }
    const media = mediaPath.test(url.pathname) ? await caches.open(MEDIA_CACHE) : null;
    const cached = media && await media.match(request,{ignoreSearch:true});
    if (cached) return cached;
    const response = await fetch(request);
    if (media && response.ok && response.status === 200) await media.put(request,response.clone());
    return response;
  })());
});
