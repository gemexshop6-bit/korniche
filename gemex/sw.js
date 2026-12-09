/* Gemex service worker — بيخلي اللعبة تفتح من الشاشة الرئيسية وتشتغل على نت ضعيف */
const VERSION = 'gemex-2026-12-09-1fab430';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './loading.css',
  './controls.js', './flat.js', './street.js', './world.js',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
  './splash-1280x720.png', './vendor/three.module.js'
];
const MAX_CACHE_BYTES = 12 * 1024 * 1024;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isDoc = req.mode === 'navigate' || /\/index\.html$/.test(url.pathname) || /\/gemex\/?$/.test(url.pathname);
  if (isDoc) {
    // الشبكة الأول، والكاش لو النت قطع — عشان التحديث يوصل، والفتح البارد مايبقاش شاشة بيضا
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const c = await caches.open(VERSION);
        c.put(req, fresh.clone());
        return fresh;
      } catch (err) {
        const c = await caches.open(VERSION);
        return (await c.match(req)) || (await c.match('./index.html')) || new Response('<h1>Gemex</h1>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = await c.match(req);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      const len = Number(res.headers.get('content-length') || 0);
      if (res.ok && res.type === 'basic' && len < MAX_CACHE_BYTES) c.put(req, res.clone());
      return res;
    } catch (err) {
      return (await c.match(req)) || Response.error();
    }
  })());
});
