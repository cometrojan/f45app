// 앱 파일만 캐시한다. 온라인이면 항상 새 파일을 먼저 받고, 오프라인이면 캐시를 쓴다. GitHub API는 건드리지 않는다.
const CACHE = 'flog-v8';
const FILES = ['./', 'index.html', 'manifest.json', 'css/tokens.css', 'css/components.css', 'css/app.css', 'assets/icons.svg', 'assets/programs.svg', 'assets/empty.svg', 'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png',
  ...['theme', 'app', 'model', 'store', 'github', 'importer', 'ui', 'charts', 'views/home', 'views/records', 'views/cross', 'views/peak', 'views/peakplan', 'views/moves', 'moves', 'programs', 'logos', 'views/login', 'qr', 'views/session', 'views/stats', 'views/challenge', 'views/perf', 'views/settings'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('flog-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
