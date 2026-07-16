import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import { AssetBin } from './AssetBin'
import { useAssetStore } from '../shared/stores/assetStore'

// Fase B — AssetBin: painel lateral de mídias da sessão

const navigateMock = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', () => ({
  useNavigate: () => navigateMock,
}))

const deliverMock = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../shared/utils/sendMediaToTool', () => ({
  deliverMediaToTool: deliverMock,
}))

const downloadBlobMock = vi.hoisted(() => vi.fn())
vi.mock('../shared/utils/download', () => ({
  downloadBlob: downloadBlobMock,
}))

function addImageAsset(name = 'frame-00-01.jpg') {
  return useAssetStore.getState().addAsset({
    name,
    blob: new Blob(['img'], { type: 'image/jpeg' }),
    mediaType: 'image',
    origin: 'frame',
  })
}

function addVideoAsset(name = 'video.mp4') {
  return useAssetStore.getState().addAsset({
    name,
    blob: new Blob(['vid'], { type: 'video/mp4' }),
    mediaType: 'video',
    origin: 'upload',
  })
}

beforeEach(() => {
  useAssetStore.setState({ assets: [] })
  navigateMock.mockClear()
  deliverMock.mockClear()
  downloadBlobMock.mockClear()
})

describe('AssetBin', () => {
  it('exibe estado vazio quando não há assets', () => {
    render(<AssetBin />)
    expect(screen.getByText(/nada por aqui ainda/i)).toBeInTheDocument()
  })

  it('lista assets com nome e badge de origem', () => {
    addImageAsset('meu-frame.jpg')
    render(<AssetBin />)

    expect(screen.getByRole('list', { name: /assets da sessão/i })).toBeInTheDocument()
    expect(screen.getByText('meu-frame.jpg')).toBeInTheDocument()
    expect(screen.getByText('frame')).toBeInTheDocument()
  })

  it('imagem tem ações CropLab e TextArt; vídeo tem Frame Extractor e TextArt', () => {
    addImageAsset('img.jpg')
    addVideoAsset('vid.mp4')
    render(<AssetBin />)

    expect(screen.getByRole('button', { name: /abrir img\.jpg no croplab/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /abrir img\.jpg no textart/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /abrir vid\.mp4 no frame extractor/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /abrir vid\.mp4 no textart/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /abrir vid\.mp4 no croplab/i })).not.toBeInTheDocument()
  })

  it('abrir no CropLab entrega a mídia e navega', async () => {
    addImageAsset('img.jpg')
    render(<AssetBin />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /abrir img\.jpg no croplab/i }))
    })

    await waitFor(() => {
      expect(deliverMock).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'img.jpg', mediaType: 'image' }),
        'crop',
      )
      expect(navigateMock).toHaveBeenCalledWith('/crop')
    })
  })

  it('baixar chama downloadBlob com o blob do asset', () => {
    addImageAsset('img.jpg')
    render(<AssetBin />)

    fireEvent.click(screen.getByRole('button', { name: /baixar img\.jpg/i }))

    expect(downloadBlobMock).toHaveBeenCalledWith(expect.any(Blob), 'img.jpg')
  })

  it('remover tira o asset da lista', async () => {
    addImageAsset('img.jpg')
    render(<AssetBin />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /remover img\.jpg/i }))
    })

    expect(useAssetStore.getState().assets).toHaveLength(0)
    expect(screen.getByText(/nada por aqui ainda/i)).toBeInTheDocument()
  })

  it('lista os mais recentes primeiro', () => {
    addImageAsset('primeiro.jpg')
    addImageAsset('segundo.jpg')
    render(<AssetBin />)

    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('segundo.jpg')
    expect(items[1]).toHaveTextContent('primeiro.jpg')
  })
})
