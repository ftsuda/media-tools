import { render, screen, fireEvent } from '@testing-library/react'
import { FrameGrid } from './FrameGrid'
import { useFrameExtractorStore } from '../store/frameExtractorStore'

// T037 — FrameGrid: grade de thumbnails, shimmer, seleção

const sampleFrames = [
  { id: 'f1', time: 1, dataUrl: 'data:image/jpeg;base64,a', source: 'auto' as const },
  { id: 'f2', time: 2, dataUrl: 'data:image/jpeg;base64,b', source: 'manual' as const },
]

beforeEach(() => {
  useFrameExtractorStore.setState({ frames: [], selectedFrameId: null })
})

describe('FrameGrid', () => {
  it('não renderiza nada quando não há frames e não está extraindo', () => {
    const { container } = render(<FrameGrid />)
    expect(container.firstChild).toBeNull()
  })

  it('renderiza um item por frame', () => {
    useFrameExtractorStore.setState({ frames: sampleFrames, selectedFrameId: null })
    render(<FrameGrid />)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('exibe shimmers durante extração', () => {
    useFrameExtractorStore.setState({ frames: [], selectedFrameId: null })
    render(<FrameGrid isExtracting={true} extractionCount={3} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getAllByLabelText('Carregando frame')).toHaveLength(3)
  })

  it('exibe frames capturados e shimmers restantes durante extração', () => {
    useFrameExtractorStore.setState({ frames: [sampleFrames[0]], selectedFrameId: null })
    render(<FrameGrid isExtracting={true} extractionCount={3} />)
    const items = screen.getAllByRole('listitem')
    // 1 frame + 2 shimmers
    expect(items).toHaveLength(3)
  })

  it('clicar em um frame o seleciona no store', () => {
    useFrameExtractorStore.setState({ frames: sampleFrames, selectedFrameId: null })
    render(<FrameGrid />)
    // Pelo nome, e não por posição: cada item tem também o botão de excluir
    fireEvent.click(screen.getByRole('button', { name: 'Frame em 00:01.000' }))
    expect(useFrameExtractorStore.getState().selectedFrameId).toBe('f1')
  })

  // T166 — excluir um frame da lista
  it('o X de um frame o remove do store, sem tocar nos outros', () => {
    useFrameExtractorStore.setState({ frames: sampleFrames, selectedFrameId: null })
    render(<FrameGrid />)

    fireEvent.click(screen.getByRole('button', { name: 'Remover frame em 00:01.000' }))

    expect(useFrameExtractorStore.getState().frames.map((f) => f.id)).toEqual(['f2'])
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('remover o frame selecionado limpa a seleção', () => {
    useFrameExtractorStore.setState({ frames: sampleFrames, selectedFrameId: 'f1' })
    render(<FrameGrid />)

    fireEvent.click(screen.getByRole('button', { name: 'Remover frame em 00:01.000' }))

    expect(useFrameExtractorStore.getState().selectedFrameId).toBeNull()
  })
})
