import 'fake-indexeddb/auto'
import { sendMediaToTool, deliverMediaToTool, sendSegmentsToTextArt } from './sendMediaToTool'
import { persistTextArtMediaSignature, getMediaSignature } from '../../features/text-art/utils/sessionMeta'
import { SEGMENT_STORE, OVERLAY_STORE as OVERLAYS, openMediaToolsDb as openDb } from '../services/mediaToolsDb'
import { useMediaStore } from '../stores/mediaStore'
import { useAssetStore } from '../stores/assetStore'
import { useCropStore } from '../../features/crop-lab/store/cropStore'
import { useTextArtStore } from '../../features/text-art/store/textArtStore'
import { useFrameExtractorStore } from '../../features/frame-extractor/store/frameExtractorStore'
import { indexedDBService } from '../services/indexedDBService'
import { openMediaToolsDb, OVERLAY_STORE } from '../services/mediaToolsDb'
import type { TextOverlay } from '../../types'

// Fase A — sendMediaToTool: fluxo frame → crop → textart sem download intermediário

function makeMedia(origin: 'frame' | 'crop' = 'frame') {
  return {
    blob: new Blob(['img'], { type: 'image/jpeg' }),
    name: 'frame-00-01.jpg',
    mediaType: 'image' as const,
    origin,
  }
}

beforeEach(() => {
  useMediaStore.setState({ file: null, url: '', mediaType: null, dimensions: null, duration: null, sourceTool: null })
  useAssetStore.setState({ assets: [] })
  useCropStore.getState().clear()
  useTextArtStore.getState().clearAll()
  useFrameExtractorStore.getState().clearFrames()
})

describe('sendMediaToTool', () => {
  it('grava a mídia no mediaStore com o sourceTool de destino', async () => {
    await sendMediaToTool(makeMedia(), 'crop')

    const state = useMediaStore.getState()
    expect(state.sourceTool).toBe('crop')
    expect(state.file?.name).toBe('frame-00-01.jpg')
    expect(state.file?.type).toBe('image/jpeg')
    expect(state.mediaType).toBe('image')
  })

  it('registra a mídia enviada como asset', async () => {
    await sendMediaToTool(makeMedia('crop'), 'textart')

    const assets = useAssetStore.getState().assets
    expect(assets).toHaveLength(1)
    expect(assets[0].name).toBe('frame-00-01.jpg')
    expect(assets[0].origin).toBe('crop')
  })

  it('limpa a seleção do CropLab ao enviar para crop', async () => {
    useCropStore.setState({ selection: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 } })

    await sendMediaToTool(makeMedia(), 'crop')

    expect(useCropStore.getState().selection).toBeNull()
  })

  it('limpa overlays do TextArt (store e autosave) ao enviar para textart', async () => {
    const overlay: TextOverlay = {
      id: 'o1', type: 'text', content: 'Oi', x: 10, y: 10, rotation: 0, opacity: 1,
      fontSize: 48, fontFamily: 'Arial', color: '#fff', bold: false, italic: false,
    }
    useTextArtStore.setState({ overlays: [overlay] })
    await openMediaToolsDb()
    await indexedDBService.put(OVERLAY_STORE, 'current', [overlay])

    await sendMediaToTool(makeMedia(), 'textart')

    expect(useTextArtStore.getState().overlays).toHaveLength(0)
    const persisted = await indexedDBService.get<TextOverlay[]>(OVERLAY_STORE, 'current')
    expect(persisted).toEqual([])
  })

  it('limpa frames capturados ao enviar para frames', async () => {
    useFrameExtractorStore.setState({
      frames: [{ id: 'f1', time: 1, dataUrl: 'data:image/jpeg;base64,eA==', source: 'manual' }],
      selectedFrameId: 'f1',
    })

    await sendMediaToTool(makeMedia(), 'frames')

    expect(useFrameExtractorStore.getState().frames).toHaveLength(0)
  })
})

describe('sendSegmentsToTextArt', () => {
  const overlay: TextOverlay = {
    id: 'ov1', type: 'text', content: 'Título', x: 10, y: 10, rotation: 0, opacity: 1,
    fontSize: 48, fontFamily: 'Arial', color: '#fff', bold: false, italic: false,
  }

  function makeVideoFile(name = 'video.mp4') {
    return new File(['vvv'], name, { type: 'video/mp4', lastModified: 123 })
  }

  it('mesmo vídeo: preserva overlays e substitui segmentos (store e autosave)', async () => {
    const file = makeVideoFile()
    await persistTextArtMediaSignature(getMediaSignature(file))
    useTextArtStore.setState({ overlays: [overlay], segments: [{ start: 9, end: 10 }] })
    await openDb()
    await indexedDBService.put(OVERLAYS, 'current', [overlay])

    await sendSegmentsToTextArt(file, [{ start: 1, end: 5 }])

    expect(useTextArtStore.getState().overlays).toHaveLength(1)
    expect(useTextArtStore.getState().segments).toEqual([{ start: 1, end: 5 }])
    expect(await indexedDBService.get(OVERLAYS, 'current')).toHaveLength(1)
    expect(await indexedDBService.get(SEGMENT_STORE, 'current')).toEqual([{ start: 1, end: 5 }])
  })

  it('vídeo diferente: limpa a sessão do TextArt e define só os segmentos', async () => {
    await persistTextArtMediaSignature('outro.mp4:999:1')
    useTextArtStore.setState({ overlays: [overlay] })
    await openDb()
    await indexedDBService.put(OVERLAYS, 'current', [overlay])

    await sendSegmentsToTextArt(makeVideoFile(), [{ start: 2, end: 4 }])

    expect(useTextArtStore.getState().overlays).toHaveLength(0)
    expect(useTextArtStore.getState().segments).toEqual([{ start: 2, end: 4 }])
    expect(await indexedDBService.get(OVERLAYS, 'current')).toEqual([])
    expect(await indexedDBService.get(SEGMENT_STORE, 'current')).toEqual([{ start: 2, end: 4 }])
  })

  it('entrega o vídeo ao TextArt via mediaStore', async () => {
    const file = makeVideoFile('meu-video.mp4')

    await sendSegmentsToTextArt(file, [{ start: 0, end: 1 }])

    const state = useMediaStore.getState()
    expect(state.sourceTool).toBe('textart')
    expect(state.file).toBe(file)
    expect(state.mediaType).toBe('video')
  })

  it('sem segmentos, não altera nada', async () => {
    await sendSegmentsToTextArt(makeVideoFile(), [])
    expect(useMediaStore.getState().sourceTool).toBeNull()
  })
})

describe('deliverMediaToTool', () => {
  it('entrega a mídia sem registrar novo asset (abrir asset existente)', async () => {
    const { blob, name, mediaType } = makeMedia()

    await deliverMediaToTool({ blob, name, mediaType }, 'crop')

    expect(useAssetStore.getState().assets).toHaveLength(0)
    const state = useMediaStore.getState()
    expect(state.sourceTool).toBe('crop')
    expect(state.file?.name).toBe('frame-00-01.jpg')
  })
})
