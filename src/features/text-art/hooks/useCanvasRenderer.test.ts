import { renderHook, act } from '@testing-library/react'
import type React from 'react'
import { useCanvasRenderer } from './useCanvasRenderer'
import { useTextArtStore } from '../store/textArtStore'
import type { MediaInfo } from '../../../shared/hooks/useMediaLoader'

// T056 — useCanvasRenderer: ordem de chamadas no ctx mock (clearRect → drawImage → overlays)

vi.mock('../utils/drawOverlay', () => ({
  drawOverlay: vi.fn(),
}))

function makeInfo(type: 'image' | 'video' = 'image'): MediaInfo {
  return { url: 'blob:mock', type, name: 'test', revoke: vi.fn() }
}

function makeCtxMock() {
  const calls: string[] = []
  return {
    clearRect: vi.fn(() => calls.push('clearRect')),
    drawImage: vi.fn(() => calls.push('drawImage')),
    calls,
  } as unknown as CanvasRenderingContext2D & { calls: string[] }
}

function attachCanvas(ref: { current: HTMLCanvasElement | null }, w = 800, h = 600) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = makeCtxMock()
  vi.spyOn(canvas, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
  Object.assign(ref, { current: canvas })
  return { canvas, ctx }
}

beforeEach(() => {
  useTextArtStore.setState({
    overlays: [],
    selectedOverlayId: null,
    segments: [],
    recordingState: 'idle',
    blurredBgMode: false,
  })
})

describe('useCanvasRenderer', () => {
  it('retorna canvasRef', () => {
    const { result } = renderHook(() => useCanvasRenderer(null))
    expect(result.current.canvasRef).toBeDefined()
  })

  it('não quebra quando info é null', () => {
    expect(() => renderHook(() => useCanvasRenderer(null))).not.toThrow()
  })

  it('chama requestAnimationFrame quando info existe', async () => {
    // Only invoke the callback once to avoid infinite recursion
    let called = false
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      if (!called) {
        called = true
        cb(0)
      }
      return 0
    })

    const { result } = renderHook(() => useCanvasRenderer(makeInfo()))
    attachCanvas(result.current.canvasRef)

    await act(async () => {
      await new Promise((r) => setTimeout(r, 10))
    })

    expect(rafSpy).toHaveBeenCalled()
    rafSpy.mockRestore()
  })

  it('cancela animationFrame ao desmontar', async () => {
    const cancelSpy = vi.spyOn(globalThis, 'cancelAnimationFrame')
    vi.spyOn(globalThis, 'requestAnimationFrame').mockReturnValue(42)

    const { unmount } = renderHook(() => useCanvasRenderer(makeInfo()))

    await act(async () => {
      unmount()
    })

    expect(cancelSpy).toHaveBeenCalledWith(42)
    cancelSpy.mockRestore()
  })

  describe('blurredBgMode — redimensionamento do canvas', () => {
    // Ctx mock with all methods needed by drawBlurredBg and drawSelection
    function makeFullCtxMock() {
      return {
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        save: vi.fn(),
        restore: vi.fn(),
        fillRect: vi.fn(),
        fillStyle: '',
        filter: 'none',
        strokeStyle: '',
        lineWidth: 0,
        measureText: vi.fn(() => ({ width: 0 })),
        setLineDash: vi.fn(),
        beginPath: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        strokeRect: vi.fn(),
      }
    }

    // Attaches canvas to ref and returns a drainable RAF queue
    function setupVideoTest(
      result: { current: { canvasRef: React.RefObject<HTMLCanvasElement | null> } },
      canvasW: number,
      canvasH: number,
    ) {
      const canvas = document.createElement('canvas')
      canvas.width = canvasW
      canvas.height = canvasH
      const ctx = makeFullCtxMock()
      vi.spyOn(canvas, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
      Object.assign(result.current.canvasRef, { current: canvas })
      return { canvas, ctx }
    }

    function makeVideoRef(w: number, h: number) {
      const videoRef = { current: null as HTMLVideoElement | null }
      const video = document.createElement('video')
      Object.defineProperty(video, 'videoWidth', { get: () => w })
      Object.defineProperty(video, 'videoHeight', { get: () => h })
      Object.defineProperty(video, 'readyState', { get: () => 1 })
      videoRef.current = video
      return videoRef
    }

    it('redimensiona para 9:16 quando blurredBgMode=true e vídeo landscape', async () => {
      // Queue RAF callbacks instead of firing immediately so we control the drain order
      const rafQueue: FrameRequestCallback[] = []
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
        rafQueue.push(cb)
        return rafQueue.length
      })

      useTextArtStore.setState({ blurredBgMode: true })
      const videoRef = makeVideoRef(1280, 720)

      const { result } = renderHook(() =>
        useCanvasRenderer(makeInfo('video'), videoRef as React.RefObject<HTMLVideoElement | null>),
      )

      // Attach canvas BEFORE draining RAF so render() finds a valid canvas
      const { canvas } = setupVideoTest(result, 1280, 720)

      await act(async () => {
        // Drain first queued callback — triggers resize logic
        const cb = rafQueue.shift()
        if (cb) cb(0)
      })

      // Long side = 1280 → targetH=1280, targetW=round(1280*9/16)=720
      expect(canvas.width).toBe(720)
      expect(canvas.height).toBe(1280)
    })

    it('mantém dimensões nativas quando blurredBgMode=false', async () => {
      const rafQueue: FrameRequestCallback[] = []
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
        rafQueue.push(cb)
        return rafQueue.length
      })

      useTextArtStore.setState({ blurredBgMode: false })
      const videoRef = makeVideoRef(1920, 1080)

      const { result } = renderHook(() =>
        useCanvasRenderer(makeInfo('video'), videoRef as React.RefObject<HTMLVideoElement | null>),
      )

      const { canvas } = setupVideoTest(result, 1920, 1080)

      await act(async () => {
        const cb = rafQueue.shift()
        if (cb) cb(0)
      })

      expect(canvas.width).toBe(1920)
      expect(canvas.height).toBe(1080)
    })
  })
})
