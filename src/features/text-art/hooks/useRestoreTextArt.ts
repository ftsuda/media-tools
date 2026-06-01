import { indexedDBService } from '../../../shared/services/indexedDBService'
import { useTextArtStore } from '../store/textArtStore'
import type { Overlay, Segment } from '../../../types'

const DB_NAME = 'media-tools'
const DB_VERSION = 1
const OVERLAY_STORE = 'overlays'
const SEGMENT_STORE = 'segments'

export function useRestoreTextArt() {
  async function restore() {
    await indexedDBService.open(DB_NAME, DB_VERSION, [OVERLAY_STORE, SEGMENT_STORE])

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
