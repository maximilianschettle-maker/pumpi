// Pumpi Service Worker: App-Shell und Assets offline. Alle Trainingsdaten liegen in IndexedDB,
// hier wird nur der Programmcode gecacht.
const VERSION = 'pumpi-v53'
const SHELL = ['./', './manifest.webmanifest']

// Beim Installieren die Startseite laden und alle dort verlinkten Dateien (Skript, Styles, Icons)
// gleich mit in den Cache legen. So lÃ¤uft die App schon nach dem ersten Besuch ohne Netz.
async function precache() {
  const cache = await caches.open(VERSION)
  const res = await fetch('./index.html', { cache: 'no-cache' })
  const html = await res.clone().text()
  await cache.put('./index.html', res)
  const urls = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1])
  await cache.addAll([...new Set([...SHELL, ...urls])])
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // Navigation (index.html): erst Netz, sonst Cache. So kommen Updates zuverlÃ¤ssig an.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const kopie = res.clone()
          caches.open(VERSION).then((c) => c.put('./index.html', kopie))
          return res
        })
        .catch(() => caches.match('./index.html')),
    )
    return
  }

  // Gehashte Assets und Icons: Cache zuerst, sonst Netz und nachcachen.
  event.respondWith(
    caches.match(req).then(
      (treffer) =>
        treffer ||
        fetch(req).then((res) => {
          if (res.ok) {
            const kopie = res.clone()
            caches.open(VERSION).then((c) => c.put(req, kopie))
          }
          return res
        }),
    ),
  )
})

// Tippen auf eine Mitteilung holt die App nach vorn. Nennt die Mitteilung eine Seite (laufendes Training), wird sie geöffnet.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const hash = event.notification.data && event.notification.data.hash
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      if (!list[0]) return self.clients.openWindow(hash ? './' + hash : './')
      const client = await list[0].focus()
      if (hash) client.postMessage({ type: 'pumpi-open', hash })
    }),
  )
})
