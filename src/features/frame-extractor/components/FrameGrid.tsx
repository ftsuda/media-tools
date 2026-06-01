import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { FrameItem } from './FrameItem'

interface FrameGridProps {
  isExtracting?: boolean
  extractionCount?: number
}

export function FrameGrid({ isExtracting = false, extractionCount = 0 }: FrameGridProps) {
  const frames = useFrameExtractorStore((s) => s.frames)
  const selectedFrameId = useFrameExtractorStore((s) => s.selectedFrameId)
  const selectFrame = useFrameExtractorStore((s) => s.selectFrame)

  if (frames.length === 0 && !isExtracting) return null

  return (
    <div className="d-flex flex-wrap gap-2 mt-3" role="list" aria-label="Frames capturados">
      {frames.map((frame) => (
        <div key={frame.id} role="listitem">
          <FrameItem
            frame={frame}
            isSelected={frame.id === selectedFrameId}
            onClick={selectFrame}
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
              width: 122,
              height: 92,
              background: 'linear-gradient(90deg, #2a2a2a 25%, #3a3a3a 50%, #2a2a2a 75%)',
            }}
          />
        ))}
    </div>
  )
}
