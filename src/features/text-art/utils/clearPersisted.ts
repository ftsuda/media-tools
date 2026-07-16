import { indexedDBService } from '../../../shared/services/indexedDBService'
import { openMediaToolsDb, OVERLAY_STORE, SEGMENT_STORE } from '../../../shared/services/mediaToolsDb'

/**
 * Zera o autosave do TextArt (overlays e segmentos) no IndexedDB.
 * Necessário ao enviar uma nova mídia para o TextArt: sem isso,
 * o restore() executado no mount traria de volta os overlays da sessão anterior.
 */
export async function clearPersistedTextArt(): Promise<void> {
  await openMediaToolsDb()
  await indexedDBService.put(OVERLAY_STORE, 'current', [])
  await indexedDBService.put(SEGMENT_STORE, 'current', [])
}
