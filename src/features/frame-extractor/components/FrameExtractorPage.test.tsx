import { render, screen, fireEvent, act } from '@testing-library/react'
import { FrameExtractorPage } from './FrameExtractorPage'
import { useFrameExtractorStore } from '../store/frameExtractorStore'
import { useMediaStore } from '../../../shared/stores/mediaStore'

// T031 — FileDropZone aceita vídeo
// T032 — VideoPlayer visível após carga
// T041 — integração: upload → capturar → selecionar → baixar

vi.mock('../hooks/useManualCapture', () => ({
  useManualCapture: () => ({ captureManual: vi.fn() }),
}))
vi.mock('../hooks/useAutoExtraction', () => ({
  useAutoExtraction: () => ({ extract: vi.fn(), isExtracting: false, progress: 0 }),
}))
vi.mock('../utils/downloadFrame', () => ({
  downloadFrame: vi.fn(),
}))
vi.mock('../../../shared/hooks/useMediaLoader', () => ({
  useMediaLoader: vi.fn((file: File | null) =>
    file
      ? { url: 'blob:mock', type: 'video', name: file.name, revoke: vi.fn() }
      : null,
  ),
}))

function makeVideoFile() {
  return new File(['v'], 'test.mp4', { type: 'video/mp4' })
}

beforeEach(() => {
  useFrameExtractorStore.setState({ frames: [], selectedFrameId: null })
  useMediaStore.setState({ file: null, url: '', mediaType: null, dimensions: null, duration: null, sourceTool: null })
})

describe('FrameExtractorPage', () => {
  // T031
  it('renderiza FileDropZone que aceita vídeo antes de carregar arquivo', () => {
    render(<FrameExtractorPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    expect(input).toBeInTheDocument()
    expect(input.accept).toBe('video/*')
  })

  it('exibe mensagem de drop antes de carregar arquivo', () => {
    render(<FrameExtractorPage />)
    expect(screen.getByText(/arraste um vídeo/i)).toBeInTheDocument()
  })

  // T032
  it('exibe VideoPlayer após carregar arquivo de vídeo', async () => {
    render(<FrameExtractorPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeVideoFile()] } })
    })

    expect(document.querySelector('video')).toBeInTheDocument()
  })

  it('exibe botão de captura manual após carregar vídeo', async () => {
    render(<FrameExtractorPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeVideoFile()] } })
    })

    expect(screen.getByRole('button', { name: /capturar frame/i })).toBeInTheDocument()
  })

  it('exibe ExtractionControls após carregar vídeo', async () => {
    render(<FrameExtractorPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeVideoFile()] } })
    })

    expect(screen.getByRole('button', { name: /extrair/i })).toBeInTheDocument()
  })

  // T041 — selecionar frame → botão download aparece
  it('exibe botão de download quando há frame selecionado', async () => {
    render(<FrameExtractorPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeVideoFile()] } })
    })

    // Add frame AFTER file load (handleFile calls clearFrames, so must add afterward)
    const frame = { id: 'f1', time: 1, dataUrl: 'data:image/jpeg;base64,x', source: 'auto' as const }
    await act(async () => {
      useFrameExtractorStore.setState({ frames: [frame], selectedFrameId: 'f1' })
    })

    expect(screen.getByRole('button', { name: /baixar frame/i })).toBeInTheDocument()
  })

  it('botão trocar vídeo volta à tela de upload', async () => {
    render(<FrameExtractorPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeVideoFile()] } })
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /trocar vídeo/i }))
    })

    expect(screen.getByText(/arraste um vídeo/i)).toBeInTheDocument()
  })
})
