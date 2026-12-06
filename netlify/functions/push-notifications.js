import { createClient } from '@sanity/client'
import * as webpush from 'web-push'

const sanityClient = createClient({
  projectId: process.env.VITE_SANITY_PROJECT_ID,
  dataset: process.env.VITE_SANITY_DATASET || 'production',
  apiVersion: '2024-01-01',
  token: process.env.SANITY_WRITE_TOKEN,
  useCdn: false,
})

webpush.setVapidDetails(
  'mailto:soporte@detochomorocho.com',
  process.env.VITE_VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
)

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Método no permitido' }) }
  }

  try {
    const body = JSON.parse(event.body || '{}')

    // 1. GUARDAR SUSCRIPCIÓN DESDE EL NAVEGADOR DEL CLIENTE
    if (body.action === 'subscribe' && body.subscription?.endpoint) {
      const { subscription } = body
      const existing = await sanityClient.fetch(
        `*[_type == "pushSubscription" && endpoint == $endpoint][0]._id`,
        { endpoint: subscription.endpoint }
      )

      if (!existing) {
        await sanityClient.create({
          _type: 'pushSubscription',
          endpoint: subscription.endpoint,
          subscriptionJson: JSON.stringify(subscription),
        })
      }

      return { statusCode: 200, body: JSON.stringify({ subscribed: true }) }
    }

    // 2. DISPARO DESDE WEBHOOK DE SANITY AL CREAR UN PRODUCTO
    const webhookSecret = event.headers['x-webhook-secret']
    if (webhookSecret !== process.env.WEBHOOK_SECRET) {
      return { statusCode: 401, body: JSON.stringify({ error: 'No autorizado' }) }
    }

    // Sanity envía el documento creado en el body del webhook
    const { name, price, slug, imageUrl } = body
    if (!name) {
      return { statusCode: 200, body: JSON.stringify({ skipped: true }) }
    }

    const subscribers = await sanityClient.fetch(
      `*[_type == "pushSubscription"]{ _id, subscriptionJson }`
    )

    const payload = JSON.stringify({
      title: `¡Nuevo: ${name}!`,
      body: price ? `Disponible por $${price}. Toca para ver detalles.` : 'Recién agregado al catálogo.',
      image: imageUrl || undefined,
      url: slug ? `/productos/${slug}` : '/',
    })

    await Promise.allSettled(
      subscribers.map(async (sub) => {
        try {
          await webpush.sendNotification(JSON.parse(sub.subscriptionJson), payload)
        } catch (err) {
          // Si el cliente revocó permisos o desinstaló la PWA (404 o 410), limpiamos su registro
          if (err.statusCode === 404 || err.statusCode === 410) {
            await sanityClient.delete(sub._id)
          }
        }
      })
    )

    return { statusCode: 200, body: JSON.stringify({ sent: subscribers.length }) }
  } catch (error) {
    return { statusCode: 500, body: JSON.stringify({ error: error.message }) }
  }
}