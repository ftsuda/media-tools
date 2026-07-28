import { useTextArtStore } from './textArtStore'
import type { TextOverlay } from '../../../types'

const INITIAL = {
  overlays: [],
  selectedOverlayId: null,
  segments: [],
  stillDuration: 10,
  blurredBgMode: false,
}

const sampleTextOverlay = (): Omit<TextOverlay, 'id'> => ({
  type: 'text',
  x: 100,
  y: 200,
  rotation: 0,
  opacity: 1,
  content: 'hello',
  fontSize: 48,
  fontFamily: 'Impact',
  color: '#ffffff',
  bold: false,
  italic: false,
})

describe('textArtStore — estado inicial', () => {
  beforeEach(() => useTextArtStore.setState(INITIAL))

  it('overlays inicial é array vazio', () =>
    expect(useTextArtStore.getState().overlays).toHaveLength(0))
  it('selectedOverlayId inicial é null', () =>
    expect(useTextArtStore.getState().selectedOverlayId).toBeNull())
  it('segments inicial é array vazio', () =>
    expect(useTextArtStore.getState().segments).toHaveLength(0))
  it('stillDuration inicial é a duração padrão da imagem', () =>
    expect(useTextArtStore.getState().stillDuration).toBe(10))
})

describe('textArtStore — CRUD de overlays', () => {
  beforeEach(() => useTextArtStore.setState(INITIAL))

  it('addOverlay adiciona overlay com id gerado', () => {
    useTextArtStore.getState().addOverlay(sampleTextOverlay())
    expect(useTextArtStore.getState().overlays).toHaveLength(1)
    expect(useTextArtStore.getState().overlays[0]!.id).toBeTruthy()
  })

  it('updateOverlay altera campos do overlay existente', () => {
    useTextArtStore.getState().addOverlay(sampleTextOverlay())
    const id = useTextArtStore.getState().overlays[0]!.id
    useTextArtStore.getState().updateOverlay(id, { x: 300, content: 'updated' } as Partial<TextOverlay>)
    const overlay = useTextArtStore.getState().overlays[0] as TextOverlay
    expect(overlay.x).toBe(300)
    expect(overlay.content).toBe('updated')
  })

  it('removeOverlay elimina o overlay pelo id', () => {
    useTextArtStore.getState().addOverlay(sampleTextOverlay())
    const id = useTextArtStore.getState().overlays[0]!.id
    useTextArtStore.getState().removeOverlay(id)
    expect(useTextArtStore.getState().overlays).toHaveLength(0)
  })

  it('selectOverlay define selectedOverlayId', () => {
    useTextArtStore.getState().addOverlay(sampleTextOverlay())
    const id = useTextArtStore.getState().overlays[0]!.id
    useTextArtStore.getState().selectOverlay(id)
    expect(useTextArtStore.getState().selectedOverlayId).toBe(id)
  })

  it('selectOverlay com null limpa a seleção', () => {
    useTextArtStore.getState().addOverlay(sampleTextOverlay())
    const id = useTextArtStore.getState().overlays[0]!.id
    useTextArtStore.getState().selectOverlay(id)
    useTextArtStore.getState().selectOverlay(null)
    expect(useTextArtStore.getState().selectedOverlayId).toBeNull()
  })

  it('reorderOverlays reordena os overlays pela lista de ids', () => {
    useTextArtStore.getState().addOverlay({ ...sampleTextOverlay(), content: 'A' })
    useTextArtStore.getState().addOverlay({ ...sampleTextOverlay(), content: 'B' })
    const [idA, idB] = useTextArtStore.getState().overlays.map((o) => o.id) as [string, string]
    useTextArtStore.getState().reorderOverlays([idB, idA])
    const contents = useTextArtStore.getState().overlays.map((o) => (o as TextOverlay).content)
    expect(contents).toEqual(['B', 'A'])
  })
})

describe('textArtStore — segmentos', () => {
  beforeEach(() => useTextArtStore.setState(INITIAL))

  it('addSegment adiciona um segmento', () => {
    useTextArtStore.getState().addSegment({ start: 1, end: 5 })
    expect(useTextArtStore.getState().segments).toHaveLength(1)
    expect(useTextArtStore.getState().segments[0]).toEqual({ start: 1, end: 5 })
  })

  // T139 — a fatia compartilhada normaliza ao adicionar; `updateSegment`
  // deixou de existir porque a lista é reordenada e fundida a cada inserção,
  // e um índice guardado de antes deixaria de apontar para o mesmo trecho
  it('a lista sai ordenada e sem sobreposição', () => {
    useTextArtStore.getState().addSegment({ start: 6, end: 8 })
    useTextArtStore.getState().addSegment({ start: 1, end: 5 })
    useTextArtStore.getState().addSegment({ start: 4, end: 7 })
    expect(useTextArtStore.getState().segments).toEqual([{ start: 1, end: 8 }])
  })

  it('removeSegment elimina o segmento pelo índice', () => {
    useTextArtStore.getState().addSegment({ start: 1, end: 5 })
    useTextArtStore.getState().addSegment({ start: 6, end: 10 })
    useTextArtStore.getState().removeSegment(0)
    expect(useTextArtStore.getState().segments).toHaveLength(1)
    expect(useTextArtStore.getState().segments[0]).toEqual({ start: 6, end: 10 })
  })
})

describe('textArtStore — blurredBgMode', () => {
  beforeEach(() => useTextArtStore.setState(INITIAL))

  it('blurredBgMode inicial é false', () =>
    expect(useTextArtStore.getState().blurredBgMode).toBe(false))

  it('setBlurredBgMode ativa o modo', () => {
    useTextArtStore.getState().setBlurredBgMode(true)
    expect(useTextArtStore.getState().blurredBgMode).toBe(true)
  })

  it('setBlurredBgMode desativa o modo', () => {
    useTextArtStore.getState().setBlurredBgMode(true)
    useTextArtStore.getState().setBlurredBgMode(false)
    expect(useTextArtStore.getState().blurredBgMode).toBe(false)
  })

  it('clearAll não redefine blurredBgMode (preferência preservada)', () => {
    useTextArtStore.getState().setBlurredBgMode(true)
    useTextArtStore.getState().clearAll()
    expect(useTextArtStore.getState().blurredBgMode).toBe(true)
  })
})

describe('textArtStore — duração da imagem e clearAll (T129a)', () => {
  beforeEach(() => useTextArtStore.setState(INITIAL))

  it('setStillDuration atualiza a linha de tempo declarada', () => {
    useTextArtStore.getState().setStillDuration(4.5)
    expect(useTextArtStore.getState().stillDuration).toBe(4.5)
  })

  it('duração negativa ou inválida vira zero, não quebra a linha de tempo', () => {
    useTextArtStore.getState().setStillDuration(-3)
    expect(useTextArtStore.getState().stillDuration).toBe(0)

    useTextArtStore.getState().setStillDuration(NaN)
    expect(useTextArtStore.getState().stillDuration).toBe(0)
  })

  it('clearAll redefine overlays, segmentos e a duração da imagem', () => {
    useTextArtStore.getState().addOverlay(sampleTextOverlay())
    useTextArtStore.getState().addSegment({ start: 1, end: 5 })
    useTextArtStore.getState().setStillDuration(30)
    useTextArtStore.getState().clearAll()
    const s = useTextArtStore.getState()
    expect(s.overlays).toHaveLength(0)
    expect(s.segments).toHaveLength(0)
    expect(s.stillDuration).toBe(10)
    expect(s.selectedOverlayId).toBeNull()
  })
})
