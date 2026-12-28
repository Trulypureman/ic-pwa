/*
 * Service worker: keeps the app working offline and receives files shared
 * from other apps. Network first, cache as fallback.
 *
 * VERSION and FILES are filled in by the build (see vite.config.ts), so the
 * cache updates by itself on every deploy. Never edit them by hand.
 */
const V = 'synly-__VERSION__',
  S = 'ic-share',
  A = __FILES__;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(A)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((k) => Promise.all(k.filter((x) => x !== V && x !== S).map((x) => caches.delete(x)))),
  );
  self.clients.claim();
});

// Files shared from other apps (WhatsApp, Gallery…) arrive here as a POST.
async function share(req) {
  try {
    const fs = (await req.formData()).getAll('img').filter((f) => f && f.size),
      c = await caches.open(S);
    for (const k of await c.keys()) await c.delete(k);
    for (let i = 0; i < fs.length; i++)
      await c.put(
        new Request('shared/' + i),
        new Response(fs[i], {
          // keep the file name (Combine & Print sorts and lists by it)
          headers: {
            'content-type': fs[i].type || 'image/*',
            'x-name': encodeURIComponent(fs[i].name || ''),
          },
        }),
      );
  } catch (e) {}
  return Response.redirect(new URL('index.html?shared=1', self.registration.scope).href, 303);
}

self.addEventListener('fetch', (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method === 'POST' && u.pathname.endsWith('/share-target')) return e.respondWith(share(r));
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    fetch(r)
      .then((res) => {
        if (res.ok && !u.search) {
          const c = res.clone();
          caches.open(V).then((h) => h.put(r, c));
        }
        return res;
      })
      .catch(
        async () =>
          (await caches.match(r, { ignoreSearch: true })) ||
          (r.mode === 'navigate' && (await caches.match('index.html'))) ||
          Response.error(),
      ),
  );
});
