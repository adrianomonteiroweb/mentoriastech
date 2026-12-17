const CACHE_NAME = "mentoriastech-v2"
const OFFLINE_URL = "/offline.html"
const PRECACHE = ["/", "/content", "/jobs", "/schedule", OFFLINE_URL, "/images/elo/erro.webp"]

// Só páginas públicas entram no cache. Áreas com login (Minhas Mentorias, painéis)
// nunca são gravadas: têm dados pessoais e o aparelho pode ser compartilhado.
const PUBLIC_PAGES = ["/content", "/jobs", "/schedule", "/sobre"]
const STATIC_FILES = ["/images/", "/icons/"]

function isCacheable(pathname) {
  return (
    pathname === "/" ||
    PUBLIC_PAGES.some((page) => pathname === page || pathname.startsWith(page + "/")) ||
    STATIC_FILES.some((prefix) => pathname.startsWith(prefix))
  )
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)))
  self.skipWaiting()
})

// A troca de versão também apaga as páginas privadas guardadas pela versão anterior.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      ),
  )
  self.clients.claim()
})

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  const cacheable = isCacheable(url.pathname)
  const isNavigation = request.mode === "navigate"
  if (!cacheable && !isNavigation) return

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (cacheable && response.ok && !response.redirected) {
          const clone = response.clone()
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)))
        }
        return response
      })
      .catch(async () => {
        const cached = cacheable && (await caches.match(request))
        if (cached) return cached
        return (isNavigation && (await caches.match(OFFLINE_URL))) || Response.error()
      }),
  )
})
