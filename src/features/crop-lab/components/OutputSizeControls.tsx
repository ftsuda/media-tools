import { useCropStore } from '../store/cropStore'
import type { CropSelection, MediaDimensions } from '../../../types'

interface OutputSizeControlsProps {
  selection: CropSelection | null
  naturalWidth: number
  naturalHeight: number
}

export function OutputSizeControls({ selection, naturalWidth, naturalHeight }: OutputSizeControlsProps) {
  const outputSize = useCropStore((s) => s.outputSize)
  const setOutputSize = useCropStore((s) => s.setOutputSize)
  const setOutScale = useCropStore((s) => s.setOutScale)

  const naturalCropW = selection ? Math.round(selection.width * naturalWidth) : 0
  const naturalCropH = selection ? Math.round(selection.height * naturalHeight) : 0

  function updateWidth(w: number) {
    if (!selection || naturalCropW === 0) return
    const scale = w / naturalCropW
    const h = Math.round(naturalCropH * scale)
    setOutputSize({ width: w, height: h })
    setOutScale(scale)
  }

  function updateHeight(h: number) {
    if (!selection || naturalCropH === 0) return
    const scale = h / naturalCropH
    const w = Math.round(naturalCropW * scale)
    setOutputSize({ width: w, height: h })
    setOutScale(scale)
  }

  const size: MediaDimensions = outputSize ?? { width: naturalCropW, height: naturalCropH }
  const pct = naturalCropW > 0 ? Math.round((size.width / naturalCropW) * 100) : 100

  return (
    <div className="d-flex align-items-center gap-2">
      <label className="d-flex align-items-center gap-1">
        <span className="text-secondary small">L:</span>
        <input
          type="number"
          className="form-control form-control-sm"
          style={{ width: 80 }}
          value={size.width}
          min={1}
          aria-label="Largura de saída"
          onChange={(e) => updateWidth(parseInt(e.target.value, 10) || 1)}
        />
      </label>
      <label className="d-flex align-items-center gap-1">
        <span className="text-secondary small">A:</span>
        <input
          type="number"
          className="form-control form-control-sm"
          style={{ width: 80 }}
          value={size.height}
          min={1}
          aria-label="Altura de saída"
          onChange={(e) => updateHeight(parseInt(e.target.value, 10) || 1)}
        />
      </label>
      <span className="badge bg-secondary">{pct}%</span>
    </div>
  )
}
