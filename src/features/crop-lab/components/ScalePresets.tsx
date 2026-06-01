import { useCropStore } from '../store/cropStore'
import type { CropSelection } from '../../../types'

const PRESETS = [25, 50, 75, 100] as const

interface ScalePresetsProps {
  selection: CropSelection | null
  naturalWidth: number
  naturalHeight: number
}

export function ScalePresets({ selection, naturalWidth, naturalHeight }: ScalePresetsProps) {
  const setOutputSize = useCropStore((s) => s.setOutputSize)
  const setOutScale = useCropStore((s) => s.setOutScale)

  function applyScale(pct: number) {
    if (!selection) return
    const scale = pct / 100
    const w = Math.round(selection.width * naturalWidth * scale)
    const h = Math.round(selection.height * naturalHeight * scale)
    setOutputSize({ width: w, height: h })
    setOutScale(scale)
  }

  return (
    <div className="btn-group btn-group-sm" role="group" aria-label="Presets de escala">
      {PRESETS.map((pct) => (
        <button
          key={pct}
          type="button"
          className="btn btn-outline-secondary"
          onClick={() => applyScale(pct)}
          aria-label={`${pct}%`}
        >
          {pct}%
        </button>
      ))}
    </div>
  )
}
