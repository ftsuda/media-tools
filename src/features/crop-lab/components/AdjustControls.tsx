import { useCropStore } from '../store/cropStore'
import { DEFAULT_ADJUSTMENTS, type ImageAdjustments } from '../utils/buildFilter'

const SLIDERS: { key: keyof ImageAdjustments; label: string }[] = [
  { key: 'brightness', label: 'Brilho' },
  { key: 'contrast', label: 'Contraste' },
  { key: 'saturation', label: 'Saturação' },
]

/**
 * Ajustes de imagem do CropLab (brilho/contraste/saturação, 0–200%).
 * O preview aplica ctx.filter no canvas; o download usa o mesmo filtro.
 */
export function AdjustControls() {
  const adjustments = useCropStore((s) => s.adjustments)
  const setAdjustments = useCropStore((s) => s.setAdjustments)
  const resetAdjustments = useCropStore((s) => s.resetAdjustments)

  const isDefault =
    adjustments.brightness === DEFAULT_ADJUSTMENTS.brightness &&
    adjustments.contrast === DEFAULT_ADJUSTMENTS.contrast &&
    adjustments.saturation === DEFAULT_ADJUSTMENTS.saturation

  return (
    <div className="d-flex align-items-center gap-3 flex-wrap">
      {SLIDERS.map(({ key, label }) => (
        <label key={key} className="d-flex align-items-center gap-2 small">
          {label}: {adjustments[key]}%
          <input
            type="range"
            className="form-range"
            style={{ width: 90 }}
            min={0}
            max={200}
            step={1}
            value={adjustments[key]}
            aria-label={label}
            onChange={(e) => setAdjustments({ [key]: parseInt(e.target.value, 10) })}
          />
        </label>
      ))}

      <button
        type="button"
        className="btn btn-sm btn-outline-secondary"
        onClick={resetAdjustments}
        disabled={isDefault}
        aria-label="Redefinir ajustes de imagem"
      >
        <i className="fa-solid fa-rotate-left" aria-hidden="true" />
        {' '}Redefinir
      </button>
    </div>
  )
}
