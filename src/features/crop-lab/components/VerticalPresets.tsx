import { useCropStore } from '../store/cropStore'
import type { CropSelection } from '../../../types'

const PRESETS = [
  { label: '9:16', w: 9, h: 16 },
  { label: '4:5', w: 4, h: 5 },
  { label: '1:1', w: 1, h: 1 },
  { label: '16:9', w: 16, h: 9 },
] as const

interface VerticalPresetsProps {
  selection: CropSelection | null
  dispRatio: number
}

export function VerticalPresets({ selection, dispRatio }: VerticalPresetsProps) {
  const setSelection = useCropStore((s) => s.setSelection)

  function applyRatio(rw: number, rh: number) {
    if (!selection) return
    const ratio = rw / rh
    const currentCenterX = selection.x + selection.width / 2
    const currentCenterY = selection.y + selection.height / 2

    let newW = selection.width
    let newH = newW / ratio / dispRatio

    if (newH > 1) {
      newH = 1
      newW = newH * ratio * dispRatio
    }

    const newX = Math.max(0, Math.min(1 - newW, currentCenterX - newW / 2))
    const newY = Math.max(0, Math.min(1 - newH, currentCenterY - newH / 2))

    setSelection({ x: newX, y: newY, width: newW, height: newH })
  }

  return (
    <div className="btn-group btn-group-sm" role="group" aria-label="Presets de proporção">
      {PRESETS.map(({ label, w, h }) => (
        <button
          key={label}
          type="button"
          className="btn btn-outline-secondary"
          onClick={() => applyRatio(w, h)}
          aria-label={label}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
