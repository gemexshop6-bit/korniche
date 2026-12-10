/* Gemex service worker — بيخلي اللعبة تفتح من الشاشة الرئيسية وتشتغل على نت ضعيف */
// اسم الكاش مش رقم بحد يفتكره: كل مرة الـ SW نفسه يتغيّر بيتعمل كاش جديد،
// والأصول بتتحدث لوحدها (شوف fetch تحت) فمفيش نسخة قديمة تقعد على جهازه
const BUILD = 'gemex-v5';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './loading.css',
  './controls.js', './flat.js', './street.js', './world.js',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
  './splash-1280x720.png', './vendor/three.module.js'
];
const MAX_CACHE_BYTES = 72 * 1024 * 1024;   // اللعبة كلها ~50 ميجا، فالكاش بياخدها كلها

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(BUILD);
    await Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== BUILD).map((k) => caches.delete(k)));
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
        // no-store: جيت هاب بيحط max-age=600 على الملفات، فالـ HTTP cache بيرجّع
        // نسخة عشر دقايق قديمة حتى لو الـ SW نفسه جديد. ده كان بيخلي النشر
        // الجديد يوصل من تاني فتحة مش من أولها.
        const fresh = await fetch(req, { cache: 'no-store' });
        const c = await caches.open(BUILD);
        c.put(req, fresh.clone()).catch(() => {});
        return fresh;
      } catch (err) {
        const c = await caches.open(BUILD);
        return (await c.match(req)) || (await c.match('./index.html')) || new Response('<h1>Gemex</h1>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  // الكود بيتجاب من الشبكة الأول: لو نزل نشر جديد، الجهاز اللي عنده الكاش القديم
  // بياخد النسخة الجديدة من أول فتحة، مش من الفتحة اللي بعدها.
  const isCode = /\.(?:js|css|webmanifest)$/.test(url.pathname);
  if (isCode) {
    e.respondWith((async () => {
      const c = await caches.open(BUILD);
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh.ok) c.put(req, fresh.clone()).catch(() => {});
        return fresh;
      } catch (err) {
        return (await c.match(req)) || Response.error();
      }
    })());
    return;
  }
  // الأصول: بنسلّم من الكاش فورًا ونجيب نسخة جديدة من الشبكة في نفس الوقت ونحدّث الكاش،
  // فالتحديث بيوصل من غير ما نغيّر رقم بإيدينا، والفتح البارد بيفضل فوري
  e.respondWith((async () => {
    const c = await caches.open(BUILD);
    const hit = await c.match(req);
    const net = fetch(req).then((res) => {
      const len = Number(res.headers.get('content-length') || 0);
      if (res.ok && res.type === 'basic' && len < MAX_CACHE_BYTES) c.put(req, res.clone()).catch(() => {});
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    if (res) return res;
    return (await c.match(req)) || Response.error();
  })());
});
