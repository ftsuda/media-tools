import { renderHook, act } from '@testing-library/react'
import { useClipRecorder } from './useClipRecorder'
import { useFrameExtractorStore } from '../store/frameExtractorStore'

// Trechos de vídeo — useClipRecorder: grava o stream do <video> pelos segmentos

vi.mock('../../../shared/utils/download', () => ({ downloadBlob: vi.fn() }))

const convertToMp4Mock = vi.hoisted(() =>
  vi.fn(async () => new Blob(['mp4'], { type: 'video/mp4' })),
)
vi.mock('../../../shared/utils/convertToMp4', () => ({ convertToMp4: convertToMp4Mock }))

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
    pause: vi.fn(),
    resume: vi.fn(),
    mimeType: 'video/webm',
    ondataavailable: null as ((e: BlobEvent) => void) | null,
    onstart: null as (() => void) | null,
    onstop: null as (() => void) | null,
    onerror: null as (() => void) | null,
    state: 'recording' as string,
  }
  // Como no MediaRecorder real, start/pause/resume mudam o state sincronamente
  instance.start.mockImplementation(() => { instance.state = 'recording' })
  instance.pause.mockImplementation(() => { instance.state = 'paused' })
  instance.resume.mockImplementation(() => { instance.state = 'recording' })
  const MockMR = vi.fn().mockReturnValue(instance) as unknown as typeof MediaRecorder
  MockMR.isTypeSupported = vi.fn().mockReturnValue(true)
  return { MockMR, instance }
}

beforeEach(() => {
  useFrameExtractorStore.setState({ segments: [], recordingState: 'idle' })
  convertToMp4Mock.mockClear()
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

  it('só inicia o MediaRecorder após o seek inicial concluir e a reprodução começar', async () => {
    const { ref, video } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    instance.state = 'inactive'
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 2, end: 5 })

    const { result } = renderHook(() => useClipRecorder(ref))
    const pause = vi.spyOn(video, 'pause')
    await act(async () => {
      result.current.startRecording(5)
    })

    // Pausa antes do seek e nada é gravado durante o seek inicial
    expect(pause).toHaveBeenCalled()
    expect(instance.start).not.toHaveBeenCalled()
    expect(video.currentTime).toBe(2)
    expect(useFrameExtractorStore.getState().recordingState).toBe('recording')

    // 'playing' disparado DURANTE o seek (vídeo já estava tocando ao clicar
    // em gravar) não pode iniciar — gravaria preto/quadros da posição antiga
    await act(async () => {
      video.dispatchEvent(new Event('playing'))
    })
    expect(instance.start).not.toHaveBeenCalled()

    // Seek inicial concluído → inicia AQUECENDO o encoder, vídeo ainda
    // pausado no início do segmento (o canvas mostra o quadro certo)
    await act(async () => {
      video.dispatchEvent(new Event('seeked'))
    })
    expect(instance.start).toHaveBeenCalled()
    expect(instance.pause).not.toHaveBeenCalled()

    // Encoder confirmou ('onstart') → pausa a gravação e dá play
    await act(async () => {
      instance.onstart?.()
    })
    expect(instance.pause).toHaveBeenCalled()

    // Reprodução começou → retoma a gravação
    await act(async () => {
      video.dispatchEvent(new Event('playing'))
    })
    expect(instance.resume).toHaveBeenCalled()

    globalThis.MediaRecorder = originalMR
  })

  it('pausa a gravação no salto entre segmentos e retoma após o seek', async () => {
    const { ref, video } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    instance.state = 'inactive'
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 0, end: 3 })
    useFrameExtractorStore.getState().addSegment({ start: 5, end: 7 })

    const { result } = renderHook(() => useClipRecorder(ref))
    await act(async () => {
      result.current.startRecording(5)
    })
    // seg[0] começa em 0 e o vídeo já está em 0 → aquecimento inicia direto
    expect(instance.start).toHaveBeenCalled()
    await act(async () => {
      instance.onstart?.()
    })
    await act(async () => {
      video.dispatchEvent(new Event('playing'))
    })
    expect(instance.resume).toHaveBeenCalledTimes(1)

    // Passa do fim do 1º segmento → pausa a gravação e busca o 2º
    await act(async () => {
      video.currentTime = 3.1
      video.dispatchEvent(new Event('timeupdate'))
    })
    // 1ª pausa = aquecimento; 2ª = salto entre segmentos
    expect(instance.pause).toHaveBeenCalledTimes(2)
    expect(video.currentTime).toBe(5)

    // Seek concluído → retoma a gravação
    await act(async () => {
      video.dispatchEvent(new Event('seeked'))
    })
    expect(instance.resume).toHaveBeenCalledTimes(2)

    globalThis.MediaRecorder = originalMR
  })

  it('ignora timeupdate com a posição antiga antes de o gravador iniciar', async () => {
    const { ref, video } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    instance.state = 'inactive'
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 0, end: 1 })

    const { result } = renderHook(() => useClipRecorder(ref))
    // Vídeo estava tocando além do fim do segmento quando o usuário gravou
    video.currentTime = 1.3
    await act(async () => {
      result.current.startRecording(5)
    })

    // Um timeupdate atrasado ainda reportando a posição antiga (1.3 >= 1)
    // não pode encerrar a gravação que nem começou
    video.currentTime = 1.3
    await act(async () => {
      video.dispatchEvent(new Event('timeupdate'))
    })

    expect(instance.stop).not.toHaveBeenCalled()
    expect(useFrameExtractorStore.getState().recordingState).toBe('recording')

    globalThis.MediaRecorder = originalMR
  })

  it('inicia direto quando o vídeo já está na posição do início do segmento', async () => {
    const { ref, video } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    instance.state = 'inactive'
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 2, end: 5 })

    const { result } = renderHook(() => useClipRecorder(ref))
    // Vídeo já parado exatamente no início do segmento (fluxo do atalho M):
    // não há seek, 'seeked' nunca viria — o aquecimento começa imediatamente
    video.currentTime = 2
    await act(async () => {
      result.current.startRecording(5)
    })
    expect(instance.start).toHaveBeenCalled()

    // Encoder pronto → pausa + play; reprodução → retoma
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

  it('com formato mp4, converte a gravação e baixa como .mp4', async () => {
    const { downloadBlob } = await import('../../../shared/utils/download')
    const { ref, video } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    instance.state = 'inactive'
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 0, end: 1 })

    const { result } = renderHook(() => useClipRecorder(ref, 'video'))
    await act(async () => {
      result.current.startRecording(5, true, null, 'mp4')
    })
    await act(async () => {
      instance.onstart?.()
      video.dispatchEvent(new Event('playing'))
    })

    // Encerra com dados reais (> 2 KB) e aguarda a conversão assíncrona
    await act(async () => {
      instance.ondataavailable?.({ data: new Blob([new Uint8Array(3000)]) } as BlobEvent)
      await instance.onstop?.()
    })

    expect(convertToMp4Mock).toHaveBeenCalled()
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'video-trecho.mp4')
    expect(useFrameExtractorStore.getState().recordingState).toBe('idle')

    globalThis.MediaRecorder = originalMR
  })

  it('não baixa arquivo quando o encoder não produziu dados (guarda de vazio)', async () => {
    const { downloadBlob } = await import('../../../shared/utils/download')
    vi.mocked(downloadBlob).mockClear()
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const { ref, video } = makeVideoRef()
    const { MockMR, instance } = mockMediaRecorder()
    instance.state = 'inactive'
    const originalMR = globalThis.MediaRecorder
    globalThis.MediaRecorder = MockMR

    useFrameExtractorStore.getState().addSegment({ start: 0, end: 1 })

    const { result } = renderHook(() => useClipRecorder(ref))
    await act(async () => {
      result.current.startRecording(5)
    })
    await act(async () => {
      instance.onstart?.()
      video.dispatchEvent(new Event('playing'))
    })

    // Para sem nenhum chunk — blob ~vazio não pode virar download
    await act(async () => {
      await instance.onstop?.()
    })

    expect(downloadBlob).not.toHaveBeenCalled()
    expect(alertSpy).toHaveBeenCalled()
    expect(useFrameExtractorStore.getState().recordingState).toBe('idle')

    alertSpy.mockRestore()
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
