import { useTextArtStore } from '../store/textArtStore'
import { BaseOverlayControls } from './BaseOverlayControls'
import type { ImageOverlay } from '../../../types'

interface ImageOverlayFormProps {
  overlay: ImageOverlay
  videoCurrentTime?: number
}

export function ImageOverlayForm({ overlay, videoCurrentTime }: ImageOverlayFormProps) {
  const updateOverlay = useTextArtStore((s) => s.updateOverlay)

  function update(fields: Partial<ImageOverlay>) {
    updateOverlay(overlay.id, fields)
  }

  return (
    <div className="d-flex flex-column gap-2 p-2">
      <div>
        <label className="form-label small mb-1">
          Escala: {Math.round(overlay.scale * 100)}%
        </label>
        <input
          type="range"
          className="form-range"
          min={0.05}
          max={3}
          step={0.05}
          value={overlay.scale}
          aria-label="Escala da imagem"
          onChange={(e) => update({ scale: parseFloat(e.target.value) })}
        />
      </div>

      <div>
        <label className="form-label small mb-1">
          Rotação: {overlay.rotation}°
        </label>
        <input
          type="range"
          className="form-range"
          min={-180}
          max={180}
          step={1}
          value={overlay.rotation}
          aria-label="Rotação da imagem"
          onChange={(e) => update({ rotation: parseFloat(e.target.value) })}
        />
      </div>

      <BaseOverlayControls overlay={overlay} videoCurrentTime={videoCurrentTime} />
    </div>
  )
}
