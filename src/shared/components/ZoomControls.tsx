interface ZoomControlsProps {
  zoom: number
  onZoomIn: () => void
  onZoomOut: () => void
  onZoomReset: () => void
  min?: number
  max?: number
}

export function ZoomControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  min = 0.25,
  max = 4,
}: ZoomControlsProps) {
  return (
    <div className="d-flex align-items-center gap-1" role="group" aria-label="Controles de zoom">
      <button
        type="button"
        className="btn btn-sm btn-outline-secondary"
        onClick={onZoomOut}
        disabled={zoom <= min}
        aria-label="Diminuir zoom"
        title="Zoom out"
      >
        <i className="fa-solid fa-magnifying-glass-minus" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="btn btn-sm btn-outline-secondary"
        onClick={onZoomReset}
        aria-label="Redefinir zoom"
        title="Redefinir zoom (100%)"
        style={{ minWidth: '3.5rem', fontVariantNumeric: 'tabular-nums' }}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        className="btn btn-sm btn-outline-secondary"
        onClick={onZoomIn}
        disabled={zoom >= max}
        aria-label="Aumentar zoom"
        title="Zoom in"
      >
        <i className="fa-solid fa-magnifying-glass-plus" aria-hidden="true" />
      </button>
    </div>
  )
}
