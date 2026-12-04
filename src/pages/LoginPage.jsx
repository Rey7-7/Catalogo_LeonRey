import { useState } from 'react'
import { useNavigate } from 'react-router'
import '../admin.css'

export default function LoginPage() {
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/.netlify/functions/admin-products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', pin }),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'PIN incorrecto')
      }

      localStorage.setItem('leonrey_admin_token', data.token)
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="admin-login-page">
      <form className="admin-login-card" onSubmit={handleSubmit}>
        <img src="/pwa-512x512.png" alt="Logo LeónRey" className="admin-login-logo" />
        <h1>Panel de Productos</h1>
        <p>Ingresa tu PIN de acceso para administrar el catálogo.</p>

        <input
          type="password"
          inputMode="numeric"
          placeholder="••••••"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="admin-pin-input"
          required
          autoFocus
        />

        {error && <p className="admin-error-msg">{error}</p>}

        <button type="submit" className="admin-btn-primary" disabled={loading}>
          {loading ? 'Verificando...' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}