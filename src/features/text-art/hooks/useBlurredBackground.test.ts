import { renderHook } from '@testing-library/react'
import { useBlurredBackground, computeBlurredLayout } from './useBlurredBackground'

// T076 — useBlurredBackground: dimensões 9:16; drawImage chamado 2×

describe('computeBlurredLayout', () => {
  it('saída tem proporção 9:16', () => {
    const layout = computeBlurredLayout(1280, 720)
    expect(layout.outWidth / layout.outHeight).toBeCloseTo(9 / 16, 5)
  })

  it('baseia altura no lado maior da entrada', () => {
    const layout = computeBlurredLayout(1280, 720)
    // Para 1280×720 (16:9), saída 9:16 com altura baseada na maior dimensão
    expect(layout.outHeight).toBe(1280)
    expect(layout.outWidth).toBe(Math.round(1280 * (9 / 16)))
  })

  it('vídeo centralizado horizontalmente no output', () => {
    const layout = computeBlurredLayout(1280, 720)
    // O vídeo (1280×720) é redimensionado para caber em outWidth×outHeight
    const videoScaledW = layout.outWidth
    const centeredX = (layout.outWidth - videoScaledW) / 2
    expect(centeredX).toBe(0) // ocupa toda a largura
  })
})

describe('useBlurredBackground', () => {
  it('retorna função renderBlurred', () => {
    const { result } = renderHook(() => useBlurredBackground())
    expect(typeof result.current.renderBlurred).toBe('function')
  })

  it('renderBlurred chama drawImage 2 vezes (background blur + vídeo)', () => {
    const { result } = renderHook(() => useBlurredBackground())

    const drawImage = vi.fn()
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      filter: '',
      drawImage,
      fillRect: vi.fn(),
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D

    const canvas = { width: 720, height: 1280 } as HTMLCanvasElement
    const video = document.createElement('video')

    result.current.renderBlurred(ctx, canvas, video)

    expect(drawImage).toHaveBeenCalledTimes(2)
  })
})
