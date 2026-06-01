import { useTextArtStore } from '../store/textArtStore'
import { BaseOverlayControls } from './BaseOverlayControls'
import type { EmojiOverlay } from '../../../types'

interface EmojiOverlayFormProps {
  overlay: EmojiOverlay
  videoCurrentTime?: number
}

export function EmojiOverlayForm({ overlay, videoCurrentTime }: EmojiOverlayFormProps) {
  const updateOverlay = useTextArtStore((s) => s.updateOverlay)

  return (
    <div className="d-flex flex-column gap-2 p-2">
      <p className="small text-secondary mb-0">
        Emoji: <span style={{ fontSize: '1.5rem', lineHeight: 1 }}>{overlay.emoji}</span>
      </p>
      <div>
        <label className="form-label small mb-1">Tamanho: {overlay.fontSize}px</label>
        <input
          type="range"
          className="form-range"
          min={16}
          max={256}
          step={4}
          value={overlay.fontSize}
          aria-label="Tamanho do emoji"
          onChange={(e) =>
            updateOverlay(overlay.id, { fontSize: parseInt(e.target.value, 10) })
          }
        />
      </div>
      <BaseOverlayControls overlay={overlay} videoCurrentTime={videoCurrentTime} />
    </div>
  )
}
