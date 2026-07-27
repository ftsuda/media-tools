import { renderHook, act } from '@testing-library/react'
import { useMediaRecorder } from './useMediaRecorder'

vi.mock('../../../shared/utils/convertToMp4', () => ({
  convertToMp4: vi.fn(async () => new Blob(['mp4'], { type: 'video/mp4' })),
}))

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
    const { MockMR, instance } = mockMediaRecorder('video/webm')
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    const { result } = renderHook(() => useMediaRecorder(canvasRef))

    await act(async () => {
      result.current.startRecording(5) // 5 Mbps
    })

    expect(instance.start).toHaveBeenCalled()

    globalThis.MediaRecorder = originalMR
  })

  it('com vídeo, aquece o encoder após o seek e só reproduz quando ele confirma', async () => {
    const canvasRef = makeCanvasRef()
    const video = document.createElement('video')
    // Vídeo fora da posição inicial → há um seek real antes de gravar
    video.currentTime = 1.5
    const videoRef = { current: video }
    const instance = {
      start: vi.fn(),
      stop: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      ondataavailable: null,
      onstart: null as (() => void) | null,
      onstop: null,
      state: 'inactive',
    }
    instance.start.mockImplementation(() => { instance.state = 'recording' })
    instance.pause.mockImplementation(() => { instance.state = 'paused' })
    instance.resume.mockImplementation(() => { instance.state = 'recording' })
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

    // 'playing' durante o seek (vídeo já em reprodução) não inicia o gravador
    await act(async () => {
      video.dispatchEvent(new Event('playing'))
    })
    expect(instance.start).not.toHaveBeenCalled()

    // Seek concluído → aquecimento: start com o vídeo ainda pausado
    await act(async () => {
      video.dispatchEvent(new Event('seeked'))
    })
    expect(instance.start).toHaveBeenCalled()

    // Encoder confirmou → pausa a gravação e dá play; 'playing' retoma
    await act(async () => {
      instance.onstart?.()
    })
    expect(instance.pause).toHaveBeenCalled()
    await act(async () => {
      video.dispatchEvent(new Event('playing'))
    })
    expect(instance.resume).toHaveBeenCalled()

    globalThis.MediaRecorder = originalMR
  })

  it('com vídeo, parar durante o seek inicial cancela sem gravar', async () => {
    const canvasRef = makeCanvasRef()
    const video = document.createElement('video')
    video.currentTime = 1.5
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
