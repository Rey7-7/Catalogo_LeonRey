import { useState, useEffect } from 'react'
import { BellRing } from 'lucide-react';
import { Download } from 'lucide-react';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)))
}

export default function CatalogPwaBar() {
  const [installPrompt, setInstallPrompt] = useState(null)
  const [notifPermission, setNotifPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  )
  const [subscribing, setSubscribing] = useState(false)
  const isAdmin = Boolean(localStorage.getItem("leonrey_admin_token"));

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault()
      setInstallPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall)
  }, [])

  const handleInstall = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    const { outcome } = await installPrompt.userChoice
    if (outcome === 'accepted') setInstallPrompt(null)
  }

  const handleEnableNotifications = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      alert('Tu navegador no soporta notificaciones push (en iPhone debes instalar la app primero).')
      return
    }

    setSubscribing(true)
    try {
      const permission = await Notification.requestPermission()
      setNotifPermission(permission)
      if (permission !== 'granted') return

      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(import.meta.env.VITE_VAPID_PUBLIC_KEY),
      })

      await fetch('/.netlify/functions/push-notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'subscribe', subscription }),
      })
    } catch (err) {
      console.error('Error al suscribir notificaciones:', err)
    } finally {
      setSubscribing(false)
    }
  }

  // Si ya está instalada y ya aceptó notificaciones, no ocupa espacio
  if (!installPrompt && notifPermission !== 'default') return null

  return (
    <div className="catalog-pwa-bar">
      {notifPermission === 'default' && !isAdmin && (
        <button
          type="button"
          onClick={handleEnableNotifications}
          disabled={subscribing}
          className="pwa-pill-btn pwa-pill-btn--notif"
        >
          <BellRing />
          {subscribing ? 'Activando...' : 'Avisarme de nuevos productos'}
        </button>
      )}

      {installPrompt && (
        <button
          type="button"
          onClick={handleInstall}
          className="pwa-pill-btn pwa-pill-btn--install"
        >
          <Download />
          Instala la App!
        </button>
      )}
    </div>
  )
}