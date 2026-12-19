const CACHE_NAME = 'pc119-static-v2';
const CORE_ASSETS = ['/', '/index.html', '/manifest.json', '/logo.png'];
const STATIC_ASSET_PREFIXES = ['/assets/'];
const STATIC_ASSET_PATHS = new Set(['/manifest.json', '/logo.png']);

function isDevOrModuleRequest(url) {
  const { pathname, searchParams } = url;
  if (
    pathname.startsWith('/@') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/')
  ) {
    return true;
  }
  if (
    searchParams.has('t') ||
    searchParams.has('v') ||
    searchParams.has('import') ||
    searchParams.has('direct')
  ) {
    return true;
  }
  return false;
}

function isCacheableStaticAsset(url) {
  const { pathname } = url;
  if (STATIC_ASSET_PATHS.has(pathname)) return true;
  if (STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }
  return /\.(png|jpe?g|svg|webp|ico|woff2?|json)$/i.test(pathname);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept cross-origin API calls (e.g., Google Apps Script)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never intercept Vite dev server, HMR, source files, or optimized deps
  if (isDevOrModuleRequest(url)) {
    return;
  }

  // Network-first for HTML navigations with cache fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Only cache known static assets
  if (!isCacheableStaticAsset(url)) {
    return;
  }

  // Stale-while-revalidate for same-origin static assets only
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
