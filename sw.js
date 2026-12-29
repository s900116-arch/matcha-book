// 離線快取（只管理 matcha-book- 開頭的快取，不動同網域其他 App）：網頁本體先抓網路（拿到最新版），失敗才用快取；圖片先用快取；GitHub API 一律走網路。
const CACHE='matcha-book-v2.35.88';
const SHELL = ['./', './index.html', './pricelist.html', './pricelist-table.html', './hojicha.html', './mytea.html', './recipes.html', './about.html', './edit.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/matcha-icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('matcha-book-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.hostname === 'api.github.com') return; // 雲端資料不快取
  const cacheFirst = url.pathname.includes('/img/') || url.pathname.includes('/icons/') || url.hostname === 'www.gstatic.com' || url.hostname.endsWith('gstatic.com');
  if (cacheFirst) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req)).then(hit => hit || fetch(req).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(req, cp))); } return res; })));
  } else if (url.origin === location.origin) {
    const isPage = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const cp = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(req, cp))); } // 只快取成功的回應
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match(req, { ignoreSearch: isPage }) // 網頁忽略 ?v= 版本參數
      .then(h => h || (req.mode === 'navigate' ? c.match('./index.html') : Response.error())))));
  }
});

// 上架通知：收到推播就跳通知，點通知打開官網
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || '鈞鈞抹茶帳', { body: d.body || '', tag: d.tag || 'matcha', icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow((e.notification.data && e.notification.data.url) || './'));
});
