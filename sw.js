// FitTrack offline helper.
// Network first, always: when you are online you get the newest version straight from the site, exactly as before,
// so the update banner keeps working. Only when the network fails (no signal at the gym) does it answer from the
// copy it saved the last time. It only handles this site's own files: Supabase (your data and sync) and the food
// database are never touched or cached here.
const CACHE = 'fittrack-offline-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;   // only this site's own files
  if (u.searchParams.has('cb')) return;                                   // the update check always goes to the network
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res.ok && res.type === 'basic') {
        const copy = res.clone(), c = await caches.open(CACHE);
        // keep one copy per file: drop older versions such as script.js?v=21 when v=22 arrives
        for (const k of await c.keys()) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) await c.delete(k); }
        await c.put(r, copy);
      }
      return res;
    } catch (err) {
      const c = await caches.open(CACHE);
      const hit = await c.match(r) || await c.match(r, {ignoreSearch:true}) || (r.mode === 'navigate' ? await c.match('./', {ignoreSearch:true}) || await c.match('index.html', {ignoreSearch:true}) : null);
      if (hit) return hit;
      throw err;
    }
  })());
});
