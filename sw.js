'use strict';

const scope = new URL(self.registration.scope);
const cachePrefix = 'veloburo-offline:' + scope.pathname + ':';
const cacheName = cachePrefix + 'v1';
const fallback = {
  ru: new URL('assets/pwa/offline-ru.html', scope).href,
  en: new URL('assets/pwa/offline-en.html', scope).href
};

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(Object.values(fallback))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(cachePrefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  // Do not cache HTML, GPX, map tiles, third-party data or editor requests.
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== scope.origin
      || !url.pathname.startsWith(scope.pathname)) return;
  event.respondWith((async () => {
    try { return await fetch(request); }
    catch (error) {
      const language = /^en(?:\/|$)/.test(url.pathname.slice(scope.pathname.length)) ? 'en' : 'ru';
      const cached = await (await caches.open(cacheName)).match(fallback[language]);
      if (!cached) throw error;
      return cached;
    }
  })());
});
