import { renderHook, act } from '@testing-library/react'
import { useSegments } from './useSegments'
import { useTextArtStore } from '../store/textArtStore'

// T070 — useSegments: CRUD de segmentos; validação (end > start)

beforeEach(() => {
  useTextArtStore.setState({ overlays: [], selectedOverlayId: null, segments: [], recordingState: 'idle' })
})

describe('useSegments', () => {
  it('addSegment adiciona um segmento válido', () => {
    const { result } = renderHook(() => useSegments())
    act(() => {
      result.current.addSegment({ start: 1, end: 5 })
    })
    expect(useTextArtStore.getState().segments).toHaveLength(1)
  })

  it('addSegment rejeita segmento inválido (end <= start)', () => {
    const { result } = renderHook(() => useSegments())
    act(() => {
      result.current.addSegment({ start: 5, end: 3 })
    })
    expect(useTextArtStore.getState().segments).toHaveLength(0)
  })

  it('updateSegment atualiza segmento pelo índice', () => {
    useTextArtStore.setState({ segments: [{ start: 0, end: 5 }] })
    const { result } = renderHook(() => useSegments())
    act(() => {
      result.current.updateSegment(0, { start: 1, end: 6 })
    })
    expect(useTextArtStore.getState().segments[0]).toEqual({ start: 1, end: 6 })
  })

  it('removeSegment remove segmento pelo índice', () => {
    useTextArtStore.setState({ segments: [{ start: 0, end: 5 }, { start: 6, end: 10 }] })
    const { result } = renderHook(() => useSegments())
    act(() => {
      result.current.removeSegment(0)
    })
    expect(useTextArtStore.getState().segments).toHaveLength(1)
    expect(useTextArtStore.getState().segments[0]).toEqual({ start: 6, end: 10 })
  })

  it('error é string quando segmento inválido', () => {
    const { result } = renderHook(() => useSegments())
    let error: string | null = null
    act(() => {
      error = result.current.addSegment({ start: 10, end: 5 })
    })
    expect(typeof error).toBe('string')
    expect(error!.length).toBeGreaterThan(0)
  })
})
