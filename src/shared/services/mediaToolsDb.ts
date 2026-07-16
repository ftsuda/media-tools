import { indexedDBService } from './indexedDBService'

// Banco IndexedDB único da aplicação. A versão precisa ser bumpada
// sempre que um novo object store for adicionado, e TODOS os pontos
// que abrem o banco devem usar estas constantes (abrir com versão
// menor que a atual lança VersionError).
export const MEDIA_TOOLS_DB = 'media-tools'
export const MEDIA_TOOLS_DB_VERSION = 3
export const OVERLAY_STORE = 'overlays'
export const SEGMENT_STORE = 'segments'
export const ASSET_STORE = 'assets'
export const META_STORE = 'meta'

const ALL_STORES = [OVERLAY_STORE, SEGMENT_STORE, ASSET_STORE, META_STORE]

export async function openMediaToolsDb(): Promise<void> {
  await indexedDBService.open(MEDIA_TOOLS_DB, MEDIA_TOOLS_DB_VERSION, ALL_STORES)
}
