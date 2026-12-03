'use strict';

// Isolate fallback caches when the app is hosted under different paths.
const scope = new URL(self.registration.scope);
const cachePrefix = 'veloburo-offline:' + scope.pathname + ':';
const cacheName = cachePrefix + 'v1';
const fallback = {
  ru: new URL('assets/pwa/offline-ru.html', scope).href,
  en: new URL('assets/pwa/offline-en.html', scope).href
};

// Preload only the self-contained error pages; all editorial content stays online.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(Object.values(fallback))));
});
// Remove old caches for this scope without touching other apps on the origin.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(cachePrefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  // A top-level browser navigation can still be to a GPX, image or API URL.
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== scope.origin
      || !url.pathname.startsWith(scope.pathname)) return;
  const relativePath = url.pathname.slice(scope.pathname.length);
  const filename = relativePath.split('/').pop();
  if (/^(?:api|assets|data)(?:\/|$)/.test(relativePath)
      || (filename.includes('.') && !filename.toLowerCase().endsWith('.html'))) return;
  event.respondWith((async () => {
    // Keep real HTTP responses (including 404); only a network failure gets a fallback.
    try { return await fetch(request); }
    catch (error) {
      const language = /^en(?:\/|$)/.test(relativePath) ? 'en' : 'ru';
      const cached = await (await caches.open(cacheName)).match(fallback[language]);
      if (!cached) throw error;
      return cached;
    }
  })());
});
