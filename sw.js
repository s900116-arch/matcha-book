// 離線快取（只管理 matcha-book- 開頭的快取，不動同網域其他 App）：網頁本體先抓網路（拿到最新版），失敗才用快取；圖片先用快取；GitHub API 一律走網路。
const CACHE = 'matcha-book-v2.21.0';
const SHELL = ['./', './index.html', './pricelist.html', './pricelist-table.html', './hojicha.html', './mytea.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/matcha-icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('matcha-book-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.hostname === 'api.github.com') return; // 雲端資料不快取
  const cacheFirst = url.pathname.includes('/img/') || url.pathname.includes('/icons/') || url.hostname === 'www.gstatic.com' || url.hostname.endsWith('gstatic.com');
  if (cacheFirst) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return res; })));
  } else if (url.origin === location.origin) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return res; }).catch(() => caches.match(req).then(h => h || caches.match('./index.html'))));
  }
});
