import { render, screen, fireEvent, act } from '@testing-library/react'
import { ExportControls } from './ExportControls'
import { useTextArtStore } from '../store/textArtStore'

// T129/T131 — controles de exportação do TextArt: substituem o RecordingControls.

const exportState = vi.hoisted(() => ({
  start: vi.fn(async (_request: unknown) => null),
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
const useExportSupportMock = vi.hoisted(() => vi.fn())
vi.mock('../../../shared/export', () => ({
  useClipExport: () => exportState,
  useExportSupport: (source: Blob | null) => {
    useExportSupportMock(source)
    return supportState
  },
}))

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { current: canvas }
}

const file = new File(['v'], 'clip.mp4', { type: 'video/mp4' })

function renderControls(
  overrides: Partial<Parameters<typeof ExportControls>[0]> = {},
) {
  const props = {
    canvasRef: makeCanvas(320, 180),
    mediaRef: { current: null },
    mediaType: 'video' as const,
    file,
    ...overrides,
  }
  return render(<ExportControls {...props} />)
}

beforeEach(() => {
  useTextArtStore.setState({
    overlays: [],
    selectedOverlayId: null,
    segments: [],
    stillDuration: 10,
    blurredBgMode: false,
  })
  exportState.start.mockClear()
  exportState.cancel.mockClear()
  exportState.isExporting = false
  exportState.progress = 0
  exportState.error = null
  supportState.supported = true
  supportState.checking = false
  supportState.reason = null
  useExportSupportMock.mockClear()
})

describe('ExportControls', () => {
  it('a resolução de saída é a do canvas de edição, não a do vídeo', async () => {
    useTextArtStore.setState({ segments: [{ start: 1, end: 2 }] })
    renderControls({ canvasRef: makeCanvas(720, 1280) })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar vídeo/i }))
    })

    expect(exportState.start).toHaveBeenCalledWith(
      expect.objectContaining({ outputSize: { width: 720, height: 1280 } }),
    )
  })

  // T153 — escolher a resolução de saída, como no Frame Extractor
  it('escolher 720p reduz a saída mantendo a proporção do canvas', async () => {
    useTextArtStore.setState({ segments: [{ start: 1, end: 2 }] })
    renderControls({ canvasRef: makeCanvas(1920, 1080) })

    fireEvent.change(screen.getByRole('combobox', { name: /resolução de saída da gravação/i }), {
      target: { value: '720' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar vídeo/i }))
    })

    expect(exportState.start).toHaveBeenCalledWith(
      expect.objectContaining({ outputSize: { width: 1280, height: 720 } }),
    )
  })

  it('a resolução escolhida ajusta o bitrate recomendado', () => {
    renderControls({ canvasRef: makeCanvas(1920, 1080) })

    fireEvent.change(screen.getByRole('combobox', { name: /resolução de saída da gravação/i }), {
      target: { value: '480' },
    })
    expect(screen.getByText(/bitrate: 4 mbps/i)).toBeInTheDocument()

    // "Original" volta a valer a altura do canvas de edição
    fireEvent.change(screen.getByRole('combobox', { name: /resolução de saída da gravação/i }), {
      target: { value: 'original' },
    })
    expect(screen.getByText(/bitrate: 12 mbps/i)).toBeInTheDocument()
  })

  // O compositor precisa saber em que espaço os overlays foram posicionados;
  // sem isso, exportar em 720p deixaria os textos no tamanho de 1080p
  it('o compositor escala os overlays para a resolução escolhida', async () => {
    useTextArtStore.setState({
      segments: [{ start: 1, end: 2 }],
      overlays: [
        {
          id: 'o1',
          type: 'text',
          content: 'OI',
          x: 960,
          y: 540,
          rotation: 0,
          opacity: 1,
          fontSize: 48,
          fontFamily: 'Arial',
          color: '#fff',
          bold: false,
          italic: false,
        },
      ],
    })
    renderControls({ canvasRef: makeCanvas(1920, 1080) })

    fireEvent.change(screen.getByRole('combobox', { name: /resolução de saída da gravação/i }), {
      target: { value: '720' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar vídeo/i }))
    })

    const request = exportState.start.mock.calls[0]![0] as {
      composer: (frame: null, ctx: unknown) => void
    }
    const calls: string[] = []
    const record = (name: string) => (...args: unknown[]) => {
      calls.push(`${name}(${args.map((a) => (typeof a === 'number' ? a.toFixed(3) : a)).join(',')})`)
    }
    const ctx = {
      save: record('save'),
      restore: record('restore'),
      clearRect: record('clearRect'),
      scale: record('scale'),
      translate: record('translate'),
      rotate: record('rotate'),
      fillText: record('fillText'),
      strokeText: record('strokeText'),
    }
    request.composer(null, {
      ctx,
      width: 1280,
      height: 720,
      sourceTime: 0,
      outputTime: 0,
      frameIndex: 0,
    })

    // 1280/1920 = 0,667 — e o texto continua desenhado nas coordenadas de edição
    expect(calls).toContain('scale(0.667,0.667)')
    expect(calls).toContain('translate(960.000,540.000)')
  })

  it('manda um compositor — o canvas de pré-visualização não é capturado', async () => {
    renderControls()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar vídeo/i }))
    })

    const request = exportState.start.mock.calls[0]![0] as { composer: unknown }
    expect(typeof request.composer).toBe('function')
  })

  it('"Sem áudio" chega como audio: false', async () => {
    renderControls()

    fireEvent.click(screen.getByRole('checkbox', { name: /sem áudio/i }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar vídeo/i }))
    })

    expect(exportState.start).toHaveBeenCalledWith(expect.objectContaining({ audio: false }))
  })

  it('imagem estática não oferece "Sem áudio"', () => {
    renderControls({ mediaType: 'image', file: null })
    expect(screen.queryByRole('checkbox', { name: /sem áudio/i })).toBeNull()
  })

  // T131 — sem "MKV (rápido) / MP4 (compatível)"
  it('formato oferece MP4 e WebM, e o escolhido chega ao núcleo', async () => {
    renderControls()

    expect(screen.queryByRole('option', { name: /mkv/i })).toBeNull()
    fireEvent.change(screen.getByRole('combobox', { name: /formato de saída da gravação/i }), {
      target: { value: 'webm' },
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar vídeo/i }))
    })

    expect(exportState.start).toHaveBeenCalledWith(expect.objectContaining({ format: 'webm' }))
  })

  it('durante a exportação mostra progresso e cancelamento', () => {
    exportState.isExporting = true
    exportState.progress = 0.6
    renderControls()

    expect(screen.getByRole('progressbar', { name: /progresso da exportação/i })).toHaveAttribute(
      'aria-valuenow',
      '60',
    )
    fireEvent.click(screen.getByRole('button', { name: /cancelar exportação/i }))
    expect(exportState.cancel).toHaveBeenCalled()
  })

  it('falha aparece na página, sem alert', () => {
    exportState.error = 'Não foi possível ler o arquivo de origem: contêiner corrompido'
    renderControls()

    expect(screen.getByRole('alert')).toHaveTextContent(/contêiner corrompido/i)
  })

  it('sem arquivo de vídeo o botão fica desabilitado', () => {
    renderControls({ file: null })
    expect(screen.getByRole('button', { name: /exportar vídeo/i })).toBeDisabled()
  })

  // T146 — a guarda de suporte vale para as duas ferramentas
  it('fonte recusada desabilita o botão e explica por quê', () => {
    supportState.supported = false
    supportState.reason = 'Codec de vídeo não suportado: av1'
    renderControls()

    expect(screen.getByRole('button', { name: /exportar vídeo/i })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent(/codec de vídeo não suportado/i)
  })

  // O arquivo do TextArt pode ser uma IMAGEM. Mandá-la ao verificador de vídeo
  // faria a guarda recusar justamente a exportação que ela deveria liberar —
  // foi o que o T129 pegou em E2E
  it('com imagem, a guarda não recebe o arquivo — só o codificador é verificado', () => {
    const png = new File(['i'], 'foto.png', { type: 'image/png' })
    renderControls({ mediaType: 'image', file: png })
    expect(useExportSupportMock).toHaveBeenCalledWith(null)
  })

  it('com vídeo, a guarda recebe o arquivo', () => {
    renderControls()
    expect(useExportSupportMock).toHaveBeenCalledWith(file)
  })

  it('imagem estática recusada por falta de codificador também é bloqueada', () => {
    supportState.supported = false
    supportState.reason = 'Este navegador não tem WebCodecs.'
    renderControls({ mediaType: 'image', file: null })

    expect(screen.getByRole('button', { name: /exportar vídeo/i })).toBeDisabled()
  })
})
