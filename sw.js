/* 민서·이준 한자 서당 서비스 워커 — 이미지/아이콘 캐시 우선, HTML/manifest 네트워크 우선 + 오프라인 캐시 */
const IMG_CACHE = 'hanja-img-v1';
const APP_CACHE = 'hanja-app-v1';
const APP_SHELL = ['./', './index.html', './manifest.webmanifest'];
const IMG_ASSETS = [
  './img/home-bg.webp',
  './img/shop-bg.webp',
  './img/cust-cat.webp',
  './img/cust-penguin.webp',
  './img/cust-rabbit.webp',
  './img/cust-tiger.webp',
  './img/mascot-scroll.webp',
  './img/ink-brush.webp',
  './img/icon-192.png',
  './img/icon-512.png',
  './img/icon-mask-192.png',
  './img/icon-mask-512.png',
  './img/apple-touch-icon.png',
  './img/favicon.png',
  './img/og.jpg',
  './fonts/jua.woff'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const img = await caches.open(IMG_CACHE);
    await Promise.allSettled(IMG_ASSETS.map(u => img.add(new Request(u, { cache: 'reload' }))));
    const app = await caches.open(APP_CACHE);
    await Promise.allSettled(APP_SHELL.map(u => app.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== IMG_CACHE && k !== APP_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const isAsset = /\.(webp|png|jpg|jpeg|woff2?|svg|ico)$/i.test(url.pathname);
  if (isAsset) {
    event.respondWith((async () => {
      const cache = await caches.open(IMG_CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (e) {
        return hit || Response.error();
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(APP_CACHE);
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (e) {
      const hit = await cache.match(req);
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const idx = await cache.match('./index.html');
        if (idx) return idx;
      }
      return new Response('오프라인 상태예요', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
