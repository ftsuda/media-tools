import { useVideoPlayerContext, usePlayerTime } from './VideoPlayerProvider'
import { useExportStore } from '../stores/exportStore'
import { formatTime } from '../utils/formatTime'
import { STANDARD_FPS } from '../utils/math'

/**
 * T136 — Transporte: play/pause, reverso, ±1 quadro, mudo, tempo e fps.
 *
 * Tudo lido do contexto. Os botões ficam desabilitados durante a exportação:
 * é a metade visível do D08 — a outra metade, o teclado, é inibida em
 * `useVideoShortcuts`.
 */

/**
 * O relógio vive em componente próprio para que os 30 a 60 valores por segundo
 * re-renderizem só este `<span>`, e não a barra de botões inteira (DT-020).
 */
function CurrentTime() {
  const time = usePlayerTime()
  return <span className="font-monospace small">{formatTime(time)}</span>
}

export function PlayerTransport() {
  const {
    isPlaying,
    isMuted,
    isReversing,
    fps,
    isDetecting,
    setFps,
    togglePlay,
    toggleMute,
    stepForward,
    stepBackward,
    toggleReverse,
  } = useVideoPlayerContext()
  const exporting = useExportStore((s) => s.status) === 'exporting'

  return (
    <div className="d-flex align-items-center gap-2 flex-wrap">
      <button
        type="button"
        className="btn btn-sm btn-primary"
        aria-label={isPlaying ? 'Pause' : 'Play'}
        disabled={exporting}
        onClick={togglePlay}
      >
        <i className={`fa-solid fa-${isPlaying ? 'pause' : 'play'}`} aria-hidden="true" />
      </button>

      <button
        type="button"
        className={`btn btn-sm ${isReversing ? 'btn-warning' : 'btn-outline-secondary'}`}
        aria-label="Reverso"
        disabled={exporting}
        onClick={toggleReverse}
      >
        <i className="fa-solid fa-backward" aria-hidden="true" />
      </button>

      <button
        type="button"
        className="btn btn-sm btn-outline-secondary"
        aria-label="Frame anterior"
        disabled={exporting}
        onClick={stepBackward}
      >
        <i className="fa-solid fa-backward-step" aria-hidden="true" />
      </button>

      <button
        type="button"
        className="btn btn-sm btn-outline-secondary"
        aria-label="Próximo frame"
        disabled={exporting}
        onClick={stepForward}
      >
        <i className="fa-solid fa-forward-step" aria-hidden="true" />
      </button>

      <button
        type="button"
        className="btn btn-sm btn-outline-secondary"
        aria-label={isMuted ? 'Ativar som' : 'Mutar som'}
        disabled={exporting}
        onClick={toggleMute}
      >
        <i className={`fa-solid fa-volume-${isMuted ? 'xmark' : 'high'}`} aria-hidden="true" />
      </button>

      <CurrentTime />

      <label className="d-flex align-items-center gap-1 small ms-auto">
        {isDetecting && (
          <span className="badge bg-info text-dark" title="Detectando FPS">
            •
          </span>
        )}
        <span>FPS</span>
        <select
          className="form-select form-select-sm"
          aria-label="FPS"
          value={fps}
          disabled={exporting}
          onChange={(e) => setFps(Number(e.target.value))}
        >
          {STANDARD_FPS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
