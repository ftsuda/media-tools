import { render, screen, fireEvent } from '@testing-library/react'
import { OverlayList } from './OverlayList'
import { useTextArtStore } from '../store/textArtStore'
import type { TextOverlay } from '../../../types'

// T067 — OverlayList: lista reativa ao store, seleção, remoção

const OV1: TextOverlay = {
  id: 'ov1', type: 'text', content: 'Texto 1',
  x: 100, y: 100, rotation: 0, opacity: 1,
  fontSize: 48, fontFamily: 'Arial', color: '#fff', bold: false, italic: false,
}
const OV2: TextOverlay = {
  id: 'ov2', type: 'text', content: 'Texto 2',
  x: 200, y: 200, rotation: 0, opacity: 1,
  fontSize: 32, fontFamily: 'Arial', color: '#000', bold: false, italic: false,
}

beforeEach(() => {
  useTextArtStore.setState({ overlays: [OV1, OV2], selectedOverlayId: null, segments: [], recordingState: 'idle' })
})

describe('OverlayList', () => {
  it('exibe mensagem quando lista está vazia', () => {
    useTextArtStore.setState({ overlays: [] })
    render(<OverlayList />)
    expect(screen.getByText(/nenhum overlay/i)).toBeInTheDocument()
  })

  it('renderiza um item por overlay', () => {
    render(<OverlayList />)
    expect(screen.getByRole('option', { name: /texto 1/i })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /texto 2/i })).toBeInTheDocument()
  })

  it('clicar em item seleciona o overlay no store', () => {
    render(<OverlayList />)
    fireEvent.click(screen.getByRole('option', { name: /texto 1/i }))
    expect(useTextArtStore.getState().selectedOverlayId).toBe('ov1')
  })

  it('item selecionado tem aria-selected=true', () => {
    useTextArtStore.setState({ selectedOverlayId: 'ov2' })
    render(<OverlayList />)
    const item = screen.getByRole('option', { name: /texto 2/i })
    expect(item).toHaveAttribute('aria-selected', 'true')
  })

  it('botão de remover exclui overlay do store', () => {
    render(<OverlayList />)
    const removeBtn = screen.getByRole('button', { name: /remover overlay texto 1/i })
    fireEvent.click(removeBtn)
    expect(useTextArtStore.getState().overlays.find((o) => o.id === 'ov1')).toBeUndefined()
  })
})
