import { useState, type RefObject } from 'react'
import { useAutoExtraction } from '../hooks/useAutoExtraction'
import { useFrameExtractorStore } from '../store/frameExtractorStore'

interface ExtractionControlsProps {
  videoRef: RefObject<HTMLVideoElement | null>
}

export function ExtractionControls({ videoRef }: ExtractionControlsProps) {
  const [count, setCount] = useState(10)
  const [startPct, setStartPct] = useState(0)
  const [endPct, setEndPct] = useState(100)
  const { extract, isExtracting, progress } = useAutoExtraction(videoRef)
  // Só para dizer ao usuário o que a extração vai cobrir — quem lê os trechos
  // de verdade é o hook, no momento da extração
  const segmentCount = useFrameExtractorStore((s) => s.segments.length)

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
        <span title="Porcentagem do que será extraído — do vídeo, ou dos trechos marcados">
          Início %
        </span>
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
        <span title="Porcentagem do que será extraído — do vídeo, ou dos trechos marcados">
          Fim %
        </span>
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

      <p className="small text-secondary mb-0 w-100" role="status">
        {segmentCount > 0
          ? `Os quadros saem só dos ${segmentCount} trecho(s) marcado(s) — o resto do vídeo é ignorado.`
          : 'Sem trecho marcado, os quadros saem do vídeo inteiro.'}
      </p>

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
