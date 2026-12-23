const CACHE = 'seznam-v3';
const FILES = ['./', './icon-180.png', './icon-512.png', './icon-zelena-180.png', './icon-cerna-180.png', './manifest.webmanifest'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// One offline copy per file, whatever ?vzhled=… the address carries.
const keyOf = url => { const u = new URL(url); u.search = ''; u.hash = '';
  if (u.pathname.endsWith('/index.html')) u.pathname = u.pathname.slice(0, -'index.html'.length); return u.href; };
// Only the app's own files; requests to GitHub (synchronisation) always go straight to the network.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = keyOf(e.request.url);
  const fresh = () => fetch(key, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  if (e.request.mode === 'navigate') {
    // the page itself: newest version when online (wait up to 4 s), offline copy otherwise
    e.respondWith((async () => {
      const cached = await caches.match(key);
      const net = fresh().catch(() => null);
      const timeout = new Promise(res => setTimeout(() => res(null), cached ? 4000 : 30000));
      const r = await Promise.race([net, timeout]);
      return (r && r.ok ? r : null) || cached || (await net) || new Response('Offline', { status: 503 });
    })());
    return;
  }
  // icons and the like: offline copy first, refreshed in the background
  e.respondWith((async () => {
    const cached = await caches.match(key);
    const net = fresh().catch(() => cached);
    return cached || net;
  })());
});
