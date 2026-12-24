// DailyStudy・爸媽學習看板 Service Worker（離線快取＋Web Push 通知＋點擊跳轉該年級當天）
// 完全獨立於其他專案
const PREFIX = 'hero-parent-';
const VERSION = PREFIX + 'v1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// 網路優先，離線時回退快取；圖示交給瀏覽器直接抓取（iOS 加入主畫面相容）
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const reqUrl = new URL(e.request.url);
  if (reqUrl.origin !== location.origin) return;
  if (e.request.destination === 'image') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

// 收到推播通知（完成學習 / 21:00 未完成提醒 / 測試推播）
self.addEventListener('push', (e) => {
  let m = {};
  try {
    m = e.data ? e.data.json() : {};
  } catch (err) {
    m = { body: e.data ? e.data.text() : '' };
  }
  const title = m.title || '📚 DailyStudy・每日學習通知';
  const body = m.body || '打開爸媽看板查看今日學習成果。';
  const targetUrl = m.url || (m.grade ? `./?grade=${encodeURIComponent(m.grade)}${m.date ? '&date=' + encodeURIComponent(m.date) : ''}` : './');
  e.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: m.tag || 'hero-study-push',
      data: {
        url: targetUrl,
        grade: m.grade || '',
        date: m.date || '',
      },
      icon: 'icon-192.png',
      badge: 'icon-192.png',
    })
  );
});

// 點推播通知：打開看板並跳到該年級當天
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const nd = (e.notification && e.notification.data) || {};
  const relUrl = nd.url || './';
  const fullUrl = new URL(relUrl, self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const existing = list.find((c) => c.url && c.url.startsWith(self.registration.scope));
      if (existing) {
        existing.postMessage({
          type: 'jump',
          grade: nd.grade || '',
          date: nd.date || '',
          url: relUrl,
        });
        return existing.focus();
      }
      return self.clients.openWindow(fullUrl);
    })
  );
});
