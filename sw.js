// 鬼とツバメ：ネットが無くても遊べるように全部を控える。ネットがあれば新しいほうを使う
const CACHE = 'oni-tsubame-v21';
const FILES = ['./', 'game.js', 'party.js', 'manifest.webmanifest', 'font/dai-v20.woff2', 'font/hon-v20.woff2', 'icon-192.png', 'icon-512.png', 'favicon-32.png',
  ...['title', 'strike-v2', 'watch', 'safe', 'zapped', 'sky'].map(n => `img/${n}.jpg`), ...[0, 1, 2, 3].map(n => `img/cloud${n}.webp`), ...[1, 2, 3].map(n => `img/num${n}.webp`), 'img/swallow.webp'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('oni-tsubame-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const key = r.mode === 'navigate' ? './' : r;
  const net = () => { const c = new AbortController(), t = setTimeout(() => c.abort(), 3000);
    return fetch(r.mode === 'navigate' ? r.url : r, { cache: 'no-cache', signal: c.signal }).then(x => { clearTimeout(t); if (x.ok) { const y = x.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(key, y))); } return x; }); };
  const hit = () => caches.match(key, { ignoreSearch: true });
  // 絵と字は控えを先に、ページとプログラムはネットを先に
  e.respondWith(/\/(img|font)\//.test(u.pathname) ? hit().then(h => h || net()) : net().catch(() => hit().then(h => h || Response.error())));
});
