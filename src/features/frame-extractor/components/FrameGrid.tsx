import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { FrameItem } from './FrameItem'

const BASE_W = 120
const BASE_H = 68

interface FrameGridProps {
  isExtracting?: boolean
  extractionCount?: number
  thumbnailScale?: number
}

export function FrameGrid({ isExtracting = false, extractionCount = 0, thumbnailScale = 1 }: FrameGridProps) {
  const frames = useFrameExtractorStore((s) => s.frames)
  const selectedFrameId = useFrameExtractorStore((s) => s.selectedFrameId)
  const selectFrame = useFrameExtractorStore((s) => s.selectFrame)
  const checkedIds = useFrameExtractorStore((s) => s.checkedIds)
  const toggleChecked = useFrameExtractorStore((s) => s.toggleChecked)
  const removeFrame = useFrameExtractorStore((s) => s.removeFrame)

  const thumbW = Math.round(BASE_W * thumbnailScale)
  const thumbH = Math.round(BASE_H * thumbnailScale)
  const size = { width: thumbW, height: thumbH }

  if (frames.length === 0 && !isExtracting) return null

  return (
    <div className="d-flex flex-wrap gap-2" role="list" aria-label="Frames capturados">
      {frames.map((frame) => (
        <div key={frame.id} role="listitem">
          <FrameItem
            frame={frame}
            isSelected={frame.id === selectedFrameId}
            onClick={selectFrame}
            size={size}
            isChecked={checkedIds.includes(frame.id)}
            onToggleCheck={toggleChecked}
            onRemove={removeFrame}
          />
        </div>
      ))}

      {isExtracting &&
        Array.from({ length: extractionCount - frames.length }).map((_, i) => (
          <div
            key={`shimmer-${i}`}
            role="listitem"
            aria-label="Carregando frame"
            className="rounded"
            style={{
              width: thumbW + 2,
              height: thumbH + 24,
              background: 'linear-gradient(90deg, #2a2a2a 25%, #3a3a3a 50%, #2a2a2a 75%)',
            }}
          />
        ))}
    </div>
  )
}
