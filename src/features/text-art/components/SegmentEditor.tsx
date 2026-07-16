import { SegmentEditor as SharedSegmentEditor } from '../../../shared/components/SegmentEditor'
import { useSegments } from '../hooks/useSegments'

interface SegmentEditorProps {
  currentTime?: number
}

/** SegmentEditor do TextArt: editor compartilhado ligado ao textArtStore. */
export function SegmentEditor({ currentTime = 0 }: SegmentEditorProps) {
  const { segments, addSegment, removeSegment } = useSegments()

  return (
    <SharedSegmentEditor
      currentTime={currentTime}
      segments={segments}
      onAdd={addSegment}
      onRemove={removeSegment}
    />
  )
}
