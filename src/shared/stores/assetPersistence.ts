import { useEffect } from 'react'
import { indexedDBService } from '../services/indexedDBService'
import { openMediaToolsDb, ASSET_STORE } from '../services/mediaToolsDb'
import { useAssetStore, type Asset } from './assetStore'

const DEBOUNCE_MS = 800

// Blobs são serializados como ArrayBuffer + MIME para o IndexedDB —
// structured clone de Blob não é confiável em todos os ambientes.
interface PersistedAsset extends Omit<Asset, 'blob'> {
  buffer: ArrayBuffer
  blobType: string
}

function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(blob)
  })
}

export async function persistAssets(assets: Asset[]): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const persisted: PersistedAsset[] = await Promise.all(
    assets.map(async ({ blob, ...rest }) => ({
      ...rest,
      buffer: await blobToArrayBuffer(blob),
      blobType: blob.type,
    })),
  )
  await openMediaToolsDb()
  await indexedDBService.put(ASSET_STORE, 'current', persisted)
}

export async function loadPersistedAssets(): Promise<Asset[]> {
  if (typeof indexedDB === 'undefined') return []
  await openMediaToolsDb()
  const persisted = await indexedDBService.get<PersistedAsset[]>(ASSET_STORE, 'current')
  if (!Array.isArray(persisted)) return []
  return persisted.map(({ buffer, blobType, ...rest }) => ({
    ...rest,
    blob: new Blob([buffer], { type: blobType }),
  }))
}

/**
 * Persiste o AssetBin no IndexedDB (Blobs são clonáveis estruturalmente):
 * restaura os assets salvos no mount (se a sessão ainda não tem nenhum)
 * e salva mudanças com debounce. Montado uma vez no AppLayout.
 */
export function useAssetPersistence(): void {
  useEffect(() => {
    let cancelled = false

    loadPersistedAssets()
      .then((assets) => {
        if (!cancelled && assets.length > 0 && useAssetStore.getState().assets.length === 0) {
          useAssetStore.setState({ assets })
        }
      })
      .catch(() => {})

    let timer: ReturnType<typeof setTimeout> | null = null
    const unsub = useAssetStore.subscribe((state) => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        persistAssets(state.assets).catch(() => {})
      }, DEBOUNCE_MS)
    })

    return () => {
      cancelled = true
      unsub()
      if (timer) clearTimeout(timer)
    }
  }, [])
}
