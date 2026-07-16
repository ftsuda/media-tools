import { indexedDBService } from '../../../shared/services/indexedDBService'
import {
  openMediaToolsDb,
  META_STORE,
  SEGMENT_STORE,
} from '../../../shared/services/mediaToolsDb'
import type { Segment } from '../../../types'

const MEDIA_SIGNATURE_KEY = 'textart-media-signature'

/**
 * Assinatura estável de um arquivo de mídia (nome + tamanho + data de
 * modificação) — identifica se duas sessões usam "o mesmo vídeo" sem
 * precisar comparar o conteúdo.
 */
export function getMediaSignature(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`
}

/** Grava a assinatura da mídia atualmente aberta no TextArt. */
export async function persistTextArtMediaSignature(signature: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  await openMediaToolsDb()
  await indexedDBService.put(META_STORE, MEDIA_SIGNATURE_KEY, signature)
}

/** Assinatura da última mídia aberta no TextArt, ou null. */
export async function loadTextArtMediaSignature(): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return null
  await openMediaToolsDb()
  return indexedDBService.get<string>(META_STORE, MEDIA_SIGNATURE_KEY)
}

/**
 * Persiste os segmentos do TextArt no autosave — necessário ao enviar
 * trechos de fora (o restore() do mount lê o IndexedDB e sobrescreveria
 * o store com os segmentos antigos).
 */
export async function persistTextArtSegments(segments: Segment[]): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  await openMediaToolsDb()
  await indexedDBService.put(SEGMENT_STORE, 'current', segments)
}
