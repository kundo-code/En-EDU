const CACHE = 'word-adventure-v2.9.3-books-1';
const CORE = [
  './academy-catalog.js', './ocr-import.js', './speech-log.js', './practice.js', './academy.js', './academy-state.js', './academy-data.js', './academy.css', './', './index.html', './school.html', './phonics.html', './register.js', './sound.js',
  './sfx/alexzavesa-water-drop-tap-4-463593.mp3',
  './sfx/sound_garage-cat-meow-8-fx-306184.mp3',
  './sfx/tanweraman-angry-cat-hq-sound-effect-240675.mp3', './cat.js', './cat-motion.js', './music.js', './garden.mp3', './cozy.mp3',
  './lulu.webp', './momo.webp', './milky.webp', './coco.webp', './growth.js',
  './smart.html', './smart.js', './smart-data.js', './library.html', './library.js',
  './v2.html', './v2-engine.js', './v2-home.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './adventure.html', './adventure.css',
  './adventure-state.js', './adventure.js', './scenes/garden.webp',
  './scenes/study.webp', './scenes/map.webp', './scenes/shop.webp'
];
const OCR = [
  './ocr/tesseract.min.js', './ocr/worker.min.js', './ocr/tesseract-core.wasm.js',
  './ocr/tesseract-core.wasm', './ocr/eng.traineddata.gz', './ocr/kor.traineddata.gz'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const keys = await caches.keys();
    const oldKeys = keys.filter(key => key.startsWith('word-adventure-') && key !== CACHE);
    for (const path of OCR) {
      for (const key of [...oldKeys].reverse()) {
        const item = await (await caches.open(key)).match(path);
        if (!item) continue;
        await cache.put(path, item);
        break;
      }
    }
    await Promise.all(oldKeys.map(key => caches.delete(key)));
    await self.clients.claim();
    await Promise.allSettled(OCR.map(async path => {
      if (!await cache.match(path)) await cache.add(path);
    }));
  })());
});

async function serve(request, url) {
  const cache = await caches.open(CACHE);
  let cached = await cache.match(request, {ignoreSearch: request.mode === 'navigate'});
  if (!cached && request.mode === 'navigate') {
    const scope = new URL(self.registration.scope);
    const page = url.pathname.slice(scope.pathname.length).replace(/\/$/, '');
    const html = './' + (page || 'index') + '.html';
    if (CORE.includes(html)) cached = await cache.match(html);
  }
  if (cached && request.headers.has('range') && /\.mp3$/i.test(url.pathname)) {
    const bytes = await cached.arrayBuffer();
    const length = bytes.byteLength;
    const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range'));
    const invalid = () => new Response(null, {status: 416, headers: {'Content-Range': 'bytes */' + length}});
    if (!match || (!match[1] && !match[2])) return invalid();
    const start = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(length - 1, Number(match[2])) : length - 1;
    if (start >= length || end < start) return invalid();
    return new Response(bytes.slice(start, end + 1), {
      status: 206,
      headers: {
        'Content-Type': 'audio/mpeg', 'Content-Range': 'bytes ' + start + '-' + end + '/' + length,
        'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes'
      }
    });
  }
  if (cached) return cached;
  const response = await fetch(request);
  const relative = './' + url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (response.ok && OCR.includes(relative)) {
    try { await cache.put(request, response.clone()); } catch {}
  }
  return response;
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method === 'GET' && url.origin === self.location.origin) {
    event.respondWith(serve(event.request, url));
  }
});
