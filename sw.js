// FINORA IA — Service Worker real (push + caché).
// Antes el SW se creaba como Blob en tiempo de ejecución, lo que no permite
// recibir Web Push ni instalar la PWA de forma fiable.
const CACHE_NAME = 'finora-ia-cache-v4';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // Precarga del cascaron (index trae iconos incrustados): abre offline.
  e.waitUntil(caches.open(CACHE_NAME).then((cache) =>
    Promise.allSettled(['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'].map((u) => cache.add(u)))
  ).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Mismo comportamiento de caché que tenía el SW blob: red primero,
// guardar copia y servir desde caché si no hay conexión.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Solo mismo origen: nunca cachear respuestas de Firebase/Google ni errores.
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(async () => {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      if (e.request.mode === 'navigate') {
        const shell = await caches.match('index.html', { ignoreSearch: true }) || await caches.match('./', { ignoreSearch: true });
        if (shell) return shell;
      }
      return Response.error();
    })
  );
});

// Web Push: llega aunque FINORA esté cerrada.
self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (_) {
    try { data = { body: e.data ? e.data.text() : '' }; } catch (_) { data = {}; }
  }
  const title = data.title || 'FINORA IA';
  const options = {
    body: data.body || 'Tienes avisos en FINORA.',
    icon: data.icon || 'icon-192.png',
    badge: data.badge || 'icon-192.png',
    tag: data.tag || 'finora-push',
    renotify: Boolean(data.renotify),
    data: { url: data.url || './' }
  };
  e.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const targetUrl = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
        if ('navigate' in client && client.url !== targetUrl) { try { await client.navigate(targetUrl); } catch (_) {} }
        return client.focus();
      }
    }
    if (clients.openWindow) return clients.openWindow(targetUrl);
  })());
});

// Si el navegador rota la suscripción, la página la re-registra al abrir;
// aquí solo se intenta re-suscribir con la misma clave si viene en el evento.
self.addEventListener('pushsubscriptionchange', (e) => {
  const key = e.oldSubscription && e.oldSubscription.options
    ? e.oldSubscription.options.applicationServerKey : null;
  if (!key) return;
  e.waitUntil(
    self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
      .catch(() => {})
  );
});
