import { useState, type RefObject } from 'react'
import { useAutoExtraction } from '../hooks/useAutoExtraction'

interface ExtractionControlsProps {
  videoRef: RefObject<HTMLVideoElement | null>
}

export function ExtractionControls({ videoRef }: ExtractionControlsProps) {
  const [count, setCount] = useState(10)
  const [startPct, setStartPct] = useState(0)
  const [endPct, setEndPct] = useState(100)
  const { extract, isExtracting, progress } = useAutoExtraction(videoRef)

  function handleExtract() {
    extract({ count, startPct, endPct })
  }

  return (
    <div className="d-flex align-items-end gap-2 flex-wrap">
      <label className="d-flex flex-column gap-1 small">
        <span>Frames</span>
        <input
          type="number"
          className="form-control form-control-sm"
          aria-label="Número de frames"
          min={3}
          max={50}
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          style={{ width: 70 }}
        />
      </label>

      <label className="d-flex flex-column gap-1 small">
        <span>Início %</span>
        <input
          type="number"
          className="form-control form-control-sm"
          aria-label="Início %"
          min={0}
          max={99}
          value={startPct}
          onChange={(e) => setStartPct(Number(e.target.value))}
          style={{ width: 70 }}
        />
      </label>

      <label className="d-flex flex-column gap-1 small">
        <span>Fim %</span>
        <input
          type="number"
          className="form-control form-control-sm"
          aria-label="Fim %"
          min={1}
          max={100}
          value={endPct}
          onChange={(e) => setEndPct(Number(e.target.value))}
          style={{ width: 70 }}
        />
      </label>

      <button
        type="button"
        className="btn btn-sm btn-primary"
        onClick={handleExtract}
        disabled={isExtracting || startPct >= endPct}
        aria-label="Extrair frames"
      >
        {isExtracting ? 'Extraindo…' : 'Extrair'}
      </button>

      {isExtracting && (
        <div className="w-100 mt-1" role="progressbar" aria-label="Progresso de extração" aria-valuenow={progress} aria-valuemax={count}>
          <div className="progress">
            <div
              className="progress-bar progress-bar-striped progress-bar-animated"
              style={{ width: `${(progress / count) * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
