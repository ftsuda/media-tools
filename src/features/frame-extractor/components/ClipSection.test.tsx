import { render, screen, fireEvent, act } from '@testing-library/react'
import { ClipSection } from './ClipSection'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { makeController, withPlayer } from '../../../shared/player/testHarness'

const navigateMock = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', () => ({
  useNavigate: () => navigateMock,
}))

const sendSegmentsMock = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../../../shared/utils/sendMediaToTool', () => ({
  sendSegmentsToTextArt: sendSegmentsMock,
}))

// Exportação de trechos no Frame Extractor (T127). O hook de exportação é
// substituído por um duplo: o núcleo tem testes próprios e o jsdom não tem
// WebCodecs.
//
// T141 — a marcação de trechos e a barra de busca saíram desta seção para o
// VideoWorkbench, e são cobertas lá.

const exportState = vi.hoisted(() => ({
  start: vi.fn(async () => null),
  cancel: vi.fn(),
  clearError: vi.fn(),
  isExporting: false,
  progress: 0,
  error: null as string | null,
}))
const supportState = vi.hoisted(() => ({
  supported: true,
  checking: false,
  reason: null as string | null,
  info: null,
}))
vi.mock('../../../shared/export', () => ({
  useClipExport: () => exportState,
  useExportSupport: () => supportState,
}))

const exportGifMock = vi.hoisted(() => vi.fn())
vi.mock('../hooks/useGifExport', () => ({
  useGifExport: () => ({
    exportGif: exportGifMock,
    isExportingGif: false,
    gifProgress: 0,
  }),
}))

function renderSection(videoHeight?: number) {
  const controller = makeController()
  if (videoHeight !== undefined) {
    const video = document.createElement('video')
    Object.defineProperty(video, 'videoHeight', { value: videoHeight, configurable: true })
    controller.videoRef.current = video
  }
  return render(withPlayer(controller, <ClipSection baseName="video" />))
}

/** O botão de exportar exige um arquivo carregado. */
function loadFile() {
  const file = new File(['v'], 'video.mp4', { type: 'video/mp4' })
  useMediaStore.setState({ file, sourceTool: 'frames' })
  return file
}

beforeEach(() => {
  useFrameExtractorStore.setState({ segments: [] })
  useMediaStore.setState({ file: null, url: '', mediaType: null, dimensions: null, duration: null, sourceTool: null })
  exportState.start.mockClear()
  exportState.cancel.mockClear()
  exportState.clearError.mockClear()
  exportState.isExporting = false
  exportState.progress = 0
  exportState.error = null
  exportGifMock.mockClear()
  navigateMock.mockClear()
  sendSegmentsMock.mockClear()
  supportState.supported = true
  supportState.checking = false
  supportState.reason = null
})

describe('ClipSection', () => {
  it('botão exportar trecho fica desabilitado sem segmentos', () => {
    loadFile()
    renderSection()
    expect(screen.getByRole('button', { name: /exportar trecho$/i })).toBeDisabled()
  })

  it('botão exportar trecho fica desabilitado sem arquivo carregado', () => {
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()
    expect(screen.getByRole('button', { name: /exportar trecho$/i })).toBeDisabled()
  })

  it('não traz mais barra de busca nem editor — isso é do workbench (T141)', () => {
    renderSection()
    expect(screen.queryByRole('slider', { name: /posição do vídeo/i })).toBeNull()
    expect(screen.queryByRole('textbox', { name: /tempo de início do segmento/i })).toBeNull()
  })

  it('exportar chama o núcleo com arquivo, trechos, bitrate, áudio e formato', async () => {
    const file = loadFile()
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar trecho$/i }))
    })

    expect(exportState.start).toHaveBeenCalledWith({
      file,
      segments: [{ start: 1, end: 5 }],
      format: 'mp4',
      outputHeight: null,
      videoBitrate: 5_000_000,
      audio: true,
    })
  })

  it('"Sem áudio" chega ao núcleo como audio: false', async () => {
    loadFile()
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    fireEvent.click(screen.getByRole('checkbox', { name: /salvar trecho sem áudio/i }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar trecho$/i }))
    })

    expect(exportState.start).toHaveBeenCalledWith(expect.objectContaining({ audio: false }))
  })

  // T131 — MP4/WebM escritos direto pelo Output; sem "MKV (rápido)"
  it('formato de saída oferece MP4 e WebM e chega ao núcleo', async () => {
    loadFile()
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    const select = screen.getByRole('combobox', { name: /formato de saída do trecho/i })
    expect(screen.getByRole('option', { name: /mp4/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /webm/i })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /mkv/i })).toBeNull()

    fireEvent.change(select, { target: { value: 'webm' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar trecho$/i }))
    })

    expect(exportState.start).toHaveBeenCalledWith(expect.objectContaining({ format: 'webm' }))
  })

  it('selecionar resolução de saída passa a altura e ajusta o bitrate recomendado', async () => {
    loadFile()
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    fireEvent.change(screen.getByRole('combobox', { name: /resolução de saída do trecho/i }), {
      target: { value: '720' },
    })

    // 720p → bitrate recomendado de 8 Mbps refletido no slider e na exportação
    expect(screen.getByText(/bitrate: 8 mbps/i)).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar trecho$/i }))
    })
    expect(exportState.start).toHaveBeenCalledWith(
      expect.objectContaining({ outputHeight: 720, videoBitrate: 8_000_000 }),
    )
  })

  it('1080p recomenda 12 Mbps e voltar para Original usa a altura do vídeo', () => {
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection(1080)
    const select = screen.getByRole('combobox', { name: /resolução de saída do trecho/i })

    fireEvent.change(select, { target: { value: '1080' } })
    expect(screen.getByText(/bitrate: 12 mbps/i)).toBeInTheDocument()

    // "Original" volta a consultar o elemento — a altura vem do contexto
    fireEvent.change(select, { target: { value: 'original' } })
    expect(screen.getByText(/bitrate: 12 mbps/i)).toBeInTheDocument()
  })

  it('ajuste manual do bitrate continua possível após a recomendação', async () => {
    loadFile()
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    fireEvent.change(screen.getByRole('combobox', { name: /resolução de saída do trecho/i }), {
      target: { value: '720' },
    })
    fireEvent.change(screen.getByRole('slider', { name: /bitrate de gravação do trecho/i }), {
      target: { value: '15' },
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar trecho$/i }))
    })
    expect(exportState.start).toHaveBeenCalledWith(
      expect.objectContaining({ videoBitrate: 15_000_000 }),
    )
  })

  // T127 — progresso real no lugar do par "Salvar trecho"/"Parar"
  it('durante a exportação mostra progresso e botão de cancelar', () => {
    exportState.isExporting = true
    exportState.progress = 0.42
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()

    expect(screen.getByRole('progressbar', { name: /progresso da exportação/i })).toHaveAttribute(
      'aria-valuenow',
      '42',
    )
    expect(screen.queryByRole('button', { name: /exportar trecho$/i })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /cancelar exportação do trecho/i }))
    expect(exportState.cancel).toHaveBeenCalled()
  })

  it('falha da exportação aparece na página, sem alert', () => {
    exportState.error = 'Este navegador não consegue codificar o trecho: sem H.264'
    renderSection()

    expect(screen.getByRole('alert')).toHaveTextContent(/não consegue codificar/i)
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
    const file = loadFile()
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
})

// T146 — a recusa deixa de acontecer no meio da exportação
describe('ClipSection — fonte recusada pela guarda de suporte', () => {
  function renderRefused(reason: string) {
    supportState.supported = false
    supportState.reason = reason
    loadFile()
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()
  }

  it('desabilita o botão mesmo com trechos e arquivo prontos', () => {
    renderRefused('Codec de vídeo não suportado: av1')
    expect(screen.getByRole('button', { name: /exportar trecho$/i })).toBeDisabled()
  })

  it('mostra o motivo exato da recusa', () => {
    renderRefused('Codec de vídeo não suportado: av1')
    expect(screen.getByRole('status')).toHaveTextContent(/codec de vídeo não suportado: av1/i)
  })

  it('o motivo também vai para o title do botão', () => {
    renderRefused('Não foi possível ler o arquivo de origem')
    const button = screen.getByRole('button', { name: /exportar trecho$/i })
    expect(button.getAttribute('title')).toContain('Não foi possível ler')
  })

  it('o GIF continua disponível — ele não passa por WebCodecs', () => {
    renderRefused('Este navegador não tem WebCodecs')
    expect(screen.getByRole('button', { name: /exportar trecho como gif/i })).toBeEnabled()
  })

  it('enquanto verifica, o botão continua liberado', () => {
    supportState.checking = true
    loadFile()
    useFrameExtractorStore.setState({ segments: [{ start: 1, end: 5 }] })
    renderSection()
    expect(screen.getByRole('button', { name: /exportar trecho$/i })).toBeEnabled()
  })
})
