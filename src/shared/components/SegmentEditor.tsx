import { useState, useEffect } from 'react'
import { formatTime, parseTime } from '../utils/formatTime'
import { isEditableTarget } from '../utils/isEditableTarget'
import type { Segment } from '../../types'

interface SegmentEditorProps {
  currentTime?: number
  segments: Segment[]
  /** Deve validar e inserir o segmento; retorna mensagem de erro ou null. */
  onAdd: (segment: Segment) => string | null
  onRemove: (index: number) => void
}

/**
 * Editor de segmentos (trechos) de vídeo: campos início/fim com formato
 * MM:SS.mmm, botões para marcar a posição atual e lista dos segmentos.
 * Atalho de teclado M: marca o início na posição atual; com o início já
 * marcado, marca o fim e adiciona o segmento.
 * Presentacional — o estado vem via props (usado por TextArt e Frame Extractor).
 */
export function SegmentEditor({ currentTime = 0, segments, onAdd, onRemove }: SegmentEditorProps) {
  const [startTime, setStartTime] = useState(0)
  const [endTime, setEndTime] = useState(0)
  const [startDraft, setStartDraft] = useState(formatTime(0))
  const [endDraft, setEndDraft] = useState(formatTime(0))
  const [error, setError] = useState<string | null>(null)
  // Início marcado à espera do fim (fluxo do atalho M)
  const [pendingStart, setPendingStart] = useState(false)

  function commitStart(draft: string) {
    const v = parseTime(draft)
    if (v !== null) {
      setStartTime(v)
      setStartDraft(formatTime(v))
    } else {
      setStartDraft(formatTime(startTime))
    }
  }

  function commitEnd(draft: string) {
    const v = parseTime(draft)
    if (v !== null) {
      setEndTime(v)
      setEndDraft(formatTime(v))
    } else {
      setEndDraft(formatTime(endTime))
    }
  }

  function handleMarkStart() {
    setStartTime(currentTime)
    setStartDraft(formatTime(currentTime))
    setEndTime(currentTime)
    setEndDraft(formatTime(currentTime))
    setPendingStart(true)
    setError(null)
  }

  function handleMarkEnd() {
    setEndTime(currentTime)
    setEndDraft(formatTime(currentTime))
  }

  function handleAdd() {
    const err = onAdd({ start: startTime, end: endTime })
    setError(err)
    if (!err) setPendingStart(false)
  }

  function markEndAndAdd() {
    setEndTime(currentTime)
    setEndDraft(formatTime(currentTime))
    const err = onAdd({ start: startTime, end: currentTime })
    setError(err)
    if (!err) setPendingStart(false)
  }

  // Atalho M: marca início → marca fim e adiciona
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== 'm') return
      if (e.defaultPrevented) return
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (isEditableTarget(e.target)) return

      e.preventDefault()
      if (pendingStart) {
        markEndAndAdd()
      } else {
        handleMarkStart()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <div className="d-flex flex-column gap-2">
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <label className="d-flex align-items-center gap-1">
          <span className="small">Início:</span>
          <input
            type="text"
            className="form-control form-control-sm font-monospace"
            style={{ width: 100 }}
            value={startDraft}
            aria-label="Tempo de início do segmento"
            onChange={(e) => setStartDraft(e.target.value)}
            onBlur={(e) => commitStart(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') commitStart((e.target as HTMLInputElement).value) }}
          />
        </label>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={handleMarkStart}
          aria-label="Marcar início na posição atual"
          title="Marcar posição atual como início"
        >
          <i className="fa-solid fa-caret-right" aria-hidden="true" />
        </button>

        <label className="d-flex align-items-center gap-1">
          <span className="small">Fim:</span>
          <input
            type="text"
            className="form-control form-control-sm font-monospace"
            style={{ width: 100 }}
            value={endDraft}
            aria-label="Tempo de fim do segmento"
            onChange={(e) => setEndDraft(e.target.value)}
            onBlur={(e) => commitEnd(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') commitEnd((e.target as HTMLInputElement).value) }}
          />
        </label>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={handleMarkEnd}
          aria-label="Marcar fim na posição atual"
          title="Marcar posição atual como fim"
        >
          <i className="fa-solid fa-caret-left" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="btn btn-sm btn-success"
          onClick={handleAdd}
          aria-label="Adicionar segmento"
        >
          + Segmento
        </button>
      </div>

      {error && <p className="text-danger small mb-0">{error}</p>}

      {pendingStart ? (
        <p className="small text-warning mb-0" role="status">
          Início marcado em {formatTime(startTime)} — pressione <kbd>M</kbd> para marcar o fim e
          adicionar o segmento.
        </p>
      ) : (
        <p className="small text-secondary mb-0">
          Atalho: <kbd>M</kbd> marca o início na posição atual do vídeo.
        </p>
      )}

      {segments.length > 0 && (
        <ul className="list-group list-group-flush">
          {segments.map((seg: Segment, i: number) => (
            <li key={i} className="list-group-item d-flex align-items-center gap-2 py-1 px-0">
              <span className="small font-monospace">{formatTime(seg.start)} → {formatTime(seg.end)}</span>
              <button
                type="button"
                className="btn btn-sm btn-link text-danger p-0 ms-auto"
                aria-label={`Remover segmento ${i + 1}`}
                onClick={() => onRemove(i)}
              >
                <i className="fa-solid fa-trash-can" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
