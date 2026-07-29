import { formatTime } from '../../../shared/utils/formatTime'
import type { Frame } from '../../../types'

interface FrameItemProps {
  frame: Frame
  isSelected: boolean
  onClick: (id: string) => void
  size?: { width: number; height: number }
  isChecked?: boolean
  onToggleCheck?: (id: string) => void
  /** Remove o frame da lista. Ausente, o botão não aparece. */
  onRemove?: (id: string) => void
}

export function FrameItem({
  frame,
  isSelected,
  onClick,
  size,
  isChecked = false,
  onToggleCheck,
  onRemove,
}: FrameItemProps) {
  const w = size?.width ?? 120
  const h = size?.height ?? 68
  return (
    <div className="position-relative">
      {onToggleCheck && (
        <input
          type="checkbox"
          className="form-check-input position-absolute"
          style={{ top: 8, left: 8, zIndex: 1 }}
          checked={isChecked}
          aria-label={`Selecionar frame em ${formatTime(frame.time)} para o ZIP`}
          onChange={() => onToggleCheck(frame.id)}
        />
      )}

      {/* Fora do botão da miniatura: botão dentro de botão não é HTML válido,
          e o clique aqui não pode também selecionar o frame que vai sumir */}
      {onRemove && (
        <button
          type="button"
          className="btn btn-sm btn-danger position-absolute d-flex align-items-center justify-content-center p-0"
          style={{ top: 4, right: 4, zIndex: 1, width: 20, height: 20, lineHeight: 1 }}
          aria-label={`Remover frame em ${formatTime(frame.time)}`}
          title="Remover este frame da lista"
          onClick={() => onRemove(frame.id)}
        >
          <i className="fa-solid fa-xmark" aria-hidden="true" style={{ fontSize: 11 }} />
        </button>
      )}
      <button
        type="button"
        className={`btn p-1 border-2 ${isSelected ? 'border-primary' : 'border-transparent'}`}
        onClick={() => onClick(frame.id)}
        aria-label={`Frame em ${formatTime(frame.time)}`}
        aria-pressed={isSelected}
        style={{ background: 'transparent' }}
      >
        <img
          src={frame.dataUrl}
          alt={`Frame em ${formatTime(frame.time)}`}
          className="d-block"
          style={{ width: w, height: h, objectFit: 'cover' }}
        />
        <div className="d-flex justify-content-between align-items-center mt-1 px-1">
          <span className="font-monospace" style={{ fontSize: 10 }}>{formatTime(frame.time)}</span>
          <span className={`badge ${frame.source === 'manual' ? 'bg-warning text-dark' : 'bg-info text-dark'}`}>
            {frame.source === 'manual' ? 'manual' : 'auto'}
          </span>
        </div>
      </button>
    </div>
  )
}
