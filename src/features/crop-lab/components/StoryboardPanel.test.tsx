import { render, screen, fireEvent, act } from '@testing-library/react'
import { StoryboardPanel } from './StoryboardPanel'
import { useStoryboardStore } from '../store/storyboardStore'

const downloadStoryboardMock = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../utils/buildStoryboard', () => ({
  downloadStoryboard: downloadStoryboardMock,
}))

function addItem(name = 'crop-1.jpg') {
  return useStoryboardStore.getState().addItem({
    blob: new Blob(['x'], { type: 'image/jpeg' }),
    name,
    width: 100,
    height: 80,
  })
}

beforeEach(() => {
  useStoryboardStore.setState({ items: [], checkedIds: [] })
  downloadStoryboardMock.mockClear()
})

describe('StoryboardPanel', () => {
  it('não renderiza nada quando não há itens', () => {
    const { container } = render(<StoryboardPanel />)
    expect(container).toBeEmptyDOMElement()
  })

  it('lista os itens do storyboard', () => {
    addItem('a.jpg')
    addItem('b.jpg')
    render(<StoryboardPanel />)

    expect(screen.getByRole('list', { name: /imagens do storyboard/i })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Storyboard (2)')).toBeInTheDocument()
  })

  it('remover tira o item da lista', async () => {
    addItem('a.jpg')
    render(<StoryboardPanel />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /remover a\.jpg do storyboard/i }))
    })

    expect(useStoryboardStore.getState().items).toHaveLength(0)
  })

  it('baixar sem marcação envia todos os itens', async () => {
    addItem('a.jpg')
    addItem('b.jpg')
    render(<StoryboardPanel />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /baixar storyboard/i }))
    })

    expect(downloadStoryboardMock).toHaveBeenCalledWith([
      expect.objectContaining({ name: 'a.jpg' }),
      expect.objectContaining({ name: 'b.jpg' }),
    ])
  })

  it('marcar itens restringe o download aos marcados', async () => {
    addItem('a.jpg')
    addItem('b.jpg')
    render(<StoryboardPanel />)

    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox', { name: /selecionar a\.jpg/i }))
    })

    // aria-label do botão é fixo; a contagem aparece no texto visível
    expect(screen.getByRole('button', { name: /baixar storyboard/i })).toHaveTextContent('Baixar storyboard (1)')

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /baixar storyboard/i }))
    })

    expect(downloadStoryboardMock).toHaveBeenCalledWith([expect.objectContaining({ name: 'a.jpg' })])
  })
})
