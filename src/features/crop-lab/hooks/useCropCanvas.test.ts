import { renderHook, act } from '@testing-library/react'
import { useCropCanvas } from './useCropCanvas'
import type { MediaInfo } from '../../../shared/hooks/useMediaLoader'

// T043 — useCropCanvas: dimensões calculadas mantendo proporção (max 1400×900)

function makeInfo(): MediaInfo {
  return { url: 'blob:mock', type: 'image', name: 'photo.jpg', revoke: vi.fn() }
}

function patchImage(naturalWidth: number, naturalHeight: number) {
  const OriginalImage = globalThis.Image
  globalThis.Image = vi.fn().mockImplementation(function () {
    const img: Partial<HTMLImageElement> & { _src?: string } = {
      naturalWidth,
      naturalHeight,
      onload: null,
      onerror: null,
    }
    Object.defineProperty(img, 'src', {
      set(v: string) {
        img._src = v
        setTimeout(() => (img.onload as unknown as (() => void) | null)?.(), 0)
      },
      get() { return img._src ?? '' },
    })
    return img
  }) as unknown as typeof Image
  return () => { globalThis.Image = OriginalImage }
}

describe('useCropCanvas', () => {
  it('retorna displayWidth e displayHeight 0 quando info é null', () => {
    const { result } = renderHook(() => useCropCanvas(null))
    expect(result.current.displayWidth).toBe(0)
    expect(result.current.displayHeight).toBe(0)
  })

  it('mantém dimensões originais quando menores que 1400×900', async () => {
    const restore = patchImage(800, 600)
    const { result } = renderHook(() => useCropCanvas(makeInfo()))

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })

    expect(result.current.displayWidth).toBe(800)
    expect(result.current.displayHeight).toBe(600)
    restore()
  })

  it('escala para largura máxima 1400 mantendo proporção', async () => {
    const restore = patchImage(2800, 1400)
    const { result } = renderHook(() => useCropCanvas(makeInfo()))

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })

    expect(result.current.displayWidth).toBe(1400)
    expect(result.current.displayHeight).toBe(700)
    restore()
  })

  it('escala para altura máxima 900 mantendo proporção', async () => {
    const restore = patchImage(900, 2700)
    const { result } = renderHook(() => useCropCanvas(makeInfo()))

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })

    // ratio = min(1400/900, 900/2700) = min(1.55, 0.333) = 0.333
    expect(result.current.displayWidth).toBe(300)
    expect(result.current.displayHeight).toBe(900)
    restore()
  })

  it('calcula dispRatio correto', async () => {
    const restore = patchImage(2800, 1400)
    const { result } = renderHook(() => useCropCanvas(makeInfo()))

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })

    expect(result.current.dispRatio).toBeCloseTo(0.5, 5)
    restore()
  })

  it('retorna canvasRef', () => {
    const { result } = renderHook(() => useCropCanvas(null))
    expect(result.current.canvasRef).toBeDefined()
    expect(result.current.canvasRef.current).toBeNull()
  })
})
