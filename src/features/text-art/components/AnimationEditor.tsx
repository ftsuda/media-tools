import { useTextArtStore } from '../store/textArtStore'
import {
  fromOverlayAnimation,
  toOverlayAnimation,
  type SimpleAnimation,
} from '../utils/simpleAnimation'
import type { AnimationType } from '../hooks/useTextAnimation'
import type { Overlay } from '../../../types'

interface AnimationEditorProps {
  overlay: Overlay | null
}

const ANIMATION_TYPES: { value: AnimationType; label: string }[] = [
  { value: 'none', label: 'Nenhuma' },
  { value: 'fadeIn', label: 'Aparecer' },
  { value: 'fadeOut', label: 'Desaparecer' },
  { value: 'blink', label: 'Piscante' },
]

/**
 * T129c — Interface de animação de overlay.
 *
 * A animação já existia no store e em `resolveAnimation`, mas não tinha como
 * ser configurada: este editor não era renderizado em lugar nenhum e guardava
 * tudo em estado local. Agora lê e escreve no store, e os instantes são os do
 * vídeo — os mesmos que a exportação usa ao compor cada quadro (T128).
 */
export function AnimationEditor({ overlay }: AnimationEditorProps) {
  const updateOverlay = useTextArtStore((s) => s.updateOverlay)

  const isTextOrEmoji = overlay?.type === 'text' || overlay?.type === 'emoji'
  const current = fromOverlayAnimation(overlay?.animation)

  function apply(changes: Partial<SimpleAnimation>) {
    if (!overlay) return
    const next = { ...current, ...changes }
    updateOverlay(overlay.id, { animation: toOverlayAnimation(next) })
  }

  const disabled = !isTextOrEmoji
  const timesDisabled = disabled || current.type === 'none'

  return (
    <div className="d-flex flex-column gap-2 p-2">
      <div>
        <label className="form-label small mb-1" htmlFor="animation-type">
          Tipo de animação
        </label>
        <select
          id="animation-type"
          className="form-select form-select-sm"
          value={current.type}
          aria-label="Tipo de animação"
          disabled={disabled}
          onChange={(e) => apply({ type: e.target.value as AnimationType })}
        >
          {ANIMATION_TYPES.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      {current.type === 'blink' ? (
        <label className="d-flex flex-column gap-1">
          <span className="small text-secondary">Ciclo (s)</span>
          <input
            type="number"
            className="form-control form-control-sm"
            style={{ width: 90 }}
            value={current.cycle}
            min={0.1}
            step={0.1}
            disabled={timesDisabled}
            aria-label="Duração do ciclo"
            onChange={(e) => apply({ cycle: parseFloat(e.target.value) || 0 })}
          />
        </label>
      ) : (
        <div className="d-flex gap-2">
          <label className="d-flex flex-column gap-1">
            <span className="small text-secondary">Início (s)</span>
            <input
              type="number"
              className="form-control form-control-sm"
              style={{ width: 80 }}
              value={current.start}
              min={0}
              step={0.1}
              disabled={timesDisabled}
              aria-label="Tempo de início"
              onChange={(e) => apply({ start: parseFloat(e.target.value) || 0 })}
            />
          </label>
          <label className="d-flex flex-column gap-1">
            <span className="small text-secondary">Fim (s)</span>
            <input
              type="number"
              className="form-control form-control-sm"
              style={{ width: 80 }}
              value={current.end}
              min={0}
              step={0.1}
              disabled={timesDisabled}
              aria-label="Tempo de fim"
              onChange={(e) => apply({ end: parseFloat(e.target.value) || 0 })}
            />
          </label>
        </div>
      )}

      {isTextOrEmoji ? (
        <p className="small text-secondary mb-0">
          Os instantes são os do vídeo — valem igual na pré-visualização e no arquivo exportado.
        </p>
      ) : (
        <p className="small text-secondary mb-0">
          Disponível apenas para overlays de texto e emoji.
        </p>
      )}
    </div>
  )
}
