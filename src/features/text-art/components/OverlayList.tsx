import { useTextArtStore } from '../store/textArtStore'
import type { Overlay } from '../../../types'

function overlayIcon(overlay: Overlay): string {
  switch (overlay.type) {
    case 'text': return 'fa-font'
    case 'emoji': return 'fa-face-smile'
    case 'image': return 'fa-image'
  }
}

function overlayLabel(overlay: Overlay): string {
  switch (overlay.type) {
    case 'text': return overlay.content.slice(0, 20)
    case 'emoji': return overlay.emoji
    case 'image': return 'Imagem'
  }
}

export function OverlayList() {
  const overlays = useTextArtStore((s) => s.overlays)
  const selectedOverlayId = useTextArtStore((s) => s.selectedOverlayId)
  const selectOverlay = useTextArtStore((s) => s.selectOverlay)
  const removeOverlay = useTextArtStore((s) => s.removeOverlay)

  if (overlays.length === 0) {
    return (
      <p className="text-secondary small py-2 text-center">
        Nenhum overlay adicionado
      </p>
    )
  }

  return (
    <ul className="list-group list-group-flush" aria-label="Lista de overlays">
      {[...overlays].reverse().map((overlay) => (
        <li
          key={overlay.id}
          className={`list-group-item d-flex align-items-center gap-2 py-1 px-2 ${selectedOverlayId === overlay.id ? 'active' : ''}`}
          style={{ cursor: 'pointer' }}
          role="option"
          aria-selected={selectedOverlayId === overlay.id}
          onClick={() => selectOverlay(overlay.id)}
        >
          <i className={`fa-solid ${overlayIcon(overlay)}`} aria-hidden="true" />
          <span className="flex-grow-1 text-truncate small">{overlayLabel(overlay)}</span>
          <button
            type="button"
            className="btn btn-sm btn-link text-danger p-0"
            aria-label={`Remover overlay ${overlayLabel(overlay)}`}
            onClick={(e) => {
              e.stopPropagation()
              removeOverlay(overlay.id)
            }}
          >
            <i className="fa-solid fa-trash-can" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}
