/* Dojoburo service worker.
   Pages always come from the network: a security console must never show an old
   state as if it were current. Only versioned files and the offline page are kept. */
const VERSION = 'dojoburo-__BUILD__'
// Files named after their content outlive a version: a page still open finds its own.
const FILES = 'dojoburo-files'
const OFFLINE = '/offline'
const SHELL = [OFFLINE, '/fr/offline', '/favicon.svg', '__ICON__', '/art/crew/rin.png', '/art/crew/sora.png', '/art/crew/sora-blink.png']

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION)
    await Promise.allSettled(SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' }))))
    // The offline page needs its own styles and font.
    const page = await cache.match(OFFLINE)
    const files = page ? [...(await page.text()).matchAll(/(?:href|src)="(\/_next\/static\/[^"]+\.(?:css|woff2))"/g)].map((m) => m[1]) : []
    await Promise.allSettled([...new Set(files)].map((url) => cache.add(url)))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION && key !== FILES) await caches.delete(key)
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return (await event.preloadResponse) || (await fetch(request)) } catch {
        const cache = await caches.open(VERSION)
        return (await cache.match(url.pathname.startsWith('/fr') ? '/fr/offline' : OFFLINE)) || new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain' } })
      }
    })())
    return
  }
  // Files whose name changes with their content.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith((async () => {
      const cache = await caches.open(FILES)
      const hit = await caches.match(request)
      if (hit) return hit
      const res = await fetch(request)
      if (res.ok) {
        const copy = res.clone()
        // Old versions leave the cache: the oldest files go first.
        event.waitUntil((async () => { await cache.put(request, copy); const old = (await cache.keys()).filter((r) => r.url.includes('/_next/static/')); for (const r of old.slice(0, Math.max(0, old.length - 150))) await cache.delete(r) })())
      }
      return res
    })())
    return
  }
  // Drawings: shown at once, checked behind with the server and not with the browser's own copy.
  if (/^\/(art|icons)\//.test(url.pathname) || SHELL.includes(url.pathname + url.search)) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION)
      const hit = await cache.match(request)
      const fresh = fetch(request, { cache: 'no-cache' }).then((res) => { if (res.ok) cache.put(request, res.clone()); return res })
      if (hit) { event.waitUntil(fresh.catch(() => undefined)); return hit }
      return fresh
    })())
  }
})
