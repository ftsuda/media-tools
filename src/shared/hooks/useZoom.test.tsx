import { renderHook, act } from '@testing-library/react'
import { useZoom, ZOOM_MIN, ZOOM_MAX, ZOOM_STEP } from './useZoom'

// Fase B — useZoom: estado de zoom compartilhado entre as ferramentas

describe('useZoom', () => {
  it('inicia em 1 e expõe limites', () => {
    const { result } = renderHook(() => useZoom())
    expect(result.current.zoom).toBe(1)
    expect(result.current.min).toBe(ZOOM_MIN)
    expect(result.current.max).toBe(ZOOM_MAX)
  })

  it('zoomIn incrementa pelo passo e respeita o máximo', () => {
    const { result } = renderHook(() => useZoom())

    act(() => result.current.zoomIn())
    expect(result.current.zoom).toBe(1 + ZOOM_STEP)

    act(() => {
      for (let i = 0; i < 30; i++) result.current.zoomIn()
    })
    expect(result.current.zoom).toBe(ZOOM_MAX)
  })

  it('zoomOut decrementa pelo passo e respeita o mínimo', () => {
    const { result } = renderHook(() => useZoom())

    act(() => result.current.zoomOut())
    expect(result.current.zoom).toBe(1 - ZOOM_STEP)

    act(() => {
      for (let i = 0; i < 30; i++) result.current.zoomOut()
    })
    expect(result.current.zoom).toBe(ZOOM_MIN)
  })

  it('resetZoom volta para 1', () => {
    const { result } = renderHook(() => useZoom())
    act(() => {
      result.current.zoomIn()
      result.current.zoomIn()
    })
    act(() => result.current.resetZoom())
    expect(result.current.zoom).toBe(1)
  })
})
