// T086 — useRestoreTextArt: store populado com overlays e segmentos na montagem
import { renderHook, act } from '@testing-library/react'
import { useRestoreTextArt } from './useRestoreTextArt'
import { useTextArtStore } from '../store/textArtStore'

const MOCK_OVERLAYS = [
  {
    id: 'ov1', type: 'text', content: 'Salvo',
    x: 100, y: 100, rotation: 0, opacity: 1,
    fontSize: 48, fontFamily: 'Arial', color: '#fff', bold: false, italic: false,
  },
]
const MOCK_SEGMENTS = [{ start: 1, end: 5 }]

vi.mock('../../../shared/services/indexedDBService', () => ({
  indexedDBService: {
    open: vi.fn().mockResolvedValue(undefined),
    get: vi.fn(),
    put: vi.fn().mockResolvedValue(undefined),
    getAll: vi.fn().mockResolvedValue([]),
  },
}))

beforeEach(async () => {
  useTextArtStore.setState({ overlays: [], selectedOverlayId: null, segments: [], recordingState: 'idle' })
  const { indexedDBService } = await import('../../../shared/services/indexedDBService')
  vi.mocked(indexedDBService.get).mockImplementation(async (_store, key) => {
    if (key === 'current' && _store === 'overlays') return MOCK_OVERLAYS
    if (key === 'current' && _store === 'segments') return MOCK_SEGMENTS
    return null
  })
})

describe('useRestoreTextArt', () => {
  it('restaura overlays do IndexedDB ao montar', async () => {
    const { result } = renderHook(() => useRestoreTextArt())

    await act(async () => {
      await result.current.restore()
    })

    expect(useTextArtStore.getState().overlays).toHaveLength(1)
    expect(useTextArtStore.getState().overlays[0].id).toBe('ov1')
  })

  it('restaura segmentos do IndexedDB ao montar', async () => {
    const { result } = renderHook(() => useRestoreTextArt())

    await act(async () => {
      await result.current.restore()
    })

    expect(useTextArtStore.getState().segments).toHaveLength(1)
    expect(useTextArtStore.getState().segments[0]).toEqual({ start: 1, end: 5 })
  })

  it('não falha quando IndexedDB está vazio', async () => {
    const { indexedDBService } = await import('../../../shared/services/indexedDBService')
    vi.mocked(indexedDBService.get).mockResolvedValue(null)

    const { result } = renderHook(() => useRestoreTextArt())

    await expect(
      act(async () => { await result.current.restore() }),
    ).resolves.not.toThrow()

    expect(useTextArtStore.getState().overlays).toHaveLength(0)
  })
})
