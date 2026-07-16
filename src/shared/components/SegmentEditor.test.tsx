import { render, screen, fireEvent, act } from '@testing-library/react'
import { SegmentEditor } from './SegmentEditor'
import type { Segment } from '../../types'

// Atalho M — marca início; com início marcado, marca fim e adiciona o segmento

function pressM(init: KeyboardEventInit = {}) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', cancelable: true, bubbles: true, ...init }))
  })
}

function makeOnAdd() {
  return vi.fn((seg: Segment) => (seg.end <= seg.start ? 'O tempo de fim deve ser maior que o de início.' : null))
}

describe('SegmentEditor — atalho M', () => {
  it('primeiro M marca o início na posição atual', () => {
    const onAdd = makeOnAdd()
    render(<SegmentEditor currentTime={2.5} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />)

    pressM()

    const startInput = screen.getByRole('textbox', { name: /tempo de início do segmento/i }) as HTMLInputElement
    expect(startInput.value).toBe('00:02.500')
    expect(onAdd).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent(/início marcado em 00:02\.500/i)
  })

  it('segundo M marca o fim e adiciona o segmento', () => {
    const onAdd = makeOnAdd()
    const { rerender } = render(
      <SegmentEditor currentTime={2} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />,
    )

    pressM()
    rerender(<SegmentEditor currentTime={5} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />)
    pressM()

    expect(onAdd).toHaveBeenCalledWith({ start: 2, end: 5 })
    const endInput = screen.getByRole('textbox', { name: /tempo de fim do segmento/i }) as HTMLInputElement
    expect(endInput.value).toBe('00:05.000')
    // Volta ao estado inicial — próximo M marca um novo início
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('após adicionar, o próximo M inicia um novo segmento', () => {
    const onAdd = makeOnAdd()
    const { rerender } = render(
      <SegmentEditor currentTime={2} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />,
    )

    pressM()
    rerender(<SegmentEditor currentTime={5} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />)
    pressM()
    rerender(<SegmentEditor currentTime={7} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />)
    pressM()

    const startInput = screen.getByRole('textbox', { name: /tempo de início do segmento/i }) as HTMLInputElement
    expect(startInput.value).toBe('00:07.000')
    expect(onAdd).toHaveBeenCalledTimes(1)
  })

  it('segundo M sem avançar o vídeo mostra erro e mantém o início marcado', () => {
    const onAdd = makeOnAdd()
    render(<SegmentEditor currentTime={3} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />)

    pressM()
    pressM()

    expect(onAdd).toHaveBeenCalledWith({ start: 3, end: 3 })
    expect(screen.getByText(/fim deve ser maior/i)).toBeInTheDocument()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('botão marcar início também arma o fluxo do M', () => {
    const onAdd = makeOnAdd()
    const { rerender } = render(
      <SegmentEditor currentTime={1} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />,
    )

    fireEvent.click(screen.getByRole('button', { name: /marcar início/i }))
    rerender(<SegmentEditor currentTime={4} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />)
    pressM()

    expect(onAdd).toHaveBeenCalledWith({ start: 1, end: 4 })
  })

  it('ignora M digitado em campos de formulário', () => {
    const onAdd = makeOnAdd()
    render(<SegmentEditor currentTime={2} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />)

    const startInput = screen.getByRole('textbox', { name: /tempo de início do segmento/i })
    act(() => {
      startInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', cancelable: true, bubbles: true }))
    })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('ignora M com modificadores', () => {
    const onAdd = makeOnAdd()
    render(<SegmentEditor currentTime={2} segments={[]} onAdd={onAdd} onRemove={vi.fn()} />)

    pressM({ ctrlKey: true })
    pressM({ metaKey: true })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
