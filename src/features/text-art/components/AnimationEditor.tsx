import { useState } from 'react'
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

export function AnimationEditor({ overlay }: AnimationEditorProps) {
  const [animType, setAnimType] = useState<AnimationType>('none')
  const [timeStart, setTimeStart] = useState(0)
  const [timeEnd, setTimeEnd] = useState(3)

  const isTextOrEmoji = overlay?.type === 'text' || overlay?.type === 'emoji'

  return (
    <div className="d-flex flex-column gap-2 p-2">
      <div>
        <label className="form-label small mb-1">Tipo de animação</label>
        <select
          className="form-select form-select-sm"
          value={animType}
          aria-label="Tipo de animação"
          disabled={!isTextOrEmoji}
          onChange={(e) => setAnimType(e.target.value as AnimationType)}
        >
          {ANIMATION_TYPES.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      <div className="d-flex gap-2">
        <label className="d-flex flex-column gap-1">
          <span className="small text-secondary">Início (s)</span>
          <input
            type="number"
            className="form-control form-control-sm"
            style={{ width: 70 }}
            value={timeStart}
            min={0}
            step={0.1}
            disabled={!isTextOrEmoji || animType === 'none'}
            aria-label="Tempo de início"
            onChange={(e) => setTimeStart(parseFloat(e.target.value) || 0)}
          />
        </label>
        <label className="d-flex flex-column gap-1">
          <span className="small text-secondary">Fim (s)</span>
          <input
            type="number"
            className="form-control form-control-sm"
            style={{ width: 70 }}
            value={timeEnd}
            min={0}
            step={0.1}
            disabled={!isTextOrEmoji || animType === 'none'}
            aria-label="Tempo de fim"
            onChange={(e) => setTimeEnd(parseFloat(e.target.value) || 0)}
          />
        </label>
      </div>
    </div>
  )
}
