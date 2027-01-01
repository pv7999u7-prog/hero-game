// 星光勇者 · Service Worker（離線快取與增量更新；改版只重抓有變動的資產）
const SW_VER = '20270101e';
const CORE_CACHE = `hero-core-${SW_VER}`;
const ASSET_CACHE = `hero-assets-${SW_VER}`;
const META_CACHE = 'hero-meta-v1';
const HASH_KEY = './__asset_hashes.json';

function baseUrl() {
  return new URL('./', self.location.href).href;
}

function relPathOf(urlObj) {
  const base = new URL('./', self.location.href);
  if (urlObj.origin !== base.origin) return null;
  if (!urlObj.pathname.startsWith(base.pathname)) return null;
  return urlObj.pathname.slice(base.pathname.length);
}

function canonicalAssetUrl(relPath) {
  return new URL(relPath, baseUrl()).href;
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil((async () => {
    try {
      const core = await caches.open(CORE_CACHE);
      await core.add(new Request(canonicalAssetUrl('index.html'), { cache: 'reload' }));
    } catch (_) {}
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      // 1. 讀取新清單與舊雜湊表，把未改動的資產直接從舊快取搬移到新版本快取（省流量、不重抓）
      const keys = await caches.keys();
      const oldAssetNames = keys.filter(k => k.startsWith('hero-assets-') && k !== ASSET_CACHE);
      const oldCoreNames = keys.filter(k => k.startsWith('hero-core-') && k !== CORE_CACHE);

      if (oldAssetNames.length) {
        const [metaC, newAssetC] = await Promise.all([
          caches.open(META_CACHE),
          caches.open(ASSET_CACHE),
        ]);
        let oldHashes = {};
        try {
          const hr = await metaC.match(canonicalAssetUrl(HASH_KEY));
          if (hr) oldHashes = await hr.json();
        } catch (_) {}

        let manifest = null;
        try {
          const mr = await fetch(canonicalAssetUrl(`assets/manifest.json?v=${SW_VER}`), { cache: 'no-store' });
          if (mr.ok) manifest = await mr.json();
        } catch (_) {}

        const newHashes = {};
        if (manifest && Array.isArray(manifest.assets)) {
          const oldCaches = await Promise.all(oldAssetNames.map(k => caches.open(k)));
          for (const item of manifest.assets) {
            const url = canonicalAssetUrl(item.p);
            if (oldHashes[item.p] && oldHashes[item.p] === item.h) {
              for (const oc of oldCaches) {
                const hit = await oc.match(url);
                if (hit) {
                  await newAssetC.put(url, hit.clone());
                  newHashes[item.p] = item.h;
                  break;
                }
              }
            }
          }
          await metaC.put(canonicalAssetUrl(HASH_KEY), new Response(JSON.stringify(newHashes), {
            headers: { 'Content-Type': 'application/json' },
          }));
        }
      }

      // 2. 清理舊版本快取
      await Promise.all([...oldAssetNames, ...oldCoreNames].map(k => caches.delete(k)));
    } catch (_) {}
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const rel = relPathOf(url);
  if (rel === null) return;

  // version.txt、manifest.json 與 sw.js 一律網路優先（離線平滑退回快取／目前版號）
  if (rel === 'version.txt') {
    event.respondWith(
      fetch(req).catch(() => new Response(SW_VER, { headers: { 'Content-Type': 'text/plain' } }))
    );
    return;
  }
  if (rel === 'assets/manifest.json') {
    event.respondWith((async () => {
      const core = await caches.open(CORE_CACHE);
      const canon = canonicalAssetUrl(rel);
      try {
        const res = await fetch(req);
        if (res && res.ok) core.put(canon, res.clone()).catch(() => {});
        return res;
      } catch (_) {
        return (await core.match(canon)) || new Response('{}', { headers: { 'Content-Type': 'application/json' } });
      }
    })());
    return;
  }
  if (rel === 'sw.js') {
    event.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }

  // 主頁面導航：網路優先，離線直接從 CORE_CACHE 載入 index.html
  if (req.mode === 'navigate' || rel === '' || rel === 'index.html') {
    event.respondWith((async () => {
      const core = await caches.open(CORE_CACHE);
      const indexUrl = canonicalAssetUrl('index.html');
      try {
        const res = await fetch(req);
        if (res && res.ok) core.put(indexUrl, res.clone());
        return res;
      } catch (_) {
        return (await core.match(indexUrl)) || (await caches.match(req, { ignoreSearch: true })) || new Response('離線中，請先連線下載遊戲資源', { status: 503 });
      }
    })());
    return;
  }

  // 遊戲資產（assets/、models/）：快取優先（忽略 ?v= 統一以純路徑比對）
  if (rel.startsWith('assets/') || rel.startsWith('models/')) {
    event.respondWith((async () => {
      const canon = canonicalAssetUrl(rel);
      const cache = await caches.open(ASSET_CACHE);
      const hit = await cache.match(canon);
      if (hit) return hit;
      // 過渡期兼容舊版資產快取
      const anyHit = await caches.match(canon);
      if (anyHit) return anyHit;
      const res = await fetch(req);
      if (res && res.ok && res.status === 200) {
        cache.put(canon, res.clone()).catch(() => {});
      }
      return res;
    })());
    return;
  }

  // 程式碼與學習題庫（js / css / lib / study）：快取優先（同版號零延遲，離線可用）
  if (rel.endsWith('.js') || rel.endsWith('.css') || rel.endsWith('.png') || rel.startsWith('lib/') || rel.startsWith('study/')) {
    // 指定了別的版本號就直接上網拿，絕不能用這一版的快取頂替（否則更新後會一直跑舊程式）
    const want = url.searchParams.get('v');
    if (want && want !== SW_VER) { event.respondWith(fetch(req).catch(() => caches.match(canonicalAssetUrl(rel)).then(h => h || Response.error()))); return; }
    event.respondWith((async () => {
      const core = await caches.open(CORE_CACHE);
      const canon = canonicalAssetUrl(rel);
      const hit = await core.match(canon);
      if (hit) return hit;
      const res = await fetch(new Request(req, { cache: 'no-cache' }));   // 存進快取前一定跟伺服器確認是最新的
      if (res && res.ok && res.status === 200) {
        core.put(canon, res.clone()).catch(() => {});
      }
      return res;
    })());
  }
});
