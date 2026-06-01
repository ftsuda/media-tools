import { useTextArtStore } from './textArtStore'
import type { TextOverlay } from '../../../types'

const INITIAL = {
  overlays: [],
  selectedOverlayId: null,
  segments: [],
  recordingState: 'idle' as const,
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
  it('recordingState inicial é idle', () =>
    expect(useTextArtStore.getState().recordingState).toBe('idle'))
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

  it('updateSegment modifica o segmento pelo índice', () => {
    useTextArtStore.getState().addSegment({ start: 1, end: 5 })
    useTextArtStore.getState().updateSegment(0, { start: 2, end: 8 })
    expect(useTextArtStore.getState().segments[0]).toEqual({ start: 2, end: 8 })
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

describe('textArtStore — recordingState e clearAll', () => {
  beforeEach(() => useTextArtStore.setState(INITIAL))

  it('setRecordingState atualiza o estado de gravação', () => {
    useTextArtStore.getState().setRecordingState('recording')
    expect(useTextArtStore.getState().recordingState).toBe('recording')
  })

  it('clearAll redefine overlays, segmentos e recordingState', () => {
    useTextArtStore.getState().addOverlay(sampleTextOverlay())
    useTextArtStore.getState().addSegment({ start: 1, end: 5 })
    useTextArtStore.getState().setRecordingState('recording')
    useTextArtStore.getState().clearAll()
    const s = useTextArtStore.getState()
    expect(s.overlays).toHaveLength(0)
    expect(s.segments).toHaveLength(0)
    expect(s.recordingState).toBe('idle')
    expect(s.selectedOverlayId).toBeNull()
  })
})
