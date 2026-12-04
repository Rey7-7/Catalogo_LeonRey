import { useState, useCallback } from 'react'
import Cropper from 'react-easy-crop'

const RECOMMENDED_W = 1600
const RECOMMENDED_H = 1200
const MIN_W = 1200
const MIN_H = 900

function createImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.addEventListener('load', () => resolve(image))
    image.addEventListener('error', (error) => reject(error))
    image.src = url
  })
}

async function getCroppedImg(imageSrc, pixelCrop, quality = 0.85) {
  const image = await createImage(imageSrc)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  // Si el recorte supera 1600x1200, lo escalamos exactamente a 1600x1200.
  // Si es menor (ej. 1300x975), mantenemos su resolución nativa para no pixelar.
  const targetWidth = Math.min(RECOMMENDED_W, Math.round(pixelCrop.width))
  const targetHeight = Math.min(RECOMMENDED_H, Math.round(pixelCrop.height))

  canvas.width = targetWidth
  canvas.height = targetHeight

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    targetWidth,
    targetHeight
  )

  return {
    dataUrl: canvas.toDataURL('image/jpeg', quality),
    width: targetWidth,
    height: targetHeight,
  }
}

export default function ImageCropModal({ imageSrc, queueInfo, onConfirm, onCancel }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null)
  const [processing, setProcessing] = useState(false)

  const onCropComplete = useCallback((_, croppedPixels) => {
    setCroppedAreaPixels(croppedPixels)
  }, [])

  const handleSave = async () => {
    if (!croppedAreaPixels) return
    setProcessing(true)
    try {
      const result = await getCroppedImg(imageSrc, croppedAreaPixels)
      onConfirm(result.dataUrl)
    } finally {
      setProcessing(false)
    }
  }

  const rawW = croppedAreaPixels ? Math.round(croppedAreaPixels.width) : 0
  const rawH = croppedAreaPixels ? Math.round(croppedAreaPixels.height) : 0
  const isBelowMin = rawW > 0 && (rawW < MIN_W || rawH < MIN_H)

  return (
    <div className="crop-modal-overlay">
      <div className="crop-modal-header">
        <strong>
          Encuadrar foto (4:3) {queueInfo ? `· ${queueInfo}` : ''}
        </strong>
        <button type="button" onClick={onCancel} className="crop-cancel-btn">
          Cancelar
        </button>
      </div>

      <div className="crop-area-wrapper">
        <Cropper
          image={imageSrc}
          crop={crop}
          zoom={zoom}
          aspect={4 / 3}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={onCropComplete}
        />
      </div>

      <div className="crop-modal-footer">
        <div className="crop-res-indicator">
          {rawW > 0 && (
            <span className={isBelowMin ? 'warn' : 'ok'}>
              Salida: {Math.min(RECOMMENDED_W, rawW)} × {Math.min(RECOMMENDED_H, rawH)} px
              {isBelowMin ? ` (Mínimo recomendado: ${MIN_W}×${MIN_H})` : ' · Calidad óptima'}
            </span>
          )}
        </div>

        <label className="crop-zoom-control">
          <span>Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>

        <button
          type="button"
          className="admin-btn-primary"
          onClick={handleSave}
          disabled={processing}
        >
          {processing ? 'Procesando...' : 'Usar este recorte'}
        </button>
      </div>
    </div>
  )
}