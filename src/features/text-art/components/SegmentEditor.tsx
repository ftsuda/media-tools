import { useState } from 'react'
import { useSegments } from '../hooks/useSegments'
import { formatTime, parseTime } from '../../../shared/utils/formatTime'
import type { Segment } from '../../../types'

interface SegmentEditorProps {
  currentTime?: number
}

export function SegmentEditor({ currentTime = 0 }: SegmentEditorProps) {
  const { segments, addSegment, removeSegment } = useSegments()
  const [startTime, setStartTime] = useState(0)
  const [endTime, setEndTime] = useState(0)
  const [startDraft, setStartDraft] = useState(formatTime(0))
  const [endDraft, setEndDraft] = useState(formatTime(0))
  const [error, setError] = useState<string | null>(null)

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
  }

  function handleMarkEnd() {
    setEndTime(currentTime)
    setEndDraft(formatTime(currentTime))
  }

  function handleAdd() {
    const err = addSegment({ start: startTime, end: endTime })
    setError(err)
  }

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

      {segments.length > 0 && (
        <ul className="list-group list-group-flush">
          {segments.map((seg: Segment, i: number) => (
            <li key={i} className="list-group-item d-flex align-items-center gap-2 py-1 px-0">
              <span className="small font-monospace">{formatTime(seg.start)} → {formatTime(seg.end)}</span>
              <button
                type="button"
                className="btn btn-sm btn-link text-danger p-0 ms-auto"
                aria-label={`Remover segmento ${i + 1}`}
                onClick={() => removeSegment(i)}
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
