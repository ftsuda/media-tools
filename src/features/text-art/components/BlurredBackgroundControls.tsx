interface BlurredBackgroundControlsProps {
  enabled: boolean
  referenceFrame: number
  onToggle: (enabled: boolean) => void
  onFrameChange: (frame: number) => void
}

export function BlurredBackgroundControls({
  enabled,
  referenceFrame,
  onToggle,
  onFrameChange,
}: BlurredBackgroundControlsProps) {
  return (
    <div className="d-flex align-items-center gap-3 flex-wrap">
      <label className="form-check-label d-flex align-items-center gap-2">
        <input
          type="checkbox"
          className="form-check-input"
          checked={enabled}
          aria-label="Ativar fundo blurred"
          onChange={(e) => onToggle(e.target.checked)}
        />
        Fundo blurred (9:16)
      </label>

      <label className="d-flex align-items-center gap-1 small">
        <span>Frame de referência:</span>
        <input
          type="number"
          className="form-control form-control-sm"
          style={{ width: 80 }}
          value={referenceFrame}
          min={0}
          step={0.1}
          disabled={!enabled}
          aria-label="Frame de referência do fundo"
          onChange={(e) => onFrameChange(parseFloat(e.target.value) || 0)}
        />
      </label>
    </div>
  )
}
