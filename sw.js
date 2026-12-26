// FINORA IA — Service Worker real (push + caché).
// Antes el SW se creaba como Blob en tiempo de ejecución, lo que no permite
// recibir Web Push ni instalar la PWA de forma fiable.
const CACHE_NAME = 'finora-ia-cache-v6';
// Código externo que FINORA necesita para arrancar (estilos, Firebase y
// fuente). Se guarda en la caché del navegador de este dispositivo en la
// primera visita con internet, para que después abra sin conexión.
// Solo estos archivos públicos de código/fuente: nunca datos de Firebase,
// Google, Gemini ni respuestas de APIs.
const CDN_CACHE_NAME = 'finora-cdn-cache-v1';
const CDN_PRECACHE = [
  'https://cdn.tailwindcss.com',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'
];
function isCacheableCdn(url) {
  return (url.hostname === 'cdn.tailwindcss.com') ||
    (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) ||
    (url.hostname === 'fonts.googleapis.com' && url.pathname.startsWith('/css')) ||
    (url.hostname === 'fonts.gstatic.com');
}
async function precacheCdn() {
  const cache = await caches.open(CDN_CACHE_NAME);
  await Promise.allSettled(CDN_PRECACHE.map(async (u) => {
    const res = await fetch(u, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) return;
    await cache.put(u, res.clone());
    // La hoja de la fuente apunta a los archivos .woff2: guardarlos también.
    if (u.includes('fonts.googleapis.com')) {
      const css = await res.text().catch(() => '');
      const fontUrls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]);
      await Promise.allSettled(fontUrls.map(async (fu) => {
        const fr = await fetch(fu, { mode: 'cors', credentials: 'omit' });
        if (fr.ok) await cache.put(fu, fr);
      }));
    }
  }));
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  // Precarga del cascaron (index trae iconos incrustados): abre offline.
  e.waitUntil(Promise.allSettled([
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'privacidad.html', 'terminos.html'].map((u) => cache.add(u)))
    ),
    precacheCdn()
  ]).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME && k !== CDN_CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Mismo comportamiento de caché que tenía el SW blob: red primero,
// guardar copia y servir desde caché si no hay conexión.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Manifiesto de actualizaciones y APK: siempre de la red, nunca de caché,
  // para que FINORA detecte la versión nueva en cuanto se publica.
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('.apk') || url.pathname.includes('.apk.b64')) return;
  // Código/fuente de CDN permitidos: caché primero (arranque sin internet)
  // y actualización en segundo plano cuando sí hay conexión.
  if (url.origin !== self.location.origin) {
    if (!isCacheableCdn(url)) return; // nunca datos de Firebase/Google/APIs
    e.respondWith((async () => {
      const cache = await caches.open(CDN_CACHE_NAME);
      const hit = await cache.match(e.request, { ignoreSearch: url.hostname === 'cdn.tailwindcss.com' });
      const refresh = fetch(e.request).then((res) => {
        if (res.ok) cache.put(e.request, res.clone()).catch(() => {});
        return res;
      }).catch(() => null);
      if (hit) { e.waitUntil(refresh.catch(() => {})); return hit; }
      const res = await refresh;
      return res || Response.error();
    })());
    return;
  }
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
