import { render, screen, fireEvent, act } from '@testing-library/react'
import { TextArtPage } from './TextArtPage'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { useTextArtStore } from '../store/textArtStore'

// T055 — FileDropZone aceita image/* e video/*
// T080 — integração: upload → overlay → exportar

vi.mock('../../../shared/hooks/useMediaLoader', () => ({
  useMediaLoader: vi.fn((file: File | null) => {
    if (!file) return null
    const type = file.type.startsWith('video/') ? 'video' : 'image'
    return { url: 'blob:mock', type, name: file.name, revoke: vi.fn() }
  }),
}))

vi.mock('../hooks/useCanvasRenderer', () => ({
  useCanvasRenderer: vi.fn(() => ({
    canvasRef: { current: null },
    mediaRef: { current: null },
  })),
}))

vi.mock('../hooks/useCanvasInteraction', () => ({
  useCanvasInteraction: vi.fn(() => ({})),
}))

vi.mock('../utils/saveFrame', () => ({
  saveFrame: vi.fn(),
}))

vi.mock('../hooks/useAutoSave', () => ({
  useAutoSave: vi.fn(),
}))

vi.mock('../hooks/useRestoreTextArt', () => ({
  useRestoreTextArt: vi.fn(() => ({ restore: vi.fn().mockResolvedValue(undefined) })),
}))

// A exportação tem testes próprios; o jsdom não tem WebCodecs
const exportState = vi.hoisted(() => ({
  start: vi.fn(async (_request: unknown) => null),
  cancel: vi.fn(),
  clearError: vi.fn(),
  isExporting: false,
  progress: 0,
  error: null as string | null,
}))
vi.mock('../../../shared/export', () => ({
  useClipExport: () => exportState,
  // T146 — a guarda de suporte também abriria o arquivo; aqui ela sempre aceita
  useExportSupport: () => ({ supported: true, checking: false, reason: null, info: null }),
}))

function makeImageFile() {
  return new File(['img'], 'photo.jpg', { type: 'image/jpeg' })
}

function makeVideoFile() {
  return new File(['v'], 'clip.mp4', { type: 'video/mp4' })
}

beforeEach(() => {
  useMediaStore.setState({ file: null, url: '', mediaType: null, dimensions: null, duration: null, sourceTool: null })
  useTextArtStore.setState({ overlays: [], selectedOverlayId: null, segments: [] })
})

describe('TextArtPage', () => {
  // T055
  it('renderiza FileDropZone que aceita imagem e vídeo antes de carregar arquivo', () => {
    render(<TextArtPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    expect(input).toBeInTheDocument()
    expect(input.accept).toBe('image/*,video/*')
  })

  it('exibe mensagem de drop antes de carregar arquivo', () => {
    render(<TextArtPage />)
    expect(screen.getByText(/arraste uma imagem ou vídeo/i)).toBeInTheDocument()
  })

  it('exibe canvas após carregar arquivo de imagem', async () => {
    render(<TextArtPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    expect(document.querySelector('canvas')).toBeInTheDocument()
  })

  it('exibe canvas após carregar arquivo de vídeo', async () => {
    render(<TextArtPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeVideoFile()] } })
    })

    expect(document.querySelector('canvas')).toBeInTheDocument()
  })

  it('exibe botão trocar mídia após carregar arquivo', async () => {
    render(<TextArtPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    expect(screen.getByRole('button', { name: /trocar mídia/i })).toBeInTheDocument()
  })

  it('botão trocar mídia volta à tela de upload', async () => {
    render(<TextArtPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /trocar mídia/i }))
    })

    expect(screen.getByText(/arraste uma imagem ou vídeo/i)).toBeInTheDocument()
  })

  it('exibe botão salvar frame após carregar imagem', async () => {
    render(<TextArtPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    expect(screen.getByRole('button', { name: /salvar frame/i })).toBeInTheDocument()
  })
})

// T129a — o editor de trechos era condicionado a `info.type === 'video'`, o
// que deixava a imagem sem como declarar início e fim.
describe('TextArtPage — trechos e exportação de imagem estática', () => {
  beforeEach(() => {
    exportState.start.mockClear()
    exportState.isExporting = false
    exportState.error = null
  })

  async function load(file: File) {
    render(<TextArtPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } })
    })
  }

  it('editor de trechos aparece com imagem carregada', async () => {
    await load(makeImageFile())

    expect(screen.getByRole('textbox', { name: /tempo de início do segmento/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /adicionar segmento/i })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: /posição do vídeo/i })).toBeInTheDocument()
  })

  it('a imagem declara a própria duração, o vídeo não', async () => {
    await load(makeImageFile())
    const field = screen.getByRole('spinbutton', {
      name: /duração da linha de tempo da imagem/i,
    })
    expect(field).toHaveValue(10)

    fireEvent.change(field, { target: { value: '4' } })
    expect(useTextArtStore.getState().stillDuration).toBe(4)
  })

  it('com vídeo não há campo de duração — ela vem do arquivo', async () => {
    await load(makeVideoFile())

    expect(
      screen.queryByRole('spinbutton', { name: /duração da linha de tempo da imagem/i }),
    ).toBeNull()
    expect(screen.getByRole('button', { name: /adicionar segmento/i })).toBeInTheDocument()
  })

  it('trecho declarado alimenta a exportação da imagem', async () => {
    await load(makeImageFile())

    act(() => {
      useTextArtStore.setState({ segments: [{ start: 0, end: 3 }] })
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar vídeo/i }))
    })

    expect(exportState.start).toHaveBeenCalledWith(
      expect.objectContaining({
        file: null,
        segments: [{ start: 0, end: 3 }],
        still: expect.objectContaining({ duration: 10, fps: 30 }),
        fullWhenEmpty: true,
      }),
    )
  })

  it('exportação de vídeo manda o arquivo, não a fonte estática', async () => {
    await load(makeVideoFile())

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /exportar vídeo/i }))
    })

    expect(exportState.start).toHaveBeenCalledWith(
      expect.objectContaining({ still: null, fullWhenEmpty: true }),
    )
    expect(exportState.start.mock.calls[0]![0]).toMatchObject({ file: expect.any(File) })
  })
})
