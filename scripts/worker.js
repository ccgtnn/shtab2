/* global assets, release */
const prefix = 'shtab2-shell-v1-'
const key = prefix + release
const base = self.registration.scope
const urls = new Set(assets.map(path => new URL(path, base).href))

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(key)
    await cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' })))
  })())
})

self.addEventListener('message', event => {
  if (event.data === 'activate-release') event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== key)
    await Promise.all(old.map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(base)) return
  const target = req.mode === 'navigate' ? new URL('index.html', base).href : req.url
  if (!urls.has(target)) return
  event.respondWith((async () => {
    const cache = await caches.open(key)
    return await cache.match(target) ?? fetch(req)
  })())
})
