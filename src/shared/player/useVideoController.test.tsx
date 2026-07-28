import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { useVideoController, type VideoController } from './useVideoController'
import type { VideoFrameCallbackMetadata } from '../../types'

// T133 — o controlador é o dono do elemento (DT-018). O relógio é o
// requestVideoFrameCallback, e não o timeupdate (DT-020).

let controller: VideoController
let frameCallbacks: ((now: number, metadata: VideoFrameCallbackMetadata) => void)[] = []

function Harness({ url, fallbackDuration }: { url: string | null; fallbackDuration?: number }) {
  controller = useVideoController({ url, fallbackDuration })
  return url ? <video ref={controller.videoRef} src={url} data-testid="video" /> : null
}

function video(): HTMLVideoElement {
  return screen.getByTestId('video') as HTMLVideoElement
}

/** Simula o navegador apresentando um quadro em `mediaTime`. */
function presentFrame(mediaTime: number) {
  const callback = frameCallbacks[frameCallbacks.length - 1]
  act(() => {
    callback?.(performance.now(), { mediaTime } as VideoFrameCallbackMetadata)
  })
}

function setDuration(seconds: number) {
  Object.defineProperty(video(), 'duration', { value: seconds, configurable: true })
  act(() => {
    video().dispatchEvent(new Event('durationchange'))
  })
}

beforeEach(() => {
  frameCallbacks = []
  vi.mocked(HTMLVideoElement.prototype.requestVideoFrameCallback).mockImplementation(
    (cb: (now: number, metadata: VideoFrameCallbackMetadata) => void) => {
      frameCallbacks.push(cb)
      return frameCallbacks.length
    },
  )
  vi.mocked(HTMLVideoElement.prototype.play).mockClear()
  vi.mocked(HTMLVideoElement.prototype.pause).mockClear()
})

describe('useVideoController — relógio', () => {
  it('o instante corrente vem do quadro apresentado', () => {
    render(<Harness url="blob:v" />)
    expect(controller.time.get()).toBe(0)
    presentFrame(1.24)
    expect(controller.time.get()).toBe(1.24)
  })

  it('rearma o callback a cada quadro, senão o relógio pararia no primeiro', () => {
    render(<Harness url="blob:v" />)
    const before = frameCallbacks.length
    presentFrame(0.04)
    expect(frameCallbacks.length).toBe(before + 1)
  })

  it('não re-renderiza a árvore a cada quadro (DT-020)', () => {
    let renders = 0
    function Counting({ url }: { url: string }) {
      renders++
      return <Harness url={url} />
    }
    render(<Counting url="blob:v" />)
    const baseline = renders
    presentFrame(0.04)
    presentFrame(0.08)
    presentFrame(0.12)
    expect(renders).toBe(baseline)
  })

  it('avisa quem assinou a fonte de tempo', () => {
    render(<Harness url="blob:v" />)
    const seen: number[] = []
    controller.time.subscribe(() => seen.push(controller.time.get()))
    presentFrame(0.5)
    presentFrame(0.5) // valor repetido não notifica
    presentFrame(1)
    expect(seen).toEqual([0.5, 1])
  })
})

describe('useVideoController — transporte', () => {
  it('togglePlay reproduz quando pausado', () => {
    render(<Harness url="blob:v" />)
    act(() => controller.togglePlay())
    expect(HTMLVideoElement.prototype.play).toHaveBeenCalled()
  })

  it('acompanha os eventos play/pause do elemento', () => {
    render(<Harness url="blob:v" />)
    expect(controller.isPlaying).toBe(false)
    act(() => {
      video().dispatchEvent(new Event('play'))
    })
    expect(controller.isPlaying).toBe(true)
    act(() => {
      video().dispatchEvent(new Event('pause'))
    })
    expect(controller.isPlaying).toBe(false)
  })

  it('seek move o elemento e o relógio junto — sem esperar o quadro chegar', () => {
    render(<Harness url="blob:v" />)
    setDuration(10)
    act(() => controller.seek(3.5))
    expect(video().currentTime).toBe(3.5)
    expect(controller.time.get()).toBe(3.5)
  })

  it('seek respeita os limites do vídeo', () => {
    render(<Harness url="blob:v" />)
    setDuration(10)
    act(() => controller.seek(-5))
    expect(controller.time.get()).toBe(0)
    act(() => controller.seek(50))
    expect(controller.time.get()).toBe(10)
  })

  it('toggleMute alterna o elemento e o estado exposto', () => {
    render(<Harness url="blob:v" />)
    act(() => controller.toggleMute())
    expect(video().muted).toBe(true)
    expect(controller.isMuted).toBe(true)
    act(() => controller.toggleMute())
    expect(controller.isMuted).toBe(false)
  })

  it('expõe a duração do elemento', () => {
    render(<Harness url="blob:v" />)
    setDuration(42)
    expect(controller.duration).toBe(42)
  })

  it('ignora duração não finita — o contêiner sem duração declarada (D07)', () => {
    render(<Harness url="blob:v" />)
    setDuration(Infinity)
    expect(controller.duration).toBe(0)
  })
})

describe('useVideoController — passo de quadro', () => {
  it('avança para o centro do quadro seguinte', () => {
    render(<Harness url="blob:v" />)
    setDuration(10)
    act(() => controller.setFps(25))
    act(() => controller.stepForward())
    // (0 + 1 + 0.5) / 25
    expect(controller.time.get()).toBeCloseTo(0.06, 5)
  })

  it('recua para o centro do quadro anterior', () => {
    render(<Harness url="blob:v" />)
    setDuration(10)
    act(() => controller.setFps(25))
    presentFrame(0.4) // quadro 10
    act(() => controller.stepBackward())
    expect(controller.time.get()).toBeCloseTo(0.38, 5)
  })

  it('pausa antes de dar o passo', () => {
    render(<Harness url="blob:v" />)
    setDuration(10)
    act(() => controller.stepForward())
    expect(HTMLVideoElement.prototype.pause).toHaveBeenCalled()
  })
})

describe('useVideoController — reverso', () => {
  it('recua um quadro por vez e para no começo', () => {
    vi.useFakeTimers()
    try {
      render(<Harness url="blob:v" />)
      setDuration(10)
      act(() => controller.setFps(25))
      presentFrame(0.08)

      act(() => controller.toggleReverse())
      expect(controller.isReversing).toBe(true)

      act(() => {
        vi.advanceTimersByTime(40)
      })
      expect(controller.time.get()).toBeCloseTo(0.04, 5)

      act(() => {
        vi.advanceTimersByTime(120)
      })
      expect(controller.time.get()).toBe(0)
      expect(controller.isReversing).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a segunda chamada interrompe', () => {
    vi.useFakeTimers()
    try {
      render(<Harness url="blob:v" />)
      setDuration(10)
      presentFrame(5)
      act(() => controller.toggleReverse())
      act(() => controller.toggleReverse())
      expect(controller.isReversing).toBe(false)
      const stopped = controller.time.get()
      act(() => {
        vi.advanceTimersByTime(500)
      })
      expect(controller.time.get()).toBe(stopped)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('useVideoController — fps', () => {
  it('começa em 30 e aceita escolha manual', () => {
    render(<Harness url="blob:v" />)
    expect(controller.fps).toBe(30)
    act(() => controller.setFps(60))
    expect(controller.fps).toBe(60)
  })

  it('adota o fps detectado quando ele chega', () => {
    render(<Harness url="blob:v" />)
    // useFpsDetection começa a amostrar no loadedmetadata
    act(() => {
      video().dispatchEvent(new Event('loadedmetadata'))
    })
    const detection = frameCallbacks[frameCallbacks.length - 1]!
    act(() => {
      for (let i = 0; i <= 11; i++) {
        detection(performance.now(), { mediaTime: i / 25 } as VideoFrameCallbackMetadata)
      }
    })
    expect(controller.detectedFps).toBe(25)
    expect(controller.fps).toBe(25)
  })
})

describe('useVideoController — sem vídeo (imagem estática)', () => {
  it('não há transporte e a duração é a declarada (T129a)', () => {
    render(<Harness url={null} fallbackDuration={7} />)
    expect(controller.hasVideo).toBe(false)
    expect(controller.duration).toBe(7)
  })

  it('seek move só o relógio, limitado à duração declarada', () => {
    render(<Harness url={null} fallbackDuration={7} />)
    act(() => controller.seek(3))
    expect(controller.time.get()).toBe(3)
    act(() => controller.seek(99))
    expect(controller.time.get()).toBe(7)
  })

  it('play e pause não quebram sem elemento', () => {
    render(<Harness url={null} fallbackDuration={7} />)
    expect(() => {
      act(() => {
        controller.play()
        controller.pause()
        controller.togglePlay()
        controller.stepForward()
      })
    }).not.toThrow()
  })
})
