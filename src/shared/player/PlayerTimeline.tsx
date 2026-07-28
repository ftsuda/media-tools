import { useVideoPlayerContext, usePlayerTime } from './VideoPlayerProvider'
import type { Segment } from '../../types'

/**
 * T137 — Barra de busca única, com os trechos desenhados por cima (DT-019).
 *
 * Substitui as **duas** barras que existiam para o mesmo vídeo: o `<input>`
 * interno do `VideoPlayer` e o `SeekBarWithSegments`. Ambas carregavam
 * `data-video-seek`, o atributo pelo qual o teclado decide dar passo de quadro
 * em vez do ajuste nativo do range — com duas barras, qual delas respondia
 * dependia de onde estava o foco.
 *
 * O `step` é `1/fps` do fps efetivo do controlador, e não mais `0.01` de um
 * lado e `1/fps` do outro.
 */

interface PlayerTimelineProps {
  segments: Segment[]
}

export function PlayerTimeline({ segments }: PlayerTimelineProps) {
  const { duration, fps, seek } = useVideoPlayerContext()
  const currentTime = usePlayerTime()

  return (
    <div className="position-relative" style={{ height: 32 }}>
      {segments.map((seg, i) => {
        const left = duration > 0 ? (seg.start / duration) * 100 : 0
        const width = duration > 0 ? ((seg.end - seg.start) / duration) * 100 : 0
        return (
          <div
            key={i}
            role="mark"
            aria-label={`Segmento ${i + 1}`}
            className="position-absolute bg-primary bg-opacity-50 rounded"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              top: '50%',
              transform: 'translateY(-50%)',
              height: 8,
              pointerEvents: 'none',
            }}
          />
        )
      })}

      <input
        type="range"
        className="form-range position-absolute w-100"
        style={{ top: 0, left: 0, margin: 0 }}
        min={0}
        max={duration || 0}
        step={1 / fps}
        value={currentTime}
        aria-label="Posição do vídeo"
        data-video-seek="true"
        onChange={(e) => seek(parseFloat(e.target.value))}
      />
    </div>
  )
}
