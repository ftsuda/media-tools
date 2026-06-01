import { useMediaStore } from './mediaStore'

const INITIAL = { file: null, url: '', mediaType: null, dimensions: null, duration: null, sourceTool: null }

describe('mediaStore — estado inicial', () => {
  beforeEach(() => useMediaStore.setState(INITIAL))

  it('file inicial é null', () => expect(useMediaStore.getState().file).toBeNull())
  it('url inicial é string vazia', () => expect(useMediaStore.getState().url).toBe(''))
  it('mediaType inicial é null', () => expect(useMediaStore.getState().mediaType).toBeNull())
  it('dimensions inicial é null', () => expect(useMediaStore.getState().dimensions).toBeNull())
  it('duration inicial é null', () => expect(useMediaStore.getState().duration).toBeNull())
})

describe('mediaStore — ações', () => {
  const file = new File([''], 'video.mp4', { type: 'video/mp4' })

  beforeEach(() => useMediaStore.setState(INITIAL))

  it('setMedia preenche todos os campos de vídeo', () => {
    useMediaStore.getState().setMedia(file, 'blob:url', 'video', { width: 1920, height: 1080 }, 60)
    const s = useMediaStore.getState()
    expect(s.file).toBe(file)
    expect(s.url).toBe('blob:url')
    expect(s.mediaType).toBe('video')
    expect(s.dimensions).toEqual({ width: 1920, height: 1080 })
    expect(s.duration).toBe(60)
  })

  it('setMedia funciona para imagem (sem duration)', () => {
    const img = new File([''], 'photo.jpg', { type: 'image/jpeg' })
    useMediaStore.getState().setMedia(img, 'blob:img', 'image', { width: 800, height: 600 })
    const s = useMediaStore.getState()
    expect(s.mediaType).toBe('image')
    expect(s.duration).toBeNull()
  })

  it('clear redefine todos os campos para o estado inicial', () => {
    useMediaStore.getState().setMedia(file, 'blob:url', 'video', { width: 1920, height: 1080 }, 60)
    useMediaStore.getState().clear()
    const s = useMediaStore.getState()
    expect(s.file).toBeNull()
    expect(s.url).toBe('')
    expect(s.mediaType).toBeNull()
    expect(s.dimensions).toBeNull()
    expect(s.duration).toBeNull()
  })
})
