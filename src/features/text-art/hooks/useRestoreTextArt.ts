import { indexedDBService } from '../../../shared/services/indexedDBService'
import { openMediaToolsDb, OVERLAY_STORE, SEGMENT_STORE } from '../../../shared/services/mediaToolsDb'
import { useTextArtStore } from '../store/textArtStore'
import type { Overlay, Segment } from '../../../types'

export function useRestoreTextArt() {
  async function restore() {
    await openMediaToolsDb()

    const overlays = await indexedDBService.get<Overlay[]>(OVERLAY_STORE, 'current')
    if (overlays && Array.isArray(overlays)) {
      useTextArtStore.setState({ overlays })
    }

    const segments = await indexedDBService.get<Segment[]>(SEGMENT_STORE, 'current')
    if (segments && Array.isArray(segments)) {
      useTextArtStore.setState({ segments })
    }
  }

  return { restore }
}
