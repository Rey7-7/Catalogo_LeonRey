import { precacheAndRoute } from 'workbox-precaching'

// Inyectado automáticamente por vite-plugin-pwa al compilar
precacheAndRoute(self.__WB_MANIFEST)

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