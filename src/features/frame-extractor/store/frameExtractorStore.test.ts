import { useFrameExtractorStore } from './frameExtractorStore'

const INITIAL = { frames: [], selectedFrameId: null }

describe('frameExtractorStore — estado inicial', () => {
  beforeEach(() => useFrameExtractorStore.setState(INITIAL))

  it('frames inicial é array vazio', () =>
    expect(useFrameExtractorStore.getState().frames).toHaveLength(0))

  it('selectedFrameId inicial é null', () =>
    expect(useFrameExtractorStore.getState().selectedFrameId).toBeNull())
})

describe('frameExtractorStore — addFrame', () => {
  beforeEach(() => useFrameExtractorStore.setState(INITIAL))

  it('adiciona um frame com id gerado', () => {
    useFrameExtractorStore.getState().addFrame({ time: 1, dataUrl: 'data:img1', source: 'auto' })
    expect(useFrameExtractorStore.getState().frames).toHaveLength(1)
    expect(useFrameExtractorStore.getState().frames[0]!.id).toBeTruthy()
  })

  it('mantém frames em ordem crescente de tempo', () => {
    useFrameExtractorStore.getState().addFrame({ time: 3, dataUrl: 'd3', source: 'auto' })
    useFrameExtractorStore.getState().addFrame({ time: 1, dataUrl: 'd1', source: 'manual' })
    useFrameExtractorStore.getState().addFrame({ time: 2, dataUrl: 'd2', source: 'auto' })
    const times = useFrameExtractorStore.getState().frames.map((f) => f.time)
    expect(times).toEqual([1, 2, 3])
  })

  it('preserva todos os campos do frame', () => {
    useFrameExtractorStore.getState().addFrame({ time: 5, dataUrl: 'data:x', source: 'manual' })
    const frame = useFrameExtractorStore.getState().frames[0]!
    expect(frame.time).toBe(5)
    expect(frame.dataUrl).toBe('data:x')
    expect(frame.source).toBe('manual')
  })
})

describe('frameExtractorStore — seleção e remoção', () => {
  beforeEach(() => useFrameExtractorStore.setState(INITIAL))

  it('selectFrame define selectedFrameId', () => {
    useFrameExtractorStore.getState().addFrame({ time: 1, dataUrl: 'd', source: 'auto' })
    const id = useFrameExtractorStore.getState().frames[0]!.id
    useFrameExtractorStore.getState().selectFrame(id)
    expect(useFrameExtractorStore.getState().selectedFrameId).toBe(id)
  })

  it('removeFrame elimina o frame pelo id', () => {
    useFrameExtractorStore.getState().addFrame({ time: 1, dataUrl: 'd', source: 'auto' })
    const id = useFrameExtractorStore.getState().frames[0]!.id
    useFrameExtractorStore.getState().removeFrame(id)
    expect(useFrameExtractorStore.getState().frames).toHaveLength(0)
  })

  it('clearFrames esvazia frames e limpa seleção', () => {
    useFrameExtractorStore.getState().addFrame({ time: 1, dataUrl: 'd1', source: 'auto' })
    useFrameExtractorStore.getState().addFrame({ time: 2, dataUrl: 'd2', source: 'auto' })
    const id = useFrameExtractorStore.getState().frames[0]!.id
    useFrameExtractorStore.getState().selectFrame(id)
    useFrameExtractorStore.getState().clearFrames()
    expect(useFrameExtractorStore.getState().frames).toHaveLength(0)
    expect(useFrameExtractorStore.getState().selectedFrameId).toBeNull()
  })
})

describe('frameExtractorStore — segmentos (trechos de vídeo)', () => {
  beforeEach(() => useFrameExtractorStore.setState({ segments: [] }))

  it('segments inicial é array vazio', () => {
    expect(useFrameExtractorStore.getState().segments).toHaveLength(0)
  })

  it('addSegment adiciona segmento', () => {
    useFrameExtractorStore.getState().addSegment({ start: 1, end: 5 })
    expect(useFrameExtractorStore.getState().segments).toEqual([{ start: 1, end: 5 }])
  })

  it('removeSegment remove pelo índice', () => {
    useFrameExtractorStore.getState().addSegment({ start: 1, end: 5 })
    useFrameExtractorStore.getState().addSegment({ start: 7, end: 9 })
    useFrameExtractorStore.getState().removeSegment(0)
    expect(useFrameExtractorStore.getState().segments).toEqual([{ start: 7, end: 9 }])
  })

  it('clearSegments esvazia os segmentos', () => {
    useFrameExtractorStore.getState().addSegment({ start: 1, end: 5 })
    useFrameExtractorStore.getState().clearSegments()
    expect(useFrameExtractorStore.getState().segments).toHaveLength(0)
  })
})

describe('frameExtractorStore — seleção múltipla para ZIP', () => {
  beforeEach(() =>
    useFrameExtractorStore.setState({ frames: [], selectedFrameId: null, checkedIds: [] }))

  it('toggleChecked marca e desmarca', () => {
    useFrameExtractorStore.getState().toggleChecked('a')
    expect(useFrameExtractorStore.getState().checkedIds).toEqual(['a'])
    useFrameExtractorStore.getState().toggleChecked('a')
    expect(useFrameExtractorStore.getState().checkedIds).toEqual([])
  })

  // T166 — com o X na miniatura, remover o frame selecionado virou rotina
  it('removeFrame limpa a seleção quando o removido era o selecionado', () => {
    useFrameExtractorStore.getState().addFrame({ time: 1, dataUrl: 'd1', source: 'auto' })
    useFrameExtractorStore.getState().addFrame({ time: 2, dataUrl: 'd2', source: 'auto' })
    const [primeiro, segundo] = useFrameExtractorStore.getState().frames
    useFrameExtractorStore.getState().selectFrame(primeiro!.id)

    useFrameExtractorStore.getState().removeFrame(primeiro!.id)
    expect(useFrameExtractorStore.getState().selectedFrameId).toBeNull()

    // Remover outro não mexe na seleção
    useFrameExtractorStore.getState().selectFrame(segundo!.id)
    useFrameExtractorStore.getState().addFrame({ time: 3, dataUrl: 'd3', source: 'auto' })
    const terceiro = useFrameExtractorStore.getState().frames.find((f) => f.time === 3)!
    useFrameExtractorStore.getState().removeFrame(terceiro.id)
    expect(useFrameExtractorStore.getState().selectedFrameId).toBe(segundo!.id)
  })

  it('removeFrame também desmarca o frame removido', () => {
    useFrameExtractorStore.getState().addFrame({ time: 1, dataUrl: 'd1', source: 'auto' })
    const id = useFrameExtractorStore.getState().frames[0]!.id
    useFrameExtractorStore.getState().toggleChecked(id)
    useFrameExtractorStore.getState().removeFrame(id)
    expect(useFrameExtractorStore.getState().checkedIds).toEqual([])
  })

  it('clearFrames limpa os marcados', () => {
    useFrameExtractorStore.getState().toggleChecked('a')
    useFrameExtractorStore.getState().clearFrames()
    expect(useFrameExtractorStore.getState().checkedIds).toEqual([])
  })
})
