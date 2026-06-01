// T084 / T085 — useAutoSave: put chamado após mudança de overlays ou segmentos (debounce 1s)
import { renderHook, act } from '@testing-library/react'
import { useAutoSave, resetAutoSaveDb } from './useAutoSave'
import { useTextArtStore } from '../store/textArtStore'

vi.mock('../../../shared/services/indexedDBService', () => ({
  indexedDBService: {
    open: vi.fn().mockResolvedValue(undefined),
    put: vi.fn().mockResolvedValue(undefined),
    getAll: vi.fn().mockResolvedValue([]),
  },
}))

beforeEach(async () => {
  vi.useFakeTimers()
  resetAutoSaveDb()
  const { indexedDBService } = await import('../../../shared/services/indexedDBService')
  vi.mocked(indexedDBService.put).mockClear()
  useTextArtStore.setState({ overlays: [], selectedOverlayId: null, segments: [], recordingState: 'idle' })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useAutoSave', () => {
  it('chama indexedDBService.put após debounce de 1s quando overlays mudam', async () => {
    const { indexedDBService } = await import('../../../shared/services/indexedDBService')
    renderHook(() => useAutoSave())

    await act(async () => {
      useTextArtStore.setState({
        overlays: [{
          id: 'ov1', type: 'text', content: 'Olá',
          x: 0, y: 0, rotation: 0, opacity: 1,
          fontSize: 48, fontFamily: 'Arial', color: '#fff', bold: false, italic: false,
        }],
      })
      await vi.runAllTimersAsync()
    })

    expect(indexedDBService.put).toHaveBeenCalledWith(
      expect.stringContaining('overlay'),
      expect.any(String),
      expect.any(Array),
    )
  })

  it('chama indexedDBService.put após debounce de 1s quando segmentos mudam', async () => {
    const { indexedDBService } = await import('../../../shared/services/indexedDBService')
    renderHook(() => useAutoSave())

    await act(async () => {
      useTextArtStore.setState({ segments: [{ start: 1, end: 5 }] })
      await vi.runAllTimersAsync()
    })

    expect(indexedDBService.put).toHaveBeenCalledWith(
      expect.stringContaining('segment'),
      expect.any(String),
      expect.any(Array),
    )
  })

  it('não chama put antes do debounce de 1s', async () => {
    const { indexedDBService } = await import('../../../shared/services/indexedDBService')
    renderHook(() => useAutoSave())

    // Set state but only advance 500ms — debounce not reached
    act(() => {
      useTextArtStore.setState({
        overlays: [{
          id: 'ov1', type: 'text', content: 'Olá',
          x: 0, y: 0, rotation: 0, opacity: 1,
          fontSize: 48, fontFamily: 'Arial', color: '#fff', bold: false, italic: false,
        }],
      })
      vi.advanceTimersByTime(500)
    })

    expect(indexedDBService.put).not.toHaveBeenCalled()
  })
})
