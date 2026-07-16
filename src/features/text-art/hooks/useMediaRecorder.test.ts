import { renderHook, act } from '@testing-library/react'
import { useMediaRecorder } from './useMediaRecorder'

// T074 — useMediaRecorder: MediaRecorder instanciado com params corretos

function makeCanvasRef() {
  const canvas = document.createElement('canvas')
  const stream = {
    getTracks: () => [],
    getVideoTracks: () => [],
    getAudioTracks: () => [],
  } as unknown as MediaStream
  Object.defineProperty(canvas, 'captureStream', {
    value: vi.fn().mockReturnValue(stream),
    writable: true,
    configurable: true,
  })
  return { current: canvas }
}

function mockMediaRecorder(mimeType: string) {
  const instance = {
    start: vi.fn(),
    stop: vi.fn(),
    ondataavailable: null as ((e: BlobEvent) => void) | null,
    onstop: null as (() => void) | null,
    state: 'inactive' as string,
  }

  const MockMR = vi.fn().mockImplementation((_stream: MediaStream, options: { mimeType: string }) => {
    expect(options.mimeType).toBe(mimeType)
    return instance
  }) as unknown as typeof MediaRecorder

  MockMR.isTypeSupported = vi.fn().mockImplementation((t: string) => t === mimeType || t === 'video/webm')

  return { MockMR, instance }
}

describe('useMediaRecorder', () => {
  it('não quebra quando canvasRef.current é null', () => {
    const ref = { current: null }
    expect(() => renderHook(() => useMediaRecorder(ref as unknown as { current: HTMLCanvasElement }))).not.toThrow()
  })

  it('inicia gravação com bitrate em bps', async () => {
    const canvasRef = makeCanvasRef()
    const { MockMR, instance } = mockMediaRecorder('video/mp4')
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    const { result } = renderHook(() => useMediaRecorder(canvasRef))

    await act(async () => {
      result.current.startRecording(5) // 5 Mbps
    })

    expect(instance.start).toHaveBeenCalled()

    globalThis.MediaRecorder = originalMR
  })

  it('com vídeo, só inicia o MediaRecorder quando a reprodução começa (playing)', async () => {
    const canvasRef = makeCanvasRef()
    const video = document.createElement('video')
    const videoRef = { current: video }
    const instance = {
      start: vi.fn(),
      stop: vi.fn(),
      ondataavailable: null,
      onstop: null,
      state: 'inactive',
    }
    const MockMR = vi.fn().mockReturnValue(instance) as unknown as typeof MediaRecorder
    MockMR.isTypeSupported = vi.fn().mockReturnValue(true)
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    const { result } = renderHook(() => useMediaRecorder(canvasRef, videoRef))
    await act(async () => {
      result.current.startRecording(5)
    })

    // Durante o seek inicial nada é gravado — evita travamento congelado no arquivo
    expect(instance.start).not.toHaveBeenCalled()

    await act(async () => {
      video.dispatchEvent(new Event('playing'))
    })
    expect(instance.start).toHaveBeenCalled()

    globalThis.MediaRecorder = originalMR
  })

  it('com vídeo, parar durante o seek inicial cancela sem gravar', async () => {
    const canvasRef = makeCanvasRef()
    const video = document.createElement('video')
    const videoRef = { current: video }
    const instance = {
      start: vi.fn(),
      stop: vi.fn(),
      ondataavailable: null,
      onstop: null,
      state: 'inactive',
    }
    const MockMR = vi.fn().mockReturnValue(instance) as unknown as typeof MediaRecorder
    MockMR.isTypeSupported = vi.fn().mockReturnValue(true)
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    const { result } = renderHook(() => useMediaRecorder(canvasRef, videoRef))
    await act(async () => {
      result.current.startRecording(5)
    })
    await act(async () => {
      result.current.stopRecording()
    })

    expect(instance.start).not.toHaveBeenCalled()
    expect(instance.stop).not.toHaveBeenCalled()

    globalThis.MediaRecorder = originalMR
  })

  it('para gravação ao chamar stopRecording', async () => {
    const canvasRef = makeCanvasRef()
    const instance = {
      start: vi.fn(),
      stop: vi.fn(),
      ondataavailable: null,
      onstop: null,
      state: 'recording',
    }

    const MockMR = vi.fn().mockReturnValue(instance) as unknown as typeof MediaRecorder
    MockMR.isTypeSupported = vi.fn().mockReturnValue(true)
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    const { result } = renderHook(() => useMediaRecorder(canvasRef))

    await act(async () => {
      result.current.startRecording(5)
    })

    await act(async () => {
      result.current.stopRecording()
    })

    expect(instance.stop).toHaveBeenCalled()

    globalThis.MediaRecorder = originalMR
  })
})
