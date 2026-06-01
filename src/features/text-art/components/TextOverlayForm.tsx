import { useTextArtStore } from '../store/textArtStore'
import { BaseOverlayControls } from './BaseOverlayControls'
import type { TextOverlay } from '../../../types'

const FONT_GROUPS = [
  { label: 'Sem-serifa', fonts: ['Arial', 'Helvetica', 'Verdana', 'Tahoma', 'Trebuchet MS'] },
  { label: 'Serifa', fonts: ['Georgia', 'Times New Roman', 'Palatino', 'Garamond'] },
  { label: 'Monoespaçada', fonts: ['Courier New', 'Lucida Console', 'Monaco'] },
  { label: 'Display', fonts: ['Impact', 'Comic Sans MS', 'Brush Script MT'] },
]

const ALIGNMENTS = ['left', 'center', 'right'] as const

interface TextOverlayFormProps {
  overlay: TextOverlay
  videoCurrentTime?: number
}

export function TextOverlayForm({ overlay, videoCurrentTime }: TextOverlayFormProps) {
  const updateOverlay = useTextArtStore((s) => s.updateOverlay)

  function update(fields: Partial<TextOverlay>) {
    updateOverlay(overlay.id, fields)
  }

  return (
    <div className="d-flex flex-column gap-2 p-2">
      <div>
        <label className="form-label small mb-1">Texto</label>
        <textarea
          className="form-control form-control-sm"
          rows={2}
          value={overlay.content}
          aria-label="Conteúdo do texto"
          onChange={(e) => update({ content: e.target.value })}
        />
      </div>

      <div>
        <label className="form-label small mb-1">Fonte</label>
        <select
          className="form-select form-select-sm"
          value={overlay.fontFamily}
          aria-label="Família da fonte"
          onChange={(e) => update({ fontFamily: e.target.value })}
        >
          {FONT_GROUPS.map(({ label, fonts }) => (
            <optgroup key={label} label={label}>
              {fonts.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="d-flex align-items-center gap-2 flex-wrap">
        <label className="d-flex align-items-center gap-1">
          <span className="small">Tam.:</span>
          <input
            type="number"
            className="form-control form-control-sm"
            style={{ width: 70 }}
            min={8}
            max={400}
            value={overlay.fontSize}
            aria-label="Tamanho da fonte"
            onChange={(e) => update({ fontSize: parseInt(e.target.value, 10) || 48 })}
          />
        </label>

        <div className="btn-group btn-group-sm">
          <button
            type="button"
            className={`btn btn-outline-secondary${overlay.bold ? ' active' : ''}`}
            aria-label="Negrito"
            aria-pressed={overlay.bold}
            onClick={() => update({ bold: !overlay.bold })}
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            className={`btn btn-outline-secondary${overlay.italic ? ' active' : ''}`}
            aria-label="Itálico"
            aria-pressed={overlay.italic}
            onClick={() => update({ italic: !overlay.italic })}
          >
            <em>I</em>
          </button>
        </div>

        <div className="btn-group btn-group-sm">
          {ALIGNMENTS.map((align) => (
            <button
              key={align}
              type="button"
              className="btn btn-outline-secondary"
              aria-label={`Alinhar ${align}`}
              onClick={() => update({})}
            >
              <i className={`fa-solid fa-align-${align}`} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      <div className="d-flex align-items-center gap-2">
        <label className="d-flex align-items-center gap-1">
          <span className="small">Cor:</span>
          <input
            type="color"
            className="form-control form-control-sm form-control-color"
            value={overlay.color}
            aria-label="Cor do texto"
            onChange={(e) => update({ color: e.target.value })}
          />
        </label>
      </div>

      <BaseOverlayControls overlay={overlay} videoCurrentTime={videoCurrentTime} />
    </div>
  )
}
