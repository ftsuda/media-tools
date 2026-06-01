import { useTextArtStore } from '../store/textArtStore'
import type { Segment } from '../../../types'

export function useSegments() {
  const addSegment = useTextArtStore((s) => s.addSegment)
  const updateSegment = useTextArtStore((s) => s.updateSegment)
  const removeSegment = useTextArtStore((s) => s.removeSegment)
  const segments = useTextArtStore((s) => s.segments)

  function addSegmentValidated(seg: Segment): string | null {
    if (seg.end <= seg.start) {
      return 'O tempo de fim deve ser maior que o de início.'
    }
    addSegment(seg)
    return null
  }

  return {
    segments,
    addSegment: addSegmentValidated,
    updateSegment,
    removeSegment,
  }
}
