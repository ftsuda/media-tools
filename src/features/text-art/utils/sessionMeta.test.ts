import 'fake-indexeddb/auto'
import {
  getMediaSignature,
  persistTextArtMediaSignature,
  loadTextArtMediaSignature,
  persistTextArtSegments,
} from './sessionMeta'
import { indexedDBService } from '../../../shared/services/indexedDBService'
import { openMediaToolsDb, SEGMENT_STORE } from '../../../shared/services/mediaToolsDb'

// Metadados de sessão do TextArt — assinatura da mídia e segmentos persistidos

describe('getMediaSignature', () => {
  it('é estável para o mesmo arquivo e distingue arquivos diferentes', () => {
    const a = new File(['abc'], 'video.mp4', { type: 'video/mp4', lastModified: 111 })
    const b = new File(['abc'], 'video.mp4', { type: 'video/mp4', lastModified: 111 })
    const c = new File(['abcd'], 'video.mp4', { type: 'video/mp4', lastModified: 111 })
    const d = new File(['abc'], 'outro.mp4', { type: 'video/mp4', lastModified: 111 })

    expect(getMediaSignature(a)).toBe(getMediaSignature(b))
    expect(getMediaSignature(a)).not.toBe(getMediaSignature(c))
    expect(getMediaSignature(a)).not.toBe(getMediaSignature(d))
  })
})

describe('persistência da assinatura', () => {
  it('roundtrip: grava e lê a assinatura', async () => {
    await persistTextArtMediaSignature('video.mp4:3:111')
    expect(await loadTextArtMediaSignature()).toBe('video.mp4:3:111')
  })
})

describe('persistTextArtSegments', () => {
  it('grava os segmentos no autosave do TextArt', async () => {
    await persistTextArtSegments([{ start: 1, end: 5 }])

    await openMediaToolsDb()
    const persisted = await indexedDBService.get(SEGMENT_STORE, 'current')
    expect(persisted).toEqual([{ start: 1, end: 5 }])
  })
})
