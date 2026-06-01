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
  useCanvasRenderer: vi.fn(() => ({ canvasRef: { current: null } })),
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

vi.mock('./RecordingControls', () => ({
  RecordingControls: vi.fn(() => null),
}))

function makeImageFile() {
  return new File(['img'], 'photo.jpg', { type: 'image/jpeg' })
}

function makeVideoFile() {
  return new File(['v'], 'clip.mp4', { type: 'video/mp4' })
}

beforeEach(() => {
  useMediaStore.setState({ file: null, url: '', mediaType: null, dimensions: null, duration: null, sourceTool: null })
  useTextArtStore.setState({ overlays: [], selectedOverlayId: null, segments: [], recordingState: 'idle' })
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
