import { useState, useEffect, useCallback } from 'react'
import { useNavigate, Link } from 'react-router'
import { get, set } from 'idb-keyval'
import ImageCropModal from '../components/ImageCropModal'
import '../admin.css'
import { Camera, Images, Scissors, X, Eye } from 'lucide-react'
import ProductCard from '../components/ProductCard'

const OFFLINE_QUEUE_KEY = 'leonrey_offline_products'
const ADMIN_PRODUCTS_CACHE_KEY = 'leonrey_admin_products_cache'

const CATEGORIES = [
  { title: 'Electrónica', value: 'electronics' },
  { title: 'Hogar', value: 'home' },
  { title: 'Herramientas', value: 'tools' },
  { title: 'Cuidado personal', value: 'personal-care' },
  { title: 'Accesorios', value: 'accessories' },
  { title: 'Escolares', value: 'school' },
  { title: 'Otros', value: 'other' },
]

export default function AdminPage() {
  const navigate = useNavigate()
  const token = localStorage.getItem('leonrey_admin_token')
  const [showPreview, setShowPreview] = useState(false)

  const [activeTab, setActiveTab] = useState('new') // 'new' | 'list'
  const [editingId, setEditingId] = useState(null)
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [offlineQueue, setOfflineQueue] = useState([])
  const [syncing, setSyncing] = useState(false)

  // Estados del formulario (sirve para Crear y Editar)
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState('electronics')
  const [description, setDescription] = useState('')
  const [inStock, setInStock] = useState(true)
  const [featured, setFeatured] = useState(false)
  // Cada elemento: { isNew: boolean, src: string, originalSrc: string, assetId?: string, _key?: string }
  const [formImages, setFormImages] = useState([])
  const [croppingIndex, setCroppingIndex] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  // Estados del listado
  const [products, setProducts] = useState([])
  const [loadingList, setLoadingList] = useState(false)

  const handleLogout = useCallback(() => {
    localStorage.removeItem('leonrey_admin_token')
    navigate('/login', { replace: true })
  }, [navigate])

  const optimizeFullImage = (file, maxDimension = 1600, quality = 0.85) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (event) => {
        const img = new Image()
        img.onload = () => {
          let { width, height } = img
          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width)
              width = maxDimension
            } else {
              width = Math.round((width * maxDimension) / height)
              height = maxDimension
            }
          }
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, width, height)
          resolve(canvas.toDataURL('image/jpeg', quality))
        }
        img.onerror = reject
        img.src = event.target.result
      }
      reader.onerror = reject
      reader.readAsDataURL(file)
    })

  const callAdminApi = useCallback(
    async (payload) => {
      const res = await fetch('/.netlify/functions/admin-products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })
      if (res.status === 401) {
        handleLogout()
        throw new Error('Sesión expirada')
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error en el servidor')
      return data
    },
    [token, handleLogout]
  )

  const fetchProducts = useCallback(async () => {
    if (!navigator.onLine) {
      const cached = (await get(ADMIN_PRODUCTS_CACHE_KEY)) || []
      setProducts(cached)
      return
    }

    setLoadingList(true)
    try {
      const data = await callAdminApi({ action: 'list' })
      const list = data.products || []
      setProducts(list)
      await set(ADMIN_PRODUCTS_CACHE_KEY, list)
    } catch (err) {
      console.error(err)
      const cached = (await get(ADMIN_PRODUCTS_CACHE_KEY)) || []
      if (cached.length) setProducts(cached)
    } finally {
      setLoadingList(false)
    }
  }, [callAdminApi])

  const syncOfflineQueue = useCallback(async () => {
    if (!navigator.onLine) return
    const queue = (await get(OFFLINE_QUEUE_KEY)) || []
    setOfflineQueue(queue)
    if (queue.length === 0) return

    setSyncing(true)
    const remaining = []

    for (const item of queue) {
      try {
        await callAdminApi({ action: 'create', data: item.data })
      } catch {
        remaining.push(item)
      }
    }

    await set(OFFLINE_QUEUE_KEY, remaining)
    setOfflineQueue(remaining)
    setSyncing(false)
    if (remaining.length < queue.length) {
      setFeedback({ type: 'success', text: '¡Productos pendientes subidos con éxito!' })
      fetchProducts()
    }
  }, [callAdminApi, fetchProducts])

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true)
      syncOfflineQueue()
    }
    const onOffline = () => setIsOnline(false)

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    get(OFFLINE_QUEUE_KEY).then((q) => {
      setOfflineQueue(q || [])
      if (navigator.onLine && q?.length) syncOfflineQueue()
    })
    fetchProducts()

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [syncOfflineQueue, fetchProducts])

  // Autocerrar mensajes de aviso después de 4 segundos
  useEffect(() => {
    if (!feedback.text) return
    const timer = setTimeout(() => {
      setFeedback({ type: '', text: '' })
    }, 4000)
    return () => clearTimeout(timer)
  }, [feedback])

  const handleImageSelect = async (e) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return

    const slotsLeft = 6 - formImages.length
    const selected = files.slice(0, Math.max(0, slotsLeft))
    const optimizedUrls = await Promise.all(selected.map((file) => optimizeFullImage(file)))

    setFormImages((prev) => [
      ...prev,
      ...optimizedUrls.map((src) => ({
        isNew: true,
        src,
        originalSrc: src, // Respaldo intacto para volver a recortar
      })),
    ])
    e.target.value = ''
  }

  const handleCropConfirm = (croppedDataUrl, savedCrop, savedAspect) => {
    if (croppingIndex === null) return

    setFormImages((prev) =>
      prev.map((img, idx) =>
        idx === croppingIndex
          ? {
              ...img,
              isNew: true,
              src: croppedDataUrl,
              crop: savedCrop,
              aspect: savedAspect,
            }
          : img
      )
    )
    setCroppingIndex(null)
  }

  const removeImage = (index) => {
    setFormImages((prev) => prev.filter((_, i) => i !== index))
  }

  const resetForm = () => {
    setEditingId(null)
    setName('')
    setPrice('')
    setCategory('electronics')
    setDescription('')
    setInStock(true)
    setFeatured(false)
    setFormImages([])
    setShowPreview(false)
  }

  // Cargar datos de un producto existente en el formulario
  const startEditing = (product) => {
    setFeedback({ type: '', text: '' })
    setEditingId(product._id)
    setName(product.name || '')
    setPrice(product.price ?? '')
    setCategory(product.category || 'electronics')
    setDescription(product.description || '')
    setInStock(product.inStock ?? true)
    setFeatured(product.featured ?? false)
    setFormImages(
      (product.images || []).map((img) => ({
        isNew: false,
        src: img.url,
        originalSrc: img.url,
        assetId: img.assetId,
        _key: img._key,
      }))
    )
    setActiveTab('new')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmitForm = async (e) => {
    e.preventDefault()
    setFeedback({ type: '', text: '' })

    if (formImages.length === 0) {
      setFeedback({ type: 'error', text: 'El producto debe tener al menos una fotografía.' })
      return
    }
    if (description.trim().length < 15) {
      setFeedback({ type: 'error', text: 'La descripción debe tener al menos 15 caracteres.' })
      return
    }

    setSubmitting(true)

    // MODO EDICIÓN
    if (editingId) {
      try {
        if (!navigator.onLine) {
          throw new Error('Necesitas conexión a internet para guardar cambios de un producto.')
        }

        await callAdminApi({
          action: 'update',
          data: {
            id: editingId,
            fields: {
              name: name.trim(),
              price: Number(price),
              category,
              description: description.trim(),
              inStock,
              featured,
            },
            imagesList: formImages,
          },
        })

        setFeedback({ type: 'success', text: '¡Cambios guardados correctamente!' })
        resetForm()
        setActiveTab('list')
        fetchProducts()
      } catch (err) {
        setFeedback({ type: 'error', text: err.message })
      } finally {
        setSubmitting(false)
      }
      return
    }

    // MODO CREACIÓN (con respaldo offline)
    const productPayload = {
      name: name.trim(),
      price: Number(price),
      category,
      description: description.trim(),
      inStock,
      featured,
      imagesBase64: formImages.map((img) => img.src),
    }

    try {
      if (!navigator.onLine) throw new Error('OFFLINE')

      await callAdminApi({ action: 'create', data: productPayload })
      setFeedback({ type: 'success', text: '¡Producto publicado en el catálogo!' })
      resetForm()
      fetchProducts()
    } catch {
      const currentQueue = (await get(OFFLINE_QUEUE_KEY)) || []
      const updatedQueue = [
        ...currentQueue,
        { localId: Date.now(), createdAt: new Date().toISOString(), data: productPayload },
      ]
      await set(OFFLINE_QUEUE_KEY, updatedQueue)
      setOfflineQueue(updatedQueue)
      resetForm()
      setFeedback({
        type: 'warning',
        text: 'Sin internet: guardado en el teléfono. Se publicará solo al volver la señal.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const toggleStock = async (product) => {
    const newValue = !product.inStock
    setProducts((prev) =>
      prev.map((p) => (p._id === product._id ? { ...p, inStock: newValue } : p))
    )
    try {
      await callAdminApi({
        action: 'update',
        data: { id: product._id, fields: { inStock: newValue } },
      })
    } catch {
      fetchProducts()
    }
  }

  const handleDelete = async (product) => {
    if (!window.confirm(`¿Eliminar "${product.name}" del catálogo?`)) return
    setProducts((prev) => prev.filter((p) => p._id !== product._id))
    try {
      await callAdminApi({ action: 'delete', id: product._id })
    } catch {
      fetchProducts()
    }
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar-brand">
          <img src="/pwa-512x512.png" alt="LeónRey" />
          <div>
            <strong>DeTochoMorocho</strong>
            <span className={`admin-net-badge ${isOnline ? 'online' : 'offline'}`}>
              {syncing ? 'Sincronizando...' : isOnline ? 'En línea' : 'Sin conexión'}
            </span>
          </div>
        </div>
        <div className="admin-topbar-actions">
          <Link to="/" className="admin-view-store-btn">Ver tienda</Link>
          <button type="button" onClick={handleLogout} className="admin-logout-btn">
            Cerrar Sesión
          </button>
        </div>
      </header>

      <main className="admin-main">
        {feedback.text && (
          <div className={`admin-banner admin-banner--${feedback.type}`}>{feedback.text}</div>
        )}

        {activeTab === 'new' ? (
          <form className="admin-form" onSubmit={handleSubmitForm}>
            <div className="admin-form-header">
              <h2>{editingId ? 'Editar Producto' : 'Nuevo Producto'}</h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    resetForm()
                    setActiveTab('list')
                  }}
                  className="admin-cancel-edit-btn"
                >
                  Cancelar
                </button>
              )}
            </div>

            <div className="admin-field">
              <label>Fotografías ({formImages.length}/6) — La 1ª será la portada</label>

              {formImages.length > 0 && (
                <div className="admin-photo-grid">
                  {formImages.map((img, idx) => (
                    <div key={idx} className="admin-photo-thumb">
                      <img src={img.src} alt={`Vista previa ${idx + 1}`} />
                      <button
                        type="button"
                        className="admin-photo-crop-btn"
                        onClick={() => setCroppingIndex(idx)}
                      >
                        <Scissors size={15} strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        className="admin-photo-remove-btn"
                        onClick={() => removeImage(idx)}
                      >
                        <X size={17} strokeWidth={2} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {formImages.length < 6 && (
                <div className="admin-photo-actions">
                  {/* Botón 1: Abre directamente la cámara trasera */}
                  <label className="admin-photo-btn admin-photo-btn--camera">
                    <span className="admin-photo-btn-icon" aria-hidden="true">
                      <Camera size={20} strokeWidth={2} />
                    </span>
                    <span className="admin-photo-btn-text">Tomar foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleImageSelect}
                      hidden
                    />
                  </label>

                  {/* Botón 2: Abre la galería para elegir una o varias fotos */}
                  <label className="admin-photo-btn admin-photo-btn--gallery">
                    <span className="admin-photo-btn-icon" aria-hidden="true">
                      <Images size={20} strokeWidth={2} />
                    </span>
                    <span className="admin-photo-btn-text">Elegir de galería</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageSelect}
                      hidden
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="admin-field">
              <label htmlFor="prod-name">Nombre del producto</label>
              <input
                id="prod-name"
                type="text"
                minLength={3}
                maxLength={50}
                placeholder="Ej. Audífonos inalámbricos"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="admin-row-2">
              <div className="admin-field">
                <label htmlFor="prod-price">Precio ($)</label>
                <input
                  id="prod-price"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step="any"
                  placeholder="250"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
              </div>

              <div className="admin-field">
                <label htmlFor="prod-cat">Categoría</label>
                <select
                  id="prod-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="prod-desc">Descripción (mínimo 15 letras)</label>
              <textarea
                id="prod-desc"
                rows={3}
                minLength={15}
                maxLength={2000}
                placeholder="Características, medidas, color o detalles..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="admin-toggles">
              <label className="admin-toggle">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                />
                <span>Disponible para venta</span>
              </label>

              <label className="admin-toggle">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                />
                <span>Producto destacado</span>
              </label>
            </div>

            <div className="admin-preview-section">
              <button
                type="button"
                className="admin-preview-toggle"
                onClick={() => setShowPreview((prev) => !prev)}
              >
                <Eye size={18} strokeWidth={2} />
                <span>{showPreview ? 'Ocultar vista previa' : 'Ver cómo quedará en la tienda'}</span>
              </button>

              {showPreview && (
                <div className="admin-preview-box">
                  <span className="admin-preview-hint">Así se verá en el catálogo móvil:</span>
                  <div
                    className="admin-preview-card-slot"
                    onClickCapture={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                    }}
                  >
                    <ProductCard
                      _id={editingId || 'preview-id'}
                      name={name.trim() || 'Nombre del producto'}
                      slug="vista-previa"
                      price={Number(price) || 0}
                      category={category}
                      description={description.trim() || 'Descripción del producto...'}
                      inStock={inStock}
                      featured={featured}
                      image={formImages[0]?.src || ''}
                      imageAlt={name.trim() || 'Vista previa'}
                    />
                  </div>
                </div>
              )}
            </div>

            <button type="submit" className="admin-btn-primary" disabled={submitting}>
              {submitting
                ? 'Guardando...'
                : editingId
                  ? 'Guardar Cambios'
                  : 'Publicar Producto'}
            </button>
          </form>
        ) : (
          <div className="admin-list-section">
            {offlineQueue.length > 0 && (
              <div className="admin-offline-box">
                <div className="admin-offline-header">
                  <strong>Pendientes sin conexión ({offlineQueue.length})</strong>
                  {isOnline && (
                    <button type="button" onClick={syncOfflineQueue} disabled={syncing}>
                      Subir ahora
                    </button>
                  )}
                </div>
                {offlineQueue.map((item) => (
                  <div key={item.localId} className="admin-item-card admin-item-card--pending">
                    <img src={item.data.imagesBase64[0]} alt={item.data.name} />
                    <div className="admin-item-info">
                      <strong>{item.data.name}</strong>
                      <span>${item.data.price} · Esperando internet</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <h2>Productos Publicados ({products.length})</h2>
            {loadingList ? (
              <p>Cargando productos...</p>
            ) : (
              <div className="admin-items-grid">
                {products.map((prod) => (
                  <div key={prod._id} className="admin-item-card">
                    <img
                      src={prod.imageUrl}
                      alt={prod.name}
                      onClick={() => startEditing(prod)}
                      className="admin-item-image"
                    />
                    <div className="admin-item-info">
                      <strong>{prod.name}</strong>
                      <span>${prod.price}</span>
                      <div className="admin-item-actions">
                        <button
                          type="button"
                          onClick={() => toggleStock(prod)}
                          className={`admin-stock-pill ${prod.inStock ? 'in' : 'out'}`}
                        >
                          {prod.inStock ? 'Disponible' : 'Agotado'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(prod)}
                          className="admin-edit-btn"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(prod)}
                          className="admin-delete-btn"
                        >
                          Borrar
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <nav className="admin-bottom-nav">
        <button
          type="button"
          className={activeTab === 'new' ? 'active' : ''}
          onClick={() => {
            setFeedback({ type: '', text: '' })
            if (editingId) resetForm()
            setActiveTab('new')
          }}
        >
          {editingId ? 'Editando...' : '+ Nuevo Producto'}
        </button>
        <button
          type="button"
          className={activeTab === 'list' ? 'active' : ''}
          onClick={() => {
            setFeedback({ type: '', text: '' })
            setActiveTab('list')
            fetchProducts()
          }}
        >
          Mis Productos {offlineQueue.length > 0 ? `(${offlineQueue.length})` : ''}
        </button>
      </nav>

      {croppingIndex !== null && formImages[croppingIndex] && (
        <ImageCropModal
          imageSrc={formImages[croppingIndex].originalSrc || formImages[croppingIndex].src}
          initialCrop={formImages[croppingIndex].crop}
          initialAspect={formImages[croppingIndex].aspect}
          onConfirm={handleCropConfirm}
          onCancel={() => setCroppingIndex(null)}
        />
      )}
    </div>
  )
}