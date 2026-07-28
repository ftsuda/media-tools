import { useState, useEffect } from 'react'
import { formatTime, parseTime } from '../utils/formatTime'
import type { SegmentsStoreHook } from '../player/segmentsSlice'
import type { SegmentPlayback } from '../player/useSegmentPlayback'
import type { Segment } from '../../types'

interface SegmentEditorProps {
  /** Store da ferramenta que contém a fatia de trechos (T139). */
  segmentsStore: SegmentsStoreHook
  /** Lido no clique — não re-renderiza o editor a cada quadro (DT-020). */
  getCurrentTime: () => number
  /** Limite superior dos trechos; ausente quando ainda não se conhece. */
  duration?: number
  /**
   * Reprodução de um trecho. Ausente quando não há o que reproduzir — é o caso
   * da imagem estática do TextArt, que tem linha de tempo mas não tem vídeo.
   */
  playback?: SegmentPlayback
}

/**
 * Editor de trechos: campos início/fim em MM:SS.mmm, botões para marcar a
 * posição atual e a lista do que já foi marcado.
 *
 * T138/T139 — o rascunho e o listener de teclado saíram daqui. O estado mora na
 * fatia do store, para que os atalhos `M`, `I` e `O` do registro central
 * possam escrever nele; este componente virou a vista desse estado.
 */
export function SegmentEditor({
  segmentsStore,
  getCurrentTime,
  duration,
  playback,
}: SegmentEditorProps) {
  const segments = segmentsStore((s) => s.segments)
  const draft = segmentsStore((s) => s.segmentDraft)
  const error = segmentsStore((s) => s.segmentError)
  const setSegmentDraft = segmentsStore((s) => s.setSegmentDraft)
  const markSegmentStart = segmentsStore((s) => s.markSegmentStart)
  const markSegmentEnd = segmentsStore((s) => s.markSegmentEnd)
  const commitSegment = segmentsStore((s) => s.commitSegment)
  const removeSegment = segmentsStore((s) => s.removeSegment)

  // Texto em edição. Segue o rascunho quando ele muda por fora — é o que
  // acontece quando o usuário marca o início pelo atalho `M`.
  const [startText, setStartText] = useState(() => formatTime(draft.start))
  const [endText, setEndText] = useState(() => formatTime(draft.end))
  useEffect(() => setStartText(formatTime(draft.start)), [draft.start])
  useEffect(() => setEndText(formatTime(draft.end)), [draft.end])

  function commitStart(text: string) {
    const value = parseTime(text)
    if (value !== null) setSegmentDraft({ start: value })
    else setStartText(formatTime(draft.start))
  }

  function commitEnd(text: string) {
    const value = parseTime(text)
    if (value !== null) setSegmentDraft({ end: value })
    else setEndText(formatTime(draft.end))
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
            value={startText}
            aria-label="Tempo de início do segmento"
            onChange={(e) => setStartText(e.target.value)}
            onBlur={(e) => commitStart(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitStart((e.target as HTMLInputElement).value)
            }}
          />
        </label>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={() => markSegmentStart(getCurrentTime())}
          aria-label="Marcar início na posição atual"
          title="Marcar posição atual como início (atalho: I)"
        >
          <i className="fa-solid fa-caret-right" aria-hidden="true" />
        </button>

        <label className="d-flex align-items-center gap-1">
          <span className="small">Fim:</span>
          <input
            type="text"
            className="form-control form-control-sm font-monospace"
            style={{ width: 100 }}
            value={endText}
            aria-label="Tempo de fim do segmento"
            onChange={(e) => setEndText(e.target.value)}
            onBlur={(e) => commitEnd(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEnd((e.target as HTMLInputElement).value)
            }}
          />
        </label>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={() => markSegmentEnd(getCurrentTime())}
          aria-label="Marcar fim na posição atual"
          title="Marcar posição atual como fim (atalho: O)"
        >
          <i className="fa-solid fa-caret-left" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="btn btn-sm btn-success"
          onClick={() => commitSegment(duration)}
          aria-label="Adicionar segmento"
        >
          + Segmento
        </button>
      </div>

      {error && <p className="text-danger small mb-0">{error}</p>}

      {draft.pending ? (
        <p className="small text-warning mb-0" role="status">
          Início marcado em {formatTime(draft.start)} — pressione <kbd>M</kbd> para marcar o fim e
          adicionar o segmento.
        </p>
      ) : (
        <p className="small text-secondary mb-0">
          Atalhos: <kbd>M</kbd> marca o início e depois fecha o trecho; <kbd>I</kbd> e{' '}
          <kbd>O</kbd> marcam início e fim.
        </p>
      )}

      {segments.length > 0 && (
        <ul className="list-group list-group-flush">
          {segments.map((seg: Segment, i: number) => {
            const isPlaying =
              playback?.playing?.start === seg.start && playback?.playing?.end === seg.end
            return (
              <li key={i} className="list-group-item d-flex align-items-center gap-2 py-1 px-0">
                <span className="small font-monospace">
                  {formatTime(seg.start)} → {formatTime(seg.end)}
                </span>
                <span className="small text-secondary font-monospace">
                  (Duração: {formatTime(seg.end - seg.start)})
                </span>

                <span className="d-flex align-items-center gap-2 ms-auto">
                  {playback && (
                    <button
                      type="button"
                      className={`btn btn-sm py-0 px-2 ${isPlaying ? 'btn-warning' : 'btn-outline-primary'}`}
                      aria-label={`${isPlaying ? 'Parar' : 'Reproduzir'} segmento ${i + 1}`}
                      title={
                        isPlaying
                          ? 'Parar a reprodução do trecho'
                          : 'Reproduz do início ao fim do trecho'
                      }
                      onClick={() => playback.toggle(seg)}
                    >
                      <i
                        className={`fa-solid fa-${isPlaying ? 'stop' : 'play'}`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-danger p-0"
                    aria-label={`Remover segmento ${i + 1}`}
                    onClick={() => removeSegment(i)}
                  >
                    <i className="fa-solid fa-trash-can" aria-hidden="true" />
                  </button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
