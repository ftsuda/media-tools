import { renderHook, act } from '@testing-library/react'
import { useClipRecorder } from './useClipRecorder'
import { useFrameExtractorStore } from '../store/frameExtractorStore'

// Trechos de vídeo — useClipRecorder: grava o stream do <video> pelos segmentos

vi.mock('../../../shared/utils/download', () => ({ downloadBlob: vi.fn() }))

function makeStream() {
  return {
    getTracks: () => [],
    getAudioTracks: () => [],
    getVideoTracks: () => [],
    removeTrack: vi.fn(),
    addTrack: vi.fn(),
  } as unknown as MediaStream
}

function makeVideoRef(videoWidth = 0, videoHeight = 0) {
  const video = document.createElement('video')
  const stream = makeStream()
  Object.defineProperty(video, 'captureStream', {
    value: vi.fn().mockReturnValue(stream),
    writable: true,
    configurable: true,
  })
  Object.defineProperty(video, 'videoWidth', { value: videoWidth, configurable: true })
  Object.defineProperty(video, 'videoHeight', { value: videoHeight, configurable: true })
  return { ref: { current: video }, video, stream }
}

function mockMediaRecorder() {
  const instance = {
    start: vi.fn(),
    stop: vi.fn(),
    mimeType: 'video/webm',
    ondataavailable: null as ((e: BlobEvent) => void) | null,
    onstop: null as (() => void) | null,
    onerror: null as (() => void) | null,
    state: 'recording' as string,
  }
  const MockMR = vi.fn().mockReturnValue(instance) as unknown as typeof MediaRecorder
  MockMR.isTypeSupported = vi.fn().mockReturnValue(true)
  return { MockMR, instance }
}

beforeEach(() => {
  useFrameExtractorStore.setState({ segments: [], recordingState: 'idle' })
})

describe('useClipRecorder', () => {
  it('não quebra quando videoRef.current é null', () => {
    const ref = { current: null }
    const { result } = renderHook(() => useClipRecorder(ref))
    expect(() => result.current.startRecording()).not.toThrow()
    expect(useFrameExtractorStore.getState().recordingState).toBe('idle')
  })

  it('não grava sem segmentos marcados', async () => {
    const { ref } = makeVideoRef()
    const { MockMR } = mockMediaRecorder()
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    const { result } = renderHook(() => useClipRecorder(ref))
    await act(async () => {
      result.current.startRecording(5)
    })

    expect(MockMR).not.toHaveBeenCalled()
    expect(useFrameExtractorStore.getState().recordingState).toBe('idle')

    globalThis.MediaRecorder = originalMR
  })

  it('só inicia o MediaRecorder quando a reprodução começa (playing)', async () => {
    const { ref, video } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    instance.state = 'inactive'
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 2, end: 5 })

    const { result } = renderHook(() => useClipRecorder(ref))
    await act(async () => {
      result.current.startRecording(5)
    })

    // Durante o seek inicial, nada é gravado — evita o travamento congelado
    expect(instance.start).not.toHaveBeenCalled()
    expect(video.currentTime).toBe(2)
    expect(useFrameExtractorStore.getState().recordingState).toBe('recording')

    await act(async () => {
      video.dispatchEvent(new Event('playing'))
    })
    expect(instance.start).toHaveBeenCalled()

    globalThis.MediaRecorder = originalMR
  })

  it('parar durante o seek inicial cancela sem gravar e volta a idle', async () => {
    const { ref } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    instance.state = 'inactive'
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 2, end: 5 })

    const { result } = renderHook(() => useClipRecorder(ref))
    await act(async () => {
      result.current.startRecording(5)
    })
    await act(async () => {
      result.current.stopRecording()
    })

    expect(instance.start).not.toHaveBeenCalled()
    expect(instance.stop).not.toHaveBeenCalled()
    expect(useFrameExtractorStore.getState().recordingState).toBe('idle')

    globalThis.MediaRecorder = originalMR
  })

  it('para a gravação ao passar do fim do último segmento', async () => {
    const { ref, video } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 0, end: 3 })

    const { result } = renderHook(() => useClipRecorder(ref))
    await act(async () => {
      result.current.startRecording(5)
    })

    // Simula o vídeo passando do fim do segmento
    await act(async () => {
      video.currentTime = 3.1
      video.dispatchEvent(new Event('timeupdate'))
    })

    expect(instance.stop).toHaveBeenCalled()
    expect(useFrameExtractorStore.getState().recordingState).toBe('stopping')

    globalThis.MediaRecorder = originalMR
  })

  it('com altura de saída maior, grava via canvas redimensionado (360p → 720p)', async () => {
    const { ref, stream: videoStream } = makeVideoRef(640, 360)
    const { MockMR, instance } = mockMediaRecorder()
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    const canvasStream = makeStream()
    const drawImage = vi.fn()
    const fakeCtx = { drawImage } as unknown as CanvasRenderingContext2D
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => fakeCtx),
      captureStream: vi.fn(() => canvasStream),
    } as unknown as HTMLCanvasElement
    const originalCreate = document.createElement.bind(document)
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) =>
      tag === 'canvas' ? fakeCanvas : originalCreate(tag as keyof HTMLElementTagNameMap),
    )

    useFrameExtractorStore.getState().addSegment({ start: 0, end: 2 })

    const { result } = renderHook(() => useClipRecorder(ref))
    await act(async () => {
      result.current.startRecording(5, true, 720)
    })

    // Canvas no tamanho alvo, mantendo a proporção (640x360 → 1280x720)
    expect(fakeCanvas.width).toBe(1280)
    expect(fakeCanvas.height).toBe(720)
    // Grava o stream do canvas, não o do vídeo
    expect(MockMR).toHaveBeenCalledWith(canvasStream, expect.anything())
    expect(drawImage).toHaveBeenCalled()
    // Reamostragem de alta qualidade ativada no upscale
    expect(fakeCtx.imageSmoothingEnabled).toBe(true)
    expect(fakeCtx.imageSmoothingQuality).toBe('high')

    await act(async () => {
      result.current.stopRecording()
    })
    expect(instance.stop).toHaveBeenCalled()
    expect(videoStream).toBeDefined()

    spy.mockRestore()
    globalThis.MediaRecorder = originalMR
  })

  it('com saída Original (null), grava direto o stream do vídeo', async () => {
    const { ref, stream } = makeVideoRef(640, 360)
    const { MockMR } = mockMediaRecorder()
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 0, end: 2 })

    const { result } = renderHook(() => useClipRecorder(ref))
    await act(async () => {
      result.current.startRecording(5, true, null)
    })

    expect(MockMR).toHaveBeenCalledWith(stream, expect.anything())

    await act(async () => {
      result.current.stopRecording()
    })
    globalThis.MediaRecorder = originalMR
  })

  it('stopRecording manual para o MediaRecorder', async () => {
    const { ref } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 0, end: 10 })

    const { result } = renderHook(() => useClipRecorder(ref))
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
