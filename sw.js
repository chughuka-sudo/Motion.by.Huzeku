const CACHE_NAME = 'motion-lab-shell-v2';
const APP_SHELL = ['./','./index.html','./styles.css','./app.js','./data/catalog.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).catch(error => console.warn('Motion Lab shell cache skipped:', error)));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('motion-lab-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const isAppShell = APP_SHELL.some(path => new URL(path, self.registration.scope).pathname === url.pathname);
  if (isAppShell) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) await (await caches.open(CACHE_NAME)).put(request, response.clone());
        return response;
      } catch {
        return (await caches.match(request, {ignoreSearch:true})) || Response.error();
      }
    })());
    return;
  }
  const isLibraryAsset = url.pathname.includes('/library/');
  const isSmallDownload = url.pathname.includes('/downloads/') && !/\.zip$/i.test(url.pathname);
  if (!isLibraryAsset && !isSmallDownload) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok) await (await caches.open(CACHE_NAME)).put(request, response.clone());
      return response;
    } catch {
      return (await caches.match(request)) || Response.error();
    }
  })());
});
