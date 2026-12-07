import { useState, useRef } from 'react'
import ReactCrop, {centerCrop, makeAspectCrop} from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'

export default function ImageCropModal({ imageSrc, onConfirm, onCancel, initialCrop, initialAspect }) {
  const imgRef = useRef(null)
  const [aspect, setAspect] = useState(initialAspect || undefined) 
  const [crop, setCrop] = useState( initialCrop || {
    unit: '%',
    x: 5,
    y: 5,
    width: 90,
    height: 90,
  })
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 })

  const handleImageLoad = (e) => {
    const { naturalWidth, naturalHeight } = e.currentTarget
    setNaturalSize({ width: naturalWidth, height: naturalHeight })
  }

const handleSelectAspect = (newAspect) => {
  setAspect(newAspect)

  const img = imgRef.current
  if (!img || !newAspect) {
    // Modo Libre: marco amplio centrado
    setCrop({
      unit: '%',
      x: 10,
      y: 10,
      width: 80,
      height: 80,
    })
    return
  }

  // Modo con proporción fija (1:1 o 4:3): calcula el rectángulo exacto según el tamaño real de la imagen
  const nextCrop = centerCrop(
    makeAspectCrop(
      {
        unit: '%',
        width: 80,
      },
      newAspect,
      img.width,
      img.height
    ),
    img.width,
    img.height
  )

  setCrop(nextCrop)
}

  // Calcula dimensiones finales en píxeles reales para mostrarlas al usuario
  const getOutputDimensions = () => {
    const img = imgRef.current
    if (!img || !crop.width || !crop.height) return { width: 0, height: 0 }

    let srcW, srcH
    if (crop.unit === '%') {
      srcW = (crop.width / 100) * img.naturalWidth
      srcH = (crop.height / 100) * img.naturalHeight
    } else {
      srcW = crop.width * (img.naturalWidth / img.width)
      srcH = crop.height * (img.naturalHeight / img.height)
    }

    const maxDimension = 1600
    if (srcW > maxDimension || srcH > maxDimension) {
      if (srcW > srcH) {
        srcH = (srcH * maxDimension) / srcW
        srcW = maxDimension
      } else {
        srcW = (srcW * maxDimension) / srcH
        srcH = maxDimension
      }
    }

    return { width: Math.round(srcW), height: Math.round(srcH) }
  }

  const handleConfirm = () => {
    const img = imgRef.current
    if (!img || !crop.width || !crop.height) return

    let srcX, srcY, srcW, srcH
    if (crop.unit === '%') {
      srcX = (crop.x / 100) * img.naturalWidth
      srcY = (crop.y / 100) * img.naturalHeight
      srcW = (crop.width / 100) * img.naturalWidth
      srcH = (crop.height / 100) * img.naturalHeight
    } else {
      const scaleX = img.naturalWidth / img.width
      const scaleY = img.naturalHeight / img.height
      srcX = crop.x * scaleX
      srcY = crop.y * scaleY
      srcW = crop.width * scaleX
      srcH = crop.height * scaleY
    }

    const { width: outW, height: outH } = getOutputDimensions()
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, outW)
    canvas.height = Math.max(1, outH)

    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height)

    const croppedDataUrl = canvas.toDataURL('image/jpeg', 0.85)
    onConfirm(croppedDataUrl, crop, aspect)
  }

  const output = getOutputDimensions()

  return (
    <div className="crop-modal-overlay" role="dialog" aria-modal="true">
      <div className="crop-modal-header">
        <strong>Recortar imagen</strong>
        <button type="button" onClick={onCancel} className="crop-cancel-btn">
          Cancelar
        </button>
      </div>

      <div className="crop-area-wrapper">
        <ReactCrop
          crop={crop}
          onChange={(pixelCrop, percentCrop) => setCrop(percentCrop)}
          aspect={aspect}
          minWidth={30}
          minHeight={30}
        >
          <img
            ref={imgRef}
            src={imageSrc}
            alt="Área de recorte"
            crossOrigin="anonymous"
            onLoad={handleImageLoad}
            className="crop-target-img"
          />
        </ReactCrop>
      </div>

      <div className="crop-modal-footer">
        <div className="crop-presets">
          <button
            type="button"
            className={`crop-preset-btn ${aspect === undefined ? 'active' : ''}`}
            onClick={() => handleSelectAspect(undefined)}
          >
            Libre
          </button>
          <button
            type="button"
            className={`crop-preset-btn ${aspect === 1 ? 'active' : ''}`}
            onClick={() => handleSelectAspect(1)}
          >
            1:1 Cuadrado
          </button>
          <button
            type="button"
            className={`crop-preset-btn ${aspect === 4 / 3 ? 'active' : ''}`}
            onClick={() => handleSelectAspect(4 / 3)}
          >
            4:3 Horizontal
          </button>
        </div>

        {naturalSize.width > 0 && (
          <div className="crop-res-indicator">
            <span className={output.width >= 500 && output.height >= 500 ? 'ok' : 'warn'}>
              Tamaño final: {output.width} × {output.height} px
            </span>
          </div>
        )}

        <button type="button" onClick={handleConfirm} className="admin-btn-primary">
          Aplicar recorte
        </button>
      </div>
    </div>
  )
}