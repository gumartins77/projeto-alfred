/* Service worker — Relatórios de Manutenção (v2)
 * Estratégias:
 *  - Navegação (HTML): network-first, com fallback para cache e depois /offline.html
 *  - Assets estáticos do Next (/_next/static, imutáveis): cache-first
 *  - Ícones/manifest: stale-while-revalidate
 *  - Qualquer requisição de outra origem (ex.: API do Supabase) NÃO é interceptada,
 *    para nunca servir dados de usuário a partir do cache.
 */
const VERSION = 'v2.0.1';
const STATIC_CACHE = `static-${VERSION}`;
const PAGES_CACHE = `pages-${VERSION}`;
const OFFLINE_URL = '/offline.html';
const PRECACHE = [OFFLINE_URL, '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/logo.png'];

// Cache do service worker da v1, que guardava o HTML de "/" para sempre.
const LEGACY_CACHE = 'relatorios-cache-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      await (await caches.open(STATIC_CACHE)).addAll(PRECACHE);
      // Vindo da v1: o HTML antigo em cache aponta para arquivos que não existem mais,
      // então assumimos o controle imediatamente em vez de esperar o app ser fechado.
      if (await caches.has(LEGACY_CACHE)) await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, PAGES_CACHE]);
      const keys = await caches.keys();
      const fromLegacy = keys.includes(LEGACY_CACHE);
      await Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)));
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
      // Recarrega janelas que ainda exibem o HTML quebrado da v1.
      if (fromLegacy) {
        const windows = await self.clients.matchAll({ type: 'window' });
        await Promise.all(windows.map((client) => client.navigate(client.url).catch(() => {})));
      }
    })()
  );
});

// O app pede para ativar a nova versão quando o usuário clica em "Atualizar".
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirstPage(event) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const preloaded = await event.preloadResponse;
    const response = preloaded || (await fetch(event.request));
    if (response.ok && response.type === 'basic') cache.put(event.request, response.clone());
    return response;
  } catch {
    return (await cache.match(event.request)) || (await caches.match(OFFLINE_URL)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(STATIC_CACHE)).put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(event.request);
  const network = fetch(event.request)
    .then((response) => {
      if (response.ok) cache.put(event.request, response.clone());
      return response;
    })
    .catch(() => cached);
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  return network;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase e terceiros: sempre rede.

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(event));
    return;
  }
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (/\.(png|svg|ico|webmanifest|woff2?)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
