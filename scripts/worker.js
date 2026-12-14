/* global assets, release */
const prefix = 'shtab2-shell-v1-'
const key = prefix + release
const base = self.registration.scope
const urls = new Set(assets.map(path => new URL(path, base).href))

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(key)
    try {
      await cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' })))
      // An SPA fallback can return index.html with status 200 for a missing chunk.
      await Promise.all([...urls].filter(url=>/\.(js|css)$/.test(url)).map(async url=>{
        const response=await cache.match(url)
        const type=response?.headers.get('content-type')??''
        if(!(url.endsWith('.css') ? type.includes('text/css') : type.includes('javascript')))
          throw Error('Не удалось загрузить файл сборки')
      }))
    } catch(error) {
      await caches.delete(key)
      throw error
    }
  })())
})

self.addEventListener('message', event => {
  if (event.data === 'activate-release') event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== key)
    // The initiating tab reloads. Other open tabs may still import the preceding release.
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true})
    if(tabs.filter(tab=>tab.url.startsWith(base)).length>1)old.pop()
    await Promise.all(old.map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(base)) return
  if (/^card-game(?:[\/?#]|$)/.test(req.url.slice(base.length))) return
  const target = req.mode === 'navigate' ? new URL('index.html', base).href : req.url
  if (!urls.has(target)) {
    if(target.startsWith(base+'assets/') && /-[\w-]+\.(js|css)$/.test(target)){
      event.respondWith((async()=>{
        for(const name of await caches.keys()){
          if(name===key||!name.startsWith(prefix))continue
          const hit=await caches.match(target,{cacheName:name})
          if(hit)return hit
        }
        return fetch(req)
      })())
    }
    return
  }
  event.respondWith((async () => {
    const cache = await caches.open(key)
    return await cache.match(target) ?? fetch(req)
  })())
})
