import { precacheAndRoute } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'
import { CacheFirst } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'

// Inyectado automáticamente por vite-plugin-pwa al compilar
precacheAndRoute(self.__WB_MANIFEST)

registerRoute(
  ({ url }) => url.origin === 'https://cdn.sanity.io',
  new CacheFirst({
    cacheName: 'sanity-images-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 150, // Hasta 150 fotos guardadas en el teléfono
        maxAgeSeconds: 30 * 24 * 60 * 60, // Se conservan 30 días
      }),
    ],
  })
)

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

// Escuchar notificaciones Push entrantes
self.addEventListener('push', (event) => {
  if (!event.data) return
  const payload = event.data.json()

  event.waitUntil(
    self.registration.showNotification(payload.title || '¡Nuevo producto en DeTochoMorocho!', {
      body: payload.body || 'Mira lo nuevo que acaba de llegar al catálogo.',
      icon: '/pwa-512x512.png',
      badge: '/pwa-512x512.png',
      image: payload.image || undefined,
      data: { url: payload.url || '/' },
    })
  )
})

// Abrir el producto exacto cuando el cliente toca la notificación
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data?.url || '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus()
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
    })
  )
})