import { render, screen, fireEvent, act } from '@testing-library/react'
import { CropLabPage } from './CropLabPage'
import { useMediaStore } from '../../../shared/stores/mediaStore'
import { useCropStore } from '../store/cropStore'
import { useStoryboardStore } from '../store/storyboardStore'

// T042 — FileDropZone aceita imagem
// T054 — integração: upload → selecionar → ajustar saída → baixar

vi.mock('../../../shared/hooks/useMediaLoader', () => ({
  useMediaLoader: vi.fn((file: File | null) =>
    file
      ? { url: 'blob:mock', type: 'image', name: file.name, revoke: vi.fn() }
      : null,
  ),
}))

vi.mock('../hooks/useCropCanvas', () => ({
  useCropCanvas: vi.fn(() => ({
    canvasRef: { current: null },
    displayWidth: 800,
    displayHeight: 600,
    dispRatio: 1,
  })),
}))

vi.mock('../hooks/useCropSelection', () => ({
  useCropSelection: vi.fn(() => ({})),
}))

vi.mock('../hooks/useResizeHandles', () => ({
  useResizeHandles: vi.fn(() => ({})),
}))

vi.mock('../hooks/useTouchCrop', () => ({
  useTouchCrop: vi.fn(() => ({})),
}))

const renderCropMock = vi.hoisted(() =>
  vi.fn(async () => ({ blob: new Blob(['x'], { type: 'image/jpeg' }), filename: 'photo-crop.jpg' })),
)
vi.mock('../utils/saveCrop', () => ({
  saveCrop: vi.fn(),
  renderCrop: renderCropMock,
}))

const navigateMock = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', () => ({
  useNavigate: () => navigateMock,
}))

const sendMediaToToolMock = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../../../shared/utils/sendMediaToTool', () => ({
  sendMediaToTool: sendMediaToToolMock,
}))

function makeImageFile() {
  return new File(['img'], 'photo.jpg', { type: 'image/jpeg' })
}

beforeEach(() => {
  useMediaStore.setState({ file: null, url: '', mediaType: null, dimensions: null, duration: null, sourceTool: null })
  useCropStore.setState({ selection: null, outputSize: null, squareMode: false, outScale: 1 })
  useStoryboardStore.setState({ items: [], checkedIds: [] })
  navigateMock.mockClear()
  sendMediaToToolMock.mockClear()
  renderCropMock.mockClear()
})

describe('CropLabPage', () => {
  // T042
  it('renderiza FileDropZone que aceita imagem antes de carregar arquivo', () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    expect(input).toBeInTheDocument()
    expect(input.accept).toBe('image/*')
  })

  it('exibe mensagem de drop antes de carregar arquivo', () => {
    render(<CropLabPage />)
    expect(screen.getByText(/arraste uma imagem/i)).toBeInTheDocument()
  })

  it('exibe canvas após carregar arquivo de imagem', async () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    expect(document.querySelector('canvas')).toBeInTheDocument()
  })

  it('exibe botão trocar imagem após carregar arquivo', async () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    expect(screen.getByRole('button', { name: /trocar imagem/i })).toBeInTheDocument()
  })

  it('botão trocar imagem volta à tela de upload', async () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /trocar imagem/i }))
    })

    expect(screen.getByText(/arraste uma imagem/i)).toBeInTheDocument()
  })

  // T054 — botão de download aparece quando há seleção
  it('exibe botão baixar crop quando há seleção', async () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    await act(async () => {
      useCropStore.setState({
        selection: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
        outputSize: { width: 400, height: 400 },
      })
    })

    expect(screen.getByRole('button', { name: /baixar crop/i })).toBeInTheDocument()
  })

  // Fase A — envio do crop para o TextArt
  it('exibe botão enviar para TextArt quando há seleção', async () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    await act(async () => {
      useCropStore.setState({ selection: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 } })
    })

    expect(screen.getByRole('button', { name: /enviar crop para textart/i })).toBeInTheDocument()
  })

  it('enviar para TextArt renderiza o crop, envia e navega', async () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    await act(async () => {
      useCropStore.setState({
        selection: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
        outputSize: { width: 400, height: 400 },
      })
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /enviar crop para textart/i }))
    })

    expect(renderCropMock).toHaveBeenCalled()
    expect(sendMediaToToolMock).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'photo-crop.jpg', mediaType: 'image', origin: 'crop' }),
      'textart',
    )
    expect(navigateMock).toHaveBeenCalledWith('/textart')
  })

  // Storyboard — recortes acumulados para um único arquivo de download
  it('exibe botão adicionar ao storyboard quando há seleção', async () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    await act(async () => {
      useCropStore.setState({ selection: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 } })
    })

    expect(screen.getByRole('button', { name: /adicionar crop ao storyboard/i })).toBeInTheDocument()
  })

  it('adicionar ao storyboard renderiza o crop e acrescenta à galeria', async () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    await act(async () => {
      useCropStore.setState({
        selection: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
        outputSize: { width: 400, height: 400 },
      })
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /adicionar crop ao storyboard/i }))
    })

    expect(renderCropMock).toHaveBeenCalled()
    const items = useStoryboardStore.getState().items
    expect(items).toHaveLength(1)
    expect(items[0]!.name).toBe('photo-crop.jpg')
  })

  it('galeria do storyboard aparece após adicionar um recorte', async () => {
    render(<CropLabPage />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    await act(async () => {
      fireEvent.change(input, { target: { files: [makeImageFile()] } })
    })

    await act(async () => {
      useCropStore.setState({
        selection: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
        outputSize: { width: 400, height: 400 },
      })
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /adicionar crop ao storyboard/i }))
    })

    expect(screen.getByRole('list', { name: /imagens do storyboard/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /baixar storyboard/i })).toBeInTheDocument()
  })
})
