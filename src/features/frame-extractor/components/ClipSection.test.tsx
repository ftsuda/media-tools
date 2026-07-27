import { render, screen, fireEvent, act } from '@testing-library/react'
import { createRef } from 'react'
import { ClipSection } from './ClipSection'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { useMediaStore } from '../../../shared/stores/mediaStore'

const navigateMock = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', () => ({
  useNavigate: () => navigateMock,
}))

const sendSegmentsMock = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../../../shared/utils/sendMediaToTool', () => ({
  sendSegmentsToTextArt: sendSegmentsMock,
}))

// Trechos de vídeo no Frame Extractor — seção com editor de segmentos e gravação

const startRecordingMock = vi.hoisted(() => vi.fn())
const stopRecordingMock = vi.hoisted(() => vi.fn())
vi.mock('../hooks/useClipRecorder', () => ({
  useClipRecorder: () => ({
    startRecording: startRecordingMock,
    stopRecording: stopRecordingMock,
  }),
}))

const exportGifMock = vi.hoisted(() => vi.fn())
vi.mock('../hooks/useGifExport', () => ({
  useGifExport: () => ({
    exportGif: exportGifMock,
    isExportingGif: false,
    gifProgress: 0,
  }),
}))

function renderSection() {
  const videoRef = createRef<HTMLVideoElement>()
  return render(<ClipSection videoRef={videoRef} mediaUrl="blob:mock" baseName="video" />)
}

function renderSectionWithVideo(currentTime: number, duration = 60) {
  const video = document.createElement('video')
  Object.defineProperty(video, 'duration', { value: duration, configurable: true })
  video.currentTime = currentTime
  const videoRef = { current: video }
  const utils = render(<ClipSection videoRef={videoRef} mediaUrl="blob:mock" baseName="video" />)
  return { ...utils, video }
}

beforeEach(() => {
  useFrameExtractorStore.setState({ segments: [], recordingState: 'idle' })
  useMediaStore.setState({ file: null, url: '', mediaType: null, dimensions: null, duration: null, sourceTool: null })
  startRecordingMock.mockClear()
  stopRecordingMock.mockClear()
  exportGifMock.mockClear()
  navigateMock.mockClear()
  sendSegmentsMock.mockClear()
})

describe('ClipSection', () => {
  it('renderiza editor de segmentos e barra com segmentos', () => {
    renderSection()
    expect(screen.getByText(/trechos do vídeo/i)).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /tempo de início do segmento/i })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: /posição do vídeo/i })).toBeInTheDocument()
  })

  it('botão salvar trecho fica desabilitado sem segmentos', () => {
    renderSection()
    expect(screen.getByRole('button', { name: /salvar trecho/i })).toBeDisabled()
  })

  it('adicionar segmento pelo editor grava no frameExtractorStore', () => {
    renderSection()
    const startInput = screen.getByRole('textbox', { name: /tempo de início do segmento/i })
    const endInput = screen.getByRole('textbox', { name: /tempo de fim do segmento/i })
    fireEvent.change(startInput, { target: { value: '1' } })
    fireEvent.blur(startInput)
    fireEvent.change(endInput, { target: { value: '5' } })
    fireEvent.blur(endInput)
    fireEvent.click(screen.getByRole('button', { name: /adicionar segmento/i }))

    expect(useFrameExtractorStore.getState().segments).toEqual([{ start: 1, end: 5 }])
  })

  it('segmento inválido exibe erro e não grava', () => {
    renderSection()
    fireEvent.click(screen.getByRole('button', { name: /adicionar segmento/i }))

    expect(screen.getByText(/fim deve ser maior/i)).toBeInTheDocument()
    expect(useFrameExtractorStore.getState().segments).toHaveLength(0)
  })

  it('salvar trecho chama startRecording com bitrate, áudio e saída original', () => {
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    fireEvent.click(screen.getByRole('button', { name: /salvar trecho/i }))

    expect(startRecordingMock).toHaveBeenCalledWith(5, false, null, 'auto')
  })

  it('selecionar resolução de saída passa a altura e ajusta o bitrate recomendado', () => {
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    fireEvent.change(screen.getByRole('combobox', { name: /resolução de saída do trecho/i }), {
      target: { value: '720' },
    })

    // 720p → bitrate recomendado de 8 Mbps refletido no slider e na gravação
    expect(screen.getByText(/bitrate: 8 mbps/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /salvar trecho/i }))
    expect(startRecordingMock).toHaveBeenCalledWith(8, false, 720, 'auto')
  })

  it('1080p recomenda 12 Mbps e voltar para Original restaura o padrão', () => {
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()
    const select = screen.getByRole('combobox', { name: /resolução de saída do trecho/i })

    fireEvent.change(select, { target: { value: '1080' } })
    expect(screen.getByText(/bitrate: 12 mbps/i)).toBeInTheDocument()

    // Original: sem vídeo montado (altura desconhecida) → padrão de 5 Mbps
    fireEvent.change(select, { target: { value: 'original' } })
    expect(screen.getByText(/bitrate: 5 mbps/i)).toBeInTheDocument()
  })

  it('ajuste manual do bitrate continua possível após a recomendação', () => {
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    fireEvent.change(screen.getByRole('combobox', { name: /resolução de saída do trecho/i }), {
      target: { value: '720' },
    })
    fireEvent.change(screen.getByRole('slider', { name: /bitrate de gravação do trecho/i }), {
      target: { value: '15' },
    })

    fireEvent.click(screen.getByRole('button', { name: /salvar trecho/i }))
    expect(startRecordingMock).toHaveBeenCalledWith(15, false, 720, 'auto')
  })

  it('durante gravação exibe botão de parar', () => {
    useFrameExtractorStore.setState({
      segments: [{ start: 1, end: 5 }],
      recordingState: 'recording',
    })
    renderSection()

    const stopBtn = screen.getByRole('button', { name: /parar gravação do trecho/i })
    expect(stopBtn).toBeInTheDocument()
    fireEvent.click(stopBtn)
    expect(stopRecordingMock).toHaveBeenCalled()
  })

  it('exportar GIF fica desabilitado sem segmentos e chama exportGif com segmento', () => {
    renderSection()
    expect(screen.getByRole('button', { name: /exportar trecho como gif/i })).toBeDisabled()

    act(() => {
      useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    })
    fireEvent.click(screen.getByRole('button', { name: /exportar trecho como gif/i }))
    expect(exportGifMock).toHaveBeenCalled()
  })

  // Envio de metadados de trechos para o TextArt
  it('botão Usar no TextArt fica desabilitado sem segmentos', () => {
    renderSection()
    expect(screen.getByRole('button', { name: /enviar trechos para o textart/i })).toBeDisabled()
  })

  it('Usar no TextArt envia o vídeo com os segmentos e navega', async () => {
    const file = new File(['v'], 'video.mp4', { type: 'video/mp4' })
    useMediaStore.setState({ file, sourceTool: 'frames' })
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /enviar trechos para o textart/i }))
    })

    expect(sendSegmentsMock).toHaveBeenCalledWith(file, [{ start: 1, end: 5 }])
    expect(navigateMock).toHaveBeenCalledWith('/textart')
  })

  it('Usar no TextArt não navega sem arquivo carregado', async () => {
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /enviar trechos para o textart/i }))
    })

    expect(sendSegmentsMock).not.toHaveBeenCalled()
    expect(navigateMock).not.toHaveBeenCalled()
  })

  // Regressão: abrir a seção com o vídeo já em andamento deve sincronizar o tempo
  it('sincroniza a posição do vídeo imediatamente ao abrir a seção', () => {
    renderSectionWithVideo(5)

    const seekBar = screen.getByRole('slider', { name: /posição do vídeo/i }) as HTMLInputElement
    expect(seekBar.value).toBe('5')
  })

  it('marcar início logo após abrir usa o tempo atual do vídeo, não zero', () => {
    renderSectionWithVideo(7.5)

    fireEvent.click(screen.getByRole('button', { name: /marcar início na posição atual/i }))

    const startInput = screen.getByRole('textbox', { name: /tempo de início do segmento/i }) as HTMLInputElement
    expect(startInput.value).toBe('00:07.500')
  })

  it('atualiza o tempo após seek com o vídeo pausado', () => {
    const { video } = renderSectionWithVideo(2)

    act(() => {
      video.currentTime = 9
      video.dispatchEvent(new Event('seeked'))
    })

    const seekBar = screen.getByRole('slider', { name: /posição do vídeo/i }) as HTMLInputElement
    expect(seekBar.value).toBe('9')
  })

  it('remover segmento atualiza o store', () => {
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    fireEvent.click(screen.getByRole('button', { name: /remover segmento 1/i }))
    expect(useFrameExtractorStore.getState().segments).toHaveLength(0)
  })
})
