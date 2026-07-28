import { renderHook, act } from '@testing-library/react'
import type React from 'react'
import { useCanvasRenderer } from './useCanvasRenderer'
import { useTextArtStore } from '../store/textArtStore'
import { useExportStore } from '../../../shared/stores/exportStore'
import type { MediaInfo } from '../../../shared/hooks/useMediaLoader'

// T056 — useCanvasRenderer: ordem de chamadas no ctx mock (clearRect → drawImage → overlays)

// O dublê de `subscribeImageLoads` guarda os ouvintes para o teste poder
// disparar "a imagem terminou de carregar" — em jsdom nenhuma imagem carrega
const { imageLoadListeners } = vi.hoisted(() => ({
  imageLoadListeners: new Set<() => void>(),
}))

vi.mock('../utils/drawOverlay', () => ({
  drawOverlay: vi.fn(),
  getLoadedImage: vi.fn(() => null),
  subscribeImageLoads: (listener: () => void) => {
    imageLoadListeners.add(listener)
    return () => {
      imageLoadListeners.delete(listener)
    }
  },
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
    blurredBgMode: false,
  })
  useExportStore.getState().reset()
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

  // T129b — antes o tempo dos overlays sobre imagem estática era
  // `performance.now() / 1000`: um contador desde o carregamento da página, que
  // nunca coincidia com o que a exportação desenha.
  describe('relógio da pré-visualização de imagem estática', () => {
    function drainOneFrame() {
      const rafQueue: FrameRequestCallback[] = []
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
        rafQueue.push(cb)
        return rafQueue.length
      })
      return rafQueue
    }

    it('drawOverlay recebe um tempo dentro do trecho declarado', async () => {
      const rafQueue = drainOneFrame()
      useTextArtStore.setState({
        overlays: [
          {
            id: 'o1',
            type: 'text',
            content: 'x',
            x: 0,
            y: 0,
            rotation: 0,
            opacity: 1,
            fontSize: 10,
            fontFamily: 'Arial',
            color: '#fff',
            bold: false,
            italic: false,
          },
        ],
        segments: [{ start: 2, end: 5 }],
        stillDuration: 10,
      })

      const { result } = renderHook(() => useCanvasRenderer(makeInfo('image')))
      attachCanvas(result.current.canvasRef)

      await act(async () => {
        const cb = rafQueue.shift()
        if (cb) cb(0)
      })

      const { drawOverlay } = await import('../utils/drawOverlay')
      expect(drawOverlay).toHaveBeenCalled()
      const calls = vi.mocked(drawOverlay).mock.calls
      const time = calls[calls.length - 1]![2] as number
      expect(time).toBeGreaterThanOrEqual(2)
      expect(time).toBeLessThan(5)
    })
  })
})

// T144 — a pré-visualização deixou de redesenhar em laço. Cada teste abaixo
// nomeia uma fonte de invalidação; fora delas, o desenho anterior continua
// válido e desenhar de novo seria repetir o mesmo quadro.
describe('useCanvasRenderer — desenho sob demanda (T144)', () => {
  let rafQueue: FrameRequestCallback[] = []

  function captureRaf() {
    rafQueue = []
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb)
      return rafQueue.length
    })
    vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {})
  }

  /** Um passo do relógio de quadros: o que se reagendar fica para o passo seguinte. */
  function stepFrame() {
    const pending = rafQueue
    rafQueue = []
    act(() => {
      for (const cb of pending) cb(0)
    })
  }

  function makeCountingCtx() {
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

  function makeVideoRef() {
    const video = document.createElement('video')
    Object.defineProperty(video, 'videoWidth', { get: () => 640 })
    Object.defineProperty(video, 'videoHeight', { get: () => 360 })
    Object.defineProperty(video, 'readyState', { get: () => 2 })
    const frameCallbacks: Array<() => void> = []
    Object.assign(video, {
      requestVideoFrameCallback: vi.fn((cb: () => void) => {
        frameCallbacks.push(cb)
        return frameCallbacks.length
      }),
      cancelVideoFrameCallback: vi.fn(),
    })
    return { videoRef: { current: video }, frameCallbacks }
  }

  function setup(info: MediaInfo, videoRef?: { current: HTMLVideoElement | null }) {
    const { result, unmount } = renderHook(() =>
      useCanvasRenderer(info, videoRef as React.RefObject<HTMLVideoElement | null>),
    )
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const ctx = makeCountingCtx()
    vi.spyOn(canvas, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    Object.assign(result.current.canvasRef, { current: canvas })
    return { result, unmount, draws: () => ctx.clearRect.mock.calls.length }
  }

  function animatedTextOverlay() {
    return {
      id: 'o1',
      type: 'text' as const,
      content: 'x',
      x: 0,
      y: 0,
      rotation: 0,
      opacity: 1,
      fontSize: 10,
      fontFamily: 'Arial',
      color: '#fff',
      bold: false,
      italic: false,
      animation: { loop: { type: 'blink' as const, duration: 1 } },
    }
  }

  it('vídeo pausado e sem overlay selecionado: um desenho e mais nada', () => {
    captureRaf()
    const { videoRef } = makeVideoRef()
    const { draws } = setup(makeInfo('video'), videoRef)

    stepFrame()
    expect(draws()).toBe(1)

    stepFrame()
    stepFrame()
    expect(draws()).toBe(1)
  })

  it('cada quadro apresentado redesenha, e o laço se rearma', () => {
    captureRaf()
    const { videoRef, frameCallbacks } = makeVideoRef()
    const { draws } = setup(makeInfo('video'), videoRef)

    stepFrame()
    expect(draws()).toBe(1)

    const armed = frameCallbacks.length
    act(() => frameCallbacks[frameCallbacks.length - 1]!())
    expect(draws()).toBe(2)
    expect(frameCallbacks.length).toBe(armed + 1)
  })

  it('mudança nos overlays redesenha', () => {
    captureRaf()
    const { videoRef } = makeVideoRef()
    const { draws } = setup(makeInfo('video'), videoRef)

    stepFrame()
    act(() => useTextArtStore.getState().setBlurredBgMode(true))
    stepFrame()
    expect(draws()).toBe(2)
  })

  it('requestRedraw redesenha — é o que apaga as guias no mouseup', () => {
    captureRaf()
    const { videoRef } = makeVideoRef()
    const { result, draws } = setup(makeInfo('video'), videoRef)

    stepFrame()
    act(() => result.current.requestRedraw())
    stepFrame()
    expect(draws()).toBe(2)
  })

  it('imagem de overlay que termina de carregar redesenha', () => {
    captureRaf()
    const { videoRef } = makeVideoRef()
    const { draws } = setup(makeInfo('video'), videoRef)

    stepFrame()
    act(() => {
      for (const listener of imageLoadListeners) listener()
    })
    stepFrame()
    expect(draws()).toBe(2)
  })

  it('o progresso da exportação não redesenha; entrar em exporting sim', () => {
    captureRaf()
    const { videoRef } = makeVideoRef()
    const { draws } = setup(makeInfo('video'), videoRef)

    stepFrame()
    act(() => useExportStore.getState().setProgress(0.5))
    stepFrame()
    expect(draws()).toBe(1)

    act(() => useExportStore.getState().start())
    stepFrame()
    expect(draws()).toBe(2)
  })

  it('imagem estática com overlay animado mantém o laço', () => {
    useTextArtStore.setState({ overlays: [animatedTextOverlay()], stillDuration: 10 })
    captureRaf()
    const { draws } = setup(makeInfo('image'))

    stepFrame()
    stepFrame()
    stepFrame()
    expect(draws()).toBe(3)
  })

  it('imagem estática sem animação para depois do primeiro desenho', () => {
    const { animation: _animation, ...still } = animatedTextOverlay()
    useTextArtStore.setState({ overlays: [still], stillDuration: 10 })
    captureRaf()
    const { draws } = setup(makeInfo('image'))

    stepFrame()
    stepFrame()
    stepFrame()
    expect(draws()).toBe(1)
  })

  it('o primeiro quadro decodificado redesenha — metadados não bastam', () => {
    captureRaf()
    const { videoRef } = makeVideoRef()
    const { draws } = setup(makeInfo('video'), videoRef)

    stepFrame()
    expect(draws()).toBe(1)

    act(() => videoRef.current.dispatchEvent(new Event('loadeddata')))
    stepFrame()
    expect(draws()).toBe(2)
  })

  it('buscar com o vídeo pausado redesenha', () => {
    captureRaf()
    const { videoRef } = makeVideoRef()
    const { draws } = setup(makeInfo('video'), videoRef)

    stepFrame()
    act(() => videoRef.current.dispatchEvent(new Event('seeked')))
    stepFrame()
    expect(draws()).toBe(2)
  })

  it('desmontar cancela o quadro pendente e desliga as assinaturas', () => {
    captureRaf()
    const { videoRef } = makeVideoRef()
    const { unmount, draws } = setup(makeInfo('video'), videoRef)

    stepFrame()
    unmount()
    act(() => useTextArtStore.getState().setBlurredBgMode(true))
    stepFrame()
    expect(draws()).toBe(1)
  })
})
